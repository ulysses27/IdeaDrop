// 陪伴球动作系统纯逻辑（2027-01-02 方案落地）：五状态 + 感叹号通知联动。
// 平时轻呼吸 / 有未读感叹号+轻跳两下后安静 / 专注进度圆环 / 成就开心跳 / 久无操作打盹。
// 优先级：开心跳（瞬时）> 专注圆环 > 轻跳提醒（瞬时）> 打盹 > 轻呼吸。
// 感叹号独立于状态：只要有未读就挂着，读完消失；关动作或 reduced-motion 只留感叹号（圆环为状态指示，静止保留）。
export const PET_IDLE_MS=180000; // 久无操作 3 分钟打盹，一操作就醒
export function petState({unread=0,focus=false,celebrating=false,alerting=false,idle=false,actions=true,reduced=false}={}){
  const bang=unread>0;
  const animate=actions&&!reduced;
  let state='breathe';
  if(animate&&celebrating)state='celebrate';
  else if(focus)state='focus';
  else if(animate&&alerting)state='alert';
  else if(animate&&idle)state='sleep';
  else if(!animate)state='still';
  return {state,bang,animate};
}
// 专注圆环弧长 = 剩余占比，随剩余时间走完；无会话/非法值返回 0。
export function petFocusFraction(remaining,durationSec){
  const total=(Number(durationSec)||0)*1000;
  if(!total||!Number.isFinite(remaining))return 0;
  return Math.max(0,Math.min(1,remaining/total));
}
export const isPetIdle=(lastActivity,now,threshold=PET_IDLE_MS)=>
  Number.isFinite(lastActivity)&&now-lastActivity>=threshold;
