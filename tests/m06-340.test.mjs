import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync} from 'node:fs';
import {verifyArchive} from '../scripts/verify-motion-delivery.mjs';import {m06ProductionParameters,m06ProductionSource} from '../src/motion/m06Production.ts';
test('M06最终微调只将360ms改为340ms，其余字段严格保持R2交付值',()=>{
 const r2=verifyArchive(readFileSync('deliveries/M06-R2-d9c669d2-a893-427c-9cd3-d5729ef87cf6.zip'));
 const expected=structuredClone(r2.payload.parameters);assert.equal(expected.transition.durationMs,360);expected.transition.durationMs=340;
 assert.deepEqual(m06ProductionParameters,expected);assert.notEqual(m06ProductionSource.revisionId,r2.payload.revisionId);
 const name=readdirSync('deliveries').find(n=>n.startsWith('M06-R')&&n.endsWith('-'+m06ProductionSource.deliveryId.slice(9)+'.zip')),current=verifyArchive(readFileSync('deliveries/'+name));
 assert.equal(current.payload.revisionSequence,3);assert.equal(current.payload.schemeId,r2.payload.schemeId);assert.equal(current.payload.revisionId,m06ProductionSource.revisionId);assert.deepEqual(current.payload.parameters,expected);assert.equal(current.contentHash,m06ProductionSource.contentHash);
});
