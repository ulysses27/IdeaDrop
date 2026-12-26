import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {emptyV2} from '../src/motion-lab/modelV2.ts';
import {registerProjectCatalog} from '../src/motion-lab/catalogOperations.ts';
import {appendM07R2,prepareM07} from '../src/motion-lab/m07Records.ts';
import {defaultM07,compileM07,closedM07} from '../src/motion-lab/m07.ts';
import {confirmRevision,appendRevision} from '../src/motion-lab/schemeOperations.ts';
const url=new URL('../src/motion-lab/m07R2.ts',import.meta.url),m=existsSync(url)?await import(url.href):null;
test('R2保留原R1并收小运动，最后内容在主体稳定前自然完成',()=>{
 assert.ok(m,'尚未提供R2精修');const r1=defaultM07(),before=structuredClone(r1),r2=m.refineM07R1(r1);assert.deepEqual(r1,before);assert.ok(r2.enter.from.scale>r1.enter.from.scale&&r2.enter.from.scale<1);assert.ok(r2.enter.from.y<r1.enter.from.y);assert.ok(r2.content.stagger.eachMs<r1.content.stagger.eachMs);assert.ok(r2.scrim.opacity<r1.scrim.opacity);
 const run=compileM07(r2,true,closedM07(r2)),contentEnd=r2.content.transition.delayMs+3*r2.content.stagger.eachMs+r2.content.transition.durationMs;assert.ok(contentEnd<=r2.enter.transition.durationMs);assert.ok(run.at(contentEnd).groups.every(g=>g.opacity===1));
 let previous=0;for(let ms=0;ms<=run.duration;ms+=4){const f=run.at(ms);assert.ok(f.panel.scale<=1&&f.panel.scale>=r2.enter.from.scale);assert.ok(f.panel.opacity>=previous);previous=f.panel.opacity;}
});
test('R2只追加同方案修订，不确认不交付；重复操作不新增，已有其他R2拒绝覆盖',()=>{
 assert.ok(m);let d=prepareM07(registerProjectCatalog(emptyV2())),s=d.schemes[0],r1=d.revisions[0];d=confirmRevision(d,r1.id);const before=structuredClone(d),next=appendM07R2(d,s.id,r1.id);
 assert.deepEqual(d,before);assert.equal(next.revisions.at(-1).sequence,2);assert.equal(next.revisions.at(-1).parentId,r1.id);assert.deepEqual(next.revisions.slice(0,3),before.revisions);assert.deepEqual(next.confirmations,before.confirmations);assert.deepEqual(next.projects,before.projects);assert.equal(next.deliveries?.length??0,0);assert.deepEqual(appendM07R2(next,s.id,r1.id),next);
 const other=appendRevision(d,s.id,r1.parameters,1);assert.throws(()=>appendM07R2(other,s.id,r1.id),/已有|覆盖/);
});
test('R2隔离适配只替换实际App的M07引用，不影响普通服务器或其它模块',async()=>{
 const pluginUrl=new URL('../scripts/m07-r2-preview-plugin.mjs',import.meta.url);assert.ok(existsSync(pluginUrl),'缺少隔离入口');const {m07R2PreviewPlugin}=await import(pluginUrl.href),p=m07R2PreviewPlugin();assert.ok(p.resolveId('./motion/m07Production','C:/project/src/App.tsx'));assert.equal(p.resolveId('../motion/m07Production.ts','C:/project/src/motion-lab/m07R2.ts'),null);assert.equal(p.resolveId('./motion/m01Production','C:/project/src/App.tsx'),null);
});
