// 审计第三批（性能大库）纯逻辑：渲染分页上限、布局动画降级、落盘合并调度、事件归档剪裁。
// 与 domain.mjs 同风格：纯函数可单测，App 只做接线。

// ---- #4 全局渲染上限：每类列表首屏页大小（「显示更多」逐页扩容，计数始终显示真实总数）----
export const PAGE_SIZES={cards:60,projectCards:8,projects:24,runs:30,options:50,ledger:60,trash:60,overdue:30,pastYears:20};
export const TIMELINE_EVENT_BUDGET=200; // 时间线按事件数分页（不再只按天）

// 取前 limit 条并报告真实总数；limit<=0 视为一页。
export function pageSlice(list,limit,pageSize=PAGE_SIZES.cards){
 const total=list?.length||0;
 const cap=Math.max(pageSize,limit||0);
 return {visible:(list||[]).slice(0,cap),total,shown:Math.min(cap,total),hasMore:total>cap,nextCap:cap+pageSize};
}

// 时间线：按天分组但以事件总数为预算截断；至少完整显示第一组（单日超预算也不切半天，
// 但单日事件本身再按 budget 截断并报告隐藏数，避免同一天 3000 条全渲染）。
export function timelinePage(groups,budget=TIMELINE_EVENT_BUDGET){
 const out=[];let used=0,hidden=0;
 for(const g of groups||[]){
  if(used>=budget){hidden+=g.events.length;continue;}
  const room=budget-used;
  if(g.events.length<=room){out.push(g);used+=g.events.length;}
  else{out.push({...g,events:g.events.slice(0,room),hiddenInDay:g.events.length-room});hidden+=g.events.length-room;used=budget;}
 }
 const total=(groups||[]).reduce((a,g)=>a+g.events.length,0);
 return {groups:out,shown:total-hidden,total,hidden,hasMore:hidden>0};
}

// ---- #34 列表 layout spring 降级：长列表或搜索逐字过滤时关闭布局动画 ----
// 阈值：可见卡 >40 时 spring 逐卡测距/动画明显掉帧；搜索中每键都重排，同样关闭。
export const LAYOUT_SPRING_MAX=40;
export function layoutSpringEnabled({count=0,query='',reduced=false}={}){
 if(reduced)return false;
 if(String(query||'').trim())return false;
 return count<=LAYOUT_SPRING_MAX;
}

// ---- 落盘合并防抖调度器 ----
// 连续 commit 只保留最新一份待写状态，窗口内合并为一次 save；immediate 立即刷盘。
// 所有等待者的 promise 在真正落盘后 resolve（失败则 reject），语义与逐个保存一致，
// 只是中间状态不再逐个全量序列化刷盘。flush() 供关窗/切后台时强制落盘。
export function createSaveScheduler(save,{delayMs=250,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let timer=null,pendingState=null,waiters=[],inFlight=null,dirty=false;
 const run=()=>{
  if(timer){clearTimer(timer);timer=null;}
  if(!dirty)return inFlight||Promise.resolve(true);
  const state=pendingState,ws=waiters;
  pendingState=null;waiters=[];dirty=false;
  inFlight=Promise.resolve().then(()=>save(state)).then(
   v=>{ws.forEach(w=>w.resolve(v));return v;},
   e=>{ws.forEach(w=>w.reject(e));throw e;});
  // 保存期间又有新状态进来：落盘后按防抖窗口继续（或已被 immediate 触发）。
  inFlight.catch(()=>{}).then(()=>{if(dirty&&!timer)timer=setTimer(run,delayMs);});
  return inFlight;
 };
 return {
  schedule(state,{immediate=false}={}){
   pendingState=state;dirty=true;
   const p=new Promise((resolve,reject)=>waiters.push({resolve,reject}));
   if(immediate)run();
   else if(!timer)timer=setTimer(run,delayMs);
   return p;
  },
  flush(){return run();},
  get pending(){return dirty||!!inFlight;},
  get hasUnsaved(){return dirty;},
 };
}

// ---- #11 events 归档剪裁策略 ----
// events 是活动日志，只增不减会先撞备份上限。策略（明确、不静默）：
// 超过 EVENT_CAP 时，从最旧开始剪裁「日常类」事件（完成/专注/派活/状态流转等可由
// 条目与 runs 本身追溯的记录）；里程碑类（成就/记忆/项目归档/复盘/回流）永久保留。
// 剪裁数量累计记入 settings.eventsArchive 并由调用方提示用户，绝不悄悄丢。
export const EVENT_CAP=50000;
export const KEEP_EVENT_TYPES=new Set(['achievement','memory','project','review-note','flowback','flowback-undo','member']);
export function pruneEvents(events,cap=EVENT_CAP){
 const list=events||[];
 if(list.length<=cap)return {events:list,pruned:0};
 let excess=list.length-cap;
 const kept=[];
 for(const e of list){
  if(excess>0&&!KEEP_EVENT_TYPES.has(e?.type)){excess--;continue;}
  kept.push(e);
 }
 // 里程碑本身就超 cap 时保留全部里程碑（宁可超限也不丢重要数据，备份上限已放宽兜底）。
 return {events:kept,pruned:list.length-kept.length};
}
