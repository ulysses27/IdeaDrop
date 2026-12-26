import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, dispatchTask, reviewRun, validateState } from '../src/domain.mjs';
test('初始没有任务、回忆或假结果',()=>{const s=createState();assert.deepEqual(s.items,[]);assert.deepEqual(s.runs,[]);assert.deepEqual(s.events,[]);});
test('一次多目标投放去重并固定输入快照',()=>{const s=createState();s.items.push({id:'i',title:'需求',body:'原文',kind:'idea'});const n=dispatchTask(s,'i',['deepseek','deepseek','codex'],'检查');assert.equal(n.runs.length,2);assert.equal(s.runs.length,0);s.items[0].body='改文';assert.equal(n.runs[0].input,'原文');assert.equal(n.runs[0].status,'prepared');});
test('未回传不能通过，返工保留旧结果和审核',()=>{let s=createState();s.items.push({id:'i',title:'需求',body:'原文',kind:'idea'});s=dispatchTask(s,'i',['codex'],'检查');const id=s.runs[0].id;assert.throws(()=>reviewRun(s,id,'accepted',''),/结果/);s.runs[0].result='回答';s.runs[0].status='review';s=reviewRun(s,id,'rework','补充测试');assert.equal(s.runs.length,2);assert.equal(s.runs[0].result,'回答');assert.equal(s.runs[1].attempt,2);assert.equal(s.runs[1].status,'prepared');assert.equal(s.reviews.length,1);});
test('备份校验拒绝畸形与未来版本',()=>{assert.throws(()=>validateState({schema:999}),/备份/);assert.throws(()=>validateState({...createState(),items:'bad'}),/备份/);assert.equal(validateState(createState()).schema,1);});
