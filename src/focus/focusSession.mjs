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
