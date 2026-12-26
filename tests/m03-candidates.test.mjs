import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {emptyV2} from '../src/motion-lab/modelV2.ts';
import {registerProjectCatalog} from '../src/motion-lab/catalogOperations.ts';
import {readV2,commitV2} from '../src/motion-lab/repositoryV2.ts';
import {appendRevision} from '../src/motion-lab/schemeOperations.ts';
const url=new URL('../src/motion-lab/m03Candidates.ts',import.meta.url);
const m=existsSync(url)?await import(url.href):null;
test('M03候选显式准备：新增独立方案，不确认、不交付、不修改既有数据',()=>{
 assert.ok(m,'尚未提供M03候选准备能力');const base=registerProjectCatalog(emptyV2()),before=structuredClone(base),next=m.prepareM03Candidates(base);
 assert.deepEqual(base,before);assert.equal(next.schemes.length,3);assert.equal(next.revisions.length,3);assert.equal(next.confirmations.length,0);assert.equal(next.deliveries?.length??0,0);
 for(const s of next.schemes){assert.deepEqual(s.owner,{kind:'project',id:'project:M03'});assert.equal(next.definitions.find(d=>d.id===s.definitionId).adapter,'sidebar-label-v1');}
 assert.equal(next.projects.find(p=>p.id==='project:M01').definitionId,'definition:M01-v2');
});
test('重复准备不新增、历史实验不覆盖；同名异常候选拒绝而不是猜测',()=>{
 assert.ok(m);let data=m.prepareM03Candidates(registerProjectCatalog(emptyV2()));const p=structuredClone(data.revisions[0].parameters);p.from.x=-15;data=appendRevision(data,data.schemes[0].id,p,1);const next=m.prepareM03Candidates(data);assert.deepEqual(next,data);const bad=structuredClone(data);bad.revisions[0].parameters.from.x=-99;assert.throws(()=>m.prepareM03Candidates(bad),/同名/);
});
test('候选准备不能覆盖用户已登记的集成状态和限制说明',()=>{
 assert.ok(m);const data=m.prepareM03Candidates(registerProjectCatalog(emptyV2())),p=data.projects.find(p=>p.id==='project:M03');p.catalog.coverage='受限';p.catalog.limitations='用户要求保留的限制';const next=m.prepareM03Candidates(data);assert.deepEqual(next.projects,data.projects);
});
test('候选写入失败与陈旧快照仍由V2仓库拒绝，不产生半批次',async()=>{
 assert.ok(m);const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},lock=f=>Promise.resolve().then(f);const next=m.prepareM03Candidates(registerProjectCatalog(emptyV2()));await assert.rejects(commitV2({getItem:()=>null,setItem:()=>{throw Error('空间不足');}},next,null,lock),/空间不足/);assert.equal(map.size,0);await commitV2(storage,next,null,lock);const before=readV2(storage).raw;await assert.rejects(commitV2(storage,next,null,lock),/仓库已变化/);assert.equal(readV2(storage).raw,before);
});
test('连续展开收起从当前画面接续，终点准确；不是只改变透明度',()=>{
 assert.ok(m);for(const candidate of m.m03Candidates){const p=candidate.parameters,frames=Array.from({length:3},()=>structuredClone(p.from));const enter=m.compileM03Interaction(p,frames,64,true);const mid=enter.at(190);assert.ok(mid.width>64&&mid.width<240);assert.notEqual(mid.frames[0].x,p.from.x);assert.ok(mid.frames[0].opacity>0&&mid.frames[0].opacity<1);const exit=m.compileM03Interaction(p,mid.frames,mid.width,false,true);assert.deepEqual(exit.at(0),mid);assert.equal(exit.at(exit.duration).width,64);assert.deepEqual(exit.at(exit.duration).frames,frames);const reopen=m.compileM03Interaction(p,exit.at(100).frames,exit.at(100).width,true,true);assert.deepEqual(reopen.at(reopen.duration).frames,Array.from({length:3},()=>p.to));}
});
test('演练尊重保存的交错顺序，收起按相反顺序退出',()=>{
 assert.ok(m);const p=structuredClone(m.m03Candidates[1].parameters);p.stagger.order='reverse';const frames=Array.from({length:3},()=>structuredClone(p.from)),enter=m.compileM03Interaction(p,frames,64,true),mid=enter.at(150);assert.equal(mid.frames[0].opacity,0);assert.ok(mid.frames[2].opacity>0);const exit=m.compileM03Interaction(p,Array.from({length:3},()=>p.to),240,false);assert.ok(exit.at(30).frames[0].opacity<1);assert.equal(exit.at(30).frames[2].opacity,1);
});
