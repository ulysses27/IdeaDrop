// 左栏导航整改阶段1截图验收：xvfb-run -a node scripts/nav-fix-stage1-verify.mjs [pass1|pass2]
import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createState,today,addDays} from '../src/domain.mjs';
const pass=process.argv[2]||'pass1';
const shots=resolve('../ideadrop-review/nav-fix/stage1');await mkdir(shots,{recursive:true});
const dir=await mkdtemp(join(tmpdir(),'ideadrop-nav1-'));
const s=createState(),now=new Date().toISOString();
// 旧布局种子：专注在最后、无版本号，验证一次迁移后专注进首屏且其余顺序保留
s.settings.widgets=['tasks','calendar','recent','favorites','focus'];delete s.settings.homeLayoutVersion;
s.settings.onboarded=true;s.settings.lastBackupAt=now;s.settings.island=false;s.settings.pet=false;
s.projects.push(
 {id:'p1',title:'IdeaDrop 工作台',body:'想法到 AI 审核的闭环',date:addDays(today(),20)},
 {id:'p2',title:'寒假实习',body:'远程优先，每日投递',date:addDays(today(),40)},
 {id:'p3',title:'已归档的旧项目',body:'去年做完的',archived:true,archivedAt:now},
 {id:'p4',title:'归档的短片实验',body:'已收尾',archived:true,archivedAt:now});
s.items.push(
 {id:'t1',kind:'todo',title:'整理本周想法交给 AI',body:'',tags:'',date:today(),priority:'重要',subtasks:'',repeat:'无',done:false,projectId:'p1',created:now,updated:now},
 {id:'t2',kind:'todo',title:'投递今日实习岗位',body:'',tags:'',date:today(),priority:'普通',subtasks:'',repeat:'无',done:false,projectId:'p2',created:now,updated:now},
 {id:'t3',kind:'todo',title:'交季度报告',body:'',tags:'',date:addDays(today(),-1),priority:'普通',subtasks:'',repeat:'无',done:true,completedAt:now,projectId:'p1',created:now,updated:now},
 {id:'n1',kind:'idea',title:'寿险精算复习笔记',body:'正文',tags:'',date:'',projectId:'p1',created:now,updated:now},
 {id:'f1',kind:'file',title:'简历-金融版.docx',body:'',tags:'',date:'',projectId:'p2',created:now,updated:now});
s.runs.push(
 {id:'r1',group:'g1',sourceId:'n1',memberId:'codex',title:'整理本周想法交给 AI',input:'',instruction:'整理',attachments:[],status:'review',result:'整理好了',attempt:1,created:now},
 {id:'r2',group:'g2',sourceId:'n1',memberId:'deepseek',title:'分析实习岗位匹配度',input:'',instruction:'分析',attachments:[],status:'prepared',result:'',attempt:1,created:now},
 {id:'r3',group:'g3',sourceId:'n1',memberId:'workbuddy',title:'总结今日复盘',input:'',instruction:'总结',attachments:[],status:'accepted',result:'已总结',attempt:1,created:now});
