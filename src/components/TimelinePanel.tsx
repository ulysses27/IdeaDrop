import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,Bot,Check,CheckCheck,CircleDot,Clock,CornerDownLeft,FolderCheck,Lightbulb,NotebookPen,Orbit,Plus,RotateCcw,Sparkles,Star} from 'lucide-react';
import {AnimatedNumber} from './motionFeel';
// @ts-ignore 纯逻辑 .mjs，与 domain.mjs 同风格
import {activityByDay,buildHeatWeeks,groupEventsByDay,collapseAchievementEvents,streakDays,eventTime,dayGroupLabel,pastYearTarget} from '../timeline.mjs';
// @ts-ignore 纯逻辑 .mjs
import {localDate} from '../domain.mjs';
// @ts-ignore 纯逻辑 .mjs
import {timelinePage,TIMELINE_EVENT_BUDGET} from '../perf.mjs';

type Row=Record<string,any>;

// 事件类型 → 节点图标 + 颜色（小面积语义色，主体保持黑+橄榄黄绿）。
function nodeStyle(e:Row){
 if(e.type==='todo'&&String(e.title).startsWith('想法转待办'))return{Icon:Lightbulb,color:'#b45309'};
 switch(e.type){
  case 'todo':return{Icon:Check,color:'#16a34a'};
  case 'focus':return{Icon:Clock,color:'#6d7c00'};
  case 'dispatch':return{Icon:Bot,color:'#111114'};
  case 'review':return{Icon:CheckCheck,color:'#2563eb'};
  case 'flowback':return{Icon:CornerDownLeft,color:'#2563eb'};
  case 'flowback-undo':return{Icon:RotateCcw,color:'#8a8f98'};
  case 'run-status':return{Icon:Bot,color:'#6d7c00'};
  case 'achievement':return{Icon:Star,color:'#ea580c'};
  case 'memory':return{Icon:Orbit,color:'#7c3aed'};
  case 'project':return{Icon:FolderCheck,color:'#b45309'};
  case 'ai-answer':return{Icon:Sparkles,color:'#111114'};
  case 'review-note':return{Icon:NotebookPen,color:'#6d7c00'};
  default:return{Icon:CircleDot,color:'#8a8f98'};
 }
}

// 审计第三批 #4：时间线按事件数分页（旧实现按天分页，同一天 3000 条也全渲染）。
// 首屏预算 TIMELINE_EVENT_BUDGET 条事件，「显示更早」每次再扩一个预算，计数显示真实总数。

