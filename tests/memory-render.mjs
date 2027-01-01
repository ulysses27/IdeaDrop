import {_electron as electron} from 'playwright';
import {mkdtemp,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {createState} from '../src/domain.mjs';
const dir=await mkdtemp(join(tmpdir(),'ideadrop-memory-render-')),state=createState();state.settings.spacePages.personal='memory';state.settings.pet=false;
await writeFile(join(dir,'workbench.json'),JSON.stringify(state));await mkdir('test-results',{recursive:true});
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.'),...(process.platform==='linux'?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[])],executablePath:process.env.IDEADROP_PACKAGED_EXECUTABLE,env});
try{
 const page=await app.firstWindow();page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.getByRole('heading',{name:'记忆空间',exact:true}).waitFor();{const ob=page.getByRole('button',{name:'不再显示',exact:true});if(await ob.count())await ob.click();} /* 第一阶段新手引导：先关闭再走流程 */
 await page.getByRole('heading',{name:'为生活留一个坐标'}).waitFor();
 const centered=await page.locator('.memory-empty h2').evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest('.memory-scene').getBoundingClientRect();return Math.abs((a.left+a.right-b.left-b.right)/2);});assert.ok(centered<1,'空状态需相对画布居中');
 const aligned=await page.locator('.memory-search').evaluate(el=>{const a=el.querySelector('svg').getBoundingClientRect(),b=el.querySelector('input').getBoundingClientRect();return Math.abs((a.top+a.bottom-b.top-b.bottom)/2);});assert.ok(aligned<1,'搜索图标与输入框垂直居中');
 await page.screenshot({path:'test-results/memory-empty.png',fullPage:true});
 const setData=async(count)=>{await page.evaluate(async count=>{const s=await window.desktop.load();s.items=Array.from({length:count},(_,i)=>({id:'test-'+i,title:'隔离验收记忆 '+(i+1),kind:i%5===0?'todo':'note',memory:true,created:'2026-10-01T12:00:00Z',memoryDate:`${2024+Math.floor(i%24/12)}-${String(i%12+1).padStart(2,'0')}-15`,tags:['生活','学习','创作','旅行'][i%4]}));s.relations=count>2?s.items.slice(1).map((n,i)=>({id:'r'+i,from:s.items[i].id,to:n.id,label:'参考'})):[];await window.desktop.save(s);},count);await page.reload();await page.getByRole('heading',{name:'记忆空间',exact:true}).waitFor();await page.locator('.memory-scene canvas').waitFor();};
 for(const count of [1,2]){await setData(count);assert.equal(await page.locator('.memory-ledger-item').count(),count);assert.equal(await page.locator('.memory-empty').count(),0);if(count===1){await page.waitForTimeout(950);const canvas=page.locator('.memory-scene canvas');const box=await canvas.boundingBox();await canvas.click({position:{x:box.width/2,y:box.height/2}});await page.getByRole('complementary',{name:'记忆详情'}).getByRole('heading',{name:'隔离验收记忆 1',exact:true}).waitFor();}}
 await setData(500);const canvas=await page.locator('.memory-scene canvas').elementHandle();
 for(const [mode,label]of [['sphere','记忆球'],['tree','记忆树'],['universe','时间宇宙']]){
  await page.getByRole('button',{name:'视图选项',exact:true}).click();await page.getByRole('menuitemradio',{name:label,exact:true}).click();await page.waitForFunction(mode=>document.querySelector('.memory-scene canvas').dataset.mode===mode,mode);
  assert.equal(await page.evaluate(el=>el===document.querySelector('.memory-scene canvas'),canvas),true);
  await page.waitForTimeout(950);await page.locator('.memory-stage-layout').screenshot({path:'test-results/memory-'+mode+'-500.png'});
 }
 const sample=page.evaluate(()=>new Promise(resolve=>{const values=[];let last=performance.now();function tick(t){values.push(t-last);last=t;if(values.length<90)requestAnimationFrame(tick);else{const sorted=values.slice(5).sort((a,b)=>a-b);resolve({mean:sorted.reduce((a,b)=>a+b,0)/sorted.length,p95:sorted[Math.floor(sorted.length*.95)],samples:sorted.length,devicePixelRatio});}}requestAnimationFrame(tick);}));
 await page.getByRole('button',{name:'视图选项',exact:true}).click();await page.getByRole('menuitemradio',{name:'记忆球',exact:true}).click();
 const frames=await sample;await writeFile('test-results/memory-performance.json',JSON.stringify({nodes:500,links:499,kind:'切换期间页面 requestAnimationFrame 间隔，不代表所有设备 GPU 帧率保证',frames,gpu:await app.evaluate(({app})=>app.getGPUFeatureStatus())},null,2));
 await page.emulateMedia({reducedMotion:'reduce'});await page.getByRole('button',{name:'视图选项',exact:true}).click();await page.waitForFunction(()=>Array.from(document.querySelectorAll('.memory-options-panel button')).some(b=>b.textContent.includes('缓慢旋转')&&b.disabled));assert.equal(await page.getByRole('menuitem',{name:'缓慢旋转',exact:true}).isDisabled(),true);await page.keyboard.press('Escape');
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(1.5));await page.waitForTimeout(350);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(1));
 await page.addInitScript(()=>{if(localStorage.getItem('memory-test-no-webgl')==='true'){const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return String(type).includes('webgl')?null:original.call(this,type,...args);};}});
 await page.evaluate(()=>localStorage.setItem('memory-test-no-webgl','true'));await page.reload();await page.getByRole('heading',{name:'当前无法显示三维画面'}).waitFor();assert.equal(await page.locator('.memory-ledger-item').count(),500);await page.getByRole('button',{name:'选择记忆：隔离验收记忆 1',exact:true}).click();await page.getByRole('complementary',{name:'记忆详情'}).getByRole('heading',{name:'隔离验收记忆 1',exact:true}).waitFor();
 assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: 空/单/双条目、居中、500节点同画布三投影、缩放、减少动态、WebGL失败可读；帧间隔 '+JSON.stringify(frames));
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
