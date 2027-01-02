import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {shouldPersistNotification} from '../src/notifications.mjs';
import {runWaitLabel} from '../src/domain.mjs';

const app=fs.readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../src/walkthrough-fix.css',import.meta.url),'utf8');
const main=fs.readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');

test('3 通知分级：例行动作不进中心，重要事项才落',()=>{
  for(const t of ['已保存','已建立关联','已置顶','开始专注：写报告','已复制','同步完成：已是最新','已移入回收站：甲'])
    assert.equal(shouldPersistNotification({text:t,type:'success'}),false,t);
  for(const t of ['Codex 已返回结果，等待审核','本轮专注完成','同步冲突待处理：点顶栏感叹号审查','备份已恢复'])
    assert.equal(shouldPersistNotification({text:t,type:'success'}),true,t);
  assert.equal(shouldPersistNotification({text:'随便',type:'error'}),true);
  assert.equal(shouldPersistNotification({text:'待办今天到期：甲',kind:'todo-due',key:'k'}),true);
  assert.match(app,/shouldPersistNotification\(\{text,type/);
});

test('7 新任务等待文案：1 分钟内显示刚刚',()=>{
  const now=Date.parse('2027-01-02T12:00:00Z');
  assert.equal(runWaitLabel({status:'prepared',priority:'普通',created:'2027-01-02T11:59:40Z'},[],now),'刚刚');
  assert.equal(runWaitLabel({status:'prepared',priority:'普通',created:'2027-01-02T11:55:00Z'},[],now),'等待 5 分钟');
});

test('1/4/8 CSS：Toast 左下不拦截、标题不挤、Ctrl+K 左对齐',()=>{
  assert.match(css,/\.toast-stack\{left:252px;right:auto/);
  assert.match(css,/pointer-events:none/);
  assert.match(css,/\.item-title\{flex:1 1 170px/);
  assert.match(css,/\.palette-item\{justify-content:flex-start;text-align:left\}/);
  assert.match(main,/walkthrough-fix\.css/);
});

test('2 切页关弹窗 / 6 API 主次 / 7 专注结束行 / 8 说明',()=>{
  assert.match(app,/closeOverlaysForNavigation\(\)/);
  assert.match(app,/setModal\(null\);setDetail\(null\);setPaletteOpen\(false\)/);
  assert.match(app,/用 API 自动执行（未配置）/);
  assert.match(app,/disabled=\{!apiReady\|\|executing\.includes\(draft\.id\)/);
  assert.match(app,/\{focusSession&&<button type="button" className="focus-end-link"/);
  assert.match(app,/成就挂件 · /);
  assert.match(app,/编辑首页布局：拖动、隐藏或调整下方卡片/);
  assert.match(app,/空闲预加载块编辑器/);
});
