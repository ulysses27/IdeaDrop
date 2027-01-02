import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState,validateState,upsertDailyReview,findDailyReview,convertIdeaToTodo,convertedTodoOf,applyRunDraft,reviewRun} from '../src/domain.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('src/App.tsx');

test('#2 坏备份深校验归一化：featured 字符串/置顶未解锁/字段类型错乱不崩',()=>{
  const s=createState();
  s.settings.featuredAchievements='todo-500';
  s.items.push({id:'a',kind:'idea',title:'x',tags:123,body:{},subtasks:42,done:'yes'});
  const v=validateState(structuredClone(s));
  assert.deepEqual(v.settings.featuredAchievements,[]); // 未解锁置顶剔除
  assert.equal(v.items[0].tags,'');assert.equal(v.items[0].body,'');assert.equal(v.items[0].done,false);
  const s2=createState();
  s2.achievements.push({id:'u1',key:'first-todo',title:'迈出第一步',date:'2027-01-01T00:00:00.000Z'});
  s2.settings.featuredAchievements=['first-todo','todo-500','first-todo',123];
  assert.deepEqual(validateState(structuredClone(s2)).settings.featuredAchievements,['first-todo']);
  const s3=createState();s3.settings={widgets:'bad',hidden:null,featuredAchievements:{},reduced:'yes',ratio:'abc'};
  const v3=validateState(structuredClone(s3));
  assert.ok(Array.isArray(v3.settings.widgets)&&v3.settings.widgets.length);
  assert.deepEqual(v3.settings.hidden,[]);assert.equal(v3.settings.reduced,false);
  assert.throws(()=>validateState({schema:999}),/备份/);
  assert.throws(()=>validateState({...createState(),items:'bad'}),/备份/);
});

test('#17 每日复盘同日覆盖更新，不重复新建',()=>{
  let s=createState();
  const r1=upsertDailyReview(s,{date:'2027-01-02',body:'第一版'});s=r1.state;
  assert.equal(r1.created,true);
  const r2=upsertDailyReview(s,{date:'2027-01-02',body:'第二版'});s=r2.state;
  assert.equal(r2.created,false);assert.equal(r2.itemId,r1.itemId);
  const notes=s.items.filter(i=>i.kind==='note'&&!i.deleted);
  assert.equal(notes.length,1);assert.equal(notes[0].body,'第二版');assert.equal(notes[0].memory,true);
  assert.equal(findDailyReview(s.items,'2027-01-02').id,r1.itemId);
  assert.equal(findDailyReview(s.items,'2027-01-03'),null);
  // 旧数据（无 reviewDate，靠标题+复盘标签）也认
  const old=createState();old.items.push({id:'o',kind:'note',title:'2027-01-02 每日复盘',body:'旧',tags:'复盘',date:'2027-01-02',memory:true});
  const r3=upsertDailyReview(old,{date:'2027-01-02',body:'新'});
  assert.equal(r3.created,false);assert.equal(r3.state.items.length,1);
});

test('#18 想法转待办防重 + 已转标记 + 带子任务',()=>{
  const s=createState();
  s.items.push({id:'i1',kind:'idea',title:'做个东西',body:'计划\n- [ ] 第一步\n- 第二步\n普通段落',tags:'项目',projectId:'',priority:'重要'});
  const r1=convertIdeaToTodo(s,'i1',{date:'2027-01-02'});
  assert.equal(r1.created,true);
  const todo=r1.state.items.find(i=>i.id===r1.todoId);
  assert.equal(todo.kind,'todo');assert.equal(todo.date,'2027-01-02');assert.equal(todo.priority,'重要');
  assert.equal(todo.subtasks,'第一步\n第二步');
  assert.equal(r1.state.items.find(i=>i.id==='i1').convertedTodoId,r1.todoId);
  assert.equal(convertedTodoOf(r1.state.items,'i1').id,r1.todoId);
  const r2=convertIdeaToTodo(r1.state,'i1',{date:'2027-01-03'});
  assert.equal(r2.created,false);assert.equal(r2.todoId,r1.todoId);
  assert.equal(r2.state.items.filter(i=>i.kind==='todo').length,1);
  // 原有子任务优先带过去
  const s2=createState();s2.items.push({id:'i2',kind:'note',title:'n',body:'x',subtasks:'甲\n乙'});
  const r3=convertIdeaToTodo(s2,'i2',{date:'2027-01-02'});
  assert.equal(r3.state.items.find(i=>i.id===r3.todoId).subtasks,'甲\n乙');
});

