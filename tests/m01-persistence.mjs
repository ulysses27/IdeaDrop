import {chromium} from 'playwright';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {storageKey} from '../src/motion-lab/plans.ts';
const dir=await mkdtemp(join(tmpdir(),'m01-plans-'));
const options={channel:'msedge',headless:true,viewport:{width:1440,height:1000}};
let context=await chromium.launchPersistentContext(dir,options);
const url='http://127.0.0.1:5177/motion-lab.html#view=lab';
try{
 let page=await context.newPage();await page.goto(url);await page.getByLabel('方案名称').fill('重启恢复');await page.getByLabel('方案状态').selectOption('confirmed');await page.getByRole('button',{name:'保存当前B方案'}).click();
 const saved=await page.evaluate(k=>localStorage.getItem(k),storageKey);assert.match(saved,/confirmed/);
 await context.close();context=await chromium.launchPersistentContext(dir,options);page=await context.newPage();await page.goto(url);
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),saved);assert.equal(await page.getByLabel('载入A方案').locator('option').count(),2);
 await page.evaluate(k=>localStorage.setItem(k,'损坏的原方案'),storageKey);await page.reload();await page.getByRole('alert').filter({hasText:'原数据保留'}).waitFor();
 await page.getByLabel('方案名称').fill('不能覆盖');await page.getByRole('button',{name:'保存当前B方案'}).click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),'损坏的原方案');
 console.log('PASS 完整浏览器进程关闭重启后方案恢复，confirmed状态保留，损坏原方案拒绝覆盖。');
}finally{await context.close();}
