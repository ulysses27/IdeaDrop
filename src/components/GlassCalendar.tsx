import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CalendarDays,ChevronLeft,ChevronRight} from 'lucide-react';
import {DUR} from '../motion.tokens';

/* 日历最终版（2027-01-02 用户确认）：黑色极简面板 + 大字月份，小字次色橄榄黄绿 #6d7c00。
   MonthCalendar 供首页月历 / 日历页；GlassDatePicker 替换全部原生 <input type="date">，
   点开液态展开（从触发胶囊形变）、日期交错入场、切月横向滑动。样式在 src/polish10.css。 */

const MONTH_EN=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
const pad=(n:number)=>String(n).padStart(2,'0');
export const fmtDate=(y:number,m:number,d:number)=>`${y}-${pad(m+1)}-${pad(d)}`;
export function parseDate(s?:string|null){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');return m?{y:+m[1],m:+m[2]-1,d:+m[3]}:null;}
export function todayStr(){const n=new Date();return fmtDate(n.getFullYear(),n.getMonth(),n.getDate());}
function shiftMonthKey(month:string,step:number){const[y,m]=month.split('-').map(Number);const d=new Date(y,m-1+step,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;}

export type CalMarks={dots:string[],title?:string};
type MonthProps={
 month:string;                 // 'YYYY-MM'
 selected?:string;             // 'YYYY-MM-DD'
 today?:string;
 summary?:string;              // 大字月份下方小字，如「1月 · 3 项安排」
 footerLeft?:React.ReactNode;
 footerRight?:React.ReactNode;
 marks?:(date:string)=>CalMarks|undefined;
 onSelect:(date:string)=>void;
 onMonthChange:(month:string)=>void;
 onDropDate?:(date:string,e:React.DragEvent)=>void;
 compact?:boolean;
 reduced?:boolean;
};
export function MonthCalendar({month,selected,today=todayStr(),summary,footerLeft,footerRight,marks,onSelect,onMonthChange,onDropDate,compact,reduced}:MonthProps){
 const [dir,setDir]=useState(0);const [dragOver,setDragOver]=useState('');
 const [y,m]=month.split('-').map(Number);const mi=m-1;
 const first=new Date(y,mi,1),days=new Date(y,mi+1,0).getDate(),lead=(first.getDay()+6)%7;
 const prevDays=new Date(y,mi,0).getDate();
 const cells:{date:string,day:number,out:boolean}[]=[];
 for(let i=lead-1;i>=0;i--){const d=prevDays-i;const p=new Date(y,mi-1,d);cells.push({date:fmtDate(p.getFullYear(),p.getMonth(),d),day:d,out:true});}
 for(let d=1;d<=days;d++)cells.push({date:fmtDate(y,mi,d),day:d,out:false});
 while(cells.length%7){const d=cells.length-lead-days+1;const p=new Date(y,mi+1,d);cells.push({date:fmtDate(p.getFullYear(),p.getMonth(),d),day:d,out:true});}
 const nav=(step:number)=>{setDir(step);onMonthChange(shiftMonthKey(month,step));};
 const pick=(date:string)=>{if(date.slice(0,7)!==month){setDir(date<month+'-01'?-1:1);onMonthChange(date.slice(0,7));}onSelect(date);};
 const gridKey=(e:React.KeyboardEvent)=>{
  const step=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:e.key==='ArrowUp'?-7:e.key==='ArrowDown'?7:0;
  if(!step)return;e.preventDefault();
  const btns=Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.gc-day'));
  const i=btns.indexOf(document.activeElement as HTMLButtonElement);
  btns[Math.max(0,Math.min(btns.length-1,i+step))]?.focus();
 };
 return <div className={'glass-calendar'+(compact?' gc-compact':'')+(reduced?' gc-reduced':'')}>
  <div className="gc-head">
   <div className="gc-head-main">
    <div className="gc-big" aria-hidden="true">{pad(m)}<b>.</b></div>
    <div className="gc-sub">{summary||`${m}月`}</div>
   </div>
   <div className="gc-head-side">
    <div className="gc-meta" aria-hidden="true">{y}<br/>{MONTH_EN[mi]}</div>
    <div className="gc-nav">
     <button type="button" className="gc-nav-btn" aria-label="上个月" onClick={()=>nav(-1)}><ChevronLeft size={17}/></button>
     <button type="button" className="gc-nav-btn" aria-label="下个月" onClick={()=>nav(1)}><ChevronRight size={17}/></button>
    </div>
   </div>
  </div>
  <div className="gc-weekdays" aria-hidden="true">{'一二三四五六日'.split('').map(d=><span key={d}>{d}</span>)}</div>
  <div key={month} className={'gc-grid '+(dir>0?'gc-slide-next':dir<0?'gc-slide-prev':'')} role="grid" aria-label={`${y}年${m}月`} onKeyDown={gridKey}>
   {cells.map((c,i)=>{
    const mk=marks?.(c.date),we=i%7>=5;
    return <button type="button" key={c.date} role="gridcell" data-date={c.date}
     style={{'--i':i} as React.CSSProperties}
     aria-label={c.date+(c.date===today?'（今天）':'')+(mk?.title?'，'+mk.title:'')}
     aria-selected={selected===c.date} title={mk?.title||undefined}
     className={'gc-day'+(c.out?' gc-out':'')+(we&&!c.out?' gc-weekend':'')+(selected===c.date?' gc-selected':'')+(c.date===today?' gc-today':'')+(dragOver===c.date?' gc-dragover':'')}
     onClick={()=>pick(c.date)}
     onDragOver={onDropDate?e=>{e.preventDefault();setDragOver(c.date);}:undefined}
     onDragLeave={onDropDate?()=>setDragOver(''):undefined}
     onDrop={onDropDate?e=>{setDragOver('');onDropDate(c.date,e);}:undefined}>
     <span className="gc-day-num">{c.day}</span>
     {!!mk?.dots.length&&<span className="gc-dots">{mk.dots.map((d,j)=><i key={j} className={'gc-dot '+d}/>)}</span>}
    </button>;
   })}
  </div>
  {(footerLeft||footerRight)&&<div className="gc-foot"><span>{footerLeft}</span><span>{footerRight}</span></div>}
 </div>;
}

type PickerProps={
 value?:string;
 onChange:(value:string)=>void;
 ariaLabel:string;
 placeholder?:string;
 className?:string;
 align?:'start'|'end';
 clearable?:boolean;
 invalid?:boolean;
 reduced?:boolean;
 marks?:(date:string)=>CalMarks|undefined;
};
export function GlassDatePicker({value,onChange,ariaLabel,placeholder='选择日期',className='',align='start',clearable=true,invalid,reduced,marks}:PickerProps){
 const [open,setOpen]=useState(false),[closing,setClosing]=useState(false);
 const [month,setMonth]=useState(()=>(parseDate(value)?value!.slice(0,7):todayStr().slice(0,7)));
 const [pos,setPos]=useState<{left:number,top:number,origin:string}|null>(null);
 const root=useRef<HTMLSpanElement>(null),trigger=useRef<HTMLButtonElement>(null),pop=useRef<HTMLDivElement>(null),timer=useRef<number>(0);
 const today=todayStr();
 const place=()=>{
  const r=trigger.current?.getBoundingClientRect();if(!r)return;
  const W=Math.min(336,innerWidth-24),H=452;
  const left=Math.max(12,Math.min(align==='end'?r.right-W:r.left,innerWidth-W-12));
  const below=innerHeight-r.bottom,above=r.top;
  const flip=below<H+16&&above>below;
  const top=flip?Math.max(12,r.top-Math.min(H,above-10)):r.bottom+10;
  setPos({left,top,origin:`${align==='end'?'88%':'12%'} ${flip?'100%':'0%'}`});
 };
 const show=()=>{clearTimeout(timer.current);setClosing(false);setMonth(parseDate(value)?value!.slice(0,7):today.slice(0,7));place();setOpen(true);};
 const hide=(refocus=true)=>{if(!open)return;setClosing(true);timer.current=window.setTimeout(()=>{setOpen(false);setClosing(false);if(refocus)trigger.current?.focus();},reduced?0:DUR.fast*1000);};
 useEffect(()=>{
  if(!open)return;
  const t=requestAnimationFrame(()=>{place();
   (pop.current?.querySelector<HTMLElement>('.gc-selected')||pop.current?.querySelector<HTMLElement>('.gc-today')||pop.current?.querySelector<HTMLElement>('.gc-day:not(.gc-out)'))?.focus();});
  const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node)&&!pop.current?.contains(e.target as Node))hide(false);};
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();hide();}};
  const gone=()=>hide(false);
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',esc,true);
  addEventListener('resize',gone);
  return()=>{cancelAnimationFrame(t);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',esc,true);removeEventListener('resize',gone);};
 },[open]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const choose=(date:string)=>{onChange(date);hide();};
 const label=parseDate(value)?value!.replaceAll('-','/'):placeholder;
 return <span className={'glass-date-picker '+className} ref={root}>
  <button type="button" ref={trigger} className={'gdp-trigger'+(value?' has-value':'')+(open?' is-open':'')+(invalid?' is-invalid':'')}
   aria-label={ariaLabel} aria-haspopup="dialog" aria-expanded={open} aria-invalid={invalid||undefined}
   onClick={()=>open?hide():show()}>
   <CalendarDays size={14} className="gdp-icon"/><span>{label}</span>
  </button>
  {open&&pos&&createPortal(<div ref={pop} role="dialog" aria-label={ariaLabel+'选择'} className={'gdp-pop'+(closing?' gdp-closing':'')+(reduced?' gc-reduced':'')+(document.querySelector('.theme-dark')?' gdp-dark':'')}
    style={{left:pos.left,top:pos.top,transformOrigin:pos.origin}}>
   <MonthCalendar compact reduced={reduced} month={month} selected={value||undefined} today={today} marks={marks}
    summary={`${+month.slice(5)}月`} onMonthChange={setMonth} onSelect={choose}
    footerLeft={clearable&&value?<button type="button" className="gdp-foot-btn" onClick={()=>{onChange('');hide();}}>清除</button>:<span className="gdp-foot-hint">{value||'未选择'}</span>}
    footerRight={<button type="button" className="gdp-foot-btn gdp-today-btn" onClick={()=>choose(today)}>今天</button>}/>
  </div>,document.body)}
 </span>;
}
