import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {emptyV2,validateV2} from '../src/motion-lab/modelV2.ts';
import {registerProjectCatalog} from '../src/motion-lab/catalogOperations.ts';
import {validateForDefinition} from '../src/motion-lab/contracts.ts';
const url=new URL('../src/motion/pageMotion.ts',import.meta.url),m=existsSync(url)?await import(url):null;
test('页面适配保留G2D原格式，稳定终点、单页限制与完整字段校验生效',()=>{
 assert.ok(m,'页面适配尚未实现');const p=m.defaultPageMotion(),d={id:'definition:G2D-v1:page-content-v1',motionKind:'G2D',contractVersion:1,adapter:'page-content-v1'};
 assert.deepEqual(validateForDefinition(d,p),p);assert.throws(()=>validateForDefinition(d,{...p,stagger:{...p.stagger,count:2}}),/单页/);
 assert.throws(()=>validateForDefinition(d,{...p,to:{...p.to,x:20}}),/终点/);
 assert.throws(()=>validateForDefinition(d,{...p,unknown:1}),/未知/);
});
test('页面进入退出共用采样器，中断从当前画面续接且原参数不变',()=>{
 assert.ok(m);const p=m.defaultPageMotion(),before=structuredClone(p),enter=m.compilePageMotion(p,true,p.from),mid=enter.at(140),exit=m.compilePageMotion(p,false,mid);
 assert.deepEqual(exit.at(0),mid);assert.deepEqual(exit.at(exit.duration),p.from);
 const reenter=m.compilePageMotion(p,true,exit.at(90));assert.deepEqual(reenter.at(reenter.duration),p.to);assert.deepEqual(p,before);
 for(const preset of m.pagePresets())assert.deepEqual(m.validatePageMotion(preset.value),preset.value);
});
test('M06显式登记只新增自身方案，原项目历史保持不变且重复操作幂等',async()=>{
 const u=new URL('../src/motion-lab/m06Records.ts',import.meta.url);assert.ok(existsSync(u));const {prepareM06}=await import(u);
 const data=registerProjectCatalog(emptyV2()),before=structuredClone(data),next=prepareM06(data);assert.deepEqual(data,before);validateV2(next);
 assert.equal(next.schemes.length,4);assert.equal(next.confirmations.length,0);assert.deepEqual(prepareM06(next),next);
 assert.ok(next.schemes.every(s=>s.owner.id==='project:M06'&&s.definitionId==='definition:G2D-v1:page-content-v1'));
});

test('M06正式参数与交付包准确一致，M07继续保持已验收R2',async()=>{const {verifyArchive}=await import('../scripts/verify-motion-delivery.mjs'),prod=await import('../src/motion/m06Production.ts'),m07=await import('../src/motion/m07Production.ts');const name=readdirSync('deliveries').find(n=>n.startsWith('M06-R')&&n.endsWith('-'+prod.m06ProductionSource.deliveryId.slice(9)+'.zip')),r=verifyArchive(readFileSync('deliveries/'+name));assert.equal(r.payload.definition.adapter,'page-content-v1');assert.equal(r.payload.revisionId,prod.m06ProductionSource.revisionId);assert.deepEqual(prod.m06ProductionParameters,r.payload.parameters);assert.equal(prod.m06ProductionSource.contentHash,r.contentHash);assert.equal(m07.m07ProductionSource.revisionId,'revision:216562c0-65ba-4ed0-a640-86bd7530b396');});

test('页面D02严格检查目标适配器与源码过期，旧合同交付仍可核验',async()=>{const {verifyArchive}=await import('../scripts/verify-motion-delivery.mjs'),{confirmRevision}=await import('../src/motion-lab/schemeOperations.ts'),{prepareM06}=await import('../src/motion-lab/m06Records.ts'),{inspectDelivery,buildDelivery}=await import('../src/motion-lab/delivery.ts'),{sealSourceSnapshot}=await import('../src/motion-lab/sourceSnapshot.ts');const record=verifyArchive(readFileSync('deliveries/M06-R2-d9c669d2-a893-427c-9cd3-d5729ef87cf6.zip'));let d=prepareM06(registerProjectCatalog(emptyV2()));d=confirmRevision(d,d.revisions[0].id);const c=d.confirmations[0],src=record.payload.sourceSnapshot;assert.notEqual(inspectDelivery(d,c.id,'project:M06',src,src).status,'不通过');const changed=structuredClone(src);changed.files.find(f=>f.path==='src/App.tsx').sha256='a'.repeat(64);assert.equal(inspectDelivery(d,c.id,'project:M06',src,sealSourceSnapshot(changed)).status,'不通过');assert.throws(()=>buildDelivery(d,c.id,'project:M07',src,src),/不能交付/);for(const name of ['M07-R1-efd4af83-d7bb-4c16-8c04-caf77fe3ff6a.zip','M03-A-R1-e9511fd5-9b10-4869-a680-74d6e05d329f.zip'])assert.ok(verifyArchive(readFileSync('deliveries/'+name)));});
