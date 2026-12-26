import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createState,toggleTodo} from '../src/domain.mjs';
test('循环待办反复勾选只生成一个后续任务，保留原完成记录',()=>{
 let s=createState();s.items.push({id:'a',kind:'todo',title:'整理',date:'2026-10-30',repeat:'每天',done:false});
 s=toggleTodo(s,'a');assert.equal(s.items.length,2);assert.equal(s.items[1].date,'2026-10-31');assert.equal(s.items[1].repeatParentId,'a');
 s=toggleTodo(s,'a');s=toggleTodo(s,'a');assert.equal(s.items.length,2);assert.equal(s.events.filter(e=>e.type==='todo').length,1);
});
