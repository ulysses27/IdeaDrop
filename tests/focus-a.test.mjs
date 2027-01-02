// 专注卡 A 版断言（2027-01-02）：大圆环播放钮、去时长 pill、重置闭环。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFocusSession,pauseFocus,resumeFocus,resetFocus,formatFocusClock,remainingMs,settleFocus} from '../src/focus/focusSession.mjs';

const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/focus-a.css',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');

test('A 版时钟统一 HH:MM:SS',()=>{
  assert.equal(formatFocusClock(25*60),'00:25:00');
  assert.equal(formatFocusClock(90*60),'01:30:00');
  assert.equal(formatFocusClock(55),'00:00:55');
  assert.equal(formatFocusClock(0),'00:00:00');
  assert.equal(formatFocusClock(-5),'00:00:00');
});

test('重置回满格待开始、保留任务、不记录已专注时间',()=>{
  const s=createFocusSession('task1',25*60,0);
  const reset=resetFocus(s,10*60*1000);
  assert.equal(reset.taskId,'task1');
  assert.equal(reset.running,false);
  assert.equal(remainingMs(reset,10*60*1000),25*60*1000);
  assert.equal(settleFocus(reset,10*60*1000).seconds,0);
  const resumed=resumeFocus(reset,10*60*1000);
  assert.equal(resumed.running,true);
  assert.equal(remainingMs(resumed,11*60*1000),24*60*1000);
  assert.equal(resetFocus(null),null);
  const paused=pauseFocus(s,5*60*1000);
  assert.equal(remainingMs(resetFocus(paused,6*60*1000),6*60*1000),25*60*1000);
});

test('A 版接线：去 pill、纯文字今日、圆钮控件、结束并记录',()=>{
  assert.ok(app.includes('focus-a-card')&&app.includes('focus-today-text'));
  assert.ok(!app.includes('<span className="pill">今日 {todayMin} 分钟</span>'));
  assert.ok(app.includes('<option value="">自由专注</option>'));
  assert.ok(!app.includes('自由专注 · {plannedMin} 分钟'));
  assert.ok(app.includes('focus-reset-btn')&&app.includes('重置专注计时'));
  assert.ok(app.includes('focus-play-btn focus-toggle')&&app.includes('开始专注'));
  assert.ok(app.includes('focus-end-link')&&app.includes('结束并记录'));
  assert.ok(app.includes('formatFocusClock(session?remainSec:plannedMin*60)'));
  assert.ok(app.includes("'准备开始'"));
  assert.ok(main.includes("import('./focus-a.css')"));
});

test('A 版形态：224 大圆环、蓝色系、图标居中、深色与 reduced',()=>{
  assert.ok(css.includes('.focus-a-card .focus-ring{width:224px;height:224px'));
  assert.ok(css.includes('font-size:36px;font-weight:700'));
  assert.ok(css.includes('background:var(--focus-btn-blue)'));
  assert.ok(css.includes('.focus-a-card .focus-ring-track{stroke:#e2ebf8}'));
  assert.ok(css.includes('display:grid;place-items:center'));
  assert.ok(css.includes('"Noto Sans CJK SC"'));
  assert.ok(css.includes('.theme-dark')&&css.includes('prefers-reduced-motion'));
  assert.ok(css.includes('.app.reduced .focus-play-btn'));
});

test('动效联动：按下回弹、图标 morph、胶囊滑动、回满与庆祝',()=>{
  assert.ok(app.includes('focus-duration-indicator')&&app.includes('FocusDurationPicker'));
  assert.ok(app.includes('focus-play-icon is-play')&&app.includes('focus-play-icon is-pause'));
  assert.ok(app.includes('is-resetting')&&app.includes('is-celebrating'));
  assert.ok(css.includes('.focus-a-card .focus-duration-chip:active:not(:disabled){transform:scale(.92)}'));
  assert.ok(css.includes('.app .focus-play-btn:active{transform:scale(.92)}'));
  assert.ok(css.includes('.app .focus-reset-btn:active:not(:disabled){transform:scale(.9) rotate(-24deg)}'));
  assert.ok(css.includes('transition:left var(--dur-base) var(--ease-spring)'));
  assert.ok(css.includes('.focus-play-icon.is-shown{opacity:1'));
  assert.ok(css.includes('@keyframes focus-ring-refill'));
  assert.ok(css.includes('@keyframes focus-celebrate-ripple'));
  assert.ok(css.includes('.focus-a-card .focus-ring-arc{transition:stroke-dashoffset .55s linear}'));
});

test('取消两处专注提示 toast，功能保留',()=>{
  assert.ok(!app.includes("message('已重置本轮计时'")); // 重置提示取消（撤销入口随之取消）
  assert.ok(app.includes('setFocusSession(resetFocus(focusSession))')); // 重置本身保留
  assert.ok(!app.includes("message('专注结束，本轮'")); // 自由专注结束结算提示取消
  assert.ok(!app.includes("message('专注已结束（不足 1 秒"));
  assert.ok(app.includes('const seconds=settleAndRecord(session)')); // 结算记录保留
  assert.ok(app.includes("message('本轮专注完成')")); // 自动跑满提示保留
  assert.ok(app.includes('setFocusPrompt({...task,focusSeconds:seconds})')); // 绑任务完成确认保留
  assert.ok(app.includes("message('已放弃本轮专注，未记录'")); // 放弃撤销保留
});
