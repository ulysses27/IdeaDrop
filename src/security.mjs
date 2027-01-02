// 安全纯函数：备份校验/授权收紧、接口域名判断、浏览器版 Key 混淆（非加密）。
// 渲染进程与 Electron 主进程共用同一份规则，避免两边口径不一致。
import {validateState,createState} from './domain.mjs';

// 审计第三批 #11：恢复上限与应用实际可产生范围对齐。旧上限（单字符串 2M 字/集合 2 万条/
// 节点 40 万/文件 64MB）低于应用自身产出——一篇长笔记或长期积累的 events 就能让自产备份
// 恢复被拒。新上限仍防恶意超大备份（文件大小先行拦截），但覆盖正常长期使用量级；
// events 另有归档剪裁策略（perf.pruneEvents）控制增长，导出前 backupWarnings 预检提示。
export const MAX_BACKUP_BYTES=128*1024*1024; // 128MB，超限在解析前拒绝
export const BACKUP_LIMITS={collection:100000,nodes:2000000,string:32*1024*1024,bytes:MAX_BACKUP_BYTES};
const MAX_COLLECTION=BACKUP_LIMITS.collection,MAX_DEPTH=32,MAX_NODES=BACKUP_LIMITS.nodes,MAX_STRING=BACKUP_LIMITS.string;
const SECRET_FIELD=/^(api[-_]?key|apikey|authorization|password|passwd|secret|access[-_]?token|refresh[-_]?token|token)$/i;
const DANGEROUS_KEY=new Set(['__proto__','constructor','prototype']);

// ---------- 接口地址 ----------
export function parseBaseUrl(value){
  const raw=String(value||'').trim();if(!raw)return null;
  let url;try{url=new URL(raw);}catch{return null;}
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;
  return url;
}
export const baseUrlHost=value=>parseBaseUrl(value)?.host||'';
export const isLocalHost=host=>/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host||'');
// 域名（host:port）变化或降级为非本机 http 时，需要用户确认后才保存。
export function baseUrlChangeRisk(oldValue,newValue){
  const next=parseBaseUrl(newValue);
  if(String(newValue||'').trim()&&!next)return {invalid:true,message:'接口地址无效：需要 http(s) 地址，且不能内嵌账号密码。'};
  if(!next)return null;
  const oldHost=baseUrlHost(oldValue);
  const insecure=next.protocol==='http:'&&!isLocalHost(next.host);
  if(oldHost&&oldHost!==next.host)
    return {hostChanged:true,oldHost,newHost:next.host,insecure,
      message:`接口域名将从 ${oldHost} 变为 ${next.host}。已保存的 API Key 之后会发送到新域名，请确认这是你信任的服务商。${insecure?'注意：新地址是未加密的 http，Key 会明文传输。':''}`};
  if(insecure&&baseUrlHost(oldValue)!==next.host)
    return {hostChanged:false,newHost:next.host,insecure:true,
      message:`接口地址 ${next.host} 使用未加密的 http，API Key 会明文传输。确认仍要使用？`};
  if(insecure&&parseBaseUrl(oldValue)?.protocol==='https:')
    return {hostChanged:false,newHost:next.host,insecure:true,
      message:`接口地址将降级为未加密的 http（${next.host}），API Key 会明文传输。确认仍要使用？`};
  return null;
}

// ---------- 浏览器版 Key 混淆（明确非加密，只防一眼看穿/顺手复制） ----------
const OBF_PREFIX='obf1:';
const OBF_PAD='ideadrop-browser-obfuscation-not-encryption';
const b64encode=bytes=>btoa(String.fromCharCode(...bytes));
const b64decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
export function obfuscateKey(value){
  const bytes=new TextEncoder().encode(String(value));
  const out=bytes.map((b,i)=>b^OBF_PAD.charCodeAt(i%OBF_PAD.length)^(i&0xff));
  return OBF_PREFIX+b64encode(out);
}
export function deobfuscateKey(stored){
  const raw=String(stored||'');
  if(!raw.startsWith(OBF_PREFIX))return '';
  try{
    const bytes=b64decode(raw.slice(OBF_PREFIX.length));
    return new TextDecoder().decode(bytes.map((b,i)=>b^OBF_PAD.charCodeAt(i%OBF_PAD.length)^(i&0xff)));
  }catch{return '';}
}
export const isObfuscatedKey=stored=>String(stored||'').startsWith(OBF_PREFIX);

