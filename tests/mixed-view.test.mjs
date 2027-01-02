import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createState,validateState} from '../src/domain.mjs';

const app=fs.readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../src/mixed-view.css',import.meta.url),'utf8');
const main=fs.readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');

test('混合视图 C：全部 AI 任务默认折叠，状态默认关',()=>{
  assert.equal(createState().settings.mixedAllOpen,false);
  assert.match(app,/const allOpen=s\.settings\.mixedAllOpen===true/);
  assert.match(app,/aria-expanded=\{allOpen\}/);
  assert.match(app,/共 \{runs\.length\} 条/);
  assert.match(app,/allOpen\?'点开收起':'点开查看'/);
  assert.match(app,/\{allOpen&&<div id="mixed-run-all-body"/);
});

test('混合视图 C：点击切换并持久化，坏类型归一',()=>{
  assert.match(app,/setting\('mixedAllOpen',!allOpen\)/);
  const s=createState();s.settings.mixedAllOpen='yes';
  assert.equal(validateState(structuredClone(s)).settings.mixedAllOpen,false);
  const s2=createState();s2.settings.mixedAllOpen=true;
  assert.equal(validateState(structuredClone(s2)).settings.mixedAllOpen,true);
});

test('混合视图 C：折叠条形态与动效降级',()=>{
  assert.match(css,/\.run-all-toggle\{display:flex/);
  assert.match(css,/\.run-all\.is-open \.run-all-chev\{transform:rotate\(180deg\)\}/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(main,/mixed-view\.css/);
});
