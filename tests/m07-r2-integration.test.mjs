import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyArchive} from '../scripts/verify-motion-delivery.mjs';
import {m07ProductionParameters,m07ProductionSource} from '../src/motion/m07Production.ts';
import {emptyV2} from '../src/motion-lab/modelV2.ts';
import {registerProjectCatalog} from '../src/motion-lab/catalogOperations.ts';
import {prepareM07,appendM07R2} from '../src/motion-lab/m07Records.ts';
import {defaultM07} from '../src/motion-lab/m07.ts';
const archive='deliveries/M07-R2-407926d8-9701-46dc-9601-3c3e6f871b5b.zip';
test('生产R2必须逐字段等于用户确认交付，包含准确修订身份',()=>{
 const record=verifyArchive(readFileSync(archive)),p=record.payload;
 assert.equal(p.revisionId,'revision:216562c0-65ba-4ed0-a640-86bd7530b396');
 assert.equal(p.confirmationId,'confirmation:7ecec389-d17b-4a33-a1b5-254653f08072');
 assert.deepEqual(m07ProductionParameters,p.parameters);
 assert.equal(m07ProductionSource.deliveryId,record.id);
 assert.equal(m07ProductionSource.contentHash,record.contentHash);
 assert.equal(m07ProductionSource.revisionId,p.revisionId);
});
test('正式默认升级后，原R1仍可准备和对比R2，历史快照不受生产默认影响',()=>{
 const d=prepareM07(registerProjectCatalog(emptyV2())),before=structuredClone(d),s=d.schemes[0],r1=d.revisions[0];
 assert.deepEqual(r1.parameters,defaultM07());
 const next=appendM07R2(d,s.id,r1.id);
 assert.deepEqual(d,before);assert.deepEqual(next.revisions.find(r=>r.id===r1.id),r1);
 assert.deepEqual(next.revisions.at(-1).parameters,m07ProductionParameters);
});
