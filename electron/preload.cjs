const {contextBridge,ipcRenderer,webUtils}=require('electron');
const invoke=(name)=>(...args)=>ipcRenderer.invoke(name,...args);
contextBridge.exposeInMainWorld('desktop',{
  load:invoke('data:load'),save:invoke('data:save'),backup:invoke('data:backup'),restore:invoke('data:restore'),
  files:invoke('files:pick'),dropFiles:(files)=>ipcRenderer.invoke('files:register',Array.from(files).map(f=>webUtils.getPathForFile(f))),open:invoke('files:open'),
  preview:invoke('files:preview'),pickApp:invoke('ai:pick'),launch:invoke('ai:launch'),detect:invoke('ai:detect'),dataPath:invoke('data:path'),notify:invoke('notify'),
  closeReady:invoke('close:ready'),onClose:(fn)=>{ipcRenderer.on('close:request',fn);return ()=>ipcRenderer.removeListener('close:request',fn);}
});
