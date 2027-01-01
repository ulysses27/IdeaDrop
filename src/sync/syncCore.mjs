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
