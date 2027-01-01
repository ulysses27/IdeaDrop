import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'ideadrop-spaces-'));
await mkdir('test-results',{recursive:true});
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
async function launch(){const app=await electron.launch({args:[resolve('.')],executablePath:process.env.IDEADROP_PACKAGED_EXECUTABLE,env});const page=await app.firstWindow();page.setDefaultTimeout(10000);await page.locator('h1').waitFor();{const ob=page.getByRole('button',{name:'不再显示',exact:true});if(await ob.count())await ob.click();} /* 第一阶段新手引导：先关闭再走流程 */await page.context().setOffline(true);return {app,page};}
let {app,page}=await launch();
try{
 const toggle=page.getByRole('group',{name:'切换工作空间'});
 await toggle.getByRole('button',{name:'个人工作区',exact:true}).waitFor();
 await page.getByRole('navigation',{name:'个人工作区导航'}).getByRole('button',{name:'想法与笔记',exact:true}).click();
 await toggle.getByRole('button',{name:'AI 工作区',exact:true}).click();
 await page.getByRole('navigation',{name:'AI 工作区导航'}).waitFor();
 assert.equal(await page.getByRole('navigation',{name:'AI 工作区导航'}).getByRole('button',{name:'日历与时间线',exact:true}).count(),0);
 await page.getByRole('heading',{name:'AI 工作区',exact:true}).waitFor();
 await page.getByRole('heading',{name:'AI 成员与窗口',exact:true}).waitFor();
 const box=await toggle.boundingBox(),viewport=page.viewportSize()||await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
 assert.ok(Math.abs(box.x+box.width/2-viewport.width/2)<3,'空间切换应在窗口顶部中央');
 const colors=await page.evaluate(()=>({side:getComputedStyle(document.querySelector('.navigation')).backgroundColor,main:getComputedStyle(document.querySelector('main')).backgroundColor}));
 assert.notEqual(colors.side,colors.main,'侧栏与主区域应有颜色区别');
 await page.locator('.page-content').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));await page.screenshot({path:'test-results/ai-space.png'});
 await toggle.getByRole('button',{name:'个人工作区',exact:true}).click();
 await page.getByRole('heading',{name:'想法与笔记',exact:true}).waitFor();
 await page.locator('.page-content').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));await page.screenshot({path:'test-results/personal-space.png'});
 await toggle.getByRole('button',{name:'AI 工作区',exact:true}).click();
 await page.getByRole('navigation',{name:'AI 工作区导航'}).waitFor();await page.getByRole('status').filter({hasText:'已保存在本机'}).waitFor();
 await app.evaluate(({app})=>app.exit(0)).catch(()=>{});
 ({app,page}=await launch());
 await page.getByRole('navigation',{name:'AI 工作区导航'}).waitFor();
 await page.getByRole('group',{name:'切换工作空间'}).getByRole('button',{name:'个人工作区',exact:true}).click();
 await page.getByRole('heading',{name:'想法与笔记',exact:true}).waitFor();
 console.log('PASS: 顶部居中双空间、独立侧栏、色差、个人页面恢复、离线与重启恢复。');
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
