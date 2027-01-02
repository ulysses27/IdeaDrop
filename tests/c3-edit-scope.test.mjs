import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createState,validateState,insertWidgetOrder,widgetWidth,normalizeWidgetWidths} from '../src/domain.mjs';
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/c3-edit-scope.css',import.meta.url),'utf8');

test('插入排序：移到目标前/后而非互换，固定区相对位置保留',()=>{
  const w=['tasks','focus','calendar','recent','favorites'];
  assert.deepEqual(insertWidgetOrder(w,'favorites','calendar',true),['tasks','focus','favorites','calendar','recent']);
  assert.deepEqual(insertWidgetOrder(w,'calendar','favorites',false),['tasks','focus','recent','favorites','calendar']);
  assert.deepEqual(insertWidgetOrder(w,'recent','calendar',true),['tasks','focus','recent','calendar','favorites']);
  assert.deepEqual(insertWidgetOrder(w,'recent','recent',true),w);
  assert.deepEqual(insertWidgetOrder(w,'nope','calendar',true),w);
});
test('列宽三档：默认值/非法回退/归一化只留合法档',()=>{
  assert.equal(widgetWidth({},'calendar'),'wide');
  assert.equal(widgetWidth({},'recent'),'narrow');
  assert.equal(widgetWidth({},'favorites'),'full');
  assert.equal(widgetWidth({calendar:'full'},'calendar'),'full');
  assert.equal(widgetWidth({calendar:'huge'},'calendar'),'wide');
  assert.deepEqual(normalizeWidgetWidths({calendar:'narrow',recent:'x',tasks:'full'}),{calendar:'narrow'});
  assert.deepEqual(normalizeWidgetWidths(null),{});
  const st=createState();st.settings.widths={recent:'full',calendar:'bad'};
  st.settings.hidden=['review','memory','nope'];
  const v=validateState(structuredClone(st));
  assert.deepEqual(v.settings.widths,{recent:'full'});
  assert.deepEqual(v.settings.hidden,['review','memory']); // 复盘/记忆可隐藏且落盘保留
});
test('C3 陪伴球面板：四入口/感叹号徽章/点通知开面板/Esc 与点外关闭',()=>{
  assert.match(app,/pet-panel/);
  for(const label of ['随手记','今日','通知'])assert.ok(app.includes('>'+label+'</span>'),label);
  assert.ok(app.includes('开始专注')); // 18：专注入口改直达计时
  assert.match(app,/pet-bang/); // 未读感叹号徽章（原红点已换）
  assert.match(app,/setNotifView\('dropdown'\)/);
  assert.match(app,/pet-backdrop[^>]*onClick=\{\(\)=>\{setPetOpen\(false\);setPetFocusOpen\(false\);\}\}/);
  assert.match(app,/if\(petOpen\)\{setPetOpen\(false\);setPetFocusOpen\(false\);return;\}/);
  assert.match(css,/\.pet-panel\{[^}]*width:252px/);
  assert.match(css,/backdrop-filter:blur\(24px\)/); // 液态玻璃
  assert.match(css,/clip-path:inset\(76px 0 0 0\)/); // 顶栏保持清晰
  assert.match(css,/prefers-reduced-motion:reduce[\s\S]*?\.pet-backdrop\{-webkit-backdrop-filter:none/);
});
test('编辑范围：复盘/记忆可隐藏恢复、固定区标注、插入线、列宽按钮',()=>{
  assert.match(app,/hidden\.includes\('review'\)/);
  assert.match(app,/hidden\.includes\('memory'\)/);
  assert.match(app,/layout-fixed-tag">固定区/);
  assert.match(app,/insertWidgetOrder\(s\.settings\.widgets,from,key,before\)/);
  assert.doesNotMatch(app,/w===from\?key:w===key\?from/); // 不再互换
  assert.match(app,/layout-width-tiers/);
  assert.match(app,/setting\('widths'/);
  assert.match(css,/\.width-narrow\{grid-column:span 2\}/);
  assert.match(css,/\.width-wide\{grid-column:span 4\}/);
  assert.match(css,/\.width-full\{grid-column:1\/-1\}/);
  assert.match(css,/\.drop-before::before/);
  assert.match(css,/\.drop-after::after/);
  const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
  assert.match(main,/c3-edit-scope\.css/);
});
