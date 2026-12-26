import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {makePlan,defaultMotion,storageKey} from '../src/motion-lab/plans.ts';
import {repositoryKey} from '../src/motion-lab/repository.ts';
import {v2Key} from '../src/motion-lab/repositoryV2.ts';
import {previewLegacy,importLegacy} from '../src/motion-lab/legacyImport.ts';
const raw=JSON.stringify([makePlan('升级验收',defaultMotion(),1,'confirmed')]),map=new Map([[storageKey,raw]]),memory={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
importLegacy(memory,previewLegacy(raw));const source=map.get(repositoryKey);
const browser=await chromium.launch({channel:'msedge',headless:true}),context=await browser.newContext();
try{
 const a=await context.newPage();await a.goto('http://127.0.0.1:5177/motion-lab.html#view=lab');await a.getByRole('heading',{name:'M01 · 侧栏选中块滑动'}).waitFor();
 await a.evaluate(({p1,v1,source,raw})=>{localStorage.setItem(p1,raw);localStorage.setItem(v1,source);},{p1:storageKey,v1:repositoryKey,source,raw});await a.reload();assert.equal(await a.evaluate(k=>localStorage.getItem(k),v2Key),null);
 await a.getByText('升级旧版资料（保留原数据）',{exact:true}).click();await a.getByRole('button',{name:'查看旧资料升级结果',exact:true}).click();await a.getByLabel('V2升级预览').waitFor();assert.equal(await a.evaluate(k=>localStorage.getItem(k),v2Key),null);
 await a.getByRole('button',{name:'取消旧资料升级',exact:true}).click();assert.equal(await a.evaluate(k=>localStorage.getItem(k),v2Key),null);
 await a.getByRole('button',{name:'查看旧资料升级结果',exact:true}).click();const b=await context.newPage();await b.goto('http://127.0.0.1:5177/motion-lab.html#view=lab');await b.getByText('升级旧版资料（保留原数据）',{exact:true}).click();await b.getByRole('button',{name:'查看旧资料升级结果',exact:true}).click();
 await Promise.all([a.getByRole('button',{name:'确认升级旧资料',exact:true}).click(),b.getByRole('button',{name:'确认升级旧资料',exact:true}).click()]);
 await context.pages()[0].waitForTimeout(150);const messages=await Promise.all([a.locator('body').innerText(),b.locator('body').innerText()]);assert.equal(messages.filter(s=>s.includes('V2升级完成')).length,1);assert.equal(messages.filter(s=>s.includes('V2已存在')).length,1);
 const stored=await a.evaluate(k=>JSON.parse(localStorage.getItem(k)),v2Key);assert.equal(stored.schemes[0].owner.kind,'project');assert.deepEqual(stored.revisions,JSON.parse(source).revisions);assert.equal(await a.evaluate(k=>localStorage.getItem(k),storageKey),raw);assert.equal(await a.evaluate(k=>localStorage.getItem(k),repositoryKey),source);
 await a.reload();assert.equal(await a.evaluate(k=>JSON.parse(localStorage.getItem(k)).formatVersion,v2Key),2);console.log('PASS V2 UI：不自动升级、预览/取消零写入、真实Web Locks双标签仅一成功、旧键保留、刷新恢复。');
}finally{await browser.close();}
