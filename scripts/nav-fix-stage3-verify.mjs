// 左栏导航整改阶段3截图验收：xvfb-run -a node scripts/nav-fix-stage3-verify.mjs [pass1|pass2]
// 覆盖：旧 spacePages=workspace 落原生应用页签、双页签、侧栏无独立工作区+动效台入口（打包模式失败提示）、
// 设置自动更新未配置、旧常用入口收藏兼容、Ctrl+K 原生应用、深链 #workspace、开发服务下动效台真打开。
import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {createState,today,addDays} from '../src/domain.mjs';
const pass=process.argv[2]||'pass1';
const shots=resolve('../ideadrop-review/nav-fix/stage3');await mkdir(shots,{recursive:true});
const dir=await mkdtemp(join(tmpdir(),'ideadrop-nav3-'));
const s=createState(),now=new Date().toISOString();
s.settings.onboarded=true;s.settings.lastBackupAt=now;s.settings.island=false;s.settings.pet=false;
// 旧数据兼容种子：AI 空间上次停在已合并的 workspace 页
s.settings.activeSpace='ai';s.settings.spacePages={personal:'home',ai:'workspace'};
s.projects.push({id:'p1',title:'IdeaDrop 工作台',body:'想法到 AI 审核的闭环',date:addDays(today(),20)});
s.items.push(
 {id:'i1',kind:'idea',title:'整理本周想法交给 AI',body:'把贡献图做成城市夜景',tags:'AICG',date:'',projectId:'p1',created:now,updated:now},
 {id:'t1',kind:'todo',title:'补交季度报告',body:'',tags:'',date:today(),priority:'重要',subtasks:'',repeat:'无',done:false,projectId:'p1',created:now,updated:now});
s.runs.push(
 {id:'r1',group:'g1',sourceId:'i1',memberId:'codex',title:'整理本周想法交给 AI',input:'',instruction:'整理',attachments:[],status:'prepared',result:'',attempt:1,created:now},
 {id:'r2',group:'g2',sourceId:'t1',memberId:'deepseek',title:'季度报告提纲',input:'',instruction:'列提纲',attachments:[],status:'sent',result:'',attempt:1,created:now},
 {id:'r3',group:'g3',sourceId:'i1',memberId:'codex',title:'贡献图城市夜景方案',input:'',instruction:'出方案',attachments:[],status:'review',result:'方案好了',attempt:1,created:now});
