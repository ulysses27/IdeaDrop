import SlideCapsules from './components/SlideCapsules';
import Skeleton from './components/Skeleton';
import {m07ProductionParameters} from './motion/m07Production';
import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState,useMemo} from 'react';
import {Home,CheckCheck,Lightbulb,NotebookText,Folder,Paperclip,CalendarDays,Orbit,Bot,Trophy,Settings,Plus,Search,PanelLeft,ArrowUpRight,X,Trash2,Check,Play,Pause,RotateCcw,Copy,Send,Grip,ChevronRight,ChevronDown,Flag,Tag,Repeat,ListChecks,Download,Upload,Lock,Info,AlertTriangle,Keyboard,Image as ImageIcon,Film,Music,FileText,FileSpreadsheet,Presentation,FileArchive,FileCode,Unlink,FolderInput,Sparkles,HelpCircle,Pencil,Pin,PinOff,Archive,ArchiveRestore,Bell,Moon,Sun,GripVertical,Cake,CalendarClock,Link2Off,Timer} from 'lucide-react';
import {createState,dispatchTask,reviewRun,toggleTodo,uid,today,localDate,addDays,msUntilMidnight,validateState,flowbackRun,undoFlowback,writebackPreview,FLOWBACK_MODES,memberGrowth,memberUsageTotals,formatTokens,estimateTokens,AI_LIMITS,setRunError,purgeTrash,hardDeleteItem,emptyTrash,backupDue,migrateHomeWidgets,validateExternalUrl,partitionProjects,groupTodos,subtaskProgress,ideaNoteCounts,filterIdeasNotes,ideaTagCounts,toggleItemPinned,setProjectArchived,runActionGate,timelineEventTarget,itemExcerpt,parseTags,isPendingFile,fileInboxCounts,filterFiles,fileMeta,formatFileSize,SETTINGS_SECTIONS,resolvePageRoute,parseDeepLink,AI_TEAM_TABS,motionLabTarget,upsertDailyReview,findDailyReview,convertIdeaToTodo,convertedTodoOf,applyRunDraft,aiStatusOfItem,duplicateDispatches,runStatusTransition,moveRunStatus,itemInProject,projectIdsOf,searchScope,recentItems,focusMinutes,focusMinutesLabel,focusSecondsOn,deleteMember,deleteProject,deleteFavorite,pruneSelectedFiles,resolveFileFilter,pushToast,subtaskLines,RUN_STATUS_ORDER,runPriority,sortRuns,runWaitLabel,reorderTodos,batchCompleteTodos,batchRescheduleTodos,batchAssignTodos,batchDeleteTodos,insertWidgetOrder,widgetWidth,renameMember,deleteRelation,restoreRelation,deleteRun,restoreRun,CALENDAR_EVENT_TYPES,eventTypeOf,eventTypeMeta} from './domain.mjs';
import {SpaceBar,SpaceSidebar,type Space} from './components/SpaceNavigation';
import AIWorkspace from './modules/AIWorkspace';
import {isApiReady,runViaApi,runChat,hasApiKey,setApiKey,clearApiKey,initApiKeys,keyStorageMode,listStoredKeyIds} from './aiClient';
// @ts-ignore 纯逻辑 .mjs（孤儿密钥判定）
import {orphanSecretIds,orphanSecretLabel} from './secret-orphans.mjs';
import {baseUrlChangeRisk,sanitizeRestoredState,backupWarnings} from './security.mjs';
// @ts-ignore 纯逻辑 .mjs（审计第三批性能大库）
import {PAGE_SIZES,pageSlice,layoutSpringEnabled,createSaveScheduler,pruneEvents} from './perf.mjs';
import Phase2Panel from './phase2/Phase2Panel';
import BlockView from './phase2/BlockView';
import QuickCapture from './phase2/QuickCapture';
import {ensureBlocks,isValidBlocks} from './blocks/blocks.mjs';
import {singleItemFile} from './export/exporters.mjs';
import {dueReminders,inQuietHours,filterNewReminders,pruneNotifiedKeys} from './notify/reminders.mjs';
// @ts-ignore 纯逻辑 .mjs（通知中心 C 组合）
import {makeNotification,addNotification,unreadCount,markNotificationRead,markAllNotificationsRead,filterNotifications,NOTIFICATION_CATEGORIES,notificationTimeLabel,shouldPersistNotification} from './notifications.mjs';
// @ts-ignore 纯逻辑 .mjs（陪伴球动作系统）
import {petState,petFocusFraction,isPetIdle,PET_IDLE_MS} from './pet.mjs';
import {BUILTIN_TOOLS,runToolLoop} from './mcp/mcpCore.mjs';
import {executeBuiltinTool} from './mcp/builtinTools.mjs';
const BlockEditor=lazy(()=>import('./phase2/BlockEditor'));
import {MemberBadge} from './modules/MembersModule';
import {createFocusSession,pauseFocus,resumeFocus,resetFocus,formatFocusClock,remainingMs,settleFocus,loadFocusSession,saveFocusSession,FOCUS_DURATION_PRESETS,normalizeFocusMinutes,isFocusPreset,focusDurationSec} from './focus/focusSession.mjs';
// @ts-ignore 纯逻辑 .mjs（同步冲突审查 重新设计6）
import {syncStateSummary,syncDiffExamples,mergeSyncStates,syncPendingOf} from './sync/syncCore.mjs';
import {matchScore,highlightRanges} from './search.mjs';
import {AnimatePresence,motion,MotionConfig} from 'framer-motion';
import {AnimatedNumber,CheckMark,useFeelReduced,ReducedMotionProvider} from './components/motionFeel';
import {RecoveryActions} from './components/ErrorBoundary';
import {motionTokens as mt} from './motion.tokens';
import DialogSurface from './components/DialogSurface';
import {MonthCalendar,GlassDatePicker} from './components/GlassCalendar';
import TimelinePanel from './components/TimelinePanel';
import {captureMorphOrigin,type MorphOrigin} from './motion/morphOrigin';
import {useMotionPreference} from './motion/useMotionPreference';
import {rememberItem} from './memory/model.mjs';
import {paletteKeyAction,readyMembers,pickAskMember,answerItemPayload,breadcrumbLabels} from './palette.mjs';
import {islandSummary} from './island.mjs';
// @ts-ignore 纯逻辑 .mjs（25 供应商预设 + 本机 AI 通用检测）
import {AI_PROVIDER_PRESETS,matchProviderPreset,applyProviderPreset,validateManualAi} from './ai-providers.mjs';
import {AchievementWall,evaluateAchievements,playAchievementSound,achievementByKey,ACHIEVEMENTS,badgeStyle,rarityNames,achievementMetrics,progressLabel,type AchievementDef} from './achievements';
// @ts-ignore 纯逻辑 .mjs（挂件选择：稀有度排序/挤掉计算）
import {selectCharms,displacedCharms} from './achievement-icons.mjs';
const Memory=lazy(()=>import('./Memory'));
declare global {interface Window {desktop:any}}
type Row=Record<string,any>;
const pages=[['home','今日',Home],['tasks','待办',CheckCheck],['ideas','想法与笔记',Lightbulb],['projects','项目',Folder],['files','素材收件箱',Paperclip],['console','AI 团队',Bot],['calendar','日历与时间线',CalendarDays],['memory','记忆空间',Orbit],['achievements','成就',Trophy],['settings','设置',Settings]] as const;
const statusNames:Row={prepared:'待交接',sent:'已发送·等待结果',review:'待审核',accepted:'已通过',rework:'需返工',blocked:'阻塞'};
const kindNames:Row={todo:'待办',idea:'想法',note:'笔记',file:'素材'};
const dateLabel=(s:string)=>s?new Date(s).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
// 审计第三批 #4：全局渲染分页。首屏只渲染一页，「显示更多」逐页扩容，计数显示真实总数；
// 长列表/搜索中关闭 layout spring（#34，layoutSpringEnabled）。
function PagedList({list,pageSize=PAGE_SIZES.cards,query='',reduced=false,resetKey='',render}:any){
 const [limit,setLimit]=useState(pageSize);
 useEffect(()=>{setLimit(pageSize);},[resetKey,pageSize]);
 const {visible,total,shown,hasMore,nextCap}=pageSlice(list,limit,pageSize);
 const layoutOn=layoutSpringEnabled({count:shown,query,reduced});
 return <>{visible.map((item:any)=>render(item,layoutOn))}
  {hasMore&&<button type="button" className="show-more" onClick={()=>setLimit(nextCap)}>显示更多（已显示 {shown} / 共 {total} 条）</button>}</>;
}
export default function App(){
 const [s,setS]=useState<any>(null),[error,setError]=useState(''),[page,rawSetPage]=useState('home'),[query,setQuery]=useState(''),[toasts,setToasts]=useState<any[]>([]),[todayStr,setTodayStr]=useState(today()),[online,setOnline]=useState(()=>typeof navigator==='undefined'||navigator.onLine!==false),[onboardStep,setOnboardStep]=useState(0),[onboardPaused,setOnboardPaused]=useState(false),[runDraftState,setRunDraftState]=useState('idle'),[trashConfirm,setTrashConfirm]=useState(''),[saving,setSaving]=useState(false),[modal,setModal]=useState<any>(null),[draft,setDraft]=useState<Row>({}),[detail,setDetail]=useState<any>(null),[editLayout,setEditLayout]=useState(false),[drag,setDrag]=useState(''),[targets,setTargets]=useState<string[]>([]),[instruction,setInstruction]=useState(''),[dispatchId,setDispatchId]=useState(''),[selectedDate,setSelectedDate]=useState(today()),[month,setMonth]=useState(today().slice(0,7)),[focusSession,setFocusSession]=useState<any>(null),[activeAI,setActiveAI]=useState('codex'),[split,setSplit]=useState(false),[side,setSide]=useState(true),[hover,setHover]=useState('');
 const [memoryFocus,setMemoryFocus]=useState<{date?:string,sourceId?:string}|null>(null);
 const [memoryReturn,setMemoryReturn]=useState(false); // 19 从时间线跳记忆空间时显示「返回时间线」
 const [detectResults,setDetectResults]=useState<any[]|null>(null),[detecting,setDetecting]=useState(false),[manualAi,setManualAi]=useState<Row>({name:'',path:''});
 const [paletteOpen,setPaletteOpen]=useState(false),[paletteQuery,setPaletteQuery]=useState(''),[paletteIndex,setPaletteIndex]=useState(0),[paletteStack,setPaletteStack]=useState<any[]>([]),[ask,setAsk]=useState<any>(null),[recentSearches,setRecentSearches]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('ideadrop-recent-searches')||'[]');}catch{return[];}});
 const [memorySuggest,setMemorySuggest]=useState<any>(null),[focusPrompt,setFocusPrompt]=useState<any>(null),[celebrate,setCelebrate]=useState<any>(null);
 const [quickOpen,setQuickOpen]=useState(false),[toolConfirm,setToolConfirm]=useState<any>(null),[plainBody,setPlainBody]=useState(false);
 const [charmFocus,setCharmFocus]=useState('');const charmTimer=useRef<any>(null); // 成就挂件悬停意图：停留才放大，快速划过不触发
 // 解锁飞行：新成就先弹出（徽章+名字）→ 飞入右上角挂件串落位，被挤掉的淡出；reduced-motion 直接出现。
 const [charmFlight,setCharmFlight]=useState<any>(null),[landedCharm,setLandedCharm]=useState('');
 const charmFlightRef=useRef<any>(null),charmFlightQueue=useRef<any[]>([]),charmEls=useRef(new Map<string,HTMLElement>()),prevCharmKeys=useRef<string[]>([]);
 const [keyTick,setKeyTick]=useState(0),[orphanKeys,setOrphanKeys]=useState<string[]>([]),[pendingBaseUrl,setPendingBaseUrl]=useState<any>(null),[pendingClearKey,setPendingClearKey]=useState(''),[restoreReview,setRestoreReview]=useState<any>(null);
 const restoreResolve=useRef<any>(null);
 const [formError,setFormError]=useState(''),[showAdvanced,setShowAdvanced]=useState(false),[executing,setExecuting]=useState<string[]>([]),[flowProject,setFlowProject]=useState(''),[relTarget,setRelTarget]=useState(''),[relQuery,setRelQuery]=useState(''),[relLabel,setRelLabel]=useState('参考'),[diffMode,setDiffMode]=useState(''),[storageInfo,setStorageInfo]=useState<any>(null);
 const [creationOrigin,setCreationOrigin]=useState<MorphOrigin|null>(null),[navigationIntent,setNavigationIntent]=useState<{space:Space,page:string}|null>(null);
 // 阶段2：想法/素材筛选、素材多选与断链状态、设置子导航定位
 const settingsLock=useRef(0);
 const [aiTab,setAiTab]=useState<'tasks'|'native'>('tasks');
 const [selectKind,setSelectKind]=useState('idea'),[confirmDelete,setConfirmDelete]=useState<any>(null),[focusChoice,setFocusChoice]=useState('');
 const [uploadOver,setUploadOver]=useState(false),[onboardClosing,setOnboardClosing]=useState(false),[themeSwitching,setThemeSwitching]=useState(false);
 const [syncReview,setSyncReview]=useState<any>(null),[syncBusy,setSyncBusy]=useState(''),[syncApproved,setSyncApproved]=useState<string[]>([]),[focusCustom,setFocusCustom]=useState('');
 const [focusResetting,setFocusResetting]=useState(false),[focusCelebrating,setFocusCelebrating]=useState(false);
 const [petOpen,setPetOpen]=useState(false),[petFocusOpen,setPetFocusOpen]=useState(false),[widgetDrop,setWidgetDrop]=useState<any>(null),[notifView,setNotifView]=useState(''),[notifFilter,setNotifFilter]=useState('all'),[todoSelect,setTodoSelect]=useState(false),[selectedTodos,setSelectedTodos]=useState<string[]>([]),[batchPanel,setBatchPanel]=useState(''),[batchDate,setBatchDate]=useState(today()),[sortDrag,setSortDrag]=useState<any>(null);
 const notifTimer=useRef<any>(null);
 // 陪伴球动作：开心跳/轻跳为瞬时态（时间戳 key），打盹由闲置检测驱动。
 const [petCelebrate,setPetCelebrate]=useState(0),[petAlert,setPetAlert]=useState(0),[petIdle,setPetIdle]=useState(false);
 const petPrevUnread=useRef<any>(null),petLastActivity=useRef(Date.now());
 const [ideaFilter,setIdeaFilter]=useState('all'),[ideaTag,setIdeaTag]=useState(''),[fileFilter,setFileFilter]=useState('all'),[selectedFiles,setSelectedFiles]=useState<string[]>([]),[bulkProject,setBulkProject]=useState(''),[fileStatus,setFileStatus]=useState<Row>({}),[settingsSection,setSettingsSection]=useState('appearance'),[settingsTarget,setSettingsTarget]=useState('');
 // 一次打开固定形变来源，失败重试补充记录ID时不重建面板。
 const modalOrigin=useMemo(()=>{const creating=(modal==='item'||modal==='project')&&!draft.id||modal==='favorite'||modal==='member';return modal&&creating?creationOrigin:null;},[modal,creationOrigin]);
 const space:Space=s?.settings.activeSpace==='ai'?'ai':'personal';
 const queries=useRef<Record<string,string>>({});
 const pageMemory=useRef<Record<string,string>>({personal:'home',ai:'console'});
 const navigationPending=useRef<Promise<unknown>>(Promise.resolve());
 const navigationVersion=useRef(0);
 const reduceMotion=useMotionPreference(!!s?.settings.reduced);
 const reduceMotionRef=useRef(false);reduceMotionRef.current=reduceMotion;
 // 删成员后 activeAI/派活目标不留 stale（默认 codex 被删、恢复备份换成员都覆盖）
 useEffect(()=>{if(!s)return;const ids=s.members.map((m:Row)=>m.id);
  if(ids.length&&!ids.includes(activeAI))setActiveAI(ids[0]);
  setTargets(v=>{const next=v.filter(id=>ids.includes(id));return next.length===v.length?v:next;});
 },[s?.members,activeAI]);
 useEffect(()=>{if(s)prevCharmKeys.current=selectCharms(s.achievements||[],ACHIEVEMENTS,4,s.settings?.featuredAchievements||[]).map((e:any)=>e.key);},[s?.achievements]);
 const feelReduced=useFeelReduced(reduceMotion); // 本组动效同时尊重系统 prefers-reduced-motion
 const contentSurface=useRef<HTMLDivElement>(null);
 // #40 主题切换：切换瞬间全区域同步过渡（theme-switching 类持续一个 base 时长）
 const themeRef=useRef<string|undefined>(undefined);
 useEffect(()=>{const theme=s?.settings.theme||'light';if(themeRef.current===undefined||themeRef.current===theme){themeRef.current=theme;return;}themeRef.current=theme;if(reduceMotion)return;setThemeSwitching(true);const t=setTimeout(()=>setThemeSwitching(false),mt.dur.base*1000);return ()=>clearTimeout(t);},[s?.settings.theme,reduceMotion]);
 // 陪伴球通知联动：未读数增加时轻跳两下后安静（首次加载已有未读不跳）；感叹号由未读数常驻驱动，读完消失。
 const petUnread=unreadCount(s?.notifications||[]);
 useEffect(()=>{
  const prev=petPrevUnread.current;petPrevUnread.current=petUnread;
  if(prev===null||petUnread<=prev||reduceMotion||s?.settings.petActions===false)return;
  const key=Date.now();setPetAlert(key);
  const id=setTimeout(()=>setPetAlert(v=>v===key?0:v),1200);return ()=>clearTimeout(id);
 },[petUnread,reduceMotion,s?.settings.petActions]);
 // 陪伴球打盹：久无操作闭眼变暗 zZ，任意操作立刻醒。
 useEffect(()=>{
  const wake=()=>{petLastActivity.current=Date.now();setPetIdle(false);};
  const move=()=>{if(Date.now()-petLastActivity.current>1000)wake();};
  const check=setInterval(()=>{if(isPetIdle(petLastActivity.current,Date.now(),PET_IDLE_MS))setPetIdle(true);},10000);
  window.addEventListener('pointerdown',wake);window.addEventListener('keydown',wake);
  window.addEventListener('wheel',wake,{passive:true});window.addEventListener('pointermove',move,{passive:true});
  return ()=>{clearInterval(check);window.removeEventListener('pointerdown',wake);
   window.removeEventListener('keydown',wake);window.removeEventListener('wheel',wake);
   window.removeEventListener('pointermove',move);};
 },[]);
 useEffect(()=>{const id=setTimeout(()=>{void import('./phase2/BlockEditor').catch(()=>{});},1200);return ()=>clearTimeout(id);},[]); // 空闲预加载块编辑器，随手记打开即写
 useEffect(()=>{window.scrollTo(0,0);},[page]); // 切页回顶，避免上一页滚动位置把面包屑/标题滚出首屏
 // 设置子导航定位：从 AI 团队页等入口跳入时，等切页动效后滚动到目标区并高亮。
 useEffect(()=>{
  if(page!=='settings'||!settingsTarget)return;
  const timer=setTimeout(()=>{
   document.getElementById('settings-'+settingsTarget)?.scrollIntoView({behavior:reduceMotion?'auto':'smooth',block:'start'});
   setSettingsSection(settingsTarget);setSettingsTarget('');
  },mt.dur.slow*1000);
  return ()=>clearTimeout(timer);
 },[page,settingsTarget,reduceMotion]);
 // 设置滚动侦听：子导航高亮跟随当前可见区（滚动定位模式）。
 useEffect(()=>{
  if(page!=='settings')return;
  const onScroll=()=>{
   if(Date.now()<settingsLock.current)return; // 程序化滚动定位期间不让侦听抢高亮
   let current=SETTINGS_SECTIONS[0].id;
   for(const sec of SETTINGS_SECTIONS){
    const el=document.getElementById('settings-'+sec.id);
    if(el&&el.getBoundingClientRect().top<=180)current=sec.id;
   }
   setSettingsSection(prev=>prev===current?prev:current);
  };
  onScroll();window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>window.removeEventListener('scroll',onScroll);
 },[page]);
 // 素材断链检测：桌面版经主进程查已授权路径；浏览器版无此能力，优雅降级（不标记、不误报）。
 const filePathsKey=(s?.items||[]).filter((i:Row)=>i.kind==='file'&&!i.deleted&&i.path).map((i:Row)=>i.path).join('\n');
 useEffect(()=>{
  if(page!=='files'||!window.desktop.fileStatus||!filePathsKey)return;
  let cancelled=false;
  window.desktop.fileStatus(filePathsKey.split('\n')).then((rows:Row[])=>{
   if(cancelled)return;
   const next:Row={};for(const r of rows)next[r.path]=r;setFileStatus(next);
  }).catch(()=>{});
  return ()=>{cancelled=true;};
 },[page,filePathsKey]);
 const [saveFeedback,setSaveFeedback]=useState('idle');
 const saveTicket=useRef(0),saveTimer=useRef<any>(null);
 useEffect(()=>{setFormError('');if(modal==='item')setSaveFeedback('idle');return()=>clearTimeout(saveTimer.current);},[modal]);
 const executingRef=useRef(new Set<string>());
 const stateRef=useRef<any>(null),pending=useRef(Promise.resolve()),saveScheduler=useRef<any>(null),hoverTimer=useRef<any>(null),busyActions=useRef(new Set<string>()),islandSig=useRef(''),focusRestored=useRef(false);
 const toastSeq=useRef(0),draftWarned=useRef(new Set<string>()),runDraftTimer=useRef<any>(null),focusFxTimer=useRef<any>(null);
 // Toast 队列：新消息不顶掉旧的，最多同屏 3 条，其余排队；类型色 + 可撤销动作。
 // toast 同时落进通知中心持久化（C 组合）：延迟一拍写入，避免与同批 update 互相覆盖；skipCenter 的内部提示不落。
 const persistNotification=(notif:any)=>{setTimeout(()=>{const cur=stateRef.current;if(!cur)return;
  commit({...cur,notifications:addNotification(cur.notifications||[],notif)},{skipAchievements:true}).catch(()=>{});},0);};
 const message=(text:string,opts:{type?:string,actionLabel?:string,onAction?:()=>void,duration?:number,category?:string,kind?:string,page?:string,itemId?:string,key?:string,skipCenter?:boolean}={})=>{
  const type=opts.type||(/失败|错误|不能为空|请先|未配置|无法|拒绝|过长|离线|连不上|超时/.test(text)?'error':/已|成功|完成|通过/.test(text)?'success':'info');
  const id=++toastSeq.current;
  setToasts(q=>pushToast(q,{id,text,type,actionLabel:opts.actionLabel,onAction:opts.onAction,duration:opts.duration||(opts.actionLabel?8000:4500)})); // 带撤销的 toast 不被挤掉
  if(!opts.skipCenter&&shouldPersistNotification({text,type,category:opts.category,kind:opts.kind,key:opts.key}))persistNotification(makeNotification({id:'n-'+Date.now()+'-'+id,text,type,category:opts.category,kind:opts.kind,page:opts.page,itemId:opts.itemId,key:opts.key}));
 };
 const dismissToast=(id:number)=>setToasts(q=>q.filter(t=>t.id!==id));
 // 重复点击守卫：同一动作进行中直接忽略（转待办/存复盘/交给 AI 等）。
 const guard=(key:string,fn:()=>any)=>{if(busyActions.current.has(key))return;busyActions.current.add(key);try{const r=fn();if(r?.finally)r.finally(()=>busyActions.current.delete(key));else setTimeout(()=>busyActions.current.delete(key),600);}catch(e){busyActions.current.delete(key);throw e;}};
  function processCharmFlight(){
  if(charmFlightRef.current||!charmFlightQueue.current.length)return;
  const item=charmFlightQueue.current.shift();
  const flight={...item,phase:'pop'};charmFlightRef.current=flight;setCharmFlight(flight);
  const celebrateKey=Date.now();setPetCelebrate(celebrateKey);
  setTimeout(()=>setPetCelebrate(v=>v===celebrateKey?0:v),1350); // 陪伴球开心跳与胶囊同步if(item.sound)playAchievementSound(); // Steam 式：右下胶囊滑入时同步小音效，排队逐个响
  setTimeout(()=>{
   const popBadge=document.querySelector('.ach-unlock-pop-badge')?.getBoundingClientRect();
   const target=charmEls.current.get(item.def.key)?.querySelector('.ach-charm-badge')?.getBoundingClientRect()
     ||document.querySelector('.ach-charms')?.getBoundingClientRect();
   if(!popBadge||!target){const exit={...flight,phase:'exit'};charmFlightRef.current=exit;setCharmFlight(exit);setTimeout(()=>{charmFlightRef.current=null;setCharmFlight(null);processCharmFlight();},360);return;} // 不在今日页：右下滑出收起
   const fly={...flight,phase:'fly',from:{x:popBadge.left+popBadge.width/2,y:popBadge.top+popBadge.height/2},
     to:{x:target.left+target.width/2,y:target.top+target.height/2}};
   charmFlightRef.current=fly;setCharmFlight(fly);
   setTimeout(()=>{
    charmFlightRef.current=null;setCharmFlight(null);
    if(item.landed){setLandedCharm(item.def.key);setTimeout(()=>setLandedCharm(''),700);}
    processCharmFlight();
   },820);
  },1250); // 右下停留约 1.2s 再飞入挂件串
 }
 function announceAchievements(fresh:AchievementDef[],sound:boolean,next?:any){
  if(!fresh.length)return;
  fresh.forEach(def=>persistNotification(makeNotification({id:'n-ach-'+def.key+'-'+Date.now(),text:'成就解锁：'+def.title,type:'success',category:'achievement',page:'achievements',key:'achievement:'+def.key})));
  if(reduceMotion){if(sound)playAchievementSound();return;} // reduced-motion：挂件直接出现，无弹出/飞行
  const afterKeys=selectCharms(next?.achievements||[],ACHIEVEMENTS,4,next?.settings?.featuredAchievements||[]).map((e:any)=>e.key);
  fresh.forEach((def,i)=>charmFlightQueue.current.push({def,sound,landed:afterKeys.includes(def.key),
   leaving:i===0?displacedCharms(prevCharmKeys.current,afterKeys,def.key):[]}));
  processCharmFlight();
 }
 useEffect(()=>{window.desktop.load().then((data:any)=>{
  const hadContent=(data.items?.length||0)+(data.runs?.length||0)>0;
  const rawOnboarded=data.settings?.onboarded;const rawLayoutVersion=data.settings?.homeLayoutVersion;
  data.settings={...createState().settings,...data.settings};
  if(hadContent&&rawOnboarded===undefined)data.settings.onboarded=true;data.settings.homeLayoutVersion=rawLayoutVersion;const layoutMigrated=migrateHomeWidgets(data.settings); // 老数据没有引导标记且已有内容，不弹首次引导
  const purged=purgeTrash(data,data.settings.retention);
  if(purged.purged>0){data=purged.state;setTimeout(()=>message('回收站已自动清理 '+purged.purged+' 条过期记录（保留 '+data.settings.retention+' 天）'),600);}
  const restoredFocus=loadFocusSession(localStorage);
  focusRestored.current=true;
  if(restoredFocus)setFocusSession(restoredFocus);if(!['universe','tree','sphere'].includes(data.settings.memory))data.settings.memory='universe';data.settings.spacePages={personal:'home',ai:'console',...data.settings.spacePages};pageMemory.current={...data.settings.spacePages};evaluateAchievements(data);const deep=parseDeepLink(location.hash),initial=resolvePageRoute(deep?deep.page:data.settings.spacePages[data.settings.activeSpace==='ai'?'ai':'personal']);if(deep?.aiTab||initial.aiTab)setAiTab((deep?.aiTab||initial.aiTab) as 'tasks'|'native');rawSetPage(initial.page);stateRef.current=data;setS(data);if(purged.purged>0||layoutMigrated)commit(data).catch(()=>{});if(data.recoveryNotice)message(data.recoveryNotice);initApiKeys().then(r=>{setKeyTick(t=>t+1);if(r.migrated)message(r.mode==='electron-encrypted'?'旧版明文 API Key 已迁移到系统加密存储':'旧版明文 API Key 已转为混淆存储（浏览器版非加密）');}).catch(()=>{});}).catch((e:any)=>setError(e.message));},[]);
 useEffect(()=>{return window.desktop.onClose(async()=>{try{await navigationPending.current;await saveScheduler.current?.flush();await pending.current;window.desktop.closeReady();}catch{setError('内容未保存成功，请先重试保存或导出备份，再关闭工作台。');}});},[]);
 // 灵动岛：主窗口状态（专注/AI/今日待办）同步给岛窗口；岛的快速记录回传到这里落盘。
 useEffect(()=>{if(!s||!window.desktop.island)return;
  const focusTitle=(s.items||[]).find((i:Row)=>i.id===focusSession?.taskId)?.title||'';
  const summary=islandSummary(s,{timer:Math.ceil(remainingMs(focusSession)/1000)||25*60,running:!!focusSession?.running,paused:!!focusSession&&!focusSession.running,focusTitle,executing:executing.length,focusTotal:focusSession?.durationSec||25*60,focusEndsAt:focusSession?.running?focusSession.endsAt:0});
  const sig=JSON.stringify({...summary,focus:{...summary.focus,seconds:0,label:''}});
  if(sig===islandSig.current)return; // 仅变化时 publish，不每秒刷 IPC
  islandSig.current=sig;
  window.desktop.island.publish(summary).catch(()=>{});
 },[s,focusSession,executing]);
 useEffect(()=>{if(!window.desktop.island?.onTheme)return;return window.desktop.island.onTheme((theme:string)=>{if(stateRef.current)update(n=>{n.settings.islandTheme=theme;}).catch(()=>{});});},[]);
 // 23b 灵动岛磁贴深链：落到对应页，条目开详情，专注/待审核滚到对应卡片。
 useEffect(()=>{if(!window.desktop.island?.onOpenTarget)return;return window.desktop.island.onOpenTarget((target:Row)=>{
  if(!target?.page)return;
  if(target.page==='console')setAiTab('tasks');
  setPage(target.page);
  const item=target.itemId?stateRef.current?.items.find((i:Row)=>i.id===target.itemId&&!i.deleted):null;
  if(item)setTimeout(()=>setDetail(item),380);
  else if(target.anchor)setTimeout(()=>{document.querySelector(target.anchor==='focus'?'.focus-a-card':'.board-review,.run-group.st-review')?.scrollIntoView({behavior:reduceMotionRef.current?'auto':'smooth',block:'center'});},450);
 });},[]);
 useEffect(()=>{if(!window.desktop.island?.onCapture)return;return window.desktop.island.onCapture(({kind,title}:Row)=>{if(!stateRef.current||!title)return;const now=new Date().toISOString();update(n=>{n.items.push({id:uid(),kind:kind==='todo'?'todo':'idea',title,body:'',projectId:'',tags:'灵动岛',date:kind==='todo'?today():'',priority:'普通',subtasks:'',repeat:'无',memory:false,created:now,updated:now});}).then(()=>message(kind==='todo'?'灵动岛已存为今日待办：'+title:'灵动岛已存为想法：'+title)).catch(()=>{});});},[]);
 // 专注：目标时间戳驱动。App 只在开始/暂停/切换/结束时变状态，每秒重渲染下沉到 FocusTimer 子组件。
 useEffect(()=>{if(focusRestored.current)saveFocusSession(localStorage,focusSession);},[focusSession]); // 恢复完成前不写，避免挂载时 null 删掉已保存会话
 useEffect(()=>{
  if(!focusSession?.running)return;
  const check=()=>{if(remainingMs(focusSession)<=0){message('本轮专注完成');const n=stateRef.current?.settings?.notify;if(n?.enabled!==false&&n?.focus!==false)window.desktop.notify({title:'专注完成',body:'本轮专注完成，休息一下吧。',page:'home'});finishFocus(focusSession);}};
  const id=setTimeout(check,Math.min(remainingMs(focusSession)+50,2147483647));
  const onVisible=()=>{if(!document.hidden)check();};
  document.addEventListener('visibilitychange',onVisible);window.addEventListener('focus',onVisible);
  return ()=>{clearTimeout(id);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('focus',onVisible);};
 },[focusSession]);
 // 午夜刷新：跨天后今日/逾期/往年今日口径自动更新（selectedDate 若停在昨天则跟随）。
 useEffect(()=>{
  let id:any;
  const schedule=()=>{id=setTimeout(()=>{const prev=todayStr,next=today();setTodayStr(next);
    setSelectedDate((d:string)=>d===prev?next:d);setMonth((m:string)=>m===prev.slice(0,7)?next.slice(0,7):m);schedule();},msUntilMidnight());};
  schedule();
  const onVisible=()=>{if(!document.hidden&&today()!==todayStr){setTodayStr(today());}};
  document.addEventListener('visibilitychange',onVisible);
  return ()=>{clearTimeout(id);document.removeEventListener('visibilitychange',onVisible);};
 },[todayStr]);
 useEffect(()=>{
  const on=()=>{setOnline(true);message('网络已恢复');};
  const off=()=>{setOnline(false);message('已离线：本地记录不受影响，AI 执行需联网',{type:'error'});};
  window.addEventListener('online',on);window.addEventListener('offline',off);
  return ()=>{window.removeEventListener('online',on);window.removeEventListener('offline',off);};
 },[]);

 // 提醒：每分钟检查到期/逾期待办与 AI 待审核；勿扰时段跳过（结束后补发），去重键落盘防重复。
 useEffect(()=>{
  if(!s)return;
  const check=()=>{
   const st=stateRef.current;if(!st)return;
   const cfg=st.settings.notify||{};
   if(cfg.enabled===false)return;
   if(inQuietHours(new Date(),{start:cfg.quietStart,end:cfg.quietEnd}))return;
   const fresh=filterNewReminders(dueReminders(st,new Date(),{notifyTodos:cfg.todos,notifyReview:cfg.review}),st.settings.notifiedKeys||[]);
   if(!fresh.length)return;
   const sent=fresh.slice(0,3); // 只标记真正发出的，其余下轮补发，不被吞
   sent.forEach(notifyReminder);
   update(n=>{n.settings.notifiedKeys=pruneNotifiedKeys([...(n.settings.notifiedKeys||[]),...sent.map((r:Row)=>r.key)],200);}).catch(()=>{});
  };
  const first=setTimeout(check,4000);
  const id=setInterval(check,60000);
  return ()=>{clearTimeout(first);clearInterval(id);};
 },[!!s]);
 // 自动同步：按设置间隔触发；冲突/下载只提示确认，绝不静默覆盖。
 useEffect(()=>{
  if(!s?.settings?.sync?.auto||!window.desktop.sync)return;
  const minutes=Math.max(5,Number(s.settings.sync.intervalMin)||30);
  const id=setInterval(()=>{doSyncNow(true).catch(()=>{});},minutes*60000);
  return ()=>clearInterval(id);
 },[s?.settings?.sync?.auto,s?.settings?.sync?.intervalMin]);
 // 全局速记回传（桌面小窗）与通知点击定位。
 useEffect(()=>{
  if(!window.desktop.onQuickCapture)return;
  return window.desktop.onQuickCapture(({kind,title}:Row)=>{
   if(!stateRef.current||!title)return;
   const now=new Date().toISOString();
   update(n=>{n.items.push({id:uid(),kind:kind==='todo'?'todo':'idea',title,body:'',projectId:'',tags:'速记',
     date:kind==='todo'?today():'',priority:'普通',subtasks:'',repeat:'无',memory:false,created:now,updated:now});})
    .then(()=>message(kind==='todo'?'速记已存为今日待办：'+title:'速记已存为想法：'+title)).catch(()=>{});
  });
 },[]);
 useEffect(()=>{
  if(!window.desktop.onNotifyOpen)return;
  return window.desktop.onNotifyOpen(({page:target,itemId}:Row)=>{
   if(target)setPage(target);
   const item=stateRef.current?.items.find((i:Row)=>i.id===itemId&&!i.deleted);
   if(item)setTimeout(()=>setDetail(item),350);
  });
 },[]);
 // 浏览器降级速记：页面内 Ctrl+Shift+Space（桌面版由全局热键处理，避免双触发）。
 useEffect(()=>{
  if(window.desktop.sync)return;
  const fn=(e:KeyboardEvent)=>{
   if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.code==='Space'){e.preventDefault();setQuickOpen(v=>!v);}
  };
  window.addEventListener('keydown',fn);return ()=>window.removeEventListener('keydown',fn);
 },[]);
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!paletteOpen)update(n=>{n.settings.paletteOpens=(n.settings.paletteOpens||0)+1;}).catch(()=>{});setPaletteOpen(v=>!v);setPaletteQuery('');setPaletteIndex(0);setPaletteStack([]);setAsk(null);return;}if(e.key==='Escape'){if(confirmDelete){setConfirmDelete(null);return;}if(s?.settings?.onboarded!==true&&!onboardPaused&&!modal&&!paletteOpen&&!detail&&!quickOpen){setOnboardPaused(true);return;}if(petOpen){setPetOpen(false);setPetFocusOpen(false);return;}if(notifView){setNotifView('');return;}if(todoSelect){setTodoSelect(false);setSelectedTodos([]);setBatchPanel('');return;}if(paletteOpen){if(paletteKeyAction({key:'Escape',depth:paletteStack.length,mode:ask?'ask':paletteStack.length?'submenu':'search'})==='pop')popPalette();else closePalette();return;}if(editLayout&&!modal&&!detail){setEditLayout(false);return;}closeModal();setDetail(null);setDispatchId('');setDrag('');setTargets([]);}};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);},[paletteOpen,paletteStack,ask,modal,runDraftState,editLayout,detail,notifView,todoSelect,petOpen,confirmDelete,onboardPaused,quickOpen,s?.settings?.onboarded]);
 // 深链兼容：#workspace 等旧链接落到 AI 团队对应页签。
 useEffect(()=>{const fn=()=>{const deep=parseDeepLink(location.hash);if(deep)setPage(deep.legacy?'workspace':deep.aiTab?('console/'+deep.aiTab):deep.page);};window.addEventListener('hashchange',fn);return()=>window.removeEventListener('hashchange',fn);},[page,space]);
 // 审计第三批：落盘合并防抖。连续更新只保留最新状态，150ms 窗口合并为一次全量序列化落盘；
 // 关键操作（保存条目/删除/恢复等）传 immediate 立即刷盘；切后台/关窗 flush，崩溃最多丢 150ms 内未落盘的合并窗口。
 if(!saveScheduler.current)saveScheduler.current=createSaveScheduler((state:any)=>window.desktop.save(state),{delayMs:150});
 useEffect(()=>{
  const flush=()=>{saveScheduler.current?.flush().catch(()=>{});};
  const onVis=()=>{if(document.visibilityState==='hidden')flush();};
  document.addEventListener('visibilitychange',onVis);window.addEventListener('pagehide',flush);window.addEventListener('beforeunload',flush);
  return ()=>{document.removeEventListener('visibilitychange',onVis);window.removeEventListener('pagehide',flush);window.removeEventListener('beforeunload',flush);};
 },[]);
 function commit(next:any,opts:{immediate?:boolean,skipAchievements?:boolean}={}){
  if(!opts.skipAchievements)announceAchievements(evaluateAchievements(next),next.settings?.achievementSound!==false,next);
  const pruned=pruneEvents(next.events);
  if(pruned.pruned>0){next={...next,events:pruned.events,settings:{...next.settings,eventsArchive:{pruned:(next.settings.eventsArchive?.pruned||0)+pruned.pruned,at:new Date().toISOString()}}};
   message('活动记录已达上限，归档剪裁了 '+pruned.pruned+' 条最旧的日常记录（成就/记忆/项目等里程碑永久保留，内容本身不受影响）',{skipCenter:true});}
  const ticket=++saveTicket.current;stateRef.current=next;setS(next);setSaving(true);
  const p=saveScheduler.current.schedule(next,{immediate:!!opts.immediate})
   .then((v:any)=>{if(ticket===saveTicket.current){setSaving(false);setError('');}return v;})
   .catch((e:any)=>{setSaving(false);setError('保存失败，内容仍在当前窗口。请重试或导出备份：'+e.message);throw e;});
  p.catch(()=>{});pending.current=p;return p;
 }
 function update(fn:(n:any)=>void,opts?:{immediate?:boolean}){const n=structuredClone(stateRef.current);fn(n);return commit(n,opts);}
 // 设置类高频小更新（滑杆/开关）走浅拷贝，不全量克隆整个状态；成就指标不读这些设置，跳过评估。
 const setting=(key:string,value:any)=>{const cur=stateRef.current;return commit({...cur,settings:{...cur.settings,[key]:value}},{skipAchievements:true});};
 // #28 切页交叉淡化：立即切换（面包屑/侧栏选中与内容同步），旧页快照幽灵层淡出、
 // 新页淡入上移，两者同为 DUR.base 重叠进行，不再 340+340 顺序播放留中途空白。
 function navigateWithMotion(apply:()=>void){
  navigationVersion.current++;
  if(reduceMotion){apply();navigationPending.current=Promise.resolve();return;}
  const surface=contentSurface.current,main=surface?.closest('main');
  let ghost:HTMLElement|null=null;
  if(surface&&main){ghost=surface.cloneNode(true) as HTMLElement;ghost.removeAttribute('id');
   ghost.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
   ghost.className='page-ghost';ghost.setAttribute('aria-hidden','true');(ghost as any).inert=true;
   ghost.style.top=surface.offsetTop+'px';main.appendChild(ghost);}
  apply();
  requestAnimationFrame(()=>{const el=contentSurface.current;if(el){el.classList.remove('page-enter');void el.offsetWidth;el.classList.add('page-enter');}});
  navigationPending.current=new Promise<void>(resolve=>setTimeout(()=>{ghost?.remove();contentSurface.current?.classList.remove('page-enter');resolve();},mt.dur.base*1000));
 }
 function cancelPendingNavigation(){setNavigationIntent(null);navigationVersion.current++;navigationPending.current=Promise.resolve();}
 // 真人走查：切页（深链/后退/侧栏）时关掉所有浮层，不让弹窗盖在新页面上挡操作。
 function closeOverlaysForNavigation(){
  setModal(null);setDetail(null);setPaletteOpen(false);setAsk(null);setQuickOpen(false);
  setConfirmDelete(null);setPetOpen(false);setPetFocusOpen(false);setNotifView('');
  setDispatchId('');setDrag('');setTargets([]);setHover('');setMemorySuggest(null);
  setCelebrate(null);setSyncReview(null);setToolConfirm(null);setFocusPrompt(null);
 }
 function setPage(rawNext:string){
  // 阶段3合并：旧 'workspace' 与 'console/native|tasks' 统一落到 AI 团队对应页签（收藏/Ctrl+K/快捷键/深链兼容）。
  const deep=rawNext.includes('/')?parseDeepLink(rawNext):null;
  const route=deep||resolvePageRoute(rawNext),next=route.page;
  if(route.aiTab)setAiTab(route.aiTab as 'tasks'|'native');
  const target:Space=next==='console'?'ai':['home','tasks','ideas','calendar','memory','achievements'].includes(next)?'personal':space;
  if(next===page&&target===space){pageMemory.current[target]=page;cancelPendingNavigation();return;}
  if(next!=='memory'){setMemoryFocus(null);setMemoryReturn(false);} // 单日回顾只作用于本次进入，再进记忆空间不残留筛选
  closeOverlaysForNavigation();
  pageMemory.current[target]=next;setNavigationIntent({space:target,page:next});
  navigateWithMotion(()=>{if(target!==space){queries.current[space]=query;setQuery(queries.current[target]||'');}
   rawSetPage(next);setNavigationIntent(null);setHover('');setEditLayout(false);
   update(n=>{n.settings.activeSpace=target;n.settings.spacePages={personal:'home',ai:'console',...n.settings.spacePages,...pageMemory.current};});
  });
 }
 function switchSpace(next:Space){
  if(next===space){pageMemory.current[space]=page;cancelPendingNavigation();return;}
  closeOverlaysForNavigation();
  setNavigationIntent({space:next,page:pageMemory.current[next]||(next==='ai'?'console':'home')});
  navigateWithMotion(()=>{setNavigationIntent(null);queries.current[space]=query;setQuery(queries.current[next]||'');setHover('');setEditLayout(false);
   const saved={...stateRef.current.settings.spacePages,...pageMemory.current};const restored=resolvePageRoute(saved[next]||(next==='ai'?'console':'home'));if(restored.aiTab)setAiTab(restored.aiTab as 'tasks'|'native');rawSetPage(restored.page);pageMemory.current[next]=restored.page;
   update(n=>{n.settings.activeSpace=next;n.settings.spacePages={personal:'home',ai:'console',...n.settings.spacePages,...pageMemory.current};});
  });
 }
 const items:Row[]=useMemo(()=>s?.items.filter((i:Row)=>!i.deleted)||[],[s?.items]);
 const filtered=useMemo(()=>{
  if(!query.trim())return items;
  return items.map(i=>({i,score:matchScore(query,[{text:i.title,weight:3},{text:i.tags||'',weight:2},{text:(s?.projects||[]).filter((p:Row)=>itemInProject(i,p.id)).map((p:Row)=>p.title).join(' '),weight:2},{text:i.body||'',weight:1}])}))
   .filter(x=>x.score>=0).sort((a,b)=>b.score-a.score).map(x=>x.i);
 },[items,query,s?.projects]);
 const memoryItems=useMemo(()=>items.filter(i=>i.memory),[items]);
 const filteredIds=useMemo(()=>new Set(filtered.map(i=>i.id)),[filtered]);
 // 审计第三批：一次遍历建索引，卡片/项目卡不再逐个全量 filter（3000 条时旧实现每卡 O(N)）。
 const convertedBySource=useMemo(()=>{const m=new Map<string,Row>();for(const i of items)if(i.kind==='todo'&&i.sourceIdeaId)m.set(i.sourceIdeaId,i);return m;},[items]);
 const itemsByProject=useMemo(()=>{const m=new Map<string,Row[]>();for(const i of items){for(const pid of projectIdsOf(i)){if(!m.has(pid))m.set(pid,[]);m.get(pid)!.push(i);}}return m;},[items]);
 const projectAgg=useMemo(()=>{
  const itemById=new Map(items.map(i=>[i.id,i])),agg=new Map<string,Row>();
  const of=(pid:string):Row=>{if(!agg.has(pid))agg.set(pid,{content:0,todos:0,done:0,focusSec:0,runs:0});return agg.get(pid)!;};
  for(const [pid,list] of itemsByProject){const a=of(pid);a.content=list.length;for(const i of list)if(i.kind==='todo'){a.todos++;if(i.done)a.done++;}}
  for(const f of (s?.focus||[])){const it=itemById.get(f.taskId);if(!it)continue;for(const pid of projectIdsOf(it))of(pid).focusSec+=f.seconds||0;}
  for(const r of (s?.runs||[])){const it=itemById.get(r.sourceId);if(!it)continue;for(const pid of projectIdsOf(it))of(pid).runs++;}
  return agg;
 },[items,itemsByProject,s?.focus,s?.runs]); // 记忆空间有自己的搜索，不受顶部全局搜索偷偷过滤
 const projectName=(id:string)=>s?.projects.find((p:Row)=>p.id===id)?.title||'未归项目';
 const memberName=(id:string,fallback?:string)=>s?.members.find((m:Row)=>m.id===id)?.name||fallback||'已删除成员';
 function captureCreation(event:React.MouseEvent){if(modal||detail||!(event.target instanceof Element))return;const button=event.target.closest<HTMLButtonElement>('button');if(!button)return;const label=(button.textContent||button.getAttribute('aria-label')||'').trim();setCreationOrigin(button.hasAttribute('data-create')||/^(添加|新建|创建|记录|随手记|写下|记下|固定)/.test(label)?captureMorphOrigin(button):null);}
 const openNew=(kind:string)=>{if(kind==='file'){void importFiles();return;}let restored=null;try{restored=JSON.parse(localStorage.getItem('ideadrop-draft-'+kind)||'null');}catch{}const value=(restored&&restored.kind===kind?restored:null)||{kind,title:'',body:'',projectId:'',tags:'',date:kind==='todo'?today():'',priority:'普通',subtasks:'',repeat:'无',memory:false};setDraft(value);setShowAdvanced(!!(value.subtasks||value.tags||value.memoryDate||value.projectId||value.memory||(value.repeat&&value.repeat!=='无')));setModal('item');};
 useEffect(()=>{if(modal!=='item'||draft.id||!draft.kind)return;try{localStorage.setItem('ideadrop-draft-'+draft.kind,JSON.stringify(draft));draftWarned.current.delete(draft.kind);}catch{/* 超配额降级：内容留在弹窗里，不白屏、不丢正在写的内容 */
  if(!draftWarned.current.has(draft.kind)){draftWarned.current.add(draft.kind);message('草稿过大，未能自动保存到本机；内容仍在弹窗里，请尽快保存或精简正文',{type:'error'});}}},[draft,modal]);
 function openEdit(item:Row,opts:any=null){setDraft({...item,...(opts?.calendar?{calendarEvent:true,eventType:eventTypeOf(item)}:{})});setShowAdvanced(!!(item.subtasks||item.tags||item.memoryDate||item.projectId||item.memory||(item.repeat&&item.repeat!=='无')));setDetail(null);setModal('item');}
 async function saveItem(e:React.FormEvent){
  e.preventDefault();if(saveFeedback==='saving'||saveFeedback==='success')return;if(draft.kind==='file'&&!draft.path){setFormError('素材需要先选择本机文件才能保存，请点下方「选择文件」导入。');return;}if(!requireField(draft.title,'标题'))return;
  setSaveFeedback('saving');
  const {calendarEvent:_cal,...restDraft}=draft;const value:Row={...restDraft,title:draft.title.trim(),id:draft.id||uid(),created:draft.created||new Date().toISOString(),updated:new Date().toISOString()};if(_cal){value.eventType=value.eventType||'todo';value.kind=value.eventType==='todo'?'todo':'note';if(value.eventType!=='todo'){delete value.done;delete value.completedAt;}}
  try{await update(n=>{const index=n.items.findIndex((i:Row)=>i.id===value.id);if(index>=0)n.items[index]=value;else n.items.push(value);},{immediate:true});
    try{localStorage.removeItem('ideadrop-draft-'+draft.kind);}catch{}setSaveFeedback('success');message('已保存');
    saveTimer.current=setTimeout(()=>setModal(null),550);
  }catch{setSaveFeedback('failed');setDraft({...draft,id:value.id});}
 }
 async function saveDraftRecord(collection:'projects'|'members'|'favorites',value:Row){const id=draft.id||uid();setDraft(v=>({...v,id}));try{await update(n=>{const record={...value,id},index=n[collection].findIndex((row:Row)=>row.id===id);if(index>=0)n[collection][index]=record;else n[collection].push(record);});setModal(null);}catch{}}
 function complete(item:Row){const wasDone=!!item.done;commit(toggleTodo(stateRef.current,item.id));if(!wasDone&&!item.memory)setMemorySuggest({...item,done:true});}
 function ideaToTodo(item:Row){guard('idea-to-todo:'+item.id,()=>{try{const r=convertIdeaToTodo(stateRef.current,item.id,{date:today()});commit(r.state);
  if(r.created){message('已转成待办，关联保留');setPage('tasks');}
  else{const todo=stateRef.current.items.find((i:Row)=>i.id===r.todoId);message('这条已经转过待办了');if(todo)setDetail(todo);}}catch(e:any){message(e.message,{type:'error'});}});}
 function startFocusFor(item:Row){
  if(focusSession?.taskId===item.id){setPage('home');message('已在专注：'+item.title);return;}
  if(focusSession)settleAndRecord(focusSession); // 切换任务先结算上一段，不串账
  setFocusSession(createFocusSession(item.id,focusDurationSec(stateRef.current?.settings?.focusMinutes)));
  setPage('home');message('开始专注：'+item.title);
 }
 function settleAndRecord(session:any){
  const settled=settleFocus(session);
  if(!settled||settled.seconds<1)return 0;
  const taskId=settled.taskId,seconds=settled.seconds,now=new Date().toISOString();
  // #14 统一口径：事件标题与复盘/任务卡同为 focusMinutesLabel（不足 1 分钟不虚报 1 分钟）。
  update(n=>{n.focus.push({id:uid(),taskId,seconds,date:now});n.events.push({id:uid(),title:'完成'+focusMinutesLabel(seconds),type:'focus',date:now,sourceId:taskId||undefined});});
  return seconds;
 }
 function addToMemory(id:string){update(n=>{const i=n.items.find((x:Row)=>x.id===id);if(i)i.memory=true;});message('已加入记忆空间，星点点亮');}
 async function importFiles(files?:FileList){try{const records=files?await window.desktop.dropFiles(files):await window.desktop.files();if(!records.length)return;setDraft({records,projectId:'',tags:'',memory:false});setModal('import');}catch(e:any){message(e.message);}}
 // 设置直达：跳设置页并定位子区（如 AI 团队页一键到「AI 成员与接入」）。
 function goSettings(section:string){settingsLock.current=Date.now()+1600;setSettingsTarget(section);setSettingsSection(section);setPage('settings');}
 function scrollSettings(section:string){settingsLock.current=Date.now()+1200;setSettingsSection(section);document.getElementById('settings-'+section)?.scrollIntoView({behavior:reduceMotion?'auto':'smooth',block:'start'});}
 // 素材卡片上直接重新关联（断链不用进详情）；同时刷新大小/修改时间。
 async function relinkFile(item:Row){
  try{
   const picked=await window.desktop.files();
   if(!picked?.length)return;
   const f=picked[0];
   await update(n=>{const it=n.items.find((x:Row)=>x.id===item.id);if(it){it.path=f.path;it.size=f.size;it.mtime=f.mtime;it.updated=new Date().toISOString();}});
   setFileStatus(prev=>({...prev,[f.path]:{path:f.path,exists:true,size:f.size,mtime:f.mtime}}));
   message('已重新关联：'+item.title);
  }catch(e:any){message(e.message||'重新关联失败');}
 }
 // 批量归类：多选素材一次归入项目（或移回待整理）。
 async function bulkAssignFiles(){
  const alive=pruneSelectedFiles(selectedFiles,stateRef.current?.items||[]);
  if(!alive.length){setSelectedFiles([]);return;}
  const count=alive.length;
  await update(n=>{for(const it of n.items)if(alive.includes(it.id)&&it.kind==='file'){it.projectId=bulkProject;it.projectIds=bulkProject?[bulkProject]:[];}});
  setSelectedFiles([]);
  message(bulkProject?'已把 '+count+' 个素材归入项目':'已把 '+count+' 个素材移回待整理');
 }
 async function exportBackup(){
  try{
   await saveScheduler.current?.flush().catch(()=>{});
   const warnings=backupWarnings(stateRef.current);
   if(warnings.length&&!window.confirm('导出预检提醒：\n'+warnings.join('\n')+'\n\n仍要导出吗？'))return;
   const ok=await window.desktop.backup(stateRef.current);
   if(ok){await update(n=>{n.settings.lastBackupAt=new Date().toISOString();n.settings.backupSnoozeUntil='';});message('备份已导出');}
  }catch(e:any){message(e.message,{type:'error'});}
 }
 async function doRestore(){
  try{
   const review=window.desktop.secrets?undefined:(risks:any[])=>new Promise<Set<string>|null>(resolve=>{restoreResolve.current=resolve;setRestoreReview({risks,approved:[]});});
   const n=await window.desktop.restore(review);
   if(n){const {restoreSummary,...state}=n;stateRef.current=state;setS(state);setError('');
    const removed=restoreSummary?Object.values(restoreSummary.removed||{}).reduce((a:number,b:any)=>a+Number(b||0),0):0;
    message('备份已恢复'+(restoreSummary?`（授权 ${restoreSummary.approved} 项，未授权移除 ${removed} 项路径/域名/本机配置${restoreSummary.snapshot?'；恢复前已自动留当前快照':''}）`:''));}
  }catch(e:any){message(e.message);}
 }
 async function launch(id:string){try{await pending.current;const r=await window.desktop.launch(id);message(r.message);}catch(e:any){message(e.message);}}
 // 动效台入口：桌面走主进程新窗口（开发服务），浏览器新标签；不可用时明确提示，不打开不存在的页面。
 async function openMotionLab(){
  try{
   if(window.desktop.openMotionLab){const r=await window.desktop.openMotionLab();message(r?.message||'已打开动效台');return;}
   const target=motionLabTarget(location.href);
   if(!target.ok){message(target.message);return;}
   const win=window.open('about:blank','_blank');
   if(!win){message('浏览器拦截了新标签，请允许弹窗后重试');return;}
   try{const res=await fetch(target.url,{method:'HEAD'});if(!res.ok)throw new Error('HTTP '+res.status);}
   catch{win.close();message('当前服务下没有动效台页面（motion-lab.html）。请在源码目录运行 npm run motion-lab 后再打开。');return;}
   win.location.href=target.url;message('已在新标签打开动效台');
  }catch(e:any){message(String(e?.message||'动效台打开失败').replace(/^Error invoking remote method '[^']+': (Error: )?/,''));}
 }
 // AI 回传（#3）：打开时回显草稿/审核意见；输入防抖落盘；未落盘就关闭先确认。
 function openRun(r:Row){const latest=(s?.reviews||[]).filter((rv:Row)=>rv.runId===r.id).at(-1);
  setDraft({...r,result:r.resultDraft??r.result??'',comment:r.reviewComment??latest?.comment??''});
  setRunDraftState(r.resultDraft!==undefined&&r.resultDraft!==r.result?'saved':'idle');setDiffMode('');setModal('run');}
 const runDirty=modal==='run'&&runDraftState==='dirty';
 function closeModal(){if(runDirty&&!window.confirm('回传结果 / 审核意见还有未保存的修改，确定关闭吗？已自动保存的草稿下次打开可继续。'))return;setModal(null);}
 useEffect(()=>{if(modal!=='run'||!draft.id||['accepted','rework'].includes(draft.status))return;
  const saved=stateRef.current?.runs.find((r:Row)=>r.id===draft.id);
  if(saved&&(saved.resultDraft??saved.result??'')===(draft.result||'')&&(saved.reviewComment??'')===(draft.comment||''))return;
  setRunDraftState('dirty');clearTimeout(runDraftTimer.current);
  runDraftTimer.current=setTimeout(()=>{commit(applyRunDraft(stateRef.current,draft.id,draft.result||'',draft.comment||''));setRunDraftState('saved');},600);
  return ()=>clearTimeout(runDraftTimer.current);},[modal,draft.id,draft.result,draft.comment,draft.status]);
 function prepare(id:string,initial:string[]=[]){setDispatchId(id);setTargets(initial);setInstruction('请帮助我分析并处理这份内容。');setDrag('');
  const st=aiStatusOfItem(stateRef.current,id);
  if(st?.active)message('提醒：这条内容'+st.label+'（进行中 '+st.active+' 个），重复派活前请确认');}
 async function dispatchAndRun(sourceId:string,memberIds:string[],instr:string,base?:any){
  const before=new Set((base||stateRef.current).runs.map((r:Row)=>r.id));
  await commit(dispatchTask(base||stateRef.current,sourceId,memberIds,instr));
  const fresh=stateRef.current.runs.filter((r:Row)=>!before.has(r.id));
  setPage('console');
  const ready=fresh.filter((r:Row)=>isApiReady(stateRef.current.members.find((m:Row)=>m.id===r.memberId)));
  const source=stateRef.current.items.find((i:Row)=>i.id===sourceId);
  const back=source?{actionLabel:'返回原内容',onAction:()=>setDetail(source)}:{};
  if(ready.length){message('已交给 AI，正在通过 API 自动执行…',back);for(const r of ready)void executeRun(r);}
  else message('已准备任务：未配置 API，请复制说明在 AI 原窗口发送（设置里可接通自动执行）',back);
  return fresh;
 }
 async function doDispatch(){
  guard('dispatch:'+dispatchId,async()=>{
   try{
    const source=items.find(i=>i.id===dispatchId);
    const est=estimateTokens(instruction+(source?.body||''));
    const dup=duplicateDispatches(stateRef.current,dispatchId,targets);
    if(dup.length&&!window.confirm('重复派活提醒：'+dup.map((r:Row)=>memberName(r.memberId,r.memberName)+'（'+statusNames[r.status]+'）').join('、')+' 已有进行中任务。仍要再派一次吗？'))return;
    if(est>AI_LIMITS.estimateWarn&&!window.confirm('这次内容粗估约 '+formatTokens(est)+' token，可能费用较高。仍要交给 AI 吗？'))return;
    await dispatchAndRun(dispatchId,targets,instruction);setDispatchId('');setTargets([]);
   }catch(e:any){message(e.message,{type:'error'});}
  });
 }
 async function executeRun(run:Row){
  const current=stateRef.current.runs.find((r:Row)=>r.id===run.id);
  if(current&&!runActionGate(current.status).canExecute){message(runActionGate(current.status).executeReason||'这条已审核结束，不能再执行');return null;}
  const member=stateRef.current.members.find((m:Row)=>m.id===run.memberId);
  if(!member||!isApiReady(member)){message('该 AI 尚未配置 API：请在设置「AI 成员与接入」填写接口，或复制任务手动发送');return null;}
  if(executingRef.current.has(run.id))return null; // ref 守卫：同 tick 连点也不会双发 API/工具调用
  executingRef.current.add(run.id);
  setExecuting(v=>[...v,run.id]);
  try{await update(n=>{const r=n.runs.find((r:Row)=>r.id===run.id);if(r){r.status='sent';r.error='';}});
   await pending.current.catch(()=>{});
   const boundTools=resolveBoundTools(member);
   const {text:result,usage}=boundTools.length
     ?await executeRunWithTools(member,run,boundTools)
     :await runViaApi(member,run.instruction,run.input);
   await update(n=>{const r=n.runs.find((r:Row)=>r.id===run.id);if(r){r.result=result;r.status='review';r.error='';if(usage){r.usage=usage;r.usageAt=new Date().toISOString();}}});
   setDraft((d:Row)=>d.id===run.id?{...d,result,status:'review',error:'',usage:usage||d.usage}:d);message(member.name+' 已返回结果，等待审核'+(usage?'（本次 '+formatTokens(usage.totalTokens)+' token）':''));return result;
  }catch(e:any){await commit(setRunError(stateRef.current,run.id,e.message)).catch(()=>{});
   setDraft((d:Row)=>d.id===run.id?{...d,status:'blocked',error:e.message}:d);message('API 执行失败：'+e.message,{type:'error'});return null;}
  finally{executingRef.current.delete(run.id);setExecuting(v=>v.filter(id=>id!==run.id));}
 }

 // ---------- 第二阶段：同步编排 / MCP 工具执行 / 提醒 / 速记 ----------
 function syncConfig(){
  const cfg=stateRef.current?.settings?.sync||{};
  return cfg.kind==='webdav'
    ?{kind:'webdav',url:cfg.webdavUrl||'',username:cfg.webdavUser||''}
    :{kind:'folder',dir:cfg.dir||''};
 }
 async function doSyncNow(auto=false){
  if(!window.desktop.sync)throw new Error('同步需要桌面版；浏览器版请用导出/备份搬运数据');
  await pending.current.catch(()=>{});
  const base=stateRef.current.settings.sync?.base||null;
  const result=await window.desktop.sync.now(syncConfig(),base);
  const pendingKind=syncPendingOf(result.action);
  await update(n=>{n.settings.sync={...n.settings.sync,lastAt:result.at,lastStatus:result.action,
    pending:pendingKind,
    lastMessage:result.action==='conflict'?'冲突副本：'+result.conflictCopy:'',
    ...(result.nextBase?{base:result.nextBase}:{})};});
  if(pendingKind){
    setSyncReview(result);
    // 通知+顶栏感叹号双入口（重新设计 6）：处理完 pending 清除、标记消失。
    message(result.action==='conflict'?'同步冲突待处理：本机与云端都改过，点顶栏感叹号审查':'云端有新版本待下载：点顶栏感叹号一键处理',
      {type:'error',category:'system',key:'sync-pending',actionLabel:'审查',onAction:()=>setSyncReview(result)});
  }
  if(!auto&&['up-to-date','uploaded','upload-first'].includes(result.action))
    message(result.action==='up-to-date'?'同步完成：已是最新':'同步完成：已上传（版本文件已保留）');
  return result;
 }
 async function doKeepLocal(){
  await pending.current.catch(()=>{});
  const result=await window.desktop.sync.keepLocal(syncConfig());
  await update(n=>{n.settings.sync={...n.settings.sync,base:result.nextBase,lastAt:result.at,
    lastStatus:'uploaded',pending:'',lastMessage:result.conflictCopy?'远端版已存冲突副本：'+result.conflictCopy:''};});
  message('已保留本地版并上传，远端版已存为冲突副本');
  return result;
 }
 async function applyDownload(result:any,approved:Set<string>){
  // 与恢复备份同一授权口径；本机同步/MCP/热键/通知设置保留本地，不被远端覆盖。
  const local=stateRef.current;
  const {state:downloaded,removed}=sanitizeRestoredState(result.remoteState,approved);
  const next={...downloaded,toolLog:local.toolLog||[],
    settings:{...downloaded.settings,sync:local.settings.sync,mcp:local.settings.mcp,
      quickHotkey:local.settings.quickHotkey,notify:local.settings.notify,notifiedKeys:local.settings.notifiedKeys}};
  try{await window.desktop.snapshot?.('pre-sync');}catch{}
  const localHash=await window.desktop.sync.hash(next).catch(()=>null);
  next.settings.sync={...next.settings.sync,base:{localHash,remoteHash:result.remoteHash},
    lastAt:new Date().toISOString(),lastStatus:'downloaded',pending:'',lastMessage:''};
  stateRef.current=next;await commit(next);
  const removedCount=Object.values(removed).reduce((a:number,b:any)=>a+Number(b||0),0);
  message('已应用远端数据（授权 '+approved.size+' 项，未授权移除 '+removedCount+' 项路径/域名/本机配置；应用前已留快照）');
 }
 async function applyMergedSync(result:any,approved:Set<string>){
  // 智能合并：本机与云端按 id 并集、同 id 取较新；合并结果走同一授权清洗后落盘并上传。
  const merged=mergeSyncStates(stateRef.current,result.remoteState);
  const local=stateRef.current;
  const {state:cleaned,removed}=sanitizeRestoredState(merged,approved);
  const next={...cleaned,toolLog:local.toolLog||[],
    settings:{...cleaned.settings,sync:local.settings.sync,mcp:local.settings.mcp,
      quickHotkey:local.settings.quickHotkey,notify:local.settings.notify,notifiedKeys:local.settings.notifiedKeys}};
  try{await window.desktop.snapshot?.('pre-sync-merge');}catch{}
  stateRef.current=next;await commit(next);
  const up=await window.desktop.sync.keepLocal(syncConfig());
  await update(n=>{n.settings.sync={...n.settings.sync,base:up.nextBase,lastAt:up.at,lastStatus:'uploaded',pending:'',
    lastMessage:up.conflictCopy?'合并完成，云端原版已存冲突副本：'+up.conflictCopy:'合并完成并已上传'};});
  const removedCount=Object.values(removed).reduce((a:number,b:any)=>a+Number(b||0),0);
  message('智能合并完成并已上传（未授权移除 '+removedCount+' 项路径/域名/本机配置）');
 }
 async function openSyncReview(){
  if(syncReview)return;
  try{const r=await doSyncNow(false);if(!syncPendingOf(r?.action))message('同步已是最新，无待处理冲突');}
  catch(e:any){message(e.message||'同步检查失败',{type:'error'});}
 }
 function resolveBoundTools(member:Row){
  const bound:string[]=member?.tools||[];
  if(!bound.length)return [];
  const discovered=stateRef.current?.settings?.mcp?.toolsCache||[];
  return [...BUILTIN_TOOLS,...discovered].filter((t:Row)=>bound.includes(t.id));
 }
 async function callBoundTool(member:Row,tool:Row,args:Row){
  if(tool.source==='builtin')return executeBuiltinTool(tool,args,{getState:()=>stateRef.current,update,today,uid,kindNames});
  if(!window.desktop.mcp)throw new Error('外部 MCP 工具需要桌面版');
  const server=(stateRef.current.settings.mcp?.servers||[]).find((x:Row)=>x.id===tool.serverId);
  if(!server)throw new Error('MCP server 配置不存在：'+tool.serverId);
  return window.desktop.mcp.callTool(server,tool.name,args);
 }
 async function executeRunWithTools(member:Row,run:Row,tools:Row[]){
  const policy=stateRef.current.settings.mcp?.confirmPolicy||'write';
  const messages=[
    ...(member.api?.systemPrompt?.trim()?[{role:'system',content:member.api.systemPrompt.trim()}]:[]),
    {role:'user',content:run.instruction+'\n\n'+run.input}];
  return runToolLoop({
    tools,messages,policy,
    chat:async(msgs:any[],openAiTools:any[])=>{
      const r=await runChat(member,msgs,openAiTools);
      return {content:r.content,toolCalls:r.toolCalls,usage:r.usage};
    },
    confirm:(tool:Row,args:Row)=>new Promise<boolean>(resolve=>setToolConfirm({tool,args,memberName:member.name,resolve})),
    callTool:(tool:Row,args:Row)=>callBoundTool(member,tool,args),
    onLog:(entry:Row)=>{
      update(n=>{
        n.toolLog=pruneNotifiedKeys([...(n.toolLog||[]),{...entry,memberId:member.id,memberName:member.name,runId:run.id}],200);
        const r=n.runs.find((x:Row)=>x.id===run.id);
        if(r)r.toolCalls=[...(r.toolCalls||[]),entry];
      }).catch(()=>{});
    },
  });
 }
 function notifyReminder(r:Row){
  message(r.title+'：'+r.body,{kind:r.kind,page:r.page,itemId:r.itemId,key:r.key});
  if(window.desktop.sync){window.desktop.notify({title:r.title,body:r.body,page:r.page,itemId:r.itemId}).catch(()=>{});return;}
  if('Notification' in window&&Notification.permission==='granted'){
    const note=new Notification(r.title,{body:r.body});
    note.onclick=()=>{window.focus();setPage(r.page);const item=stateRef.current?.items.find((i:Row)=>i.id===r.itemId);if(item)setDetail(item);};
  }
 }
 function requireField(value:any,label:string){if(value?.toString().trim()){setFormError('');return true;}setFormError(label+'不能为空，请填写后再保存。');return false;}
 function cardDrag(e:React.DragEvent,id:string){e.dataTransfer.setData('text/ideadrop',id);e.dataTransfer.effectAllowed='copy';
  // #35 拖影：克隆卡片作自定义 drag image（微旋+投影），reduced 时用系统默认拖影
  const card=(e.currentTarget as HTMLElement).closest('.item-card') as HTMLElement|null;
  if(card&&!reduceMotion&&e.dataTransfer.setDragImage){const ghost=card.cloneNode(true) as HTMLElement;ghost.className+=' drag-ghost';ghost.style.width=card.offsetWidth+'px';document.body.appendChild(ghost);e.dataTransfer.setDragImage(ghost,24,24);setTimeout(()=>ghost.remove(),0);}
  setDrag(id);setTargets([]);setHover('');}
 function drop(e:React.DragEvent,fn:(id:string)=>void){e.preventDefault();const id=e.dataTransfer.getData('text/ideadrop');if(id)fn(id);setDrag('');setTargets([]);}
 async function copy(text:string){try{await navigator.clipboard.writeText(text);message('已复制');}catch{message('复制失败，请手动选择文本复制');}}
 function abandonFocus(){
  if(!focusSession)return;const prev=focusSession;
  setFocusSession(null);setFocusChoice('');
  message('已放弃本轮专注，未记录',{actionLabel:'撤销',onAction:()=>setFocusSession(prev)});
 }
 function finishFocus(session:any=focusSession){
  if(!session)return;
  const seconds=settleAndRecord(session);
  setFocusCelebrating(true);clearTimeout(focusFxTimer.current);
  focusFxTimer.current=setTimeout(()=>setFocusCelebrating(false),900);
  setFocusSession(null);setFocusChoice('');
  const task=items.find(i=>i.id===session.taskId&&i.kind==='todo'&&!i.done);
  // 自由专注结束只结算记录+庆祝动效，不再弹结算 toast（用户 2027-01-02 取消该提示）；
  // 绑任务时仍弹完成确认并带时长，自动跑满另有「本轮专注完成」提示。
  if(task)setFocusPrompt({...task,focusSeconds:seconds});
 }
 function preview(i:Row){clearTimeout(hoverTimer.current);if(!drag&&!editLayout)hoverTimer.current=setTimeout(()=>setHover(i.id),mt.timing.tooltipDelay);}
 const empty=(text:string,action?:()=>void,label='添加一条')=><div className="empty">{action?<button type="button" className="empty-mark" onClick={action} aria-label={label} title={label}>＋</button>:null}<p>{text}</p>{action&&<button className="subtle" onClick={action}>{label}<ArrowUpRight size={14}/></button>}</div>;
 function highlightText(text:string,q:string){
  const ranges=highlightRanges(text,q);
  if(!ranges.length)return text;
  const parts:React.ReactNode[]=[];let pos=0;
  ranges.forEach(([a,b],idx)=>{if(a>pos)parts.push(text.slice(pos,a));parts.push(<mark key={idx}>{text.slice(a,b)}</mark>);pos=b;});
  if(pos<text.length)parts.push(text.slice(pos));
  return <>{parts}</>;
 }
 // 审计第三批 #4：所有卡片列表走全局分页（首屏一页 + 显示更多 + 真实总数），
 // 项目页每项目单独一页大小、项目本身也分页，不再出现 50 项目 × 200 卡全渲染。
 const cardList=(list:Row[],key:string,pageSize:number=PAGE_SIZES.cards,opts:any=null)=>
   <PagedList key={key} list={list} pageSize={pageSize} query={query} reduced={feelReduced} resetKey={key+':'+query}
     render={(i:Row,layoutOn:boolean)=>itemCard(i,layoutOn,opts)}/>;
 function itemCard(i:Row,layoutOn=true,opts:any=null){
  const sortable=!!opts?.sortable&&i.kind==='todo';
  const selectable=!!opts?.selectable&&i.kind==='todo';
  const selected=selectable&&selectedTodos.includes(i.id);
  const meta=i.kind==='file'?fileMeta(i):null;
  const FileIcon:any=meta?({image:ImageIcon,video:Film,audio:Music,sheet:FileSpreadsheet,slides:Presentation,archive:FileArchive,code:FileCode,doc:FileText,other:Paperclip} as Row)[String(meta.category)]:null;
  const broken=i.kind==='file'&&!!i.path&&fileStatus[i.path]?.exists===false;
  const pending=i.kind==='file'&&isPendingFile(i,s.projects);
  const sub=i.kind==='todo'?subtaskProgress(i):null;
  const excerpt=['idea','note'].includes(i.kind)?itemExcerpt(i.body):'';
  const tags=parseTags(i.tags);
  const fileDate=i.mtime||i.created;
  // #34：长列表/搜索逐字过滤时 layoutOn=false，只留快速淡入，不逐卡 spring 测距重排。
  const springOn=layoutOn&&!feelReduced;
  return <motion.article key={i.id} layout={springOn}
   initial={springOn?{opacity:0,y:14,scale:.985}:{opacity:0}}
   animate={{opacity:i.done?.72:1,y:i.done?1:0,scale:i.done?.995:1}}
   exit={feelReduced?{opacity:0}:{opacity:0,y:10,scale:.97,transition:{duration:mt.dur.base,ease:mt.ease.inOut}}}
   transition={feelReduced?{duration:0}:springOn?{layout:{type:'spring',stiffness:380,damping:34},opacity:{duration:mt.dur.base},y:{type:'spring',stiffness:420,damping:30},scale:{type:'spring',stiffness:420,damping:26}}:{opacity:{duration:mt.dur.fast},y:{duration:mt.dur.fast},scale:{duration:mt.dur.fast}}}
   className={'item-card kind-'+i.kind+(i.done?' done':'')+(broken?' is-broken':'')+(page==='files'&&selectedFiles.includes(i.id)?' is-selected':'')+(page==='files'&&i.kind==='file'?' selectable':'')+(selected?' is-todo-selected':'')+(sortDrag?.id===i.id?' is-sort-dragging':'')+(sortDrag&&sortDrag.overId===i.id&&sortDrag.id!==i.id?(sortDrag.before?' drop-before':' drop-after'):'')}
   draggable={!editLayout} onDragStart={(e:any)=>cardDrag(e,i.id)} onDragEnd={()=>{setDrag('');setTargets([]);}}
   onDragOver={sortable?(e:any)=>{if(![...e.dataTransfer.types].includes('text/ideadrop-sort'))return;e.preventDefault();e.dataTransfer.dropEffect='move';
     const r=e.currentTarget.getBoundingClientRect();const before=(e.clientX-r.left)<r.width/2;
     setSortDrag((v:any)=>v&&v.id!==i.id?{...v,overId:i.id,before}:v);}:undefined}
   onDrop={sortable?(e:any)=>{const sid=e.dataTransfer.getData('text/ideadrop-sort');if(!sid)return;e.preventDefault();e.stopPropagation();
     const r=e.currentTarget.getBoundingClientRect();dropSortTodo(sid,i.id,(e.clientX-r.left)<r.width/2,opts.groupIds||[]);}:undefined}
   onMouseEnter={()=>preview(i)} onMouseLeave={()=>{clearTimeout(hoverTimer.current);setHover('');}}>
   {meta?.previewable&&i.path&&!broken&&<FileThumb path={i.path} title={i.title}/>}
   <div className="item-line">
    {sortable&&<button type="button" className="todo-handle" draggable={!editLayout} title="拖动排序（方向键也可）" aria-label={'拖动排序：'+i.title}
      onDragStart={(e:any)=>{e.stopPropagation();e.dataTransfer.setData('text/ideadrop-sort',i.id);e.dataTransfer.effectAllowed='move';
       const card=e.currentTarget.closest('.item-card');if(card&&!reduceMotion&&e.dataTransfer.setDragImage){const ghost=card.cloneNode(true);ghost.className+=' drag-ghost';ghost.style.width=card.offsetWidth+'px';document.body.appendChild(ghost);e.dataTransfer.setDragImage(ghost,24,24);setTimeout(()=>ghost.remove(),0);}
       setSortDrag({id:i.id,groupId:opts.groupId,overId:'',before:true});setHover('');}}
      onDragEnd={()=>setSortDrag(null)}
      onKeyDown={(e:any)=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();moveTodoByKey(i.id,e.key==='ArrowUp'?-1:1,opts.groupIds||[]);}}}
      onClick={e=>e.preventDefault()}><GripVertical size={15}/></button>}
    {page==='files'&&i.kind==='file'&&<input type="checkbox" className="file-select" aria-label={'选择素材：'+i.title} checked={selectedFiles.includes(i.id)} onChange={e=>setSelectedFiles(prev=>e.target.checked?[...prev,i.id]:prev.filter(id=>id!==i.id))}/>}
    {i.kind==='todo'?<button aria-label={i.done?'取消完成':'完成待办'} aria-pressed={!!i.done} className={'check '+(i.done?'checked':'')} onClick={()=>complete(i)}><CheckMark checked={!!i.done} reduced={reduceMotion}/></button>
     :<span className={'type-dot kind-'+i.kind+' event-'+eventTypeOf(i)} title={i.eventType?eventTypeMeta(i.eventType)?.label:kindNames[i.kind]}>{i.kind==='file'&&FileIcon?<FileIcon size={15}/>:i.eventType==='anniversary'?<Cake size={15}/>:i.eventType==='focus'?<Timer size={15}/>:i.eventType==='schedule'?<CalendarClock size={15}/>:i.kind==='note'?<NotebookText size={15}/>:<Lightbulb size={15}/>}</span>}
    <button className="item-title" title={i.title} onClick={()=>setDetail(i)}><span className="item-title-text">{query.trim()?highlightText(i.title,query):i.title}</span></button>
    {opts?.calendar&&<button type="button" className="icon muted calendar-edit-btn" title={'编辑安排：'+i.title} aria-label={'编辑安排：'+i.title} onClick={()=>openEdit(i,{calendar:true})}><Pencil size={14}/></button>}
    {['idea','note'].includes(i.kind)&&<button className={'icon muted'+(i.pinned?' is-pinned':'')} title={i.pinned?'取消置顶':'置顶'} aria-label={(i.pinned?'取消置顶：':'置顶：')+i.title} aria-pressed={!!i.pinned} onClick={()=>{commit(toggleItemPinned(stateRef.current,i.id));message(i.pinned?'已取消置顶':'已置顶');}}>{i.pinned?<PinOff size={14}/>:<Pin size={14}/>}</button>}
    {['idea','note'].includes(i.kind)&&(()=>{const converted=convertedBySource.get(i.id);return <button className={'icon muted'+(converted?' is-converted':'')} title={converted?'已转待办，点击查看':'转成待办'} aria-label={converted?'已转待办，点击查看':'转成待办'} onClick={()=>ideaToTodo(i)}><CheckCheck size={14}/></button>;})()}
    {i.kind==='todo'&&!i.done&&<button className="icon muted" title="开始专注" aria-label="开始专注" onClick={()=>startFocusFor(i)}><Play size={14}/></button>}
    <button className="icon muted" title="交给 AI" aria-label={'交给 AI：'+i.title} onClick={()=>prepare(i.id)}><Send size={14}/></button>
    {selectable&&<button type="button" className={'todo-select'+(selected?' is-checked':'')} role="checkbox" aria-checked={selected}
      aria-label={(selected?'取消选择：':'选择待办：')+i.title}
      onClick={()=>setSelectedTodos(v=>v.includes(i.id)?v.filter(id=>id!==i.id):[...v,i.id])}>{selected&&<Check size={13}/>}</button>}
   </div>
   {excerpt&&<p className="item-excerpt">{excerpt}</p>}
   <div className="item-meta">
    <span>{pending?'待整理':projectName(i.projectId)}</span>
    {i.date&&<span className={i.kind==='todo'&&!i.done&&i.date<todayStr?'overdue-date':''}>{i.date}</span>}
    {i.kind!=='todo'&&!i.eventType&&<span>{kindNames[i.kind]}</span>}{['idea','note'].includes(i.kind)&&convertedBySource.has(i.id)&&<button type="button" className="meta-chip converted-chip" title="已转成待办，点击跳到待办查看" onClick={()=>{const t=convertedBySource.get(i.id);setPage('tasks');if(t)setDetail(t);}}>已转待办 · 查看</button>}
    {i.eventType&&<span className={'meta-chip event-chip event-'+i.eventType}><i aria-hidden="true"/>{eventTypeMeta(i.eventType)?.label}{i.eventTime?' '+i.eventTime:''}</span>}{i.kind==='todo'&&i.priority&&<span className={'meta-chip priority-'+i.priority}><Flag size={11}/>{i.priority}</span>}
    {sub&&<span className="meta-chip"><ListChecks size={11}/>子任务 {sub.done}/{sub.total}</span>}
    {i.kind==='todo'&&i.repeat&&i.repeat!=='无'&&<span className="meta-chip"><Repeat size={11}/>{i.repeat}重复</span>}
    {meta&&<span className="meta-chip">{meta.ext?meta.ext.toUpperCase()+' · ':''}{meta.categoryLabel}</span>}
    {i.kind==='file'&&formatFileSize(i.size)&&<span>{formatFileSize(i.size)}</span>}
    {i.kind==='file'&&fileDate&&<span>{dateLabel(fileDate)}</span>}
    {broken&&<span className="meta-chip broken-chip"><Unlink size={11}/>原文件已移动或删除</span>}
    {i.pinned&&<span className="meta-chip pinned-chip"><Pin size={11}/>置顶</span>}{i.memory&&<Orbit size={12}/>}
    {(()=>{const ai=aiStatusOfItem(s,i.id);return ai?<span className={'meta-chip ai-status-chip ai-'+ai.status} title={'共 '+ai.count+' 次交接'}><Bot size={11}/>{ai.label}</span>:null;})()}
    {(i.projectIds||[]).length>1&&<span className="meta-chip">已归 {(i.projectIds||[]).length} 个项目</span>}
    {(()=>{const sec=(s.focus||[]).filter((f:Row)=>f.taskId===i.id).reduce((a:number,f:Row)=>a+(f.seconds||0),0);return sec?<span>{focusMinutesLabel(sec)}</span>:null;})()}
   </div>
   {tags.length>0&&['idea','note','file'].includes(i.kind)&&<div className="item-tags">{tags.slice(0,4).map(t=>['idea','note'].includes(i.kind)?<button type="button" key={t} className={'tag-chip tag-chip-btn'+(ideaTag===t?' is-active':'')} title={'只看标签「'+t+'」'} aria-pressed={ideaTag===t} onClick={()=>{setIdeaTag(ideaTag===t?'':t);setPage('ideas');}}><Tag size={10}/>{t}</button>:<span key={t} className="tag-chip"><Tag size={10}/>{t}</span>)}{tags.length>4&&<span className="tag-chip">+{tags.length-4}</span>}</div>}
   {broken&&page==='files'&&<div className="broken-actions"><button type="button" onClick={()=>void relinkFile(i)}>重新关联原文件</button></div>}
   {page==='files'&&i.kind==='file'&&<div className="file-assign"><label>归入项目<select aria-label={'归入项目：'+i.title} value={i.projectId||''} onChange={e=>{const v=e.target.value;update(n=>{const it=n.items.find((x:Row)=>x.id===i.id);if(it){it.projectId=v;it.projectIds=v?[v]:[];}});message(v?'已归入项目':'已移回待整理');}}><option value="">待整理（不归项目）</option>{s.projects.map((pr:Row)=><option key={pr.id} value={pr.id}>{pr.title}</option>)}</select></label></div>}
   <AnimatePresence>{hover===i.id&&i.body&&<motion.div key="peek" className="peek" initial={feelReduced?{opacity:0}:{opacity:0,y:6}} animate={{opacity:1,y:0}} exit={feelReduced?{opacity:0}:{opacity:0,y:4}} transition={{duration:feelReduced?0:mt.dur.fast,ease:mt.ease.out}}><strong>{i.title}</strong><p>{i.body.slice(0,220)}</p><small>点击标题查看完整内容</small></motion.div>}</AnimatePresence>
  </motion.article>;}
 // D2 组内排序：手柄拖拽落点换算成新顺序，整组落 sortOrder 持久化；整卡拖拽仍交给 AI。
 function applyTodoOrder(ids:string[]){commit(reorderTodos(stateRef.current,ids),{skipAchievements:true}).catch(()=>{});}
 function dropSortTodo(dragId:string,overId:string,before:boolean,groupIds:string[]){
  setSortDrag(null);
  if(!dragId||dragId===overId)return;
  const ids=groupIds.filter(id=>id!==dragId);
  const at=ids.indexOf(overId);if(at<0)return;
  ids.splice(before?at:at+1,0,dragId);
  applyTodoOrder(ids);
 }
 function moveTodoByKey(id:string,delta:number,groupIds:string[]){
  const ids=[...groupIds],at=ids.indexOf(id),to=at+delta;
  if(at<0||to<0||to>=ids.length)return;
  [ids[at],ids[to]]=[ids[to],ids[at]];applyTodoOrder(ids);
 }
 // D1 批量操作：统一带撤销（恢复操作前 items 快照）。
 function batchTodos(kind:string,value=''){
  const ids=selectedTodos.filter(id=>items.some(i=>i.id===id&&i.kind==='todo'));
  if(!ids.length)return;
  const prevItems=structuredClone(stateRef.current.items);
  const undo=()=>commit({...stateRef.current,items:prevItems},{skipAchievements:true}).catch(()=>{});
  let result:any,label='';
  if(kind==='complete'){result=batchCompleteTodos(stateRef.current,ids);label=result.count?'已批量完成 '+result.count+' 条待办':'所选待办都已完成';}
  else if(kind==='date'){result=batchRescheduleTodos(stateRef.current,ids,value);label=value?'已把 '+result.count+' 条待办改到 '+value:'已清除 '+result.count+' 条待办的日期';}
  else if(kind==='project'){if(value==='__none__')value='';result=batchAssignTodos(stateRef.current,ids,value);label=value?'已把 '+result.count+' 条待办归入项目':'已把 '+result.count+' 条待办移出项目';}
  else{result=batchDeleteTodos(stateRef.current,ids);label='已删除 '+result.count+' 条待办（在回收站）';}
  if(!result.count){message(label);return;}
  commit(result.state).catch(()=>{});
  setBatchPanel('');
  if(kind==='delete')setSelectedTodos([]);
  message(label,{actionLabel:'撤销',onAction:undo});
 }
 function todoBatchBar(){
  if(page!=='tasks'||!todoSelect)return null;
  const count=selectedTodos.filter(id=>items.some(i=>i.id===id&&i.kind==='todo')).length;
  return <div className="todo-batch-wrap">
   {batchPanel==='date'&&<div className="todo-batch-panel" role="dialog" aria-label="批量改日期">
     <GlassDatePicker ariaLabel="批量日期" reduced={reduceMotion} value={batchDate} onChange={v=>setBatchDate(v)}/>
     <button type="button" onClick={()=>setBatchDate(todayStr)}>今天</button>
     <button type="button" onClick={()=>setBatchDate(addDays(todayStr,1))}>明天</button>
     <button type="button" className="primary" disabled={!count||!batchDate} onClick={()=>batchTodos('date',batchDate)}>应用</button>
     <button type="button" disabled={!count} onClick={()=>batchTodos('date','')}>清除日期</button>
    </div>}
   {batchPanel==='project'&&<div className="todo-batch-panel" role="dialog" aria-label="批量归入项目">
     <select aria-label="归入项目" defaultValue="" onChange={e=>batchTodos('project',e.target.value)}>
      <option value="" disabled>选择项目…</option><option value="__none__">未归项目</option>
      {s.projects.map((pr:Row)=><option key={pr.id} value={pr.id}>{pr.title}</option>)}
     </select>
     <button type="button" onClick={()=>setBatchPanel('')}>取消</button>
    </div>}
   <div className="todo-batch-bar" role="region" aria-label="待办批量操作">
    <span className="todo-batch-count">已选 <strong>{count}</strong> 条</span>
    <button type="button" disabled={!count} onClick={()=>batchTodos('complete')}><Check size={14}/>批量完成</button>
    <button type="button" disabled={!count} aria-expanded={batchPanel==='date'} onClick={()=>setBatchPanel(batchPanel==='date'?'':'date')}><CalendarDays size={14}/>改日期</button>
    <button type="button" disabled={!count} aria-expanded={batchPanel==='project'} onClick={()=>setBatchPanel(batchPanel==='project'?'':'project')}><FolderInput size={14}/>归入项目</button>
    <button type="button" className="is-danger" disabled={!count} onClick={()=>batchTodos('delete')}><Trash2 size={14}/>删除</button>
    <button type="button" onClick={()=>{setTodoSelect(false);setSelectedTodos([]);setBatchPanel('');}}><X size={14}/>取消</button>
   </div>
  </div>;
 }
 function calendar(){const monthItems=items.filter(i=>i.date?.startsWith(month));return <MonthCalendar month={month} selected={selectedDate} today={todayStr} reduced={reduceMotion}
  summary={`${+month.slice(5)}月 · ${monthItems.length} 项安排`}
  marks={date=>{const dots:string[]=[],notes:string[]=[];if(items.some(x=>x.date===date)){dots.push('');notes.push('有安排');}const fsec=focusSecondsOn(s.focus,date);const fm=focusMinutes(fsec);if(fsec){dots.push('focus-dot');notes.push(focusMinutesLabel(fsec));}if((s.achievements||[]).some((a:Row)=>localDate(a.date)===date)){dots.push('ach-dot');notes.push('解锁成就');}return dots.length?{dots,title:notes.join(' · ')}:undefined;}}
  onSelect={d=>{setSelectedDate(d);setMonth(d.slice(0,7));}} onMonthChange={setMonth}
  onDropDate={(date,e)=>drop(e,id=>update(n=>{const it=n.items.find((x:Row)=>x.id===id);if(it)it.date=date;}))}
  footerLeft={<><AnimatedNumber value={items.filter(i=>i.date===selectedDate).length}/> 项安排</>} footerRight={selectedDate}/>;}
 function focusCard(){
  const running=!!focusSession?.running;
  const todayMin=focusMinutes(focusSecondsOn(s.focus,todayStr));
  // #14 选任务防误触：无会话时只选不自动开始，点「开始专注」才启动；进行中切换才结算并续开。
  const plannedMin=normalizeFocusMinutes(s.settings.focusMinutes);
  const switchTask=(taskId:string)=>{
   if(!focusSession){setFocusChoice(taskId);return;}
   if(focusSession.taskId!==taskId){settleAndRecord(focusSession);setFocusSession(createFocusSession(taskId,focusDurationSec(plannedMin)));setFocusChoice(taskId);}
  };
  return <div className={'focus-card focus-ring-card focus-a-card'+(focusSession?' is-active':'')+(running?' is-running':'')+(focusResetting?' is-resetting':'')+(focusCelebrating?' is-celebrating':'')}><div className="card-heading focus-a-heading"><h2>专注</h2><span className="focus-today-text">今日 <strong>{todayMin}</strong> 分钟</span></div>
  <FocusDurationPicker plannedMin={plannedMin} disabled={!!focusSession} focusCustom={focusCustom}
   setFocusCustom={setFocusCustom} onPick={(m:number)=>{setFocusCustom('');setting('focusMinutes',m);}}
   onCustom={(v:string)=>setting('focusMinutes',normalizeFocusMinutes(v))}/>
  <FocusRing session={focusSession} todayMin={todayMin} plannedMin={plannedMin}/>
  {(()=>{const open=items.filter(i=>i.kind==='todo'&&!i.done);const shown=open.slice(0,PAGE_SIZES.options);const cur=focusSession?.taskId??focusChoice;if(cur&&!shown.some(i=>i.id===cur)){const c=open.find(i=>i.id===cur);if(c)shown.unshift(c);}return <><span className="focus-select-wrap"><select aria-label="专注任务" value={cur} onChange={e=>switchTask(e.target.value)}><option value="">自由专注</option>{shown.map(i=><option value={i.id} key={i.id}>{i.title}</option>)}</select><ChevronDown size={15}/></span>{open.length>shown.length&&<small className="muted">未完成待办共 {open.length} 条，下拉显示前 {shown.length} 条，其余可在待办页点「开始专注」。</small>}</>;})()}
  <div className="focus-controls">
   <button type="button" className="focus-reset-btn" title="重置本轮计时（不记录已专注时间）" aria-label="重置专注计时" disabled={!focusSession} onClick={()=>{setFocusSession(resetFocus(focusSession));setFocusResetting(true);clearTimeout(focusFxTimer.current);focusFxTimer.current=setTimeout(()=>setFocusResetting(false),650);}}><RotateCcw size={24}/></button>
   <button type="button" className="focus-play-btn focus-toggle" title={running?'暂停专注':focusSession?'继续专注':'开始专注'} aria-label={running?'暂停专注':focusSession?'继续专注':'开始专注'} onClick={()=>{
     if(!focusSession)setFocusSession(createFocusSession(focusChoice,focusDurationSec(plannedMin)));
     else if(running)setFocusSession(pauseFocus(focusSession));
     else setFocusSession(resumeFocus(focusSession));
   }}><span className={'focus-play-icon is-play'+(!running?' is-shown':'')} aria-hidden="true"><Play size={30} fill="currentColor"/></span><span className={'focus-play-icon is-pause'+(running?' is-shown':'')} aria-hidden="true"><Pause size={30} fill="currentColor"/></span></button>
  </div>
  <div className="focus-end-row">
   {focusSession&&<button type="button" className="focus-end-link" title="结束并记录本轮专注" aria-label="结束专注并记录" onClick={()=>finishFocus()}>结束并记录</button>}
   {focusSession&&<><span aria-hidden="true">·</span><button type="button" className="focus-abandon-link" title="放弃本轮，不记入专注统计" onClick={abandonFocus}>放弃</button></>}
  </div>
  </div>;
 }
 function dailyReview(){const d=todayStr;const doneToday=items.filter(i=>i.kind==='todo'&&i.done&&localDate(i.completedAt)===d);const focusMin=focusMinutes(focusSecondsOn(s.focus,d));const aiOk=(s.reviews||[]).filter((r:Row)=>r.decision==='accepted'&&localDate(r.date)===d).length;const unlocked=(s.achievements||[]).filter((a:Row)=>localDate(a.date)===d);return{doneToday,focusMin,aiOk,unlocked};}
 function saveReview(){guard('save-review:'+todayStr,()=>{const r=dailyReview();const body=`完成待办 ${r.doneToday.length} 条${r.doneToday.length?'：'+r.doneToday.map((i:Row)=>i.title).join('、'):''}\n专注 ${r.focusMin} 分钟\nAI 审核通过 ${r.aiOk} 次\n解锁成就 ${r.unlocked.length} 个${r.unlocked.length?'：'+r.unlocked.map((a:Row)=>achievementByKey(a.key)?.title||a.title).join('、'):''}`;const res=upsertDailyReview(stateRef.current,{date:todayStr,body});commit(res.state);message(res.created?'复盘已存为笔记并加入记忆':'今日复盘已更新（同日不重复新建）',{actionLabel:'查看笔记',onAction:()=>{const item=stateRef.current.items.find((i:Row)=>i.id===res.itemId);if(item)setDetail(item);}});});}
 function reviewCard(){const r=dailyReview();return <section className="panel linkage-card home-review"><div className="card-heading"><h2>今日复盘</h2><span className="pill">{todayStr}</span></div><div className="review-stats"><span>完成 <strong><AnimatedNumber value={r.doneToday.length}/></strong></span><span>专注 <strong><AnimatedNumber value={r.focusMin}/> 分钟</strong></span><span>AI 通过 <strong><AnimatedNumber value={r.aiOk}/></strong></span><span>解锁 <strong><AnimatedNumber value={r.unlocked.length}/></strong></span></div><button className="btn-outline-soft" disabled={!r.doneToday.length&&!r.focusMin&&!r.aiOk&&!r.unlocked.length} title={!r.doneToday.length&&!r.focusMin&&!r.aiOk&&!r.unlocked.length?'今天还没有可复盘的记录':undefined} onClick={saveReview}>{findDailyReview(items,todayStr)?'更新今日复盘（已存）':'存为笔记并加入记忆'}</button></section>;}
 function memoryCard(){const echo=items.filter(i=>i.memory&&(()=>{const d=localDate(i.created);return d&&d.slice(5)===todayStr.slice(5)&&d.slice(0,4)!==todayStr.slice(0,4);})());const related=echo.length?[]:items.filter(i=>i.memory).slice(-1);const echoes=echo.length?echo:related;return <section className="panel linkage-card home-memory"><div className="card-heading"><h2>{echo.length?'往年今日':'记忆回响'}</h2><button className="subtle" onClick={()=>setPage('memory')}>记忆空间 <ChevronRight size={14}/></button></div>{echoes.length?echoes.map((i:Row)=><div key={i.id} className="echo-row"><button className="item-title" onClick={()=>setDetail(i)}>{i.title}</button><button className="subtle" onClick={()=>{setDraft({kind:'note',title:'续写：'+i.title,body:'',projectId:i.projectId||'',tags:i.tags||'',date:today(),priority:'普通',subtasks:'',repeat:'无',memory:true});setModal('item');}}>续写</button></div>):<p className="muted">把内容加入记忆后，这里会浮现旧日的记录。往年今日暂无，先记下今天。</p>}</section>;}
 // B1 成就挂件串（P1 玻璃卡）：只剩圆形徽章形状垂挂标题行旁，名字/条件/进度全进悬停面板；
 // hover intent：停留约 400ms 才放大+背景模糊聚焦，快速划过不触发；键盘 focus 直接显示。
 // 2027-01-02 升级：最多 4 个已解锁按稀有度排序（同级最近优先），不足补 1 个隐藏问号；
 // 新解锁先弹出再飞入落位（entering 期间占位隐藏），被挤掉的以 leaving 淡出。
 function achievementCharms(){const records=new Map<string,Row>((s.achievements||[]).map((a:Row)=>[a.key,a]));
  const entries=selectCharms(s.achievements||[],ACHIEVEMENTS,4,s.settings?.featuredAchievements||[]) as any[];
  const metrics=achievementMetrics(s);
  const enter=(key:string)=>{clearTimeout(charmTimer.current);if(reduceMotion){setCharmFocus(key);return;}charmTimer.current=setTimeout(()=>setCharmFocus(key),400);};
  const leave=()=>{clearTimeout(charmTimer.current);charmTimer.current=setTimeout(()=>setCharmFocus(''),140);};
  const focusNow=(key:string)=>{clearTimeout(charmTimer.current);setCharmFocus(key);};
  const detail=(def:AchievementDef,secret=false)=>{const got=records.get(def.key);const Icon=secret?HelpCircle:def.icon;const value=def.progress(metrics);const pct=got?100:Math.max(0,Math.min(100,def.target?value/def.target*100:0));return <span className="ach-charm-detail" role="tooltip"><span className={'ach-charm-detail-badge'+(secret?' secret':'')}><Icon size={20}/></span><span className="ach-charm-detail-text"><span className="ach-charm-detail-head"><strong>{def.title}</strong><em>{def.hidden?'隐藏 · ':''}{rarityNames[def.rarity]}</em></span><span className="ach-charm-detail-desc">{def.desc}</span><span className="ach-charm-detail-progress"><i><b style={{transform:'scaleX('+(pct/100)+')'}}/></i><small>{got?'已解锁 · '+dateLabel(got.date):'进度 '+progressLabel(def,value)}</small></span></span></span>;};
  const charm=(def:AchievementDef,secret=false,extra='')=>{const Icon=secret?HelpCircle:def.icon;const got=records.has(def.key);
   const entering=charmFlight&&charmFlight.def.key===def.key;
   return <button key={def.key+extra} ref={el=>{if(el&&!extra)charmEls.current.set(def.key,el);}}
    className={'ach-charm'+(secret?' secret':'')+(charmFocus===def.key?' is-active':'')+(entering?' is-entering':'')+(landedCharm===def.key?' is-landed':'')+extra}
    style={badgeStyle(def,got)} aria-label={def.title+'，'+def.desc+'，'+(got?'已解锁':'未解锁')} title={'成就挂件 · '+def.title+'（悬停看详情，点击去成就页）'}
    onMouseEnter={()=>enter(def.key)} onMouseLeave={leave} onFocus={()=>focusNow(def.key)} onBlur={leave}
    onClick={()=>{clearTimeout(charmTimer.current);setCharmFocus('');setPage('achievements');}}>
    <span className="ach-charm-badge"><Icon size={12}/></span>{detail(def,secret)}</button>;};
  const leavingDefs: AchievementDef[]=(charmFlight?.leaving||[]).map((k:string)=>achievementByKey(k)).filter(Boolean);
  return <div className={'ach-charms'+(charmFocus?' has-focus':'')} aria-label="成就挂件，按稀有度排列">
  {entries.map((e:any)=>{const def=achievementByKey(e.key);return def?charm(def,!!e.secret):null;})}
  {leavingDefs.map(def=>charm(def,!records.has(def.key),' is-leaving'))}
 </div>;}
 // C 通知组合：悬停铃铛（400ms 迟钝化）出下拉预览；「查看全部历史」面板本身向下延长 morph 成长列表，
 // 分类筛选+全部历史在同一面板内，不做侧面抽屉。宽度略增、锚定铃铛向下生长。
 function openNotification(n:Row){
  commit({...stateRef.current,notifications:markNotificationRead(stateRef.current.notifications||[],n.id)},{skipAchievements:true}).catch(()=>{});
  setNotifView('');
  if(n.key==='sync-pending'){void openSyncReview();return;}
  const item=n.itemId?stateRef.current.items.find((i:Row)=>i.id===n.itemId&&!i.deleted):null;
  if(n.page)setPage(n.page);else if(item)setPage(item.kind==='todo'?'tasks':['idea','note'].includes(item.kind)?'ideas':item.kind==='file'?'files':'home');
  if(item)setTimeout(()=>setDetail(item),350);
 }
 function notificationBell(){
  const list=s.notifications||[],unread=unreadCount(list);
  const expanded=notifView==='expanded';
  const shown=expanded?filterNotifications(list,notifFilter):list.slice(0,5);
  const enter=()=>{clearTimeout(notifTimer.current);if(notifView)return;
   notifTimer.current=setTimeout(()=>setNotifView('dropdown'),reduceMotion?0:400);}; // hover intent：快速划过不弹
  const leave=()=>{clearTimeout(notifTimer.current);notifTimer.current=setTimeout(()=>setNotifView(''),220);};
  const catIcon=(c:string)=>c==='todo'?<CheckCheck size={15}/>:c==='ai'?<Bot size={15}/>:c==='focus'?<Play size={15}/>:c==='achievement'?<Trophy size={15}/>:<Info size={15}/>;
  return <span className="notif-wrap" onMouseEnter={enter} onMouseLeave={leave}>
   <button type="button" className={'icon notif-bell'+(notifView?' is-open':'')} aria-label={'通知'+(unread?'，'+unread+' 条未读':'')} aria-expanded={!!notifView}
    onClick={()=>{clearTimeout(notifTimer.current);setNotifView(notifView?'':'dropdown');}}
>
    <Bell size={17}/>{unread>0&&<span className="notif-badge">{unread>99?'99+':unread}</span>}
   </button>
   {notifView&&<div className={'notif-panel'+(expanded?' is-expanded':'')} role="dialog" aria-label="通知中心">
    <span className="notif-arrow" aria-hidden="true"/>
    <div className="notif-head"><strong>通知</strong>{unread>0&&<span className="notif-unread-label">{unread} 条未读</span>}
     <span className="notif-head-actions">
      {expanded&&list.length>0&&<button type="button" onClick={()=>commit({...stateRef.current,notifications:[]},{skipAchievements:true}).catch(()=>{})}>清空</button>}
      <button type="button" className="icon" aria-label="关闭通知" onClick={()=>setNotifView('')}><X size={14}/></button>
     </span></div>
    {expanded&&<div className="notif-filters" role="tablist" aria-label="通知分类筛选">
     {NOTIFICATION_CATEGORIES.map((c:any)=><button key={c.id} type="button" role="tab" aria-selected={notifFilter===c.id}
      className={'notif-filter'+(notifFilter===c.id?' is-active':'')} onClick={()=>setNotifFilter(c.id)}>{c.label}</button>)}
    </div>}
    <div className="notif-list">
     {shown.length?shown.map((n:Row)=><button key={n.id} type="button" className={'notif-row'+(n.read?'':' is-unread')} onClick={()=>openNotification(n)}>
       <span className={'notif-cat cat-'+n.category}>{catIcon(n.category)}</span>
       <span className="notif-text"><strong>{n.title}</strong><small>{n.text}</small></span>
       <span className="notif-time">{notificationTimeLabel(n.created)}</span>
       {!n.read&&<span className="notif-dot" aria-label="未读"/>}
      </button>)
      :<p className="notif-empty">{expanded&&notifFilter!=='all'?'这个分类还没有通知。':'还没有通知。'}</p>}
    </div>
    {!expanded&&<div className="notif-foot">
      <button type="button" className="notif-history" onClick={()=>setNotifView('expanded')}>查看全部历史<ChevronDown size={14}/></button>
      {unread>0&&<button type="button" onClick={()=>commit({...stateRef.current,notifications:markAllNotificationsRead(stateRef.current.notifications||[])},{skipAchievements:true}).catch(()=>{})}>全部已读</button>}
     </div>}
    {expanded&&<div className="notif-foot">
      <button type="button" className="notif-history" onClick={()=>setNotifView('dropdown')}>收起<ChevronDown size={14} className="notif-collapse-icon"/></button>
      <span className="notif-foot-actions"><span className="notif-total">共 {list.length} 条</span>
      {unread>0&&<button type="button" onClick={()=>commit({...stateRef.current,notifications:markAllNotificationsRead(stateRef.current.notifications||[])},{skipAchievements:true}).catch(()=>{})}>全部已读</button>}</span>
     </div>}
   </div>}
  </span>;
 }
 async function openFavorite(f:Row){
  if(f.page){setPage(f.page);return;}
  const check=validateExternalUrl(f.url);
  if(!check.ok){message('这个常用入口的网址无效：'+check.error);return;}
  try{
   if(window.desktop.openExternal)await window.desktop.openExternal(check.url);
   else{const win=window.open(check.url,'_blank');if(!win)message('浏览器拦截了新窗口，请允许弹窗后重试');else try{win.opener=null;}catch{}}
  }catch(e:any){message('打开网址失败：'+(e?.message||e));}
 }
 function home(){const tasks=filtered.filter(i=>i.kind==='todo'&&!i.done&&i.date&&i.date<=todayStr);const doneShown=filtered.filter(i=>i.kind==='todo'&&i.done&&localDate(i.completedAt)===todayStr).length;const widgets:Row={tasks:<><div className="card-heading"><div><span className="eyebrow">今天，从这里开始</span><h2>今日安排 <span className="count"><AnimatedNumber value={tasks.length}/></span></h2></div><button className="subtle" onClick={()=>openNew('todo')}><Plus size={15}/> 添加待办</button></div><div className="chips"><span className="chip chip-strong">今日 <AnimatedNumber value={tasks.length}/></span>{tasks.some(i=>i.date<todayStr)&&<span className="chip chip-overdue">含逾期 <AnimatedNumber value={tasks.filter(i=>i.date<todayStr).length}/></span>}<button className="chip" onClick={()=>setPage('tasks')}>待安排 <AnimatedNumber value={filtered.filter(i=>i.kind==='todo'&&!i.date&&!i.done).length}/></button><span className="home-done-label">已完成 {doneShown}/{doneShown+tasks.length}</span></div><div className="home-progress" role="progressbar" aria-label="今日安排完成进度" aria-valuenow={doneShown} aria-valuemax={doneShown+tasks.length}><span style={{transform:`scaleX(${(doneShown+tasks.length)?doneShown/(doneShown+tasks.length):0})`}}/></div>{tasks.length?<AnimatePresence initial={false} mode="popLayout">{cardList(tasks,'home-tasks')}</AnimatePresence>:empty('把今天想做的事，放在这里。',()=>openNew('todo'),'记下第一件事')}</>,calendar:<><div className="card-heading"><h2>日历</h2><button className="icon" aria-label="打开日历与时间线" onClick={()=>setPage('calendar')}><ArrowUpRight size={18}/></button></div>{calendar()}</>,recent:<><div className="card-heading"><h2>最近留下的</h2><button className="subtle" onClick={()=>setPage('ideas')}>全部记录 <ChevronRight size={14}/></button></div>{recentItems(filtered,query).length?<AnimatePresence initial={false} mode="popLayout">{recentItems(filtered,query).map((i:Row)=>itemCard(i))}</AnimatePresence>:empty('一个念头、一段文字，都可以先记下来。',()=>openNew('idea'),'随手记')}</>,focus:focusCard(),favorites:<><div className="card-heading"><h2>常用入口</h2><button data-create className="icon" aria-label="添加常用入口" onClick={()=>{setDraft({title:'',url:'',kind:'page'});setModal('favorite');}}><Plus size={17}/></button></div><div className="favorite-list">{s.favorites.map((f:Row)=><span className="favorite-entry" key={f.id}><button title={f.page?'打开内部页面':'在浏览器打开 '+f.url} onClick={()=>void openFavorite(f)}><span className="favorite-title">{f.title}{!f.page&&f.url&&<small>{validateExternalUrl(f.url).host||f.url}</small>}</span><ArrowUpRight size={15}/></button><button type="button" className="icon muted favorite-delete" title={'删除常用入口：'+f.title} aria-label={'删除常用入口：'+f.title} onClick={()=>setConfirmDelete({kind:'favorite',id:f.id,title:f.title})}><Trash2 size={13}/></button></span>)}</div></>};const showBackupRemind=backupDue(s.settings.lastBackupAt)&&(!s.settings.backupSnoozeUntil||s.settings.backupSnoozeUntil<todayStr)&&(items.length>0||s.runs.length>0);
 const restWidgets=s.settings.widgets.filter((w:string)=>!['tasks','focus'].includes(w)&&!s.settings.hidden.includes(w));
 const widgetNames:Row={calendar:'日历',recent:'最近留下的',favorites:'常用入口',review:'今日复盘',memory:'记忆回响'};
 const hiddenWidgets=[...s.settings.widgets.filter((w:string)=>!['tasks','focus'].includes(w)),'review','memory'].filter((w:string,i:number,a:string[])=>a.indexOf(w)===i&&s.settings.hidden.includes(w));
 // 高度真生效：以当前渲染高度为基准增减，写死 height（内容区内滚动），不再被网格等高拉伸掩盖。
 const adjustWidgetHeight=(key:string,delta:number,e:any)=>{const el=e.currentTarget.closest('section');const cur=el?.offsetHeight||s.settings.sizes?.[key]||320;setting('sizes',{...s.settings.sizes,[key]:Math.max(220,Math.min(1200,cur+delta))});};
 return <>{showBackupRemind&&<div className="backup-remind" role="status"><Download size={16}/><span>{s.settings.lastBackupAt?'距上次导出备份已超过 7 天':'还没有导出过备份'}，建议导出一份到安全位置。</span><button className="btn-outline-soft" onClick={exportBackup}>立即导出</button><button onClick={()=>setting('backupSnoozeUntil',addDays(todayStr,1))}>明天再提醒</button></div>}
 <div className={'home-a-grid'+(editLayout?' editing':'')}>
  <section className="panel widget-tasks home-a-tasks">{editLayout&&<span className="layout-fixed-tag">固定区</span>}{widgets.tasks}</section>
  <div className="home-a-side">
   <section className="panel widget-focus home-a-focus">{editLayout&&<span className="layout-fixed-tag">固定区</span>}{widgets.focus}</section>
   {!s.settings.hidden.includes('review')&&<div className="home-side-card">{editLayout&&<div className="layout-tools"><span className="layout-tools-name">今日复盘</span><button onClick={()=>setting('hidden',[...s.settings.hidden,'review'])}>隐藏</button></div>}{reviewCard()}</div>}
   {!s.settings.hidden.includes('memory')&&<div className="home-side-card">{editLayout&&<div className="layout-tools"><span className="layout-tools-name">记忆回响</span><button onClick={()=>setting('hidden',[...s.settings.hidden,'memory'])}>隐藏</button></div>}{memoryCard()}</div>}
  </div>
 </div>
 {editLayout&&<div className="layout-edit-bar" role="status">
   <span className="layout-edit-hint">改动即时保存 · Esc 退出</span>
   {hiddenWidgets.length>0&&<span className="layout-hidden-capsules"><em>已隐藏</em>{hiddenWidgets.map((key:string)=><button key={key} className="layout-restore" onClick={()=>setting('hidden',s.settings.hidden.filter((h:string)=>h!==key))}>{widgetNames[key]||key} · 恢复</button>)}</span>}
  </div>}
 {restWidgets.length>0
  ?<div className={'home-grid home-rest-grid '+(editLayout?'editing':'')}>{restWidgets.map((key:string)=><motion.section layout="position" transition={{layout:{duration:reduceMotion?0:mt.timing.shift,ease:mt.ease.inOut}}} key={key}
    className={'panel widget-'+key+' width-'+widgetWidth(s.settings.widths,key)+(s.settings.sizes?.[key]?' has-fixed-height':'')+(widgetDrop?.key===key?(widgetDrop.before?' drop-before':' drop-after'):'')+(widgetDrop?.from===key?' is-dragging':'')}
    style={{height:s.settings.sizes?.[key]||undefined}} draggable={editLayout}
    onClickCapture={e=>{if(editLayout&&!(e.target as HTMLElement).closest('.layout-tools')){e.preventDefault();e.stopPropagation();}}}
    onDragStartCapture={e=>{if(editLayout){e.dataTransfer.setData('widget',key);setWidgetDrop({from:key,key:'',before:true});}}}
    onDragEnd={()=>setWidgetDrop(null)}
    onDragOver={e=>{if(!editLayout)return;e.preventDefault();const r=e.currentTarget.getBoundingClientRect();const before=(e.clientX-r.left)<r.width/2;setWidgetDrop((v:any)=>v&&v.key===key&&v.before===before?v:{from:v?.from||'',key,before});}}
    onDragLeave={()=>setWidgetDrop((v:any)=>v?.key===key?{...v,key:''}:v)}
    onDrop={e=>{if(!editLayout)return;e.preventDefault();const from=e.dataTransfer.getData('widget')||widgetDrop?.from;const before=widgetDrop?.key===key?widgetDrop.before:true;setWidgetDrop(null);if(from&&from!==key)setting('widgets',insertWidgetOrder(s.settings.widgets,from,key,before));}}>
    {editLayout&&<div className="layout-tools"><Grip size={15}/><span className="layout-tools-name">{widgetNames[key]||key}</span>
     <button aria-label={'减高'+(widgetNames[key]||key)} disabled={!!s.settings.sizes?.[key]&&s.settings.sizes[key]<=220} onClick={e=>adjustWidgetHeight(key,-60,e)}>减高</button>
     <button aria-label={'增高'+(widgetNames[key]||key)} onClick={e=>adjustWidgetHeight(key,60,e)}>增高</button>
     {s.settings.sizes?.[key]&&<small className="layout-height-label">{s.settings.sizes[key]}px</small>}
     <span className="layout-width-tiers" role="group" aria-label={'列宽：'+(widgetNames[key]||key)}>{[['narrow','窄'],['wide','宽'],['full','通栏']].map(([tier,label])=><button key={tier} type="button" aria-pressed={widgetWidth(s.settings.widths,key)===tier} className={widgetWidth(s.settings.widths,key)===tier?'is-active':''} onClick={()=>setting('widths',{...(s.settings.widths||{}),[key]:tier})}>{label}</button>)}</span>
     <button onClick={()=>setting('hidden',[...s.settings.hidden,key])}>隐藏</button></div>}
    {widgets[key]}</motion.section>)}</div>
  :editLayout&&<div className="layout-all-hidden" role="status"><strong>底部卡片已全部隐藏</strong><span>点上方「已隐藏」胶囊即可逐张恢复，或按 Esc 退出编辑。</span></div>}
 </>;}
 function runCard(r:Row,variant='card'){const flowed=(r.flowbacks||[]).some((f:Row)=>!f.undone);const prio=runPriority(r,items);const wait=runWaitLabel(r,items);return <div className={'run-card st-'+r.status+' prio-'+prio+' run-'+variant} key={r.id} role="button" tabIndex={0} draggable onDragStart={e=>e.dataTransfer.setData('run',r.id)} onClick={()=>openRun(r)} onKeyDown={e=>{if(e.key==='Enter')openRun(r);}}><span className="run-top"><span className="run-ai">{memberName(r.memberId,r.memberName)} <small>第 {r.attempt} 次</small></span><span className={'prio-dot prio-'+prio}><i/>{prio}</span><button type="button" className="icon muted run-delete-btn" title={'取消/删除 AI 任务：'+r.title} aria-label={'取消/删除 AI 任务：'+r.title} onClick={e=>{e.stopPropagation();setConfirmDelete({kind:'run',id:r.id,title:r.title});}}><Trash2 size={13}/></button></span><strong title={r.title}>{r.title}</strong><span className="muted run-meta"><i className={'status-dot st-'+r.status}/>{statusNames[r.status]}{wait?' · ':''}{wait&&<em className={prio==='紧急'?'wait-urgent':''}>{wait}</em>}{flowed?' · 已回流':''}{r.usage?' · '+formatTokens(r.usage.totalTokens)+' token':''}</span>{r.status==='rework'&&<span className="rework-tag">↩ 退回重做{r.attempt>1?' · 第 '+r.attempt+' 次':''}</span>}{r.status==='review'&&<button type="button" className="review-cta" onClick={e=>{e.stopPropagation();openRun(r);}}>等你审核 →</button>}{r.status==='blocked'&&r.error&&<span className="run-error">失败原因：{r.error}</span>}{r.status==='blocked'&&<button className="run-retry" disabled={executing.includes(r.id)} onClick={e=>{e.stopPropagation();void executeRun(r);}}>{executing.includes(r.id)?'重试中…':'重试执行'}</button>}<small>{dateLabel(r.created)}</small></div>;}
 function boardColumn(status:string,runs:Row[]){const list=sortRuns(runs.filter(r=>r.status===status),items);return <section key={status} className={'board-column board-'+status+' st-'+status} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const id=e.dataTransfer.getData('run');const run=(s.runs as Row[]).find((r:Row)=>r.id===id);if(!run)return;const check=runStatusTransition(run,status);if(!check.ok){message(check.reason||'不能这样移动',{type:'error'});return;}if(check.noop)return;if(check.needsConfirm&&!window.confirm(check.reason+'，确定吗？'))return;try{commit(moveRunStatus(stateRef.current,id,status));message('已移到「'+statusNames[status]+'」，状态变更已记录');}catch(err:any){message(err.message,{type:'error'});}}}><h3><i className={'status-dot st-'+status}/>{statusNames[status]}<span className={'count-badge st-'+status}>{list.length}</span></h3>{<PagedList key={'board-'+status} list={list} pageSize={PAGE_SIZES.runs} reduced={feelReduced} resetKey={'board-'+status} render={(r:Row)=>runCard(r)}/>}</section>;}
 function taskView(){const runs=s.runs as Row[];const groups=[...new Set(runs.map(r=>r.group))];const view=s.settings.view;return <><div className="section-toolbar"><SlideCapsules className="segmented" activeKey={view}>{[['mixed','混合'],['list','列表'],['board','看板'],['bento','便当盒']].map(([id,name])=><button className={view===id?'active':''} onClick={()=>setting('view',id)} key={id}>{name}</button>)}</SlideCapsules><button className="primary" onClick={()=>{openNew('idea');}}>新建交给 AI 的内容 <Plus size={16}/></button></div><div className="dispatch-banner"><div><Bot size={24}/><div><strong>把内容交给你的 AI 团队</strong><p>拖动一张卡片到球体，或从内容详情中选择「交给 AI」。</p></div></div><button onClick={()=>setAiTab('native')}>打开原生应用 <ArrowUpRight size={16}/></button></div>{!runs.length?empty('还没有交给 AI 的任务。选择一条想法、待办或素材开始。',()=>{setSelectKind('idea');setModal('select-content');},'选择内容'):<><div key={view} className={'run-layout content-swap '+view} style={{'--board-ratio':s.settings.ratio+'%'} as React.CSSProperties}>
 {view==='board'&&<div className="board">{RUN_STATUS_ORDER.map(status=>boardColumn(status,runs))}</div>}
 {view==='mixed'&&<><div className="board">{RUN_STATUS_ORDER.map(status=>boardColumn(status,runs))}</div>{(()=>{const allOpen=s.settings.mixedAllOpen===true;return <section className={'panel run-all'+(allOpen?' is-open':' is-collapsed')}><button type="button" className="run-all-toggle" aria-expanded={allOpen} aria-controls="mixed-run-all-body" onClick={()=>setting('mixedAllOpen',!allOpen)}><span className="run-all-toggle-text"><strong>全部 AI 任务</strong><small>共 {runs.length} 条 · {allOpen?'点开收起':'点开查看'}</small></span><span className="run-all-chev" aria-hidden="true"><ChevronDown size={15}/></span></button>{allOpen&&<div id="mixed-run-all-body" className="run-all-body">{<PagedList key="run-groups" list={groups} pageSize={15} reduced={feelReduced} resetKey="run-groups" render={(group:string)=><details key={group} open><summary>{runs.find(r=>r.group===group)?.title}<span>{runs.filter(r=>r.group===group).length} 次交接</span></summary>{sortRuns(runs.filter(r=>r.group===group),items).map((r:Row)=>runCard(r,'row'))}</details>}/>}</div>}</section>;})()}</>}
 {view==='list'&&<section className="panel run-list">{RUN_STATUS_ORDER.map(status=>{const list=sortRuns(runs.filter(r=>r.status===status),items);if(!list.length)return null;const body=<>{list.map((r:Row)=>runCard(r,'row'))}</>;return status==='accepted'?<details key={status} className={'run-group st-'+status}><summary><i className={'status-dot st-'+status}/>{statusNames[status]}<span className={'count-badge st-'+status}>{list.length}</span></summary>{body}</details>:<section key={status} className={'run-group st-'+status}><h3><i className={'status-dot st-'+status}/>{statusNames[status]}<span className={'count-badge st-'+status}>{list.length}</span></h3>{body}</section>;})}</section>}
 {view==='bento'&&<div className="run-bento">{RUN_STATUS_ORDER.flatMap(status=>sortRuns(runs.filter(r=>r.status===status),items)).map((r:Row)=>runCard(r,'cell'))}</div>}
 </div></>}</>;}
 function nativeApps(){const pendingRuns=s.runs.filter((r:Row)=>split||r.memberId===activeAI).filter((r:Row)=>!['accepted','rework','review'].includes(r.status));return <section className="ai-native" aria-label="原生应用">
  <div className="dispatch-banner native-banner"><div><Bot size={24}/><div><strong>在各 AI 的原生应用里手动交接</strong><p>复制说明 → 应用内发送 → 回传结果。不会替你发送。</p></div></div></div>
  <div className="section-toolbar"><SlideCapsules className="segmented" activeKey={activeAI} role="group" ariaLabel="选择成员">{s.members.map((m:Row)=><button key={m.id} onClick={()=>setActiveAI(m.id)} className={activeAI===m.id?'active':''}>{m.name}</button>)}</SlideCapsules><div className="row"><button onClick={()=>setSplit(!split)}>{split?'单成员':'多成员并列'}</button><button onClick={()=>setSide(!side)}>{side?'收起任务区':'展开任务区'}</button></div></div>
  <div className={'workspace '+(side?'with-side':'')}><div className={'ai-windows '+(split?'split':'')}>{s.members.filter((m:Row)=>split||m.id===activeAI).map((m:Row)=><section className="panel ai-window" key={m.id}><div className="card-heading"><h2>{m.name}</h2><span className="pill">{isApiReady(m)?'API 已接通':'手动交接'}</span></div><Pet color={m.color}/><h3>打开 {m.name} 原生应用</h3><p>{m.path?'打开后在它的窗口里粘贴任务说明、检查并发送；结果复制回任务详情回传。':'尚未配置启动文件，先到设置里选择应用，或直接手动打开它。'}</p><button className="primary" onClick={()=>launch(m.id)}>打开应用 <ArrowUpRight size={16}/></button></section>)}</div>{side&&<aside className="panel"><h2>待交接任务</h2>{pendingRuns.map(runCard)}{!pendingRuns.length&&empty('没有待交接任务。先从内容交给 AI 一项任务。',()=>{setSelectKind('idea');setModal('select-content');},'选择内容')}</aside>}</div></section>;}
 // 19 跳记忆空间保留用户视图偏好（不再强制时间宇宙），并给返回时间线入口。
 function jumpToMemory(date:string,sourceId?:string){setMemoryFocus({date,sourceId});setMemoryReturn(true);setPage('memory');}
 function openPastYear(e:Row,t:Row){
  if(!t)return;
  if(t.action==='memory'){jumpToMemory(t.date||localDate(e.date)||today(),t.sourceId||e.sourceId);return;}
  if(t.action==='item'){const i=items.find(i=>i.id===t.id);if(i)setDetail(i);return;}
  if(t.page==='calendar'&&t.date){setSelectedDate(t.date);setMonth(t.date.slice(0,7));}
  if(t.page)setPage(t.page);
 }
 function timeline(){
  const events=[...s.events,...items.filter(i=>i.memory).map(i=>({id:'memory:'+i.id,title:i.title,type:'memory',date:i.memoryDate||i.created,sourceId:i.id}))].sort((a,b)=>b.date.localeCompare(a.date));
  return <div className="calendar-page"><section className="panel">{calendar()}<h3>{selectedDate} 的安排</h3><AnimatePresence initial={false} mode="popLayout">{cardList(items.filter(i=>i.date===selectedDate).sort((a:Row,b:Row)=>String(a.eventTime||'99:99').localeCompare(String(b.eventTime||'99:99'))),'calendar-day',PAGE_SIZES.cards,{calendar:true})}</AnimatePresence><button className="subtle" onClick={()=>{openNew('todo');setDraft(v=>({...v,date:selectedDate,calendarEvent:true,eventType:'todo',eventTime:''}));}}>添加安排 <Plus size={14}/></button><button className="subtle memory-jump" onClick={()=>jumpToMemory(selectedDate)}>在记忆空间回顾此日 <Orbit size={14}/></button>{(()=>{const overdue=items.filter(i=>i.kind==='todo'&&!i.done&&i.date&&i.date<todayStr);return overdue.length?<div className="overdue-box"><h3>逾期 <AnimatedNumber value={overdue.length}/> 条</h3>{overdue.slice(0,PAGE_SIZES.overdue).map((i:Row)=><div key={i.id} className="overdue-row"><span>{i.title}<small> {i.date}</small></span><button onClick={()=>update(n=>{n.items.find((x:Row)=>x.id===i.id).date=todayStr;})}>顺延到今天</button><button onClick={()=>update(n=>{n.items.find((x:Row)=>x.id===i.id).date=addDays(todayStr,1);})}>顺延明天</button></div>)}{overdue.length>PAGE_SIZES.overdue&&<p className="muted">逾期共 {overdue.length} 条，已显示前 {PAGE_SIZES.overdue} 条，其余在待办页处理。</p>}</div>:null;})()}{(()=>{const fsec=focusSecondsOn(s.focus,selectedDate);const fm=focusMinutes(fsec);const ach=(s.achievements||[]).filter((a:Row)=>localDate(a.date)===selectedDate);return (fsec||ach.length)?<p className="muted day-marks">{fsec?focusMinutesLabel(fsec)+' ':''}{ach.length?'解锁成就：'+ach.map((a:Row)=>achievementByKey(a.key)?.title||a.title).join('、'):''}</p>:null;})()}</section><TimelinePanel events={events} selectedDate={selectedDate} todayStr={todayStr} reduced={reduceMotion}
   doneCount={items.filter(i=>i.kind==='todo'&&i.done&&localDate(i.completedAt)===selectedDate).length}
   focusMin={focusMinutes(focusSecondsOn(s.focus,selectedDate))}
   openable={new Set(items.map(i=>i.id))}
   onSelectDate={d=>{setSelectedDate(d);setMonth(d.slice(0,7));}}
   targetOf={e=>timelineEventTarget(e,{items,projects:s.projects})}
   onOpenEvent={e=>{const t=timelineEventTarget(e,{items,projects:s.projects});if(!t)return;if(t.action==='item'){const i=items.find(i=>i.id===t.id);if(i)setDetail(i);}else if(t.page)setPage(t.page);}}
   items={items}
   onJumpMemory={e=>jumpToMemory(localDate(e.date)||today(),e.sourceId)}
   onPastYear={openPastYear}
   onAdd={()=>{openNew('todo');setDraft(v=>({...v,date:selectedDate}));}}/></div>;
 }

 useEffect(()=>{if(page!=='settings'||!s)return;let alive=true;
  listStoredKeyIds().then(ids=>{if(alive)setOrphanKeys(orphanSecretIds(ids,stateRef.current));}).catch(()=>{});
  return ()=>{alive=false;};},[page,keyTick,s?.members,s?.settings?.mcp?.servers]);
 function settings(){return <div className="settings-layout">
  <SlideCapsules className="settings-subnav" activeKey={settingsSection} ariaLabel="设置子导航">{SETTINGS_SECTIONS.map(sec=><button key={sec.id} type="button" aria-current={settingsSection===sec.id?'true':undefined} className={settingsSection===sec.id?'active':''} onClick={()=>scrollSettings(sec.id)}>{sec.label}</button>)}</SlideCapsules>
  <div className="settings-grid settings-panels"><section className="panel" id="settings-appearance" data-settings-section="appearance"><h2>外观与操作</h2><label>界面主题<select aria-label="界面主题" value={s.settings.theme||'light'} onChange={e=>setting('theme',e.target.value)}><option value="light">浅色</option><option value="dark">深色</option></select></label><button onClick={()=>window.dispatchEvent(new Event('ideadrop:layout-reset'))}>恢复 AI 模块布局</button><div className="motion-lab-entry"><button onClick={()=>void openMotionLab()}><Sparkles size={15}/> 打开动效台</button><small>动效设计台是独立开发入口，未打进正式安装包；开发服务下新窗口/新标签打开，打包版请在源码目录运行 npm run motion-lab。</small></div><label>记忆空间视图<select aria-label="记忆空间视图" value={s.settings.memory} onChange={e=>{setting('memory',e.target.value).catch(()=>{});}}><option value="universe">时间宇宙</option><option value="tree">记忆树</option><option value="sphere">记忆球</option></select></label><label>导航方式<select value={s.settings.nav} onChange={e=>setting('nav',e.target.value)}><option value="side">左侧导航</option><option value="top">顶部胶囊</option></select></label><label>AI 团队默认视图<select value={s.settings.view} onChange={e=>setting('view',e.target.value)}>{['mixed','list','board','bento'].map((v,i)=><option value={v} key={v}>{['混合','列表','看板','便当盒'][i]}</option>)}</select></label><label>灵动岛主题<select aria-label="灵动岛主题" value={s.settings.islandTheme||'hybrid'} onChange={e=>setting('islandTheme',e.target.value)}><option value="hybrid">9 混合版（胶囊收起·分栏展开）</option><option value="bento">1 Bento 便当盒</option><option value="capsule">2 胶囊展开卡</option><option value="dashboard">4 仪表盘圆环</option><option value="timeline">5 时间线日程流</option><option value="split">6 左右分栏</option><option value="dock">7 Dock 横条</option></select></label><label><input type="checkbox" checked={s.settings.island!==false} onChange={e=>setting('island',e.target.checked)}/> 桌面灵动岛</label>{!window.desktop.island&&<p className="muted"><a href="?island=1" target="_blank" rel="noreferrer">灵动岛演示</a>（常驻需桌面版）</p>}<label><input type="checkbox" checked={s.settings.pet} onChange={e=>setting('pet',e.target.checked)}/> 显示陪伴球体</label><label><input type="checkbox" checked={s.settings.petActions!==false} onChange={e=>setting('petActions',e.target.checked)}/> 陪伴球动作</label><label><input type="checkbox" checked={s.settings.reduced} onChange={e=>setting('reduced',e.target.checked)}/> 减少动态效果</label><label><input type="checkbox" checked={s.settings.achievementSound!==false} onChange={e=>{setting('achievementSound',e.target.checked);if(e.target.checked)playAchievementSound();}}/> 成就解锁音效</label><label>混合视图中看板所占比例 {s.settings.ratio}%<input type="range" min="25" max="75" value={s.settings.ratio} onChange={e=>setting('ratio',Number(e.target.value))}/></label><label>球体颜色<input type="color" value={s.settings.petColor} onChange={e=>setting('petColor',e.target.value)}/></label><button onClick={()=>update(n=>{const d=createState().settings;n.settings.widgets=d.widgets;n.settings.hidden=[];n.settings.sizes={};n.settings.widths={};n.settings.homeLayoutVersion=d.homeLayoutVersion;})}>恢复首页布局</button></section><section className="panel wide" id="settings-ai" data-settings-section="ai"><div className="card-heading"><h2>AI 成员与接入</h2><button disabled={detecting} onClick={async()=>{setDetecting(true);try{const results=await window.desktop.detect();setDetectResults(results);const found=results.filter((r:Row)=>r.found).length;message(found?'检测完成：找到 '+found+' 个，逐个确认后添加':'检测完成：常用位置都没找到，可在下方手动添加');}catch(e:any){setDetectResults(null);message(e.message||'检测本机应用失败',{type:'error'});}finally{setDetecting(false);}}}>{detecting?'检测中…':'检测本机 AI'}</button></div>
{!window.desktop.sync&&<p className="muted detect-browser-note">浏览器版不能读取本机应用，检测需桌面版；这里可先手动添加名称。</p>}
{detectResults&&<div className="detect-results" aria-label="本机 AI 检测结果">{detectResults.map((r:Row)=>{const exists=s.members.some((m:Row)=>m.id===r.id);return <div className={'detect-row'+(r.found?' is-found':'')} key={r.id}><span className="detect-name">{r.name}<small>{r.kind}</small></span>{r.found?<><span className="detect-path" title={r.path}>{r.path}<small>{r.via==='command'?'命令探测':'安装路径'}</small></span><button type="button" onClick={async()=>{await update(n=>{const m=n.members.find((x:Row)=>x.id===r.id);if(m)m.path=r.path;else n.members.push({id:r.id,name:r.name,path:r.path,color:'#b9c5de',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}});});message((exists?'已更新路径：':'已添加成员：')+r.name);}}>{exists?'更新路径':'添加为成员'}</button></>:<><span className="detect-miss">未找到</span><button type="button" className="subtle" onClick={()=>setManualAi({name:r.name,path:''})}>手动添加</button></>}</div>;})}</div>}
<div className="manual-ai-add"><strong>手动添加</strong><input aria-label="手动添加 AI 名称" placeholder="名称，如 我的 AI" value={manualAi.name||''} onChange={e=>setManualAi({...manualAi,name:e.target.value})}/><input aria-label="手动添加 AI 路径" placeholder="启动文件完整路径（可留空）" value={manualAi.path||''} onChange={e=>setManualAi({...manualAi,path:e.target.value})}/><button type="button" onClick={async()=>{try{const p=await window.desktop.pickApp();if(p)setManualAi((v:Row)=>({...v,path:p,name:v.name||String(p).split(/[\\/]/).pop()?.replace(/\.(exe|lnk|app|bat|cmd)$/i,'')||''}));}catch(e:any){message(e.message||'选择应用失败',{type:'error'});}}}>选启动文件</button><button type="button" className="primary" onClick={async()=>{const check=validateManualAi(manualAi);if(!check.ok){message(check.error||'手动添加无效',{type:'error'});return;}await update(n=>{const m=n.members.find((x:Row)=>x.name===check.name);if(m){if(check.path)m.path=check.path;}else n.members.push({id:uid(),name:check.name,path:check.path,color:'#b9c5de',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}});});setManualAi({name:'',path:''});message('已添加：'+check.name);}}>添加</button></div>{s.members.map((m:Row)=><details className="member-config" key={m.id}><summary><MemberBadge member={m} growth={memberGrowth(s,m.id)} usage={memberUsageTotals(s,m.id)}/><span className="muted">{isApiReady(m)?'API 已接通，可自动执行':'未配置 API，走手动复制'}</span></summary>
<div className="member-config-grid">
<label>① 供应商<select aria-label={'供应商：'+m.name} value={matchProviderPreset(m)} onChange={e=>{const presetId=e.target.value;const applied=applyProviderPreset(m,presetId);if(!applied)return;const preset=AI_PROVIDER_PRESETS.find((x:Row)=>x.id===presetId);if(presetId==='custom'){update(n=>{const x=n.members.find((x:Row)=>x.id===m.id);x.api={...x.api,provider:'custom'};});return;}const risk=baseUrlChangeRisk(m.api?.baseUrl||'',applied.baseUrl||'');update(n=>{const x=n.members.find((x:Row)=>x.id===m.id);x.api={...x.api,provider:applied.provider,model:applied.model,...(risk?{}:{baseUrl:applied.baseUrl})};});if(risk)setPendingBaseUrl({memberId:m.id,memberName:m.name,old:m.api?.baseUrl||'',next:applied.baseUrl,message:risk.message});message('已填入 '+(preset?.label||presetId)+' 预设，地址和模型都可改');}}>{AI_PROVIDER_PRESETS.map((preset:Row)=><option key={preset.id} value={preset.id}>{preset.label}</option>)}</select></label>
<label>接口地址 Base URL<input key={'base-'+m.id+'-'+(m.api?.baseUrl||'')+'-'+keyTick} placeholder="https://api.example.com/v1" defaultValue={m.api?.baseUrl||''} onBlur={e=>{const next=e.target.value.trim(),risk=baseUrlChangeRisk(m.api?.baseUrl||'',next);
 if(risk?.invalid){message(risk.message);e.target.value=m.api?.baseUrl||'';return;}
 if(risk){setPendingBaseUrl({memberId:m.id,memberName:m.name,old:m.api?.baseUrl||'',next,message:risk.message});return;}
 if(next!==(m.api?.baseUrl||''))update(n=>{const x=n.members.find((x:Row)=>x.id===m.id);x.api={...x.api,baseUrl:next};});}}/></label>
{pendingBaseUrl?.memberId===m.id&&<div className="security-confirm" role="alert"><p>{pendingBaseUrl.message}</p><div className="row"><button className="danger" onClick={()=>{update(n=>{const x=n.members.find((x:Row)=>x.id===m.id);x.api={...x.api,baseUrl:pendingBaseUrl.next};});setPendingBaseUrl(null);message('接口域名已更换');}}>确认更换域名</button><button onClick={()=>{setPendingBaseUrl(null);setKeyTick(t=>t+1);}}>取消，保留原域名</button></div></div>}
<label>② 模型<input key={'model-'+m.id+'-'+(m.api?.model||'')} placeholder="模型名" defaultValue={m.api?.model||''} onBlur={e=>update(n=>{const x=n.members.find((x:Row)=>x.id===m.id);x.api={...x.api,model:e.target.value.trim()};})}/></label>
<div className="api-key-field" key={'key-'+keyTick}><label>API Key（只存本机，不进备份）<input type="password" autoComplete="off" placeholder={hasApiKey(m.id)?'已保存，输入可更换':'粘贴你的 Key'} onBlur={async e=>{const v=e.target.value.trim();if(!v)return;try{await setApiKey(m.id,v);setKeyTick(t=>t+1);message(keyStorageMode()==='electron-encrypted'?m.name+' 的 Key 已加密保存在本机':m.name+' 的 Key 已混淆保存（浏览器版非加密）');}catch(err:any){message(err.message);}e.target.value='';}}/></label>
<p className={keyStorageMode()==='electron-encrypted'?'muted security-note':'security-warning'}>{keyStorageMode()==='electron-encrypted'?'桌面版：系统加密存储，不存明文。':keyStorageMode()==='electron-unavailable'?'系统加密存储不可用，Key 不会以明文保存；请检查系统密钥环后重试。':'浏览器版：仅混淆存储，非加密，建议桌面版或低权限 Key。'}</p>
{hasApiKey(m.id)&&pendingClearKey!==m.id&&<button className="subtle danger" onClick={()=>setPendingClearKey(m.id)}>清除已保存的 Key</button>}
{pendingClearKey===m.id&&<div className="security-confirm" role="alert"><p>清除 {m.name} 已保存的 API Key？清除后自动执行将停用，需重新填写。</p><div className="row"><button className="danger" onClick={async()=>{try{await clearApiKey(m.id);setKeyTick(t=>t+1);message(m.name+' 的 Key 已清除');}catch(err:any){message(err.message);}setPendingClearKey('');}}>确认清除 Key</button><button onClick={()=>setPendingClearKey('')}>取消</button></div></div>}
</div>
<label>③ 系统提示词<textarea rows={2} placeholder="这个员工的工作方式…" defaultValue={m.api?.systemPrompt||''} onBlur={e=>update(n=>{const x=n.members.find((x:Row)=>x.id===m.id);x.api={...x.api,systemPrompt:e.target.value};})}/></label>
<label>角色<input placeholder="如 代码与工程" defaultValue={m.role||''} onBlur={e=>update(n=>{n.members.find((x:Row)=>x.id===m.id).role=e.target.value;})}/></label>
<label>技能标签（逗号分隔）<input placeholder="写代码,改项目" defaultValue={(m.skills||[]).join(',')} onBlur={e=>update(n=>{n.members.find((x:Row)=>x.id===m.id).skills=e.target.value.split(/[,，]/).map((x:string)=>x.trim()).filter(Boolean);})}/></label>
<div className="member-tools"><span>④ 工具 / 桌面应用</span><span className="path">{m.path||'尚未选择启动文件'}</span><button onClick={async()=>{try{const p=await window.desktop.pickApp();if(p)update(n=>n.members.find((x:Row)=>x.id===m.id).path=p);}catch(e:any){message(e.message||'选择应用失败',{type:'error'});}}}>选择应用</button><button onClick={()=>launch(m.id)}>打开</button><button type="button" title={'改名：'+m.name} aria-label={'改名：'+m.name} onClick={()=>setConfirmDelete({kind:'rename-member',id:m.id,title:m.name,value:m.name})}><Pencil size={13}/>改名</button><button className="subtle danger" title={'删除 AI 成员：'+m.name} aria-label={'删除 AI 成员：'+m.name} onClick={()=>setConfirmDelete({kind:'member',id:m.id,title:m.name,count:(s.runs||[]).filter((r:Row)=>r.memberId===m.id).length})}>删除成员</button></div>
</div></details>)}<button className="subtle" onClick={()=>{setDraft({name:''});setModal('member');}}>添加 AI 成员 <Plus size={14}/></button>{orphanKeys.length>0&&<div className="orphan-keys" role="group" aria-label="孤儿密钥清理"><h3>孤儿密钥（{orphanKeys.length}）</h3><p className="muted">这些密钥已不对应现存成员或 MCP server，删除不影响当前配置。</p>{orphanKeys.map(id=><div className="row orphan-key-row" key={id}><span>{orphanSecretLabel(id)}<small className="muted"> {id}</small></span><button type="button" className="subtle danger" aria-label={'删除孤儿密钥 '+id} onClick={async()=>{try{await clearApiKey(id);setOrphanKeys(list=>list.filter(x=>x!==id));setKeyTick(tick=>tick+1);message('已删除孤儿密钥');}catch(e:any){message(e.message,{type:'error'});}}}>删除</button></div>)}</div>}</section>
 <section className="panel" id="settings-data" data-settings-section="data"><h2>本地数据与回收站</h2><p className="muted">备份不含 API Key；恢复时路径 / 程序 / 域名需逐项授权。</p><div className="row"><button className="primary" onClick={exportBackup}><Download size={15}/>导出备份</button><button onClick={doRestore}><Upload size={15}/>恢复备份</button></div><button className="subtle" onClick={async()=>message(await window.desktop.dataPath())}>查看数据保存位置</button><button className="subtle" onClick={async()=>setStorageInfo(window.desktop.storageInfo?await window.desktop.storageInfo():{engine:'桌面文件存储',usage:'见数据目录',autoBackupAt:'—'})}>查看存储与自动备份状态</button>{storageInfo&&<p className="muted">存储：{storageInfo.engine}；占用约 {storageInfo.usage}；最近自动备份：{storageInfo.autoBackupAt}；自动快照 {storageInfo.autoSnapshots??'—'} 份（轮转保留最近 5 份），恢复前快照 {storageInfo.preRestoreSnapshots??0} 份。{s.settings.lastBackupAt?'上次导出备份：'+dateLabel(s.settings.lastBackupAt)+'。':'尚未导出过备份。'}</p>}<h3>回收站（{s.items.filter((i:Row)=>i.deleted).length}）</h3>
