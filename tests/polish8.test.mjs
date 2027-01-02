import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('优化8: 关闭按钮可达且形变不闪黄',()=>{
 const d=read('src/components/DialogSurface.tsx'),css=read('src/polish8.css');
 assert.match(d,/setTimeout\(\(\)=>setPhase\('open'\),t\.dur\.xl\*1000\)/);
 assert.match(d,/backgroundColor:panelColor/);assert.doesNotMatch(d,/backgroundColor:source!\.color/);
 assert.match(css,/\.modal \.close\{[^}]*z-index:20;pointer-events:auto/);
 const app=read('src/App.tsx');assert.match(app,/type="button" className="close icon btn-icon" aria-label="关闭弹窗"/);
});
test('优化8: 关联内容内联选择不用 prompt',()=>{
 const app=read('src/App.tsx');assert.doesNotMatch(app,/window\.prompt/);
 assert.match(app,/relation-add/);assert.match(app,/建立关联/);
});
test('优化8: 玻璃胶囊/统一尺寸/蓝保存/去小字',()=>{
 const css=read('src/polish8.css'),app=read('src/App.tsx');
 assert.match(css,/capture-kinds\{[^}]*backdrop-filter:blur\(16px\)/);
 assert.match(css,/capture-modal\{width:560px;height:min\(560px/);
 assert.match(css,/save-blue\{background:var\(--btn-primary\)/);
 assert.doesNotMatch(app,/写点什么|补充一点细节|Enter 保存 · Esc 关闭/);
});
test('优化8: 按钮体系与专注圆环',()=>{
 const css=read('src/polish8.css');
 for(const c of ['btn-primary','btn-secondary','btn-outline','btn-text','btn-danger','btn-ghost','btn-icon','btn-pill','btn-group','btn-split','btn-fab'])assert.match(css,new RegExp('\\.'+c));
 assert.match(css,/button(?::not\([^)]+\))+:active:not\(:disabled\)\{transform:translateY\(0\) scale\(\.96\)\}/); // #29 全局规则带豁免限定
 assert.match(css,/\.timer-ring\{[^}]*border-radius:50%/);
 assert.match(css,/focus-card\.is-active \.focus-hide\{display:none!important\}/);
});
test('优化8: 灵动岛无滚动外置菜单可拖组件可点',async()=>{
 const css=read('src/island/island.css'),tsx=read('src/island/Island.tsx');
 assert.match(css,/overflow:hidden;background:transparent!important/);
 assert.match(css,/\.island-theme-menu\{position:static;[^}]*overflow:visible/);
 assert.match(css,/:has\(\.tile:hover\) \.tile:not\(:hover\)/);
 assert.match(tsx,/onPointerDown=\{onDragStart\}/);assert.match(tsx,/island-side/);
 assert.doesNotMatch(tsx,/<small>\{t\.desc\}<\/small>/);
 const {islandSize}=await import('../src/island.mjs');
 assert.ok(islandSize('hybrid',true,true).width>islandSize('hybrid',true,false).width);
});
test('优化8: 记忆宇宙发光星体星云雾羽化',()=>{
 const s=read('src/memory/MemoryScene.ts');
 assert.match(s,/glowing-stars/);assert.match(s,/nebula-mist/);assert.match(s,/feathered/);
 assert.match(s,/material\.opacity=this\.universeBg\.visible\?\.62:0/);
});
