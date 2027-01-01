import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createState,dispatchTask,reviewRun,flowbackRun,undoFlowback,diffPreview,memberGrowth,setRunError} from '../src/domain.mjs';
function accepted(){
  let s=createState();
  s.projects.push({id:'p1',title:'短片项目'});
  s.items.push({id:'i1',title:'分镜想法',body:'原文第一行\n原文第二行',kind:'idea',tags:'分镜 脚本',projectId:'p1'});
  s=dispatchTask(s,'i1',['codex'],'扩写');
  s.runs[0].result='AI 扩写结果\n第二段';s.runs[0].status='review';
  return reviewRun(s,s.runs[0].id,'accepted','好');
}
test('回流存笔记建 relation 且防重复，撤销软删并撤 relation',()=>{
  let s=accepted();const runId=s.runs[0].id;
  s=flowbackRun(s,runId,'note');
  const note=s.items.find(i=>i.sourceRunId===runId);
  assert.equal(note.kind,'note');assert.match(note.body,/AI 扩写结果/);assert.equal(note.projectId,'p1');
  assert.ok(s.relations.some(r=>r.from==='i1'&&r.to===note.id&&r.label==='AI 结果'));
  assert.throws(()=>flowbackRun(s,runId,'note'),/已用这种方式回流/);
  const fb=s.runs[0].flowbacks[0];
  s=undoFlowback(s,runId,fb.id);
  assert.ok(s.items.find(i=>i.id===note.id).deleted);
  assert.ok(!s.relations.some(r=>r.to===note.id));
  s=flowbackRun(s,runId,'memory');
  assert.equal(s.items.at(-1).memory,true);
});
test('回流归项目需选项目；未通过不能回流',()=>{
  let s=accepted();const runId=s.runs[0].id;
  assert.throws(()=>flowbackRun(s,runId,'project',{}),/请选择/);
  s=flowbackRun(s,runId,'project',{projectId:'p1'});
  assert.equal(s.items.at(-1).projectId,'p1');
  const s2=createState();s2.items.push({id:'x',title:'t',body:'b',kind:'idea'});
  const d=dispatchTask(s2,'x',['codex'],'做');
  assert.throws(()=>flowbackRun(d,d.runs[0].id,'note'),/审核通过/);
});
test('回写追加/替换可撤销，原文被改后拒绝撤销',()=>{
  let s=accepted();const runId=s.runs[0].id;
  s=flowbackRun(s,runId,'append');
  assert.match(s.items[0].body,/原文第一行[\s\S]*AI 扩写结果/);
  s=undoFlowback(s,runId,s.runs[0].flowbacks[0].id);
  assert.equal(s.items[0].body,'原文第一行\n原文第二行');
  s=flowbackRun(s,runId,'replace');
  assert.equal(s.items[0].body,'AI 扩写结果\n第二段');
  s.items[0].body+='\n用户后加';
  assert.throws(()=>undoFlowback(s,runId,s.runs[0].flowbacks.at(-1).id),/已被修改/);
});
test('差异预览标出增删行',()=>{
  const d=diffPreview('a\nb\nc','a\nB\nc\nd');
  assert.deepEqual(d.map(x=>x.type),['same','del','add','same','add']);
});
test('员工成长从 runs/reviews 派生等级/一次通过率/擅长标签',()=>{
  let s=accepted(); // codex 一次通过 1
  s=dispatchTask(s,'i1',['codex'],'再扩写');
  const r2=s.runs.at(-1);r2.result='x';r2.status='review';
  s=reviewRun(s,r2.id,'rework','重做');
  const g=memberGrowth(s,'codex');
  assert.equal(g.accepted,1);assert.equal(g.rework,1);
  assert.equal(g.firstReviewed,2);assert.equal(g.firstAccepted,1);assert.equal(g.firstPassRate,0.5);
  assert.equal(g.xp,13);assert.equal(g.level,2);
  assert.ok(g.strengths.includes('分镜'));assert.ok(g.strengths.includes('短片项目'));
  const empty=memberGrowth(s,'deepseek');
  assert.equal(empty.level,1);assert.equal(empty.firstPassRate,null);
});
test('返工新任务不继承错误/回流，失败原因落盘',()=>{
  let s=accepted();const runId=s.runs[0].id;
  s=flowbackRun(s,runId,'note');
  s=dispatchTask(s,'i1',['codex'],'x');const r=s.runs.at(-1);
  s=setRunError(s,r.id,'API 返回 401：key 无效');
  const blocked=s.runs.find(x=>x.id===r.id);
  assert.equal(blocked.status,'blocked');assert.match(blocked.error,/401/);
  blocked.result='半成品';blocked.status='review';
  s=reviewRun(s,r.id,'rework','改');
  const child=s.runs.at(-1);
  assert.equal(child.error,'');assert.deepEqual(child.flowbacks,[]);assert.equal(child.attempt,2);
});