export default function TimelinePanel({events,selectedDate,todayStr,doneCount,focusMin,reduced,openable,targetOf,items,onSelectDate,onOpenEvent,onJumpMemory,onPastYear,onAdd}:{
 events:Row[];selectedDate:string;todayStr:string;doneCount:number;focusMin:number;reduced:boolean;
 openable:Set<string>;targetOf?:(e:Row)=>any;items?:Row[];onSelectDate:(d:string)=>void;onOpenEvent:(e:Row)=>void;
 onJumpMemory:(e:Row)=>void;onPastYear?:(e:Row,t:any)=>void;onAdd:()=>void;
}){
 const counts=useMemo(()=>activityByDay(events),[events]);
 const heat=useMemo(()=>buildHeatWeeks(todayStr,counts,26),[todayStr,counts]);
 const groups=useMemo(()=>collapseAchievementEvents(groupEventsByDay(events,todayStr)),[events,todayStr]);
 const [heatOpen,setHeatOpen]=useState(true);
 const streak=useMemo(()=>streakDays(counts,todayStr),[counts,todayStr]);
 const [budget,setBudget]=useState(TIMELINE_EVENT_BUDGET);
 const scrollRef=useRef<HTMLDivElement>(null);
 const selectedIndex=groups.findIndex((g:Row)=>g.date===selectedDate);
 const page=useMemo(()=>timelinePage(groups,budget),[groups,budget]);
 const visible=page.groups;
 const visibleDates=new Set(visible.map((g:Row)=>g.date));
 // 往年今日按本地时区日期比对（#12）：不用 UTC 切片，凌晨事件不错位一天。
 const pastYears=useMemo(()=>events.filter(e=>{
  const d=localDate(e.date);
  return !!d&&d.slice(5)===todayStr.slice(5)&&d.slice(0,4)!==todayStr.slice(0,4);
 }),[events,todayStr]);

 // 选中日期若不在已渲染预算内，先扩容到能包含它再滚动；无记录的日子不滚动（显示空状态）。
 useEffect(()=>{
  if(selectedIndex<0||visibleDates.has(selectedDate))return;
  let need=0;for(let i=0;i<=selectedIndex;i++)need+=groups[i].events.length;
  if(need>budget)setBudget(need);
 },[selectedIndex,selectedDate,groups,budget]);
 useEffect(()=>{
  const box=scrollRef.current;if(!box||selectedIndex<0||!visibleDates.has(selectedDate))return;
  const el=box.querySelector<HTMLElement>(`[data-tl-date="${selectedDate}"]`);
  if(el)box.scrollTo({top:Math.max(0,box.scrollTop+el.getBoundingClientRect().top-box.getBoundingClientRect().top-6),behavior:reduced?'auto':'smooth'});
 },[selectedDate,selectedIndex,budget,reduced]);

 const dayWord=selectedDate===todayStr?'今日':'当日';
 return <section className="panel tl-panel">
  <div className="card-heading"><h2>时间线</h2><span className="tl-heat-tools"><span className="pill">近 26 周</span><button type="button" className="subtle" aria-expanded={heatOpen} onClick={()=>setHeatOpen(v=>!v)}>{heatOpen?'收起热力图':'展开热力图'}</button></span></div>

  {heatOpen&&<><div className="tl-heat" role="group" aria-label="近 26 周活跃热力图">
   {heat.weeks.map((col:Row[],w:number)=><div className="tl-heat-col" key={w}>
    {col.map((cell:Row)=><button key={cell.date} type="button" disabled={cell.future}
      className={'tl-cell lv'+cell.level+(cell.isToday?' is-today':'')+(cell.date===selectedDate?' is-selected':'')+(cell.future?' is-future':'')}
      title={cell.future?cell.date:`${cell.date} · ${cell.count} 条记录`}
      aria-label={`${cell.date}，${cell.count} 条记录`}
      aria-pressed={cell.date===selectedDate}
      onClick={()=>onSelectDate(cell.date)}/>)}
   </div>)}
  </div>
  <div className="tl-heat-months" aria-hidden="true">
   {heat.monthLabels.map((label:string,w:number)=><span key={w}>{label}</span>)}
  </div></>}

  <div className="tl-sum">
   <div className="tl-sum-card is-main"><b><AnimatedNumber value={doneCount}/></b><span>{dayWord}完成</span></div>
   <div className="tl-sum-card"><b><AnimatedNumber value={focusMin}/><small> 分钟</small></b><span>{dayWord}专注</span></div>
   <div className="tl-sum-card"><b><AnimatedNumber value={streak}/><small> 天</small></b><span>连续记录</span></div>
  </div>

  {selectedIndex<0&&events.length>0&&<div className="tl-day-empty">
   <span>{dayGroupLabel(selectedDate,todayStr)}还没有记录</span>
   <button className="subtle" onClick={onAdd}>添加安排 <Plus size={14}/></button>
  </div>}

  {!events.length
   ?<div className="empty"><p>完成一件事，或保存一份有意义的回忆。</p><button onClick={onAdd}>添加安排</button></div>
   :<div className="tl-scroll" ref={scrollRef}>
     {visible.map((g:Row)=><div key={g.date} data-tl-date={g.date} className={'tl-group'+(g.date===selectedDate?' is-selected':'')}>
       <div className="tl-day"><span>{g.label}{(g.label==='今天'||g.label==='昨天')?` · ${+g.date.slice(5,7)}月${+g.date.slice(8)}日`:''}</span></div>
       <div className="tl-axis">
        {g.events.map((e:Row)=>{
         const {Icon,color}=nodeStyle(e);
         const time=eventTime(e.date);
         const target=targetOf?targetOf(e):(e.sourceId&&openable.has(e.sourceId)?{action:'item',label:'打开源内容'}:null);const canOpen=!!target;
         return <div className="tl-ev" key={e.id}>
          <span className="tl-node" style={{background:color}}><Icon size={13} strokeWidth={2.4}/></span>
          <div className="tl-ev-body">
           {time&&<time>{time}</time>}
           {canOpen
            ?<button type="button" className="tl-ev-title" title={target.label} onClick={()=>onOpenEvent(e)}>{e.title}<ArrowUpRight size={12} className="tl-ev-jump"/></button>
            :<p className="tl-ev-title is-static">{e.title}</p>}
           {e.type==='memory'&&<button type="button" className="subtle memory-jump" onClick={()=>onJumpMemory(e)}>在宇宙中查看 <ArrowUpRight size={13}/></button>}
          </div>
         </div>;
        })}
       </div>
       {g.hiddenInDay>0&&<p className="muted tl-hidden-day">这一天还有 {g.hiddenInDay} 条未显示，点下方「显示更早」继续展开。</p>}
      </div>)}
     {page.hasMore&&<button type="button" className="tl-more" onClick={()=>setBudget(budget+TIMELINE_EVENT_BUDGET)}>显示更早的记录（已显示 {page.shown} / 共 {page.total} 条）</button>}
    </div>}

  {pastYears.length>0&&<div className="tl-past">
   <h3>往年今日</h3>
   {pastYears.slice(0,20).map((e:Row)=>{const t=pastYearTarget(e,{items:items||[]});return <button key={e.id} type="button" className="subtle memory-jump past-year-row" title={t?.label||''} onClick={()=>onPastYear?onPastYear(e,t):onJumpMemory(e)}><span className="past-year-title">{e.title}</span>{t&&<span className="past-year-goto">{t.label} <ArrowUpRight size={12}/></span>}</button>;})}
   {pastYears.length>20&&<span className="muted">往年今日共 {pastYears.length} 条，已显示前 20 条。</span>}
  </div>}
 </section>;
}
