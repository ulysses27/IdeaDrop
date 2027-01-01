import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'ideadrop-ui-'));
await mkdir('test-results',{recursive:true});
async function launch(){const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;const glArgs=process.platform==='linux'?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]; // 无头 Linux 无 GPU，软件渲染才能建 WebGL 上下文（记忆空间）
const app=await electron.launch({args:[resolve('.'),...glArgs],executablePath:process.env.IDEADROP_PACKAGED_EXECUTABLE,env});const page=await app.firstWindow();page.setDefaultTimeout(12000);page.on('pageerror',e=>console.error('UI ERROR:',e.message));await page.screenshot({path:'test-results/startup.png'});await page.getByRole('heading',{name:'给想法一个落脚点。'}).waitFor();await page.context().setOffline(true);return {app,page};}
let {app,page}=await launch();
async function go(name){
 const ai=['AI 控制台','AI 工作区'].includes(name);
 await page.getByRole('group',{name:'切换工作空间'}).getByRole('button',{name:ai?'AI 工作区':'个人工作区',exact:true}).click();
 await page.waitForFunction(label=>Array.from(document.querySelectorAll('.space-switch button')).some(b=>b.textContent===label&&b.getAttribute('aria-pressed')==='true'),ai?'AI 工作区':'个人工作区');
 await page.locator('nav').getByRole('button',{name,exact:true}).click();
}
if(process.env.IDEADROP_PACKAGED_EXECUTABLE){
 const info=await app.evaluate(({app})=>({packaged:app.isPackaged,path:app.getAppPath()}));
 assert.equal(info.packaged,true,'必须测试独立打包程序，不能误测源码入口');
 assert.ok(!info.path.endsWith('ai-team-console'),'打包程序不能依赖工程目录');
 console.log('独立程序入口：'+info.path);
}
try{
 const onboard=page.getByRole('button',{name:'不再显示',exact:true});
 if(await onboard.count())await onboard.click(); // 第一阶段新手引导：先关闭再走主流程
 assert.equal(await page.locator('.item-card').count(),0);
 await page.locator('header').getByRole('button',{name:'随手记',exact:true}).click();
 await page.getByLabel('标题',{exact:true}).fill('真实窗口验收记录');
 await page.getByTestId('block-editor').waitFor();
 await page.locator('.block-editor .bn-editor').click();
 await page.keyboard.type('创建、保存、投放与返工，验证原文件和本地数据。');
 await page.waitForTimeout(400);
 await page.getByRole('button',{name:'保存内容'}).click();
 await page.getByRole('button',{name:'真实窗口验收记录',exact:true}).click();
 await page.locator('.detail').getByRole('button',{name:'交给 AI',exact:true}).click();
 await page.locator('.pet-target').filter({hasText:'DeepSeek'}).click();
 await page.getByRole('button',{name:'交给 1 个 AI'}).click();
 await page.locator('.run-card').first().click();
 await page.getByLabel('回传结果').fill('这是隔离测试数据，不写入用户正式数据目录。');
 await page.getByRole('button',{name:'保存回传'}).click();
 await page.getByLabel('审核意见').fill('补充可运行文件');
 await page.getByRole('button',{name:'要求返工',exact:true}).click();
 await page.keyboard.press('Control+b');
 await go('工作台');
 await page.screenshot({path:'test-results/home.png',fullPage:true});
 await page.waitForTimeout(500);
 const data=JSON.parse(await readFile(join(dir,'workbench.json'),'utf8'));
 assert.equal(data.runs.length,2);assert.equal(data.reviews.length,1);assert.equal(await page.evaluate(()=>localStorage.getItem('ideadrop.sidebar.collapsed')),'true');
 await app.evaluate(({app})=>app.exit(0)).catch(()=>{});({app,page}=await launch());
 await page.getByRole('button',{name:'真实窗口验收记录',exact:true}).waitFor();
 for(const name of ['待办','想法与笔记','项目','素材收件箱','AI 控制台','AI 工作区','日历与时间线','记忆空间','成就','设置']){await go(name);} await go('想法与笔记');await page.getByRole('button',{name:'真实窗口验收记录',exact:true}).click();await page.locator('.detail').getByRole('button',{name:'加入记忆',exact:true}).click();await go('记忆空间');await page.locator('.memory-scene canvas').waitFor();await page.getByRole('button',{name:'视图选项',exact:true}).click();await page.getByRole('menuitemradio',{name:'记忆树',exact:true}).click();await page.getByRole('button',{name:'视图选项',exact:true}).click();await page.getByRole('menuitemradio',{name:'记忆球',exact:true}).click();await page.screenshot({path:'test-results/memory.png'});console.log('PASS: 离线全部页面与记忆三种视图；空白启动、创建、投放、结果回收、返工、导航持久化和重启恢复。测试目录：'+dir);
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}



