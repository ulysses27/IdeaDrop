import {_electron as electron} from 'playwright';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const env={...process.env,IDEADROP_TEST_DATA:await mkdtemp(join(tmpdir(),'ideadrop-motion-'))};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.')],executablePath:process.env.IDEADROP_PACKAGED_EXECUTABLE,env});
try{
 const page=await app.firstWindow();page.setDefaultTimeout(12000);await page.locator('h1').waitFor();{const ob=page.getByRole('button',{name:'不再显示',exact:true});if(await ob.count())await ob.click();} /* 第一阶段新手引导：先关闭再走流程 */await page.waitForFunction(()=>getComputedStyle(document.querySelector('.page-content')).opacity==='1');
 const response=await page.evaluate(async()=>{const positions=[];const start=performance.now();document.querySelector('.sidebar-item[aria-label="想法与笔记"]').click();while(performance.now()-start<150){await new Promise(requestAnimationFrame);positions.push(document.querySelector('.sidebar-active').getBoundingClientRect().y);}return positions;});
 assert.ok(Math.max(...response)-Math.min(...response)>3,'侧栏应响应点击，不等待页面淡出后才开始滑动');
 await page.getByRole('group',{name:'切换工作空间'}).getByRole('button',{name:'AI 工作区',exact:true}).click();await page.getByRole('navigation',{name:'AI 工作区导航'}).waitFor();await page.waitForFunction(()=>getComputedStyle(document.querySelector('.page-content')).opacity==='1');
 const source=page.locator('[data-module-id="ai-b"]'),target=page.locator('[data-module-id="ai-a"]');
 const heading=await source.locator('.module-heading').boundingBox();await page.mouse.move(heading.x+30,heading.y+20);await page.mouse.down();await source.and(page.locator('.is-dragging')).waitFor();const destination=await target.boundingBox();await page.mouse.move(destination.x+destination.width/2,destination.y+30,{steps:12});await page.waitForTimeout(120);const before=await source.boundingBox();
 const trace=page.evaluate(()=>new Promise(resolve=>{const values=[];const start=performance.now();function tick(){const r=document.querySelector('[data-module-id="ai-b"]').getBoundingClientRect();values.push({t:performance.now()-start,x:r.x,y:r.y});if(performance.now()-start<650)requestAnimationFrame(tick);else resolve(values);}requestAnimationFrame(tick);}));
 await page.mouse.up();await source.and(page.locator('.is-settling')).waitFor({timeout:1000});assert.equal(await source.getAttribute('data-order'),'0','落位动画期间已经提交新顺序，切页不能丢失');const frames=await trace;assert.ok(Math.hypot(frames[0].x-before.x,frames[0].y-before.y)<45,'松手首帧不能跳回原位');assert.ok(new Set(frames.map(p=>Math.round(p.x))).size>3,'松手落位应有连续移动');await page.waitForFunction(()=>!document.querySelector('.is-settling'));assert.equal(await source.getAttribute('data-order'),'0');
 await writeFile('test-results/motion-continuity.json',JSON.stringify({sidebar:response,release:{before,frames}},null,2));console.log('PASS: 侧栏即时连续滑动，AI 卡片从指针位置连续落位，松手不瞬移。');
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