test('#3 AI 回传草稿落盘 + 审核意见保存回显',()=>{
  const s=createState();
  s.runs.push({id:'r1',group:'g',sourceId:'i',memberId:'codex',title:'t',input:'',instruction:'x',attachments:[],status:'review',result:'已保存',attempt:1,created:'2027-01-02T00:00:00.000Z'});
  const d=applyRunDraft(s,'r1','草稿结果','改一下开头');
  assert.equal(d.runs[0].resultDraft,'草稿结果');assert.equal(d.runs[0].reviewComment,'改一下开头');
  assert.equal(d.runs[0].result,'已保存'); // 草稿不动已保存结果
  const reviewed=reviewRun(d,'r1','accepted','改一下开头');
  assert.equal(reviewed.runs[0].reviewComment,'改一下开头');
  assert.equal(reviewed.runs[0].resultDraft,undefined);
  assert.equal(reviewed.reviews.at(-1).comment,'改一下开头');
});

test('#1 草稿超配额降级 + 根部 ErrorBoundary 错误屏出口',()=>{
  assert.match(app,/草稿过大，未能自动保存到本机/);
  assert.match(app,/try\{localStorage\.setItem\('ideadrop-draft-'\+draft\.kind/);
  const main=read('src/main.tsx'),boundary=read('src/components/ErrorBoundary.tsx');
  assert.match(main,/<ErrorBoundary><App\/><\/ErrorBoundary>/);
  assert.match(boundary,/导出原始数据/);assert.match(boundary,/重置本地数据/);
  assert.match(app,/RecoveryActions onRestore=\{doRestore\}/);
});

test('#5 新手引导不遮挡自己打开的弹窗',()=>{
  assert.match(app,/onboarded!==true&&!onboardPaused&&!modal&&!paletteOpen&&!detail&&!quickOpen/);
  assert.match(app,/继续新手引导/);
  assert.match(app,/setOnboardPaused\(true\);setPage\('console'\)/);
});

test('#6 检测本机应用/选择应用浏览器版 try/catch toast',()=>{
  assert.match(app,/try\{const results=await window\.desktop\.detect\(\)/);
  assert.match(app,/try\{const p=await window\.desktop\.pickApp\(\)/);
  assert.match(app,/检测本机应用失败/);assert.match(app,/选择应用失败/);
});

test('#7 随手记素材无文件禁止保存并引导选文件',()=>{
  assert.match(app,/filter\(\(\[id\]\)=>id!=='file'\|\|draft\.kind==='file'\)/);
  assert.match(app,/draft\.kind==='file'&&!draft\.path/);
  assert.match(app,/选择文件导入素材/);
  assert.match(app,/if\(kind==='file'\)\{void importFiles\(\);return;\}/);
});

test('#27 reduced 统一：应用设置 || 系统偏好，数字滚动与日期选择器一并',()=>{
  const hook=read('src/motion/useMotionPreference.ts'),feel=read('src/components/motionFeel.tsx');
  assert.match(hook,/prefers-reduced-motion: reduce/);
  assert.match(hook,/return applicationReduced\|\|system/);
  assert.match(feel,/ReducedMotionContext/);
  assert.match(feel,/useFeelReduced\(useContext\(ReducedMotionContext\)\)/);
  assert.match(app,/ReducedMotionProvider reduced=\{reduceMotion\}/);
  assert.match(app,/MotionConfig reducedMotion=\{reduceMotion\?'always':'user'\}/);
  assert.match(app,/GlassDatePicker[^>]*reduced=\{reduceMotion\}/);
});

test('#29 polish8 全局按钮规则豁免已设计 hover/transition',()=>{
  const css=read('src/polish8.css');
  assert.match(css,/button:not\(\.gc-day\):not\(\.gc-nav-btn\):not\(\.gdp-trigger\)/);
  assert.doesNotMatch(css,/^\.app button\{transition/m);
  assert.doesNotMatch(css,/^\.app button:hover/m);
});
