// 图标居中审计校准 + 陪伴球面板悬浮加强断言（2027-01-02）。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../src/icon-centering.css',import.meta.url),'utf8');
const pet=readFileSync(new URL('../src/c3-edit-scope.css',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
test('图标居中校准层已加载且在最后',()=>{
  assert.ok(main.includes("import('./icon-centering.css')"));
  assert.ok(main.indexOf('icon-centering')>main.indexOf('redesign-landing'));
});
test('svg 去基线空隙、类型点与徽章居中',()=>{
  assert.match(css,/button>svg[^}]*display:block/);
  assert.match(css,/\.type-dot\{[^}]*justify-content:center/);
  assert.match(css,/\.notif-badge\{[^}]*place-items:center/);
  assert.match(css,/\.achievement-pin\{[^}]*place-items:center/);
  assert.match(css,/\.pet-bang[^}]*line-height:1/);
});
test('陪伴球面板悬浮加强：大柔阴影+玻璃高光',()=>{
  assert.match(pet,/\.pet-panel\{[^}]*box-shadow:0 38px 84px/);
  assert.match(pet,/inset 0 1px 0 rgba\(255,255,255,1\)/);
  assert.match(pet,/backdrop-filter:blur\(24px\) saturate\(1\.6\)/);
});
