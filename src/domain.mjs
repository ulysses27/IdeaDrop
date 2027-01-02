import {normalizeNotifications} from './notifications.mjs';
export const uid = () => crypto.randomUUID();
// 本地日期口径（全站统一）：日期字符串保留日历语义，带时区的时刻转换为本地日期。
// 禁止再用 toISOString().slice(0,10)（UTC，北京时间 0-8 点会差一天）。
export function localDate(value){
 if(value instanceof Date||typeof value==='number'){
  const d=value instanceof Date?value:new Date(value);
  return Number.isFinite(d.getTime())?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:null;
 }
 if(typeof value!=='string'||!value)return null;
 if(/^\d{4}-\d{2}-\d{2}$/.test(value)){
  const [y,m,d]=value.split('-').map(Number),date=new Date(0);date.setUTCFullYear(y,m-1,d);date.setUTCHours(12,0,0,0);
  return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d?value:null;
 }
 if(/^\d{4}-\d{2}-\d{2}T/.test(value)&&!localDate(value.slice(0,10)))return null;
 const d=new Date(value);return Number.isFinite(d.getTime())?localDate(d):null;
}
export const today = (now=new Date()) => localDate(now);
export function addDays(dateStr,days){
 const base=localDate(dateStr);if(!base)return null;
 const d=new Date(base+'T12:00:00');d.setDate(d.getDate()+days);return localDate(d);
}
// 距下一个本地午夜的毫秒数（午夜刷新今日/逾期/往年今日用）。
export function msUntilMidnight(now=new Date()){
 const next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,0,50);
 return Math.max(50,next.getTime()-now.getTime());
}
export function toggleTodo(state,id,now=new Date()){
  const n=structuredClone(state),item=n.items.find(i=>i.id===id&&!i.deleted);
  if(!item||item.kind!=='todo')throw new Error('待办不存在');
  item.done=!item.done;
  if(!item.done){delete item.completedAt;return n;} // 取消完成清完成时间，再完成时重新记
  const iso=now.toISOString();
  item.completedAt=iso;
  if(!item.everCompleted){item.everCompleted=true;n.events.push({id:uid(),title:'完成：'+item.title,type:'todo',sourceId:id,date:iso});}
  // 重复任务：基准取 max(原日期, 今天)，逾期很久完成也不会生成一串过去的任务；
  // 已生成的下一次被删除（软删/彻底删）后，再完成可重新生成；下一次还在则不重复生成。
  if(item.repeat&&item.repeat!=='无'&&!n.items.some(i=>i.repeatParentId===id&&!i.deleted)){
    const base=[localDate(item.date),today(now)].filter(Boolean).sort().at(-1);
    const next={...item,id:uid(),done:false,date:addDays(base,item.repeat==='每周'?7:1),created:iso,repeatParentId:id};
    delete next.completedAt;delete next.subDone;delete next.everCompleted;n.items.push(next);
  }
  return n;
}
export function createState() {
  return {schema:1,items:[],projects:[],runs:[],reviews:[],events:[],relations:[],achievements:[],focus:[],favorites:[],toolLog:[],notifications:[],
    members:[{id:'codex',name:'Codex',color:'#a8cfac',path:'',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}},{id:'deepseek',name:'DeepSeek',color:'#9bb9f4',path:'',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}},{id:'workbuddy',name:'WorkBuddy',color:'#e7b8e7',path:'',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}}],
    settings:{island:true,islandTheme:'hybrid',achievementSound:true,featuredAchievements:[],paletteOpens:0,accent:'default',petSkin:'default',universeBg:'carina',nav:'side',activeSpace:'personal',spacePages:{personal:'home',ai:'console'},view:'mixed',mixedAllOpen:false,ratio:65,memory:'universe',reduced:false,pet:true,petActions:true,petColor:'#dfe89a',retention:30,lastBackupAt:'',backupSnoozeUntil:'',onboarded:false,
    sync:{kind:'folder',dir:'',webdavUrl:'',webdavUser:'',auto:false,intervalMin:30,base:null,lastAt:'',lastStatus:'never',lastMessage:''},
    mcp:{servers:[],confirmPolicy:'write'},
    quickHotkey:'CommandOrControl+Shift+Space',
    notify:{enabled:true,todos:true,review:true,focus:true,quietStart:'22:00',quietEnd:'08:00'},
    notifiedKeys:[],widgets:['tasks','focus','calendar','recent','favorites'],hidden:[],sizes:{},widths:{},homeLayoutVersion:2}};
}

// ---- 左栏导航整改阶段1：首页布局迁移 / 常用入口网址 / 项目分区（纯逻辑） ----
export const HOME_LAYOUT_VERSION=2;
// 旧布局只做一次最小迁移：把专注卡移到今日安排之后（首屏可见），其余相对顺序、
// 隐藏与尺寸原样保留；版本号落盘后不再重复迁移，用户之后拖回下方也不会被改回。
export function migrateHomeWidgets(settings){
 if(!settings||typeof settings!=='object')return false;
 if(Number(settings.homeLayoutVersion)>=HOME_LAYOUT_VERSION)return false;
 const known=['tasks','focus','calendar','recent','favorites'];
 const current=Array.isArray(settings.widgets)?settings.widgets.filter((w,i,a)=>known.includes(w)&&a.indexOf(w)===i):[];
 const rest=current.filter(w=>w!=='focus');
 const at=rest.indexOf('tasks');
 settings.widgets=current.includes('focus')?[...rest.slice(0,at+1),'focus',...rest.slice(at+1)]:current;
 settings.homeLayoutVersion=HOME_LAYOUT_VERSION;
 return true;
}
// ---- 编辑布局范围包（2027-01-02）：插入排序 / 列宽档位 ----
export const WIDGET_WIDTH_TIERS=['narrow','wide','full'];
export const WIDGET_DEFAULT_WIDTHS={calendar:'wide',recent:'narrow',favorites:'full'};
export function widgetWidth(widths,key){
 const w=widths&&typeof widths==='object'?widths[key]:undefined;
 return WIDGET_WIDTH_TIERS.includes(w)?w:(WIDGET_DEFAULT_WIDTHS[key]||'wide');
}
export function normalizeWidgetWidths(widths){
 const out={};
 if(widths&&typeof widths==='object'&&!Array.isArray(widths))
  for(const k of Object.keys(WIDGET_DEFAULT_WIDTHS))
   if(WIDGET_WIDTH_TIERS.includes(widths[k]))out[k]=widths[k];
 return out;
}
// 插入排序：把 from 移到 target 前/后（非互换）；固定区 tasks/focus 不参与，相对位置保留。
export function insertWidgetOrder(widgets,from,target,before=true){
 const list=Array.isArray(widgets)?[...widgets]:[];
 if(!list.includes(from)||!list.includes(target)||from===target)return list;
 list.splice(list.indexOf(from),1);
 const at=list.indexOf(target)+(before?0:1);
 list.splice(at,0,from);
 return list;
}
// 常用入口外部网址校验：只放行 http/https；裸域名自动补 https://；
// javascript:/file:/data: 等协议与带账号密码的网址一律拒绝。
export function validateExternalUrl(value){
 const raw=String(value||'').trim();
 if(!raw)return {ok:false,error:'请填写网址，例如 https://example.com'};
 if(/\s/.test(raw))return {ok:false,error:'网址不能包含空格，请检查后重试'};
 const scheme=raw.match(/^([a-z][a-z0-9+.-]*):/i);
 if(scheme&&!['http','https'].includes(scheme[1].toLowerCase()))
  return {ok:false,error:'只支持 http:// 或 https:// 开头的网址'};
 let url;
 try{url=new URL(scheme?raw:'https://'+raw);}catch{return {ok:false,error:'网址格式不正确，请填写完整网址，例如 https://example.com'};}
 if(!['http:','https:'].includes(url.protocol)||!url.hostname)
  return {ok:false,error:'只支持 http:// 或 https:// 开头的网址'};
 if(url.username||url.password)return {ok:false,error:'网址不能包含账号或密码，请去掉后重试'};
 return {ok:true,url:url.href,host:url.host};
}
// 项目页分区：活跃在上、已归档折叠到底部，各自保持原有相对顺序。
export function partitionProjects(projects){
 const list=Array.isArray(projects)?projects:[];
 return {active:list.filter(p=>!p?.archived),archived:list.filter(p=>p?.archived)};
}

// ---- 左栏导航整改阶段2：待办分组 / 想法笔记筛选 / 素材待整理 / 设置子导航（纯逻辑） ----
// 待办分组：逾期 / 今日 / 未来 / 待安排（无日期）/ 已完成。
// 未来日期单列「未来」而不并入待安排：待安排的语义是还没定日期，
// 已排到未来某天的事混进去会让人以为还没安排。组内排序：
// 逾期与未来按日期近→远，今日与待安排按优先级（紧急>重要>普通），同档保持原顺序；
// 已完成按完成时间新→旧。空组也返回（由界面决定不显示），计数即 items.length。
const PRIORITY_RANK={'紧急':0,'重要':1,'普通':2};
export const priorityRank=p=>PRIORITY_RANK[p]??2;

