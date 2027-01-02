import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState,validateState,groupTodos,reorderTodos,batchCompleteTodos,batchRescheduleTodos,batchAssignTodos,batchDeleteTodos} from '../src/domain.mjs';
import {makeNotification,addNotification,unreadCount,markNotificationRead,markAllNotificationsRead,filterNotifications,normalizeNotifications,notificationCategory} from '../src/notifications.mjs';

test('通知分类推断与标题提取',()=>{
 assert.equal(notificationCategory({kind:'todo-overdue',text:'x'}),'todo');
 assert.equal(notificationCategory({kind:'ai-review',text:'x'}),'ai');
 assert.equal(notificationCategory({text:'专注结束，本轮 25 分钟'}),'focus');
 assert.equal(notificationCategory({text:'成就解锁：第一次交接'}),'achievement');
 assert.equal(notificationCategory({text:'已置顶'}),'system');
 const n=makeNotification({id:'1',text:'待办已逾期：「补交报告」原定昨天',kind:'todo-overdue',page:'tasks',itemId:'t1',key:'todo:t1:d'});
 assert.equal(n.title,'待办已逾期');assert.equal(n.category,'todo');assert.equal(n.read,false);
});
test('通知落盘：同 key 去重刷新、未读计数、已读/全读/筛选、上限',()=>{
 let list=[];
 list=addNotification(list,makeNotification({id:'a',text:'待办今天到期：甲',key:'k1'}));
 list=addNotification(list,makeNotification({id:'b',text:'AI 结果待审核：乙',kind:'ai-review'}));
 list=addNotification(list,makeNotification({id:'a2',text:'待办已逾期：甲',key:'k1'}));
 assert.equal(list.length,2);assert.equal(list[0].id,'a2');assert.equal(unreadCount(list),2);
 list=markNotificationRead(list,'a2');assert.equal(unreadCount(list),1);
 assert.equal(filterNotifications(list,'ai').length,1);
 assert.equal(unreadCount(markAllNotificationsRead(list)),0);
 let big=[];for(let i=0;i<210;i++)big=addNotification(big,makeNotification({id:'n'+i,text:'通知'+i}));
 assert.equal(big.length,200);assert.equal(big[0].id,'n209');
});
test('通知校验归一：旧数据无 notifications 补空、坏条目丢弃',()=>{
 const st=createState();delete st.notifications;
 assert.deepEqual(validateState(structuredClone(st)).notifications,[]);
 const rows=normalizeNotifications([{id:'x',text:'专注完成'},{bad:1},{id:'x',text:'重复'},{text:''},null]);
 assert.equal(rows.length,1);assert.equal(rows[0].category,'focus');
 const st2=createState();st2.notifications=[{id:'y',text:'AI 结果待审核：丙',category:'ai',read:true,created:'2027-01-02T00:00:00Z'}];
 const v=validateState(structuredClone(st2));
 assert.equal(v.notifications[0].read,true);assert.equal(v.notifications[0].category,'ai');
});
const todoState=()=>{
 const st=createState();st.projects.push({id:'p1',title:'项目一'});
 st.items.push(
  {id:'a',kind:'todo',title:'甲',date:'2027-01-02',priority:'普通'},
  {id:'b',kind:'todo',title:'乙',date:'2027-01-02',priority:'紧急'},
  {id:'c',kind:'todo',title:'丙',date:'2027-01-02',priority:'重要',done:true,completedAt:'2027-01-02T01:00:00Z'},
  {id:'d',kind:'idea',title:'想法'});
 return st;
};
test('组内排序持久化：手动顺序覆盖优先级，sortOrder 校验保留',()=>{
 const st=todoState();
 assert.deepEqual(groupTodos(st.items,'2027-01-02')[1].items.map(i=>i.id),['b','a']);
 const n=reorderTodos(st,['a','b']);
 assert.deepEqual(groupTodos(n.items,'2027-01-02')[1].items.map(i=>i.id),['a','b']);
 const v=validateState(structuredClone(n));
 assert.equal(v.items.find(i=>i.id==='a').sortOrder,0);
 assert.equal(v.items.find(i=>i.id==='b').sortOrder,10);
});
test('批量完成/改日期/归项目/删除',()=>{
 const st=todoState();
 const done=batchCompleteTodos(st,['a','c','d']);
 assert.equal(done.count,1); // 已完成与非待办跳过
 assert.equal(done.state.items.find(i=>i.id==='a').done,true);
 assert.ok(done.state.items.find(i=>i.id==='a').completedAt);
 const moved=batchRescheduleTodos(st,['a','b'],'2027-01-05');
 assert.equal(moved.count,2);assert.equal(moved.state.items[0].date,'2027-01-05');
 assert.equal(batchRescheduleTodos(st,['a'],'').state.items[0].date,'');
 const assigned=batchAssignTodos(st,['a','b'],'p1');
 assert.equal(assigned.state.items[0].projectId,'p1');assert.deepEqual(assigned.state.items[0].projectIds,['p1']);
 assert.equal(batchAssignTodos(assigned.state,['a'],'').state.items[0].projectId,'');
 const deleted=batchDeleteTodos(st,['a','b']);
 assert.equal(deleted.count,2);assert.ok(deleted.state.items[0].deleted);
 assert.equal(groupTodos(deleted.state.items,'2027-01-02')[1].items.length,0);
});
test('界面接线：铃铛悬停下拉向下延长（非抽屉）、批量条、手柄、小卡片',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/cd-landing.css',import.meta.url),'utf8');
 const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
 for(const t of ['notificationBell','查看全部历史','notif-panel','todo-batch-bar','todo-handle','text/ideadrop-sort','批量完成','归入项目','theme-toggle','persistNotification','skipCenter'])
  assert.ok(app.includes(t),t);
 assert.ok(!app.includes('notif-drawer'),'不应做成侧面抽屉');
 assert.match(app,/setTimeout\(\(\)=>setNotifView\('dropdown'\),reduceMotion\?0:400\)/,'悬停 400ms 迟钝化');
 assert.match(css,/\.notif-panel\{[^}]*width:320px/);
 assert.match(css,/\.notif-panel\.is-expanded\{width:348px\}/,'展开略增宽');
 assert.match(css,/\.notif-panel\.is-expanded \.notif-list\{max-height:min\(44vh,460px\)\}/,'向下延长');
 assert.match(css,/transition:max-height \.42s/,'高度 morph 过渡');
 assert.match(css,/\.content-grid>\.item-card\.kind-todo\{padding:12px 14px 11px/,'任务卡收小');
 assert.match(css,/\.notif-text small\{[^}]*max-height:0;opacity:0/,'未展开通知不显示小字');
 assert.match(css,/\.notif-panel\.is-expanded \.notif-text small\{max-height:36px;opacity:1/,'展开后通知小字出现');
 assert.match(css,/\.app \.todo-grid\{[^}]*gap:12px\}/,'待办卡间距恢复原样');
 assert.match(css,/\.notif-panel\{[^}]*padding:10px 14px 10px/,'通知面板顶部留白收紧');
 assert.match(css,/\.notif-head\{[^}]*padding:0 4px 8px/,'通知标题区上留白收紧');
 assert.match(css,/\.notif-list\{[^}]*gap:4px/,'通知条间距适度收回但保留呼吸感');
 assert.match(css,/\.notif-row\{[^}]*padding:10px 8px/,'通知条内边距适度收回');
 assert.match(css,/\.app \.todo-groups\{gap:26px\}/,'待办组间距恢复原样');
 assert.match(css,/\.todo-batch-bar\{[^}]*background:#17181c[^}]*border-radius:99px/,'黑胶囊批量条');
 assert.equal((app.match(/>全部已读<\/button>/g)||[]).length,2,'全部已读只在底部两态各一处，顶部不重复');
 assert.ok(!app.slice(app.indexOf('notif-head-actions'),app.indexOf('notif-filters')).includes('全部已读'),'通知面板顶部无全部已读');
 assert.ok(main.includes("cd-landing.css"));
});
