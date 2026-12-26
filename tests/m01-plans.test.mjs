import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultMotion,makePlan,validatePlan,parseImport} from '../src/motion-lab/plans.ts';
import {makeTrajectory} from '../src/motion-lab/timeline.ts';
test('方案严格校验与JSON往返，拒绝未知字段、未来版本、伪造整合和非法范围',()=>{
 const p=makePlan('我的实验',defaultMotion(),.5,'experimental');
 assert.deepEqual(parseImport(JSON.stringify(p)),[p]);
 for(const change of [{schemaVersion:99},{motionId:'M02'},{contractVersion:1},{extra:true},{status:'integrated'},{previewRate:0},{motion:{...p.motion,stiffness:9999}},{motion:{...p.motion,speed:2}}])assert.throws(()=>validatePlan({...p,...change}));
 assert.throws(()=>parseImport(JSON.stringify([p,p])));
});
test('同一spring计算器可确定性回看；时长模式真实结束；倍率不改轨迹',()=>{
 const motion=defaultMotion(),a=makeTrajectory(motion),b=makeTrajectory(motion);
 assert.equal(a.at(180),b.at(180));assert.notEqual(a.at(180),a.at(360));
 a.at(900);assert.equal(a.at(180),b.at(180));
 const timed=makeTrajectory({mode:'duration',durationMs:1000,bounce:.2});
 assert.equal(timed.at(1000),1000);assert.notEqual(timed.at(500),1000);
 assert.deepEqual(motion,defaultMotion());
 assert.ok(makeTrajectory({...motion,stiffness:650}).at(180)>makeTrajectory({...motion,stiffness:50}).at(180));
 assert.notEqual(makeTrajectory({...motion,damping:5}).at(220),makeTrajectory({...motion,damping:60}).at(220));
 assert.ok(makeTrajectory({...motion,damping:10,restDelta:.01}).duration>makeTrajectory({...motion,damping:10,restDelta:2}).duration);
});