s.favorites.push({id:'fav1',title:'记忆空间',page:'memory',url:''},{id:'fav2',title:'GitHub',page:'',url:'https://github.com/'});
s.achievements.push({id:'a1',key:'first-todo',date:now},{id:'a2',key:'first-focus',date:now},{id:'a3',key:'night-owl',date:now});
s.focus.push({id:'fo1',taskId:'t1',date:now,seconds:1500});
await writeFile(join(dir,'workbench.json'),JSON.stringify(s,null,2));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.'),'--enable-unsafe-swiftshader','--use-angle=swiftshader'],env});
const page=await app.firstWindow();page.setDefaultTimeout(20000);
page.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));
const shot=async n=>{await page.screenshot({path:join(shots,n)});console.log('SHOT',n);};
const nav=name=>page.locator('.modular-sidebar').getByRole('button',{name,exact:true}).first();
try{
 await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
 await page.waitForTimeout(1400);
 // 01 今日页首屏：专注卡应可见（旧布局迁移后）
 const homeCheck=await page.evaluate(()=>{
  const focus=document.querySelector('.widget-focus'),r=focus?.getBoundingClientRect();
  return {focusTop:r?Math.round(r.top):null,focusBottom:r?Math.round(r.bottom):null,viewport:innerHeight,
   breadcrumb:document.querySelector('.breadcrumb')?.textContent?.trim(),
   sidebarHead:document.querySelector('.sidebar-group')?.textContent?.trim(),
   groups:[...document.querySelectorAll('.sidebar-group-label')].map(e=>e.textContent),
   overflow:document.documentElement.scrollWidth>innerWidth};
 });
 console.log('HOME',JSON.stringify(homeCheck));
 await shot(`${pass}-01-today.png`);
 // 常用入口弹窗：外部网址非法校验
 await page.getByRole('button',{name:'添加常用入口'}).click();await page.waitForTimeout(700);
 await page.getByRole('button',{name:'外部网址',exact:true}).click();
 await page.getByLabel('名称',{exact:true}).fill('坏链接');
 await page.getByPlaceholder('https://example.com').fill('javascript:alert(1)');
 await page.getByRole('button',{name:'固定到今日页'}).click();await page.waitForTimeout(500);
 console.log('FAV-ERROR',await page.locator('.field-error').first().textContent().catch(()=>'(none)'));
 await shot(`${pass}-02-favorite-invalid.png`);
 await page.getByPlaceholder('https://example.com').fill('example.com/docs');
 await page.getByLabel('名称',{exact:true}).fill('示例站点');
 await page.getByRole('button',{name:'固定到今日页'}).click();await page.waitForTimeout(800);
 console.log('FAV-ADDED',await page.locator('.favorite-list').textContent());
 // 03 项目：活跃在上、已归档折叠底部
 await nav('项目').click();await page.waitForTimeout(1200);
 console.log('PROJECTS',JSON.stringify(await page.evaluate(()=>({
  archivedOpen:document.querySelector('.archived-projects')?.open,
  archivedSummary:document.querySelector('.archived-projects summary')?.textContent?.trim(),
  visibleTitles:[...document.querySelectorAll('.content-grid h2')].filter(e=>e.offsetParent).map(e=>e.textContent)}))));
 await shot(`${pass}-03-projects.png`);
 await page.locator('.archived-projects summary').click();await page.waitForTimeout(600);
 await shot(`${pass}-03b-projects-expanded.png`);
 // 04 成就：奖励默认折叠
 await nav('成就').click();await page.waitForTimeout(1200);
 console.log('REWARD-OPEN',await page.evaluate(()=>document.querySelector('.reward-panel')?.open));
 await shot(`${pass}-04-achievements.png`);
 // 05 AI 团队：改名 + 团队任务首屏
 await page.getByRole('button',{name:'AI 空间',exact:true}).first().click();await page.waitForTimeout(1300);
 const aiCheck=await page.evaluate(()=>{
  const task=document.querySelector('.ai-task-section'),wall=document.querySelector('.ai-module-wall');
  return {h1:document.querySelector('h1')?.textContent,breadcrumb:document.querySelector('.breadcrumb')?.textContent?.trim(),
   taskTop:task?Math.round(task.getBoundingClientRect().top):null,
   wallTop:wall?Math.round(wall.getBoundingClientRect().top):null,wallOpen:wall?.open,
   sidebarHead:document.querySelector('.sidebar-group')?.textContent?.trim(),
   groups:[...document.querySelectorAll('.sidebar-group-label')].map(e=>e.textContent),
   overflow:document.documentElement.scrollWidth>innerWidth};
 });
 console.log('AI-TEAM',JSON.stringify(aiCheck));
 await shot(`${pass}-05-ai-team.png`);
 await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(700);
 await shot(`${pass}-05b-ai-team-modules.png`);
 console.log('DONE',pass);
}catch(e){console.log('FAIL',String(e.message||e).slice(0,500));await shot(`${pass}-fail.png`).catch(()=>{});}
await Promise.race([app.close().catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);process.exit(0);
