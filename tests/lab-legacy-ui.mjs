import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {makePlan,defaultMotion,storageKey} from '../src/motion-lab/plans.ts';
import {repositoryKey} from '../src/motion-lab/repository.ts';
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();
try{
 await page.goto('http://127.0.0.1:5177/motion-lab.html#view=lab');await page.getByRole('heading',{name:'M01 · 侧栏选中块滑动'}).waitFor();
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),repositoryKey),null);
 const raw=JSON.stringify([makePlan('兼容快照',defaultMotion(),1,'confirmed')]);await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:storageKey,raw});await page.reload();
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),repositoryKey),null,'不能首次启动自动迁入');
 await page.getByText('复制旧版方案（保留原数据）',{exact:true}).click();await page.getByRole('button',{name:'检查旧方案能否复制'}).click();
 await page.getByLabel('迁入转换预览').waitFor();assert.equal(await page.evaluate(k=>localStorage.getItem(k),repositoryKey),null);
 assert.match(await page.getByLabel('迁入转换预览').innerText(),/兼容快照/);
 await page.getByRole('button',{name:'取消迁入',exact:true}).click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),repositoryKey),null);
 await page.getByRole('button',{name:'检查旧方案能否复制'}).click();await page.getByRole('button',{name:'确认复制旧方案'}).click();
 const data=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),repositoryKey);assert.equal(data.schemes.length,1);assert.equal(data.confirmations.length,0);assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),raw);
 await page.reload();assert.equal((await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),repositoryKey)).revisions.length,1);
 await page.getByText('复制旧版方案（保留原数据）',{exact:true}).click();await page.getByRole('button',{name:'检查旧方案能否复制'}).click();await page.getByRole('alert').filter({hasText:'已迁入'}).waitFor();
 console.log('PASS A01 UI：启动不迁移、预览、取消、显式确认、重开、重复拒绝、旧数据完整。');
}finally{await browser.close();}
