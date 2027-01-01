import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,Bot,Check,CheckCheck,CircleDot,Clock,CornerDownLeft,FolderCheck,Lightbulb,NotebookPen,Orbit,Plus,RotateCcw,Sparkles,Star} from 'lucide-react';
import {AnimatedNumber} from './motionFeel';
// @ts-ignore 纯逻辑 .mjs，与 domain.mjs 同风格
import {activityByDay,buildHeatWeeks,groupEventsByDay,streakDays,eventTime,dayGroupLabel} from '../timeline.mjs';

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
  case 'achievement':return{Icon:Star,color:'#ea580c'};
  case 'memory':return{Icon:Orbit,color:'#7c3aed'};
  case 'project':return{Icon:FolderCheck,color:'#b45309'};
  case 'ai-answer':return{Icon:Sparkles,color:'#111114'};
  case 'review-note':return{Icon:NotebookPen,color:'#6d7c00'};
  default:return{Icon:CircleDot,color:'#8a8f98'};
 }
}

const PAGE_DAYS=14; // 时间轴先渲染最近 14 个有记录的日子，点「显示更早」再展开

export default function TimelinePanel({events,selectedDate,todayStr,doneCount,focusMin,reduced,openable,onSelectDate,onOpenEvent,onJumpMemory,onAdd}:{
 events:Row[];selectedDate:string;todayStr:string;doneCount:number;focusMin:number;reduced:boolean;
 openable:Set<string>;onSelectDate:(d:string)=>void;onOpenEvent:(e:Row)=>void;
 onJumpMemory:(e:Row)=>void;onAdd:()=>void;
}){
 const counts=useMemo(()=>activityByDay(events),[events]);
 const heat=useMemo(()=>buildHeatWeeks(todayStr,counts,26),[todayStr,counts]);
 const groups=useMemo(()=>groupEventsByDay(events,todayStr),[events,todayStr]);
 const streak=useMemo(()=>streakDays(counts,todayStr),[counts,todayStr]);
 const [limit,setLimit]=useState(PAGE_DAYS);
 const scrollRef=useRef<HTMLDivElement>(null);
 const selectedIndex=groups.findIndex((g:Row)=>g.date===selectedDate);
 const visible=groups.slice(0,limit);
 const pastYears=useMemo(()=>events.filter(e=>{
  const d=String(e.date||'').slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d)&&d.slice(5)===todayStr.slice(5)&&d.slice(0,4)!==todayStr.slice(0,4);
 }),[events,todayStr]);

 // 选中日期若在未展开的更早分组里，先扩容再滚动；无记录的日子不滚动（显示空状态）。
 useEffect(()=>{
  if(selectedIndex>=limit)setLimit(selectedIndex+PAGE_DAYS);
 },[selectedIndex,limit]);
 useEffect(()=>{
  const box=scrollRef.current;if(!box||selectedIndex<0||selectedIndex>=limit)return;
  const el=box.querySelector<HTMLElement>(`[data-tl-date="${selectedDate}"]`);
  if(el)box.scrollTo({top:Math.max(0,box.scrollTop+el.getBoundingClientRect().top-box.getBoundingClientRect().top-6),behavior:reduced?'auto':'smooth'});
 },[selectedDate,selectedIndex,limit,reduced]);

 const dayWord=selectedDate===todayStr?'今日':'当日';
 return <section className="panel tl-panel">
  <div className="card-heading"><h2>时间线</h2><span className="pill">近 26 周</span></div>

  <div className="tl-heat" role="group" aria-label="近 26 周活跃热力图">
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
  </div>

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
         const canOpen=!!e.sourceId&&openable.has(e.sourceId);
         return <div className="tl-ev" key={e.id}>
          <span className="tl-node" style={{background:color}}><Icon size={13} strokeWidth={2.4}/></span>
          <div className="tl-ev-body">
           {time&&<time>{time}</time>}
           {canOpen
            ?<button type="button" className="tl-ev-title" onClick={()=>onOpenEvent(e)}>{e.title}</button>
            :<p className="tl-ev-title is-static">{e.title}</p>}
           {e.type==='memory'&&<button type="button" className="subtle memory-jump" onClick={()=>onJumpMemory(e)}>在宇宙中查看 <ArrowUpRight size={13}/></button>}
          </div>
         </div>;
        })}
       </div>
      </div>)}
     {groups.length>limit&&<button type="button" className="tl-more" onClick={()=>setLimit(limit+PAGE_DAYS)}>显示更早的记录</button>}
    </div>}

  {pastYears.length>0&&<div className="tl-past">
   <h3>往年今日</h3>
   {pastYears.map((e:Row)=><button key={e.id} type="button" className="subtle memory-jump" onClick={()=>onJumpMemory(e)}>{e.title} <Orbit size={13}/></button>)}
  </div>}
 </section>;
}
