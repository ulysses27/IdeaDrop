import test from 'node:test';
import assert from 'node:assert/strict';
import {M01ReplayQueue} from '../src/motion-lab/replayQueue.ts';
test('M01运行中不打断，只在完成后播放最后请求，过期完成事件无效',()=>{
 const starts=[];const queue=new M01ReplayQueue((value,id)=>starts.push({value,id}));
 queue.request('a');queue.request('b');queue.request('c');assert.equal(starts.length,1);
 queue.complete(starts[0].id);assert.deepEqual(starts.map(x=>x.value),['a','c']);
 queue.complete(starts[0].id);assert.equal(starts.length,2);
 queue.complete(starts[1].id);queue.request('d');assert.equal(starts.length,3);
 queue.dispose();queue.request('e');assert.equal(starts.length,3);
});
