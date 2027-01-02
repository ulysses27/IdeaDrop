// 同步决策纯逻辑（渲染进程与 Electron 主进程共用）。
// 核心原则：冲突绝不静默覆盖。本地与远端都相对上次同步基线发生变化时，
// 必须保留冲突副本并由用户选择保留哪一版。
export const SYNC_LATEST='ideadrop-latest.json';
export const SYNC_MANIFEST='ideadrop-manifest.json';
export const SYNC_VERSION_KEEP=10;
// 稳定序列化：键排序后 JSON，保证同一数据在不同设备算出同一哈希。
export function canonicalStringify(value){
  if(value===null||typeof value!=='object')return JSON.stringify(value)??'null';
  if(Array.isArray(value))return '['+value.map(canonicalStringify).join(',')+']';
  const keys=Object.keys(value).filter(k=>value[k]!==undefined).sort();
  return '{'+keys.map(k=>JSON.stringify(k)+':'+canonicalStringify(value[k])).join(',')+'}';
}
const stamp=(date=new Date())=>date.toISOString().replace(/[:.]/g,'-');
export const versionName=(date=new Date())=>`versions/ideadrop-${stamp(date)}.json`;
export const conflictName=(side,date=new Date())=>`conflicts/ideadrop-conflict-${stamp(date)}-${side==='remote'?'远端':'本地'}.json`;
// base: 上次成功同步后记录的 {localHash, remoteHash}（下载应用后本地经授权清洗，
// 哈希可能与远端不同，故两侧基线分开记，避免误报冲突）。无 base 视为首次同步。
export function decideSync({localHash,remoteHash,base}){
  if(!remoteHash)return 'upload-first'; // 远端无数据：首次上传
  if(localHash===remoteHash)return 'up-to-date';
  if(!base||(!base.localHash&&!base.remoteHash))return 'conflict'; // 首次同步但两边都有且不同：不猜
  const localChanged=localHash!==base.localHash;
  const remoteChanged=remoteHash!==base.remoteHash;
  if(localChanged&&remoteChanged)return 'conflict';
  if(localChanged)return 'upload';
  if(remoteChanged)return 'download';
  return 'up-to-date'; // 两侧都未变（本地清洗后与远端不同但各自未变）
}
export function syncStatusText(status){
  return {'up-to-date':'已是最新','uploaded':'已上传','downloaded':'已下载并应用','upload-first':'首次上传完成',
    'conflict':'发现冲突，已保留副本，请选择保留哪一版','download-pending':'远端有更新，等待确认应用',
    'error':'同步失败','never':'尚未同步'}[status]||status||'尚未同步';
}
export function validateWebDavUrl(value){
  const raw=String(value||'').trim();
  if(!raw)return {ok:false,message:'请填写 WebDAV 地址'};
  let url;try{url=new URL(raw);}catch{return {ok:false,message:'WebDAV 地址无效'};}
  if(!['http:','https:'].includes(url.protocol))return {ok:false,message:'WebDAV 地址需为 http(s)'};
  if(url.username||url.password)return {ok:false,message:'地址中不要内嵌账号密码，账号密码填在下方输入框（密码加密保存）'};
  const local=/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(url.host);
  if(url.protocol==='http:'&&!local)return {ok:false,message:'非本机 WebDAV 必须用 https，否则密码会明文传输'};
  return {ok:true,url:url.href.replace(/\/+$/,'')};
}

// 同步冲突审查（重新设计 6）：本机/云端摘要对比 + 智能合并（按 id 并集，同 id 取 updated 较新，
// 删除标记优先于旧更新；设置保留本机，通知并集）。纯逻辑，渲染进程审查面板与测试共用。
const COLLECTIONS=['items','projects','members','runs','reviews','relations','favorites','focus','events','achievements'];
export function syncStateSummary(state){
  const s=state||{};
  const counts={};let total=0,latest='';
  for(const key of COLLECTIONS){
    const rows=Array.isArray(s[key])?s[key]:[];
    counts[key]=rows.length;total+=rows.length;
    for(const r of rows){const t=r?.updated||r?.created||r?.date||'';if(t>latest)latest=t;}
  }
  return {total,counts,latest};
}
export function syncDiffExamples(local,remote,limit=3){
  const out=[];
  const byId=rows=>new Map((rows||[]).filter(r=>r?.id).map(r=>[r.id,r]));
  for(const key of COLLECTIONS){
    const L=byId(local?.[key]),R=byId(remote?.[key]);
    for(const [id,row] of L){
      const other=R.get(id);
      if(!other)out.push({collection:key,id,title:row.title||id,side:'local-only'});
      else if(JSON.stringify(row)!==JSON.stringify(other))
        out.push({collection:key,id,title:row.title||other.title||id,side:'changed',
          localDone:!!row.done,remoteDone:!!other.done});
      if(out.length>=limit)return out;
    }
    for(const [id,row] of R)if(!L.has(id)){
      out.push({collection:key,id,title:row.title||id,side:'remote-only'});
      if(out.length>=limit)return out;
    }
  }
  return out;
}
const rowTime=r=>Date.parse(r?.updated||r?.created||r?.date||'')||0;
export function mergeSyncStates(local,remote){
  const merged={...(remote||{}),...(local||{})};
  for(const key of COLLECTIONS){
    const map=new Map();
    for(const row of [...(remote?.[key]||[]),...(local?.[key]||[])]){
      if(!row?.id)continue;
      const prev=map.get(row.id);
      if(!prev||rowTime(row)>=rowTime(prev))map.set(row.id,row);
    }
    // 无 id 的行（如 focus 记录）按内容去重并集
    const noId=[...(remote?.[key]||[]),...(local?.[key]||[])].filter(r=>!r?.id);
    const seen=new Set();const extra=[];
    for(const r of noId){const sig=JSON.stringify(r);if(!seen.has(sig)){seen.add(sig);extra.push(r);}}
    merged[key]=[...map.values(),...extra];
  }
  const notif=new Map();
  for(const n of [...(remote?.notifications||[]),...(local?.notifications||[])])
    if(n?.id)notif.set(n.id,{...notif.get(n.id),...n,read:!!(notif.get(n.id)?.read||n.read)});
  merged.notifications=[...notif.values()]
    .sort((a,b)=>String(b.created||'').localeCompare(String(a.created||''))).slice(0,200);
  merged.settings={...(remote?.settings||{}),...(local?.settings||{})};
  return merged;
}
export const syncPendingOf=status=>status==='conflict'?'conflict':status==='download-pending'?'download-pending':'';
