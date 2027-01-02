import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ACHIEVEMENT_SERIES,achievementVisual,achievementVisualKeys,RARITY_COLORS,HIDDEN_LOCKED} from '../src/achievement-icons.mjs';

const achSrc=readFileSync(new URL('../src/achievements.tsx',import.meta.url),'utf8');
const defs=[...achSrc.matchAll(/\{key:'([^']+)',title:'[^']+',desc:'[^']+',group:'[^']+',rarity:'(\w+)'(,hidden:true)?,icon:(\w+)/g)]
  .map(m=>({key:m[1],rarity:m[2],hidden:!!m[3],icon:m[4]}));

test('成就图标映射覆盖全部 40 个成就，无多无少',()=>{
  assert.equal(defs.length,40);
  assert.deepEqual(new Set(achievementVisualKeys()),new Set(defs.map(d=>d.key)));
});

test('同类递进共用同一图标，achievements.tsx 图标与类别表一致',()=>{
  for(const d of defs){
    const v=achievementVisual(d,true);
    if(!d.hidden)assert.equal(d.icon,v.icon,`${d.key} 图标应为类别图标 ${v.icon}`);
  }
  // 专注累计四档同一 Timer；待办完成五档同一 CheckCheck
  const focus=['first-focus','focus-1h','focus-10h','focus-50h'].map(k=>achievementVisual({key:k,rarity:'common'},true));
  assert.ok(focus.every(v=>v.icon==='Timer'&&v.series==='focus-total'));
  assert.deepEqual(focus.map(v=>v.tier),[0,1,2,3]);
  const todo=['first-todo','todo-10','todo-50','todo-200','todo-500'].map(k=>achievementVisual({key:k,rarity:'common'},true));
  assert.ok(todo.every(v=>v.icon==='CheckCheck'));
});

test('递进色阶逐档变化，同类同色相由浅到深（跨类别色相拉开，见 edit-layout-fix）',()=>{
  for(const [id,s] of Object.entries(ACHIEVEMENT_SERIES)){
    const fgs=s.tiers.map(t=>t.fg);
    assert.equal(new Set(fgs).size,fgs.length,`${id} 色阶不应重复`);
    assert.equal(s.tiers.length,s.keys.length,`${id} 色阶数应与档位数一致`);
    // 同类色相基本一致（火焰橙→红允许小幅过渡），明度逐档下降
    const hues=s.tiers.map(t=>t.hue);
    assert.ok(Math.max(...hues)-Math.min(...hues)<=24,`${id} 同类色相不应跳变`);
    const lights=s.tiers.map(t=>Number(t.fg.match(/(\d+)%\)$/)[1]));
    for(let i=1;i<lights.length;i++)assert.ok(lights[i]<=lights[i-1],`${id} 明度应逐档下降`);
  }
  assert.notEqual(achievementVisual({key:'focus-1h',rarity:'common'},true).fg,
    achievementVisual({key:'focus-10h',rarity:'rare'},true).fg);
});

test('隐藏成就未解锁：问号+黑金；解锁后露真图标与稀有度色',()=>{
  const hidden=defs.filter(d=>d.hidden);
  assert.ok(hidden.length>=4);
  for(const d of hidden){
    const locked=achievementVisual(d,false);
    assert.equal(locked.icon,'HelpCircle',d.key);
    assert.equal(locked.fg,HIDDEN_LOCKED.fg);
    assert.equal(locked.bg,HIDDEN_LOCKED.bg);
    assert.equal(locked.secret,true);
    const open=achievementVisual(d,true);
    assert.notEqual(open.icon,'HelpCircle',d.key);
    assert.equal(open.secret,false);
  }
  // 三十日长明是连续类末档：解锁后火焰红（色相落到红色区）
  const streak=achievementVisual({key:'todo-streak-30',rarity:'legendary',hidden:true},true);
  assert.equal(streak.icon,'Flame');assert.ok(streak.hue<=10,'火焰末档应为红色相');
});

