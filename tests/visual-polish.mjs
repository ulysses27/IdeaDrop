import {_electron as electron} from 'playwright';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'ideadrop-polish-'));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.')],executablePath:process.env.IDEADROP_PACKAGED_EXECUTABLE,env});
try{
 const page=await app.firstWindow();page.setDefaultTimeout(12000);await page.locator('h1').waitFor();{const ob=page.getByRole('button',{name:'不再显示',exact:true});if(await ob.count())await ob.click();} /* 第一阶段新手引导：先关闭再走流程 */
 assert.equal(await page.locator('.sidebar-brand').count(),0,'侧栏不应重复显示品牌');
 assert.equal(await page.locator('.space-brand').count(),1);
 const palette=await page.evaluate(()=>{const nav=document.querySelector('.navigation');const first=nav.querySelector('.sidebar-item').getBoundingClientRect();return {bg:getComputedStyle(document.querySelector('main')).backgroundColor,side:getComputedStyle(nav).backgroundColor,firstY:first.top-nav.getBoundingClientRect().top};});
 assert.equal(palette.bg,'rgb(235, 235, 235)');assert.equal(palette.side,'rgb(222, 222, 222)');assert.ok(palette.firstY<60);
 const timing=await page.evaluate(()=>({duration:getComputedStyle(document.querySelector('.space-switch-indicator')).transitionDuration,ease:getComputedStyle(document.querySelector('.space-switch-indicator')).transitionTimingFunction}));assert.ok(parseFloat(timing.duration)>=.4);assert.notEqual(timing.ease,'linear');
 await page.locator('header').getByRole('button',{name:'随手记',exact:true}).click();await page.getByRole('dialog').waitFor();await page.getByLabel('标题',{exact:true}).fill('动画验收记录');await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.getByRole('group',{name:'切换工作空间'}).getByRole('button',{name:'AI 工作区',exact:true}).click();await page.getByRole('navigation',{name:'AI 工作区导航'}).waitFor();assert.equal(await page.locator('.sidebar-brand').count(),0);
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.page-content')).opacity==='1');await page.locator('.space-switch-indicator').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));await page.screenshot({path:'test-results/reference-light.png',fullPage:true});
 const spaces=page.getByRole('group',{name:'切换工作空间'});await spaces.getByRole('button',{name:'个人工作区',exact:true}).click();await page.waitForTimeout(45);await spaces.getByRole('button',{name:'AI 工作区',exact:true}).click();await page.waitForTimeout(650);await page.getByRole('navigation',{name:'AI 工作区导航'}).waitFor();
 await page.locator('nav').getByRole('button',{name:'设置',exact:true}).click();await page.getByLabel('界面主题',{exact:true}).selectOption('dark');
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('main')).backgroundColor==='rgb(23, 24, 27)');assert.equal(await page.locator('.navigation').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(30, 32, 36)');
 await page.locator('nav').getByRole('button',{name:'AI 控制台',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.page-content').dataset.page==='console'&&getComputedStyle(document.querySelector('.page-content')).opacity==='1');assert.equal(await page.locator('.segmented button.active').first().evaluate(el=>getComputedStyle(el).color),'rgb(243, 244, 246)','深色选中项应保持银白文字对比');await page.screenshot({path:'test-results/reference-dark.png',fullPage:true});
 console.log('PASS: 单品牌、紧凑侧栏、中性灰白黄、A石墨黑、舒展非线性切换、弹窗与快速连续导航。');
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