<label>自动清理保留天数<input type="number" min="0" max="3650" aria-label="回收站保留天数" defaultValue={s.settings.retention??30} key={'retention-'+(s.settings.retention??30)} onBlur={e=>{const v=Math.max(0,Math.min(3650,Math.round(Number(e.target.value)||0)));if(v!==(s.settings.retention??30)){setting('retention',v);message(v>0?'回收站将保留 '+v+' 天，启动时自动清理过期记录':'已关闭回收站自动清理');}}}/></label>
{<PagedList key="trash" list={s.items.filter((i:Row)=>i.deleted).sort((a:Row,b:Row)=>String(b.deleted).localeCompare(String(a.deleted)))} pageSize={PAGE_SIZES.trash} reduced={feelReduced} resetKey="trash" render={(i:Row)=><div className="row trash-row" key={i.id}><span className="trash-title">{i.title}<small>删除于 {dateLabel(i.deleted)}</small></span><button onClick={()=>{update(n=>delete n.items.find((x:Row)=>x.id===i.id).deleted);message('已恢复：'+i.title);}}>恢复</button>{trashConfirm===i.id?<><button className="danger" onClick={()=>{commit(hardDeleteItem(stateRef.current,i.id),{immediate:true});setTrashConfirm('');message('已彻底删除：'+i.title);}}>确认彻底删除</button><button onClick={()=>setTrashConfirm('')}>取消</button></>:<button className="subtle danger" onClick={()=>setTrashConfirm(i.id)}>彻底删除</button>}</div>}/>}
{!s.items.some((i:Row)=>i.deleted)&&<p className="muted">回收站是空的。</p>}
{s.items.some((i:Row)=>i.deleted)&&(trashConfirm==='__all__'?<div className="row"><button className="danger" onClick={()=>{commit(emptyTrash(stateRef.current),{immediate:true});setTrashConfirm('');message('回收站已清空');}}>确认清空全部</button><button onClick={()=>setTrashConfirm('')}>取消</button></div>:<button className="subtle danger" onClick={()=>setTrashConfirm('__all__')}>清空回收站</button>)}
</section><Phase2Panel state={s} update={update} message={message} onSyncNow={()=>doSyncNow(false)} onKeepLocal={doKeepLocal} onApplyDownload={applyDownload} onOpenSyncReview={()=>void openSyncReview()}/>
 <section className="panel" id="settings-shortcuts" data-settings-section="shortcuts"><div className="card-heading"><h2><Keyboard size={16}/> 快捷键</h2><button className="subtle" onClick={()=>{setOnboardStep(0);setOnboardPaused(false);update(n=>{n.settings.onboarded=false;});}}>重新查看新手引导</button></div>
