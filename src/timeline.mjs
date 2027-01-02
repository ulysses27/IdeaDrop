// 时间线组合版纯逻辑：热力分档 / 26 周热力格 / 按天分组 / 连续记录天数。
// 日期口径与全站一致走 localDate（本地日期，禁止 UTC slice）。
import {localDate,addDays} from './domain.mjs';

// 活跃度分档：0 次=0，1 次=1，2–3 次=2，4–6 次=3，≥7 次=4（对应橙色 5 档色阶）。
export function heatLevel(count){
 const n=Math.max(0,Math.floor(Number(count)||0));
 if(n===0)return 0;
 if(n===1)return 1;
 if(n<=3)return 2;
 if(n<=6)return 3;
 return 4;
}

// 当天事件数（events + memory items 合并后的统一事件列表），按本地日期计数。
export function activityByDay(events){
 const counts=new Map();
 for(const e of events||[]){
  const d=localDate(e?.date);
  if(d)counts.set(d,(counts.get(d)||0)+1);
 }
 return counts;
}

// 周一为一周起点：返回 dateStr 所在周的周一。
export function mondayOf(dateStr){
 const base=localDate(dateStr);if(!base)return null;
 const d=new Date(base+'T12:00:00');
 const offset=(d.getDay()+6)%7; // 周一=0 … 周日=6
 return addDays(base,-offset);
}

// 最近 weeks 周热力格：最后一列为本周（周一至周日），今天之后的格子 future=true。
// 返回 {weeks:[[{date,count,level,future,isToday}×7]…], monthLabels:[每列标签或'']}。
export function buildHeatWeeks(todayStr,counts,weeks=26){
 const thisMonday=mondayOf(todayStr);
 if(!thisMonday)return{weeks:[],monthLabels:[]};
 const start=addDays(thisMonday,-7*(weeks-1));
 const cols=[],monthLabels=[];
 let prevMonth='';
 for(let w=0;w<weeks;w++){
  const col=[];
  for(let r=0;r<7;r++){
   const date=addDays(start,w*7+r);
   const count=counts?.get(date)||0;
   col.push({date,count,level:heatLevel(count),future:date>todayStr,isToday:date===todayStr});
  }
  cols.push(col);
  // 月份标签：该列包含某月 1 号时标该月（首列标周一所在月，方便定位）。
  const first=col.find(c=>c.date.slice(8)==='01');
  const month=first?first.date.slice(0,7):(w===0?col[0].date.slice(0,7):'');
  monthLabels.push(month&&month!==prevMonth?`${+month.slice(5)}月`:'');
  if(month)prevMonth=month;
 }
 return{weeks:cols,monthLabels};
}

// 分组标题：今天 / 昨天 / M月D日（跨年带年份）。
export function dayGroupLabel(dateStr,todayStr){
 if(dateStr===todayStr)return'今天';
 if(dateStr===addDays(todayStr,-1))return'昨天';
 const [y,m,d]=dateStr.split('-').map(Number);
 return (y!==+todayStr.slice(0,4)?`${y}年`:'')+`${m}月${d}日`;
}

// 事件按天分组，组与组内均按时间倒序；无有效日期的事件丢弃。
export function groupEventsByDay(events,todayStr){
 const sorted=[...(events||[])]
  .filter(e=>localDate(e?.date))
  .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const groups=[];
 for(const e of sorted){
  const date=localDate(e.date);
  const last=groups[groups.length-1];
  if(last&&last.date===date)last.events.push(e);
  else groups.push({date,label:dayGroupLabel(date,todayStr),events:[e]});
 }
 return groups;
}

// 连续记录天数：今天有活跃从今天数起，否则从昨天数起（今天还没记录不打断连续）。
export function streakDays(counts,todayStr){
 let cursor=counts?.get(todayStr)?todayStr:addDays(todayStr,-1);
 let streak=0;
 while(cursor&&counts?.get(cursor)){streak++;cursor=addDays(cursor,-1);}
 return streak;
}

// 事件时刻 HH:mm（本地）；只有日期没有时刻（如回忆日期）返回 ''。
export function eventTime(value){
 if(typeof value!=='string'||!/T\d{2}:\d{2}/.test(value))return'';
 const d=new Date(value);
 if(!Number.isFinite(d.getTime()))return'';
 return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

// 审计 #9：同一天多条成就事件合并成一条，避免刷屏盖过完成记录（热力计数仍按原始事件）。
export function collapseAchievementEvents(groups){
 return (groups||[]).map(g=>{
  const ach=g.events.filter(e=>e.type==='achievement');
  if(ach.length<2)return g;
  const names=ach.map(e=>String(e.title||'').replace(/^(解锁成就|达成成就)[:：]?\s*/,'')); 
  const merged={...ach[0],id:'ach-merged-'+g.date,title:'解锁成就 ×'+ach.length+'：'+names.join('、'),sourceId:''};
  let placed=false;const events=[];
  for(const e of g.events){if(e.type==='achievement'){if(!placed){events.push(merged);placed=true;}}else events.push(e);}
  return {...g,events};
 });
}

// 19 往年今日按类型分流：记忆类在记忆空间（偏好视图）看；日程/待办等有源条目的打开源条目；
// 其余按事件类型去对应页。不再一律跳记忆空间、更不改视图偏好。
export function pastYearTarget(e,ctx={}){
 if(!e)return null;
 const items=ctx.items||[];
 const source=e.sourceId?items.find(i=>i.id===e.sourceId&&!i.deleted):null;
 if(e.type==='memory'||source?.memory)
  return {action:'memory',label:'在记忆空间查看',date:localDate(e.date)||'',sourceId:e.sourceId||''};
 if(source)return {action:'item',id:source.id,label:source.kind==='todo'?'打开这条待办':'打开源内容'};
 if(e.type==='achievement')return {action:'page',page:'achievements',label:'去成就页查看'};
 if(['dispatch','review','run-status','member'].includes(e.type))return {action:'page',page:'console',label:'去 AI 团队查看'};
 if(e.type==='project')return {action:'page',page:'projects',label:'去项目页查看'};
 if(e.type==='focus')return {action:'page',page:'home',label:'回今日页看专注'};
 return {action:'page',page:'calendar',label:'在日历回顾此日',date:localDate(e.date)||''};
}
