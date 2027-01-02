// 重新设计 19/23b/25 + 陪伴球上下堆叠断言（2027-01-02）。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pastYearTarget} from '../src/timeline.mjs';
import {islandSummary,sanitizeIslandState,islandTileTarget,sanitizeIslandOpen} from '../src/island.mjs';
import {AI_PROVIDER_PRESETS,matchProviderPreset,applyProviderPreset,LOCAL_AI_CATALOG,
  expandDetectPaths,commandCandidates,normalizeDetectResults,validateManualAi} from '../src/ai-providers.mjs';
import {createState,today} from '../src/domain.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const app=read('../src/App.tsx'),css=read('../src/redesign-192325.css'),
  islandTsx=read('../src/island/Island.tsx'),islandCss=read('../src/island/island.css'),
  main=read('../electron/main.cjs'),preload=read('../electron/preload.cjs'),
  timeline=read('../src/components/TimelinePanel.tsx'),mainTsx=read('../src/main.tsx');

test('19 往年今日按类型分流',()=>{
  const items=[{id:'m1',kind:'note',title:'旧回忆',memory:true},
               {id:'t1',kind:'todo',title:'旧待办'},
               {id:'n1',kind:'note',title:'旧日程',eventType:'schedule'}];
  assert.equal(pastYearTarget({type:'memory',sourceId:'m1',date:'2025-01-02'}, {items}).action,'memory');
  assert.equal(pastYearTarget({type:'todo',sourceId:'t1',date:'2025-01-02'}, {items}).action,'item');
  assert.equal(pastYearTarget({type:'todo',sourceId:'n1',date:'2025-01-02'}, {items}).label,'打开源内容');
  assert.equal(pastYearTarget({type:'achievement',date:'2025-01-02'}, {items}).page,'achievements');
  assert.equal(pastYearTarget({type:'dispatch',date:'2025-01-02'}, {items}).page,'console');
  assert.equal(pastYearTarget({type:'focus',date:'2025-01-02'}, {items}).page,'home');
  const cal=pastYearTarget({type:'note',date:'2025-01-02'}, {items});
  assert.equal(cal.page,'calendar');assert.equal(cal.date,'2025-01-02');
});

test('19 跳记忆不改偏好 + 返回时间线接线',()=>{
  assert.ok(!app.includes("setting('memory','universe')"),'不应再强制时间宇宙');
  assert.ok(app.includes('memory-return-bar')&&app.includes('返回时间线'));
  assert.ok(app.includes('openPastYear')&&app.includes('onPastYear={openPastYear}'));
  assert.ok(timeline.includes('pastYearTarget')&&timeline.includes('past-year-goto'));
  assert.ok(css.includes('.memory-return-bar')&&css.includes('.theme-dark .memory-return-bar'));
});

test('23b 磁贴深链目标与清洗',()=>{
  const s=createState();
  s.items.push({id:'todo1',kind:'todo',title:'下一条待办',date:today(),priority:'普通',created:'2027-01-02'});
  s.runs.push({id:'r1',sourceId:'todo1',memberId:'codex',title:'x',status:'review'});
  const sum=islandSummary(s,{});
  assert.equal(sum.todos.nextId,'todo1');assert.equal(sum.ai.reviewId,'todo1');
  const clean=sanitizeIslandState(sum);
  assert.equal(clean.todos.nextId,'todo1');assert.equal(clean.ai.reviewId,'todo1');
  assert.deepEqual(islandTileTarget('focus',sum),
    {page:'home',anchor:'focus',label:'今日 · 专注',tile:'focus',itemId:''});
  assert.equal(islandTileTarget('next',sum).itemId,'todo1');
  assert.equal(islandTileTarget('review',sum).page,'console');
  assert.equal(islandTileTarget('todos',sum).page,'tasks');
  assert.equal(islandTileTarget('bogus',sum),null);
  assert.equal(sanitizeIslandOpen({tile:'next',itemId:'todo1'}).page,'tasks');
  assert.equal(sanitizeIslandOpen({tile:'evil',itemId:'x'}),null);
});

test('23b 岛磁贴去向小标 + IPC + 主窗口落点',()=>{
  assert.ok(islandTsx.includes('openTile')&&islandTsx.includes('tile-goto'));
  for(const t of ["openTile('focus')","openTile('review')","openTile('todos')","openTile('next')","openTile('home')"])
    assert.ok(islandTsx.includes(t),t);
  assert.ok(islandCss.includes('.tile-goto')&&islandCss.includes('.dock-item:active'));
  assert.ok(main.includes("'island:open-target'")&&main.includes('sanitizeIslandOpen'));
  assert.ok(preload.includes('openTarget')&&preload.includes('onOpenTarget'));
  assert.ok(app.includes('onOpenTarget')&&app.includes("'.focus-a-card'"));
});

