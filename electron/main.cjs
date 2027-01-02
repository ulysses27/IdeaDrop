const {app,BrowserWindow,ipcMain,dialog,shell,Notification,Menu,nativeImage,screen,safeStorage,globalShortcut}=require('electron');
const path=require('node:path');
const fs=require('node:fs/promises');
const {spawn}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {Storage}=require('./storage.cjs');
const {readGrantedImage}=require('./media.cjs');
const {SecretStore}=require('./secrets.cjs');
const {isMotionLabMode}=require('./motion-lab-mode.cjs');
const {createSync,folderBackend,webdavBackend}=require('./sync.cjs');
const {McpClient,validateServerConfig}=require('./mcp.cjs');
let win,islandWin,quickWin,store,secrets,domain,security,island,syncCore,syncEngine,aiProviders,allowClose=false,quitting=false,islandEnabled=true,islandHiddenOnce=false,lastIslandState=null;const granted=new Set(),launched=new Map(),mcpClients=new Map();let quickHotkey='CommandOrControl+Shift+Space',updateFeedUrl='';
const testDir=process.env.IDEADROP_TEST_DATA;
const motionLabMode=isMotionLabMode(process.env);
if(testDir)app.setPath('userData',testDir);
app.setName('IdeaDrop 工作台');
if(!app.requestSingleInstanceLock())app.quit();
app.on('second-instance',()=>showMain());
function handleFrom(getWin,name,fn){ipcMain.handle(name,async(event,...args)=>{const target=getWin();if(!target||event.sender!==target.webContents||event.senderFrame!==target.webContents.mainFrame)throw Error('拒绝未授权访问');return fn(...args);});}
function handle(name,fn){handleFrom(()=>win,name,fn);}
function harden(target){target.webContents.setWindowOpenHandler(()=>({action:'deny'}));target.webContents.on('will-navigate',event=>event.preventDefault());target.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));}
function showMain(){if(!win||win.isDestroyed())return;if(win.isMinimized())win.restore();win.show();win.focus();syncIsland();}
function islandBounds(expanded,theme){const size=island.islandSize?island.islandSize(theme||lastIslandState?.theme,expanded):(expanded?island.ISLAND_SIZE.expanded:island.ISLAND_SIZE.compact);const area=screen.getPrimaryDisplay().workArea;return {width:size.width,height:size.height,x:Math.round(area.x+(area.width-size.width)/2),y:area.y+12};}
async function createIsland(){
  if(islandWin&&!islandWin.isDestroyed())return islandWin;
  islandWin=new BrowserWindow({...islandBounds(false),frame:false,transparent:true,backgroundColor:'#00000000',alwaysOnTop:true,skipTaskbar:true,resizable:false,maximizable:false,minimizable:false,fullscreenable:false,hasShadow:false,show:false,title:'IdeaDrop 灵动岛',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  islandWin.setAlwaysOnTop(true,'floating');
  islandWin.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true});
  harden(islandWin);
  islandWin.on('close',event=>{if(!quitting&&!allowClose){event.preventDefault();islandHiddenOnce=true;islandWin.hide();}});
  islandWin.on('closed',()=>{islandWin=null;});
  islandWin.webContents.once('did-finish-load',()=>{if(lastIslandState&&islandWin&&!islandWin.isDestroyed())islandWin.webContents.send('island:state-push',lastIslandState);});
  if(process.env.IDEADROP_DEV_URL){const url=new URL(process.env.IDEADROP_DEV_URL);url.searchParams.set('island','1');await islandWin.loadURL(url.href);}
  else await islandWin.loadFile(path.join(__dirname,'../dist/index.html'),{query:{island:'1'}});
  return islandWin;
}
const debug=(...a)=>{if(process.env.IDEADROP_DEBUG)console.log('[island]',...a);};
function syncIsland(){
  if(motionLabMode||!island||!win||win.isDestroyed())return;
  const mainVisible=win.isVisible(),mainMinimized=win.isMinimized();
  if(mainVisible&&!mainMinimized)islandHiddenOnce=false;
  debug('sync',{enabled:islandEnabled,mainVisible,mainMinimized,quitting,hiddenOnce:islandHiddenOnce});
  const show=island.shouldShowIsland({enabled:islandEnabled,mainVisible,mainMinimized,quitting})&&!islandHiddenOnce;
  if(show){createIsland().then(w=>{if(!w.isDestroyed()&&!w.isVisible())w.showInactive();}).catch(()=>{});}
  else if(islandWin&&!islandWin.isDestroyed()&&islandWin.isVisible())islandWin.hide();
}
// 退出仍走原流程：主窗口渲染进程先落盘，再弹「是否同时关闭 AI」确认；取消则恢复常驻。
function requestQuit(){if(quitting)return;quitting=true;syncIsland();showMain();win.webContents.send('close:request');}

