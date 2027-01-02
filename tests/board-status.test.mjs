import test from 'node:test';
import assert from 'node:assert/strict';
import {RUN_STATUS_ORDER,runPriority,sortRuns,runWaitLabel,dispatchTask,createState} from '../src/domain.mjs';

test('看板列顺序：待审核/需返工在已通过之前',()=>{
 assert.deepEqual(RUN_STATUS_ORDER,['prepared','sent','review','rework','accepted','blocked']);
});
test('runPriority：run 自带优先，旧数据回看源内容，兜底普通',()=>{
 const items=[{id:'i1',priority:'紧急'}];
 assert.equal(runPriority({priority:'重要',sourceId:'i1'},items),'重要');
 assert.equal(runPriority({sourceId:'i1'},items),'紧急');
 assert.equal(runPriority({sourceId:'nope'},items),'普通');
 assert.equal(runPriority({priority:'怪值'},[]),'普通');
});
test('sortRuns：紧急>重要>普通，同档等最久在前，不改原数组',()=>{
 const runs=[
  {id:'a',priority:'普通',created:'2027-01-01T00:00:00Z'},
  {id:'b',priority:'紧急',created:'2027-01-02T00:00:00Z'},
  {id:'c',priority:'紧急',created:'2027-01-01T12:00:00Z'},
  {id:'d',priority:'重要',created:'2026-12-31T00:00:00Z'},
 ];
 assert.deepEqual(sortRuns(runs).map(r=>r.id),['c','b','d','a']);
 assert.deepEqual(runs.map(r=>r.id),['a','b','c','d']);
});
test('sortRuns：旧 run 按源内容优先级排',()=>{
 const items=[{id:'i1',priority:'紧急'}];
 const runs=[{id:'x',created:'2027-01-01T00:00:00Z'},{id:'y',sourceId:'i1',created:'2027-01-02T00:00:00Z'}];
 assert.deepEqual(sortRuns(runs,items).map(r=>r.id),['y','x']);
});
test('runWaitLabel：紧急催办口径、普通等待、已通过为空',()=>{
 const now=Date.parse('2027-01-02T12:00:00Z');
 assert.equal(runWaitLabel({status:'review',priority:'紧急',created:'2027-01-02T11:00:00Z'},[],now),'已等 1 小时');
 assert.equal(runWaitLabel({status:'sent',priority:'普通',created:'2027-01-02T11:20:00Z'},[],now),'等待 40 分钟');
 assert.equal(runWaitLabel({status:'prepared',priority:'重要',created:'2026-12-31T12:00:00Z'},[],now),'等待 2 天');
 assert.equal(runWaitLabel({status:'accepted',priority:'紧急',created:'2027-01-01T00:00:00Z'},[],now),'');
 assert.equal(runWaitLabel({status:'sent',created:'坏日期'},[],now),'');
});
test('dispatchTask：新 run 继承源内容优先级',()=>{
 const s=createState();
 s.items.push({id:'src1',kind:'todo',title:'急事',body:'',priority:'紧急'});
 const member=s.members[0].id;
 const n=dispatchTask(s,'src1',[member],'处理');
 assert.equal(n.runs.at(-1).priority,'紧急');
});