test('今日页 A1 结构：左安排右专注/复盘/记忆，挂件串在标题行，蓝按钮只剩随手记',()=>{
  const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
  assert.match(app,/home-a-grid/);
  assert.match(app,/home-a-tasks/);
  assert.match(app,/FocusRing session=\{focusSession\}/);
  assert.match(app,/achievementCharms\(\)/);
  assert.match(app,/ach-charm.*secret/);
  assert.doesNotMatch(app,/<small>待解锁<\/small>/);
  assert.doesNotMatch(app,/ach-charms-more/); // 成就墙入口已去掉
  assert.doesNotMatch(app,/成就墙 \{records\.size\}/);
  assert.doesNotMatch(app,/<small>\{def\.title\}<\/small>/); // 挂件无下方小字，只剩徽章形状
  assert.doesNotMatch(app,/<small>\{hiddenLocked\[0\]\.title\}<\/small>/);
  const ach=readFileSync(new URL('../src/achievements.tsx',import.meta.url),'utf8');
  assert.doesNotMatch(ach,/secret\?'待解锁'/); // 隐藏成就名字+条件直接列出
  assert.doesNotMatch(ach,/隐藏成就，解锁后揭晓条件/);
  assert.match(ach,/<strong>\{def\.title\}<\/strong>/);
  assert.match(ach,/<p>\{def\.desc\}<\/p>/);
  // 复盘/专注按钮降描边，不再 primary
  assert.match(app,/btn-outline-soft" disabled=\{!r\.doneToday\.length[^}]*\}[^>]*onClick=\{saveReview\}/); // B–E D19 空复盘禁用
  assert.match(app,/btn-outline-focus focus-toggle/);
  assert.doesNotMatch(app,/linkageHome/);
  const css=readFileSync(new URL('../src/home-b1.css',import.meta.url),'utf8');
  assert.match(css,/\.home-a-grid\{display:grid;grid-template-columns:minmax\(0,2fr\)/);
  assert.match(css,/\.ach-charm::before/); // 垂挂虚线
  assert.match(css,/\.ach-charm-badge\{[^}]*width:27px;height:27px/); // 挂件缩小约 2/3
  assert.match(css,/prefers-reduced-motion:no-preference/);
  assert.match(css,/\.theme-dark \.focus-ring-track/);
  assert.match(css,/@media\(max-width:860px\)/);
  // P1 玻璃面板：徽章大图+文字组、进度条；上下排靠右
  assert.match(app,/ach-charm-detail-badge/);
  assert.match(app,/ach-charm-detail-progress/);
  assert.match(app,/rarityNames\[def\.rarity\]/);
  assert.match(css,/\.page-heading-side\{[^}]*flex-direction:column;align-items:flex-end/); // 挂件上、编辑布局下
  assert.match(css,/\.ach-charm-detail\{[^}]*backdrop-filter:blur\(18px\)/); // 玻璃卡
  assert.match(css,/\.ach-charm-detail\{[^}]*gap:10px/); // 图标与文字拉近
  // hover intent：停留 400ms 才触发、移走短延迟收回、键盘 focus 直接显示
  assert.match(app,/setTimeout\(\(\)=>setCharmFocus\(key\),400\)/);
  assert.match(app,/setTimeout\(\(\)=>setCharmFocus\(''\),140\)/);
  assert.match(app,/onFocus=\{\(\)=>focusNow\(def\.key\)\}/);
  assert.match(app,/onMouseEnter=\{\(\)=>enter\(def\.key\)\}/);
  // 放大+背景渐模糊聚焦，相邻降透明，reduced 无模糊缩放
  assert.match(css,/\.ach-charm\.is-active \.ach-charm-badge\{[^}]*scale\(1\.75\)/);
  assert.match(css,/\.ach-charms\.has-focus \.ach-charm:not\(\.is-active\)\{opacity:\.45\}/);
  assert.match(app,/charmFocus\?' charm-focusing':''/);
  assert.match(css,/\.app\.charm-focusing \.page-content>\*:not\(\.page-heading\)\{filter:blur\(3px\)/);
  assert.match(css,/transition:filter \.32s/);
  assert.match(css,/prefers-reduced-motion:reduce[\s\S]*?\.app\.charm-focusing[\s\S]*?\{filter:none/);
  assert.match(css,/\.app\.reduced\.charm-focusing[\s\S]*?\{filter:none/);
});
