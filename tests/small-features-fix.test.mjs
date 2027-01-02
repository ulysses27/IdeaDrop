import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterIdeasNotes,ideaTagCounts,toggleItemPinned,setProjectArchived,runActionGate,timelineEventTarget,validateState,createState} from '../src/domain.mjs';

const items=[
 {id:'a',kind:'idea',title:'甲',tags:'产品 灵感'},
 {id:'b',kind:'note',title:'乙',tags:'产品',pinned:true},
 {id:'c',kind:'idea',title:'丙',tags:'灵感'},
 {id:'d',kind:'todo',title:'丁',tags:'产品'},
 {id:'e',kind:'note',title:'戊',tags:'',deleted:'2027-01-01'},
];
test('想法笔记置顶排前 + 标签筛选',()=>{
 assert.deepEqual(filterIdeasNotes(items,'all').map(i=>i.id),['b','a','c']);
 assert.deepEqual(filterIdeasNotes(items,'all','灵感').map(i=>i.id),['a','c']);
 assert.deepEqual(filterIdeasNotes(items,'note','产品').map(i=>i.id),['b']);
 assert.deepEqual(ideaTagCounts(items,'all'),[{tag:'产品',count:2},{tag:'灵感',count:2}]);
});
test('置顶切换纯函数 + 校验保留 pinned',()=>{
 const st=createState();st.items.push({id:'x',kind:'idea',title:'x'});
 const n=toggleItemPinned(st,'x');assert.equal(n.items[0].pinned,true);
 assert.equal(toggleItemPinned(n,'x').items[0].pinned,false);
 assert.throws(()=>toggleItemPinned(st,'nope'));
 const v=validateState(structuredClone(n));assert.equal(v.items[0].pinned,true);
});
test('项目手动归档不必100%且可取消',()=>{
 const st=createState();st.projects.push({id:'p1',title:'半成品项目'});
 const n=setProjectArchived(st,'p1',true);
 assert.equal(n.projects[0].archived,true);assert.ok(n.projects[0].archivedAt);
 assert.equal(n.events.at(-1).sourceId,'p1');
 const m=setProjectArchived(n,'p1',false);
 assert.equal(m.projects[0].archived,false);assert.equal(m.projects[0].archivedAt,undefined);
});
test('AI 详情按钮状态门控',()=>{
 assert.equal(runActionGate('prepared').canReview,false);
 assert.match(runActionGate('prepared').reviewReason,/还没发送/);
 assert.equal(runActionGate('prepared').canSend,true);
 assert.equal(runActionGate('sent').canSend,false);
 assert.equal(runActionGate('review').canReview,true);
 assert.equal(runActionGate('accepted').canExecute,false);
 assert.equal(runActionGate('accepted').canSaveResult,false);
});
test('时间线事件跳转目标',()=>{
 const ctx={items:[{id:'i1',kind:'todo'}],projects:[{id:'p1'}]};
 assert.deepEqual(timelineEventTarget({type:'todo',sourceId:'i1'},ctx).action,'item');
 assert.equal(timelineEventTarget({type:'achievement'},ctx).page,'achievements');
 assert.equal(timelineEventTarget({type:'project',sourceId:'p1'},ctx).page,'projects');
 assert.equal(timelineEventTarget({type:'dispatch',sourceId:'gone'},ctx).page,'console');
 assert.equal(timelineEventTarget({type:'focus'},ctx).page,'home');
 assert.equal(timelineEventTarget({type:'unknown'},ctx),null);
});
test('界面接线：放弃/归档/置顶/标签/门控/改名/面板避让',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 const nav=readFileSync(new URL('../src/components/SpaceNavigation.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/small-features-fix.css',import.meta.url),'utf8');
 for(const t of ['放弃本轮专注，未记录','结束并记录','归档这个项目','已转待办 · 查看','idea-tag-row','run-gate-hint','timelineEventTarget'])assert.ok(app.includes(t),t);
 assert.ok(nav.includes('aria-label="打开设置"')&&!nav.includes('打开空间设置'));
 assert.ok(css.includes('right:calc(100% + 14px)'));
});

test('顶栏品牌区采用方案图样式且深色适配',()=>{
 const nav=readFileSync(new URL('../src/components/SpaceNavigation.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/small-features-fix.css',import.meta.url),'utf8');
 assert.ok(nav.includes('brand-symbol" aria-hidden="true">i</span><strong className="brand-name">IdeaDrop'));
 assert.ok(!nav.includes('i<span>·</span>')&&!nav.includes('给想法一个落脚点'));
 assert.match(css,/\.space-bar \.space-brand\{gap:14px/);
 assert.match(css,/\.brand-symbol\{width:30px;height:30px;[^}]*border-radius:8px;background:#d7ff3f;color:#111114/);
 assert.match(css,/\.brand-name\{color:#111114;font-size:17px;font-weight:800/);
 assert.match(css,/\.theme-dark \.space-bar \.space-brand \.brand-name\{color:#fff\}/);
});
