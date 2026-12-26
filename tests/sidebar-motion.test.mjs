import test from 'node:test';
import assert from 'node:assert/strict';
import {sidebarSpring,validateSidebarSpring} from '../src/motion/sidebarSpring.ts';

test('实验参数校验拒绝非数值和不安全范围，不改变正式默认值',()=>{
 const before=JSON.stringify(sidebarSpring);
 assert.deepEqual(validateSidebarSpring({stiffness:100,damping:10,restDelta:.1}),{stiffness:100,damping:10,restDelta:.1});
 for(const value of [NaN,Infinity,-1,0,10000,'300'])assert.throws(()=>validateSidebarSpring({stiffness:value,damping:34,restDelta:.5}));
 assert.throws(()=>validateSidebarSpring({stiffness:300,damping:34,restDelta:0}));
 assert.equal(JSON.stringify(sidebarSpring),before);
 assert.deepEqual(sidebarSpring,{type:'spring',stiffness:300,damping:34,restDelta:.5});
});
