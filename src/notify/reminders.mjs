// 提醒通知纯逻辑：到期/逾期待办、AI 待审核的提醒生成、勿扰时段、防重复。
import {localDate,today} from '../domain.mjs';
// 返回 [{key,kind,title,body,page,itemId}]；key 稳定用于去重（逾期每天最多提醒一次）。
export function dueReminders(state,now=new Date(),settings={}){
  const out=[],day=today(now);
  if(settings.notifyTodos!==false){
    for(const item of state?.items||[]){
      if(item.deleted||item.kind!=='todo'||item.done||!item.date)continue;
      if(item.date>day)continue;
      const overdue=item.date<day;
      out.push({key:`todo:${item.id}:${day}`,kind:overdue?'todo-overdue':'todo-due',
        title:overdue?'待办已逾期':'待办今天到期',
        body:`「${item.title}」${overdue?'原定 '+item.date:''}`.trim(),
        page:'tasks',itemId:item.id});
    }
  }
  if(settings.notifyReview!==false){
    for(const run of state?.runs||[]){
      if(run.status!=='review')continue;
      out.push({key:`review:${run.id}`,kind:'ai-review',title:'AI 结果待审核',
        body:`「${run.title}」已返回结果，等待你审核`,page:'console',itemId:run.sourceId||''});
    }
  }
  return out;
}
// 勿扰时段：start/end 为 "HH:MM"，支持跨夜（如 22:00–08:00）；start==end 视为关闭。
export function inQuietHours(now=new Date(),quiet={}){
  const parse=s=>{const m=String(s||'').match(/^(\d{1,2}):(\d{2})$/);return m?Number(m[1])*60+Number(m[2]):null;};
  const start=parse(quiet.start),end=parse(quiet.end);
  if(start===null||end===null||start===end)return false;
  const cur=now.getHours()*60+now.getMinutes();
  return start<end?(cur>=start&&cur<end):(cur>=start||cur<end);
}
export function filterNewReminders(reminders,notifiedKeys=[]){
  const seen=new Set(notifiedKeys||[]);
  return (reminders||[]).filter(r=>!seen.has(r.key));
}
// 去重键修剪：只保留最近 keep 个，避免 settings 无限膨胀。
export function pruneNotifiedKeys(keys,keep=200){
  const list=[...(keys||[])];
  return list.length>keep?list.slice(list.length-keep):list;
}
export const focusDoneReminder=(taskTitle='')=>({key:'focus:'+Date.now(),kind:'focus-done',
  title:'专注完成',body:taskTitle?`「${taskTitle}」这一轮专注完成了，休息一下吧。`:'本轮专注完成，休息一下吧。',
  page:'home',itemId:''});
export {localDate};
