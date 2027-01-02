import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState,dispatchTask,reviewRun,flowbackRun,undoFlowback,aiStatusOfItem,duplicateDispatches,
 runStatusTransition,moveRunStatus,itemInProject,projectItemCount,searchScope,recentItems,focusMinutes,
 focusMinutesLabel,deleteMember,deleteProject,deleteFavorite,pruneSelectedFiles,resolveFileFilter,
 pushToast,subtaskLines,subtaskProgress,localDate} from '../src/domain.mjs';
import {matchScore,highlightRanges} from '../src/search.mjs';
import {todayTodos} from '../src/island.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('src/App.tsx'),css=read('src/audit-batch2.css');

function accepted(){
 let s=createState();
 s.projects.push({id:'p1',title:'项目一'},{id:'p2',title:'项目二'});
 s.items.push({id:'i1',title:'分镜想法',body:'原文',kind:'idea',projectId:'p1'});
 s=dispatchTask(s,'i1',['codex'],'扩写');
 s.runs[0].result='AI 结果';s.runs[0].status='review';
 return reviewRun(s,s.runs[0].id,'accepted','好');
}

test('#19 源内容 AI 状态徽标 + 重复派活识别',()=>{
 let s=createState();s.items.push({id:'i1',title:'x',body:'b',kind:'idea'});
 assert.equal(aiStatusOfItem(s,'i1'),null);
 s=dispatchTask(s,'i1',['codex'],'做');
 assert.equal(aiStatusOfItem(s,'i1').label,'已交 AI·待交接');
 assert.equal(duplicateDispatches(s,'i1',['codex']).length,1);
 assert.equal(duplicateDispatches(s,'i1',['deepseek']).length,0);
 s.runs[0].status='review';
 assert.equal(aiStatusOfItem(s,'i1').label,'已交 AI·待审核');
 s.runs[0].status='accepted';
 assert.equal(aiStatusOfItem(s,'i1').label,'AI 已通过');
 assert.equal(duplicateDispatches(s,'i1',['codex']).length,0); // 已通过不算重复
 assert.ok(app.includes('ai-status-chip')&&app.includes('返回原内容')&&app.includes('重复派活提醒'));
});

test('#20 看板需返工列 + 拖拽校验与事件记录',()=>{
 assert.equal(runStatusTransition({status:'review',result:'x'},'accepted').ok,false);
 assert.equal(runStatusTransition({status:'review',result:'x'},'rework').ok,false);
 assert.equal(runStatusTransition({status:'prepared',result:''},'review').ok,false);
 assert.equal(runStatusTransition({status:'prepared',result:'x'},'review').ok,true);
 assert.equal(runStatusTransition({status:'review',result:'x'},'prepared').needsConfirm,true);
 assert.equal(runStatusTransition({status:'accepted',result:'x',flowbacks:[{undone:false}]},'prepared').ok,false);
 assert.equal(runStatusTransition({status:'accepted',result:'x',flowbacks:[]},'prepared').needsConfirm,true);
 let s=accepted();const id=s.runs[0].id;
 s.runs[0].status='prepared';
 const before=s.events.length;
 s=moveRunStatus(s,id,'sent');
 assert.equal(s.runs[0].status,'sent');
 assert.equal(s.events.length,before+1);
 assert.equal(s.events.at(-1).type,'run-status');
 assert.throws(()=>moveRunStatus(s,id,'accepted'),/审核通过/);
 assert.ok(app.includes('RUN_STATUS_ORDER.map')); // 列顺序统一走 domain（含需返工列，返工在已通过前）
});

