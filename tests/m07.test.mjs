import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {emptyV2,validateV2} from '../src/motion-lab/modelV2.ts';
import {registerProjectCatalog} from '../src/motion-lab/catalogOperations.ts';
import {validateDefinition,validateForDefinition} from '../src/motion-lab/contracts.ts';
import {appendRevision,confirmRevision} from '../src/motion-lab/schemeOperations.ts';
import {compareSaved} from '../src/motion-lab/history.ts';
import {buildDelivery,appendDelivery} from '../src/motion-lab/delivery.ts';
import {sealSourceSnapshot} from '../src/motion-lab/sourceSnapshot.ts';
import {deliveryZip} from '../src/motion-lab/deliveryZip.ts';
import {verifyArchive} from '../scripts/verify-motion-delivery.mjs';
import {readFileSync,readdirSync} from 'node:fs';
import {prepareM03Candidates} from '../src/motion-lab/m03Candidates.ts';
import {commitV2,readV2} from '../src/motion-lab/repositoryV2.ts';
const recordsUrl=new URL('../src/motion-lab/m07Records.ts',import.meta.url);
const prepare=existsSync(recordsUrl)?(await import(recordsUrl.href)).prepareM07:null;
const url=new URL('../src/motion-lab/m07.ts',import.meta.url),m=existsSync(url)?await import(url.href):null;
test('M07独立契约严格识别，进入退出遮罩内容分别保存，未知字段拒绝',()=>{
 assert.ok(m,'M07契约尚未实现');const d={id:'definition:M07-v1',motionKind:'M07',contractVersion:1};validateDefinition(d);
 const p=m.defaultM07();assert.equal(p.enter.from.scale,.96);assert.equal(p.exit.to.scale,.98);assert.equal(p.scrim.opacity,.36);assert.equal(p.content.stagger.eachMs,45);
 assert.deepEqual(validateForDefinition(d,p),p);assert.throws(()=>validateForDefinition(d,{...p,unexpected:true}));
 const bad=structuredClone(p);bad.scrim.opacity=2;assert.throws(()=>m.validateM07(bad));bad.scrim.opacity=.3;bad.exit.transition.delayMs=500;assert.throws(()=>m.validateM07(bad));
 assert.throws(()=>validateForDefinition({id:'definition:G2D',motionKind:'G2D',contractVersion:1,adapter:'box-v1'},p));
});
test('M07组合采样：进入终点与退出起点一致，遮罩覆盖内容，反向从当前画面连续接续',()=>{
 assert.ok(m);const p=m.defaultM07(),start=m.closedM07(p),enter=m.compileM07(p,true,start),mid=enter.at(160);
 assert.equal(start.scrim,0);assert.ok(mid.panel.opacity>0&&mid.panel.opacity<1);assert.ok(mid.scrim>0);assert.notEqual(mid.panel.scale,1);
 const end=enter.at(enter.duration);assert.equal(end.panel.scale,1);assert.equal(end.scrim,.36);assert.ok(end.groups.every(g=>g.opacity===1));
 const exit=m.compileM07(p,false,mid);assert.deepEqual(exit.at(0),mid);const closed=exit.at(exit.duration);assert.equal(closed.scrim,0);assert.equal(closed.panel.opacity,0);assert.equal(closed.panel.scale,.98);
 const reopen=m.compileM07(p,true,exit.at(90));assert.deepEqual(reopen.at(0),exit.at(90));assert.deepEqual(reopen.at(reopen.duration),end);
});
test('进入初始透明度可调但退出仍保证完全隐藏，内容交错顺序参与计算',()=>{
 const p=m.defaultM07();p.enter.from.opacity=.2;p.content.stagger.order='reverse';const v=m.validateM07(p),run=m.compileM07(v,true,m.closedM07(v));assert.equal(run.at(0).panel.opacity,.2);assert.equal(run.at(130).groups[0].opacity,0);assert.ok(run.at(130).groups[3].opacity>0);
});
test('M07登记与多方案只增不覆盖，修订比较与确认保留完整组合快照',()=>{
 assert.ok(m);const base=registerProjectCatalog(emptyV2()),before=structuredClone(base);let d=prepare(base);assert.deepEqual(base,before);assert.equal(d.schemes.length,3);assert.equal(d.confirmations.length,0);
 assert.deepEqual(prepare(d),d);const s=d.schemes[0],first=d.revisions[0],p=structuredClone(first.parameters);p.scrim.opacity=.42;d=appendRevision(d,s.id,p,1);d=confirmRevision(d,first.id);assert.equal(d.revisions[0].parameters.scrim.opacity,.36);
 assert.ok(compareSaved(d,first.id,d.revisions.at(-1).id).rows.some(r=>r.path==='parameters.scrim.opacity'&&r.status==='changed'));
 assert.deepEqual(validateV2(d),d);assert.equal(d.projects.find(p=>p.id==='project:M01').definitionId,'definition:M01-v2');
});
test('M07交付必须来自确认修订、准确目标和最新源码，五文件同源可重读',()=>{
 let d=prepare(registerProjectCatalog(emptyV2())),r=d.revisions[0];d=confirmRevision(d,r.id);
 const files=['src/components/DialogSurface.tsx','src/components/M07Surface.tsx','src/components/m07.css','src/App.tsx','src/motion-lab/m07.ts','src/motion-lab/motion2DEngine.ts','src/motion-lab/motion2D.ts'];
 const snap=sealSourceSnapshot({formatVersion:1,projectId:'ideadrop-workbench',workspaceRoot:'C:/temporary',head:'a'.repeat(40),branch:'master',dirty:true,capturedAt:new Date().toISOString(),files:files.map(path=>({path,exists:true,sha256:'b'.repeat(64),bytes:20,anchors:['DialogSurface'],nativeAnimation:true})),dependencies:['react','framer-motion'].map(name=>({name,declared:'local',installed:'1'}))});
 const record=buildDelivery(d,d.confirmations[0].id,'project:M07',snap,snap);assert.equal(record.payload.definition.motionKind,'M07');assert.equal(record.payload.revisionId,r.id);
 assert.deepEqual(verifyArchive(Buffer.from(deliveryZip(record.files))).payload.parameters,r.parameters);assert.match(record.files['参数说明.md'],/遮罩/);assert.match(record.files['Codex-集成任务单.md'],/焦点/);
 assert.equal(appendDelivery(d,record).deliveries.length,1);assert.throws(()=>buildDelivery(d,'confirmation:missing','project:M07',snap,snap));
 const stale=sealSourceSnapshot({...snap,head:'c'.repeat(40)});assert.throws(()=>buildDelivery(d,d.confirmations[0].id,'project:M07',snap,stale));
});
test('新增M07后M03已确认历史不变，陈旧写入和修改M07历史快照均拒绝',async()=>{
 let d=prepareM03Candidates(registerProjectCatalog(emptyV2()));d=confirmRevision(d,d.revisions[0].id);const old=structuredClone(d),next=prepare(d);assert.deepEqual(next.revisions.slice(0,3),old.revisions);assert.deepEqual(next.confirmations,old.confirmations);assert.deepEqual(next.projects.filter(p=>p.id!=='project:M07'),old.projects.filter(p=>p.id!=='project:M07'));
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},lock=f=>Promise.resolve().then(f);await commitV2(storage,next,null,lock);const raw=readV2(storage).raw,bad=structuredClone(next);bad.revisions.find(r=>r.parameters.kind==='dialog').parameters.scrim.opacity=.7;await assert.rejects(commitV2(storage,bad,raw,lock),/不可|修改|历史|追加/);assert.equal(readV2(storage).raw,raw);await assert.rejects(commitV2(storage,next,null,lock),/变化/);
});
test('M07生产配置严格来源于已核验交付，运行时不采用实验参数',async()=>{
 const production=await import('../src/motion/m07Production.ts'),record=verifyArchive(readFileSync(new URL('../deliveries/'+readdirSync(new URL('../deliveries/',import.meta.url)).find(name=>name.startsWith('M07-R')&&name.endsWith('-'+production.m07ProductionSource.deliveryId.slice(9)+'.zip')),import.meta.url)));assert.deepEqual(production.m07ProductionParameters,record.payload.parameters);assert.equal(production.m07ProductionSource.revisionId,record.payload.revisionId);assert.equal(production.m07ProductionSource.contentHash,record.contentHash);assert.ok(Object.isFrozen(production.m07ProductionParameters.enter.transition));
});
