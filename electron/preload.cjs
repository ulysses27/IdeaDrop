const {contextBridge,ipcRenderer,webUtils}=require('electron');
const invoke=(name)=>(...args)=>ipcRenderer.invoke(name,...args);
const listen=(channel)=>(fn)=>{const handler=(_event,...args)=>fn(...args);ipcRenderer.on(channel,handler);return ()=>ipcRenderer.removeListener(channel,handler);};
contextBridge.exposeInMainWorld('desktop',{
  load:invoke('data:load'),save:invoke('data:save'),backup:invoke('data:backup'),restore:invoke('data:restore'),storageInfo:invoke('data:storage-info'),
  files:invoke('files:pick'),dropFiles:(files)=>ipcRenderer.invoke('files:register',Array.from(files).map(f=>webUtils.getPathForFile(f))),open:invoke('files:open'),
  preview:invoke('files:preview'),fileStatus:invoke('files:status'),openExternal:invoke('links:open-external'),openMotionLab:invoke('motion-lab:open'),pickApp:invoke('ai:pick'),launch:invoke('ai:launch'),detect:invoke('ai:detect'),dataPath:invoke('data:path'),notify:invoke('notify'),
  // API Key：只有状态/写入/清除/迁移与主进程代发请求，没有读取明文的通道。
  secrets:{status:invoke('secrets:status'),set:invoke('secrets:set'),clear:invoke('secrets:clear'),migrate:invoke('secrets:migrate')},
  apiRun:invoke('ai:api-run'),apiChat:invoke('ai:api-chat'),
  // 第二阶段：导出/同步/MCP/速记/更新。同步下载与恢复备份同口径，审查在渲染进程完成。
  snapshot:invoke('data:snapshot'),
  exportFile:invoke('export:save-file'),exportBundle:invoke('export:save-bundle'),
  sync:{pickFolder:invoke('sync:pick-folder'),now:invoke('sync:now'),keepLocal:invoke('sync:keep-local'),webdavTest:invoke('sync:webdav-test'),hash:invoke('sync:hash')},
  mcp:{listTools:invoke('mcp:list-tools'),callTool:invoke('mcp:call-tool'),demoConfig:invoke('mcp:demo-config')},
  hotkey:{set:invoke('hotkey:set'),get:invoke('hotkey:get')},
  quick:{capture:invoke('quick:capture'),close:invoke('quick:close'),onShow:listen('quick:show')},
  onQuickCapture:listen('quick:capture'),onNotifyOpen:listen('notify:open'),
  update:{status:invoke('update:status'),setFeed:invoke('update:set-feed'),check:invoke('update:check'),
    download:invoke('update:download'),install:invoke('update:install'),onEvent:listen('update:event')},
  closeReady:invoke('close:ready'),onClose:(fn)=>{ipcRenderer.on('close:request',fn);return ()=>ipcRenderer.removeListener('close:request',fn);},
  // 灵动岛：主窗口 publish 状态 / 接收快速记录；岛窗口订阅状态 / 回传记录 / 打开主窗口 / 退出。
  // 主进程按发送窗口逐个校验，岛窗口拿不到数据读写等主窗口能力。
  island:{
    publish:invoke('island:state'),setEnabled:invoke('island:enabled'),onCapture:listen('island:capture'),onTheme:listen('island:theme'),onOpenTarget:listen('island:open-target'),
    getState:invoke('island:get-state'),onState:listen('island:state-push'),
    capture:invoke('island:capture'),openMain:invoke('island:open-main'),openTarget:invoke('island:open-target'),resize:invoke('island:resize'),setTheme:invoke('island:set-theme'),
    contextMenu:invoke('island:context-menu'),quit:invoke('island:quit'),drag:invoke('island:drag'),
  }
});
