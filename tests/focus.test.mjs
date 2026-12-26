import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ActiveClock} from '../src/focus/ActiveClock.mjs';
test('专注计时只统计运行时间，不包含暂停和后台等待',()=>{let now=0;const c=new ActiveClock(()=>now);assert.equal(c.elapsed(),0);c.start();now=2100;c.pause();now=15000;assert.equal(c.elapsed(),2100);c.start();now=18000;assert.equal(c.elapsed(),5100);c.reset();assert.equal(c.elapsed(),0);});
