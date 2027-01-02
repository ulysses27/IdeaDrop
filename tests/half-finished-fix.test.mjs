import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectIdsOf,itemInProject,filterFiles,isPendingFile,memberGrowth,parseDeepLink,resolvePageRoute,KNOWN_PAGES} from '../src/domain.mjs';
import {selectCharms} from '../src/achievement-icons.mjs';
import {islandSummary,sanitizeIslandState} from '../src/island.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const app=read('../src/App.tsx'),ach=read('../src/achievements.tsx'),platform=read('../src/platform.ts');
const phase2=read('../src/phase2/Phase2Panel.tsx'),css=read('../src/half-finished-fix.css'),island=read('../src/island/Island.tsx');

test('#8 未知深链/持久化页回今日，已知页与旧链接不变',()=>{
  assert.equal(parseDeepLink('#foobar'),null);
  assert.equal(parseDeepLink('#tasks').page,'tasks');
  assert.equal(parseDeepLink('#console/native').aiTab,'native');
  assert.equal(resolvePageRoute('foobar').page,'home');
  assert.equal(resolvePageRoute('').page,'home');
  assert.equal(resolvePageRoute('workspace').page,'console');
  assert.ok(KNOWN_PAGES.includes('achievements'));
});
test('#10 多项目归属统一口径：projectId∪projectIds',()=>{
  const item={id:'i1',kind:'file',projectId:'p1',projectIds:['p2','p1']};
  assert.deepEqual(projectIdsOf(item),['p1','p2']);
  assert.equal(itemInProject(item,'p2'),true);
  assert.equal(itemInProject({projectId:'',projectIds:['p2']},'p2'),true);
  const projects=[{id:'p1'},{id:'p2'}];
  assert.equal(filterFiles([item],'project:p2',projects).length,1);
  assert.equal(isPendingFile({kind:'file',projectId:'gone',projectIds:['p2']},projects),false);
  assert.equal(isPendingFile({kind:'file',projectId:'gone',projectIds:[]},projects),true);
  assert.match(ach,/projectIdsOf\(t\)/);assert.match(app,/projectIdsOf\(i\)/);
});
test('#9 置顶精选优先进首页挂件，其余按稀有度补',()=>{
  const defs=[{key:'a',rarity:'legendary'},{key:'b',rarity:'epic'},{key:'c',rarity:'rare'},{key:'d',rarity:'common'},{key:'e',rarity:'common'}];
  const records=defs.map((d,i)=>({key:d.key,date:'2027-01-0'+(i+1)}));
  assert.deepEqual(selectCharms(records,defs,4,['e','d']).map(x=>x.key),['e','d','a','b']);
  assert.deepEqual(selectCharms(records,defs,4,['nope']).map(x=>x.key),['a','b','c','e']);
  assert.match(app,/featuredAchievements\|\|\[\]\)/);
});
test('#30 成员工牌：无审核记录但已通过不再自相矛盾',()=>{
  const g=memberGrowth({runs:[{id:'r1',memberId:'codex',status:'accepted',attempt:1}],reviews:[],items:[],projects:[]},'codex');
  assert.equal(g.accepted,1);assert.equal(g.firstPassRate,1);assert.equal(g.firstReviewed,1);
  const g2=memberGrowth({runs:[],reviews:[],items:[],projects:[]},'codex');
  assert.equal(g2.firstPassRate,null);assert.equal(g2.accepted,0);
});
test('#23 灵动岛暂停态透传并显示已暂停',()=>{
  const s=createIslandState();
  assert.equal(s.focus.paused,true);assert.equal(s.focus.running,false);
  assert.equal(sanitizeIslandState(s).focus.paused,true);
  assert.match(island,/专注已暂停/);
  function createIslandState(){return islandSummary({settings:{},items:[],runs:[]},{timer:600,running:false,paused:true});}
});
test('#1 成就卡无嵌套 role=button，置顶为显式按钮，跳转按钮保留',()=>{
  assert.doesNotMatch(ach,/role=\{got\?'button'/);
  assert.match(ach,/achievement-pin-btn/);
  assert.match(ach,/onJump\(groupPage\[def\.group\]\)/);
});
test('#2/#16 素材详情重新关联有 catch，桌面版文案不误导',()=>{
  assert.match(app,/catch\(e:any\)\{message\(e\?\.message\|\|'重新关联失败'\)/);
  assert.match(app,/用默认应用打开需桌面版/);
});
test('#3 命令面板提示行不可选；#4 提醒只标记已发；#5 拖拽不改类型',()=>{
  assert.match(app,/entry\.id==='more'/);
  assert.match(app,/const sent=fresh\.slice\(0,3\)/);
  assert.match(app,/sent\.map\(\(r:Row\)=>r\.key\)/);
  assert.doesNotMatch(app,/it\.kind='todo';\}\)\)\}/);
});
test('#13 Esc 关删除确认/新手引导；#14 网址打开不误报拦截',()=>{
  assert.match(app,/if\(confirmDelete\)\{setConfirmDelete\(null\);return;\}/);
  assert.match(app,/关闭新手引导/);
  assert.doesNotMatch(platform,/window\.open\(check\.url,'_blank','noopener/);
  assert.match(platform,/win\.opener=null/);
});
test('#20/#21 activeAI 与 MCP 绑定 reconcile，热键先注册后落盘',()=>{
  assert.match(app,/!ids\.includes\(activeAI\)/);
  assert.match(phase2,/!ids\.includes\(bindMember\)/);
  assert.match(phase2,/deadTools/);
  const hotkey=phase2.slice(phase2.indexOf("run('hotkey'"));
  assert.ok(hotkey.indexOf('hotkey.set')<hotkey.indexOf('n.settings.quickHotkey='));
});
test('#24 浏览器通知吃对象载荷；#28 首页已完成与过滤同口径',()=>{
  assert.match(platform,/payload\?\.body/);
  assert.match(app,/const doneShown=filtered\.filter/);
  assert.match(app,/已完成 \{doneShown\}\/\{doneShown\+tasks\.length\}/);
});
test('#30 空状态无假＋、toast 单 live 区、记忆筛选不残留、终态执行守卫',()=>{
  assert.doesNotMatch(app,/<span className="empty-mark">＋<\/span><p>\{text\}/);
  assert.doesNotMatch(app,/toast-stack" aria-live/);
  assert.match(app,/if\(next!=='memory'\)\{setMemoryFocus\(null\)/);
  assert.match(app,/!runActionGate\(current\.status\)\.canExecute/);
  assert.match(css,/minmax\(196px,auto\)/);
  assert.match(css,/settings-panels\{padding-bottom/);
});
