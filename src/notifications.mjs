// 通知中心纯逻辑（C 组合 2027-01-02）：toast 同时落进通知中心持久化，关掉可找回。
// 通知形状 {id,key?,title,text,category,type,page,itemId,read,created}，列表新→旧。
export const NOTIFICATION_CATEGORIES=[
 {id:'all',label:'全部'},{id:'todo',label:'待办'},{id:'ai',label:'AI'},
 {id:'focus',label:'专注'},{id:'achievement',label:'成就'},{id:'system',label:'系统'},
];
const CATEGORY_LABEL={todo:'待办',ai:'AI',focus:'专注',achievement:'成就',system:'通知'};
// 分类推断：显式 category 优先；提醒 kind（todo-overdue/ai-review/focus-done）次之；最后按文案关键词。
export function notificationCategory({category,kind,text}={}){
 if(category&&CATEGORY_LABEL[category])return category;
 if(kind){
  if(String(kind).startsWith('todo'))return 'todo';
  if(String(kind).startsWith('ai')||kind==='review')return 'ai';
  if(String(kind).startsWith('focus'))return 'focus';
  if(String(kind).startsWith('achievement'))return 'achievement';
 }
 const t=String(text||'');
 if(/成就解锁|解锁成就/.test(t))return 'achievement';
 if(/专注/.test(t))return 'focus';
 if(/AI|审核|交接|派活|回传/.test(t))return 'ai';
 if(/待办|逾期|到期/.test(t))return 'todo';
 return 'system';
}
export function makeNotification({id,text,title,category,kind,type='info',page='',itemId='',key='',now=new Date().toISOString()}={}){
 const body=String(text||'').trim();
 const cat=notificationCategory({category,kind,text:body});
 let head=String(title||'').trim();
 if(!head){
  const split=body.split(/[：:]/)[0]?.trim();
  head=split&&split.length<=14&&split!==body?split:(body.length>18?body.slice(0,18)+'…':body)||CATEGORY_LABEL[cat];
 }
 return {id:id||key||('n-'+now+'-'+Math.random().toString(36).slice(2,8)),
  ...(key?{key}:{}),title:head,text:body,category:cat,type,page:page||'',itemId:itemId||'',read:false,created:now};
}
// 加入通知：同 key 去重（提醒每天一次，重复触发只刷新时间并恢复未读）；上限截断最旧。
export function addNotification(list,notif,cap=200){
 const rows=Array.isArray(list)?list.filter(n=>n&&typeof n==='object'):[];
 const rest=notif.key?rows.filter(n=>n.key!==notif.key):rows;
 return [notif,...rest].slice(0,cap);
}
export const unreadCount=list=>(Array.isArray(list)?list:[]).filter(n=>n&&!n.read).length;
export function markNotificationRead(list,id){
 return (Array.isArray(list)?list:[]).map(n=>n.id===id?{...n,read:true}:n);
}
export const markAllNotificationsRead=list=>(Array.isArray(list)?list:[]).map(n=>n.read?n:{...n,read:true});
export function filterNotifications(list,category='all'){
 const rows=Array.isArray(list)?list:[];
 return category==='all'?rows:rows.filter(n=>n.category===category);
}
// 备份/旧数据归一：缺字段补默认，坏条目丢弃，超上限截断。
export function normalizeNotifications(value,cap=200){
 if(!Array.isArray(value))return [];
 const seen=new Set(),out=[];
 for(const n of value){
  if(!n||typeof n!=='object'||Array.isArray(n))continue;
  const text=typeof n.text==='string'?n.text:'';
  if(!text)continue;
  const id=typeof n.id==='string'&&n.id?n.id:'n-restored-'+out.length;
  if(seen.has(id))continue;seen.add(id);
  out.push({id,...(typeof n.key==='string'&&n.key?{key:n.key}:{}),
   title:typeof n.title==='string'&&n.title?n.title:CATEGORY_LABEL[notificationCategory({category:n.category,text})],
   text,category:notificationCategory({category:n.category,text}),
   type:['info','success','error'].includes(n.type)?n.type:'info',
   page:typeof n.page==='string'?n.page:'',itemId:typeof n.itemId==='string'?n.itemId:'',
   read:!!n.read,created:typeof n.created==='string'?n.created:''});
  if(out.length>=cap)break;
 }
 return out;
}
export function notificationTimeLabel(created,now=Date.now()){
 const t=Date.parse(created||'');
 if(!Number.isFinite(t))return '';
 const mins=Math.max(0,Math.floor((now-t)/60000));
 if(mins<1)return '刚刚';
 if(mins<60)return mins+' 分钟前';
 if(mins<1440)return Math.floor(mins/60)+' 小时前';
 if(mins<10080)return Math.floor(mins/1440)+' 天前';
 const d=new Date(t);
 return (d.getMonth()+1)+'月'+d.getDate()+'日';
}

// 通知分级（真人走查 2027-01-02）：自己刚做的例行动作只弹 toast，不进通知中心攒未读；
// 只有需要回头处理/错过会误事的才落中心：显式提醒(kind/key/category)、错误、
// 待审核/逾期到期/同步待处理/专注完成/恢复迁移等。
export function shouldPersistNotification({text,type,category,kind,key}={}){
 if(kind||key||category)return true;
 if(type==='error')return true;
 const s=String(text||'');
 return /待审核|等待审核|已返回结果|本轮专注完成|专注完成|成就解锁|逾期|到期|同步冲突|待下载|待处理|备份已恢复|已应用远端|智能合并完成|已迁移|自动清理|恢复通知|离线/.test(s);
}
