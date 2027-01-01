import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createState,toggleTodo,today,addDays} from '../src/domain.mjs';
test('循环待办反复勾选只生成一个后续任务，保留原完成记录',()=>{
 let s=createState();s.items.push({id:'a',kind:'todo',title:'整理',date:today(),repeat:'每天',done:false});
 s=toggleTodo(s,'a');assert.equal(s.items.length,2);assert.equal(s.items[1].date,addDays(today(),1));assert.equal(s.items[1].repeatParentId,'a');
 s=toggleTodo(s,'a');s=toggleTodo(s,'a');assert.equal(s.items.length,2);assert.equal(s.events.filter(e=>e.type==='todo').length,1);
});
test('取消完成清 completedAt，再完成更新时间且不重复记事件',()=>{
 let s=createState();s.items.push({id:'a',kind:'todo',title:'整理',date:today(),repeat:'无',done:false});
 const t1=new Date('2027-01-01T10:00:00'),t2=new Date('2027-01-02T10:00:00');
 s=toggleTodo(s,'a',t1);assert.equal(s.items[0].completedAt,t1.toISOString());
 s=toggleTodo(s,'a',t2);assert.equal(s.items[0].done,false);assert.equal(s.items[0].completedAt,undefined);
 s=toggleTodo(s,'a',t2);assert.equal(s.items[0].completedAt,t2.toISOString());
 assert.equal(s.events.filter(e=>e.type==='todo').length,1);
});
test('重复任务基准 max(原日期,今天)：逾期完成不生成过去任务，删掉下一次后可再生成',()=>{
 let s=createState();s.items.push({id:'a',kind:'todo',title:'整理',date:'2020-01-01',repeat:'每周',done:false});
 const now=new Date('2027-01-01T12:00:00');
 s=toggleTodo(s,'a',now);
 assert.equal(s.items[1].date,'2027-01-08'); // 今天+7，而不是 2020-01-08
 s.items[1].deleted=new Date().toISOString();
 s=toggleTodo(s,'a',now);s=toggleTodo(s,'a',now);
 assert.equal(s.items.filter(i=>i.repeatParentId==='a'&&!i.deleted).length,1);
 s=toggleTodo(s,'a',now);s=toggleTodo(s,'a',now);
 assert.equal(s.items.filter(i=>i.repeatParentId==='a'&&!i.deleted).length,1);
});
