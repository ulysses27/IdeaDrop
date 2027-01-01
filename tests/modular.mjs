import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'ideadrop-modules-'));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
await mkdir('test-results',{recursive:true});
const errors=[];
async function launch(){const app=await electron.launch({args:[resolve('.')],executablePath:process.env.IDEADROP_PACKAGED_EXECUTABLE,env});const page=await app.firstWindow();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));await page.locator('h1').waitFor();{const ob=page.getByRole('button',{name:'不再显示',exact:true});if(await ob.count())await ob.click();} /* 第一阶段新手引导：先关闭再走流程 */await page.context().setOffline(true);return{app,page};}
let {app,page}=await launch();
const switchTo=async(name)=>{await page.getByRole('group',{name:'切换工作空间'}).getByRole('button',{name,exact:true}).click();await page.waitForFunction(name=>Array.from(document.querySelectorAll('.space-switch button')).some(b=>b.textContent===name&&b.getAttribute('aria-pressed')==='true'),name);await page.waitForFunction(()=>getComputedStyle(document.querySelector('.page-content')).opacity==='1');};
try{
 await switchTo('AI 工作区');
 assert.equal(await page.locator('.bento-card').count(),6);
 const codex=page.locator('[data-module-id="ai-a"]');
 await page.getByLabel('Codex 模块草稿').fill('长按重排时，这份草稿必须保留。\n'.repeat(20));
 await page.evaluate(()=>{const card=document.querySelector('[data-module-id="ai-a"]');window.__originalModule=card;const area=card.querySelector('textarea');area.scrollTop=80;const frame=document.createElement('iframe');frame.title='隔离验收嵌入页';frame.srcdoc='<p>状态连续性测试</p>';window.__frameLoads=0;frame.onload=()=>window.__frameLoads++;card.querySelector('.module-body').append(frame);window.__originalFrame=frame;window.__originalParent=frame.parentNode;window.__ticks=0;window.__stream=setInterval(()=>{window.__ticks++;if(frame.contentDocument?.body)frame.contentDocument.body.dataset.tick=String(window.__ticks);},20);});
 await page.waitForFunction(()=>window.__frameLoads===1&&window.__ticks>0);
 await codex.focus();await page.keyboard.press('Space');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('Space');
 await page.waitForFunction(()=>document.querySelector('[data-module-id="ai-a"]').dataset.order==='2');
 assert.equal(await page.evaluate(()=>window.__originalModule===document.querySelector('[data-module-id="ai-a"]')&&window.__originalFrame.parentNode===window.__originalParent&&window.__frameLoads===1&&window.__ticks>0),true);
 assert.ok((await page.getByLabel('Codex 模块草稿').inputValue()).includes('必须保留'));assert.equal(await page.getByLabel('Codex 模块草稿').evaluate(el=>el.scrollTop),80);
 const order=await page.locator('.bento-card').evaluateAll(nodes=>nodes.sort((a,b)=>Number(a.dataset.order)-Number(b.dataset.order)).map(n=>n.dataset.moduleId));
 assert.deepEqual(order.slice(0,3),['ai-b','ai-c','ai-a']);
 await switchTo('个人工作区');await switchTo('AI 工作区');await page.waitForFunction(()=>getComputedStyle(document.querySelector('.page-content')).opacity==='1');
 assert.equal(await page.evaluate(()=>window.__originalModule===document.querySelector('[data-module-id="ai-a"]')&&window.__frameLoads===1),true);
 // 长按与鼠标插入；输入控件点击不触发。
 await page.getByLabel('Codex 模块草稿').click();assert.equal(await page.locator('.is-dragging').count(),0);
 let handle=await page.locator('[data-module-id="ai-b"] .module-heading').boundingBox();
 await page.mouse.move(handle.x+35,handle.y+20);await page.mouse.down();await page.waitForTimeout(150);assert.equal(await page.locator('.is-dragging').count(),0);await page.mouse.up();
 await page.evaluate(()=>{window.__rafSamples=[];window.__longTasks=[];let last=0;const tick=t=>{if(document.body.classList.contains('bento-dragging')&&last)window.__rafSamples.push(t-last);last=t;window.__perfFrame=requestAnimationFrame(tick);};window.__perfFrame=requestAnimationFrame(tick);window.__perfObserver=new PerformanceObserver(list=>window.__longTasks.push(...list.getEntries().map(e=>e.duration)));window.__perfObserver.observe({type:'longtask',buffered:false});});await page.mouse.down();await page.locator('.is-dragging').waitFor({timeout:1500});assert.equal(await page.locator('.is-dragging').count(),1);let target=await codex.boundingBox();await page.mouse.move(target.x+target.width/2,target.y+20,{steps:8});await page.mouse.up();
 await page.waitForFunction(()=>!document.querySelector('.is-dragging,.is-settling'));const perf=await page.evaluate(()=>{cancelAnimationFrame(window.__perfFrame);window.__perfObserver.disconnect();return {frames:window.__rafSamples,longTasks:window.__longTasks};});console.log('拖动性能采样：'+JSON.stringify({samples:perf.frames.length,averageMs:perf.frames.reduce((a,b)=>a+b,0)/Math.max(1,perf.frames.length),longTasks:perf.longTasks}));
 assert.equal(await page.evaluate(()=>window.__originalModule===document.querySelector('[data-module-id="ai-a"]')&&window.__frameLoads===1),true);
 
 // 触屏长按阈值与拖动取消（CDP触屏事件，非人工真机验收）。
 await page.locator('[data-module-id="ai-c"] .module-heading').scrollIntoViewIfNeeded();const touchRect=await page.locator('[data-module-id="ai-c"] .module-heading').boundingBox();
 const cdp=await page.context().newCDPSession(page);const point={x:touchRect.x+30,y:touchRect.y+20};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await page.waitForTimeout(220);assert.equal(await page.locator('.is-dragging').count(),0);await page.waitForTimeout(240);assert.equal(await page.locator('.is-dragging').count(),1);await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await page.waitForFunction(()=>!document.querySelector('.is-dragging,.is-settling'));
 // 网格外落点不能改变布局。
 const beforeInvalid=await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('ideadrop.layout.v1')).items));const invalidHandle=await page.locator('[data-module-id="ai-c"] .module-heading').boundingBox();await page.mouse.move(invalidHandle.x+30,invalidHandle.y+20);await page.mouse.down();await page.waitForTimeout(370);await page.mouse.move(3,200,{steps:4});await page.mouse.up();await page.waitForTimeout(450);assert.equal(await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('ideadrop.layout.v1')).items)),beforeInvalid);

 // 菜单调尺寸，保持原始模块及输入。
 await codex.getByRole('button',{name:'Codex 模块菜单',exact:true}).click();await page.getByLabel('Codex 尺寸',{exact:true}).selectOption('2x1');
 await page.waitForFunction(()=>document.querySelector('[data-module-id="ai-a"]').dataset.size==='2x1');
 assert.equal(await page.evaluate(()=>window.__originalFrame===document.querySelector('[data-module-id="ai-a"] iframe')&&window.__frameLoads===1),true);
 // 折叠全过程采样图标中心。
 const geometry=await page.evaluate(async()=>{const nav=document.querySelector('.modular-sidebar'),icon=nav.querySelector('.sidebar-icon');const values=[];const begin=performance.now(),duration=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--motion-sidebar'))*1000+80;nav.querySelector('[aria-label="折叠侧边栏"]').click();while(performance.now()-begin<duration){await new Promise(requestAnimationFrame);const r=icon.getBoundingClientRect();values.push(r.x+r.width/2);}return {values,width:nav.getBoundingClientRect().width,itemWidth:nav.querySelector('.sidebar-item').getBoundingClientRect().width};});
 assert.ok(Math.abs(geometry.width-64)<1);assert.ok(Math.abs(geometry.itemWidth-40)<.5,'折叠高亮块应为40像素');assert.ok(geometry.values.every(x=>Math.abs(x-32)<1),'图标在折叠全过程应保持x=32');
 await page.locator('.modular-sidebar .sidebar-item').first().hover();await page.getByRole('tooltip').waitFor();
 await page.keyboard.press('Control+b');await page.waitForFunction(()=>document.querySelector('.modular-sidebar').getBoundingClientRect().width>239);
 await page.screenshot({path:'test-results/modular-light.png',fullPage:true});
 await page.locator('.modular-sidebar').getByRole('button',{name:'设置',exact:true}).click();await page.getByLabel('界面主题',{exact:true}).selectOption('dark');await switchTo('个人工作区');await switchTo('AI 工作区');await page.waitForFunction(()=>getComputedStyle(document.querySelector('.page-content')).opacity==='1');
 await page.locator('.modular-sidebar').getByRole('button',{name:'AI 控制台',exact:true}).click();await page.locator('.bento-grid').waitFor();await page.screenshot({path:'test-results/modular-dark.png',fullPage:true});
 // 断点与抽屉不重新挂载模块。
 await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setSize(700,800);});
 await page.waitForFunction(()=>innerWidth<768);await page.getByRole('button',{name:'打开侧边栏',exact:true}).click();await page.getByRole('button',{name:'关闭侧边栏遮罩',exact:true}).waitFor();await page.keyboard.press('Escape');
 assert.equal(await page.locator('.bento-grid').getAttribute('data-columns'),'1');
 assert.equal(await page.evaluate(()=>window.__originalModule===document.querySelector('[data-module-id="ai-a"]')&&window.__frameLoads===1),true);
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1440,960));
 await page.waitForTimeout(500);const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ideadrop.layout.v1')));assert.equal(saved.items.find(i=>i.id==='ai-a').size,'2x1');
 await page.evaluate(()=>clearInterval(window.__stream));await app.evaluate(({app})=>app.exit(0)).catch(()=>{});({app,page}=await launch());
 await page.getByLabel('Codex 模块草稿').waitFor();assert.ok((await page.getByLabel('Codex 模块草稿').inputValue()).includes('必须保留'));assert.equal(await page.locator('[data-module-id="ai-a"]').getAttribute('data-size'),'2x1');
 assert.deepEqual(errors,[]);
 console.log('PASS: 六模块、键盘/鼠标插入、长按阈值、草稿/DOM/嵌入页连续性、尺寸、折叠零位移、tooltip、主题、移动抽屉和重启。');
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