<table className="shortcut-table"><tbody>
<tr><td><kbd>Ctrl/⌘ + K</kbd></td><td>打开命令面板（搜索 / 跳转 / 问 AI，支持拼音）</td></tr>
<tr><td><kbd>Ctrl/⌘ + Enter</kbd></td><td>在命令面板里直接问 AI</td></tr>
<tr><td><kbd>↑ / ↓</kbd></td><td>命令面板上下选择</td></tr>
<tr><td><kbd>Tab / →</kbd></td><td>展开动作菜单（转待办 / 专注 / 加入记忆 / 交给 AI）</td></tr>
<tr><td><kbd>← / Esc</kbd></td><td>返回上一级；根级 Esc 关闭面板或弹窗</td></tr>
<tr><td><kbd>Enter</kbd></td><td>随手记保存 / 命令面板打开选中项</td></tr>
<tr><td><kbd>Ctrl/⌘ + B</kbd></td><td>折叠 / 展开左侧导航（输入框内不触发）</td></tr>
<tr><td><kbd>Ctrl/⌘ + Shift + Space</kbd></td><td>全局速记（桌面版任意应用唤起；浏览器版页面内）</td></tr>
</tbody></table></section></div></div>;}

 // Ctrl+K 命令面板：搜全部内容，选中后再跳转；原地过滤保留在顶部搜索框。
 // 嵌套动作树：Tab/→ 进入子菜单（转化/专注/记忆/交给 AI→选员工），Esc/← 返回上一级，面包屑显示层级。
 // 问 AI 兜底：有查询时末尾恒有「问 AI」入口（无结果时是唯一入口），Ctrl+Enter 直达；
 // 走交给 AI 链路（建想法+dispatchTask+executeRun），答案在面板内展示，可存想法/建待办/加入记忆；未配置 API 明说去设置。
 const paletteEntries=useMemo(()=>{
  if(!s||!paletteOpen)return[] as Row[]; // 审计第三批：面板关闭时不随每次状态变化全量重算
  const q=paletteQuery.trim();
  const tokens=q.toLowerCase().split(/\s+/).filter(Boolean);
  // 拼音（全拼/首字母）+ 相关度：标题权重 3、其余字段 1。
  const scoreOf=(title:any,...rest:any[])=>matchScore(q,[{text:String(title||''),weight:3},...rest.filter(Boolean).map((t:any)=>({text:String(t),weight:1}))]);
  const match=(...parts:any[])=>scoreOf(parts[0],...parts.slice(1))>=0;
  const out:Row[]=[];let seq=0;
  const leaf=(title:string,subtitle:string,icon:any,action?:()=>void,children?:Row[],keepOpen=false):Row=>({id:'leaf:'+(seq++)+':'+title,group:'',title,subtitle,icon,action,children,keepOpen});
  const push=(group:string,title:string,subtitle:string,icon:any,action?:()=>void,actions?:any[],extra?:Row)=>out.push({id:group+':'+title+':'+(seq++),group,title,subtitle,icon,action,actions:actions||[],score:q?scoreOf(title,subtitle):0,...extra});
  const memberChildren=(item:Row)=>(s.members as Row[]).map(m=>leaf('交给 '+m.name,isApiReady(m)?'API 已接通，自动执行':'未配置 API，生成任务后手动发送',Bot,()=>{void dispatchAndRun(item.id,[m.id],'请帮助我分析并处理这份内容。').catch((e:any)=>message(e.message));}));
  const itemChildren=(i:Row):Row[]=>[
   leaf('打开详情',kindNames[i.kind]+' · '+projectName(i.projectId),Search,()=>{setPage(i.kind==='todo'?'tasks':i.kind==='file'?'files':'ideas');setDetail(i);}),
   ...(['idea','note'].includes(i.kind)?[leaf('转成待办','保留关联，日期设为今天',CheckCheck,()=>ideaToTodo(i))]:[]),
   ...(i.kind==='todo'?[leaf(i.done?'取消完成':'完成待办',i.done?'恢复为未完成':'标记完成',CheckCheck,()=>complete(i)),...(i.done?[]:[leaf('开始专注','25 分钟专注计时',Play,()=>startFocusFor(i))])]:[]),
   leaf(i.memory?'已在记忆空间':'加入记忆',i.memory?'星点已点亮':'在记忆空间点亮星点',Orbit,()=>addToMemory(i.id)),
   leaf('交给 AI','选择接收这份内容的 AI 员工',Send,undefined,memberChildren(i)),
  ];
  if(!tokens.length){
   for(const r of recentSearches)push('最近搜索',r,'点击填入并搜索',Search,()=>{setPaletteQuery(r);setPaletteIndex(0);});
  }
  for(const i of items.filter(i=>['idea','note'].includes(i.kind)&&match(i.title,i.body,i.tags,projectName(i.projectId))))push('想法与笔记',i.title,(kindNames[i.kind]+' · '+projectName(i.projectId)+(i.tags?' · '+i.tags:'')),Lightbulb,()=>{setPage('ideas');setDetail(i);},[{label:'转待办',fn:()=>ideaToTodo(i)},{label:i.memory?'已在记忆':'加入记忆',fn:()=>addToMemory(i.id)}],{children:itemChildren(i)});
  for(const i of items.filter(i=>i.kind==='todo'&&match(i.title,i.body,i.tags,projectName(i.projectId))))push('待办',i.title,((i.done?'已完成':'未完成')+(i.date?' · '+i.date:'')+' · '+projectName(i.projectId)),CheckCheck,()=>{setPage('tasks');setDetail(i);},[...(i.done?[]:[{label:'完成',fn:()=>complete(i)},{label:'专注',fn:()=>startFocusFor(i)}]),{label:i.memory?'已在记忆':'加入记忆',fn:()=>addToMemory(i.id)}],{children:itemChildren(i)});
  for(const i of items.filter(i=>i.kind==='file'&&match(i.title,i.body,i.tags,i.path)))push('素材',i.title,(i.path||'素材收件箱'),Paperclip,()=>{setPage('files');setDetail(i);},[{label:i.memory?'已在记忆':'加入记忆',fn:()=>addToMemory(i.id)}],{children:itemChildren(i)});
  for(const pr of (s.projects as Row[]).filter(pr=>match(pr.title,pr.body)))push('项目',pr.title,(pr.body||'项目')+(pr.date?' · 截止 '+pr.date:''),Folder,()=>{setPage('projects');setDraft({...pr});setModal('project');},[],{children:[
   leaf('打开项目','查看与编辑项目',Folder,()=>{setPage('projects');setDraft({...pr});setModal('project');}),
   leaf('新建待办到此项目','日期设为今天',CheckCheck,()=>{setDraft({kind:'todo',title:'',body:'',projectId:pr.id,tags:'',date:today(),priority:'普通',subtasks:'',repeat:'无',memory:false});setModal('item');}),
   leaf('新建想法到此项目','先记下来再整理',Lightbulb,()=>{setDraft({kind:'idea',title:'',body:'',projectId:pr.id,tags:'',date:'',priority:'普通',subtasks:'',repeat:'无',memory:false});setModal('item');}),
  ]});
  for(const r of (s.runs as Row[]).filter(r=>match(r.title,r.instruction,r.input,r.result,memberName(r.memberId))))push('AI 任务',r.title,(memberName(r.memberId)+' · '+statusNames[r.status]),Bot,()=>{setPage('console');openRun(r);},[],{children:[
   leaf('打开 AI 任务','查看说明、结果与审核',Bot,()=>{setPage('console');openRun(r);}),
   leaf('前往 AI 团队','全部 AI 任务',PanelLeft,()=>setPage('console')),
  ]});
  for(const a of (s.achievements as Row[]).filter(a=>match(achievementByKey(a.key)?.title||a.title)))push('成就',achievementByKey(a.key)?.title||a.title,'已解锁 · '+dateLabel(a.date),Trophy,()=>setPage('achievements'));
  for(const [id,label,Icon] of pages)if(match(label,id))push('页面跳转','前往'+label,id==='console'?'AI 空间':'个人空间页面',Icon,()=>setPage(id));
  if(match('原生应用','native workspace'))push('页面跳转','前往原生应用','AI 团队 · 手动交接',PanelLeft,()=>setPage('workspace'));
  if(match('动效台','motion lab'))push('工具','打开动效台','动效设计台（开发服务）',Sparkles,()=>void openMotionLab());
  const actions:[string,string,any,()=>void][]=[['新建想法','随手记一条想法',Lightbulb,()=>openNew('idea')],['新建待办','添加一条待办',CheckCheck,()=>openNew('todo')],['新建笔记','记录一段文字',Lightbulb,()=>openNew('note')],['新建项目','创建一个项目',Folder,()=>{setDraft({title:'',body:'',date:''});setModal('project');}],['导入素材','从本机选择文件关联',Paperclip,()=>importFiles()]];
  for(const [t,sub,Icon,fn] of actions)if(match(t,sub))push('新建动作',t,sub,Icon,fn);
  if(q){
   const ready=readyMembers(s.members,isApiReady);
   push('问 AI','问 AI：「'+q+'」',ready.length?'发送给 '+ready.map((m:Row)=>m.name).join(' / ')+'，答案在本面板展示':'尚未配置 API，点开看如何配置',Bot,()=>{void askAi(q);},[],{keepOpen:true,children:ready.length
    ?ready.map((m:Row)=>leaf('问 '+m.name,(m.api?.model||'已配置 API')+' · 答案在本面板展示',Bot,()=>{void askAi(q,m.id);},undefined,true))
    :[leaf('去设置配置 AI','设置 → AI 成员与接入，填接口地址、模型和 API Key',Settings,()=>setPage('settings'))]});
  }
  const order=['最近搜索','想法与笔记','待办','素材','项目','AI 任务','成就','页面跳转','新建动作','问 AI'];
  const sorted=out.sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group)||(b.score||0)-(a.score||0));
  const limited=sorted.slice(0,60);
  if(sorted.length>60)limited.push({id:'more',group:'',title:'还有 '+(sorted.length-60)+' 条结果，输入更具体的关键词缩小范围',subtitle:'支持拼音全拼 / 首字母搜索',icon:Search,actions:[],score:-1});
  return limited;
 },[s,paletteOpen,paletteQuery,items,recentSearches,space]);
 useEffect(()=>{setPaletteIndex(0);setPaletteStack([]);setAsk(null);},[paletteQuery,paletteOpen]);
 const currentEntries:Row[]=ask?[]:(paletteStack.length?paletteStack[paletteStack.length-1].entries:paletteEntries);
 const askReady:Row[]=s?readyMembers(s.members,isApiReady):[];
 function closePalette(){setPaletteOpen(false);setPaletteStack([]);setAsk(null);setPaletteIndex(0);}
 function pushPalette(entry:Row,fromIndex=paletteIndex){if(!entry.children?.length)return;setPaletteStack([...paletteStack,{title:entry.title,entries:entry.children,parentIndex:fromIndex}]);setPaletteIndex(0);}
 function popPalette(){if(ask){setAsk(null);return;}const top=paletteStack[paletteStack.length-1];if(!top)return;setPaletteStack(paletteStack.slice(0,-1));setPaletteIndex(top.parentIndex||0);}
 function choosePalette(entry:Row){
  if(!entry||entry.id==='more'||(!entry.action&&!entry.children?.length))return; // 「还有 N 条」只是提示行
  const q=paletteQuery.trim();
  if(entry.group==='最近搜索'){entry.action();return;}
  if(entry.children?.length&&!entry.action){pushPalette(entry);return;}
  if(q){const next=[q,...recentSearches.filter(x=>x!==q)].slice(0,8);setRecentSearches(next);try{localStorage.setItem('ideadrop-recent-searches',JSON.stringify(next));}catch{}}
  if(entry.keepOpen){entry.action();return;}
  closePalette();entry.action();
 }
 async function askAi(q:string,memberId=''){
  if(!q||!stateRef.current)return;
  const member=pickAskMember(stateRef.current.members,isApiReady,memberId);
  if(!member){setAsk({query:q,status:'unconfigured',saved:{}});return;}
  setAsk({query:q,memberId:member.id,status:'loading',saved:{}});
  try{
   const itemId=uid(),now=new Date().toISOString(),base=structuredClone(stateRef.current);
   base.items.push({id:itemId,kind:'idea',title:q.slice(0,80),body:q,projectId:'',tags:'Ctrl+K 问AI',date:'',priority:'普通',subtasks:'',repeat:'无',memory:false,created:now,updated:now});
   const before=new Set(base.runs.map((r:Row)=>r.id));
   await commit(dispatchTask(base,itemId,[member.id],'请直接、简洁地回答下面这个问题；如果和我的工作台内容有关，给出可执行的下一步。'));
   const run=stateRef.current.runs.find((r:Row)=>!before.has(r.id));
   const answer=run?await executeRun(run):null;
   setAsk((a:any)=>{
    if(!a||a.query!==q||a.memberId!==member.id)return a; // 已返回/改了查询就不复活答案页
    if(answer)return {...a,status:'done',answer,runId:run.id,sourceId:itemId};
    const err=stateRef.current.runs.find((r:Row)=>r.id===run?.id)?.error;
    return {...a,status:'error',error:err||'AI 执行失败，可在 AI 团队重试',runId:run?.id,sourceId:itemId};
   });
  }catch(e:any){setAsk((a:any)=>a&&a.query===q?{...a,status:'error',error:e.message,saved:a.saved||{}}:a);}
 }
 function saveAnswer(kind:string){
  if(!ask?.answer||ask.saved?.[kind])return;
  const id=uid(),now=new Date().toISOString(),payload=answerItemPayload(kind,ask.query,ask.answer,today());
  update(n=>{
   n.items.push({id,...payload,created:now,updated:now,sourceRunId:ask.runId||'',sourceItemId:ask.sourceId||''});
   if(ask.sourceId)n.relations.push({id:uid(),from:ask.sourceId,to:id,label:kind==='todo'?'AI 回答建待办':kind==='memory'?'AI 回答加入记忆':'AI 回答存想法'});
   n.events.push({id:uid(),title:(kind==='todo'?'AI 回答建待办：':kind==='memory'?'AI 回答加入记忆：':'AI 回答存为想法：')+payload.title,type:'ai-answer',date:now,sourceId:id});
  });
  setAsk((a:any)=>a?{...a,saved:{...a.saved,[kind]:true}}:a);
  message(kind==='todo'?'已建为今日待办':kind==='memory'?'已加入记忆空间，星点点亮':'已存为想法');
 }
 const highlight=(text:string)=>highlightText(text,paletteQuery);
 const restoreModal=restoreReview&&<div className="overlay" role="dialog" aria-modal="true" aria-label="恢复备份授权确认"><div className="modal restore-review">
   <h2>恢复备份：逐项确认授权</h2>
   <p>恢复将替换当前工作台数据，备份不含 API Key。以下文件路径、启动程序与接口域名<b>默认全部不授权</b>，逐项勾选后才会保留；未授权项会被移除，记录本身保留。</p>
   {!restoreReview.risks.length&&<p className="muted">这份备份不含需要授权的路径或接口域名。</p>}
   <div className="restore-risk-list">{restoreReview.risks.map((risk:Row)=><label key={risk.id} className={'restore-risk'+(risk.safe?'':' unsafe')}>
     <input type="checkbox" disabled={!risk.safe} checked={restoreReview.approved.includes(risk.id)}
       onChange={e=>setRestoreReview((r:any)=>({...r,approved:e.target.checked?[...r.approved,risk.id]:r.approved.filter((id:string)=>id!==risk.id)}))}/>
     <span><strong>{risk.label}</strong><code>{risk.value}</code>{!risk.safe&&<small>不安全（相对路径/路径穿越/网络路径等），已拒绝授权</small>}</span>
   </label>)}</div>
   <div className="row restore-actions">
     <button onClick={()=>{restoreResolve.current?.(null);setRestoreReview(null);}}>取消恢复</button>
     <button onClick={()=>{restoreResolve.current?.(new Set());setRestoreReview(null);}}>全部不授权，恢复</button>
     <button className="primary" onClick={()=>{restoreResolve.current?.(new Set(restoreReview.approved));setRestoreReview(null);}}>按所选授权恢复（{restoreReview.approved.length} 项）</button>
   </div>
  </div></div>;
 if(!s)return error?<div className="loading"><Orbit size={40}/><h2>本地数据需要处理</h2><p>{error}</p><RecoveryActions onRestore={doRestore}/>{restoreModal}</div>:<Skeleton variant="shell" label="正在打开你的工作台"/>;
 const title=pages.find(p=>p[0]===page)?.[1]||'今日';
 return <MotionConfig reducedMotion={reduceMotion?'always':'user'}><ReducedMotionProvider reduced={reduceMotion}><div onClickCapture={captureCreation} className={'app nav-'+s.settings.nav+' theme-'+(s.settings.theme||'light')+' accent-'+(s.settings.accent||'default')+(reduceMotion?' reduced':'')+(themeSwitching?' theme-switching':'')+(charmFocus?' charm-focusing':'')}>
  <SpaceBar space={space} intentSpace={navigationIntent?.space} onSwitch={switchSpace} saving={saving} failed={!!error} onSettings={()=>setPage('settings')}/>
  <SpaceSidebar mode={s.settings.nav} reduced={reduceMotion} counts={{tasks:items.filter(i=>i.kind==='todo'&&!i.done).length,console:s.runs.filter((r:Row)=>r.status==='review').length}} space={space} page={navigationIntent?.space===space?navigationIntent.page:page} pages={pages} onNavigate={setPage} onMotionLab={()=>void openMotionLab()} onToggle={()=>setting('nav',s.settings.nav==='side'?'top':'side')}/>
  <main><header><div className="breadcrumb">{space==='ai'?'AI 空间':'个人空间'} <ChevronRight size={13}/> {title}</div><div className="header-actions"><span className="search-slot"><label className="search"><span className="search-icon"><Search size={15}/></span><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQuery('');}} placeholder="搜索你的内容" aria-label="搜索你的内容（原地过滤）"/>{query?<button type="button" className="search-clear" aria-label="清除搜索" title="清除搜索" onClick={()=>setQuery('')}><X size={13}/></button>:<button type="button" className="search-kbd" aria-label="打开命令面板" title="命令面板 Ctrl+K" onClick={()=>{update(n=>{n.settings.paletteOpens=(n.settings.paletteOpens||0)+1;}).catch(()=>{});setPaletteQuery(query);setPaletteOpen(true);}}>Ctrl K</button>}</label></span>{s.settings.sync?.pending&&<button type="button" className="icon sync-pending-btn" title="同步待处理，点开审查"
   aria-label="同步待处理，打开冲突审查" onClick={()=>void openSyncReview()}><span aria-hidden="true">!</span></button>}
  {notificationBell()}<button type="button" className="icon theme-toggle" title={s.settings.theme==='dark'?'切换浅色':'切换深色'} aria-label={s.settings.theme==='dark'?'切换浅色主题':'切换深色主题'} onClick={()=>setting('theme',s.settings.theme==='dark'?'light':'dark')}>{s.settings.theme==='dark'?<Sun size={17}/>:<Moon size={17}/>}</button><button className="primary" onClick={()=>openNew('idea')}><Plus size={16}/> 随手记</button></div></header>
  {query.trim()&&(()=>{const scope=searchScope(page);return <div className={'filter-banner '+(filtered.length?'':'no-result')} role="status"><Search size={14}/>{filtered.length?<span>正在过滤「<strong>{query.trim()}</strong>」· 命中 <AnimatedNumber value={filtered.length}/> 条内容（{scope.note}）</span>:<span>没有找到「<strong>{query.trim()}</strong>」相关内容{scope.filters?'，当前页已被过滤为空':'（本页不按搜索过滤）'}</span>}<button onClick={()=>{setPaletteQuery(query);setPaletteOpen(true);}}>在全部内容中搜索</button><button className="filter-clear" onClick={()=>setQuery('')}><X size={13}/>清除过滤</button></div>;})()}
  <div ref={contentSurface} className="page-content" data-page={page}>
  <div className="page-heading"><div><p>{new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'})}</p><h1>{page==='home'?(()=>{const h=new Date().getHours();return h<5?'夜深了。':h<11?'早上好。':h<14?'中午好。':h<18?'下午好。':'晚上好。';})():title}</h1></div>{page==='home'&&<div className="page-heading-side">{achievementCharms()}<button title={editLayout?'完成首页布局编辑':'编辑首页布局：拖动、隐藏或调整下方卡片'} onClick={()=>setEditLayout(!editLayout)}>{editLayout?<Check size={15}/>:<Grip size={15}/>} {editLayout?'完成布局':'编辑布局'}</button></div>}</div>
  {page==='console'&&<SlideCapsules className="ai-team-tabs segmented" activeKey={aiTab} role="tablist" ariaLabel="AI 团队页签">{AI_TEAM_TABS.map(tab=><button key={tab.id} role="tab" aria-selected={aiTab===tab.id} className={aiTab===tab.id?'active':''} onClick={()=>setAiTab(tab.id as 'tasks'|'native')}>{tab.label}</button>)}</SlideCapsules>}
  {page==='console'&&aiTab==='tasks'&&<section key="ai-tasks" className="ai-task-section content-swap"><div className="ai-task-heading"><h2>团队任务</h2><button className="subtle" onClick={()=>goSettings('ai')}><Bot size={15}/> AI 成员与接入设置 <ArrowUpRight size={14}/></button></div>{taskView()}</section>}
  {page==='console'&&aiTab==='native'&&nativeApps()}
  <div key="ai-host" className="ai-persistent-host" hidden={page!=='console'||aiTab!=='tasks'}><details className="ai-module-wall" open><summary><span>成员、素材与最近想法</span><small>派活输入、成员工牌、素材收件箱</small></summary><AIWorkspace state={s} route={page} reduced={s.settings.reduced} onLaunch={launch} onImport={()=>importFiles()} onSelect={setDetail} onExpand={()=>setAiTab('native')} onCreate={()=>openNew('idea')} onRetry={r=>void executeRun(r)} executing={executing} onDispatch={async(memberId,body)=>{const n=structuredClone(stateRef.current),id=uid();n.items.push({id,title:body.trim().slice(0,48),body,kind:'idea',created:new Date().toISOString()});await dispatchAndRun(id,[memberId],'请帮助我分析并处理这份内容。',n);}}/></details></div>
  {error&&<div className="error-banner">{error}<button onClick={()=>{commit(s).then(()=>setError(''));}}>重试保存</button></div>}
  {!online&&<div className="offline-banner" role="status"><AlertTriangle size={15}/>当前离线：本地记录照常保存，交给 AI 执行需等网络恢复。</div>}
  {page==='home'&&home()}
  {page==='tasks'&&<><div className="section-toolbar section-toolbar-end todo-toolbar">
   {todoSelect?<><span className="todo-select-pill">多选 · 已选 {selectedTodos.length}</span>
    <button type="button" onClick={()=>{setTodoSelect(false);setSelectedTodos([]);setBatchPanel('');}}>退出多选</button></>
   :<button type="button" onClick={()=>setTodoSelect(true)}>多选</button>}
   <button className="primary" onClick={()=>openNew('todo')}><Plus size={16}/> 添加待办</button></div>
  <div className="todo-groups">{groupTodos(filtered,todayStr).filter(g=>g.items.length).map(g=>g.id==='done'
   ?<details key={g.id} className="todo-group done-group"><summary><span>已完成</span><span className="count">{g.items.length}</span><small className="fold-hint"/></summary><div className="content-grid todo-grid"><AnimatePresence initial={false} mode="popLayout">{cardList(g.items,'todo-'+g.id,PAGE_SIZES.cards,{sortable:true,selectable:todoSelect,groupId:g.id,groupIds:g.items.map((i:Row)=>i.id)})}</AnimatePresence></div></details>
   :<section key={g.id} className={'todo-group group-'+g.id} aria-label={g.label+'待办'}><h2 className="todo-group-title">{g.label}<span className="count">{g.items.length}</span>{g.id==='overdue'&&<small>先处理这些</small>}{g.id==='unscheduled'&&<small>还没定日期</small>}</h2><div className="content-grid todo-grid"><AnimatePresence initial={false} mode="popLayout">{cardList(g.items,'todo-'+g.id,PAGE_SIZES.cards,{sortable:true,selectable:todoSelect,groupId:g.id,groupIds:g.items.map((i:Row)=>i.id)})}</AnimatePresence></div></section>)}</div>
  {!filtered.some(i=>i.kind==='todo')&&empty('这里还是空的，写下第一条吧。',()=>openNew('todo'))}</>}
  {page==='ideas'&&<><div className="section-toolbar section-toolbar-end"><button className="primary" onClick={()=>openNew('idea')}><Plus size={16}/> 记录想法</button></div>
  {(()=>{const counts=ideaNoteCounts(filtered);const visible=filterIdeasNotes(filtered,ideaFilter,ideaTag);const tagCounts=ideaTagCounts(filtered,ideaFilter);return <>
   <SlideCapsules className="filter-capsules" activeKey={ideaFilter} role="tablist" ariaLabel="想法与笔记筛选">{([['all','全部'],['idea','想法'],['note','笔记']] as const).map(([id,label])=><button key={id} type="button" role="tab" aria-selected={ideaFilter===id} className={ideaFilter===id?'active':''} onClick={()=>setIdeaFilter(id)}>{id==='idea'?<Lightbulb size={14}/>:id==='note'?<NotebookText size={14}/>:null}{label}<span className="count">{counts[id]}</span></button>)}</SlideCapsules>
   {tagCounts.length>0&&<div className="idea-tag-row" role="group" aria-label="按标签筛选"><button type="button" className={'tag-filter-chip'+(!ideaTag?' is-active':'')} aria-pressed={!ideaTag} onClick={()=>setIdeaTag('')}>全部标签</button>{tagCounts.map(({tag,count})=><button type="button" key={tag} className={'tag-filter-chip'+(ideaTag===tag?' is-active':'')} aria-pressed={ideaTag===tag} onClick={()=>setIdeaTag(ideaTag===tag?'':tag)}><Tag size={11}/>{tag}<span className="count">{count}</span></button>)}</div>}
   <div key={ideaFilter+ideaTag} className="content-grid content-swap"><AnimatePresence initial={false} mode="popLayout">{cardList(visible,'ideas-'+ideaFilter)}</AnimatePresence></div>
   {!counts.all&&empty('这里还是空的，写下第一条吧。',()=>openNew('idea'))}
   {!!counts.all&&!visible.length&&<div className="empty"><span className="empty-mark">＋</span><p>{ideaTag?'标签「'+ideaTag+'」下没有内容。':ideaFilter==='note'?'还没有笔记。':'还没有想法。'}</p><button className="subtle" onClick={()=>openNew(ideaFilter==='note'?'note':'idea')}>{ideaFilter==='note'?'记录笔记':'记录想法'}<ArrowUpRight size={14}/></button></div>}
  </>;})()}</>}
  {page==='projects'&&<><div className="section-toolbar section-toolbar-end"><button className="primary" onClick={()=>{setDraft({title:'',body:'',date:''});setModal('project');}}><Plus size={16}/>创建项目</button></div>{(()=>{const visibleProjects=query.trim()?s.projects.filter((pr:Row)=>matchScore(query,[{text:pr.title,weight:3},{text:pr.body||'',weight:1}])>=0||items.some(i=>itemInProject(i,pr.id)&&matchScore(query,[{text:i.title,weight:3},{text:i.tags||'',weight:2},{text:i.body||'',weight:1}])>=0)):s.projects;const {active,archived}=partitionProjects(visibleProjects);const projectCard=(p:Row)=>{const agg=projectAgg.get(p.id)||{content:0,todos:0,done:0,focusSec:0,runs:0};const done=agg.done;const pct=agg.todos?Math.round(done/agg.todos*100):0;const focusMin=focusMinutes(agg.focusSec);const aiRuns=agg.runs;const contentCount=agg.content;const projectItems=itemsByProject.get(p.id)||[];return <section className={'panel '+(p.archived?'project-archived':'')} key={p.id} onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,id=>update(n=>{const it=n.items.find((i:Row)=>i.id===id);if(it){it.projectId=p.id;it.projectIds=[...new Set([...(it.projectIds||[]),p.id])];}}))}><div className="card-heading"><Folder size={22}/><span className="pill">{p.archived?'已归档':<AnimatedNumber value={pct} suffix="%"/>}</span><span className="project-card-actions"><button className="icon muted" title={'编辑项目：'+p.title} aria-label={'编辑项目：'+p.title} onClick={()=>{setDraft({...p});setModal('project');}}><Pencil size={14}/></button><button className="icon muted" title={(p.archived?'取消归档：':'归档项目：')+p.title} aria-label={(p.archived?'取消归档：':'归档项目：')+p.title} onClick={()=>{commit(setProjectArchived(stateRef.current,p.id,!p.archived));message(p.archived?'已取消归档':'已归档，可在下方「已归档项目」找回');}}>{p.archived?<ArchiveRestore size={14}/>:<Archive size={14}/>}</button><button className="icon muted danger" title={'删除项目：'+p.title} aria-label={'删除项目：'+p.title} onClick={()=>setConfirmDelete({kind:'project',id:p.id,title:p.title,count:contentCount})}><Trash2 size={14}/></button></span></div><h2 title={p.title}>{p.title}</h2><p>{p.body}</p><small>{p.date&&'截止 '+p.date} · 内容 <AnimatedNumber value={contentCount}/> 条 · 待办 <AnimatedNumber value={done}/>/{agg.todos} · 专注 <AnimatedNumber value={focusMin}/> 分钟 · AI 任务 <AnimatedNumber value={aiRuns}/></small><div className="project-progress" role="progressbar" aria-valuenow={pct} aria-valuemax={100} aria-label={p.title+'完成进度'}><motion.span initial={{scaleX:0}} animate={{scaleX:pct/100}} transition={{duration:feelReduced?0:mt.dur.slow,ease:mt.ease.out}}/></div>{pct===100&&!p.archived&&<div className="project-complete"><strong>项目完成！</strong><div className="row"><button className="primary" onClick={()=>{update(n=>{const pr=n.projects.find((x:Row)=>x.id===p.id);pr.archived=true;pr.archivedAt=new Date().toISOString();for(const i of n.items)if(itemInProject(i,p.id))i.memory=true;n.events.push({id:uid(),title:'项目完成归档：'+p.title,type:'project',date:new Date().toISOString()});});setCelebrate(p);}}>归档并整项目加入记忆</button></div></div>}{p.archived&&<button className="subtle" onClick={()=>{commit(setProjectArchived(stateRef.current,p.id,false));message('已取消归档');}}>取消归档</button>}<AnimatePresence initial={false} mode="popLayout">{cardList(query.trim()?projectItems.filter(i=>filteredIds.has(i.id)):projectItems,'project-'+p.id,PAGE_SIZES.projectCards)}</AnimatePresence></section>;;};return <><div className="content-grid"><PagedList key="projects-active" list={active} pageSize={PAGE_SIZES.projects} query={query} reduced={feelReduced} resetKey={'projects:'+query} render={(p:Row)=>projectCard(p)}/></div>{!active.length&&archived.length>0&&<p className="muted archived-empty-note">没有进行中的项目，已归档的在下方。</p>}{archived.length>0&&<details className="archived-projects"><summary><span>已归档项目</span><span className="count">{archived.length}</span><small className="fold-hint"/></summary><div className="content-grid"><PagedList key="projects-archived" list={archived} pageSize={PAGE_SIZES.projects} query={query} reduced={feelReduced} resetKey={'projects-archived:'+query} render={(p:Row)=>projectCard(p)}/></div></details>}</>;})()}{!s.projects.length&&empty('还没有项目。可以从一个小目标开始。',()=>{setDraft({title:'',body:'',date:''});setModal('project');},'创建项目')}{!!s.projects.length&&query.trim()&&!s.projects.some((pr:Row)=>matchScore(query,[{text:pr.title,weight:3},{text:pr.body||'',weight:1}])>=0||items.some(i=>itemInProject(i,pr.id)&&matchScore(query,[{text:i.title,weight:3},{text:i.tags||'',weight:2},{text:i.body||'',weight:1}])>=0))&&<div className="empty"><span className="empty-mark">＋</span><p>没有匹配「{query.trim()}」的项目。</p><button className="subtle" onClick={()=>setQuery('')}>清除过滤</button></div>}</>}
  {page==='files'&&<>{window.desktop.fileStatus?<div className={'upload-zone'+(uploadOver?' is-dragover':'')} onDragOver={e=>{e.preventDefault();setUploadOver(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setUploadOver(false);}} onDrop={e=>{e.preventDefault();setUploadOver(false);importFiles(e.dataTransfer.files);}}><Upload size={34}/><h2>拖到这里导入</h2><button onClick={()=>importFiles()}>选择本机文件</button><small>只关联原文件，不复制</small></div>:<div className="upload-strip" role="note"><Upload size={15}/><span><strong>导入素材需桌面版</strong> · 浏览器版只能整理、归入已有素材</span></div>}
  {(()=>{const counts=fileInboxCounts(filtered,s.projects);const effFilter=resolveFileFilter(fileFilter,s.projects);const visible=filterFiles(filtered,effFilter,s.projects);const prunedSelected=pruneSelectedFiles(selectedFiles,items);return <>
   <SlideCapsules className="filter-capsules" activeKey={effFilter} role="tablist" ariaLabel="素材筛选">
    {([['all','全部',counts.all],['pending','待整理',counts.pending],['classified','已归类',counts.classified]] as const).map(([id,label,count])=><button key={id} type="button" role="tab" aria-selected={effFilter===id} className={effFilter===id?'active':''} onClick={()=>setFileFilter(id)}>{label}<span className="count">{count}</span></button>)}
    {s.projects.filter((pr:Row)=>filtered.some(i=>i.kind==='file'&&itemInProject(i,pr.id))).map((pr:Row)=><button key={pr.id} type="button" role="tab" aria-selected={effFilter==='project:'+pr.id} className={effFilter==='project:'+pr.id?'active':''} onClick={()=>setFileFilter('project:'+pr.id)}><Folder size={14}/>{pr.title}<span className="count">{filtered.filter(i=>i.kind==='file'&&itemInProject(i,pr.id)).length}</span></button>)}
   </SlideCapsules>
   {counts.pending>0&&effFilter==='all'&&<p className="muted inbox-hint">有 {counts.pending} 个素材还没归入项目：勾选卡片后可批量归类。</p>}
   {!window.desktop.fileStatus&&counts.all>0&&<p className="muted inbox-hint">浏览器版无法检测原文件是否还在，断链标记与图片预览需桌面版。</p>}
   {prunedSelected.length>0&&<div className="bulk-bar" role="region" aria-label="批量归类"><span>已选 {prunedSelected.length} 个素材</span><select aria-label="归入项目" value={bulkProject} onChange={e=>setBulkProject(e.target.value)}><option value="">待整理（不归项目）</option>{s.projects.map((pr:Row)=><option key={pr.id} value={pr.id}>{pr.title}</option>)}</select><button className="primary" onClick={()=>void bulkAssignFiles()}><FolderInput size={15}/> 归入所选</button><button onClick={()=>setSelectedFiles([])}>取消选择</button></div>}
   <div key={effFilter} className="content-grid content-swap"><AnimatePresence initial={false} mode="popLayout">{cardList(visible,'files-'+effFilter)}</AnimatePresence></div>
   {!counts.all&&(window.desktop.fileStatus?empty('还没有素材。拖入或选择本机文件，先收进收件箱再整理。',()=>importFiles(),'选择本机文件'):empty('还没有素材。导入本机文件需桌面版，浏览器版只能整理已有素材。'))}
   {!!counts.all&&!visible.length&&<p className="muted">这个筛选下没有素材。</p>}
  </>;})()}</>}
  {page==='calendar'&&timeline()}
  {page==='memory'&&memoryReturn&&<div className="memory-return-bar"><button type="button" onClick={()=>setPage('calendar')}><ChevronRight size={14} className="memory-return-icon"/>返回时间线</button><span>记忆空间视图保持你的偏好</span></div>}
  {page==='memory'&&<Suspense fallback={<Skeleton variant="scene" label="正在打开记忆空间"/>}><Memory bgTint={s.settings.universeBg==='violet'?'#8d7fb0':s.settings.universeBg==='crimson'?'#a87f7f':'#7d828c'} items={memoryItems} achievements={s.achievements} projects={s.projects} mode={s.settings.memory} relations={s.relations} onSelect={setDetail} reduced={reduceMotion} focus={memoryFocus} onMode={mode=>{setting('memory',mode).catch(()=>{});}} onCreate={()=>{openNew('note');setDraft(v=>({...v,memory:true}));}} onDispatch={id=>prepare(id)} onRemember={async id=>{await commit(rememberItem(stateRef.current,id));setDrag('');setTargets([]);}} onEdit={openEdit} onRemoveMemory={async id=>{await update(n=>{const i=n.items.find((x:Row)=>x.id===id);if(i)i.memory=false;});message('已移出记忆空间');}}/></Suspense>}
  {page==='achievements'&&<>{(()=>{const unlockedRarity=new Set((s.achievements||[]).map((a:Row)=>achievementByKey(a.key)?.rarity));const rewards:[string,string,string,string,string][]=[['accent','amethyst','紫晶主题色','epic','史诗'],['petSkin','nebula','星云陪伴球皮肤','epic','史诗'],['universeBg','violet','紫罗兰星云背景','epic','史诗'],['accent','crimson','红曜主题色','legendary','罕见'],['petSkin','crimson','红曜陪伴球皮肤','legendary','罕见'],['universeBg','crimson','红曜星云背景','legendary','罕见']];return <details className="panel wide reward-panel"><summary className="reward-summary"><h2>成就奖励</h2><span className="pill">史诗 / 罕见解锁外观</span><small className="fold-hint"/></summary><div className="reward-row"><button className={(!s.settings.accent||s.settings.accent==='default')?'active':''} onClick={()=>update(n=>{n.settings.accent='default';n.settings.petSkin='default';n.settings.universeBg='carina';})}>默认外观</button>{rewards.map(([key,value,label,need,needName])=>{const ok=unlockedRarity.has(need);const active=s.settings[key]===value;return <button key={key+value} disabled={!ok} className={active?'active':''} title={ok?'应用奖励':'解锁任意'+needName+'成就后可用'} onClick={()=>setting(key,value)}>{ok?label:<><Lock size={13}/> {label}（{needName}）</>}</button>;})}</div></details>;})()}<AchievementWall state={s} onJump={(pageId:string)=>setPage(pageId)} onToggleFeatured={key=>update(n=>{const list:string[]=n.settings.featuredAchievements||[];n.settings.featuredAchievements=list.includes(key)?list.filter(k=>k!==key):[...list,key].slice(-4);})}/></>}
  {page==='settings'&&settings()}
  </div>
  <footer>IdeaDrop <span>本地工作空间</span></footer></main>
  {s.settings.pet&&petOpen&&!drag&&<><button type="button" className="pet-backdrop" aria-label="关闭快捷面板" onClick={()=>{setPetOpen(false);setPetFocusOpen(false);}}/>
  <div className={'pet-dock'+(petFocusOpen?' has-focus':'')}>
   {petFocusOpen&&<PetFocusCard session={focusSession} plannedMin={normalizeFocusMinutes(s.settings.focusMinutes)}
     taskTitle={items.find(i=>i.id===focusSession?.taskId)?.title||'自由专注'}
     onToggle={()=>{if(!focusSession)setFocusSession(createFocusSession(focusChoice,focusDurationSec(s.settings.focusMinutes)));else if(focusSession.running)setFocusSession(pauseFocus(focusSession));else setFocusSession(resumeFocus(focusSession));}}
     onFinish={()=>{finishFocus();}}
     onClose={()=>setPetFocusOpen(false)}/>}
   <div className="pet-panel" role="dialog" aria-label="陪伴球快捷面板"><span className="pet-panel-arrow" aria-hidden="true"/>
    <button type="button" onClick={()=>{setPetOpen(false);setPetFocusOpen(false);openNew('idea');}}><NotebookText size={17}/><span>随手记</span></button>
    <button type="button" className={'pet-focus-entry'+(petFocusOpen?' is-active':'')} aria-expanded={petFocusOpen} onClick={()=>{setPetFocusOpen(true);if(!focusSession)setFocusSession(createFocusSession(focusChoice,focusDurationSec(s.settings.focusMinutes)));else if(!focusSession.running)setFocusSession(resumeFocus(focusSession));}}><Play size={17}/><span>开始专注<small>{focusSession?(focusSession.running?'专注中':'已暂停 · 继续'):normalizeFocusMinutes(s.settings.focusMinutes)+' 分钟'}</small></span></button>
    <button type="button" onClick={()=>{setPetOpen(false);setPetFocusOpen(false);setPage('home');}}><Home size={17}/><span>今日</span></button>
    <button type="button" onClick={()=>{setPetOpen(false);setPetFocusOpen(false);setNotifView('dropdown');}}><Bell size={17}/><span>通知</span>{petUnread>0&&<em className="pet-panel-unread"><i aria-hidden="true">!</i>{petUnread}</em>}</button>
   </div>
  </div></>}
  {s.settings.pet&&(()=>{const pet=petState({unread:petUnread,focus:!!focusSession,celebrating:!!petCelebrate,alerting:!!petAlert,idle:petIdle&&!petOpen,actions:s.settings.petActions!==false,reduced:reduceMotion});
  return <button aria-hidden={!!drag} tabIndex={drag?-1:undefined} data-pet-state={pet.state} className={'floating-pet pet-skin-'+(s.settings.petSkin||'default')+(drag?' is-companion':'')+(petOpen?' is-open':'')} title="快捷面板" aria-label={'打开陪伴球快捷面板'+(petUnread?'，'+petUnread+' 条未读通知':'')} aria-expanded={petOpen} onClick={()=>{setPetOpen(v=>!v);setPetFocusOpen(false);}}>
   <span className="pet-wrap">{focusSession&&<PetRing session={focusSession}/>}
    <Pet color={s.settings.petSkin==='nebula'?'#b79ced':s.settings.petSkin==='crimson'?'#e88a8a':(s.settings.petColor==='#adcdff'?'#dfe89a':s.settings.petColor)}/>
    {pet.state==='celebrate'&&<><span className="pet-spark s1" aria-hidden="true">✦</span><span className="pet-spark s2" aria-hidden="true">✦</span></>}
    {pet.state==='sleep'&&<span className="pet-zzz" aria-hidden="true">zZ</span>}
    {pet.bang&&<span className="pet-bang" aria-hidden="true">!</span>}
   </span></button>;})()}
  <AnimatePresence>{(drag||dispatchId)&&<motion.div key="drop-dock" className={'drop-dock '+(dispatchId?'selecting':'')} initial={feelReduced?{opacity:0,x:'-50%'}:{opacity:0,x:'-50%',y:16}} animate={{opacity:1,x:'-50%',y:0}} exit={feelReduced?{opacity:0,x:'-50%'}:{opacity:0,x:'-50%',y:12}} transition={{duration:feelReduced?0:mt.dur.base,ease:mt.ease.out}}><div className="dock-label">{drag?'拖到球体交给 AI · Ctrl / Shift 经过多个球体':'选择接收这份内容的 AI'}</div>{dispatchId&&(()=>{const dup=duplicateDispatches(s,dispatchId,targets);const st=aiStatusOfItem(s,dispatchId);return st?.active?<p className="dock-dup-warning" role="alert">这条内容{st.label}（进行中 {st.active} 个）{dup.length?'；所选成员已有进行中任务，再派会重复':''}</p>:null;})()}<div className="pet-row">{s.members.map((m:Row)=><button key={m.id} className={'pet-target '+(targets.includes(m.id)?'chosen':'')} onDragOver={e=>{e.preventDefault();if((e.ctrlKey||e.shiftKey)&&!targets.includes(m.id))setTargets(v=>[...v,m.id]);}} onDrop={e=>drop(e,id=>prepare(id,[...new Set([...targets,m.id])]))} onClick={()=>setTargets(v=>v.includes(m.id)?v.filter(id=>id!==m.id):[...v,m.id])}><Pet color={m.color}/><span>{m.name}</span>{targets.includes(m.id)&&<Check size={15}/>}</button>)}</div>{dispatchId&&<><textarea value={instruction} onChange={e=>setInstruction(e.target.value)} aria-label="共用处理要求"/><div className="row"><button onClick={()=>setDispatchId('')}>取消</button><span className="muted dock-estimate">粗估约 {formatTokens(estimateTokens(instruction+(items.find(i=>i.id===dispatchId)?.body||'')))} token{estimateTokens(instruction+(items.find(i=>i.id===dispatchId)?.body||''))>AI_LIMITS.estimateWarn?'，内容较长请确认':''}</span><button className="primary" disabled={!targets.length} onClick={doDispatch}>交给 {targets.length} 个 AI <Send size={14}/></button></div></>}</motion.div>}</AnimatePresence>
  {restoreModal}
  <AnimatePresence initial={false}>{detail&&<DialogSurface key="detail" className="modal detail" m07={m07ProductionParameters} reduced={reduceMotion} onDismiss={()=>setDetail(null)}><button type="button" className="close icon btn-icon" aria-label="关闭详情" onClick={()=>setDetail(null)}><X/></button><div className="detail-head"><div className="detail-meta"><span className="detail-kind">{kindNames[detail.kind]}</span><span>{projectName(detail.projectId)}</span>{detail.date&&<span>{detail.date}</span>}{detail.priority&&detail.kind==='todo'&&<span className={'detail-priority p-'+detail.priority}>{detail.priority}</span>}{detail.done&&<span className="detail-done">已完成</span>}{detail.memory&&<span>记忆中</span>}{(()=>{const ai=aiStatusOfItem(s,detail.id);return ai?<button type="button" className={'meta-chip ai-status-chip ai-'+ai.status} title="去 AI 团队查看" onClick={()=>{setDetail(null);setPage('console');}}><Bot size={11}/>{ai.label} · 去查看</button>:null;})()}{(detail.projectIds||[]).length>1&&<span>已归 {(detail.projectIds||[]).length} 个项目</span>}</div><h1>{detail.title}</h1></div><div className="detail-body">{isValidBlocks(detail.blocks)?<BlockView blocks={detail.blocks}/>:<p className="body-text">{detail.body||'还没有详细说明。'}</p>}{detail.subtasks&&<div className="subtask-list">{subtaskLines(detail).map((text:string,index:number)=><label key={index}><input type="checkbox" checked={!!detail.subDone?.[index]} onChange={e=>{const subDone={...detail.subDone,[index]:e.target.checked};update(n=>n.items.find((i:Row)=>i.id===detail.id).subDone=subDone);setDetail({...detail,subDone});}}/>{text}</label>)}</div>}{detail.path&&<><code>{detail.path}</code><div className="row"><button onClick={()=>window.desktop.open(detail.path).catch((e:any)=>message(/需要桌面版/.test(e?.message||'')?'用默认应用打开需桌面版，浏览器版打不开本机文件':'文件可能已移动，请重新关联：'+e.message))}>用默认应用打开</button><button onClick={async()=>{try{const f=await window.desktop.files();if(f[0]){await update(n=>{const it=n.items.find((i:Row)=>i.id===detail.id);it.path=f[0].path;it.size=f[0].size;it.mtime=f[0].mtime;});setDetail({...detail,path:f[0].path,size:f[0].size,mtime:f[0].mtime});message('已重新关联：'+detail.title);}}catch(e:any){message(e?.message||'重新关联失败');}}}>重新关联</button></div></>}</div><div className="detail-relations"><h3>关联内容</h3><div className="relation-list">{s.relations.filter((r:Row)=>r.from===detail.id||r.to===detail.id).map((r:Row)=>{const other=items.find(i=>i.id===(r.from===detail.id?r.to:r.from));return other&&<span className="relation-chip-wrap" key={r.id}><button type="button" className="relation-chip" onClick={()=>setDetail(other)}><span>{r.label}</span>{other.title}</button><button type="button" className="icon muted relation-delete-btn" title={'删除关联：'+other.title} aria-label={'删除关联：'+other.title} onClick={()=>setConfirmDelete({kind:'relation',id:r.id,title:other.title,label:r.label})}><Link2Off size={13}/></button></span>;})}</div><div className="relation-add"><input aria-label="搜索要关联的内容" placeholder="搜索要关联的内容…" value={relQuery} onChange={e=>setRelQuery(e.target.value)}/>{(()=>{const all=items.filter(i=>i.id!==detail.id);const q=relQuery.trim();const matched=q?all.filter(i=>matchScore(q,[{text:i.title,weight:3},{text:i.tags||'',weight:1}])>=0):all;const shown=matched.slice(0,PAGE_SIZES.options);return <><select aria-label="关联另一条内容" value={relTarget} onChange={e=>setRelTarget(e.target.value)}><option value="">选择要关联的内容…</option>{shown.map(i=><option key={i.id} value={i.id}>{kindNames[i.kind]} · {i.title}</option>)}</select>{matched.length>shown.length&&<small className="muted">共 {matched.length} 条候选，下拉显示前 {shown.length} 条，输入关键词缩小范围。</small>}</>;})()}<input aria-label="关系名称" value={relLabel} onChange={e=>setRelLabel(e.target.value)} placeholder="关系"/><button type="button" className="btn-secondary" disabled={!relTarget} onClick={()=>{const label=relLabel.trim()||'参考';update(n=>{if(!n.relations.some((r:Row)=>(r.from===detail.id&&r.to===relTarget)||(r.from===relTarget&&r.to===detail.id)))n.relations.push({id:uid(),from:detail.id,to:relTarget,label});});setRelTarget('');message('已建立关联');}}>建立关联</button></div></div><div className="detail-actions"><button className="btn-primary" onClick={()=>openEdit(detail,{calendar:!!detail.eventType})}>修改</button><button onClick={async()=>{
  const file=singleItemFile(detail,{projectName:projectName(detail.projectId)});
  if(window.desktop.exportFile){const r=await window.desktop.exportFile(file).catch((e:any)=>{message(e.message,{type:'error'});return null;});if(r)message('已导出 Markdown：'+r);}
  else{const url=URL.createObjectURL(new Blob([file.content],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('已下载 Markdown');}
}}>导出 Markdown</button>{['idea','note'].includes(detail.kind)&&<button onClick={()=>{commit(toggleItemPinned(stateRef.current,detail.id));setDetail({...detail,pinned:!detail.pinned});message(detail.pinned?'已取消置顶':'已置顶');}}>{detail.pinned?'取消置顶':'置顶'}</button>}{['idea','note'].includes(detail.kind)&&<button onClick={()=>ideaToTodo(detail)}>{convertedTodoOf(items,detail.id)?'已转待办 · 查看':'转成待办'}</button>}{detail.kind==='todo'&&!detail.done&&<button onClick={()=>{startFocusFor(detail);setDetail(null);}}>开始专注</button>}<button onClick={()=>{prepare(detail.id);setDetail(null);}}>交给 AI</button><button onClick={()=>{update(n=>{const i=n.items.find((i:Row)=>i.id===detail.id);i.memory=!i.memory;});setDetail(null);}}>{detail.memory?'移出记忆':'加入记忆'}</button><button className="danger" onClick={()=>{const id=detail.id,title=detail.title;update(n=>n.items.find((i:Row)=>i.id===id).deleted=new Date().toISOString());setDetail(null);message('已移入回收站：'+title,{actionLabel:'撤销',onAction:()=>update(n=>{const it=n.items.find((i:Row)=>i.id===id);if(it)delete it.deleted;})});}}><Trash2 size={15}/>删除</button></div></DialogSurface>}</AnimatePresence>
  <AnimatePresence initial={false}>{modal&&<DialogSurface key={modal+':'+(modalOrigin?.id||'plain')} className={modal==='item'?'modal capture-modal':'modal'} reduced={reduceMotion} origin={modalOrigin} onDismiss={closeModal}><button type="button" className="close icon btn-icon" aria-label="关闭弹窗" onClick={closeModal}><X/></button>{error&&<p className="form-save-error" role="alert">{error}</p>}
   {modal==='item'&&<form className="capture-form" onSubmit={saveItem}><fieldset disabled={saveFeedback==='saving'||saveFeedback==='success'}>
    <div className="capture-head">{draft.calendarEvent
     ?<SlideCapsules className="capture-kinds calendar-type-capsules" activeKey={draft.eventType||'todo'} role="tablist" ariaLabel="事件类型">{CALENDAR_EVENT_TYPES.map((x:any)=><button type="button" key={x.id} role="tab" aria-selected={(draft.eventType||'todo')===x.id} className={((draft.eventType||'todo')===x.id?'active ':'')+'event-type-btn event-'+x.id} onClick={()=>setDraft({...draft,eventType:x.id,kind:x.id==='todo'?'todo':'note',repeat:x.id==='anniversary'?(draft.repeat==='每年'?'每年':'每年'):(draft.repeat==='每年'?'无':draft.repeat)})}><i aria-hidden="true"/>{x.label}</button>)}</SlideCapsules>
     :<SlideCapsules className="capture-kinds" activeKey={draft.kind} role="tablist" ariaLabel="类型">{Object.entries(kindNames).filter(([id])=>id!=='file'||draft.kind==='file').map(([id,name])=><button type="button" key={id} role="tab" aria-selected={draft.kind===id} className={draft.kind===id?'active':''} onClick={()=>setDraft({...draft,kind:id})}>{name as string}</button>)}</SlideCapsules>}{draft.id&&<span className="capture-editing">编辑中</span>}</div>
    <input autoFocus aria-label="标题" aria-invalid={!!formError} className={'capture-title '+(formError?'field-invalid':'')} placeholder="标题…" value={draft.title||''} onChange={e=>{setDraft({...draft,title:e.target.value});if(e.target.value.trim())setFormError('');}}/>
    {formError&&<span className="field-error" role="alert">{formError}</span>}
    {draft.kind==='file'&&<div className="file-capture-note" role="note"><p className="muted">{draft.path?'已关联文件：'+draft.path:'素材必须关联本机文件，不能只存标题。请选择文件导入，导入后可在素材收件箱整理。'}</p>{!draft.path&&<button type="button" onClick={()=>{setModal(null);void importFiles();}}>选择文件导入素材</button>}</div>}
    {['idea','note'].includes(draft.kind)&&!draft.calendarEvent&&!plainBody
      ?<><Suspense fallback={<Skeleton variant="editor" label="正在加载块编辑器"/>}>
        <BlockEditor key={(draft.id||'new')+'-'+draft.kind} initialBlocks={ensureBlocks(draft)}
          theme={s.settings.theme} onChange={(blocks,markdown)=>setDraft((d:Row)=>({...d,blocks,body:markdown}))}/>
       </Suspense>
       <button type="button" className="subtle" onClick={()=>setPlainBody(true)}>切换为纯文本编辑</button></>
      :<><textarea className="capture-body" aria-label="详细内容" rows={3} placeholder="写下这一刻的想法…" value={draft.body||''} onChange={e=>setDraft({...draft,body:e.target.value,blocks:undefined})}/>
       {['idea','note'].includes(draft.kind)&&!draft.calendarEvent&&<button type="button" className="subtle" onClick={()=>setPlainBody(false)}>切换为块编辑器</button>}</>}
    <div className="capture-quick">
     <GlassDatePicker className="capture-chip" ariaLabel="日期" reduced={reduceMotion} value={draft.date||''} onChange={v=>setDraft({...draft,date:v})}/>
      {draft.calendarEvent&&<label className="capture-chip calendar-time-chip"><CalendarClock size={14}/><input type="time" aria-label="事件时间" value={draft.eventTime||''} onChange={e=>setDraft({...draft,eventTime:e.target.value})}/></label>}
     {draft.kind==='todo'&&<SlideCapsules className="capture-priority" activeKey={draft.priority||'普通'} ariaLabel="优先级">{['普通','重要','紧急'].map(x=><button type="button" key={x} aria-pressed={draft.priority===x} className={(draft.priority===x?'active ':'')+(x==='紧急'?'urgent':x==='重要'?'important':'')} onClick={()=>setDraft({...draft,priority:x})}><Flag size={12}/>{x}</button>)}</SlideCapsules>}
     <button type="button" className={'capture-chip toggle '+(draft.memory?'on':'')} aria-pressed={!!draft.memory} onClick={()=>setDraft({...draft,memory:!draft.memory})}><Orbit size={14}/>加入记忆</button>
    </div>
    <button type="button" className="capture-more" aria-expanded={showAdvanced} onClick={()=>setShowAdvanced(v=>!v)}>{showAdvanced?'收起更多选项':'更多选项'}<ChevronDown size={15} className={showAdvanced?'flip':''}/></button>
    <div className={'capture-advanced '+(showAdvanced?'open':'')} aria-hidden={!showAdvanced}><div className="capture-advanced-inner">
     <label><span><ListChecks size={13}/>子任务（每行一项）</span><textarea rows={2} placeholder="每行一项，回车换行" value={draft.subtasks||''} onChange={e=>setDraft({...draft,subtasks:e.target.value})}/></label>
     <div className="capture-grid">
      <label><span><Folder size={13}/>项目</span><ProjectSelect projects={s.projects} value={draft.projectId} onChange={v=>setDraft({...draft,projectId:v})}/></label>
      <label><span><CalendarDays size={13}/>回忆日期</span><GlassDatePicker ariaLabel="回忆日期" reduced={reduceMotion} value={draft.memoryDate||''} onChange={v=>setDraft({...draft,memoryDate:v})}/></label>
      <label><span><Tag size={13}/>标签</span><input placeholder="" value={draft.tags||''} onChange={e=>setDraft({...draft,tags:e.target.value})}/></label>
      {(draft.kind==='todo'||draft.eventType==='anniversary')&&<label><span><Repeat size={13}/>重复</span><select value={draft.repeat||'无'} onChange={e=>setDraft({...draft,repeat:e.target.value})}>{(draft.eventType==='anniversary'?['无','每年']:['无','每天','每周']).map(x=><option key={x}>{x}</option>)}</select></label>}
     </div>
    </div></div>
    {draft.calendarEvent&&draft.id&&<div className="calendar-delete-row"><button type="button" className="subtle danger" onClick={()=>{const id=draft.id,title=draft.title;setModal(null);update(n=>{const it=n.items.find((i:Row)=>i.id===id);if(it)it.deleted=new Date().toISOString();});message('已删除安排：'+title,{actionLabel:'撤销',duration:5000,onAction:()=>update(n=>{const it=n.items.find((i:Row)=>i.id===id);if(it)delete it.deleted;})});}}><Trash2 size={14}/>删除这个安排</button></div>}
     <div className="capture-foot"><span/><button aria-label={saveFeedback==='saving'?'正在保存':saveFeedback==='success'?'保存成功':saveFeedback==='failed'?'重试保存':'保存内容'} className={'primary btn-primary save-button save-blue '+(saveFeedback==='saving'?'busy':saveFeedback)} type="submit" disabled={saveFeedback==='saving'||saveFeedback==='success'}>{saveFeedback==='saving'?<span className="save-spinner"/>:saveFeedback==='success'?<Check size={19}/>:<>{saveFeedback==='failed'?'重试保存':'保存'}<Check size={16}/></>}</button></div>
   </fieldset>{saveFeedback==='failed'&&<p className="save-explanation">保存失败，内容已保留在此处，可以重试。</p>}</form>}
   {modal==='project'&&<form onSubmit={async e=>{e.preventDefault();if(!requireField(draft.title,'项目名称'))return;await saveDraftRecord('projects',draft);}}><h2>{draft.id?'编辑项目':'新建项目'}</h2><label>项目名称<input autoFocus aria-invalid={!!formError} className={formError?'field-invalid':''} value={draft.title} onChange={e=>{setDraft({...draft,title:e.target.value});if(e.target.value.trim())setFormError('');}}/>{formError&&<span className="field-error" role="alert">{formError}</span>}</label><label>目标、阶段与说明<textarea rows={6} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label><label>截止日期<GlassDatePicker className="gdp-block" ariaLabel="截止日期" reduced={reduceMotion} value={draft.date||''} onChange={v=>setDraft({...draft,date:v})}/></label>{draft.id&&<label className="project-archive-toggle"><span className="project-archive-row"><input type="checkbox" checked={!!draft.archived} onChange={e=>setDraft({...draft,archived:e.target.checked,archivedAt:e.target.checked?new Date().toISOString():undefined})}/>归档这个项目</span><small>归档后收进项目页下方「已归档项目」，随时可取消；不必等进度 100%，也不会自动加入记忆。</small></label>}<button className="primary">保存项目</button></form>}
   {modal==='import'&&<><h2>关联 {draft.records.length} 个文件</h2><p>{draft.records.map((r:Row)=>r.title).join('、')}</p><label>项目<ProjectSelect projects={s.projects} value={draft.projectId} onChange={v=>setDraft({...draft,projectId:v})}/></label><label>标签<input value={draft.tags} onChange={e=>setDraft({...draft,tags:e.target.value})}/></label><label><input type="checkbox" checked={draft.memory} onChange={e=>setDraft({...draft,memory:e.target.checked})}/>加入记忆空间</label><button className="primary" onClick={async()=>{await update(n=>{for(const f of draft.records)if(!n.items.some((i:Row)=>!i.deleted&&i.path===f.path))n.items.push({...f,id:uid(),kind:'file',projectId:draft.projectId,tags:draft.tags,memory:draft.memory,created:new Date().toISOString()});});setModal(null);message('文件已关联');}}>确认关联</button></>}
   {modal==='run'&&<><span className="eyebrow">{memberName(draft.memberId,draft.memberName)} / 第 {draft.attempt} 次交接 / {statusNames[draft.status]}</span><h2>{draft.title}</h2>{!runActionGate(draft.status).canReview&&runActionGate(draft.status).reviewReason&&<p className="muted run-gate-hint" role="status">{runActionGate(draft.status).reviewReason}。</p>}<div className="input-snapshot"><strong>任务说明</strong><p>{draft.instruction}</p><p>{draft.input}</p>{draft.attachments?.map((p:string)=><code key={p}>{p}</code>)}
<p className="muted">{draft.usage?`本次用量：输入 ${formatTokens(draft.usage.promptTokens)} · 输出 ${formatTokens(draft.usage.completionTokens)} · 合计 ${formatTokens(draft.usage.totalTokens)} token`:'用量：服务商未返回或尚未执行（执行前粗估约 '+formatTokens(estimateTokens((draft.instruction||'')+(draft.input||'')))+' token）'}</p>
{draft.previousResult&&<details className="prev-result"><summary>上一版结果（返工上下文）</summary><p>{draft.previousResult}</p></details>}</div>
{draft.status==='blocked'&&draft.error&&<div className="run-error-banner" role="alert"><strong>执行失败</strong><span>{draft.error}</span><button className="primary" disabled={executing.includes(draft.id)} onClick={()=>executeRun(draft)}>{executing.includes(draft.id)?'重试中…':'重试执行'}</button></div>}
<div className="row">{(()=>{const apiReady=isApiReady(s.members.find((m:Row)=>m.id===draft.memberId));return <><button className={apiReady?'':'primary'} onClick={()=>copy(draft.instruction+'\n\n'+draft.input+'\n\n附件：'+(draft.attachments?.join('\n')||'无'))}><Copy size={15}/>复制任务</button><button onClick={()=>launch(draft.memberId)}>打开 AI</button><button className={apiReady?'primary':''} title={!apiReady?'该 AI 尚未配置 API，请复制任务手动发送，或在设置「AI 成员与接入」配置':runActionGate(draft.status).executeReason||undefined} disabled={!apiReady||executing.includes(draft.id)||!runActionGate(draft.status).canExecute} onClick={()=>executeRun(draft)}>{executing.includes(draft.id)?'API 执行中…':apiReady?'用 API 自动执行':'用 API 自动执行（未配置）'}</button></>;})()}<button type="button" className="subtle danger" onClick={()=>setConfirmDelete({kind:'run',id:draft.id,title:draft.title,fromModal:true})}><Trash2 size={14}/>取消/删除任务</button><button title={runActionGate(draft.status).sendReason||undefined} disabled={!runActionGate(draft.status).canSend} onClick={async()=>{await update(n=>n.runs.find((r:Row)=>r.id===draft.id).status='sent');setDraft((d:Row)=>({...d,status:'sent'}));}}>我已发送</button></div><label>回传结果<textarea rows={6} value={draft.result||''} onChange={e=>setDraft((d:Row)=>({...d,result:e.target.value}))} readOnly={['accepted','rework'].includes(draft.status)}/></label><label>审核意见<textarea value={draft.comment||''} readOnly={['accepted','rework'].includes(draft.status)} onChange={e=>setDraft((d:Row)=>({...d,comment:e.target.value}))}/></label>{!['accepted','rework'].includes(draft.status)&&<p className="muted" role="status">{runDraftState==='dirty'?'回传草稿未保存…':runDraftState==='saved'?'回传草稿已自动保存，关闭后下次打开可继续':'输入回传结果或审核意见后会自动保存草稿'}</p>}<div className="row"><button className="primary" title={!draft.result?.trim()?'先粘贴回传结果再保存':runActionGate(draft.status).saveReason||undefined} disabled={!draft.result?.trim()||!runActionGate(draft.status).canSaveResult} onClick={async()=>{await update(n=>{const r=n.runs.find((r:Row)=>r.id===draft.id);r.result=draft.result;r.status='review';delete r.resultDraft;r.reviewComment=draft.comment||'';});setRunDraftState('idle');setDraft((d:Row)=>({...d,status:'review'}));message('结果已保存，等待审核');}}>保存回传</button><button title={runActionGate(draft.status).reviewReason||undefined} disabled={!runActionGate(draft.status).canReview} onClick={async()=>{try{await commit(reviewRun(stateRef.current,draft.id,'accepted',draft.comment||''));setRunDraftState('idle');setDraft((d:Row)=>({...stateRef.current.runs.find((r:Row)=>r.id===draft.id),comment:d.comment||''}));message('审核通过，可在下方一键回流结果');}catch(e:any){message(e.message);}}}>审核通过</button><button title={runActionGate(draft.status).reviewReason||undefined} disabled={!runActionGate(draft.status).canReview} onClick={async()=>{try{const before=new Set(stateRef.current.runs.map((r:Row)=>r.id));await commit(reviewRun(stateRef.current,draft.id,'rework',draft.comment||''));const child=stateRef.current.runs.find((r:Row)=>!before.has(r.id));setModal(null);const member=stateRef.current.members.find((m:Row)=>m.id===child?.memberId);if(child&&member&&isApiReady(member)){message('已创建返工任务，正在自动续跑…');void executeRun(child);}else message('已创建返工任务（未配置 API，请复制说明手动发送）');}catch(e:any){message(e.message);}}}>要求返工</button></div>
{draft.status==='accepted'&&(()=>{const live=stateRef.current?.runs.find((r:Row)=>r.id===draft.id)||draft;const records=(live.flowbacks||[]) as Row[];const done=(mode:string)=>records.some(f=>f.mode===mode&&!f.undone);const doFlow=async(mode:string)=>{try{await commit(flowbackRun(stateRef.current,draft.id,mode,{projectId:flowProject}));setDraft({...stateRef.current.runs.find((r:Row)=>r.id===draft.id)});setDiffMode('');message('已回流：'+(FLOWBACK_MODES as Row)[mode]+'（可撤销）');}catch(e:any){message(e.message);}};const preview=diffMode?writebackPreview(stateRef.current,draft.id,diffMode):null;return <section className="flowback-panel"><h3>结果回流</h3><p className="muted">审核已通过，一键把结果落回你的内容；存笔记/加入记忆/归入项目共用同一条回流笔记（可多归属），每次回流都可撤销。</p>
<div className="row"><button disabled={done('note')} onClick={()=>doFlow('note')}>{done('note')?'已存笔记':'存为笔记'}</button><button disabled={done('memory')} onClick={()=>doFlow('memory')}>{done('memory')?'已加入记忆':'加入记忆'}</button><select aria-label="归入项目" value={flowProject} onChange={e=>setFlowProject(e.target.value)}><option value="">选择项目…</option>{s.projects.map((pr:Row)=><option key={pr.id} value={pr.id}>{pr.title}</option>)}</select><button disabled={done('project')||!flowProject} onClick={()=>doFlow('project')}>{done('project')?'已归项目':'归入项目'}</button></div>
<div className="row"><span className="muted">回写原文：</span><button disabled={done('append')} className={diffMode==='append'?'primary':''} onClick={()=>setDiffMode(diffMode==='append'?'':'append')}>{done('append')?'已追加':'追加到原文…'}</button><button disabled={done('replace')} className={diffMode==='replace'?'primary':''} onClick={()=>setDiffMode(diffMode==='replace'?'':'replace')}>{done('replace')?'已替换':'替换原文…'}</button></div>
{preview&&<div className="diff-preview" aria-label="回写差异预览">{preview.map((line:Row,i:number)=><div key={i} className={'diff-line diff-'+line.type}><span>{line.type==='add'?'+':line.type==='del'?'−':' '}</span>{line.text||' '}</div>)}<div className="row"><button className="primary" onClick={()=>doFlow(diffMode)}>确认{(FLOWBACK_MODES as Row)[diffMode]}</button><button onClick={()=>setDiffMode('')}>取消</button></div></div>}
{records.length>0&&<ul className="flowback-records">{records.map(f=><li key={f.id}><span>{(FLOWBACK_MODES as Row)[f.mode]} · {dateLabel(f.date)}{f.undone?' · 已撤销':''}</span>{!f.undone&&<button className="subtle" onClick={async()=>{try{await commit(undoFlowback(stateRef.current,draft.id,f.id));setDraft({...stateRef.current.runs.find((r:Row)=>r.id===draft.id)});message('已撤销回流');}catch(e:any){message(e.message);}}}>撤销</button>}</li>)}</ul>}
</section>;})()}
</>}
   {modal==='member'&&<form onSubmit={async e=>{e.preventDefault();if(!requireField(draft.name,'AI 名称'))return;await saveDraftRecord('members',{name:draft.name.trim(),path:'',color:'#b9c5de',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}});}}><h2>添加 AI 成员</h2><label>AI 名称<input autoFocus aria-invalid={!!formError} className={formError?'field-invalid':''} value={draft.name||''} onChange={e=>{setDraft({...draft,name:e.target.value});if(e.target.value.trim())setFormError('');}}/>{formError&&<span className="field-error" role="alert">{formError}</span>}</label><button className="primary">保存成员</button></form>}
   {modal==='favorite'&&<form noValidate onSubmit={async e=>{e.preventDefault();if(!requireField(draft.title,'名称'))return;
     if(draft.kind==='url'){const check=validateExternalUrl(draft.url);if(!check.ok){setFormError(check.error||'网址无效');return;}await saveDraftRecord('favorites',{title:draft.title.trim(),url:check.url,page:''});}
     else{if(!requireField(draft.url,'页面'))return;await saveDraftRecord('favorites',{title:draft.title.trim(),url:'',page:draft.url});}}}><h2>添加常用入口</h2>
    <SlideCapsules className="segmented favorite-kind" activeKey={draft.kind==='url'?'url':'page'} role="group" ariaLabel="入口类型">
     <button type="button" className={draft.kind!=='url'?'active':''} aria-pressed={draft.kind!=='url'} onClick={()=>{setDraft({...draft,kind:'page',url:''});setFormError('');}}>内部页面</button>
     <button type="button" className={draft.kind==='url'?'active':''} aria-pressed={draft.kind==='url'} onClick={()=>{setDraft({...draft,kind:'url',url:''});setFormError('');}}>外部网址</button>
    </SlideCapsules>
    <label>名称<input aria-invalid={!!formError} className={formError?'field-invalid':''} value={draft.title||''} onChange={e=>{setDraft({...draft,title:e.target.value});if(e.target.value.trim())setFormError('');}} placeholder={draft.kind==='url'?'例如：GitHub':'例如：记忆空间'}/></label>
    {draft.kind==='url'
     ?<label>网址<input type="text" inputMode="url" autoComplete="url" aria-invalid={!!formError} className={formError?'field-invalid':''} value={draft.url||''} onChange={e=>{setDraft({...draft,url:e.target.value});setFormError('');}} placeholder="https://example.com"/></label>
     :<label>页面<select value={draft.url||''} onChange={e=>{setDraft({...draft,url:e.target.value});setFormError('');}}><option value="">选择页面</option>{pages.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
    {formError&&<span className="field-error" role="alert">{formError}</span>}
    <button className="primary">固定到今日页</button></form>}
   {modal==='select-content'&&<div className="select-content"><h2>选择要交给 AI 的内容</h2>
    <SlideCapsules className="segmented" activeKey={selectKind} role="tablist" ariaLabel="内容类型">{([['idea','想法'],['todo','待办'],['file','素材']] as const).map(([id,label])=><button key={id} type="button" role="tab" aria-selected={selectKind===id} className={selectKind===id?'active':''} onClick={()=>setSelectKind(id)}>{label}<span className="count">{items.filter(i=>i.kind===id||(id==='idea'&&i.kind==='note')).length}</span></button>)}</SlideCapsules>
    <div className="select-content-list">{items.filter(i=>selectKind==='idea'?['idea','note'].includes(i.kind):i.kind===selectKind).slice(0,50).map(i=>{const ai=aiStatusOfItem(s,i.id);return <button key={i.id} type="button" className="select-content-row" onClick={()=>{setModal(null);prepare(i.id);}}><span className="select-content-title" title={i.title}>{i.title}</span><small>{kindNames[i.kind]}{i.date?' · '+i.date:''}{ai?' · '+ai.label:''}</small><Send size={14}/></button>;})}
    {!items.some(i=>selectKind==='idea'?['idea','note'].includes(i.kind):i.kind===selectKind)&&<p className="muted">这类内容还是空的。{selectKind==='file'?'导入素材需桌面版。':'先随手记一条吧。'}</p>}</div>
    <div className="row"><button onClick={()=>setModal(null)}>取消</button>{selectKind!=='file'&&<button className="primary" onClick={()=>openNew(selectKind==='todo'?'todo':'idea')}>新建{selectKind==='todo'?'待办':'想法'}</button>}</div></div>}
   </DialogSurface>}</AnimatePresence>
  <AnimatePresence>{paletteOpen&&<motion.div key="palette" className="palette-overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:feelReduced?0:mt.dur.fast,ease:mt.ease.out}} onMouseDown={e=>{if(e.target===e.currentTarget)closePalette();}}><motion.div className="command-palette" role="dialog" aria-modal="true" aria-label="命令面板" initial={feelReduced?{opacity:0}:{opacity:0,y:12,scale:.985}} animate={{opacity:1,y:0,scale:1}} exit={feelReduced?{opacity:0}:{opacity:0,y:8,scale:.99}} transition={feelReduced?{duration:0}:{type:'spring',stiffness:380,damping:34}}>
   <div className="palette-input-row"><Search size={18}/><input autoFocus value={paletteQuery} onChange={e=>setPaletteQuery(e.target.value)} placeholder="搜索想法、待办、项目、AI 任务，或输入问题问 AI…" aria-label="命令面板搜索"
    onKeyDown={e=>{
     if(e.key==='Escape')return; // Esc 由全局处理：先返回上一级，再关闭
     const entry=currentEntries[paletteIndex];
     const act=paletteKeyAction({key:e.key,ctrlKey:e.ctrlKey,metaKey:e.metaKey,hasChildren:!!entry?.children?.length,depth:paletteStack.length,mode:ask?'ask':paletteStack.length?'submenu':'search',hasQuery:!!paletteQuery.trim()});
     if(act==='none')return;e.preventDefault();
     if(act==='down')setPaletteIndex(v=>currentEntries.length?(v+1)%currentEntries.length:0);
     else if(act==='up')setPaletteIndex(v=>currentEntries.length?(v-1+currentEntries.length)%currentEntries.length:0);
     else if(act==='open'&&entry)choosePalette(entry);
     else if(act==='push'&&entry)pushPalette(entry);
     else if(act==='pop')popPalette();
     else if(act==='ask')void askAi(paletteQuery.trim());
    }}/>
   <kbd>Esc</kbd></div>
   {(paletteStack.length>0||ask)&&<nav className="palette-crumbs" aria-label="命令面板层级">{breadcrumbLabels(paletteStack.map((f:any)=>f.title),!!ask).map((label,i,arr)=><span key={i} className="palette-crumb">{i>0&&<ChevronRight size={12}/>}<button type="button" disabled={i===arr.length-1} onClick={()=>{setAsk(null);setPaletteStack(paletteStack.slice(0,i));setPaletteIndex(0);}}>{label}</button></span>)}</nav>}
   {ask?<div className="palette-ask" aria-live="polite">
    <div className="palette-ask-q"><Bot size={16}/><strong>{ask.query}</strong></div>
    {ask.status==='unconfigured'?<div className="palette-ask-unconfigured"><p>还没有配置 AI 的 API，无法直接问 AI。</p><small>去「设置 → AI 成员与接入」，给任意一位 AI 员工填接口地址、模型和 API Key 后，这里就能直接提问，答案会展示在本面板。</small><button className="primary" onClick={()=>{closePalette();setPage('settings');}}>去设置配置</button></div>
    :<>
     <div className="palette-ask-members">{askReady.map((m:Row)=><button key={m.id} type="button" disabled={ask.status==='loading'} className={ask.memberId===m.id?'active':''} onClick={()=>{if(m.id!==ask.memberId)void askAi(ask.query,m.id);}}>{m.name}{m.api?.model?' · '+m.api.model:''}</button>)}</div>
     {ask.status==='loading'&&<p className="palette-ask-loading"><span className="save-spinner"/>正在问 {memberName(ask.memberId)}…（已建 AI 任务，可在 AI 团队查看）</p>}
     {ask.status==='error'&&<div className="palette-ask-error" role="alert"><p>{ask.error}</p><button onClick={()=>void askAi(ask.query,ask.memberId)}>重试</button></div>}
     {ask.status==='done'&&<><div className="palette-ask-answer">{ask.answer}</div>
      <div className="palette-ask-actions">
       <button disabled={!!ask.saved?.idea} onClick={()=>saveAnswer('idea')}>{ask.saved?.idea?'已存为想法':'存为想法'}</button>
       <button disabled={!!ask.saved?.todo} onClick={()=>saveAnswer('todo')}>{ask.saved?.todo?'已建待办':'建待办'}</button>
       <button disabled={!!ask.saved?.memory} onClick={()=>saveAnswer('memory')}>{ask.saved?.memory?'已加入记忆':'加入记忆'}</button>
       <button onClick={()=>copy(ask.answer)}>复制答案</button>
      </div></>}
    </>}
   </div>
   :<div className="palette-results" role="listbox" aria-label="搜索结果">
    {!paletteStack.length&&paletteQuery.trim()&&currentEntries.length===1&&currentEntries[0].group==='问 AI'&&<div className="palette-noresult">没有找到「{paletteQuery.trim()}」，可以直接问 AI</div>}
    {currentEntries.length?currentEntries.map((entry,index)=>{
     const Icon=entry.icon;const showGroup=!!entry.group&&(index===0||currentEntries[index-1].group!==entry.group);
     const hl=(text:string)=>paletteStack.length?text:highlight(text);
     return <div key={entry.id}>{showGroup&&<div className="palette-group">{entry.group}{entry.group==='最近搜索'&&<button className="palette-clear-recent" onClick={()=>{setRecentSearches([]);try{localStorage.removeItem('ideadrop-recent-searches');}catch{}}}>清除</button>}</div>}
     <button type="button" role="option" aria-selected={index===paletteIndex} aria-haspopup={entry.children?.length?'menu':undefined} className={'palette-item '+(index===paletteIndex?'active':'')+(entry.id==='more'?' palette-item-more':'')} aria-disabled={entry.id==='more'||undefined} onMouseEnter={()=>setPaletteIndex(index)} onClick={()=>choosePalette(entry)}>
      <span className="palette-icon"><Icon size={16}/></span><span className="palette-text"><strong>{hl(entry.title)}</strong><small>{hl(entry.subtitle)}</small></span>{entry.actions?.length>0&&<span className="palette-actions">{entry.actions.map((a:any)=><span key={a.label} role="button" tabIndex={0} className="palette-action" onClick={e=>{e.stopPropagation();closePalette();a.fn();}} onKeyDown={e=>{if(e.key==='Enter'){e.stopPropagation();closePalette();a.fn();}}}>{a.label}</span>)}</span>}{entry.children?.length>0&&<span role="button" tabIndex={0} aria-label={'展开「'+entry.title+'」的动作菜单'} title="展开动作菜单（Tab）" className="palette-expand" onClick={e=>{e.stopPropagation();pushPalette(entry,index);}} onKeyDown={e=>{if(e.key==='Enter'){e.stopPropagation();pushPalette(entry,index);}}}><ChevronRight size={15}/></span>}{index===paletteIndex&&entry.id!=='more'&&<span className="palette-enter">{entry.children?.length&&!entry.action?'↵ 展开':'↵ 打开'}</span>}
     </button></div>;})
    :<div className="palette-empty"><Search size={26}/><p>没有找到「{paletteQuery.trim()}」</p><small>换个关键词，或在下方新建一条</small><button className="primary" onClick={()=>{closePalette();openNew('idea');}}><Plus size={15}/>新建想法</button></div>}
   </div>}
   <div className="palette-foot">{ask?<><span>Esc 返回结果</span><span>答案可存想法 / 建待办 / 加入记忆</span></>:paletteStack.length?<><span>↑↓ 选择</span><span>Enter 执行</span><span>Tab / → 下一级</span><span>Esc / ← 返回</span></>:<><span>↑↓ 选择</span><span>Enter 打开</span><span>Tab / → 动作菜单</span><span>Ctrl+Enter 问 AI</span><span>Esc 关闭</span></>}<span className="palette-count">{ask?'问 AI':<><AnimatedNumber value={currentEntries.length}/> 条结果</>}</span></div>
  </motion.div></motion.div>}</AnimatePresence>
  <AnimatePresence>
  {memorySuggest&&<motion.div key="memory-suggest" className="linkage-prompt" role="dialog" aria-label="加入记忆建议" initial={feelReduced?{opacity:0,x:'-50%'}:{opacity:0,x:'-50%',y:16}} animate={{opacity:1,x:'-50%',y:0}} exit={feelReduced?{opacity:0,x:'-50%'}:{opacity:0,x:'-50%',y:12}} transition={{duration:feelReduced?0:mt.dur.base,ease:mt.ease.out}}><div><strong>完成「{memorySuggest.title}」</strong><p>要把这条完成记录加入记忆空间吗？星点会点亮。</p></div><button className="primary" onClick={()=>{addToMemory(memorySuggest.id);setMemorySuggest(null);}}>加入记忆</button><button onClick={()=>setMemorySuggest(null)}>不用</button></motion.div>}

  {syncReview&&(()=>{const localSum=syncStateSummary(s),remoteSum=syncStateSummary(syncReview.remoteState);
   const diffs=syncDiffExamples(s,syncReview.remoteState,3);
   const fmtTime=(iso:string)=>iso?new Date(iso).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
   const runSync=async(key:string,fn:()=>Promise<any>)=>{if(syncBusy)return;setSyncBusy(key);
     try{await fn();setSyncReview(null);setSyncApproved([]);}catch(e:any){message(e.message||'同步处理失败',{type:'error'});}finally{setSyncBusy('');}};
   return <div className="overlay" role="dialog" aria-modal="true" aria-label="同步冲突审查">
    <div className="modal sync-review-panel">
     <button type="button" className="close icon btn-icon" aria-label="关闭审查" onClick={()=>setSyncReview(null)}><X/></button>
     <h2>{syncReview.action==='conflict'?'冲突审查 · 保留哪一版？':'云端有新版本'}</h2>
     <div className="sync-compare">
      <section className="sync-side is-local"><strong>本机版</strong>
       <small>{fmtTime(localSum.latest)} · {localSum.total} 条</small>
       {diffs.filter((d:any)=>d.side!=='remote-only').slice(0,2).map((d:any)=><p key={d.id}>{d.title}{d.side==='changed'?(d.localDone?' 已完成':' 未完成'):''}</p>)}
       {syncReview.action==='conflict'&&<button type="button" disabled={!!syncBusy}
         onClick={()=>runSync('keep',doKeepLocal)}>保留本机</button>}
      </section>
      <section className="sync-side"><strong>云端版</strong>
       <small>{fmtTime(remoteSum.latest)} · {remoteSum.total} 条</small>
       {diffs.filter((d:any)=>d.side!=='local-only').slice(0,2).map((d:any)=><p key={d.id}>{d.title}{d.side==='changed'?(d.remoteDone?' 已完成':' 未完成'):''}</p>)}
       <button type="button" disabled={!!syncBusy}
         onClick={()=>runSync('apply',()=>applyDownload(syncReview,new Set(syncApproved)))}>
         {syncReview.action==='conflict'?'保留云端':'一键下载'}</button>
      </section>
     </div>
     {(syncReview.risks||[]).length>0&&<div className="risk-list">
       <p>以下项目涉及本机路径/启动程序/接口域名，逐项勾选才授权：</p>
       {syncReview.risks.map((risk:Row)=><label key={risk.id}>
         <input type="checkbox" disabled={!risk.safe} checked={syncApproved.includes(risk.id)}
           onChange={e=>setSyncApproved(e.target.checked?[...syncApproved,risk.id]:syncApproved.filter(id=>id!==risk.id))}/>
         {risk.label}：<code>{risk.value}</code>{!risk.safe?'（不安全，不可授权）':''}</label>)}
     </div>}
     <div className="row sync-review-actions">
      {syncReview.action==='conflict'&&<><button type="button" className="sync-merge-btn" disabled={!!syncBusy}
        onClick={()=>runSync('merge',()=>applyMergedSync(syncReview,new Set(syncApproved)))}>智能合并（推荐）</button>
       <span className="muted">差异 {diffs.length} 处示例，合并后逐条以较新为准</span></>}
      <button type="button" disabled={!!syncBusy} onClick={()=>setSyncReview(null)}>稍后再说</button>
     </div>
    </div></div>;})()}
  {focusPrompt&&<motion.div key="focus-prompt" className="linkage-prompt" role="dialog" aria-label="专注完成确认" initial={feelReduced?{opacity:0,x:'-50%'}:{opacity:0,x:'-50%',y:16}} animate={{opacity:1,x:'-50%',y:0}} exit={feelReduced?{opacity:0,x:'-50%'}:{opacity:0,x:'-50%',y:12}} transition={{duration:feelReduced?0:mt.dur.base,ease:mt.ease.out}}><div><strong>专注结束{focusPrompt.focusSeconds?' · 本轮'+focusMinutesLabel(focusPrompt.focusSeconds):''}</strong><p>「{focusPrompt.title}」完成了吗？</p></div><button className="primary" onClick={()=>{complete(focusPrompt);setFocusPrompt(null);}}>完成了</button><button onClick={()=>setFocusPrompt(null)}>还没</button></motion.div>}
  {celebrate&&<motion.div key="celebrate" className="linkage-prompt celebrate" role="dialog" aria-label="项目完成庆祝" initial={feelReduced?{opacity:0,x:'-50%'}:{opacity:0,x:'-50%',y:16,scale:.97}} animate={{opacity:1,x:'-50%',y:0,scale:1}} exit={feelReduced?{opacity:0,x:'-50%'}:{opacity:0,x:'-50%',y:12,scale:.98}} transition={feelReduced?{duration:0}:mt.spring.settle}><div><strong>「{celebrate.title}」已归档</strong><p>整项目内容已加入记忆空间，成为一片星系。</p></div><button className="primary" onClick={()=>{setCelebrate(null);setPage('memory');}}>去记忆空间看</button><button onClick={()=>setCelebrate(null)}>知道了</button></motion.div>}</AnimatePresence>
  {quickOpen&&<div className="overlay" role="dialog" aria-modal="true" aria-label="速记"><QuickCapture
   onClose={()=>setQuickOpen(false)}
   onSave={async(kind:string,title:string)=>{const now=new Date().toISOString();
     await update(n=>{n.items.push({id:uid(),kind,title,body:'',projectId:'',tags:'速记',date:kind==='todo'?today():'',priority:'普通',subtasks:'',repeat:'无',memory:false,created:now,updated:now});});
     message(kind==='todo'?'速记已存为今日待办：'+title:'速记已存为想法：'+title);}}/></div>}
  {toolConfirm&&<div className="overlay" role="dialog" aria-modal="true" aria-label="工具调用确认"><div className="modal tool-confirm">
   <h2>AI 员工请求调用工具</h2>
   <p>{toolConfirm.memberName} 想调用 <strong>{toolConfirm.tool.name}</strong>（{toolConfirm.tool.source==='builtin'?'内置工具':'MCP · '+toolConfirm.tool.serverId}）。{toolConfirm.tool.description}</p>
   <pre className="tool-args">{JSON.stringify(toolConfirm.args,null,2).slice(0,2000)}</pre>
   <div className="row">
    <button className="primary" onClick={()=>{toolConfirm.resolve(true);setToolConfirm(null);}}>允许执行</button>
    <button className="danger" onClick={()=>{toolConfirm.resolve(false);setToolConfirm(null);}}>拒绝</button>
   </div>
   <p className="muted">确认策略可在设置「MCP 工具」中调整；本次调用会记入工具调用记录。</p>
  </div></div>}
  {s.settings.onboarded!==true&&onboardPaused&&!modal&&!paletteOpen&&<button className="onboard-resume" onClick={()=>setOnboardPaused(false)}>继续新手引导（{onboardStep+1} / 3）</button>}
  {s.settings.onboarded!==true&&!onboardPaused&&!modal&&!paletteOpen&&!detail&&!quickOpen&&<div className={'overlay onboard-overlay'+(onboardClosing?' is-closing':'')} role="dialog" aria-modal="true" aria-label="新手引导"><div className="modal onboard">
   <button type="button" className="close icon btn-icon" aria-label="关闭新手引导" onClick={()=>setOnboardPaused(true)}><X/></button>
   <p className="eyebrow">欢迎来到 IdeaDrop · {onboardStep+1} / 3</p>
   {onboardStep===0&&<><h2>先随手记一条</h2><p>想法、待办、笔记都先丢进来，整理是之后的事。点右上角「随手记」或下面的按钮试试。</p></>}
   {onboardStep===1&&<><h2>Ctrl+K 找一切、问 AI</h2><p>按 <kbd>Ctrl/⌘ + K</kbd> 打开命令面板：搜全部内容（支持拼音）、跳转页面，或直接输入问题问 AI。</p></>}
   {onboardStep===2&&<><h2>把内容交给 AI</h2><p>在任意卡片点「交给 AI」，或把卡片拖到 AI 球体上；结果回来后你审核、返工，再一键存回笔记或加入记忆。</p></>}
   <div className="onboard-dots">{[0,1,2].map(i=><i key={i} className={i===onboardStep?'on':''}/>)}</div>
   <div className="row onboard-actions">
    <button className="subtle" onClick={()=>{setOnboardClosing(true);setTimeout(()=>{update(n=>{n.settings.onboarded=true;});setOnboardClosing(false);},reduceMotion?0:mt.dur.fast*1000);}}>不再显示</button>
    {onboardStep===0&&<button onClick={()=>{openNew('idea');}}>试试随手记</button>}
    {onboardStep===1&&<button onClick={()=>{setPaletteQuery('');setPaletteOpen(true);}}>打开命令面板</button>}
    {onboardStep===2&&<button onClick={()=>{setOnboardPaused(true);setPage('console');}}>看看 AI 团队</button>}
    {onboardStep<2?<button className="primary" onClick={()=>setOnboardStep(onboardStep+1)}>下一步</button>
     :<button className="primary" onClick={()=>{setOnboardClosing(true);setTimeout(()=>{update(n=>{n.settings.onboarded=true;});setOnboardClosing(false);message('引导完成，开始记录吧');},reduceMotion?0:mt.dur.fast*1000);}}>完成</button>}
   </div>
  </div></div>}
  {confirmDelete&&<div className="overlay" role="dialog" aria-modal="true" aria-label={confirmDelete.kind==='rename-member'?'成员改名':'确认删除'}><div className="modal confirm-delete unified-confirm">
   <span className="confirm-icon" aria-hidden="true">{confirmDelete.kind==='rename-member'?<Pencil size={20}/>:confirmDelete.kind==='relation'?<Link2Off size={20}/>:<Trash2 size={20}/>}</span>
   <h2>{confirmDelete.kind==='rename-member'?('成员改名'):confirmDelete.kind==='relation'?('删除这条关联？'):confirmDelete.kind==='run'?('取消/删除这个 AI 任务？'):('删除'+(confirmDelete.kind==='member'?' AI 成员':confirmDelete.kind==='project'?'项目':'常用入口')+'「'+confirmDelete.title+'」？')}</h2>
   {confirmDelete.kind==='rename-member'
    ?<label className="rename-field">名称<input autoFocus aria-label="新的成员名称" value={confirmDelete.value||''} onChange={e=>setConfirmDelete({...confirmDelete,value:e.target.value})} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault();}}/></label>
    :<p className="muted">{confirmDelete.kind==='relation'?('「'+(confirmDelete.label||'参考')+' · '+confirmDelete.title+'」只解除关联，两条内容都保留。删除后 5 秒内可撤销。'):confirmDelete.kind==='run'?('「'+confirmDelete.title+'」将从看板移除，审核记录一并清除。删除后 5 秒内可撤销。'):confirmDelete.kind==='member'?('删除后不能再派活给它，它保存的 API Key 会一并清理；历史 AI 任务保留并显示原名字（共 '+(confirmDelete.count||0)+' 个）。'):confirmDelete.kind==='project'?('项目里 '+(confirmDelete.count||0)+' 条内容只解除关联、不会被删除，素材会回到待整理。'):'只移除这个入口，不影响页面或网址本身。'}</p>}
   <div className="row confirm-actions"><button onClick={()=>setConfirmDelete(null)}>取消</button><button className={confirmDelete.kind==='rename-member'?'primary':'danger'} disabled={confirmDelete.kind==='rename-member'&&!(confirmDelete.value||'').trim()} onClick={async()=>{try{
     const cd=confirmDelete;
     if(cd.kind==='rename-member'){const r=renameMember(stateRef.current,cd.id,cd.value);await commit(r.state);message('已改名：'+r.prev+' → '+r.next,{actionLabel:'撤销',duration:5000,onAction:()=>commit(renameMember(stateRef.current,cd.id,r.prev).state).catch(()=>{})});}
     else if(cd.kind==='relation'){const r=deleteRelation(stateRef.current,cd.id);await commit(r.state);message('已删除关联：'+cd.title,{actionLabel:'撤销',duration:5000,onAction:()=>commit(restoreRelation(stateRef.current,r.relation,r.index)).catch(()=>{})});}
     else if(cd.kind==='run'){const r=deleteRun(stateRef.current,cd.id);await commit(r.state);if(cd.fromModal)setModal(null);message('已取消/删除 AI 任务：'+cd.title,{actionLabel:'撤销',duration:5000,onAction:()=>commit(restoreRun(stateRef.current,r.run,r.index,r.reviews)).catch(()=>{})});}
     else if(cd.kind==='member'){await commit(deleteMember(stateRef.current,cd.id));await clearApiKey(cd.id).catch(()=>{});setKeyTick(tick=>tick+1);if(activeAI===cd.id)setActiveAI(stateRef.current.members[0]?.id||'');message('已删除 AI 成员：'+cd.title+'，其 API Key 已一并清理');}
     else if(cd.kind==='project'){const r=deleteProject(stateRef.current,cd.id);await commit(r.state);if(fileFilter==='project:'+cd.id)setFileFilter('all');message('已删除项目：'+cd.title+'（'+r.unlinked+' 条内容解除关联，内容保留）');}
     else{await commit(deleteFavorite(stateRef.current,cd.id));message('已删除常用入口：'+cd.title);}
     setConfirmDelete(null);
   }catch(e:any){message(e.message,{type:'error'});}}}>{confirmDelete.kind==='rename-member'?'保存':confirmDelete.kind==='run'?'确认删除':'确认删除'}</button></div>
  </div></div>}
  {todoBatchBar()}
  <div className="toast-stack"><AnimatePresence>{(()=>{const acts=toasts.filter(t=>t.actionLabel);const rest=toasts.filter(t=>!t.actionLabel).slice(-Math.max(0,3-acts.length));return [...acts,...rest].sort((a,b)=>a.id-b.id);})().map(t=><ToastItem key={t.id} toast={t} reduced={feelReduced} onDismiss={()=>dismissToast(t.id)}/>)}</AnimatePresence>{toasts.length>3&&<span className="toast-more">还有 {toasts.length-3} 条提示排队</span>}</div>
  {charmFlight&&(charmFlight.phase==='pop'||charmFlight.phase==='exit'||charmFlight.phase==='fly')&&(()=>{const def=charmFlight.def as AchievementDef;const Icon=def.icon;return <div className={'ach-unlock-pop'+(charmFlight.phase!=='pop'?' is-exiting':'')} role="status" style={badgeStyle(def)}>
   <span className="ach-unlock-pop-badge"><Icon size={30}/><i className="ach-unlock-ring"/></span>
   <span className="ach-unlock-pop-text"><small>成就解锁 · {rarityNames[def.rarity]}</small><strong>{def.title}</strong></span></div>;})()}
  {charmFlight&&charmFlight.phase==='fly'&&(()=>{const def=charmFlight.def as AchievementDef;const Icon=def.icon;return <motion.span className="ach-charm-fly" style={badgeStyle(def)} aria-hidden="true"
   initial={{x:charmFlight.from.x-17,y:charmFlight.from.y-17,scale:1.5,opacity:1}}
   animate={{x:charmFlight.to.x-13.5,y:charmFlight.to.y-13.5,scale:charmFlight.landed?0.8:0.55,opacity:charmFlight.landed?1:0}}
   transition={{duration:.8,ease:[.22,.9,.26,1]}}><Icon size={14}/></motion.span>;})()}
 </div></ReducedMotionProvider></MotionConfig>;
}
function ProjectSelect({projects,value,onChange}:{projects:Row[],value:string,onChange:(v:string)=>void}){return <select value={value||''} onChange={e=>onChange(e.target.value)}><option value="">未归项目</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select>;}
function Pet({color}:{color:string}){return <span className="pet" style={{'--pet-color':color} as React.CSSProperties}><span className="pet-eyes"><i/><i/></span><span className="pet-glint"/></span>;}
// 陪伴球专注圆环：弧长 = 剩余占比，随剩余时间走完；暂停时静止显示。
function PetRing({session}:{session:any}){
 const [,setTick]=useState(0);
 useEffect(()=>{if(!session?.running)return;const id=setInterval(()=>setTick(t=>t+1),1000);return ()=>clearInterval(id);},[session?.running,session?.endsAt]);
 const frac=petFocusFraction(remainingMs(session),session?.durationSec);
 const R=28.5,C=2*Math.PI*R;
 return <svg className="pet-ring" viewBox="0 0 62 62" aria-hidden="true">
  <circle className="pet-ring-track" cx="31" cy="31" r={R}/>
  <circle className="pet-ring-arc" cx="31" cy="31" r={R} strokeDasharray={C} strokeDashoffset={C*(1-frac)}/></svg>;
}

// 重新设计 18：陪伴球专注直达卡——在快捷面板左侧并排滑出，蓝环倒计时+暂停/继续，不跳页。
function PetFocusCard({session,plannedMin,taskTitle,onToggle,onFinish,onClose}:any){
 const [,setTick]=useState(0);
 useEffect(()=>{if(!session?.running)return;const id=setInterval(()=>setTick(t=>t+1),500);return ()=>clearInterval(id);},[session?.running,session?.endsAt]);
 const remainSec=session?Math.ceil(remainingMs(session)/1000):plannedMin*60;
 const frac=session?Math.max(0,Math.min(1,remainSec/Math.max(60,session.durationSec||plannedMin*60))):1;
 const R=44,C=2*Math.PI*R,running=!!session?.running;
 return <div className="pet-focus-card pet-direct-card" role="dialog" aria-label="专注直达">
  <button type="button" className="icon muted pet-focus-close" aria-label="收起专注直达卡" onClick={onClose}><X size={14}/></button>
  <div className="pet-focus-ring" role="img" aria-label={'专注剩余 '+formatFocusClock(remainSec)}>
   <svg viewBox="0 0 104 104" aria-hidden="true"><circle className="pet-focus-track" cx="52" cy="52" r={R}/><circle className="pet-focus-arc" cx="52" cy="52" r={R} strokeDasharray={C} strokeDashoffset={C*(1-frac)}/></svg>
   <strong>{formatFocusClock(remainSec).slice(3)}</strong>
  </div>
  <p className="pet-focus-state">{session?(running?'专注已开始':'已暂停'):'准备开始'}<small>{taskTitle}</small></p>
  <button type="button" className="pet-focus-toggle" aria-label={running?'暂停专注':'继续专注'} onClick={onToggle}>
   <span className={'focus-play-icon is-play'+(!running?' is-shown':'')} aria-hidden="true"><Play size={16} fill="currentColor"/></span>
   <span className={'focus-play-icon is-pause'+(running?' is-shown':'')} aria-hidden="true"><Pause size={16} fill="currentColor"/></span>
   {running?'暂停':'继续'}
  </button>
  {session&&<button type="button" className="pet-focus-finish" onClick={onFinish}>结束并记录</button>}
 </div>;
}

// 专注时长胶囊：选中态黑胶囊滑动指示器（FLIP 式 left/width 过渡），reduced 时直接跳。
function FocusDurationPicker({plannedMin,disabled,focusCustom,setFocusCustom,onPick,onCustom}:any){
 const wrapRef=useRef<HTMLDivElement>(null);
 const [ind,setInd]=useState<any>(null);
 useLayoutEffect(()=>{
  const wrap=wrapRef.current;if(!wrap)return;
  const measure=()=>{const active=wrap.querySelector('.focus-duration-chip.is-active') as HTMLElement|null;
   setInd(active?{left:active.offsetLeft,top:active.offsetTop,width:active.offsetWidth,height:active.offsetHeight}:null);};
  measure();
  const ro=new ResizeObserver(measure);ro.observe(wrap);
  return ()=>ro.disconnect();
 },[plannedMin,focusCustom]);
 return <div ref={wrapRef} className="focus-duration" role="group" aria-label="专注时长">
  {ind&&<span className="focus-duration-indicator" aria-hidden="true" style={ind}/>}
  {FOCUS_DURATION_PRESETS.map((m:number)=><button key={m} type="button" disabled={disabled}
    className={'focus-duration-chip'+(plannedMin===m?' is-active':'')} aria-pressed={plannedMin===m}
    onClick={()=>onPick(m)}>{m} 分</button>)}
  <span className={'focus-duration-chip focus-duration-custom'+(!isFocusPreset(plannedMin)?' is-active':'')}>
    <input aria-label="自定义专注分钟" type="number" min="1" max="480" disabled={disabled}
      placeholder="自定义" value={focusCustom}
      onChange={e=>setFocusCustom(e.target.value)}
      onBlur={()=>{if(focusCustom.trim())onCustom(focusCustom);}}
      onKeyDown={e=>{if(e.key==='Enter')(e.target as HTMLInputElement).blur();}}/>
    {!isFocusPreset(plannedMin)&&<em>{plannedMin} 分</em>}
  </span>
 </div>;
}

// A3 专注圆环：无会话显示今日累计分钟（90 分钟满环），进行中显示剩余时间与本轮进度。
function FocusRing({session,todayMin,plannedMin=25}:{session:any,todayMin:number,plannedMin?:number}){
 const [,setTick]=useState(0);
 useEffect(()=>{if(!session?.running)return;const id=setInterval(()=>setTick(t=>t+1),500);return ()=>clearInterval(id);},[session?.running,session?.endsAt]);
 const remainSec=session?Math.ceil(remainingMs(session)/1000):0;
 const frac=session?Math.max(0,Math.min(1,remainSec/Math.max(60,session.durationSec||1500))):1;
 const R=54,C=2*Math.PI*R;
 return <div className="focus-ring" role="img" aria-label={session?('专注剩余 '+Math.floor(remainSec/60)+' 分 '+(remainSec%60)+' 秒'):('计划专注 '+plannedMin+' 分钟，今日已专注 '+todayMin+' 分钟')}>
  <svg viewBox="0 0 128 128" aria-hidden="true"><circle className="focus-ring-track" cx="64" cy="64" r={R}/><circle className="focus-ring-arc" cx="64" cy="64" r={R} strokeDasharray={C} strokeDashoffset={C*(1-frac)}/></svg>
  <div className="focus-ring-center"><strong>{formatFocusClock(session?remainSec:plannedMin*60)}</strong><small>{session?(session.running?'专注中':'已暂停'):'准备开始'}</small></div>
 </div>;
}
// 专注计时下沉：每秒 tick 只重渲染这一小块，不带动整 App。
function FocusTimer({session}:{session:any}){
 const [,setTick]=useState(0);
 useEffect(()=>{
  if(!session?.running)return;
  const id=setInterval(()=>setTick(t=>t+1),500);
  return ()=>clearInterval(id);
 },[session?.running,session?.endsAt]);
 const seconds=Math.ceil(remainingMs(session)/1000)||(session?0:25*60);
 const shown=session?seconds:25*60;
 const pct=session?Math.max(0,Math.min(100,shown/Math.max(60,session.durationSec||1500)*100)):100;
 return <div className={'timer'+(session?' timer-ring':'')} style={{'--focus-pct':pct} as React.CSSProperties} aria-label={'专注剩余 '+Math.floor(shown/60)+' 分 '+(shown%60)+' 秒'}><span className="timer-num">{String(Math.floor(shown/60)).padStart(2,'0')}<span>:</span>{String(shown%60).padStart(2,'0')}</span></div>;
}
function ToastItem({toast,reduced,onDismiss}:{toast:any,reduced:boolean,onDismiss:()=>void}){
 useEffect(()=>{
  const id=setTimeout(onDismiss,toast.duration||4500);
  return ()=>clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[toast.id]);
 const Icon=toast.type==='error'?AlertTriangle:toast.type==='success'?Check:Info;
 return <motion.div className={'toast toast-'+toast.type} role={toast.type==='error'?'alert':'status'}
  initial={reduced?{opacity:0}:{opacity:0,y:14,scale:.98}} animate={{opacity:1,y:0,scale:1}}
  exit={reduced?{opacity:0}:{opacity:0,y:8,scale:.985}}
  transition={reduced?{duration:0}:{type:'spring',stiffness:380,damping:32}}>
  <Icon size={17}/><span className="toast-text">{toast.text}</span>
  {toast.actionLabel&&<button className="toast-action" onClick={()=>{toast.onAction?.();onDismiss();}}>{toast.actionLabel}</button>}
  <button className="toast-close" aria-label="关闭提示" onClick={onDismiss}><X size={14}/></button>
  <motion.span className="toast-progress" aria-hidden="true" initial={{scaleX:reduced?1:0}} animate={{scaleX:1}} transition={{duration:reduced?0:(toast.duration||4500)/1000,ease:'linear'}}/>
 </motion.div>;
}

// 图片素材缩略图：桌面版经主进程 files:preview（仅已授权路径、限格式与大小）取 dataURL，
// 结果按路径缓存；浏览器版无本地文件访问，静默降级为类型图标（卡片已显示）。
const thumbCache=new Map<string,string>();
function FileThumb({path,title}:{path:string,title:string}){
 const [src,setSrc]=useState(()=>thumbCache.get(path)||'');
 useEffect(()=>{
  if(thumbCache.has(path)){setSrc(thumbCache.get(path)||'');return;}
  const desktop=(window as any).desktop;
  if(!desktop?.sync||!desktop?.preview)return; // 浏览器版降级
  let cancelled=false;
  desktop.preview(path).then((url:string)=>{thumbCache.set(path,url);if(!cancelled)setSrc(url);})
   .catch(()=>{thumbCache.set(path,'');});
  return ()=>{cancelled=true;};
 },[path]);
 if(!src)return null;
 return <img className="file-thumb" src={src} alt={'素材预览：'+title} loading="lazy"/>;
}
