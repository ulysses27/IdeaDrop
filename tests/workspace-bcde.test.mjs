import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {recentItems} from '../src/domain.mjs';
import {collapseAchievementEvents,groupEventsByDay} from '../src/timeline.mjs';
import {projectMemories,layoutMemory} from '../src/memory/model.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('src/App.tsx'),css=read('src/workspace-bcde.css'),ach=read('src/achievements.tsx');

test('B4 最近留下的只放想法/笔记/素材，不重复待办',()=>{
 const list=[{id:'t',kind:'todo',created:'2027-01-04'},{id:'a',kind:'idea',created:'2027-01-03'},{id:'n',kind:'note',created:'2027-01-02'},{id:'f',kind:'file',created:'2027-01-01'}];
 assert.deepEqual(recentItems(list,'').map(i=>i.id),['a','n','f']);
 assert.deepEqual(recentItems(list,'x').map(i=>i.id),['a','n','f']);
});

test('B13 成就页去三层：总览摘要带、无精选区、分类墙保留、置顶入口在',()=>{
 assert.match(ach,/achievement-summary-strip/);
 assert.doesNotMatch(ach,/achievement-featured/);
 assert.doesNotMatch(ach,/<h2>精选成就<\/h2>/);
 assert.match(ach,/achievement-group/);
 assert.match(ach,/onToggleFeatured/);
});

test('B16 口号不重复：问候大标题、无页脚口号、无工具栏口号、顶栏只留品牌名',()=>{
 assert.match(app,/早上好。|下午好。|晚上好。/);
 assert.doesNotMatch(app,/你的内容，按自己的节奏生长/);
 assert.doesNotMatch(app,/待安排的事，也值得先记下来|先留住念头，再慢慢整理/);
 assert.match(read('src/components/SpaceNavigation.tsx'),/brand-name">IdeaDrop/);assert.doesNotMatch(read('src/components/SpaceNavigation.tsx'),/给想法一个落脚点/);
});

test('C5/C6 计数口径一致 + 横幅占位 + 徽标搜索不变',()=>{
 assert.match(app,/counts=\{\{tasks:items\.filter\(i=>i\.kind==='todo'&&!i\.done\)\.length/);
 assert.match(css,/\.app \.filter-banner\{position:static/);
 // 今日安排标题徽标与页签同源 tasks.length
 assert.ok((app.match(/tasks\.length/g)||[]).length>=3);
});

test('D8/D10/D19/D20 小修一包',()=>{
 assert.match(app,/upload-strip/);assert.doesNotMatch(app,/upload-zone-browser/);
 assert.match(css,/\.upload-strip\{/);
 assert.match(app,/project-card-actions/);assert.match(app,/aria-label=\{'删除项目：'\+p\.title\}/);
 assert.match(app,/disabled=\{!r\.doneToday\.length&&!r\.focusMin/);
 assert.match(app,/i\.kind!=='todo'&&!i\.eventType&&<span>\{kindNames\[i\.kind\]\}<\/span>/); // 17：事件卡用类型 chip，不再叠「笔记」
});

test('E17/E18 深色选中层级 + 窄窗小字与空间切换缩图标',()=>{
 assert.match(css,/\.theme-dark \.modular-sidebar \.sidebar-item\.active\{color:var\(--yellow\)\}/);
 assert.match(css,/inset 3px 0 0 var\(--yellow\)/);
 assert.match(css,/@media\(max-width:1100px\)/);
 assert.match(css,/is-collapsed \.sidebar-label\{[^}]*font-size:8.5px/);
 assert.match(css,/\.space-switch button span\{display:none\}/);
});

test('顺带 7/9/11/12/14/15',()=>{
 assert.match(app,/placeholder="写下这一刻的想法…"/);
 assert.match(read('src/phase2/BlockEditor.tsx'),/写下这一刻的想法/);
 assert.match(css,/\.app \.tl-cell\{aspect-ratio:auto;height:11px;/);
 assert.match(read('src/components/TimelinePanel.tsx'),/收起热力图/);
 assert.match(app,/AI 团队默认视图/);assert.doesNotMatch(app,/控制台默认视图/);
 assert.match(read('src/Memory.tsx'),/memory-recent/);
 assert.match(css,/\.app \.todo-grid\{grid-template-columns:repeat\(auto-fit/);
 assert.match(css,/\.app \.floating-pet\{right:0;[^}]*translateX\(38%\)/);
});

test('9 同日成就事件合并一条，热力计数不受影响',()=>{
 const ev=[{id:'1',type:'achievement',title:'解锁成就：夜猫子',date:'2027-01-02T10:00:00'},
  {id:'2',type:'achievement',title:'解锁成就：键盘侠',date:'2027-01-02T11:00:00'},
  {id:'3',type:'todo',title:'完成：x',date:'2027-01-02T12:00:00'}];
 const g=collapseAchievementEvents(groupEventsByDay(ev,'2027-01-02'));
 assert.equal(g[0].events.length,2);
 assert.match(g[0].events.find(e=>e.type==='achievement').title,/解锁成就 ×2：键盘侠、夜猫子/);
});

test('12 少数据记忆星点间距放大',()=>{
 const items=[{id:'a',kind:'idea',title:'a',memory:true,created:'2027-01-01T10:00:00'},{id:'b',kind:'idea',title:'b',memory:true,created:'2027-01-01T11:00:00'},{id:'c',kind:'idea',title:'c',memory:true,created:'2027-01-01T12:00:00'}];
 const pts=[...layoutMemory(projectMemories(items,[],[],[]),'universe').values()];
 const spread=Math.max(...pts.map(p=>Math.hypot(p.x,p.y)));
 assert.ok(spread>1.5,'spread='+spread);
});

test('reduced-motion 覆盖新动画',()=>{
 assert.match(css,/\.app\.reduced \.filter-banner\{animation:none\}/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
