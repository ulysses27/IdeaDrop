import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState,today} from '../src/domain.mjs';
import {islandSummary,parseQuickCapture,sanitizeIslandState,sanitizeCapture,shouldShowIsland,formatCountdown,todayTodos,ISLAND_THEMES,normalizeIslandTheme,islandCollapsible,islandSize} from '../src/island.mjs';

const item=(id,kind,title,extra={})=>({id,kind,title,created:'2027-01-01T00:00:00.000Z',...extra});

test('灵动岛汇总：今日/逾期未完成待办计数与下一条，AI 待审核与运行中，专注倒计时',()=>{
  const s=createState(),d=today();
  s.items.push(
    item('a','todo','逾期普通优先',{date:'2000-01-01',priority:'普通'}),
    item('b','todo','今日紧急优先',{date:d,priority:'紧急'}),
    item('c','todo','已完成',{date:d,done:true}),
    item('e','todo','未来待办',{date:'2999-01-01'}),
    item('f','idea','一个想法',{date:d}),
    item('g','todo','已删除',{date:d,deleted:'2027-01-01T00:00:00.000Z'}),
  );
  s.runs.push({id:'r1',status:'review'},{id:'r2',status:'review'},{id:'r3',status:'accepted'});
  const sum=islandSummary(s,{timer:24*60+59,running:true,focusTitle:'写分镜',executing:2});
  assert.equal(sum.enabled,true); // 默认开
  assert.deepEqual(sum.focus,{running:true,paused:false,seconds:1499,total:1500,label:'24:59',title:'写分镜',endsAt:0});
  assert.deepEqual(sum.ai,{running:2,review:2,reviewId:''});
  assert.equal(sum.todos.count,2);
  assert.equal(sum.todos.next,'逾期普通优先'); // 先逾期后今日
  assert.equal(todayTodos(s).length,2);
  s.settings.island=false;
  assert.equal(islandSummary(s).enabled,false);
  assert.equal(formatCountdown(0),'00:00');
  assert.equal(formatCountdown(-5),'00:00');
});

test('快速记录解析：默认想法，前缀或界面选择存待办，空内容拒绝',()=>{
  assert.deepEqual(parseQuickCapture('  新点子 '),{kind:'idea',title:'新点子'});
  assert.deepEqual(parseQuickCapture('待办：交周报'),{kind:'todo',title:'交周报'});
  assert.deepEqual(parseQuickCapture('todo: call mom'),{kind:'todo',title:'call mom'});
  assert.deepEqual(parseQuickCapture('买牛奶','todo'),{kind:'todo',title:'买牛奶'});
  assert.deepEqual(sanitizeCapture({kind:'todo',text:' 买牛奶 '}),{kind:'todo',title:'买牛奶'});
  assert.throws(()=>sanitizeCapture({kind:'idea',text:'   '}),/不能为空/);
});

test('IPC 状态清洗：异常载荷被钳制',()=>{
  const clean=sanitizeIslandState({enabled:false,focus:{running:1,seconds:999999,title:'x'.repeat(200)},ai:{running:-3,review:'7'},todos:{count:1e9,next:123}});
  assert.equal(clean.enabled,false);
  assert.equal(clean.focus.seconds,24*3600);
  assert.equal(clean.focus.title.length,60);
  assert.deepEqual(clean.ai,{running:0,review:7,reviewId:''});
  assert.equal(clean.todos.count,9999);
  assert.equal(sanitizeIslandState(null).enabled,true);
});

test('显隐决策：仅主窗口隐藏/最小化且开启且非退出时显示',()=>{
  assert.equal(shouldShowIsland({enabled:true,mainVisible:true,mainMinimized:false}),false);
  assert.equal(shouldShowIsland({enabled:true,mainVisible:true,mainMinimized:true}),true);
  assert.equal(shouldShowIsland({enabled:true,mainVisible:false,mainMinimized:false}),true);
  assert.equal(shouldShowIsland({enabled:false,mainVisible:false}),false);
  assert.equal(shouldShowIsland({enabled:true,mainVisible:false,quitting:true}),false);
});

test('桌面接线：岛窗口无边框置顶不占任务栏，IPC 按窗口授权，关闭收进岛',()=>{
  const main=readFileSync(new URL('../electron/main.cjs',import.meta.url),'utf8');
  const preload=readFileSync(new URL('../electron/preload.cjs',import.meta.url),'utf8');
  const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
  for(const token of ['frame:false','transparent:true','alwaysOnTop:true','skipTaskbar:true','backgroundThrottling:false',
    "handleFrom(()=>islandWin,'island:capture'","handle('island:state'","win.on('minimize'","win.hide();syncIsland()"])
    assert.ok(main.includes(token),'main.cjs 缺少 '+token);
  for(const token of ['island:{','publish:','onCapture:','openMain:','contextMenu:'])
    assert.ok(preload.includes(token),'preload.cjs 缺少 '+token);
  assert.ok(app.includes('islandSummary(s,'),'App 应同步状态到岛');
  assert.ok(app.includes('onCapture'),'App 应接收岛的快速记录落盘');
  assert.ok(app.includes("setting('island'"),'设置里应有灵动岛开关');
});

test('灵动岛主题：7 种可选、默认 9 混合版、非法值回退、尺寸随主题与展开态',()=>{
  assert.deepEqual(ISLAND_THEMES.map(t=>t.no),[9,1,2,4,5,6,7]);
  assert.equal(createState().settings.islandTheme,'hybrid');
  assert.equal(normalizeIslandTheme('bento'),'bento');
  assert.equal(normalizeIslandTheme('nope'),'hybrid');
  assert.equal(normalizeIslandTheme(undefined),'hybrid');
  assert.equal(islandCollapsible('hybrid'),true);
  assert.equal(islandCollapsible('capsule'),true);
  assert.equal(islandCollapsible('dock'),false);
  assert.ok(islandSize('hybrid',true).width>islandSize('hybrid',false).width);
  assert.ok(islandSize('dashboard',true).height>islandSize('dock',true).height);
  const s=createState();s.settings.islandTheme='timeline';
  assert.equal(islandSummary(s).theme,'timeline');
  assert.equal(sanitizeIslandState({theme:'evil'}).theme,'hybrid');
  assert.equal(sanitizeIslandState({theme:'dock'}).theme,'dock');
  const main=readFileSync(new URL('../electron/main.cjs',import.meta.url),'utf8');
  const preload=readFileSync(new URL('../electron/preload.cjs',import.meta.url),'utf8');
  const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
  assert.ok(main.includes("handleFrom(()=>islandWin,'island:set-theme'"),'岛上切换主题应回传主窗口落盘');
  assert.ok(preload.includes('setTheme:')&&preload.includes('onTheme:'),'preload 应暴露主题通道');
  assert.ok(app.includes("setting('islandTheme'"),'设置里应有灵动岛主题选择');
});
