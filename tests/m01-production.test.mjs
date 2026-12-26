import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {m01ProductionSpring,m01ProductionSource} from '../src/motion/m01Production.ts';
import {sidebarSpring} from '../src/motion/sidebarSpring.ts';import {verifyArchive} from '../scripts/verify-motion-delivery.mjs';
import {spring} from 'framer-motion';
test('M01用户批准的470毫秒无回弹确实完成，旧R4仅作为历史来源',()=>{
 assert.equal(m01ProductionSpring.duration,.47);assert.equal(m01ProductionSpring.bounce,0);assert.equal(m01ProductionSource.durationMs,470);
 const record=verifyArchive(readFileSync('deliveries/M01-R4-b1bbc231-f774-4e82-a852-f6b0ea77c4e2.zip')),p=record.payload;
 assert.equal(p.parameters.mode,'physics');assert.equal(m01ProductionSource.previousRevisionId,p.revisionId);assert.equal(m01ProductionSource.previousDeliveryId,record.id);assert.equal(m01ProductionSource.kind,'user-approved-adjustment');const run=spring({keyframes:[0,1000],duration:m01ProductionSpring.duration*1000,bounce:m01ProductionSpring.bounce});assert.ok(run.next(100).value>0&&run.next(100).value<1000);assert.equal(run.next(470).done,true);assert.equal(run.next(470).value,1000);for(let ms=0;ms<=470;ms+=10)assert.ok(run.next(ms).value<=1000);assert.ok(Object.isFrozen(m01ProductionSpring));assert.ok(!('previewRate'in m01ProductionSpring));
});
test('独立生产配置不污染旧默认或实验入口，不引入工作台运行时依赖',()=>{
 assert.equal(sidebarSpring.stiffness,300);assert.equal(sidebarSpring.damping,34);assert.equal(sidebarSpring.restDelta,.5);const source=readFileSync('src/motion/SidebarSelection.tsx','utf8');assert.match(source,/layoutId=\{'sidebar-active-'\+space\}/);assert.match(source,/if\(offset\)/);assert.doesNotMatch(source,/localStorage|motion-lab/);assert.match(source,/reduced\?\{duration:0\}/);
});