test('#21 回流多选组合只落一份笔记，多归属/标签，项目计数认回流笔记',()=>{
 let s=accepted();const runId=s.runs[0].id;
 s=flowbackRun(s,runId,'note');
 s=flowbackRun(s,runId,'memory');
 s=flowbackRun(s,runId,'project',{projectId:'p2'});
 const notes=s.items.filter(i=>i.sourceRunId===runId&&!i.deleted);
 assert.equal(notes.length,1); // 不产生多份同名拷贝
 assert.equal(notes[0].memory,true);
 assert.ok(itemInProject(notes[0],'p1')&&itemInProject(notes[0],'p2'));
 assert.equal(projectItemCount(s.items,'p2'),1);
 assert.equal(s.relations.filter(r=>r.to===notes[0].id).length,1);
 // 撤销记忆只摘标记不删笔记；撤销项目只摘该归属
 const memFb=s.runs[0].flowbacks.find(f=>f.mode==='memory');
 s=undoFlowback(s,runId,memFb.id);
 let note=s.items.find(i=>i.id===notes[0].id);
 assert.ok(!note.deleted);assert.equal(note.memory,false);
 const projFb=s.runs[0].flowbacks.find(f=>f.mode==='project');
 s=undoFlowback(s,runId,projFb.id);
 note=s.items.find(i=>i.id===notes[0].id);
 assert.ok(!note.deleted);assert.ok(!itemInProject(note,'p2'));assert.ok(itemInProject(note,'p1'));
 const noteFb=s.runs[0].flowbacks.find(f=>f.mode==='note');
 s=undoFlowback(s,runId,noteFb.id);
 assert.ok(s.items.find(i=>i.id===notes[0].id).deleted);
 assert.ok(!s.relations.some(r=>r.to===notes[0].id));
});

test('#8 搜索口径：过滤页与不适用页分明，计数同口径',()=>{
 for(const p of ['home','tasks','ideas','projects','files'])assert.equal(searchScope(p).filters,true,p);
 for(const p of ['console','calendar','memory','achievements','settings'])assert.equal(searchScope(p).filters,false,p);
 assert.ok(app.includes('searchScope(page)'));
 assert.ok(app.includes("value={filtered.filter(i=>i.kind==='todo'&&!i.date&&!i.done).length}")); // 首页 chip 用过滤后
 assert.ok(app.includes("counts={{tasks:items.filter(i=>i.kind==='todo'&&!i.done).length")); // B–E C6：侧栏徽标搜索时不变数
 assert.ok(app.includes('visibleProjects')); // 项目页真过滤
});

test('#9 首页最近留下：搜索取相关度前5，无搜索按创建时间',()=>{
 const list=[{id:'a',kind:'idea',created:'2027-01-01'},{id:'b',kind:'note',created:'2027-01-03'},{id:'c',kind:'file',created:'2027-01-02'},{id:'t',kind:'todo',created:'2027-01-04'}]; // B 组：待办不进最近留下
 assert.deepEqual(recentItems(list,'香蕉',2).map(i=>i.id),['a','b']); // 已按相关度降序，取头部
 assert.deepEqual(recentItems(list,'',2).map(i=>i.id),['b','c']);
 assert.ok(app.includes('recentItems(filtered,query)'));
});

test('#10 长笔记深处可搜（原文全文，拼音索引仍截断）',()=>{
 const body='前'.repeat(4500)+'独一无二关键词在深处';
 assert.ok(matchScore('独一无二关键词在深处',[{text:body,weight:1}])>=0);
 const ranges=highlightRanges(body,'独一无二关键词在深处');
 assert.equal(ranges[0][0],4500);
 assert.ok(matchScore('suishouji',[{text:'随手记一条',weight:3}])>=0); // 拼音不回归
});

test('#12 往年今日本地时区（TimelinePanel 用 localDate）',()=>{
 const panel=read('src/components/TimelinePanel.tsx');
 assert.ok(panel.includes('localDate(e.date)'));
 assert.ok(!panel.includes("String(e.date||'').slice(0,10)"));
 // 本地凌晨事件的 localDate 与 UTC 切片不同口径由 domain 保证
 assert.equal(localDate('2026-01-02'), '2026-01-02');
});