// ---------- 备份校验（防恶意备份：大小/结构/原型污染/超深超大） ----------
function scanValue(value,depth,state){
  if(depth>MAX_DEPTH)throw new Error('备份嵌套过深，已拒绝恢复');
  if(++state.nodes>MAX_NODES)throw new Error('备份内容过多，已拒绝恢复');
  if(typeof value==='string'){if(value.length>MAX_STRING)throw new Error('备份中存在过长文本，已拒绝恢复');return;}
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value)){if(value.length>MAX_COLLECTION)throw new Error('备份条目过多，已拒绝恢复');for(const v of value)scanValue(v,depth+1,state);return;}
  for(const [k,v] of Object.entries(value)){
    if(DANGEROUS_KEY.has(k))throw new Error('备份包含危险字段，已拒绝恢复');
    scanValue(v,depth+1,state);
  }
}
// 导出预检：备份接近/超过恢复上限时提前警告，不让用户导出一份恢复不回来的备份才发现。
export function backupWarnings(state){
 const warnings=[];
 try{
  const bytes=new TextEncoder().encode(JSON.stringify(state)).length;
  if(bytes>MAX_BACKUP_BYTES)warnings.push(`备份约 ${(bytes/1048576).toFixed(1)}MB，超过恢复上限 128MB，恢复时会被拒绝；请先精简超大正文或拆分导出。`);
  else if(bytes>MAX_BACKUP_BYTES*0.8)warnings.push(`备份约 ${(bytes/1048576).toFixed(1)}MB，已接近恢复上限 128MB。`);
 }catch{warnings.push('备份内容无法序列化预检，请检查数据。');}
 for(const k of ['items','projects','runs','reviews','events','relations','achievements','focus','favorites','members']){
  const n=Array.isArray(state?.[k])?state[k].length:0;
  if(n>MAX_COLLECTION)warnings.push(`${k} 有 ${n} 条，超过恢复上限 ${MAX_COLLECTION} 条，恢复时会被拒绝。`);
 }
 const longest=(state?.items||[]).reduce((a,i)=>Math.max(a,String(i?.body||'').length,String(i?.title||'').length),0);
 if(longest>MAX_STRING)warnings.push(`有单条正文约 ${(longest/1048576).toFixed(1)}M 字，超过恢复上限，恢复时会被拒绝。`);
 return warnings;
}
export function parseBackupText(text,byteLength){
  const bytes=byteLength??new TextEncoder().encode(String(text||'')).length;
  if(bytes>MAX_BACKUP_BYTES)throw new Error(`备份文件过大（${(bytes/1048576).toFixed(1)}MB，上限 128MB），已拒绝恢复`);
  let data;try{data=JSON.parse(text);}catch{throw new Error('备份不是有效的 JSON 文件，已拒绝恢复');}
  if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('备份结构无效，已拒绝恢复');
  scanValue(data,0,{nodes:0});
  const state=validateState(data); // schema/集合/id 唯一性
  for(const k of ['items','projects','runs','reviews','events','relations','achievements','focus','favorites','members'])
    if(state[k].length>MAX_COLLECTION)throw new Error('备份条目过多，已拒绝恢复：'+k);
  return state;
}

// ---------- 路径安全（防路径穿越/相对路径/UNC 网络路径/控制字符） ----------
export function isSafeRestoredPath(value,{executable=false}={}){
  const p=String(value||'');
  if(!p||p.length>1024||/[\0-\x1f\x7f]/.test(p))return false;
  if(p.startsWith('\\\\')||p.startsWith('//'))return false; // UNC/网络路径不授权
  const segments=p.split(/[\\/]+/);
  if(segments.some(s=>s==='..'))return false; // 路径穿越
  const windowsAbsolute=/^[a-zA-Z]:[\\/]/.test(p);
  const posixAbsolute=p.startsWith('/')&&!p.startsWith('//');
  if(!windowsAbsolute&&!posixAbsolute)return false; // 相对路径不授权
  if(executable&&!/\.(exe|lnk)$/i.test(p))return false;
  return true;
}

