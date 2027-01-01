// 时间线组合版截图验收：xvfb-run -a node scripts/timeline-verify.mjs [pass1|pass2]
// TL_THEME=dark 截深色。种子：近 170 天确定性伪随机活跃 + 近几天多类型事件。
import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createState,today,addDays} from '../src/domain.mjs';
const pass=process.argv[2]||'pass1';
const shots=resolve('../ideadrop-review/timeline-landing');await mkdir(shots,{recursive:true});
const dir=await mkdtemp(join(tmpdir(),'ideadrop-tl-'));
const s=createState(),now=new Date().toISOString(),T=today();
s.settings.onboarded=true;s.settings.lastBackupAt=now;s.settings.island=false;s.settings.pet=false;
if(process.env.TL_THEME)s.settings.theme=process.env.TL_THEME;
const at=(d,h,m=0)=>`${d}T${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:00`;
s.items.push(
 {id:'t1',kind:'todo',title:'交季度报告',body:'',tags:'工作',date:T,priority:'重要',subtasks:'',repeat:'无',done:true,completedAt:at(T,9,42),created:now,updated:now},
 {id:'t2',kind:'todo',title:'整理本周想法',body:'',tags:'',date:T,priority:'普通',subtasks:'',repeat:'无',done:false,created:now,updated:now},
 {id:'t3',kind:'todo',title:'订广州酒店',body:'',tags:'',date:addDays(T,-1),priority:'普通',subtasks:'',repeat:'无',done:true,completedAt:at(addDays(T,-1),15,2),created:now,updated:now},
 {id:'n1',kind:'note',title:'复盘笔记',body:'正文',tags:'复盘',date:addDays(T,-1),memory:true,created:at(addDays(T,-1),16,31),updated:now},
 {id:'n2',kind:'note',title:'去年的今天：第一次跑通工作台',body:'',tags:'',memory:true,memoryDate:addDays(T,-365),created:at(addDays(T,-365),20,0),updated:now},
);
s.focus.push({id:'f1',taskId:'t1',date:at(T,9,40),seconds:5700});
let seq=0;const ev=(type,title,date,sourceId)=>s.events.push({id:'e'+(++seq),type,title,date,sourceId});
// 近几天多类型
ev('todo','完成：交季度报告',at(T,9,42),'t1');
ev('focus','完成专注 95 分钟',at(T,9,40),'t1');
ev('dispatch','交给 AI：整理本周想法',at(T,10,5),'t2');
ev('review','审核通过：周报草稿',at(T,11,20),'t2');
ev('achievement','达成成就：三日长明',at(T,14,3));
ev('achievement','达成成就：专注的开始',at(addDays(T,-1),16,31));
ev('todo','完成：订广州酒店',at(addDays(T,-1),15,2),'t3');
ev('review-note','保存每日复盘',at(addDays(T,-1),21,30),'n1');
ev('dispatch','交给 AI：分镜脚本润色',at(addDays(T,-3),10,12),'t2');
ev('flowback','结果回流（存为笔记）：分镜脚本润色',at(addDays(T,-3),10,40),'t2');
ev('project','项目完成归档：IdeaDrop 0.7',at(addDays(T,-3),18,5));
ev('ai-answer','AI 回答存为想法：热力图配色',at(addDays(T,-3),19,22),'t2');
// 历史活跃：确定性伪随机，越近越密；跳过 -2 天留一个空日给空状态验收
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
for(let back=4;back<=175;back++){
 const d=addDays(T,-back),density=back<30?.85:back<90?.6:.4;
 if(rnd()>density)continue;
 const n=1+Math.floor(rnd()*rnd()*9);
 for(let i=0;i<n;i++)ev(['todo','focus','dispatch','review'][Math.floor(rnd()*4)],
  ['完成：日常待办','完成专注 25 分钟','交给 AI：资料整理','审核通过：草稿'][Math.floor(rnd()*4)],at(d,9+i,Math.floor(rnd()*50)),'t2');
}
await writeFile(join(dir,'workbench.json'),JSON.stringify(s,null,2));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.'),'--enable-unsafe-swiftshader','--use-angle=swiftshader'],env});
const page=await app.firstWindow();page.setDefaultTimeout(20000);
page.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));
const shot=async n=>{await page.screenshot({path:join(shots,n)});console.log('SHOT',n);};
try{
 await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
 await page.waitForTimeout(1000);
 await page.getByRole('button',{name:/日历与时间线/}).first().click();
 await page.waitForTimeout(1800);
 await shot(`${pass}-01-calendar-page.png`);
 const info=await page.evaluate(()=>({
  cells:document.querySelectorAll('.tl-cell').length,
  future:document.querySelectorAll('.tl-cell.is-future').length,
  todayCell:document.querySelector('.tl-cell.is-today')?.getAttribute('aria-label'),
  selected:document.querySelector('.tl-cell.is-selected')?.getAttribute('aria-label'),
  sum:[...document.querySelectorAll('.tl-sum-card')].map(e=>e.textContent.trim()),
  groups:document.querySelectorAll('.tl-group').length,
  selectedGroup:document.querySelector('.tl-group.is-selected .tl-day')?.textContent,
  past:document.querySelector('.tl-past')?.textContent.trim().slice(0,60),
  lv4bg:getComputedStyle(document.querySelector('.tl-cell.lv4')||document.body).backgroundColor,
 }));
 console.log('INFO',JSON.stringify(info));
 const panel=page.locator('.tl-panel');
 await panel.screenshot({path:join(shots,`${pass}-02-panel.png`)});console.log('SHOT panel');
 // 点 3 天前的热力格（多类型日）→ 日历同步 + 时间轴滚到该组
 const target=addDays(T,-3);
 await page.locator(`.tl-cell[aria-label^="${target}"]`).click();
 await page.waitForTimeout(1200);
 console.log('AFTER-HEAT-CLICK',JSON.stringify(await page.evaluate(()=>({
  selected:document.querySelector('.tl-cell.is-selected')?.getAttribute('aria-label'),
  calSelected:document.querySelector('.calendar-page .gc-selected')?.getAttribute('data-date'),
  group:document.querySelector('.tl-group.is-selected .tl-day')?.textContent,
  sum:[...document.querySelectorAll('.tl-sum-card')].map(e=>e.textContent.trim()),
  scrollTop:document.querySelector('.tl-scroll')?.scrollTop,
 }))));
 await shot(`${pass}-03-heat-selected.png`);
 // 点 2 天前空日 → 空状态
 const emptyDay=addDays(T,-2);
 await page.locator(`.tl-cell[aria-label^="${emptyDay}"]`).click();
 await page.waitForTimeout(900);
 console.log('EMPTY-DAY',JSON.stringify(await page.evaluate(()=>({
  empty:document.querySelector('.tl-day-empty')?.textContent.trim(),
  calSelected:document.querySelector('.calendar-page .gc-selected')?.getAttribute('data-date'),
 }))));
 await shot(`${pass}-04-empty-day.png`);
 console.log('DONE',pass);
}catch(e){console.log('FAIL',String(e.message||e).slice(0,400));await shot(`${pass}-fail.png`).catch(()=>{});}
await Promise.race([app.close().catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);process.exit(0);
