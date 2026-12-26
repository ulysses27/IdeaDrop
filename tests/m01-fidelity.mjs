import {chromium} from 'playwright';
import {spring} from 'framer-motion';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'no-preference'});
await context.addInitScript(()=>localStorage.setItem('ideadrop.sidebar.collapsed','false'));
const page=await context.newPage();
try{
 await page.goto('http://127.0.0.1:5177/');await page.getByRole('heading',{name:'给想法一个落脚点。'}).waitFor();
 const trace=await page.evaluate(async()=>{
  const nav=document.querySelector('[aria-label="个人工作区导航"]'),origin=nav.querySelector('.sidebar-active').getBoundingClientRect().y;
  nav.querySelector('[aria-label="设置"]').click();const start=performance.now(),points=[];
  await new Promise(resolve=>{function tick(now){points.push({ms:now-start,y:nav.querySelector('.sidebar-active').getBoundingClientRect().y-origin});if(now-start<1000)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});return points;
 });
 let best={rmse:Infinity,lag:0};
 for(let lag=0;lag<=50;lag++){
  const generator=spring({keyframes:[0,1000],stiffness:300,damping:34,restDelta:.5});
  const points=trace.filter(p=>p.ms<550),rmse=Math.sqrt(points.reduce((sum,p)=>sum+(p.y-generator.next(Math.max(0,p.ms-lag)).value/1000*336)**2,0)/points.length);
  if(rmse<best.rmse)best={rmse,lag};
 }
 assert.ok(best.rmse<2,'原生共享布局轨迹与观察计算器应一致，误差='+best.rmse);
 await mkdir('test-results',{recursive:true});await writeFile('test-results/m01-fidelity.json',JSON.stringify({best,trace},null,2));
 console.log('PASS 原生M01与同引擎观察对照：',best);
}finally{await browser.close();}