// ---------- 恢复授权：默认全部不授权，逐项确认后才保留 ----------
// 风险项：素材文件路径、AI 启动文件路径（可执行）、任务附件路径、API 接口域名（Key 会发往该域名）。
export function collectRestoreRisks(state){
  const risks=[],seen=new Set();
  const push=(kind,label,value,extra={})=>{
    const id=kind+':'+value;
    if(seen.has(id))return;seen.add(id);
    risks.push({id,kind,label,value,...extra});
  };
  for(const item of state.items||[])if(item.path)
    push('item-path',`素材文件「${item.title||item.id}」`,String(item.path),{safe:isSafeRestoredPath(item.path)});
  for(const run of state.runs||[])for(const att of run.attachments||[])if(att)
    push('attachment',`任务附件（${run.title||run.id}）`,String(att),{safe:isSafeRestoredPath(att)});
  for(const member of state.members||[]){
    if(member.path)push('member-path',`AI「${member.name||member.id}」启动文件（可执行）`,String(member.path),{safe:isSafeRestoredPath(member.path,{executable:true})});
    const host=baseUrlHost(member.api?.baseUrl);
    if(member.api?.baseUrl)push('api-host',`AI「${member.name||member.id}」接口域名（已保存的 Key 会发往此处）`,host||String(member.api.baseUrl),{safe:!!host});
  }
  return risks;
}

function stripSecretFields(value){
  if(!value||typeof value!=='object')return value;
  if(Array.isArray(value)){for(const v of value)stripSecretFields(v);return value;}
  for(const k of Object.keys(value)){
    if(SECRET_FIELD.test(k))delete value[k];
    else stripSecretFields(value[k]);
  }
  return value;
}
// 状态落盘/导出前调用：任何疑似密钥字段都不进工作台数据与备份。
export const sanitizeStateSecrets=state=>stripSecretFields(structuredClone(state));

// approvedIds 为用户逐项确认的风险 id 集合；未确认或不安全的路径/域名一律移除（记录本身保留）。
export function sanitizeRestoredState(state,approvedIds=new Set()){
  const approved=approvedIds instanceof Set?approvedIds:new Set(approvedIds||[]);
  const next=stripSecretFields(structuredClone(state));
  const removed={itemPaths:0,attachments:0,memberPaths:0,apiHosts:0,mcpServers:0,syncConfig:0};
  // 本机执行/外发类设置绝不随备份恢复：MCP stdio 命令=运行本机程序、自动同步=把数据
  // (及本机保存的 WebDAV 密码)发往备份指定的服务器、确认策略=工具免确认执行。
  // 恢复后一律重置为默认，用户在设置里重新配置（密钥本就不在备份内）。
  const defaults=createState().settings;
  if(next.settings){
    removed.mcpServers=Array.isArray(next.settings.mcp?.servers)?next.settings.mcp.servers.length:0;
    if(next.settings.sync&&(next.settings.sync.auto||next.settings.sync.webdavUrl||next.settings.sync.dir))removed.syncConfig=1;
    next.settings.mcp=structuredClone(defaults.mcp);
    next.settings.sync=structuredClone(defaults.sync);
    next.settings.quickHotkey=defaults.quickHotkey;
  }
  for(const item of next.items||[]){
    if(item.path&&!(approved.has('item-path:'+item.path)&&isSafeRestoredPath(item.path))){
      delete item.path;item.pathRevoked=true;removed.itemPaths++;
    }
  }
  for(const run of next.runs||[]){
    if(Array.isArray(run.attachments)){
      const before=run.attachments.length;
      run.attachments=run.attachments.filter(att=>approved.has('attachment:'+att)&&isSafeRestoredPath(att));
      removed.attachments+=before-run.attachments.length;
    }
  }
  for(const member of next.members||[]){
    if(member.path&&!(approved.has('member-path:'+member.path)&&isSafeRestoredPath(member.path,{executable:true}))){
      member.path='';removed.memberPaths++;
    }
    if(member.api?.baseUrl){
      const host=baseUrlHost(member.api.baseUrl);
      if(!(host&&approved.has('api-host:'+host))){member.api={...member.api,baseUrl:''};removed.apiHosts++;}
    }
  }
  return {state:validateState(next),removed};
}
