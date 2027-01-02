import {createState,validateState,rotateSnapshots,validateExternalUrl} from './domain.mjs';
import {parseBackupText,collectRestoreRisks,sanitizeRestoredState,sanitizeStateSecrets,MAX_BACKUP_BYTES} from './security.mjs';
// 浏览器数据层：IndexedDB 为主存储（容量大），localStorage 只作缓存镜像与旧数据迁移来源；
// 每次保存节流写一份自动备份快照到 IndexedDB。桌面版走 Electron 文件存储，不受影响。
if(!window.desktop){
 const unsupported=async()=>{throw new Error('此操作需要桌面版，浏览器不能读取本机应用或原文件路径。');};
 const key='ideadrop.browser.data.v1';
 const idb=()=>new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('ideadrop',1);req.onupgradeneeded=()=>req.result.createObjectStore('kv');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
 const idbGet=async(k:string)=>{try{const db=await idb();return await new Promise<any>((resolve,reject)=>{const r=db.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}catch{return undefined;}};
 const idbSet=async(k:string,v:any)=>{const db=await idb();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});};
 let lastBackup=0;
 const SNAPSHOT_KEEP=5;
 // 自动备份轮转：autoBackups 数组保留最近 5 份，autoBackup 保留最新一份兼容旧恢复路径。
 const pushSnapshot=async(kind:string,data:any)=>{
  const at=new Date().toISOString();
  const list=(await idbGet('autoBackups'))||[];
  const next=rotateSnapshots([{at,kind,data},...list],SNAPSHOT_KEEP).keep;
  await idbSet('autoBackups',next).catch(()=>{});
  await idbSet('autoBackup',{at,data}).catch(()=>{});
  return at;
 };
 const persist=async(value:any)=>{
  const clean=sanitizeStateSecrets(validateState(value));
  await idbSet('data',clean);
  try{localStorage.setItem(key,JSON.stringify(clean));}catch{/* 缓存写满不影响主存储 */}
  const now=Date.now();
  if(now-lastBackup>60000){lastBackup=now;await pushSnapshot('auto',clean).catch(()=>{});}
  return true;
 };
 window.desktop={
  load:async()=>{
   const fromIdb=await idbGet('data');
   if(fromIdb)return validateState(fromIdb);
   const raw=localStorage.getItem(key);
   if(raw){const value=validateState(JSON.parse(raw));await idbSet('data',value).catch(()=>{});return value;} // 旧数据迁移
   const backup=await idbGet('autoBackup');
   if(backup?.data){const value=validateState(backup.data);value.recoveryNotice='主数据缺失，已从自动备份（'+backup.at+'）恢复。';return value;}
   return createState();
  },
  save:persist,
  storageInfo:async()=>{
   const backup=await idbGet('autoBackup');
   const list=(await idbGet('autoBackups'))||[];
   let usage='未知';try{const est=await navigator.storage?.estimate?.();if(est?.usage!=null)usage=(est.usage/1024).toFixed(0)+' KB';}catch{}
   return {engine:'IndexedDB（localStorage 仅作缓存）',usage,autoBackupAt:backup?.at||'尚未生成',
     autoSnapshots:list.length,preRestoreSnapshots:list.filter((x:any)=>x.kind==='pre-restore').length};
  },
  backup:async(value:any)=>{const blob=new Blob([JSON.stringify(sanitizeStateSecrets(validateState(value)),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='IdeaDrop-备份.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;},
  // 恢复备份：校验大小/结构后，文件路径与接口域名默认不授权，由 review 回调逐项确认（无回调时逐项 confirm）。
  restore:async(review?:(risks:any[])=>Promise<Set<string>|null>)=>new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=async()=>{try{
    const file=input.files?.[0];if(!file){resolve(null);return;}
    if(file.size>MAX_BACKUP_BYTES)throw new Error('备份文件过大（'+(file.size/1048576).toFixed(1)+'MB，上限 128MB），已拒绝恢复');
    const data=parseBackupText(await file.text(),file.size);
    const risks=collectRestoreRisks(data);
    let approved:Set<string>|null;
    if(review)approved=await review(risks);
    else{
      if(!confirm('恢复将替换浏览器中的工作台数据，备份不含 API Key。\n其中 '+risks.length+' 项涉及文件路径/启动程序/接口域名，接下来逐项确认，取消即不授权。继续？')){resolve(null);return;}
      approved=new Set();
      for(const risk of risks)if(risk.safe&&confirm('授权此项？\n'+risk.label+'\n'+risk.value))approved.add(risk.id);
    }
    if(!approved){resolve(null);return;}
    const {state,removed}=sanitizeRestoredState(data,approved);
    // 恢复前自动留当前快照（轮转保留），恢复错了还能从自动备份找回。
    let snapshot=false;
    try{const current=await idbGet('data');if(current){await pushSnapshot('pre-restore',sanitizeStateSecrets(validateState(current)));snapshot=true;}}catch{}
    await persist(state);
    resolve({...state,restoreSummary:{approved:approved.size,removed,snapshot}});
   }catch(e:any){alert(e?.message||String(e));resolve(null);}};input.oncancel=()=>resolve(null);input.click();}),
  // 注意：window.open 带 noopener 时成功也返回 null，不能据此判拦截；先开窗再断 opener。
  openExternal:async(url:string)=>{const check=validateExternalUrl(url);if(!check.ok)throw new Error(check.error);const win=window.open(check.url,'_blank');if(!win)throw new Error('浏览器拦截了新窗口，请允许弹窗后重试');try{win.opener=null;}catch{}return true;},
  files:unsupported,dropFiles:unsupported,open:unsupported,preview:unsupported,pickApp:unsupported,launch:unsupported,detect:unsupported,
  dataPath:async()=> '浏览器 IndexedDB 本地存储（自动备份快照）；请定期用备份功能导出。',
  notify:async(payload:any)=>{if('Notification'in window&&Notification.permission==='granted'){const title=typeof payload==='string'?'IdeaDrop 工作台':(payload?.title||'IdeaDrop 工作台');const body=typeof payload==='string'?payload:(payload?.body||'');new Notification(title,{body});}},
  onClose:()=>()=>{},closeReady:()=>{},
 };
}
