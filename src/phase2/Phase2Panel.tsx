// 第二阶段设置面板：数据自由包（导出/同步）、MCP 工具、速记与提醒、自动更新。
import {useEffect,useState} from 'react';
import {Download,FolderSync,Plug,Zap,Bell,RefreshCw,AlertTriangle,ShieldCheck} from 'lucide-react';
import {exportBundle,bundleToSingleMarkdown,todosToCsv,itemsToCsv} from '../export/exporters.mjs';
import {syncStatusText,validateWebDavUrl} from '../sync/syncCore.mjs';
import {BUILTIN_TOOLS,classifyTool} from '../mcp/mcpCore.mjs';
import {updateSourceState,isPlaceholderUpdateFeed} from '../domain.mjs';

type Row=Record<string,any>;
const desktop=()=>(window as any).desktop;
const isDesktop=()=>!!desktop()?.sync;
function downloadBlob(name:string,content:string,type='text/markdown;charset=utf-8'){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const kindLabel=(k:string)=>({readonly:'只读',write:'写操作',danger:'危险'} as Row)[k]||k;

export default function Phase2Panel({state,update,message,onSyncNow,onKeepLocal,onApplyDownload}:{
  state:Row,update:(fn:(n:any)=>void)=>Promise<any>,message:(t:string,o?:any)=>void,
  onSyncNow:()=>Promise<any>,onKeepLocal:()=>Promise<any>,
  onApplyDownload:(result:any,approved:Set<string>)=>Promise<void>,
}){
  const s=state,settings=s.settings;
  const sync=settings.sync||{},mcp=settings.mcp||{servers:[]},notify=settings.notify||{};
  const [busy,setBusy]=useState('');
  const [review,setReview]=useState<any>(null); // 同步下载/冲突审查
  const [approved,setApproved]=useState<string[]>([]);
  const [webdavPassword,setWebdavPassword]=useState('');
  const [hasWebdavPassword,setHasWebdavPassword]=useState(false);
  const [serverDraft,setServerDraft]=useState<Row>({name:'',transport:'stdio',command:'',args:'',url:'',secretName:'',secretValue:''});
  const [bindMember,setBindMember]=useState(s.members[0]?.id||'');
  const [hotkeyDraft,setHotkeyDraft]=useState(settings.quickHotkey||'CommandOrControl+Shift+Space');
  const [updateInfo,setUpdateInfo]=useState<Row>({status:'idle',message:''});
  const [feedDraft,setFeedDraft]=useState('');
  const setSync=(patch:Row)=>update(n=>{n.settings.sync={...n.settings.sync,...patch};});
  const setMcp=(patch:Row)=>update(n=>{n.settings.mcp={...n.settings.mcp,...patch};});
  const setNotify=(patch:Row)=>update(n=>{n.settings.notify={...n.settings.notify,...patch};});

  useEffect(()=>{if(isDesktop())desktop().secrets.status()
    .then((st:any)=>setHasWebdavPassword(!!st.has?.['webdav-password'])).catch(()=>{});
    if(isDesktop())desktop().update.status().then((st:any)=>{setUpdateInfo((v:Row)=>({...v,...st}));setFeedDraft(st.feedUrl||'');}).catch(()=>{});
    if(isDesktop())return desktop().update.onEvent((e:any)=>setUpdateInfo((v:Row)=>({...v,...e,
      message:e.status==='available'?`发现新版本 ${e.version}`:e.status==='latest'?'已是最新版本'
        :e.status==='downloading'?`下载中 ${e.percent}%`:e.status==='downloaded'?`新版本 ${e.version} 已下载，可重启安装`
        :e.status==='error'?'更新出错：'+e.message:v.message})));
  },[]);

  const run=async(key:string,fn:()=>Promise<void>)=>{
    if(busy)return;setBusy(key);
    try{await fn();}catch(e:any){message(e?.message||String(e),{type:'error'});}finally{setBusy('');}
  };
  // ---- 导出 ----
  const exportAll=()=>run('export-all',async()=>{
    const files=exportBundle(s);
    if(isDesktop()){
      const r=await desktop().exportBundle(files);
      if(r)message(`已导出 ${r.count} 个文件到 ${r.dir}`);
    }else{
      downloadBlob('IdeaDrop-全部导出.md',bundleToSingleMarkdown(s));
      message('浏览器版已下载合并 Markdown（桌面版可按文件夹批量导出）');
    }
  });
  const exportCsv=(which:string)=>run('export-csv',async()=>{
    const projectName=(id:string)=>s.projects.find((p:Row)=>p.id===id)?.title||'';
    const file=which==='todos'
      ?{path:'待办.csv',content:todosToCsv(s.items)}
      :{path:'全部条目.csv',content:(itemsToCsv as any)(s.items,projectName)};
    if(isDesktop()){const r=await desktop().exportFile(file);if(r)message('已导出 '+r);}
    else{downloadBlob(file.path,file.content,'text/csv;charset=utf-8');message('已下载 '+file.path);}
  });
  // ---- 同步 ----
  const doSync=()=>run('sync',async()=>{
    const result=await onSyncNow();
    if(result?.action==='download-pending'||result?.action==='conflict'){
      setReview(result);setApproved([]);
      message(result.action==='conflict'?'发现同步冲突：本地版已存为冲突副本，请选择保留哪一版':'远端有更新，请确认后应用',{type:'error'});
    }
  });
  const applyReview=()=>run('apply',async()=>{
    await onApplyDownload(review,new Set(approved));setReview(null);
  });
  const keepLocal=()=>run('keep-local',async()=>{await onKeepLocal();setReview(null);});
  // ---- MCP ----
  const discovered:Row[]=mcp.toolsCache||[];
  const allTools=[...BUILTIN_TOOLS,...discovered];
  const member=s.members.find((m:Row)=>m.id===bindMember);
  const bound:string[]=member?.tools||[];
  const toggleBind=(toolId:string)=>update(n=>{
    const m=n.members.find((x:Row)=>x.id===bindMember);if(!m)return;
    const list:string[]=m.tools||[];
    m.tools=list.includes(toolId)?list.filter(t=>t!==toolId):[...list,toolId];
  });
  const addServer=(config:Row)=>run('mcp-add',async()=>{
    if(!isDesktop())throw new Error('MCP 本地 server 需要桌面版；浏览器版只能用内置工具');
    const id=config.id||('mcp-'+Date.now().toString(36));
    const server:Row={...config,id};
    if(serverDraft.secretName&&serverDraft.secretValue){
      await desktop().secrets.set('mcp-'+id+'-'+serverDraft.secretName,serverDraft.secretValue);
      if(server.transport==='http')server.headerKeys=[serverDraft.secretName];
      else server.envKeys=[serverDraft.secretName];
    }
    await setMcp({servers:[...(mcp.servers||[]).filter((x:Row)=>x.id!==id),server]});
    setServerDraft({name:'',transport:'stdio',command:'',args:'',url:'',secretName:'',secretValue:''});
    message('MCP server 已添加，点「发现工具」拉取工具列表');
  });
  const discover=(server:Row)=>run('mcp-discover-'+server.id,async()=>{
    const {tools,serverInfo}=await desktop().mcp.listTools(server);
    const rest=discovered.filter(t=>t.serverId!==server.id);
    await setMcp({toolsCache:[...rest,...tools]});
    message(`已发现 ${tools.length} 个工具${serverInfo?.name?'（'+serverInfo.name+'）':''}，在下方绑定给 AI 员工`);
  });
  const removeServer=(server:Row)=>run('mcp-remove',async()=>{
    await setMcp({servers:(mcp.servers||[]).filter((x:Row)=>x.id!==server.id),
      toolsCache:discovered.filter(t=>t.serverId!==server.id)});
    message('已移除 MCP server（已保存的密钥可在系统凭据中另行清理）');
  });

  return <>
  <section className="panel wide" id="settings-sync" data-settings-section="sync" data-testid="phase2-data">
    <h2><FolderSync size={16}/> 数据自由包：导出与同步</h2>
    <p className="muted">导出不含 API Key 与同步密码。</p>
    <div className="row">
      <button disabled={!!busy} onClick={exportAll}><Download size={15}/> 导出全部（Markdown+CSV）</button>
      <button disabled={!!busy} onClick={()=>exportCsv('todos')}>导出待办 CSV</button>
      <button disabled={!!busy} onClick={()=>exportCsv('items')}>导出全部条目 CSV</button>
    </div>
    {!isDesktop()&&<p className="muted"><AlertTriangle size={14}/> 浏览器版仅导出；同步需桌面版。</p>}
    {isDesktop()&&<>
      <div className="segmented" role="tablist" aria-label="同步方式">
        <button className={sync.kind!=='webdav'?'active':''} onClick={()=>setSync({kind:'folder'})}>文件夹同步</button>
        <button className={sync.kind==='webdav'?'active':''} onClick={()=>setSync({kind:'webdav'})}>WebDAV 同步</button>
      </div>
      {sync.kind!=='webdav'
        ?<div className="row"><span className="muted">{sync.dir||'尚未选择同步文件夹（可选网盘同步目录）'}</span>
          <button onClick={()=>run('pick',async()=>{const dir=await desktop().sync.pickFolder();if(dir)await setSync({dir});})}>选择文件夹</button></div>
        :<div className="sync-webdav">
          <label>WebDAV 地址<input aria-label="WebDAV 地址" placeholder="https://dav.example.com/dav" defaultValue={sync.webdavUrl||''}
            onBlur={e=>setSync({webdavUrl:e.target.value.trim()})}/></label>
          <label>账号<input aria-label="WebDAV 账号" defaultValue={sync.webdavUser||''}
            onBlur={e=>setSync({webdavUser:e.target.value.trim()})}/></label>
          <label>密码{hasWebdavPassword?'（已加密保存，留空不改）':''}
            <input aria-label="WebDAV 密码" type="password" value={webdavPassword} placeholder="应用专用密码"
              onChange={e=>setWebdavPassword(e.target.value)}/></label>
          <div className="row">
            <button disabled={!webdavPassword} onClick={()=>run('webdav-pw',async()=>{
              await desktop().secrets.set('webdav-password',webdavPassword);
              setWebdavPassword('');setHasWebdavPassword(true);message('WebDAV 密码已加密保存（不明文落盘）');})}>保存密码</button>
            <button disabled={!!busy} onClick={()=>run('webdav-test',async()=>{
              const check=validateWebDavUrl(sync.webdavUrl);
              if(!check.ok)throw new Error(check.message);
              await desktop().sync.webdavTest({url:check.url,username:sync.webdavUser||''});
              message('WebDAV 连接测试成功');})}>连接测试</button>
          </div>
        </div>}
      <div className="row">
        <button className="primary" disabled={!!busy} onClick={doSync}>{busy==='sync'?'同步中…':'立即同步'}</button>
        <label><input type="checkbox" checked={!!sync.auto} onChange={e=>setSync({auto:e.target.checked})}/> 自动同步</label>
        <label>间隔（分钟）<input type="number" min="5" max="1440" style={{width:70}} defaultValue={sync.intervalMin||30}
          onBlur={e=>setSync({intervalMin:Math.max(5,Math.min(1440,Number(e.target.value)||30))})}/></label>
      </div>
      <p className="muted" data-testid="sync-status">状态：{syncStatusText(sync.lastStatus)}
        {sync.lastAt?' · 上次 '+new Date(sync.lastAt).toLocaleString('zh-CN'):''}
        {sync.lastMessage?' · '+sync.lastMessage:''}</p>
      <p className="muted">冲突保留副本请你选择，不静默覆盖。</p>
    </>}
  </section>

  <section className="panel wide" id="settings-mcp" data-settings-section="mcp" data-testid="phase2-mcp">
    <h2><Plug size={16}/> MCP 工具：让 AI 员工调用工具</h2>
    <p className="muted">只读自动执行，写/危险先确认。</p>
    <label>确认策略<select aria-label="工具确认策略" value={mcp.confirmPolicy||'write'}
      onChange={e=>setMcp({confirmPolicy:e.target.value})}>
      <option value="write">写/危险操作需确认（推荐）</option>
      <option value="all">全部工具都需确认</option>
      <option value="none">全部自动执行（有风险）</option>
    </select></label>
    {mcp.confirmPolicy==='none'&&<p className="form-save-error"><AlertTriangle size={14}/> 已关闭确认：AI 可直接执行写/危险工具，请只绑定可信工具。</p>}
    <h3>内置工具</h3>
    <ul className="tool-list">{BUILTIN_TOOLS.map((t:Row)=><li key={t.id}><strong>{t.name}</strong>
      <span className="pill">{kindLabel(classifyTool(t))}</span><span className="muted">{t.description}</span></li>)}</ul>
    <h3>MCP server</h3>
    {!isDesktop()&&<p className="muted">浏览器版仅内置工具。</p>}
    {(mcp.servers||[]).map((server:Row)=><div className="row" key={server.id}>
      <strong>{server.name}</strong><span className="muted">{server.transport==='http'?server.url:server.command+' '+(server.args||[]).join(' ')}</span>
      <button disabled={!!busy} onClick={()=>discover(server)}>发现工具</button>
      <button className="danger" disabled={!!busy} onClick={()=>removeServer(server)}>移除</button>
    </div>)}
    {isDesktop()&&<div className="mcp-add">
      <div className="row">
        <button disabled={!!busy} onClick={()=>run('mcp-demo',async()=>{
          const config=await desktop().mcp.demoConfig();await addServer(config);})}>添加内置示例 server（时间/回显/加法）</button>
      </div>
      <label>名称<input aria-label="MCP server 名称" value={serverDraft.name} onChange={e=>setServerDraft({...serverDraft,name:e.target.value})}/></label>
      <label>类型<select aria-label="MCP server 类型" value={serverDraft.transport}
        onChange={e=>setServerDraft({...serverDraft,transport:e.target.value})}>
        <option value="stdio">本地命令（stdio）</option><option value="http">远程 HTTP/SSE</option></select></label>
      {serverDraft.transport==='stdio'
        ?<><label>启动命令<input aria-label="MCP 启动命令" placeholder="例如 npx" value={serverDraft.command}
            onChange={e=>setServerDraft({...serverDraft,command:e.target.value})}/></label>
          <label>参数（空格分隔）<input aria-label="MCP 启动参数" placeholder="-y @modelcontextprotocol/server-filesystem D:/notes"
            value={serverDraft.args} onChange={e=>setServerDraft({...serverDraft,args:e.target.value})}/></label>
          <p className="form-save-error"><AlertTriangle size={14}/> 警告：本地 MCP server 等同在本机运行一个程序，它能访问你的文件与网络。只添加来源可信的 server。</p></>
        :<label>服务地址<input aria-label="MCP 服务地址" placeholder="https://example.com/mcp" value={serverDraft.url}
            onChange={e=>setServerDraft({...serverDraft,url:e.target.value})}/></label>}
      <label>{serverDraft.transport==='http'?'请求头名（如 Authorization）':'环境变量名（如 API_KEY）'}
        <input aria-label="MCP 密钥名" value={serverDraft.secretName} onChange={e=>setServerDraft({...serverDraft,secretName:e.target.value.trim()})}/></label>
      <label>密钥值（加密保存，不进日志/备份）<input aria-label="MCP 密钥值" type="password" value={serverDraft.secretValue}
        onChange={e=>setServerDraft({...serverDraft,secretValue:e.target.value})}/></label>
      <button disabled={!!busy} onClick={()=>addServer(serverDraft.transport==='stdio'
        ?{name:serverDraft.name||serverDraft.command,transport:'stdio',command:serverDraft.command,
          args:serverDraft.args.split(/\s+/).filter(Boolean)}
        :{name:serverDraft.name||serverDraft.url,transport:'http',url:serverDraft.url})}>添加 server</button>
    </div>}
    <h3>绑定给 AI 员工</h3>
    <label>员工<select aria-label="绑定工具的员工" value={bindMember} onChange={e=>setBindMember(e.target.value)}>
      {s.members.map((m:Row)=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <div className="tool-bind">
      {allTools.map((t:Row)=><label key={t.id}>
        <input type="checkbox" checked={bound.includes(t.id)} onChange={()=>toggleBind(t.id)}/>
        {t.name}<span className="pill">{kindLabel(classifyTool(t))}</span>
        <span className="muted">{t.source==='builtin'?'内置':t.serverId} · {t.description}</span></label>)}
      {!discovered.length&&<p className="muted">尚未发现外部工具：添加 server 后点「发现工具」。</p>}
    </div>
    <h3>最近工具调用记录</h3>
    {(s.toolLog||[]).length
      ?<ul className="tool-log">{[...(s.toolLog||[])].slice(-10).reverse().map((log:Row,idx:number)=>
        <li key={idx}><span className="pill">{log.status==='ok'?'成功':log.status==='denied'?'已拒绝':'失败'}</span>
          <strong>{log.toolName}</strong><span className="muted">{log.memberName||''} · {new Date(log.at).toLocaleString('zh-CN')}
          {log.durationMs!=null?' · '+log.durationMs+'ms':''}</span>
          <div className="muted">参数：{log.args}；结果：{String(log.result||'').slice(0,160)}</div></li>)}</ul>
      :<p className="muted">还没有工具调用记录。给员工绑定工具后交给它一个任务即可。</p>}
  </section>

  <section className="panel wide" id="settings-notify" data-settings-section="notify" data-testid="phase2-notify">
    <h2><Zap size={16}/> 全局速记与提醒通知</h2>
    <div className="row">
      <label>速记热键<input aria-label="速记热键" value={hotkeyDraft} onChange={e=>setHotkeyDraft(e.target.value)}/></label>
      <button disabled={!!busy} onClick={()=>run('hotkey',async()=>{
        await update(n=>{n.settings.quickHotkey=hotkeyDraft.trim();});
        if(isDesktop()){
          const r=await desktop().hotkey.set(hotkeyDraft.trim());
          if(!r.ok)throw new Error(r.error);
          message('全局热键已生效：'+r.hotkey+'（任意应用中按下唤起速记窗）');
        }else message('浏览器版：页面内按 Ctrl+Shift+Space 打开速记（全局热键需桌面版）');
      })}>保存热键</button>
    </div>
    <p className="muted">{isDesktop()?'全局生效，冲突会提示。':'浏览器版为页面内快捷键 Ctrl+Shift+Space（可能与输入法冲突，可改用右上角随手记）。'}</p>
    <label><input type="checkbox" checked={notify.enabled!==false} onChange={e=>setNotify({enabled:e.target.checked})}/> 开启提醒通知</label>
    <label><input type="checkbox" checked={notify.todos!==false} onChange={e=>setNotify({todos:e.target.checked})}/> 待办到期/逾期</label>
    <label><input type="checkbox" checked={notify.review!==false} onChange={e=>setNotify({review:e.target.checked})}/> AI 结果待审核</label>
    <label><input type="checkbox" checked={notify.focus!==false} onChange={e=>setNotify({focus:e.target.checked})}/> 专注结束</label>
    <div className="row">
      <label>勿扰开始<input type="time" aria-label="勿扰开始" defaultValue={notify.quietStart||'22:00'}
        onChange={e=>setNotify({quietStart:e.target.value})}/></label>
      <label>勿扰结束<input type="time" aria-label="勿扰结束" defaultValue={notify.quietEnd||'08:00'}
        onChange={e=>setNotify({quietEnd:e.target.value})}/></label>
      {!isDesktop()&&'Notification' in window&&<button onClick={async()=>{
        const perm=await Notification.requestPermission();
        message(perm==='granted'?'浏览器通知已授权':'浏览器通知未授权（'+perm+'），提醒只在页面内显示');
      }}>授权浏览器通知</button>}
    </div>
    <p className="muted"><Bell size={14}/> 同一提醒只通知一次（逾期每天最多一次）；点击系统通知会定位到对应条目/页面。勿扰时段内不打扰，结束后补发未通知的。</p>
  </section>

  <section className="panel wide" id="settings-update" data-settings-section="update" data-testid="phase2-update">
    <h2><RefreshCw size={16}/> 版本与自动更新</h2>
    <p className="muted">当前版本 {updateInfo.version||'0.7.0'}</p>
    {(()=>{const source=updateSourceState({desktop:isDesktop(),packaged:!!updateInfo.packaged,feedUrl:updateInfo.feedUrl||''});
      const draftPlaceholder=!!feedDraft.trim()&&isPlaceholderUpdateFeed(feedDraft);
      return <>
      <p className={source.canCheck?'muted':'update-unconfigured'} role="status" data-testid="update-source-state">
        {source.status==='unconfigured'?'⚠ 未配置正式更新源，自动更新暂不可用。':source.message}
      </p>
      {source.status==='unconfigured'&&<p className="muted">打包配置里的 example.com 只是占位地址，不是真实服务器。要启用自动更新，需先备好签名证书与真实更新源（generic 静态源），把 https 地址填到下面并保存；在此之前「检查更新」不可用。</p>}
      {isDesktop()&&<>
        <label>更新源地址（generic 静态源，https）<input aria-label="更新源地址"
          placeholder="https://你的更新源域名/ideadrop-updates/（example.com 为占位示例）" value={feedDraft} onChange={e=>setFeedDraft(e.target.value)}/></label>
        {draftPlaceholder&&<p className="update-unconfigured" role="alert">example.com 是占位地址，不能保存为正式更新源。</p>}
        <div className="row">
          <button disabled={!!busy||draftPlaceholder} onClick={()=>run('feed',async()=>{
            const saved=await desktop().update.setFeed(feedDraft.trim());
            setUpdateInfo((v:Row)=>({...v,feedUrl:saved,message:saved?'更新源已保存':'已清空更新源（回到未配置状态）'}));
            message(feedDraft.trim()?'更新源已保存':'已清空更新源，自动更新回到未配置');})}>保存更新源</button>
          <button disabled={!!busy||!source.canCheck} title={source.canCheck?'检查是否有新版本':source.message} onClick={()=>run('update-check',async()=>{
            const r=await desktop().update.check();
            setUpdateInfo((v:Row)=>({...v,...r,message:r.message||(r.status==='available'?'发现新版本 '+r.version:'已是最新版本')}));})}>检查更新</button>
          <button disabled={!!busy||!source.canCheck||updateInfo.status!=='available'} onClick={()=>run('update-download',async()=>{
            await desktop().update.download();setUpdateInfo((v:Row)=>({...v,status:'downloaded',message:'更新已下载，可重启安装'}));})}>下载更新</button>
          <button disabled={!!busy||!source.canCheck||updateInfo.status!=='downloaded'} onClick={()=>run('update-install',async()=>{
            await desktop().update.install();})}>重启并安装</button>
        </div>
        {updateInfo.message&&updateInfo.status!=='unconfigured'&&<p className="muted" data-testid="update-status">{updateInfo.message}</p>}
        <p className="muted"><ShieldCheck size={14}/> 安装包未签名，Windows 可能提示未知发布者；正式发布前需配置签名证书。</p>
      </>}
      </>;})()}
  </section>

  {review&&<div className="overlay" role="dialog" aria-modal="true" aria-label="同步审查">
    <div className="modal sync-review">
      <h2>{review.action==='conflict'?'同步冲突：选择保留哪一版':'远端有更新：确认应用'}</h2>
      {review.action==='conflict'
        ?<p>本地与远端都改过。本地版已存为冲突副本（{review.conflictCopy}），远端版未被覆盖。
          选「应用远端版」会替换当前数据（应用前自动留快照）；选「保留本地版」会先把远端版存为冲突副本，再上传本地版。</p>
        :<p>应用远端数据将替换当前工作台数据，应用前自动留当前快照。文件路径、启动程序与接口域名默认不授权，未授权项会被移除、记录保留（与恢复备份同一规则）。</p>}
      {(review.risks||[]).length>0&&<div className="risk-list">
        <p>以下项目涉及本机路径/启动程序/接口域名，逐项勾选才授权：</p>
        {review.risks.map((risk:Row)=><label key={risk.id}>
          <input type="checkbox" disabled={!risk.safe} checked={approved.includes(risk.id)}
            onChange={e=>setApproved(e.target.checked?[...approved,risk.id]:approved.filter(id=>id!==risk.id))}/>
          {risk.label}：<code>{risk.value}</code>{!risk.safe?'（不安全，不可授权）':''}</label>)}
      </div>}
      <div className="row">
        <button className="primary" disabled={!!busy} onClick={applyReview}>应用远端版</button>
        {review.action==='conflict'&&<button disabled={!!busy} onClick={keepLocal}>保留本地版并上传</button>}
        <button disabled={!!busy} onClick={()=>setReview(null)}>稍后再说</button>
      </div>
    </div>
  </div>}
  </>;
}
