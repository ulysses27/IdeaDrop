// 专注会话纯逻辑：目标时间戳驱动，休眠/隐藏/刷新后按真实时间结算，不靠 setInterval 累减。
// session: {taskId,durationSec,startedAt,endsAt,accumulatedMs,running,pausedRemainingMs}
export function createFocusSession(taskId='',durationSec=25*60,now=Date.now()){
  const dur=Math.max(60,Math.round(durationSec)||25*60);
  return {taskId:taskId||'',durationSec:dur,startedAt:now,endsAt:now+dur*1000,accumulatedMs:0,running:true,pausedRemainingMs:null};
}
export function remainingMs(session,now=Date.now()){
  if(!session)return 0;
  if(session.running)return Math.max(0,(session.endsAt||now)-now);
  return Math.max(0,session.pausedRemainingMs??session.durationSec*1000);
}
export function elapsedMs(session,now=Date.now()){
  if(!session)return 0;
  const total=session.durationSec*1000;
  return Math.min(total,Math.max(0,total-remainingMs(session,now)));
}
export function pauseFocus(session,now=Date.now()){
  if(!session||!session.running)return session;
  return {...session,running:false,pausedRemainingMs:remainingMs(session,now),accumulatedMs:elapsedMs(session,now)};
}
export function resumeFocus(session,now=Date.now()){
  if(!session||session.running)return session;
  const remain=remainingMs(session,now);
  return {...session,running:true,endsAt:now+remain,pausedRemainingMs:null};
}
// 重置本轮：保留任务与总时长，回到满格待开始（已专注时间不记录，撤销可恢复原会话）。
export function resetFocus(session,now=Date.now()){
  if(!session)return null;
  const dur=Math.max(60,Math.round(session.durationSec)||25*60);
  return {taskId:session.taskId||'',durationSec:dur,startedAt:now,endsAt:now+dur*1000,
    accumulatedMs:0,running:false,pausedRemainingMs:dur*1000};
}
// A 版大圆环时钟：统一 HH:MM:SS（25 分钟显示 00:25:00，90 分钟显示 01:30:00）。
export function formatFocusClock(totalSec){
  const sec=Math.max(0,Math.floor(Number(totalSec)||0));
  const pad=n=>String(n).padStart(2,'0');
  return pad(Math.floor(sec/3600))+':'+pad(Math.floor(sec%3600/60))+':'+pad(sec%60);
}
// 结算一段专注：返回要落盘的记录（秒数封顶为整轮时长，休眠跨夜也不会记出天文数字）。
export function settleFocus(session,now=Date.now()){
  if(!session)return null;
  const seconds=Math.round(elapsedMs(session,now)/1000);
  return {taskId:session.taskId||'',seconds,completed:remainingMs(session,now)<=0};
}
export function isValidFocusSession(v){
  return !!v&&typeof v==='object'&&Number.isFinite(v.durationSec)&&v.durationSec>=60
    &&Number.isFinite(v.startedAt)&&(v.running?Number.isFinite(v.endsAt):Number.isFinite(v.pausedRemainingMs));
}
export const FOCUS_STORAGE_KEY='ideadrop-focus-session';
export function loadFocusSession(storage){
  try{
    const raw=storage?.getItem(FOCUS_STORAGE_KEY);
    if(!raw)return null;
    const v=JSON.parse(raw);
    return isValidFocusSession(v)?v:null;
  }catch{return null;}
}
export function saveFocusSession(storage,session){
  try{
    if(session)storage?.setItem(FOCUS_STORAGE_KEY,JSON.stringify(session));
    else storage?.removeItem(FOCUS_STORAGE_KEY);
  }catch{}
}

// 专注时长五档（重新设计 11）：15/25/45/90/自定义，90 分钟档使「长跑选手」成就可达。
export const FOCUS_DURATION_PRESETS=[15,25,45,90];
export function normalizeFocusMinutes(value,fallback=25){
  const n=Math.round(Number(value));
  if(!Number.isFinite(n))return fallback;
  return Math.max(1,Math.min(480,n));
}
export const isFocusPreset=minutes=>FOCUS_DURATION_PRESETS.includes(normalizeFocusMinutes(minutes,0));
export const focusDurationSec=minutes=>normalizeFocusMinutes(minutes)*60;
