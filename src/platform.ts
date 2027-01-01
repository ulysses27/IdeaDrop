import {createState,validateState} from './domain.mjs';
// 浏览器数据层：IndexedDB 为主存储（容量大），localStorage 只作缓存镜像与旧数据迁移来源；
// 每次保存节流写一份自动备份快照到 IndexedDB。桌面版走 Electron 文件存储，不受影响。
if(!window.desktop){
 const unsupported=async()=>{throw new Error('此操作需要桌面版，浏览器不能读取本机应用或原文件路径。');};
 const key='ideadrop.browser.data.v1';
 const idb=()=>new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('ideadrop',1);req.onupgradeneeded=()=>req.result.createObjectStore('kv');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
 const idbGet=async(k:string)=>{try{const db=await idb();return await new Promise<any>((resolve,reject)=>{const r=db.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}catch{return undefined;}};
 const idbSet=async(k:string,v:any)=>{const db=await idb();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});};
 let lastBackup=0;
 const persist=async(value:any)=>{
  const clean=validateState(value);
  await idbSet('data',clean);
  try{localStorage.setItem(key,JSON.stringify(clean));}catch{/* 缓存写满不影响主存储 */}
  const now=Date.now();
  if(now-lastBackup>60000){lastBackup=now;await idbSet('autoBackup',{at:new Date(now).toISOString(),data:clean}).catch(()=>{});}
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
   let usage='未知';try{const est=await navigator.storage?.estimate?.();if(est?.usage!=null)usage=(est.usage/1024).toFixed(0)+' KB';}catch{}
   return {engine:'IndexedDB（localStorage 仅作缓存）',usage,autoBackupAt:backup?.at||'尚未生成'};
  },
  backup:async(value:any)=>{const blob=new Blob([JSON.stringify(validateState(value),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='IdeaDrop-备份.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;},
  restore:async()=>new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=async()=>{try{const file=input.files?.[0];if(!file){resolve(null);return;}const value=validateState(JSON.parse(await file.text()));if(confirm('恢复将替换浏览器中的工作台数据，继续？')){await persist(value);resolve(value);}else resolve(null);}catch(e){alert(String(e));resolve(null);}};input.oncancel=()=>resolve(null);input.click();}),
  files:unsupported,dropFiles:unsupported,open:unsupported,preview:unsupported,pickApp:unsupported,launch:unsupported,detect:unsupported,
  dataPath:async()=> '浏览器 IndexedDB 本地存储（自动备份快照）；请定期用备份功能导出。',
  notify:async(text:string)=>{if('Notification'in window&&Notification.permission==='granted')new Notification('IdeaDrop 工作台',{body:text});},
  onClose:()=>()=>{},closeReady:()=>{},
 };
}