// ---- AI 看板状态语言（1+3+4 混合版，四视图共用） ----
// 列/组顺序按「要不要你动手」排：待交接→已发送→待审核→需返工→已通过→阻塞。
export const RUN_STATUS_ORDER=['prepared','sent','review','rework','accepted','blocked'];
// 任务优先级：派活时从源内容继承并落到 run 上；旧数据无此字段时回看源内容，再兜底普通。
export function runPriority(run,items){
 if(run&&PRIORITY_RANK[run.priority]!==undefined)return run.priority;
 const source=(items||[]).find(i=>i&&i.id===run?.sourceId);
 return source&&PRIORITY_RANK[source.priority]!==undefined?source.priority:'普通';
}
// 列内/组内排序：紧急>重要>普通，同档等最久（created 早）的先处理；不改原数组。
export function sortRuns(runs,items){
 return [...(runs||[])].sort((a,b)=>
  priorityRank(runPriority(a,items))-priorityRank(runPriority(b,items))
  ||String(a.created||'').localeCompare(String(b.created||'')));
}
// 等待时长文案：紧急卡用「已等 X」催办口径，其余「等待 X」；已通过不显示等待。
export function runWaitLabel(run,items,now=Date.now()){
 if(!run||run.status==='accepted')return '';
 const start=Date.parse(run.created||'');
 if(!Number.isFinite(start))return '';
 const mins=Math.max(0,Math.floor((now-start)/60000));
 if(mins<1)return '刚刚';
 const span=mins<60?mins+' 分钟':mins<1440?Math.floor(mins/60)+' 小时':Math.floor(mins/1440)+' 天';
 return (runPriority(run,items)==='紧急'?'已等 ':'等待 ')+span;
}
export function groupTodos(items,todayStr){
 const list=(Array.isArray(items)?items:[]).filter(i=>i&&i.kind==='todo'&&!i.deleted);
 const groups=[
  {id:'overdue',label:'逾期',items:[]},
  {id:'today',label:'今日',items:[]},
  {id:'future',label:'未来',items:[]},
  {id:'unscheduled',label:'待安排',items:[]},
  {id:'done',label:'已完成',items:[]},
 ];
 const byId=Object.fromEntries(groups.map(g=>[g.id,g]));
 for(const item of list){
  const date=localDate(item.date);
  if(item.done)byId.done.items.push(item);
  else if(!date)byId.unscheduled.items.push(item);
  else if(date<todayStr)byId.overdue.items.push(item);
  else if(date===todayStr)byId.today.items.push(item);
  else byId.future.items.push(item);
 }
 const byPriority=(a,b)=>priorityRank(a.priority)-priorityRank(b.priority);
 // 手动排序（拖拽手柄）优先：组内拖过后全组落 sortOrder，按它排；未排过的新条目跟在后面按默认口径。
 const manual=(a,b)=>{
  const ao=Number.isFinite(a.sortOrder),bo=Number.isFinite(b.sortOrder);
  if(ao&&bo)return a.sortOrder-b.sortOrder;
  return ao?-1:bo?1:0;
 };
 byId.overdue.items.sort((a,b)=>manual(a,b)||String(a.date).localeCompare(String(b.date))||byPriority(a,b));
 byId.today.items.sort((a,b)=>manual(a,b)||byPriority(a,b));
 byId.future.items.sort((a,b)=>manual(a,b)||String(a.date).localeCompare(String(b.date))||byPriority(a,b));
 byId.unscheduled.items.sort((a,b)=>manual(a,b)||byPriority(a,b));
 byId.done.items.sort((a,b)=>manual(a,b)||String(b.completedAt||b.updated||'').localeCompare(String(a.completedAt||a.updated||'')));
 return groups;
}
// 子任务行解析统一口径（审计第二批 #16）：trim 后非空行才是子任务，
// 卡片进度、详情勾选、成就计数共用同一解析，空白行不再让勾选与进度错位。
export function subtaskLines(item){
 return String(item?.subtasks||'').split('\n').map(s=>s.trim()).filter(Boolean);
}
// 子任务进度：subDone 为 {行号:true}（行号按 subtaskLines 口径）；无子任务返回 null（卡片不显示）。
export function subtaskProgress(item){
 const lines=subtaskLines(item);
 if(!lines.length)return null;
 const done=lines.filter((_,idx)=>!!item?.subDone?.[idx]).length;
 return {done,total:lines.length};
}
// 想法与笔记筛选：filter 为 all/idea/note，其余值按 all 处理。
export function ideaNoteCounts(items){
 const list=(Array.isArray(items)?items:[]).filter(i=>i&&!i.deleted&&['idea','note'].includes(i.kind));
 return {all:list.length,idea:list.filter(i=>i.kind==='idea').length,note:list.filter(i=>i.kind==='note').length};
}
export function filterIdeasNotes(items,filter,tag=''){
 let list=(Array.isArray(items)?items:[]).filter(i=>i&&!i.deleted&&['idea','note'].includes(i.kind));
 if(['idea','note'].includes(filter))list=list.filter(i=>i.kind===filter);
 if(tag)list=list.filter(i=>parseTags(i.tags).includes(tag));
 // 置顶排前，同组保持原顺序（稳定排序）。
 return list.map((i,idx)=>[i,idx]).sort((a,b)=>(b[0].pinned?1:0)-(a[0].pinned?1:0)||a[1]-b[1]).map(x=>x[0]);
}
// 想法/笔记标签计数（按当前类型筛选口径），多→少、同数按名。
export function ideaTagCounts(items,filter){
 const counts=new Map();
 for(const i of filterIdeasNotes(items,filter))for(const t of parseTags(i.tags))counts.set(t,(counts.get(t)||0)+1);
 return [...counts].map(([tag,count])=>({tag,count})).sort((a,b)=>b.count-a.count||a.tag.localeCompare(b.tag,'zh'));
}
export function toggleItemPinned(state,id){
 const n=structuredClone(state),i=n.items.find(x=>x.id===id&&!x.deleted);
 if(!i||!['idea','note'].includes(i.kind))throw new Error('只有想法和笔记可以置顶');
 i.pinned=!i.pinned;i.updated=new Date().toISOString();return n;
}
// 项目手动归档/取消归档：不必等 100%，不自动加入记忆（那是完成归档的动作）。
export function setProjectArchived(state,id,archived){
 const n=structuredClone(state),p=n.projects.find(x=>x.id===id);
 if(!p)throw new Error('找不到这个项目');
 p.archived=!!archived;
 if(archived)p.archivedAt=new Date().toISOString();else delete p.archivedAt;
 n.events.push({id:uid(),type:'project',title:(archived?'归档项目：':'取消归档：')+p.title,date:new Date().toISOString(),sourceId:p.id});
 return n;
}
// AI 详情按钮状态门控：每个动作在哪些状态可用 + 不可用时的人话原因。
export function runActionGate(status){
 const done=['accepted','rework'].includes(status);
 return {
  canExecute:!done, executeReason:done?'这条已审核结束，不能再执行':'',
  canSend:status==='prepared', sendReason:status==='prepared'?'':'只有「待交接」才能标记已发送',
  canSaveResult:!done, saveReason:done?'这条已审核结束，结果已锁定':'',
  canReview:status==='review',
  reviewReason:status==='review'?'':status==='prepared'?'还没发送给 AI，先发送并保存回传结果后才能审核':status==='sent'?'已发送，保存回传结果后才能审核':done?'这条已审核结束':'当前状态不能审核',
 };
}
// 时间线事件 → 跳转目标：有源内容开详情；成就/项目/AI/记忆跳对应页；无目标返回 null（静态文本）。
export function timelineEventTarget(e,ctx={}){
 if(!e)return null;
 const items=ctx.items||[],projects=ctx.projects||[];
 if(e.type==='achievement')return {action:'page',page:'achievements',label:'去成就页查看'};
 if(e.type==='project')return {action:'page',page:'projects',label:'去项目页查看'};
 if(e.sourceId&&items.some(i=>i.id===e.sourceId&&!i.deleted))return {action:'item',id:e.sourceId,label:'打开源内容'};
 if(e.sourceId&&projects.some(p=>p.id===e.sourceId))return {action:'page',page:'projects',label:'去项目页查看'};
 if(['dispatch','review','run-status'].includes(e.type))return {action:'page',page:'console',label:'去 AI 团队查看'};
 if(e.type==='memory')return {action:'page',page:'memory',label:'去记忆空间查看'};
 if(e.type==='focus')return {action:'page',page:'home',label:'回今日页看专注'};
 if(e.type==='member')return {action:'page',page:'console',label:'去 AI 团队查看'};
 return null;
}
// 卡片摘录：压掉空白与 Markdown 标记行首符号，截断后加省略号（界面再做 2 行钳制）。
export function itemExcerpt(body,max=140){
 const text=String(body||'').split('\n').map(line=>line.replace(/^\s*(#{1,6}|>|[-*+]|\d+[.)])\s+/,'').trim())
  .filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
 return text.length>max?text.slice(0,max).trimEnd()+'…':text;
}
export function parseTags(tags){
 return [...new Set(String(tags||'').split(/[\s,，、;；]+/).map(t=>t.trim()).filter(Boolean))];
}
// 素材待整理判定：没归入项目、或所归项目已不存在（被删）都算待整理；归档项目仍算已归类。
export function isPendingFile(item,projects){
 if(!item||item.kind!=='file')return false;
 const ids=projectIdsOf(item);
 if(!ids.length)return true;
 return !(Array.isArray(projects)?projects:[]).some(p=>p&&ids.includes(p.id));
}
export function fileInboxCounts(items,projects){
 const list=(Array.isArray(items)?items:[]).filter(i=>i&&!i.deleted&&i.kind==='file');
 const pending=list.filter(i=>isPendingFile(i,projects)).length;
 return {all:list.length,pending,classified:list.length-pending};
}
// filter: all / pending / classified / 'project:<id>'
export function filterFiles(items,filter,projects){
 const list=(Array.isArray(items)?items:[]).filter(i=>i&&!i.deleted&&i.kind==='file');
 if(filter==='pending')return list.filter(i=>isPendingFile(i,projects));
 if(filter==='classified')return list.filter(i=>!isPendingFile(i,projects));
 if(typeof filter==='string'&&filter.startsWith('project:'))
  return list.filter(i=>itemInProject(i,filter.slice('project:'.length)));
 return list;
}
// 素材类型：按扩展名分类；previewable 与桌面端 readGrantedImage 的可预览格式保持一致
// （不含 svg，避免可执行内容进渲染进程）。
const FILE_CATEGORIES=[
 ['image','图片',['png','jpg','jpeg','webp','gif','bmp','svg','heic','avif','tif','tiff']],
 ['video','视频',['mp4','mov','mkv','avi','webm','m4v','wmv']],
 ['audio','音频',['mp3','wav','m4a','flac','ogg','aac']],
 ['sheet','表格',['xls','xlsx','csv','tsv','ods']],
 ['slides','演示',['ppt','pptx','key','odp']],
 ['archive','压缩包',['zip','rar','7z','tar','gz','bz2','xz']],
 ['code','代码',['js','ts','tsx','jsx','mjs','cjs','py','java','c','cpp','h','css','html','json','sh','rs','go']],
 ['doc','文档',['pdf','doc','docx','md','txt','rtf','odt','pages','epub']],
];
const PREVIEWABLE_EXTS=new Set(['png','jpg','jpeg','webp','gif','bmp']);
export function fileMeta(item){
 const name=String(item?.path||item?.title||'');
 const base=name.split(/[\\/]/).pop()||'';
 const dot=base.lastIndexOf('.');
 const ext=dot>0?base.slice(dot+1).toLowerCase():'';
 const found=FILE_CATEGORIES.find(([, ,exts])=>exts.includes(ext));
 return {ext,category:found?found[0]:'other',categoryLabel:found?found[1]:'文件',
  previewable:PREVIEWABLE_EXTS.has(ext)};
}
export function formatFileSize(bytes){
 const n=Number(bytes);
 if(!Number.isFinite(n)||n<0)return '';
 if(n<1024)return Math.round(n)+' B';
 const units=['KB','MB','GB','TB'];let value=n/1024,unit=units[0];
 for(let i=1;i<units.length&&value>=1024;i++){value/=1024;unit=units[i];}
 return (value>=100?Math.round(value):value.toFixed(1).replace(/\.0$/,''))+' '+unit;
}
// 设置子导航顺序：AI 成员与接入靠前（第 2 位，仅次于外观），其余按现有面板归类；
// 界面按此顺序排面板并滚动定位，id 与面板 data-settings-section 对应。
export const SETTINGS_SECTIONS=[
 {id:'appearance',label:'外观'},
 {id:'ai',label:'AI 成员与接入'},
 {id:'data',label:'本地数据与回收站'},
 {id:'sync',label:'数据同步'},
 {id:'mcp',label:'MCP'},
 {id:'notify',label:'速记与通知'},
 {id:'update',label:'自动更新'},
 {id:'shortcuts',label:'快捷键'},
];

export function dispatchTask(state, sourceId, members, instruction) {
  const n=structuredClone(state), source=n.items.find(i=>i.id===sourceId&&!i.deleted);
  if(!source) throw new Error('找不到要交给 AI 的内容');
  const targets=[...new Set(members)];
  if(!targets.length || targets.some(id=>!n.members.some(m=>m.id===id))) throw new Error('请选择已配置的 AI');
  const group=uid(), now=new Date().toISOString();
  for(const memberId of targets) n.runs.push({id:uid(),group,sourceId,memberId,title:source.title,input:source.body||'',instruction:instruction||'请处理这份内容',attachments:source.path?[source.path]:[],status:'prepared',result:'',attempt:1,priority:PRIORITY_RANK[source.priority]!==undefined?source.priority:'普通',created:now});
  n.events.push({id:uid(),type:'dispatch',title:`交给 AI：${source.title}`,date:now,sourceId});
  return n;
}
export function reviewRun(state, runId, decision, comment) {
  const n=structuredClone(state), r=n.runs.find(r=>r.id===runId);
  if(!r || !r.result?.trim() || r.status!=='review') throw new Error('需要先回传结果并进入待审核');
  if(!['accepted','rework'].includes(decision)) throw new Error('审核决定无效');
  if(decision==='rework'&&!comment.trim()) throw new Error('请填写返工意见');
  const now=new Date().toISOString();
  r.status=decision;r.reviewComment=comment||'';delete r.resultDraft;
  n.reviews.push({id:uid(),runId,decision,comment,date:now});
  n.events.push({id:uid(),title:`${decision==='accepted'?'审核通过':'要求返工'}：${r.title}`,type:'review',date:now,sourceId:r.sourceId});
  if(decision==='rework'){
    // 返工带上一版结果作上下文：手动复制与 API 自动执行走同一份 instruction，不从零重做。
    const prev=String(r.result||'').trim();
    const prevText=prev.length>8000?prev.slice(0,8000)+'\n…（上一版结果过长，已截断）':prev;
    const {usage,usageAt,...rest}=r;
    n.runs.push({...rest,id:uid(),parentId:r.id,status:'prepared',result:'',error:'',errorAt:'',flowbacks:[],
      previousResult:prev,instruction:r.instruction+'\n\n上一版结果（请在此基础上修改，不要从零开始）：\n'+prevText+'\n\n返工要求：'+comment,
      attempt:r.attempt+1,created:now});
  }
  return n;
}
// 深校验 + 归一化（审计第一批 #2）：结构性损坏（集合不是数组/id 重复/schema 不符）仍拒绝；
// 字段类型错乱（旧备份/手改备份常见）就地归一化为安全默认值，不让渲染层因类型崩溃白屏。
const asStr=(v,fallback='')=>typeof v==='string'?v:fallback;
const asBool=(v,fallback=false)=>typeof v==='boolean'?v:fallback;
const asNum=(v,fallback=0)=>Number.isFinite(Number(v))&&v!==null&&v!==''&&typeof v!=='object'?Number(v):fallback;
const asStrList=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'))]
  :(typeof v==='string'&&v?[v]:[]);
function normalizeSettings(settings,achievements){
  // 只修正「存在但类型错」的字段，不注入缺失的可选字段：同步哈希对本地/远端须算出同一结果，
  // 归一化若凭空加字段，远端读回哈希会与本地不一致而误判更新。缺失字段由 App 加载时合并默认值。
  const d=createState().settings;
  const st=settings&&typeof settings==='object'&&!Array.isArray(settings)?settings:{};
  st.widgets=asStrList(st.widgets).filter(w=>d.widgets.includes(w));
  if(!st.widgets.length)st.widgets=[...d.widgets];
  st.hidden=asStrList(st.hidden).filter(w=>[...d.widgets,'review','memory'].includes(w));
  // 置顶精选只保留已解锁的 key：字符串形态先包成数组，未解锁/不存在的直接剔除（成就墙不再读 undefined.date）。
  const unlocked=new Set((achievements||[]).map(a=>a?.key).filter(k=>typeof k==='string'));
  st.featuredAchievements=asStrList(st.featuredAchievements).filter(k=>unlocked.has(k));
  for(const k of ['reduced','pet','petActions','island','achievementSound','onboarded','mixedAllOpen'])
    if(st[k]!==undefined)st[k]=asBool(st[k],d[k]);
  for(const k of ['accent','petSkin','universeBg','nav','activeSpace','view','memory','petColor','quickHotkey','lastBackupAt','backupSnoozeUntil','theme','islandTheme'])
    if(st[k]!==undefined&&typeof st[k]!=='string')st[k]=d[k]??'';
  if(st.ratio!==undefined)st.ratio=Math.min(75,Math.max(25,asNum(st.ratio,d.ratio)));
  if(st.retention!==undefined)st.retention=Math.min(3650,Math.max(0,Math.round(asNum(st.retention,d.retention))));
  if(st.paletteOpens!==undefined)st.paletteOpens=Math.max(0,Math.round(asNum(st.paletteOpens,0)));
  if(st.homeLayoutVersion!==undefined)st.homeLayoutVersion=asNum(st.homeLayoutVersion,0);
  if(st.spacePages!==undefined){
    if(!st.spacePages||typeof st.spacePages!=='object'||Array.isArray(st.spacePages))st.spacePages={};
    for(const k of Object.keys(st.spacePages))if(typeof st.spacePages[k]!=='string')delete st.spacePages[k];
  }
  if(st.sizes!==undefined){
    if(!st.sizes||typeof st.sizes!=='object'||Array.isArray(st.sizes))st.sizes={};
    for(const k of Object.keys(st.sizes)){const n=asNum(st.sizes[k],NaN);if(Number.isFinite(n)&&n>0)st.sizes[k]=n;else delete st.sizes[k];}
  }
  if(st.widths!==undefined)st.widths=normalizeWidgetWidths(st.widths);
  if(st.notifiedKeys!==undefined)st.notifiedKeys=asStrList(st.notifiedKeys);
  for(const k of ['sync','mcp','notify'])
    if(st[k]!==undefined&&(!st[k]||typeof st[k]!=='object'||Array.isArray(st[k])))st[k]=structuredClone(d[k]);
  if(st.mcp&&st.mcp.servers!==undefined&&!Array.isArray(st.mcp.servers))st.mcp.servers=[];
  return st;
}
// 重新设计 17：日历事件类型（待办/专注/纪念日/日程），色点+标签区分。
export const CALENDAR_EVENT_TYPES=[
 {id:'todo',label:'待办',color:'#17181b'},
 {id:'focus',label:'专注',color:'#1f6ae1'},
 {id:'anniversary',label:'纪念日',color:'#d97706'},
 {id:'schedule',label:'日程',color:'#7c8a00'},
];
export const normalizeEventType=value=>CALENDAR_EVENT_TYPES.some(x=>x.id===value)?value:'todo';
export const eventTypeOf=item=>normalizeEventType(item?.eventType||(item?.kind==='todo'?'todo':'schedule'));
export const eventTypeMeta=value=>CALENDAR_EVENT_TYPES.find(x=>x.id===normalizeEventType(value));
const ITEM_STRING_FIELDS=['title','body','projectId','tags','date','priority','subtasks','repeat','memoryDate','path','created','updated','deleted','sourceIdeaId','convertedTodoId','convertedAt','reviewDate','sourceRunId','sourceItemId','memberId','repeatParentId','completedAt','eventType','eventTime'];
export function validateState(value) {
  if(!value||typeof value!=='object'||value.schema!==1) throw new Error('备份版本不受支持');
  for(const k of ['items','projects','runs','reviews','events','relations','achievements','focus','favorites','members']) {
    if(!Array.isArray(value[k])||value[k].some(x=>!x||typeof x!=='object'||Array.isArray(x)||typeof x.id!=='string')) throw new Error('备份数据格式错误：'+k);
    if(new Set(value[k].map(x=>x.id)).size!==value[k].length) throw new Error('备份中有重复编号');
  }
  if(!Array.isArray(value.toolLog))value.toolLog=[];
  for(const i of value.items){
    if(!['todo','idea','note','file'].includes(i.kind))i.kind='idea';
    if(i.eventType!==undefined&&!CALENDAR_EVENT_TYPES.some(x=>x.id===i.eventType))delete i.eventType;
    if(i.eventTime!==undefined&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(i.eventTime))delete i.eventTime;
    for(const f of ITEM_STRING_FIELDS)if(i[f]!==undefined&&typeof i[f]!=='string')i[f]='';
    if(typeof i.title!=='string')i.title='';
    for(const f of ['done','memory','everCompleted','pinned'])if(i[f]!==undefined)i[f]=asBool(i[f]);
    if(i.subDone!==undefined&&(!i.subDone||typeof i.subDone!=='object'||Array.isArray(i.subDone)))delete i.subDone;
    if(i.blocks!==undefined&&!Array.isArray(i.blocks))delete i.blocks;
    if(i.size!==undefined)i.size=asNum(i.size,0);
    if(i.sortOrder!==undefined){const n=asNum(i.sortOrder,NaN);if(Number.isFinite(n))i.sortOrder=n;else delete i.sortOrder;}
    if(i.projectIds!==undefined)i.projectIds=asStrList(i.projectIds); // 回流笔记多归属（#21）
  }
  for(const p of value.projects){for(const f of ['title','body','date'])if(p[f]!==undefined)p[f]=asStr(p[f]);if(p.archived!==undefined)p.archived=asBool(p.archived);}
  for(const r of value.runs){
    for(const f of ['group','sourceId','memberId','title','input','instruction','status','result','resultDraft','reviewComment','error','errorAt','created','parentId','previousResult'])
      if(r[f]!==undefined&&typeof r[f]!=='string')r[f]='';
    if(r.attachments!==undefined)r.attachments=Array.isArray(r.attachments)?r.attachments.filter(x=>typeof x==='string'):[];
    if(r.flowbacks!==undefined&&!Array.isArray(r.flowbacks))r.flowbacks=[];
    if(r.attempt!==undefined)r.attempt=Math.max(1,Math.round(asNum(r.attempt,1)));
  }
  for(const r of value.reviews)for(const f of ['runId','decision','comment','date'])if(r[f]!==undefined)r[f]=asStr(r[f]);
  for(const e of value.events){for(const f of ['title','type','date'])if(e[f]!==undefined)e[f]=asStr(e[f]);if(e.sourceId!==undefined&&typeof e.sourceId!=='string')delete e.sourceId;}
  for(const r of value.relations)for(const f of ['from','to','label'])if(r[f]!==undefined)r[f]=asStr(r[f],f==='label'?'参考':'');
  for(const a of value.achievements)for(const f of ['key','title','date'])if(a[f]!==undefined)a[f]=asStr(a[f]);
  for(const f of value.focus){if(f.taskId!==undefined)f.taskId=asStr(f.taskId);if(f.seconds!==undefined)f.seconds=Math.max(0,asNum(f.seconds,0));if(f.date!==undefined)f.date=asStr(f.date);}
  for(const f of value.favorites)for(const k of ['title','url','page'])if(f[k]!==undefined)f[k]=asStr(f[k]);
  for(const m of value.members){
    if(m.name!==undefined)m.name=asStr(m.name,m.id);
    for(const f of ['color','path','role'])if(m[f]!==undefined)m[f]=asStr(m[f],f==='color'?'#b9c5de':'');
    if(m.skills!==undefined)m.skills=Array.isArray(m.skills)?m.skills.filter(x=>typeof x==='string'):[];
    if(m.api!==undefined&&(!m.api||typeof m.api!=='object'||Array.isArray(m.api)))delete m.api;
    if(m.capabilities!==undefined&&(!m.capabilities||typeof m.capabilities!=='object'))delete m.capabilities;
  }
  value.notifications=normalizeNotifications(value.notifications);
  value.settings=normalizeSettings(value.settings,value.achievements);
  return value;
}

// ---- 审计第一批：每日复盘同日覆盖（#17）/ 想法转待办防重（#18）/ AI 回传草稿（#3）----
export function findDailyReview(items,date){
  return (items||[]).find(i=>i&&!i.deleted&&i.kind==='note'&&
    (i.reviewDate===date||(i.title===date+' 每日复盘'&&String(i.tags||'').split(/[\s,，、;；]+/).includes('复盘'))))||null;
}
export function upsertDailyReview(state,options={}){
  const {date,body,now=new Date().toISOString(),id}=options;
  const n=structuredClone(state),existing=findDailyReview(n.items,date);
  if(existing){
    existing.body=body;existing.memory=true;existing.date=date;existing.reviewDate=date;
    if(!String(existing.tags||'').split(/[\s,，、;；]+/).includes('复盘'))existing.tags=[existing.tags,'复盘'].filter(Boolean).join(' ');
    existing.updated=now;
    n.events.push({id:uid(),title:'更新每日复盘',type:'review-note',date:now,sourceId:existing.id});
    return {state:n,created:false,itemId:existing.id};
  }
  const itemId=id||uid();
  n.items.push({id:itemId,kind:'note',title:date+' 每日复盘',body,projectId:'',tags:'复盘',date,memory:true,reviewDate:date,created:now,updated:now});
  n.events.push({id:uid(),title:'保存每日复盘',type:'review-note',date:now,sourceId:itemId});
  return {state:n,created:true,itemId};
}
export function convertedTodoOf(items,ideaId){
  return (items||[]).find(i=>i&&!i.deleted&&i.kind==='todo'&&i.sourceIdeaId===ideaId)||null;
}
export function convertIdeaToTodo(state,itemId,options={}){
  const {now=new Date().toISOString(),date}=options;
  const n=structuredClone(state),item=n.items.find(i=>i.id===itemId&&!i.deleted);
  if(!item||!['idea','note'].includes(item.kind))throw new Error('找不到要转成待办的内容');
  const existing=convertedTodoOf(n.items,itemId);
  if(existing)return {state:n,created:false,todoId:existing.id};
  // 子任务：优先带原有子任务；没有则从正文清单行（- [ ] / - / *）提取，不把整段正文塞成子任务。
  let subtasks=String(item.subtasks||'').trim();
  if(!subtasks)subtasks=String(item.body||'').split('\n')
    .map(line=>line.match(/^\s*(?:[-*+]\s+\[[ xX]\]\s*|[-*+]\s+)(.+)$/)?.[1]?.trim()).filter(Boolean).join('\n');
  const id=uid();
  n.items.push({id,kind:'todo',title:item.title,body:item.body||'',projectId:item.projectId||'',tags:item.tags||'',
    date:date||today(),priority:['紧急','重要','普通'].includes(item.priority)?item.priority:'普通',
    subtasks,repeat:'无',memory:false,created:now,updated:now,sourceIdeaId:item.id});
  item.convertedTodoId=id;item.convertedAt=now;
  if(!n.relations.some(r=>r.from===item.id&&r.to===id))n.relations.push({id:uid(),from:item.id,to:id,label:'转为待办'});
  n.events.push({id:uid(),title:'想法转待办：'+item.title,type:'todo',date:now,sourceId:id});
  return {state:n,created:true,todoId:id};
}
// 回传草稿防抖落盘的纯逻辑：只写草稿字段，不动已保存结果与状态。
export function applyRunDraft(state,runId,result,comment){
  const n=structuredClone(state),r=n.runs.find(r=>r.id===runId);
  if(!r)return n;
  r.resultDraft=String(result??'');r.reviewComment=String(comment??'');
  return n;
}

// ---- AI 闭环：结果回流 / 员工成长 / 失败记录（纯函数，可单测） ----
export const FLOWBACK_MODES={note:'存为笔记',append:'追加到原文',replace:'替换原文',memory:'加入记忆',project:'归入项目'};
export function flowbackRun(state,runId,mode,options={}){
  const n=structuredClone(state),r=n.runs.find(r=>r.id===runId);
  if(!r||r.status!=='accepted'||!r.result?.trim())throw new Error('只有审核通过的结果才能回流');
  if(!FLOWBACK_MODES[mode])throw new Error('回流方式无效');
  r.flowbacks=r.flowbacks||[];
  if(r.flowbacks.some(f=>f.mode===mode&&!f.undone))throw new Error('已用这种方式回流过，可先撤销再重新回流');
  const source=n.items.find(i=>i.id===r.sourceId&&!i.deleted);
  const now=new Date().toISOString(),member=n.members.find(m=>m.id===r.memberId);
  const record={id:uid(),mode,date:now,undone:false};
  if(mode==='append'||mode==='replace'){
    if(!source)throw new Error('原文不存在，无法回写');
    record.itemId=source.id;record.prevBody=source.body||'';
    const suffix=(source.body?.trim()?'\n\n---\n':'')+`【${member?.name||'AI'} 结果 · ${today()}】\n`+r.result.trim();
    source.body=mode==='append'?(source.body||'')+suffix:r.result.trim();delete source.blocks; // body 已变，旧块作废，下次打开按 body 重新迁移，避免详情/导出仍显示旧内容
    source.updated=now;record.appliedBody=source.body;
  }else{
    // #21 多选组合只落一份笔记：存笔记/加入记忆/归入项目共用同一条回流笔记，
    // 记忆用 memory 标记、项目用 projectIds 多归属（projectId 保留为主归属），不再产生多份同名拷贝。
    if(mode==='project'&&(!options.projectId||!n.projects.some(p=>p.id===options.projectId)))
      throw new Error('请选择要归入的项目');
    const sharedRecord=r.flowbacks.find(f=>!f.undone&&['note','memory','project'].includes(f.mode)
      &&n.items.some(i=>i.id===f.itemId&&!i.deleted));
    let item=sharedRecord?n.items.find(i=>i.id===sharedRecord.itemId):null;
    if(!item){
      item={id:uid(),kind:'note',title:(options.title||r.title+' · AI 结果').slice(0,80),body:r.result.trim(),
        projectId:source?.projectId||'',projectIds:source?.projectId?[source.projectId]:[],
        tags:'AI结果',date:today(),priority:'普通',subtasks:'',repeat:'无',
        memory:false,created:now,updated:now,sourceRunId:r.id,sourceItemId:r.sourceId||'',memberId:r.memberId};
      n.items.push(item);record.createdItem=true;
      if(source){const rel={id:uid(),from:source.id,to:item.id,label:'AI 结果'};n.relations.push(rel);record.relationId=rel.id;}
    }
    if(mode==='memory')item.memory=true;
    if(mode==='project'){
      record.projectId=options.projectId;
      item.projectIds=[...new Set([...(item.projectIds||[]),...(item.projectId?[item.projectId]:[]),options.projectId])];
      if(!item.projectId)item.projectId=options.projectId;
    }
    item.updated=now;record.itemId=item.id;
  }
  r.flowbacks.push(record);
  n.events.push({id:uid(),type:'flowback',title:`结果回流（${FLOWBACK_MODES[mode]}）：${r.title}`,date:now,sourceId:record.itemId});
  return n;
}
export function undoFlowback(state,runId,flowbackId){
  const n=structuredClone(state),r=n.runs.find(r=>r.id===runId);
  const record=r?.flowbacks?.find(f=>f.id===flowbackId&&!f.undone);
  if(!record)throw new Error('找不到可撤销的回流记录');
  const item=n.items.find(i=>i.id===record.itemId);
  if(record.mode==='append'||record.mode==='replace'){
    if(!item||item.deleted)throw new Error('原文不存在，无法撤销回写');
    if((item.body||'')!==record.appliedBody)throw new Error('原文在回流后已被修改，为避免覆盖新内容，请手动处理');
    item.body=record.prevBody;delete item.blocks;item.updated=new Date().toISOString();
  }else if(item&&!item.deleted){
    // #21 共享笔记：还有其他未撤销回流指向同一条时，只摘掉本方式的归属/标记，不删整条。
    const others=r.flowbacks.filter(f=>f.id!==record.id&&!f.undone&&f.itemId===record.itemId
      &&['note','memory','project'].includes(f.mode));
    if(!others.length){
      item.deleted=new Date().toISOString(); // 软删除，可在回收站恢复
    }else{
      if(record.mode==='memory'&&!others.some(f=>f.mode==='memory'))item.memory=false;
      if(record.mode==='project'&&record.projectId){
        item.projectIds=(item.projectIds||[]).filter(id=>id!==record.projectId);
        if(item.projectId===record.projectId)item.projectId=item.projectIds[0]||'';
      }
      item.updated=new Date().toISOString();
    }
  }
  if(record.relationId){
    // 关系只在共享笔记被整体撤销时移除；还有其他回流引用时保留关联。
    const stillUsed=r.flowbacks.some(f=>f.id!==record.id&&!f.undone&&f.itemId===record.itemId);
    if(!stillUsed)n.relations=n.relations.filter(rel=>rel.id!==record.relationId);
  }
  record.undone=true;record.undoneAt=new Date().toISOString();
  n.events.push({id:uid(),type:'flowback-undo',title:`撤销回流（${FLOWBACK_MODES[record.mode]}）：${r.title}`,date:record.undoneAt,sourceId:record.itemId});
  return n;
}
// 行级差异预览（LCS），供回写前确认；超长文本截断保护
export function diffPreview(before,after,limit=200){
  const a=String(before||'').split('\n'),b=String(after||'').split('\n');
  if(a.length>limit||b.length>limit)return[...a.slice(0,limit).map(text=>({type:'del',text})),...b.slice(0,limit).map(text=>({type:'add',text}))];
  const dp=Array.from({length:a.length+1},()=>new Array(b.length+1).fill(0));
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const out=[];let i=0,j=0;
  while(i<a.length&&j<b.length){
    if(a[i]===b[j]){out.push({type:'same',text:a[i]});i++;j++;}
    else if(dp[i+1][j]>=dp[i][j+1])out.push({type:'del',text:a[i++]});
    else out.push({type:'add',text:b[j++]});
  }
  while(i<a.length)out.push({type:'del',text:a[i++]});
  while(j<b.length)out.push({type:'add',text:b[j++]});
  return out;
}
export function writebackPreview(state,runId,mode){
  const r=state.runs.find(r=>r.id===runId),source=state.items.find(i=>i.id===r?.sourceId&&!i.deleted);
  if(!r||!source)return null;
  const member=state.members.find(m=>m.id===r.memberId);
  const suffix=(source.body?.trim()?'\n\n---\n':'')+`【${member?.name||'AI'} 结果 · ${today()}】\n`+(r.result||'').trim();
  const after=mode==='append'?(source.body||'')+suffix:(r.result||'').trim();
  return diffPreview(source.body||'',after);
}
const LEVEL_STEPS=[[0,'新手'],[10,'熟练'],[30,'骨干'],[60,'专家'],[100,'大师'],[160,'传奇']];
// 员工成长全部从现有 runs/reviews 派生，不新增存储
export function memberGrowth(state,memberId){
  const runs=(state.runs||[]).filter(r=>r.memberId===memberId);
  const reviewByRun=new Map((state.reviews||[]).map(rv=>[rv.runId,rv]));
  let accepted=0,rework=0,firstReviewed=0,firstAccepted=0;
  const strengthCount=new Map();
  for(const r of runs){
    const rv=reviewByRun.get(r.id);
    if(r.status==='accepted')accepted++;
    if(rv?.decision==='rework'||(!rv&&r.status==='rework'))rework++;
    // 无审核记录但已终态（旧数据/种子）也算审过，避免「暂无审核记录 · 通过 1」自相矛盾
    if((r.attempt||1)===1&&(rv||r.status==='accepted'||r.status==='rework')){
      firstReviewed++;if(rv?rv.decision==='accepted':r.status==='accepted')firstAccepted++;
    }
    if(r.status==='accepted'){
      const src=(state.items||[]).find(i=>i.id===r.sourceId);
      for(const tag of String(src?.tags||'').split(/[\s,，]+/).filter(Boolean))strengthCount.set(tag,(strengthCount.get(tag)||0)+1);
      const proj=(state.projects||[]).find(p=>p.id===src?.projectId);
      if(proj)strengthCount.set(proj.title,(strengthCount.get(proj.title)||0)+1);
    }
  }
  const xp=Math.max(0,accepted*10+firstAccepted*5-rework*2);
  let level=1;LEVEL_STEPS.forEach(([need],idx)=>{if(xp>=need)level=idx+1;});
  const next=LEVEL_STEPS[level]||null;
  return {level,title:LEVEL_STEPS[level-1][1],xp,nextXp:next?next[0]:null,
    progress:next?Math.min(1,(xp-LEVEL_STEPS[level-1][0])/(next[0]-LEVEL_STEPS[level-1][0])):1,
    total:runs.length,accepted,rework,firstReviewed,firstAccepted,
    firstPassRate:firstReviewed?firstAccepted/firstReviewed:null,
    strengths:[...strengthCount.entries()].sort((x,y)=>y[1]-x[1]).slice(0,3).map(([t])=>t)};
}
export function setRunError(state,runId,error){
  const n=structuredClone(state),r=n.runs.find(r=>r.id===runId);
  if(!r)throw new Error('任务不存在');
  r.status='blocked';r.error=String(error||'执行失败');r.errorAt=new Date().toISOString();
  return n;
}

// ---- 回收站：彻底删除 / 清空 / 按保留天数启动清理，并清关系孤儿引用 ----
function cleanOrphans(n){
  const ids=new Set(n.items.map(i=>i.id));
  n.relations=(n.relations||[]).filter(r=>ids.has(r.from)&&ids.has(r.to));
  for(const i of n.items){
    if(i.repeatParentId&&!ids.has(i.repeatParentId))delete i.repeatParentId;
    if(i.sourceIdeaId&&!ids.has(i.sourceIdeaId))delete i.sourceIdeaId;
    if(i.sourceItemId&&!ids.has(i.sourceItemId))delete i.sourceItemId;
  }
  return n;
}
export function hardDeleteItem(state,id){
  const n=structuredClone(state),item=n.items.find(i=>i.id===id);
  if(!item)throw new Error('记录不存在');
  n.items=n.items.filter(i=>i.id!==id);
  return cleanOrphans(n);
}
export function emptyTrash(state){
  const n=structuredClone(state);
  n.items=n.items.filter(i=>!i.deleted);
  return cleanOrphans(n);
}
// retentionDays<=0 表示不自动清理；deleted 时间无法解析的保留（不误删）。
export function purgeTrash(state,retentionDays,now=new Date()){
  const days=Number(retentionDays);
  if(!Number.isFinite(days)||days<=0)return {state,purged:0};
  const cutoff=now.getTime()-days*86400000;
  const doomed=(state.items||[]).filter(i=>{
    if(!i.deleted)return false;
    const t=new Date(i.deleted).getTime();
    return Number.isFinite(t)&&t<cutoff;
  });
  if(!doomed.length)return {state,purged:0};
  const n=structuredClone(state),ids=new Set(doomed.map(i=>i.id));
  n.items=n.items.filter(i=>!ids.has(i.id));
  return {state:cleanOrphans(n),purged:doomed.length};
}

// ---- 备份提醒与轮转 ----
export function backupDue(lastBackupAt,now=new Date(),days=7){
  if(!lastBackupAt)return true;
  const t=new Date(lastBackupAt).getTime();
  if(!Number.isFinite(t))return true;
  return now.getTime()-t>days*86400000;
}
// 快照列表轮转：按时间新→旧保留最近 keep 份，返回 {keep,drop}。
export function rotateSnapshots(list,keep=5){
  const sorted=[...(list||[])].sort((a,b)=>String(b.at||b.name||'').localeCompare(String(a.at||a.name||'')));
  return {keep:sorted.slice(0,keep),drop:sorted.slice(keep)};
}

// ---- AI token 用量：归一化 / 累计 / 粗估 / 错误分类（两端共用同一口径） ----
export function normalizeUsage(usage){
  if(!usage||typeof usage!=='object')return null;
  const num=v=>Number.isFinite(Number(v))&&Number(v)>=0?Math.round(Number(v)):null;
  const prompt=num(usage.promptTokens??usage.prompt_tokens??usage.input_tokens);
  const completion=num(usage.completionTokens??usage.completion_tokens??usage.output_tokens);
  let total=num(usage.totalTokens??usage.total_tokens);
  if(total==null&&prompt!=null&&completion!=null)total=prompt+completion;
  if(prompt==null&&completion==null&&total==null)return null;
  return {promptTokens:prompt,completionTokens:completion,totalTokens:total};
}
export function memberUsageTotals(state,memberId){
  let runs=0,prompt=0,completion=0,total=0,has=false;
  for(const r of state?.runs||[]){
    if(r.memberId!==memberId)continue;
    const u=normalizeUsage(r.usage);if(!u)continue;
    has=true;runs++;
    prompt+=u.promptTokens||0;completion+=u.completionTokens||0;total+=u.totalTokens||0;
  }
  return has?{runs,promptTokens:prompt,completionTokens:completion,totalTokens:total}:null;
}
export function formatTokens(n){
  if(n==null||!Number.isFinite(Number(n)))return '—';
  const v=Math.round(Number(n));
  return v>=10000?(v/10000).toFixed(1).replace(/\.0$/,'')+' 万':String(v);
}
// 粗估：中文约 0.6 token/字，其余约 1/4；只用于交给 AI 前提示，不作计费依据。
export function estimateTokens(text){
  const s=String(text||'');if(!s)return 0;
  let cjk=0;for(const ch of s)if(ch>='一'&&ch<='鿿')cjk++;
  return Math.max(1,Math.ceil(cjk*0.6+(s.length-cjk)/4));
}
export const AI_LIMITS={instruction:20000,input:500000,estimateWarn:60000};
export function checkAiPayload(instruction,input){
  if(String(instruction||'').length>AI_LIMITS.instruction)return '任务说明过长（上限 '+AI_LIMITS.instruction+' 字），请精简后再交给 AI';
  if(String(input||'').length>AI_LIMITS.input)return '内容过长（上限 '+AI_LIMITS.input+' 字），请拆分后再交给 AI';
  return '';
}
export function classifyApiError(raw){
  const msg=String(raw?.message||raw||'');
  const status=Number(msg.match(/API 返回 (\d{3})/)?.[1]||0);
  if(/超时|timeout|abort/i.test(msg))return '请求超时（120 秒）：服务响应太慢，可稍后重试或换模型';
  if(status===401||status===403)return '鉴权失败（'+status+'）：API Key 无效或无权限，请在设置里检查 Key';
  if(status===404)return '接口不存在（404）：请检查 Base URL 与模型名是否正确';
  if(status===429)return '请求太频繁或额度不足（429）：稍等一会儿再重试，或检查账户额度';
  if(status>=500)return '服务商暂时故障（'+status+'）：稍后重试';
  if(status>=400)return '请求被拒绝（'+status+'）：'+msg.replace(/^API 返回 \d{3}：?/,'').slice(0,120);
  if(/failed to fetch|network|load failed|offline|ERR_/i.test(msg))return '网络连不上：请检查网络连接后重试（内容已保留）';
  if(/重定向/.test(msg))return msg;
  return msg||'API 请求失败';
}

// ---- 左栏导航整改阶段3：AI 工作区合并 / 动效台入口 / 自动更新诚实化（纯逻辑） ----
// 旧 page id 'workspace'（常用入口收藏、Ctrl+K、深链、spacePages 持久化）兼容：落到 AI 团队「原生应用」页签。
export const AI_TEAM_TABS=[{id:'tasks',label:'团队任务'},{id:'native',label:'原生应用'}];
export const KNOWN_PAGES=['home','tasks','ideas','projects','files','console','calendar','memory','achievements','settings'];
export function resolvePageRoute(page){
  if(page==='workspace')return {page:'console',aiTab:'native',legacy:true};
  if(page==='console')return {page:'console',aiTab:null,legacy:false};
  // 未知页（坏深链/旧持久化 spacePages）回今日，不渲染空白页、不再持久化恢复
  return {page:KNOWN_PAGES.includes(page)?page:'home',aiTab:null,legacy:false};
}
// 深链：#workspace / #console/native / #console/tasks / #<page> 解析为路由；无法识别返回 null（不乱跳）。
export function parseDeepLink(hash){
  const raw=String(hash||'').replace(/^#\/?/,'').trim();
  if(!raw)return null;
  const [page,tab]=raw.split('/');
  if(page==='workspace')return {page:'console',aiTab:'native',legacy:true};
  if(page==='console')return {page:'console',aiTab:tab==='native'?'native':tab==='tasks'?'tasks':null,legacy:false};
  if(KNOWN_PAGES.includes(page))return {page,aiTab:null,legacy:false};
  return null;
}
// 更新源占位判定：example.com 等保留域名只是打包占位，不算已配置正式更新源。
export function isPlaceholderUpdateFeed(url){
  const value=String(url||'').trim();
  if(!value)return true;
  let host='';try{host=new URL(value).hostname.toLowerCase();}catch{return true;}
  return host==='example.com'||host.endsWith('.example.com')||host==='example.org'||host==='example.net'||host.endsWith('.example');
}
// 自动更新可用状态：未配置正式更新源时 canCheck=false，界面禁用检查并说明原因，绝不假装可用。
export function updateSourceState({desktop=false,packaged=false,feedUrl=''}={}){
  if(!desktop)return {configured:false,canCheck:false,status:'browser',
    message:'浏览器版没有自动更新；自动更新只在桌面打包版、且配置正式更新源后可用。'};
  if(isPlaceholderUpdateFeed(feedUrl))return {configured:false,canCheck:false,status:'unconfigured',
    message:'未配置正式更新源，自动更新暂不可用。打包配置里的 example.com 只是占位地址；需先有签名证书与真实更新源（generic 静态源），在此填入 https 地址后才能检查更新。'};
  if(!packaged)return {configured:true,canCheck:false,status:'dev',
    message:'已保存更新源，但当前是开发/未打包运行，检查更新只在打包版生效。'};
  return {configured:true,canCheck:true,status:'ready',message:'更新源已配置，可以检查更新。'};
}
// 动效台目标：只在 http(s) 开发服务下有 motion-lab.html（依赖源码资产登记，未打进正式包）；
// file:// 打包版明确不可用，给出 npm 命令，不打开不存在的页面。
export function motionLabTarget(href){
  let url;try{url=new URL(String(href||''));}catch{return {ok:false,url:'',message:'无法确定当前页面地址，动效台未打开。'};}
  if(url.protocol==='http:'||url.protocol==='https:'){
    return {ok:true,url:new URL('motion-lab.html',url.href).href,message:''};
  }
  return {ok:false,url:'',message:'动效台未打进正式安装包（依赖源码目录）。请在源码目录运行 npm run motion-lab 打开；开发服务下也可从应用内入口直接打开。'};
}


// ---- 审计第二批：闭环与搜索（#19/#20/#21/#8/#9/#14/#24/#25 与顺手小项）纯逻辑 ----
// #19 源内容 AI 状态：按 runs 派生徽标。优先级 待审核 > 已发送/待交接/阻塞 > 需返工 > 已通过。
export const AI_STATUS_LABELS={prepared:'已交 AI·待交接',sent:'已交 AI·等待结果',review:'已交 AI·待审核',
 accepted:'AI 已通过',rework:'AI 需返工',blocked:'AI 执行阻塞'};
const AI_STATUS_PRIORITY=['review','sent','prepared','blocked','rework','accepted'];
export function aiStatusOfItem(state,itemId){
 const runs=(state?.runs||[]).filter(r=>r&&r.sourceId===itemId);
 if(!runs.length)return null;
 const status=AI_STATUS_PRIORITY.find(st=>runs.some(r=>r.status===st))||runs.at(-1).status;
 return {status,label:AI_STATUS_LABELS[status]||('已交 AI·'+status),count:runs.length,
  active:runs.filter(r=>['prepared','sent','review','blocked'].includes(r.status)).length};
}
// #19 重复派活：同一源内容对同一成员已有进行中任务（待交接/已发送/待审核/阻塞）即视为重复。
export function duplicateDispatches(state,sourceId,memberIds){
 const targets=new Set(memberIds||[]);
 return (state?.runs||[]).filter(r=>r&&r.sourceId===sourceId&&targets.has(r.memberId)
  &&['prepared','sent','review','blocked'].includes(r.status));
}
// #20 看板拖拽状态校验：返回 {ok,needsConfirm,reason}。已通过只能经审核、需返工只能经审核意见，
// 拖拽不许绕过；退回类跳转需确认；已回流的已通过任务不许拖回（先撤销回流）。
export function runStatusTransition(run,to){
 if(!run||!AI_STATUS_LABELS[to])return {ok:false,reason:'状态无效'};
 const from=run.status;
 if(from===to)return {ok:true,noop:true};
 if(to==='accepted')return {ok:false,reason:'请打开结果并审核通过，不能直接拖到已通过'};
 if(to==='rework')return {ok:false,reason:'需返工请打开任务填写返工意见，系统会生成返工任务'};
 if(to==='review'&&!String(run.result||'').trim())return {ok:false,reason:'请先回传结果，再移到待审核'};
 if(from==='accepted'){
  if((run.flowbacks||[]).some(f=>!f.undone))return {ok:false,reason:'结果已回流，先撤销回流才能改状态'};
  return {ok:true,needsConfirm:true,reason:'把已通过任务退回「'+AI_STATUS_LABELS[to].replace('已交 AI·','')+'」'};
 }
 if(from==='rework')return {ok:true,needsConfirm:true,reason:'这是已要求返工的旧任务，确定重新交接它吗'};
 if(from==='review'&&['prepared','sent'].includes(to))
  return {ok:true,needsConfirm:true,reason:'结果已回传待审核，退回后需重新走审核'};
 if(to==='blocked')return {ok:true,needsConfirm:true,reason:'手动把任务标为阻塞'};
 return {ok:true};
}
export function moveRunStatus(state,runId,to,now=new Date().toISOString()){
 const n=structuredClone(state),r=n.runs.find(x=>x.id===runId);
 if(!r)throw new Error('找不到这个 AI 任务');
 const check=runStatusTransition(r,to);
 if(!check.ok)throw new Error(check.reason);
 if(check.noop)return n;
 const from=r.status;r.status=to;
 n.events.push({id:uid(),type:'run-status',
  title:`AI 任务状态：${AI_STATUS_LABELS[from]||from} → ${AI_STATUS_LABELS[to]||to}：${r.title}`,
  date:now,sourceId:r.sourceId});
 return n;
}
// #21 项目归属判定（全站统一口径）：主归属 projectId + 回流多归属 projectIds 取并集去重，
// 搜索/项目卡/聚合/成就/素材筛选都走 projectIdsOf，不再各算各的。
export function projectIdsOf(item){
 if(!item)return [];
 return [...new Set([item.projectId,...(Array.isArray(item.projectIds)?item.projectIds:[])].filter(Boolean))];
}
export function itemInProject(item,projectId){
 return !!item&&!!projectId&&projectIdsOf(item).includes(projectId);
}
export function projectItemCount(items,projectId){
 return (items||[]).filter(i=>i&&!i.deleted&&itemInProject(i,projectId)).length;
}
// #8 搜索口径：哪些页真过滤、哪些页搜索不适用（横幅文案与实际一致）。
export const SEARCH_FILTER_PAGES=['home','tasks','ideas','projects','files'];
export function searchScope(page){
 return SEARCH_FILTER_PAGES.includes(page)
  ?{filters:true,note:'当前页原地过滤'}
  :{filters:false,note:'本页不按搜索过滤，可在全部内容中搜索'};
}
// #9 首页「最近留下的」：搜索时取相关度前 5（filtered 已按相关度降序）；
// 无搜索时按创建时间新→旧取 5（旧数据无 created 时保持插入序尾部）。
export function recentItems(filtered,query,limit=5){
 // B 组去重：最近留下的只放想法/笔记/素材，待办已在今日安排出现，不重复。
 const list=(Array.isArray(filtered)?filtered:[]).filter(i=>['idea','note','file'].includes(i?.kind));
 if(String(query||'').trim())return list.slice(0,limit);
 return [...list].sort((a,b)=>String(b?.created||'').localeCompare(String(a?.created||''))).slice(0,limit);
}
// #14 专注分钟统一口径：秒数汇总后四舍五入到分钟；有专注但不足 30 秒显示「<1 分钟」语义值 0，
// 时间线事件、复盘、任务卡、项目卡、日历共用，避免一处 1 分钟一处 0 分钟。
export function focusMinutes(seconds){
 const s=Math.max(0,Number(seconds)||0);
 return Math.round(s/60);
}
export function focusMinutesLabel(seconds){
 const s=Math.max(0,Number(seconds)||0);
 if(s<=0)return '';
 const m=focusMinutes(s);
 return m>0?('专注 '+m+' 分钟'):'专注不足 1 分钟';
}
export function focusSecondsOn(focus,dateStr){
 return (focus||[]).filter(f=>f&&localDate(f.date)===dateStr)
  .reduce((a,f)=>a+(Number(f.seconds)||0),0);
}
// #24 删除成员/项目/常用入口：项目删除只解除关联不删内容；成员删除保留历史 runs（名字快照进 run）。
export function deleteMember(state,memberId){
 const n=structuredClone(state),m=n.members.find(x=>x.id===memberId);
 if(!m)throw new Error('找不到这个 AI 成员');
 for(const r of n.runs)if(r.memberId===memberId&&!r.memberName)r.memberName=m.name;
 n.members=n.members.filter(x=>x.id!==memberId);
 n.events.push({id:uid(),type:'member',title:'删除 AI 成员：'+m.name,date:new Date().toISOString()});
 return n;
}
export function deleteProject(state,projectId){
 const n=structuredClone(state),p=n.projects.find(x=>x.id===projectId);
 if(!p)throw new Error('找不到这个项目');
 let unlinked=0;
 for(const i of n.items){
  let touched=false;
  if(i.projectId===projectId){i.projectId='';touched=true;}
  if(Array.isArray(i.projectIds)&&i.projectIds.includes(projectId)){
   i.projectIds=i.projectIds.filter(id=>id!==projectId);touched=true;
   if(!i.projectId&&i.projectIds.length)i.projectId=i.projectIds[0];
  }
  if(touched)unlinked++;
 }
 n.projects=n.projects.filter(x=>x.id!==projectId);
 n.events.push({id:uid(),type:'project',title:'删除项目：'+p.title+'（'+unlinked+' 条内容解除关联，内容保留）',date:new Date().toISOString()});
 return {state:n,unlinked};
}
export function deleteFavorite(state,favoriteId){
 const n=structuredClone(state),f=n.favorites.find(x=>x.id===favoriteId);
 if(!f)throw new Error('找不到这个常用入口');
 n.favorites=n.favorites.filter(x=>x.id!==favoriteId);
 return n;
}
// 顺手小项：素材多选清理（只留现存未删素材）+ 筛选指向已删项目时回退全部。
export function pruneSelectedFiles(selected,items){
 const alive=new Set((items||[]).filter(i=>i&&!i.deleted&&i.kind==='file').map(i=>i.id));
 return [...new Set(selected||[])].filter(id=>alive.has(id));
}
export function resolveFileFilter(filter,projects){
 if(typeof filter==='string'&&filter.startsWith('project:')){
  const id=filter.slice('project:'.length);
  if(!(projects||[]).some(p=>p&&p.id===id))return 'all';
 }
 return filter||'all';
}
// 顺手小项：Toast 撤销保护——带 action 的 toast 不被新消息挤掉（队列上限内优先保留）。
export function pushToast(queue,toast,cap=6){
 const next=[...(queue||[]),toast];
 if(next.length<=cap)return next;
 const overflow=next.length-cap;
 let dropped=0;
 const kept=next.filter(t=>{
  if(dropped<overflow&&!t.actionLabel&&t.id!==toast.id){dropped++;return false;}
  return true;
 });
 // 全是带 action 时仍须有界：从最旧的非新 toast 开始丢。
 while(kept.length>cap){
  const idx=kept.findIndex(t=>t.id!==toast.id);
  if(idx<0)break;
  kept.splice(idx,1);
 }
 return kept;
}

// ---- D1+D2 待办批量与组内排序（2027-01-02） ----
// 组内排序持久化：按给定顺序给整组落 sortOrder（步长 10 留插入余量），groupTodos 据此排。
export function reorderTodos(state,orderedIds){
 const n=structuredClone(state),pos=new Map((orderedIds||[]).map((id,idx)=>[id,idx*10]));
 for(const i of n.items)if(pos.has(i.id)&&i.kind==='todo'&&!i.deleted)i.sortOrder=pos.get(i.id);
 return n;
}
const batchTargets=(n,ids)=>{const set=new Set(ids||[]);return n.items.filter(i=>set.has(i.id)&&i.kind==='todo'&&!i.deleted);};
// 批量完成：已完成的跳过；重复任务沿用 toggleTodo 生成下一次的口径。
export function batchCompleteTodos(state,ids,now=new Date()){
 let n=structuredClone(state),count=0;
 for(const id of ids||[]){
  const item=n.items.find(i=>i.id===id&&i.kind==='todo'&&!i.deleted);
  if(!item||item.done)continue;
  n=toggleTodo(n,id,now);count++;
 }
 return {state:n,count};
}
export function batchRescheduleTodos(state,ids,date){
 const n=structuredClone(state),targets=batchTargets(n,ids),now=new Date().toISOString();
 for(const i of targets){i.date=date||'';i.updated=now;}
 return {state:n,count:targets.length};
}
export function batchAssignTodos(state,ids,projectId){
 const n=structuredClone(state),targets=batchTargets(n,ids),now=new Date().toISOString();
 for(const i of targets){i.projectId=projectId||'';i.projectIds=projectId?[projectId]:[];i.updated=now;}
 return {state:n,count:targets.length};
}
// 批量删除走软删除进回收站，可撤销/恢复。
export function batchDeleteTodos(state,ids,now=new Date()){
 const n=structuredClone(state),targets=batchTargets(n,ids),iso=now.toISOString();
 for(const i of targets)i.deleted=iso;
 return {state:n,count:targets.length};
}

// 重新设计 12：成员改名 / 关联删除 / AI 任务取消删除（统一确认+5 秒撤销的纯逻辑）。
export function renameMember(state,memberId,name){
 const next=String(name||'').trim();
 if(!next)throw new Error('AI 名称不能为空');
 const n=structuredClone(state),m=n.members.find(x=>x.id===memberId);
 if(!m)throw new Error('找不到这个 AI 成员');
 const prev=m.name;m.name=next;
 n.events.push({id:uid(),type:'member',title:'AI 成员改名：'+prev+' → '+next,date:new Date().toISOString()});
 return {state:n,prev,next};
}
export function deleteRelation(state,relationId){
 const n=structuredClone(state),index=(n.relations||[]).findIndex(r=>r.id===relationId);
 if(index<0)throw new Error('找不到这条关联');
 const [relation]=n.relations.splice(index,1);
 return {state:n,relation,index};
}
export function restoreRelation(state,relation,index){
 const n=structuredClone(state);
 if(!relation||(n.relations||[]).some(r=>r.id===relation.id))return n;
 const at=Math.max(0,Math.min(index??n.relations.length,n.relations.length));
 n.relations.splice(at,0,structuredClone(relation));
 return n;
}
export function deleteRun(state,runId){
 const n=structuredClone(state),index=(n.runs||[]).findIndex(r=>r.id===runId);
 if(index<0)throw new Error('找不到这个 AI 任务');
 const [run]=n.runs.splice(index,1);
 const reviews=(n.reviews||[]).filter(r=>r.runId===runId);
 n.reviews=(n.reviews||[]).filter(r=>r.runId!==runId);
 n.events.push({id:uid(),type:'run',title:'取消/删除 AI 任务：'+run.title,date:new Date().toISOString(),sourceId:run.sourceId});
 return {state:n,run,index,reviews};
}
export function restoreRun(state,run,index,reviews=[]){
 const n=structuredClone(state);
 if(!run||(n.runs||[]).some(r=>r.id===run.id))return n;
 const at=Math.max(0,Math.min(index??n.runs.length,n.runs.length));
 n.runs.splice(at,0,structuredClone(run));
 for(const rv of reviews||[])if(!(n.reviews||[]).some(r=>r.id===rv.id))n.reviews.push(structuredClone(rv));
 return n;
}