// 旧常用入口收藏指向 workspace
s.favorites.push({id:'fav-old',title:'旧工作区入口',page:'workspace',url:''});
await writeFile(join(dir,'workbench.json'),JSON.stringify(s,null,2));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;delete env.IDEADROP_DEV_URL;
const app=await electron.launch({args:[resolve('.'),'--enable-unsafe-swiftshader','--use-angle=swiftshader'],env});
const page=await app.firstWindow();page.setDefaultTimeout(20000);
page.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));
const shot=async n=>{await page.screenshot({path:join(shots,n)});console.log('SHOT',n);};
try{
 await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
 await page.waitForTimeout(1500);
 console.log('LEGACY-LANDING',JSON.stringify(await page.evaluate(()=>({
  heading:document.querySelector('h1')?.textContent,
  tabs:[...document.querySelectorAll('.ai-team-tabs [role=tab]')].map(b=>b.textContent+(b.getAttribute('aria-selected')==='true'?'*':'')),
  sidebar:[...document.querySelectorAll('.modular-sidebar .sidebar-item')].map(b=>b.getAttribute('aria-label')),
  nativeVisible:!!document.querySelector('.ai-native'),
  pending:[...document.querySelectorAll('.ai-native aside .run-card strong')].map(e=>e.textContent),
  overflow:document.documentElement.scrollWidth>innerWidth}))));
 await shot(`${pass}-01-ai-native-legacy.png`);
 // 双页签：团队任务
 await page.getByRole('tab',{name:'团队任务',exact:true}).click();await page.waitForTimeout(1200);
 console.log('TASKS-TAB',JSON.stringify(await page.evaluate(()=>({
  taskSection:!!document.querySelector('.ai-task-section'),
  moduleWallVisible:(()=>{const h=document.querySelector('.ai-persistent-host');return !!h&&!h.hidden;})(),
  overflow:document.documentElement.scrollWidth>innerWidth}))));
 await shot(`${pass}-02-ai-tasks-tab.png`);
 // 回原生应用页签
 await page.getByRole('tab',{name:'原生应用',exact:true}).click();await page.waitForTimeout(900);
 // 侧栏动效台入口（打包/文件模式：应明确提示未包含，不假装打开）
 await page.locator('.modular-sidebar').getByRole('button',{name:'动效台',exact:true}).click();
 await page.waitForTimeout(900);
 console.log('MOTIONLAB-PACKAGED',JSON.stringify(await page.evaluate(()=>({
  toast:document.querySelector('.toast')?.textContent?.trim(),
  windows:undefined}))));
 await shot(`${pass}-03-motionlab-entry-fail.png`);
 // 设置：自动更新未配置
 await page.locator('.modular-sidebar').getByRole('button',{name:'设置',exact:true}).click();
 await page.waitForTimeout(1200);
 await page.evaluate(()=>document.getElementById('settings-update')?.scrollIntoView({block:'start'}));
 await page.waitForTimeout(900);
 console.log('UPDATE-STATE',JSON.stringify(await page.evaluate(()=>({
  state:document.querySelector('[data-testid=update-source-state]')?.textContent?.trim(),
  checkDisabled:[...document.querySelectorAll('#settings-update button')].find(b=>b.textContent==='检查更新')?.disabled,
  saveDisabled:[...document.querySelectorAll('#settings-update button')].find(b=>b.textContent==='保存更新源')?.disabled,
  placeholder:document.querySelector('#settings-update input')?.placeholder}))));
 await shot(`${pass}-04-settings-update.png`);
 // 设置外观区动效台入口
 await page.evaluate(()=>document.getElementById('settings-appearance')?.scrollIntoView({block:'start'}));
 await page.waitForTimeout(700);
 await shot(`${pass}-04b-settings-motionlab.png`);
 // 旧常用入口收藏兼容：个人空间今日页点「旧工作区入口」
 await page.getByRole('button',{name:'个人空间',exact:true}).first().click();await page.waitForTimeout(1200);
 await page.getByRole('button',{name:/旧工作区入口/}).click();await page.waitForTimeout(1300);
 console.log('FAVORITE-COMPAT',JSON.stringify(await page.evaluate(()=>({
  heading:document.querySelector('h1')?.textContent,
  nativeVisible:!!document.querySelector('.ai-native'),
  selectedTab:document.querySelector('.ai-team-tabs [aria-selected=true]')?.textContent}))));
 await shot(`${pass}-05-favorite-compat.png`);
 // Ctrl+K 搜原生应用
 await page.keyboard.press('Control+k');await page.waitForTimeout(700);
 await page.getByLabel('命令面板搜索').fill('原生应用');await page.waitForTimeout(700);
 console.log('PALETTE',JSON.stringify(await page.evaluate(()=>[...document.querySelectorAll('.palette-entry')].map(e=>e.textContent.trim().slice(0,40)))));
 await shot(`${pass}-06-palette-native.png`);
 await page.keyboard.press('Escape');await page.waitForTimeout(500);
 // 深链 #workspace（先回今日再跳）
 await page.getByRole('button',{name:'个人空间',exact:true}).first().click();await page.waitForTimeout(1100);
 await page.evaluate(()=>{location.hash='#workspace';});
 await page.waitForTimeout(1300);
 console.log('DEEPLINK',JSON.stringify(await page.evaluate(()=>({
  heading:document.querySelector('h1')?.textContent,
  nativeVisible:!!document.querySelector('.ai-native'),
  selectedTab:document.querySelector('.ai-team-tabs [aria-selected=true]')?.textContent}))));
 await shot(`${pass}-07-deeplink-workspace.png`);
}finally{await Promise.race([app.close().catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);}

// 开发服务下动效台真打开：vite 5177 + Electron IDEADROP_DEV_URL
const vite=spawn('npx',['vite','--host','127.0.0.1','--port','5177','--strictPort'],{cwd:resolve('.'),stdio:'ignore'});
try{
 for(let i=0;i<60;i++){try{const r=await fetch('http://127.0.0.1:5177/motion-lab.html');if(r.ok)break;}catch{}await new Promise(r=>setTimeout(r,500));}
 const dir2=await mkdtemp(join(tmpdir(),'ideadrop-nav3-dev-'));
 const s2=createState();s2.settings.onboarded=true;s2.settings.island=false;s2.settings.pet=false;s2.settings.lastBackupAt=new Date().toISOString();
 await writeFile(join(dir2,'workbench.json'),JSON.stringify(s2,null,2));
 const env2={...process.env,IDEADROP_TEST_DATA:dir2,IDEADROP_DEV_URL:'http://127.0.0.1:5177/'};delete env2.ELECTRON_RUN_AS_NODE;
 const app2=await electron.launch({args:[resolve('.'),'--enable-unsafe-swiftshader','--use-angle=swiftshader'],env:env2});
 try{
  const page2=await app2.firstWindow();page2.setDefaultTimeout(20000);
  page2.on('pageerror',e=>console.log('PAGEERROR-DEV',e.message.slice(0,200)));
  await page2.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
  await page2.waitForTimeout(1500);
  const winPromise=app2.waitForEvent('window',{timeout:20000});
  await page2.locator('.modular-sidebar').getByRole('button',{name:'动效台',exact:true}).click();
  const lab=await winPromise;
  await lab.waitForLoadState('domcontentloaded');await lab.waitForTimeout(3500);
  console.log('MOTIONLAB-DEV',JSON.stringify({url:lab.url(),title:await lab.title(),
    heading:await lab.evaluate(()=>document.querySelector('h1')?.textContent)}));
  await lab.screenshot({path:join(shots,`${pass}-08-motionlab-opened.png`)});
  console.log('SHOT',`${pass}-08-motionlab-opened.png`);
  console.log('MOTIONLAB-TOAST',JSON.stringify(await page2.evaluate(()=>document.querySelector('.toast')?.textContent?.trim())));
 }finally{await Promise.race([app2.close().catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);}
}finally{vite.kill('SIGTERM');}
console.log('DONE',pass);process.exit(0);