// 全局速记小窗：热键唤起，记录回传主窗口落盘；失焦自动隐藏（正在输入时由渲染进程决定不关）。
async function createQuick(){
  if(quickWin&&!quickWin.isDestroyed())return quickWin;
  quickWin=new BrowserWindow({width:580,height:240,frame:false,transparent:true,backgroundColor:'#00000000',
    alwaysOnTop:true,skipTaskbar:true,resizable:false,maximizable:false,minimizable:false,fullscreenable:false,
    show:false,title:'IdeaDrop 速记',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  quickWin.setAlwaysOnTop(true,'floating');
  harden(quickWin);
  quickWin.on('blur',()=>{if(quickWin&&!quickWin.isDestroyed()&&quickWin.isVisible())quickWin.hide();});
  quickWin.on('closed',()=>{quickWin=null;});
  if(process.env.IDEADROP_DEV_URL){const url=new URL(process.env.IDEADROP_DEV_URL);url.searchParams.set('quick','1');await quickWin.loadURL(url.href);}
  else await quickWin.loadFile(path.join(__dirname,'../dist/index.html'),{query:{quick:'1'}});
  return quickWin;
}
async function toggleQuick(){
  const w=await createQuick();
  if(w.isVisible()){w.hide();return;}
  const area=screen.getPrimaryDisplay().workArea;
  w.setPosition(Math.round(area.x+(area.width-580)/2),Math.round(area.y+area.height*0.18));
  w.show();w.focus();
  w.webContents.send('quick:show');
}
// 注册全局热键：返回 {ok,hotkey,error}，冲突（被其他应用占用）时明确报错不静默失败。
function registerHotkey(accelerator){
  const value=String(accelerator||'').trim();
  if(!value){globalShortcut.unregister(quickHotkey);quickHotkey='';return {ok:true,hotkey:'',disabled:true};}
  if(!/^[\w+ -]{3,64}$/.test(value))return {ok:false,hotkey:quickHotkey,error:'热键格式无效，例如 CommandOrControl+Shift+Space'};
  const previous=quickHotkey;
  if(previous&&previous!==value)globalShortcut.unregister(previous);
  let ok=false;
  try{ok=globalShortcut.register(value,()=>{toggleQuick().catch(()=>{});});}catch{ok=false;}
  if(!ok){
    if(previous&&previous!==value){try{globalShortcut.register(previous,()=>{toggleQuick().catch(()=>{});});}catch{}}
    return {ok:false,hotkey:previous,error:'热键 '+value+' 注册失败，可能已被其他应用占用，请换一个组合'};
  }
  quickHotkey=value;
  fs.writeFile(path.join(app.getPath('userData'),'quick-hotkey.json'),JSON.stringify({hotkey:value,updateFeedUrl})).catch(()=>{});
  return {ok:true,hotkey:value};
}
app.whenReady().then(async()=>{
  Menu.setApplicationMenu(null);
  domain=await import(pathToFileURL(path.join(__dirname,'../src/domain.mjs')).href);
  island=await import(pathToFileURL(path.join(__dirname,'../src/island.mjs')).href);
  security=await import(pathToFileURL(path.join(__dirname,'../src/security.mjs')).href);
  syncCore=await import(pathToFileURL(path.join(__dirname,'../src/sync/syncCore.mjs')).href);
  aiProviders=await import(pathToFileURL(path.join(__dirname,'../src/ai-providers.mjs')).href);
  syncEngine=createSync(syncCore,security);
  try{const saved=JSON.parse(await fs.readFile(path.join(app.getPath('userData'),'quick-hotkey.json'),'utf8'));
    if(saved.updateFeedUrl)updateFeedUrl=String(saved.updateFeedUrl);
    if(!motionLabMode)registerHotkey(saved.hotkey||quickHotkey);}catch{if(!motionLabMode)registerHotkey(quickHotkey);}
  secrets=new SecretStore(app.getPath('userData'),safeStorage);
  store=new Storage(app.getPath('userData'),domain.validateState,domain.createState);
  win=new BrowserWindow({width:1440,height:960,minWidth:360,minHeight:540,backgroundColor:'#ededeb',show:false,webPreferences:{...(motionLabMode?{}:{preload:path.join(__dirname,'preload.cjs')}),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
  handle('data:load',async()=>{const data=security.sanitizeStateSecrets(await store.load());for(const i of data.items)if(i.path)granted.add(i.path);return data;});
  handle('data:save',async data=>{await store.save(security.sanitizeStateSecrets(data));return true;});
  handle('data:path',()=>app.getPath('userData'));
  handle('data:storage-info',()=>store.info());
  handle('data:backup',async data=>{const clean=security.sanitizeStateSecrets(domain.validateState(data));const r=await dialog.showSaveDialog(win,{defaultPath:'IdeaDrop-备份.json',filters:[{name:'工作台备份',extensions:['json']}]});if(r.canceled)return false;await fs.writeFile(r.filePath,JSON.stringify(clean,null,2));return true;});
  // 恢复备份：先校验大小/结构，再逐项确认路径与接口域名授权（默认全部不授权），未授权项移除后才落盘。
  handle('data:restore',async()=>{
    const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'工作台备份',extensions:['json']}]});
    if(r.canceled)return null;
    const stat=await fs.stat(r.filePaths[0]);
    if(stat.size>security.MAX_BACKUP_BYTES)throw Error('备份文件过大（'+(stat.size/1048576).toFixed(1)+'MB，上限 128MB），已拒绝恢复');
    const data=security.parseBackupText(await fs.readFile(r.filePaths[0],'utf8'),stat.size);
    const risks=security.collectRestoreRisks(data);
    const unsafe=risks.filter(x=>!x.safe).length;
    const choice=await dialog.showMessageBox(win,{type:'warning',buttons:['取消','恢复（全部不授权）','逐项确认授权…'],defaultId:0,cancelId:0,
      message:'恢复将替换当前工作台数据，外部原文件不会改变。备份不含 API Key。',
      detail:'备份含 '+data.items.length+' 条记录、'+data.members.length+' 个 AI 成员。\n其中 '+risks.length+' 项涉及本机文件路径、启动程序或接口域名'+(unsafe?'（'+unsafe+' 项不安全，将直接拒绝）':'')+'。\n默认全部不授权：未授权的路径会被移除、接口域名会被清空，记录本身保留。请选择逐项确认，或直接全部不授权恢复。'});
    if(choice.response===0)return null;
    const approved=new Set();
    if(choice.response===2){
      const consequence={'item-path':'授权后，工作台可打开/预览这个文件。','attachment':'授权后，任务附件可指向这个文件。','member-path':'授权后，工作台可启动这个程序，请确认来源可信。','api-host':'授权后，已保存的 API Key 会发送到这个域名。'};
      for(const risk of risks){
        if(!risk.safe)continue; // 相对/穿越/UNC 等不安全路径不给授权机会
        const ok=await dialog.showMessageBox(win,{type:'question',buttons:['不授权','授权此项'],defaultId:0,cancelId:0,
          message:risk.label,detail:risk.value+'\n\n'+(consequence[risk.kind]||'')});
        if(ok.response===1)approved.add(risk.id);
      }
    }
    const {state,removed}=security.sanitizeRestoredState(data,approved);
    const snapshot=await store.snapshot('pre-restore').catch(()=>null); // 恢复前自动留当前快照，可回滚
    await store.save(state);
    granted.clear();for(const i of state.items)if(i.path)granted.add(i.path);
    return {...state,restoreSummary:{approved:approved.size,removed,snapshot:!!snapshot}};
  });
  // API Key 加密存储与代发请求：明文只在主进程内存中短暂存在，不回传渲染进程。
  handle('secrets:status',()=>secrets.status());
  handle('secrets:set',(id,value)=>secrets.set(id,value));
  handle('secrets:clear',id=>secrets.clear(id));
  handle('secrets:migrate',entries=>secrets.migrate(entries));
  handle('ai:api-run',async(memberId,instruction,input)=>{
    if(typeof instruction!=='string'||typeof input!=='string')throw Error('任务内容无效');
    const payloadError=domain.checkAiPayload(instruction,input);if(payloadError)throw Error(payloadError);
    const state=await store.load();
    const member=state.members.find(m=>m.id===memberId);
    const baseUrl=security.parseBaseUrl(member?.api?.baseUrl);
    if(!member||!baseUrl||!member.api?.model?.trim())throw Error('该 AI 尚未配置接口地址或模型');
    const key=await secrets.get(memberId);
    if(!key)throw Error('该 AI 尚未保存 API Key');
    const base=baseUrl.href.replace(/\/+$/,'');
    const url=base.endsWith('/chat/completions')?base:base+'/chat/completions';
    let res;
    try{
      res=await fetch(url,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(120000),
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
        body:JSON.stringify({model:member.api.model,messages:[
          ...(member.api.systemPrompt?.trim()?[{role:'system',content:member.api.systemPrompt.trim()}]:[]),
          {role:'user',content:instruction+'\n\n'+input}]})});
    }catch(e){throw new Error(domain.classifyApiError(e?.name==='TimeoutError'||e?.name==='AbortError'?'API 请求超时':e));}
    if(res.status>=300&&res.status<400)throw new Error('接口返回重定向，已拒绝跟随（防止 Key 被转发到其他域名）');
    const text=await res.text();
    if(text.length>4*1024*1024)throw new Error('API 返回内容过大，已拒绝');
    if(!res.ok)throw new Error(domain.classifyApiError('API 返回 '+res.status+'：'+text.slice(0,200)));
    let data;try{data=JSON.parse(text);}catch{throw new Error('API 返回不是有效 JSON');}
    const content=data?.choices?.[0]?.message?.content;
    if(!content?.trim())throw new Error('API 未返回内容，可重试或换模型');
    return {text:content.trim(),usage:domain.normalizeUsage(data?.usage)};
  });
  const register=async paths=>{if(!Array.isArray(paths)||paths.length>200)throw Error('文件数量无效');const results=[];for(const p of paths){if(typeof p!=='string'||!path.isAbsolute(p))continue;const stat=await fs.stat(p);if(!stat.isFile())continue;granted.add(p);results.push({path:p,title:path.basename(p),size:stat.size,mtime:stat.mtime.toISOString(),body:/\.(md|txt|csv)$/i.test(p)&&stat.size<2e6?await fs.readFile(p,'utf8'):''});}return results;};
  handle('files:register',register);
  // 素材断链检测：只查已授权（已关联）路径，未授权返回 exists:null 表示未知，不泄露任意路径状态。
  handle('files:status',async paths=>{
    if(!Array.isArray(paths)||paths.length>500)throw Error('文件数量无效');
    const results=[];
    for(const p of paths){
      if(typeof p!=='string'||!granted.has(p)){results.push({path:String(p||''),exists:null});continue;}
      try{const stat=await fs.stat(p);results.push({path:p,exists:stat.isFile(),size:stat.size,mtime:stat.mtime.toISOString()});}
      catch{results.push({path:p,exists:false});}
    }
    return results;
  });
  handle('files:pick',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openFile','multiSelections']});return r.canceled?[]:register(r.filePaths);});
  // 常用入口外部网址：主进程再校验一次，只允许 http/https 交给默认浏览器。
  handle('links:open-external',async url=>{const check=domain.validateExternalUrl(url);if(!check.ok)throw Error(check.error);await shell.openExternal(check.url);return true;});
  handle('files:open',async p=>{if(!granted.has(p))throw Error('请选择或重新关联文件');await fs.access(p);const error=await shell.openPath(p);if(error)throw Error(error);});
  handle('files:preview',async p=>{const bytes=await readGrantedImage(p,granted),image=nativeImage.createFromBuffer(bytes);if(image.isEmpty())throw Error('图片无法解码，请重新关联或查看原文件');const size=image.getSize(),scale=Math.min(1,512/Math.max(size.width,size.height));return image.resize({width:Math.max(1,Math.round(size.width*scale)),height:Math.max(1,Math.round(size.height*scale)),quality:'good'}).toDataURL();});
  handle('ai:pick',async()=>{const filters=process.platform==='win32'?[{name:'应用程序',extensions:['exe','lnk','bat','cmd']}]:process.platform==='darwin'?[{name:'应用程序',extensions:['app']}]:undefined;const r=await dialog.showOpenDialog(win,{properties:['openFile'],...(filters?{filters}:{})});return r.canceled?null:r.filePaths[0];});
  // 25 通用检测：按当前用户环境展开候选路径 + PATH 命令探测，逐个目录项返回结果（找到/未找到都列）。
  handle('ai:detect',async()=>{
    const platform=process.platform;
    const env={LOCALAPPDATA:process.env.LOCALAPPDATA||'',APPDATA:process.env.APPDATA||'',USERPROFILE:process.env.USERPROFILE||'',HOME:process.env.HOME||process.env.USERPROFILE||''};
    const pathDirs=String(process.env.PATH||'').split(path.delimiter).filter(Boolean);
    const exists=async p=>{try{await fs.access(p);return true;}catch{return false;}};
    const results=[];
    for(const entry of aiProviders.LOCAL_AI_CATALOG){
      let hit=null;
      for(const p of aiProviders.expandDetectPaths(entry,platform,env)){if(await exists(p)){hit={path:p,via:'path'};break;}}
      if(!hit)for(const cmd of aiProviders.commandCandidates(entry,platform)){
        for(const dir of pathDirs){const p=path.join(dir,cmd);if(await exists(p)){hit={path:p,via:'command'};break;}}
        if(hit)break;
      }
      results.push({id:entry.id,found:!!hit,path:hit?.path||'',via:hit?.via||''});
    }
    return aiProviders.normalizeDetectResults(results);
  });
  handle('ai:launch',async id=>{const state=await store.load();const member=state.members.find(m=>m.id===id);if(!member?.path||!path.isAbsolute(member.path))throw Error('请先在设置中选择该 AI 的启动文件');await fs.access(member.path);if(launched.has(id)&&launched.get(id).exitCode===null)return {status:'already-open',message:'已从工作台启动过，请在任务栏切换原窗口'};if(/\.(lnk|app)$/i.test(member.path)){const err=await shell.openPath(member.path);if(err)throw Error(err);}else{const child=spawn(member.path,[],{detached:true,stdio:'ignore',shell:false,windowsHide:false});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();launched.set(id,child);}return {status:'opened',message:'已请求打开应用，发送和执行状态请在原窗口确认'};});
  handle('notify',payload=>{
    if(!Notification.isSupported())return false;
    const data=typeof payload==='string'?{body:payload}:(payload||{});
    const note=new Notification({title:String(data.title||'IdeaDrop 工作台').slice(0,80),body:String(data.body||'').slice(0,300)});
    note.on('click',()=>{showMain();if(win&&!win.isDestroyed())win.webContents.send('notify:open',{page:String(data.page||'home'),itemId:String(data.itemId||'')});});
    note.show();return true;
  });
  handle('close:ready',async()=>{
    const choice=await dialog.showMessageBox(win,{type:'question',buttons:['仅关闭工作台','同时尝试关闭 AI','取消'],defaultId:0,cancelId:2,message:'是否同时关闭由工作台启动的 AI？',detail:'请先检查 AI 中未发送的内容和任务。只尝试正常关闭仍能跟踪的进程，不强制终止。手动打开的窗口请自行关闭。'});
    if(choice.response===2){quitting=false;syncIsland();return;}
    if(choice.response===1)for(const child of launched.values())if(child.exitCode===null)await new Promise(resolve=>{const p=spawn('taskkill.exe',['/PID',String(child.pid),'/T'],{shell:false,windowsHide:true,stdio:'ignore'});p.once('error',()=>resolve());p.once('exit',()=>resolve());});
    quitting=true;allowClose=true;if(islandWin&&!islandWin.isDestroyed())islandWin.destroy();win.close();
  });

  // ---------- 第二阶段：数据自由包 / 同步 / MCP / 速记 / 更新 ----------
  handle('data:snapshot',async label=>store.snapshot(['pre-restore','pre-sync'].includes(label)?label:'pre-sync'));
  // 审计第三批 #11：批量导出上限与大库对齐（旧 5000 文件整包拒绝，3000+ 条目即可能撞线）。
  // 放宽到 50000 个文件，另加总量上限防一次性写爆磁盘/IPC；超限明确报错说明原因。
  const checkExportFiles=files=>{
    if(!Array.isArray(files)||!files.length)throw Error('导出文件列表无效');
    if(files.length>50000)throw Error('导出文件过多（'+files.length+' 个，上限 50000），请分批导出或先归档部分内容');
    let total=0;
    for(const f of files){
      if(!f||typeof f.path!=='string'||typeof f.content!=='string'||f.content.length>16*1024*1024)throw Error('导出文件无效');
      if(f.path.includes('..')||path.isAbsolute(f.path))throw Error('导出路径无效');
      total+=f.content.length;
      if(total>512*1024*1024)throw Error('导出内容总量过大（上限 512MB），请分批导出');
    }
    return files;
  };
  handle('export:save-file',async file=>{
    const [item]=checkExportFiles([file]);
    const r=await dialog.showSaveDialog(win,{defaultPath:path.basename(item.path)});
    if(r.canceled)return false;
    await fs.writeFile(r.filePath,item.content,'utf8');return r.filePath;
  });
  handle('export:save-bundle',async files=>{
    checkExportFiles(files);
    const r=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory'],title:'选择导出文件夹（将写入 Markdown/CSV 文件）'});
    if(r.canceled)return false;
    const root=r.filePaths[0];
    for(const f of files){
      const target=path.join(root,f.path);
      await fs.mkdir(path.dirname(target),{recursive:true});
      await fs.writeFile(target,f.content,'utf8');
    }
    return {dir:root,count:files.length};
  });
  handle('sync:pick-folder',async()=>{
    const r=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory'],title:'选择同步文件夹（如网盘同步目录）'});
    return r.canceled?null:r.filePaths[0];
  });
  const syncBackend=async config=>{
    if(config?.kind==='folder'){
      if(!config.dir||!path.isAbsolute(config.dir))throw Error('请先选择同步文件夹');
      await fs.mkdir(config.dir,{recursive:true});
      return folderBackend(config.dir);
    }
    if(config?.kind==='webdav'){
      const check=syncCore.validateWebDavUrl(config.url);
      if(!check.ok)throw Error(check.message);
      const password=await secrets.get('webdav-password');
      if(!password)throw Error('尚未保存 WebDAV 密码，请在设置中填写（加密保存）');
      return webdavBackend(check.url,String(config.username||''),password);
    }
    throw Error('同步方式无效');
  };
  // 同步下载不在主进程直接落盘：返回远端数据+风险清单，渲染进程审查后应用（同恢复备份口径）。
  handle('sync:now',async(config,base)=>{
    const state=security.sanitizeStateSecrets(await store.load());
    return syncEngine.syncNow(await syncBackend(config),state,base||null,process.platform);
  });
  handle('sync:keep-local',async config=>{
    const state=security.sanitizeStateSecrets(await store.load());
    return syncEngine.resolveKeepLocal(await syncBackend(config),state,process.platform);
  });
  handle('sync:hash',state=>syncEngine.hashState(security.sanitizeStateSecrets(state)));
  handle('sync:webdav-test',async config=>{
    const backend=await syncBackend({...config,kind:'webdav'});
    await backend.test();return true;
  });
  // MCP：配置由渲染进程传入并在此复验；env/请求头密钥从加密存储按名注入，不回传、不进日志。
  const mcpClientFor=async rawConfig=>{
    const config=validateServerConfig(rawConfig);
    const key=config.id+':'+JSON.stringify(config);
    if(mcpClients.has(key))return mcpClients.get(key);
    const injected={};
    for(const name of (config.envKeys||config.headerKeys||[])){
      const value=await secrets.get('mcp-'+config.id+'-'+name).catch(()=>'');
      if(value)injected[name]=config.transport==='http'&&/^authorization$/i.test(name)&&!/^Bearer\s/i.test(value)?'Bearer '+value:value;
    }
    for(const [oldKey,oldClient] of mcpClients)
      if(oldKey.startsWith(config.id+':')&&oldKey!==key){try{oldClient.close();}catch{}mcpClients.delete(oldKey);}
    const client=new McpClient(config,injected);
    mcpClients.set(key,client);
    return client;
  };
  handle('mcp:list-tools',async config=>{
    const client=await mcpClientFor(config);
    return {tools:await client.listTools(30000),serverInfo:client.serverInfo};
  });
  handle('mcp:call-tool',async(config,name,args)=>{
    if(typeof name!=='string'||!name)throw Error('工具名无效');
    const client=await mcpClientFor(config);
    return client.callTool(name,args&&typeof args==='object'?args:{},60000);
  });
  handle('mcp:demo-config',()=>({id:'demo',name:'内置示例 server',transport:'stdio',
    command:process.execPath,runAsNode:true,args:[path.join(__dirname,'../scripts/mcp-demo-server.mjs')],
    note:'示例 server 只提供时间/回显/加法工具，不读文件不联网'}));
  handle('hotkey:set',accelerator=>registerHotkey(accelerator));
  handle('hotkey:get',()=>({hotkey:quickHotkey,registered:quickHotkey?globalShortcut.isRegistered(quickHotkey):false}));
  handleFrom(()=>quickWin,'quick:capture',payload=>{
    const kind=payload?.kind==='todo'?'todo':'idea';
    const title=String(payload?.title||'').trim().slice(0,500);
    if(!title)throw Error('内容为空');
    if(!win||win.isDestroyed())throw Error('工作台未运行，记录未保存');
    win.webContents.send('quick:capture',{kind,title});
    if(quickWin&&!quickWin.isDestroyed())quickWin.hide();
    return true;
  });
  handleFrom(()=>quickWin,'quick:close',()=>{if(quickWin&&!quickWin.isDestroyed())quickWin.hide();return true;});
  // 动效台入口：仅开发服务（IDEADROP_DEV_URL 为本机 http）下新开窗口加载 motion-lab.html；
  // 正式包未包含动效台（依赖源码资产登记），明确报错并给出 npm 命令，不打开不存在的页面。
  let motionLabWin=null;
  handle('motion-lab:open',async()=>{
    const devUrl=process.env.IDEADROP_DEV_URL||'';
    let target=null;
    try{const u=new URL(devUrl);if(u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)&&!u.username&&!u.password)target=new URL('/motion-lab.html',u.href).href;}catch{}
    if(!target)throw Error('动效台未打进正式安装包（依赖源码目录）。请在源码目录运行 npm run motion-lab 打开；用开发服务启动工作台时，可从应用内入口直接打开。');
    if(motionLabWin&&!motionLabWin.isDestroyed()){motionLabWin.show();motionLabWin.focus();return {status:'already-open',message:'动效台已打开，已切换到它的窗口'};}
    motionLabWin=new BrowserWindow({width:1440,height:960,minWidth:900,minHeight:600,backgroundColor:'#ededeb',title:'IdeaDrop 动效台',webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
    harden(motionLabWin);
    motionLabWin.on('closed',()=>{motionLabWin=null;});
    try{await motionLabWin.loadURL(target);}catch(e){motionLabWin.destroy();motionLabWin=null;throw Error('动效台页面加载失败（'+target+'）：请确认开发服务正在运行，或在源码目录运行 npm run motion-lab。');}
    motionLabWin.show();motionLabWin.focus();
    return {status:'opened',message:'已在新窗口打开动效台'};
  });
  // 自动更新（electron-updater）：未打包/未配置更新源时明确返回状态，不伪造成功。
  let autoUpdater=null;
  const getUpdater=()=>{
    if(autoUpdater)return autoUpdater;
    try{autoUpdater=require('electron-updater').autoUpdater;}catch{return null;}
    autoUpdater.autoDownload=false;
    autoUpdater.on('update-available',info=>win?.webContents.send('update:event',{status:'available',version:info?.version||''}));
    autoUpdater.on('update-not-available',()=>win?.webContents.send('update:event',{status:'latest'}));
    autoUpdater.on('download-progress',p=>win?.webContents.send('update:event',{status:'downloading',percent:Math.round(p?.percent||0)}));
    autoUpdater.on('update-downloaded',info=>win?.webContents.send('update:event',{status:'downloaded',version:info?.version||''}));
    autoUpdater.on('error',e=>win?.webContents.send('update:event',{status:'error',message:String(e?.message||e).slice(0,300)}));
    return autoUpdater;
  };
  handle('update:status',()=>({version:app.getVersion(),packaged:app.isPackaged,feedUrl:updateFeedUrl,
    available:!!getUpdater(),...domain.updateSourceState({desktop:true,packaged:app.isPackaged,feedUrl:updateFeedUrl})}));
  handle('update:set-feed',url=>{
    const value=String(url||'').trim();
    if(value){let parsed;try{parsed=new URL(value);}catch{throw Error('更新源地址无效');}
      if(parsed.protocol!=='https:')throw Error('更新源必须为 https 地址');
      if(domain.isPlaceholderUpdateFeed(value))throw Error('example.com 是占位地址，不是正式更新源；请填真实更新源的 https 地址');}
    updateFeedUrl=value;
    fs.writeFile(path.join(app.getPath('userData'),'quick-hotkey.json'),JSON.stringify({hotkey:quickHotkey,updateFeedUrl})).catch(()=>{});
    return updateFeedUrl;
  });
  handle('update:check',async()=>{
    const source=domain.updateSourceState({desktop:true,packaged:app.isPackaged,feedUrl:updateFeedUrl});
    if(!source.canCheck)return {status:source.status,message:source.message};
    const updater=getUpdater();
    if(!updater)return {status:'error',message:'electron-updater 未可用'};
    if(updateFeedUrl)updater.setFeedURL({provider:'generic',url:updateFeedUrl});
    const result=await updater.checkForUpdates();
    return {status:result?.isUpdateAvailable?'available':'latest',version:result?.updateInfo?.version||app.getVersion()};
  });
  handle('update:download',async()=>{
    const source=domain.updateSourceState({desktop:true,packaged:app.isPackaged,feedUrl:updateFeedUrl});
    if(!source.canCheck)return {status:source.status,message:source.message};
    const updater=getUpdater();if(!updater)throw Error('electron-updater 未可用');
    await updater.downloadUpdate();return {status:'downloaded'};
  });
  handle('update:install',()=>{
    const source=domain.updateSourceState({desktop:true,packaged:app.isPackaged,feedUrl:updateFeedUrl});
    if(!source.canCheck)return {status:source.status,message:source.message};
    const updater=getUpdater();if(!updater)throw Error('electron-updater 未可用');
    quitting=true;allowClose=true;updater.quitAndInstall();return {status:'installing'};
  });
  // API 对话（tool-calling）：与 ai:api-run 同一鉴权/重定向/大小防护，额外透传 tools。
  handle('ai:api-chat',async(memberId,messages,tools)=>{
    if(!Array.isArray(messages)||!messages.length||messages.length>64)throw Error('对话消息无效');
    const serialized=JSON.stringify(messages);
    if(serialized.length>600000)throw Error('对话内容过长，已拒绝');
    const state=await store.load();
    const member=state.members.find(m=>m.id===memberId);
    const baseUrl=security.parseBaseUrl(member?.api?.baseUrl);
    if(!member||!baseUrl||!member.api?.model?.trim())throw Error('该 AI 尚未配置接口地址或模型');
    const key=await secrets.get(memberId);
    if(!key)throw Error('该 AI 尚未保存 API Key');
    const base=baseUrl.href.replace(/\/+$/,'');
    const url=base.endsWith('/chat/completions')?base:base+'/chat/completions';
    let res;
    try{
      res=await fetch(url,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(120000),
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
        body:JSON.stringify({model:member.api.model,messages,
          ...(Array.isArray(tools)&&tools.length?{tools,tool_choice:'auto'}:{})})});
    }catch(e){throw new Error(domain.classifyApiError(e?.name==='TimeoutError'||e?.name==='AbortError'?'API 请求超时':e));}
    if(res.status>=300&&res.status<400)throw new Error('接口返回重定向，已拒绝跟随（防止 Key 被转发到其他域名）');
    const text=await res.text();
    if(text.length>4*1024*1024)throw new Error('API 返回内容过大，已拒绝');
    if(!res.ok)throw new Error(domain.classifyApiError('API 返回 '+res.status+'：'+text.slice(0,200)));
    let data;try{data=JSON.parse(text);}catch{throw new Error('API 返回不是有效 JSON');}
    const message=data?.choices?.[0]?.message||{};
    const toolCalls=(message.tool_calls||[]).map(c=>({id:c.id||'',name:c.function?.name||'',args:c.function?.arguments||'{}'}))
      .filter(c=>c.name);
    if(!message.content?.trim()&&!toolCalls.length)throw new Error('API 未返回内容，可重试或换模型');
    return {content:String(message.content||''),toolCalls,usage:domain.normalizeUsage(data?.usage)};
  });
  harden(win);
  // 灵动岛 IPC：状态发布只认主窗口，快速记录/打开/退出只认岛窗口。
  handle('island:state',state=>{lastIslandState=island.sanitizeIslandState(state);islandEnabled=lastIslandState.enabled;if(islandWin&&!islandWin.isDestroyed())islandWin.webContents.send('island:state-push',lastIslandState);syncIsland();return true;});
  handle('island:enabled',enabled=>{islandEnabled=!!enabled;syncIsland();return islandEnabled;});
  handleFrom(()=>islandWin,'island:get-state',()=>lastIslandState);
  handleFrom(()=>islandWin,'island:capture',payload=>{const capture=island.sanitizeCapture(payload);if(!win||win.isDestroyed())throw Error('工作台未运行，记录未保存');win.webContents.send('island:capture',capture);return true;});
  handleFrom(()=>islandWin,'island:open-main',()=>{showMain();return true;});
  // 23b 磁贴深链：清洗目标后唤起主窗口并回传，主窗口落到对应页/条目。
  handleFrom(()=>islandWin,'island:open-target',payload=>{const target=island.sanitizeIslandOpen(payload);if(!target)throw Error('未知跳转目标');showMain();if(win&&!win.isDestroyed())win.webContents.send('island:open-target',target);return true;});
  handleFrom(()=>islandWin,'island:resize',payload=>{if(islandWin&&!islandWin.isDestroyed()){const expanded=typeof payload==='object'?!!payload?.expanded:!!payload;const theme=typeof payload==='object'?island.normalizeIslandTheme(payload?.theme):undefined;const bounds=islandBounds(expanded,theme),current=islandWin.getBounds();
    // 形变中间尺寸：渲染进程先要 max(旧,新) 防裁切，动画结束再发目标尺寸；钳制防异常载荷撑坏小窗。
    if(typeof payload==='object'&&Number.isFinite(payload.width)&&Number.isFinite(payload.height)){bounds.width=Math.min(980,Math.max(300,Math.round(payload.width)));bounds.height=Math.min(520,Math.max(60,Math.round(payload.height)));}
    islandWin.setBounds({...bounds,x:Math.round(current.x+(current.width-bounds.width)/2)});}return true;});
  // 岛上切换主题：清洗后回传主窗口落盘（settings.islandTheme），主窗口再 publish 回岛确认。
  handleFrom(()=>islandWin,'island:set-theme',theme=>{const value=island.normalizeIslandTheme(theme);if(lastIslandState)lastIslandState={...lastIslandState,theme:value};if(win&&!win.isDestroyed())win.webContents.send('island:theme',value);return value;});
  handleFrom(()=>islandWin,'island:context-menu',()=>{Menu.buildFromTemplate([
    {label:'打开工作台',click:()=>showMain()},
    {label:'灵动岛主题',submenu:island.ISLAND_THEMES.map(t=>({label:t.no+' '+t.label,type:'radio',checked:lastIslandState?.theme===t.id,click:()=>{if(lastIslandState)lastIslandState={...lastIslandState,theme:t.id};if(islandWin&&!islandWin.isDestroyed())islandWin.webContents.send('island:state-push',lastIslandState);if(win&&!win.isDestroyed())win.webContents.send('island:theme',t.id);}}))},
    {label:'隐藏灵动岛（本次）',click:()=>{islandHiddenOnce=true;syncIsland();}},
    {type:'separator'},
    {label:'退出 IdeaDrop',click:()=>requestQuit()},
  ]).popup({window:islandWin});return true;});
  handleFrom(()=>islandWin,'island:drag',payload=>{if(islandWin&&!islandWin.isDestroyed()){const dx=Math.max(-80,Math.min(80,Number(payload?.dx)||0)),dy=Math.max(-80,Math.min(80,Number(payload?.dy)||0));const b=islandWin.getBounds(),area=screen.getDisplayMatching(b).workArea;islandWin.setPosition(Math.round(Math.max(area.x-b.width+80,Math.min(area.x+area.width-80,b.x+dx))),Math.round(Math.max(area.y,Math.min(area.y+area.height-60,b.y+dy))));}return true;});
  handleFrom(()=>islandWin,'island:quit',()=>{requestQuit();return true;});
  win.on('minimize',()=>{quitting=false;syncIsland();});
  win.on('restore',()=>syncIsland());
  win.on('show',()=>syncIsland());
  win.on('hide',()=>syncIsland());
  win.on('close',event=>{debug('main close',{islandEnabled,quitting,allowClose});
    if(motionLabMode||allowClose)return;
    event.preventDefault();
    // 开灵动岛时关主窗口 = 收进灵动岛常驻（数据已实时落盘）；退出走岛内按钮/右键菜单。
    // 关灵动岛或已在退出流程时，保持原有关闭确认流程。
    if(islandEnabled&&!quitting){win.hide();syncIsland();}
    else win.webContents.send('close:request');
  });
  win.once('ready-to-show',()=>win.show());
  if(process.env.IDEADROP_DEV_URL)await win.loadURL(process.env.IDEADROP_DEV_URL);else await win.loadFile(path.join(__dirname,'../dist/index.html'));
  if(process.env.IDEADROP_OPEN_QUICK==='1')await toggleQuick(); // 验收/截图用：启动即打开速记窗
});
app.on('before-quit',()=>{quitting=true;try{globalShortcut.unregisterAll();}catch{}for(const c of mcpClients.values())try{c.close();}catch{}});
app.on('window-all-closed',()=>app.quit());