test('25 供应商预设自动填 URL+模型',()=>{
  assert.ok(AI_PROVIDER_PRESETS.length>=7);
  assert.deepEqual(applyProviderPreset({},'deepseek'),
    {provider:'deepseek',baseUrl:'https://api.deepseek.com/v1',model:'deepseek-chat'});
  assert.deepEqual(applyProviderPreset({api:{baseUrl:'https://x/v1',model:'m'}},'custom'),{provider:'custom'});
  assert.equal(matchProviderPreset({api:{provider:'DeepSeek'}}),'deepseek');
  assert.equal(matchProviderPreset({api:{baseUrl:'https://api.openai.com/v1/'}}),'openai');
  assert.equal(matchProviderPreset({api:{provider:'某家',baseUrl:'https://example.org/v1'}}),'custom');
  assert.ok(app.includes('AI_PROVIDER_PRESETS.map')&&app.includes('已填入'));
  assert.ok(!app.includes('placeholder="如 DeepSeek / OpenAI / 本地 Ollama"'),'旧自由文本供应商字段应移除');
});

test('25 通用检测表：多平台路径与命令',()=>{
  const ids=LOCAL_AI_CATALOG.map(x=>x.id);
  for(const id of ['codex','claude-code','cursor','workbuddy','deepseek','ollama'])assert.ok(ids.includes(id),id);
  const codex=LOCAL_AI_CATALOG.find(x=>x.id==='codex');
  assert.deepEqual(expandDetectPaths(codex,'win32',{LOCALAPPDATA:'C:\\Users\\u\\AppData\\Local',USERPROFILE:'C:\\Users\\u'}),
    ['C:\\Users\\u\\AppData\\Local\\Programs\\Codex\\Codex.exe','C:\\Users\\u\\.codex\\bin\\codex.exe']);
  assert.deepEqual(expandDetectPaths(codex,'win32',{}),[]); // 环境缺失不拼假路径
  assert.ok(expandDetectPaths(codex,'darwin',{HOME:'/Users/u'}).includes('/Applications/Codex.app'));
  assert.ok(expandDetectPaths(codex,'linux',{HOME:'/home/u'}).includes('/home/u/.local/bin/codex'));
  assert.deepEqual(commandCandidates(codex,'win32'),['codex.exe','codex.cmd','codex.bat','codex']);
  assert.deepEqual(commandCandidates(codex,'linux'),['codex']);
  const rows=normalizeDetectResults([{id:'codex',found:true,path:'/usr/local/bin/codex',via:'command'}]);
  assert.equal(rows.length,LOCAL_AI_CATALOG.length); // 逐个列出，未找到也在
  assert.equal(rows.find(r=>r.id==='codex').found,true);
  assert.equal(rows.find(r=>r.id==='cursor').found,false);
});

test('25 手动添加校验 + 主进程真检测 + 浏览器诚实降级',()=>{
  assert.equal(validateManualAi({name:'  '}).ok,false);
  assert.equal(validateManualAi({name:'我的 AI',path:'relative/path'}).ok,false);
  assert.deepEqual(validateManualAi({name:' 我的 AI ',path:'C:\\Tools\\ai.exe'}),
    {ok:true,name:'我的 AI',path:'C:\\Tools\\ai.exe'});
  assert.equal(validateManualAi({name:'只有名称'}).ok,true);
  assert.ok(main.includes('LOCAL_AI_CATALOG')&&main.includes('expandDetectPaths')&&main.includes('commandCandidates'));
  assert.ok(main.includes("import(pathToFileURL(path.join(__dirname,'../src/ai-providers.mjs'))"));
  assert.ok(app.includes('detect-results')&&app.includes('手动添加')&&app.includes('浏览器版不能读取本机应用'));
  assert.ok(css.includes('.detect-row.is-found')&&css.includes('.theme-dark .detect-row'));
});

test('陪伴球直达卡在第一界面上面上下堆叠，等宽保留',()=>{
  assert.ok(css.includes('.pet-dock{flex-direction:column;align-items:flex-end;gap:10px}'));
  assert.ok(css.includes('@keyframes pet-focus-in-top')&&css.includes('translateY(14px)'));
  assert.ok(css.includes('--pet-card-width:min(252px,calc(100vw - 24px))'));
  assert.ok(mainTsx.includes('redesign-192325.css'));
  // DOM 顺序：直达卡在 pet-panel 之前（上方）
  assert.ok(app.indexOf('<PetFocusCard')<app.indexOf('className="pet-panel"'));
  assert.ok(css.includes('prefers-reduced-motion')&&css.includes('.app.reduced .pet-dock .pet-focus-card{animation:none}'));
});