test('#14 专注数值统一口径 + 结束无结算 toast + 选任务不自动开始',()=>{
 assert.equal(focusMinutes(3),0);
 assert.equal(focusMinutesLabel(3),'专注不足 1 分钟');
 assert.equal(focusMinutesLabel(90),'专注 2 分钟');
 assert.equal(focusMinutesLabel(0),'');
 assert.ok(!app.includes("Math.max(1,Math.round(seconds/60))"));
 assert.ok(app.includes('自由专注')&&app.includes('focus-play-btn')); // A 版去辅助小字，播放圆钮 aria 承载开始专注
 assert.ok(!app.includes("message('专注结束，本轮'")); // 用户取消自由专注结束结算 toast，结算记录本身保留
 assert.ok(app.includes('const seconds=settleAndRecord(session)'));
});

test('#23 AI 团队空状态选择内容弹窗真可选',()=>{
 assert.ok(app.includes("setModal('select-content')"));
 assert.ok(app.includes('选择要交给 AI 的内容'));
 assert.ok(app.includes("['idea','想法'],['todo','待办'],['file','素材']"));
});

test('#24 成员/项目/常用入口可删除，项目解除关联不删内容',()=>{
 let s=accepted();
 s.favorites.push({id:'f1',title:'记忆空间',page:'memory',url:''});
 const memberName=s.members.find(m=>m.id==='codex').name;
 s=deleteMember(s,'codex');
 assert.ok(!s.members.some(m=>m.id==='codex'));
 assert.equal(s.runs[0].memberName,memberName); // 历史任务保留名字
 const r=deleteProject(s,'p1');s=r.state;
 assert.ok(!s.projects.some(p=>p.id==='p1'));
 assert.ok(s.items.find(i=>i.id==='i1')); // 内容保留
 assert.equal(s.items.find(i=>i.id==='i1').projectId,'');
 assert.ok(r.unlinked>=1);
 s=deleteFavorite(s,'f1');
 assert.equal(s.favorites.length,0);
 assert.throws(()=>deleteProject(s,'nope'),/找不到/);
 assert.ok(app.includes('confirmDelete')&&app.includes('确认删除'));
});

test('#25 素材卡归入项目下拉 + 浏览器版导入文案诚实化',()=>{
 assert.ok(app.includes('file-assign'));
 assert.ok(app.includes('导入素材需桌面版'));
 assert.ok(app.includes('浏览器版只能整理、归入已有素材')); // B–E D8：细提示条仍诚实说明
});

test('顺手小项：标题钳制/灵动岛优先级/子任务空白行/素材多选清理/筛选回退/Toast 撤销保护',()=>{
 assert.ok(css.includes('-webkit-line-clamp:2'));
 const s=createState(),d='2027-01-02';
 s.items.push(
  {id:'a',kind:'todo',title:'重要先建',date:d,priority:'重要',created:'2027-01-01T00:00:00Z'},
  {id:'b',kind:'todo',title:'紧急后建',date:d,priority:'紧急',created:'2027-01-01T01:00:00Z'});
 assert.equal(todayTodos(s,d)[0].title,'紧急后建');
 const item={subtasks:'甲\n  \n乙\n\n丙',subDone:{0:true,2:true}};
 assert.deepEqual(subtaskLines(item),['甲','乙','丙']);
 assert.deepEqual(subtaskProgress(item),{done:2,total:3});
 assert.deepEqual(pruneSelectedFiles(['f1','gone','f1'],[{id:'f1',kind:'file'}]),['f1']);
 assert.equal(resolveFileFilter('project:gone',[{id:'p1'}]),'all');
 assert.equal(resolveFileFilter('project:p1',[{id:'p1'}]),'project:p1');
 let q=[];
 for(let i=0;i<6;i++)q=pushToast(q,{id:i,text:'t'+i,actionLabel:i===0?'撤销':undefined});
 q=pushToast(q,{id:99,text:'新消息'});
 assert.ok(q.some(t=>t.actionLabel==='撤销')); // 撤销 toast 不被挤掉
 assert.ok(q.length<=6);
});
