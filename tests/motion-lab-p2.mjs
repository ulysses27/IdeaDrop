import {chromium} from 'playwright';
import {spring} from 'framer-motion';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {defaultMotion,storageKey} from '../src/motion-lab/plans.ts';
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({viewport:{width:1540,height:1100},reducedMotion:'no-preference',acceptDownloads:true});
let page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const url='http://127.0.0.1:5177/motion-lab.html#view=lab';
const time=async lane=>parseFloat(await page.locator(`[data-time-lane="${lane}"]`).innerText());
const top=async lane=>(await page.locator(`[data-lane="${lane}"] .sidebar-active`).boundingBox()).y;
const stopped=async()=>page.locator('[data-running="false"]').waitFor();
const slider=async(name,value)=>page.getByRole('slider',{name}).evaluate((el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(v));el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},value);
try{
 await page.goto(url);await page.getByRole('heading',{name:'M01 · 侧栏选中块滑动'}).waitFor();
 assert.equal(await page.evaluate(()=>typeof window.desktop),'undefined');
 await page.getByLabel('松开滑块自动重播（合并为最后一次请求）').uncheck();
 await page.getByRole('button',{name:'高级设置',exact:true}).click();await page.getByRole('button',{name:'单测阻尼',exact:true}).click();assert.equal(await page.getByRole('slider',{name:'弹簧刚度'}).isDisabled(),true);await page.getByRole('button',{name:'自由调整',exact:true}).click();
 assert.equal(await page.locator('[data-lane="A"] .sidebar-item').count(),9);assert.equal(await page.locator('[data-lane="B"] .sidebar-item').count(),9);
 // 确认倍率改变时钟推进，暂停稳定，前后步进确定性回看。
 await page.getByLabel('预览播放倍率').selectOption('0.1');await page.getByRole('button',{name:'同时重播A/B',exact:true}).click();await page.waitForTimeout(250);await page.getByRole('button',{name:'暂停',exact:true}).click();
 const slow=await time('B'),y0=await top('B');await page.waitForTimeout(150);assert.equal(await time('B'),slow);assert.ok(Math.abs(await top('B')-y0)<.01);
 assert.equal(await time('A'),slow);assert.ok(slow<60&&slow>0);
 await page.getByRole('button',{name:'前进一帧'}).click();assert.ok(Math.abs(await time('B')-slow-16.667)<.2);assert.notEqual(await top('B'),y0);
 await page.getByRole('button',{name:'后退一帧'}).click();assert.ok(Math.abs(await top('B')-y0)<.1);
 await page.getByLabel('预览播放倍率').selectOption('2');await page.getByRole('button',{name:'同时重播A/B',exact:true}).click();await page.waitForTimeout(200);await page.getByRole('button',{name:'暂停',exact:true}).click();assert.ok(await time('B')>slow*5);
 await page.getByLabel('预览播放倍率').selectOption('1');
 for(const rate of ['0.25','0.5','0.75','1.25','1.5']){await page.getByLabel('预览播放倍率').selectOption(rate);await page.getByRole('button',{name:'同时重播A/B',exact:true}).click();await page.waitForTimeout(160);await page.getByRole('button',{name:'暂停',exact:true}).click();assert.ok(await time('B')>60*Number(rate)&&await time('B')<300*Number(rate),'倍率'+rate+'应推进对应逻辑时间');}
 await page.getByLabel('预览播放倍率').selectOption('1');
 // 使用同一引擎投影轨迹，手工逻辑时间步进与公开spring计算结果一致。
 await page.getByRole('button',{name:'同时重播A/B',exact:true}).click();await page.getByRole('button',{name:'暂停',exact:true}).click();
 await page.getByRole('button',{name:'前进一帧'}).click();
 const t=await time('B');const generator=spring({keyframes:[0,1000],stiffness:300,damping:34,restDelta:.5});
 const expected=(generator.next(t).value/1000-1)*336;
 const offset=await page.locator('[data-lane="B"] .sidebar-active').evaluate(el=>new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
 assert.ok(Math.abs(offset-expected)<.2,'实际选中块必须服从同引擎轨迹');
 // B独立编辑与可选真实时长，A保持原默认。
 await page.getByLabel('运动模式').selectOption('duration');await slider('真实时长',1000);
 await page.getByRole('button',{name:'同时重播A/B',exact:true}).click();await page.getByRole('button',{name:'暂停',exact:true}).click();
 assert.match(await page.locator('[data-time-lane="B"]').innerText(),/1000 ms/);
 assert.ok(await page.locator('.lab-differences').getByText('stiffness',{exact:true}).count());
 await page.getByLabel('方案名称').fill('千毫秒实验');await page.getByRole('button',{name:'保存当前B方案'}).click();
 let saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storageKey);assert.equal(saved.length,1);assert.equal(saved[0].motion.durationMs,1000);assert.deepEqual(saved[0].status,'experimental');
 assert.equal(await page.evaluate(()=>localStorage.getItem('ideadrop.browser.data.v1')),null);
 await page.getByRole('button',{name:'复制方案',exact:true}).click();saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storageKey);assert.equal(saved.length,2);assert.notEqual(saved[0].id,saved[1].id);
 await page.getByRole('button',{name:'删除方案',exact:true}).click();saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storageKey);assert.equal(saved.length,1);
 await page.close();page=await context.newPage();await page.goto(url);assert.equal(await page.getByLabel('载入B方案').locator('option').count(),2);
 await page.getByLabel('载入B方案').selectOption(saved[0].id);assert.equal(await page.getByRole('slider',{name:'真实时长'}).inputValue(),'1000');
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'导出当前参数文件'}).click();const file=await download;const exported=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(exported.motion.durationMs,1000);
 exported.id='imported-'+exported.id;exported.name='导入试验';
 await page.getByLabel('选择参数文件（JSON）').setInputFiles({name:'plan.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});await page.getByText('导入成功，未改变A/B参数；请选择方案载入').waitFor();
 await page.getByLabel('选择参数文件（JSON）').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...exported,schemaVersion:99}))});await page.getByRole('alert').filter({hasText:'不兼容'}).waitFor();
 assert.equal((await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storageKey)).length,2);
 await page.getByRole('button',{name:'交换A/B',exact:true}).click();await page.getByRole('button',{name:'调整A',exact:true}).click();assert.equal(await page.getByLabel('运动模式').inputValue(),'duration');
 await page.getByRole('button',{name:'恢复A默认',exact:true}).click();await page.getByRole('button',{name:'高级设置',exact:true}).click();assert.equal(await page.getByRole('slider',{name:'弹簧刚度'}).inputValue(),'300');
 // 分别重播，另一侧逻辑时间保持不动；同时播放仍共用时间起点。
 await page.getByLabel('预览播放倍率').selectOption('2.5');await page.getByRole('button',{name:'同时重播A/B',exact:true}).click();await stopped();
 const oldA=await time('A');await page.getByRole('button',{name:'重播B',exact:true}).click();await page.waitForTimeout(100);assert.equal(await time('A'),oldA);await stopped();
 const oldB=await time('B');await page.getByRole('button',{name:'重播A',exact:true}).click();await page.waitForTimeout(100);assert.equal(await time('B'),oldB);await stopped();
 for(const mode of ['抽象效果预览','简化组件预览','真实组件预览']){await page.getByRole('button',{name:mode,exact:true}).click();assert.equal(await page.locator('.sidebar-active').count(),2);}
 await page.getByRole('button',{name:'调整B',exact:true}).click();await page.getByLabel('M01常用手感',{exact:true}).selectOption('1');await page.getByLabel('预览播放倍率').selectOption('0.5');await page.getByRole('button',{name:'同时重播A/B',exact:true}).click();await page.waitForTimeout(220);await page.getByRole('button',{name:'暂停',exact:true}).click();
 assert.ok(Math.abs(await top('A')-await top('B'))>10,'同步同速不同参数应有实际位置差异');
 // 保留P1-1.5松手触发，连续输入不创建大量动画。
 await page.getByLabel('预览播放倍率').selectOption('2.5');await page.getByLabel('松开滑块自动重播（合并为最后一次请求）').check();
 const run=Number(await page.locator('[data-run-id]').getAttribute('data-run-id')),box=await page.getByRole('slider',{name:'弹簧刚度'}).boundingBox();
 await page.mouse.move(box.x+box.width*.3,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width*.65,box.y+box.height/2,{steps:12});assert.equal(Number(await page.locator('[data-run-id]').getAttribute('data-run-id')),run);await page.mouse.up();await page.waitForFunction(n=>Number(document.querySelector('[data-run-id]').dataset.runId)>n,run);await stopped();
 await page.getByLabel('预览播放倍率').selectOption('0.5');await page.getByRole('button',{name:'同时重播A/B',exact:true}).click();await page.waitForTimeout(200);await page.getByRole('button',{name:'暂停',exact:true}).click();
 await mkdir('test-results',{recursive:true});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'test-results/motion-lab-p2.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(errors.length,0,errors.join('\n'));await writeFile('test-results/motion-lab-p2-result.json',JSON.stringify({passed:true,slowTime:slow,exported},null,2));
 console.log('PASS P1-2：真实时钟倍率、暂停/前后步、时长、A/B独立/同步/交换、方案CRUD与重开、JSON和错误拒绝、三预览、隔离及窄屏。');
}finally{await browser.close();}
