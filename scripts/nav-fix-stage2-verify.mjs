// 左栏导航整改阶段2截图验收：xvfb-run -a node scripts/nav-fix-stage2-verify.mjs [pass1|pass2]
import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,writeFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {deflateSync} from 'node:zlib';
import {createState,today,addDays} from '../src/domain.mjs';
const pass=process.argv[2]||'pass1';
const shots=resolve('../ideadrop-review/nav-fix/stage2');await mkdir(shots,{recursive:true});
const dir=await mkdtemp(join(tmpdir(),'ideadrop-nav2-'));
const filesDir=join(dir,'files');await mkdir(filesDir,{recursive:true});
// 生成一张真实 PNG（渐变）验证桌面端缩略图预览
function makePng(w,h){
 const raw=Buffer.alloc((w*3+1)*h);
 for(let y=0;y<h;y++){raw[y*(w*3+1)]=0;for(let x=0;x<w;x++){
  const o=y*(w*3+1)+1+x*3;raw[o]=40+Math.round(180*x/w);raw[o+1]=120+Math.round(100*y/h);raw[o+2]=220-Math.round(140*x/w);}}
 const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);
  const body=Buffer.concat([Buffer.from(type),data]);
  const crcTable=makePng.table||(makePng.table=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;}));
  let crc=0xffffffff;for(const b of body)crc=crcTable[(crc^b)&0xff]^(crc>>>8);
  const crcBuf=Buffer.alloc(4);crcBuf.writeUInt32BE((crc^0xffffffff)>>>0);
  return Buffer.concat([len,body,crcBuf]);};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
const imgPath=join(filesDir,'海边日落.png'),docPath=join(filesDir,'简历-金融版.docx'),
      videoPath=join(filesDir,'短片素材.mp4'),sheetPath=join(filesDir,'投递记账.xlsx'),
      brokenPath=join(filesDir,'已移动的合同.pdf');
await writeFile(imgPath,makePng(480,300));
await writeFile(docPath,Buffer.alloc(48213,7));
await writeFile(videoPath,Buffer.alloc(18*1024*1024,3));
await writeFile(sheetPath,Buffer.alloc(9264,5));
const fileInfo=async p=>{const st=await stat(p);return {size:st.size,mtime:st.mtime.toISOString()};};

const s=createState(),now=new Date().toISOString();
s.settings.onboarded=true;s.settings.lastBackupAt=now;s.settings.island=false;s.settings.pet=false;
s.projects.push(
 {id:'p1',title:'IdeaDrop 工作台',body:'想法到 AI 审核的闭环',date:addDays(today(),20)},
 {id:'p2',title:'寒假实习',body:'远程优先，每日投递',date:addDays(today(),40)});
const todo=(id,title,extra={})=>({id,kind:'todo',title,body:'',tags:'',date:'',priority:'普通',subtasks:'',repeat:'无',done:false,projectId:'',created:now,updated:now,...extra});
s.items.push(
 todo('t-overdue','补交季度报告',{date:addDays(today(),-2),priority:'紧急',subtasks:'核对数字\n补附件\n发送',subDone:{0:true},projectId:'p1'}),
 todo('t-today1','整理本周想法交给 AI',{date:today(),priority:'重要',subtasks:'挑三条\n写说明',subDone:{0:true,1:true},projectId:'p1'}),
 todo('t-today2','晨间复盘',{date:today(),repeat:'每天'}),
 todo('t-future','准备下周演示',{date:addDays(today(),4),priority:'重要',projectId:'p1'}),
 todo('t-unsched','想想个人画风方向',{}),
 todo('t-done1','投递今日实习岗位',{date:today(),done:true,completedAt:now,projectId:'p2'}),
 todo('t-done2','更新简历数据版',{date:addDays(today(),-1),done:true,completedAt:now}),
 {id:'i1',kind:'idea',title:'把贡献图做成城市夜景',body:'每个绿格子是一扇亮着灯的窗，提交越多城市越亮。结尾镜头拉远，整座城拼成一句「你不是一个人在写代码」。',tags:'AICG 创意',date:'',projectId:'p1',created:now,updated:now},
 {id:'n1',kind:'note',title:'寿险精算复习笔记',body:'责任准备金是保险人对未到期责任的负债估计。计算时先确定评估利率与死亡率假设，再按保单年度逐年滚动。考试常考净保费准备金与修正准备金的区别，注意费用附加的处理方式。',tags:'期末 复习',date:'',projectId:'',created:now,updated:now},
 {id:'i2',kind:'idea',title:'灵动岛拖拽手感再调一版',body:'松手回弹的阻尼再大一点，避免晃。',tags:'动效',date:'',projectId:'p1',created:now,updated:now},
 {id:'n2',kind:'note',title:'每日复盘',body:'完成待办 3 条，专注 50 分钟，AI 审核通过 1 次。',tags:'复盘',date:today(),projectId:'',memory:true,created:now,updated:now},
 {id:'f-img',kind:'file',title:'海边日落.png',body:'',tags:'封面',path:imgPath,projectId:'',created:now,updated:now,...await fileInfo(imgPath)},
 {id:'f-doc',kind:'file',title:'简历-金融版.docx',body:'',tags:'',path:docPath,projectId:'p2',created:now,updated:now,...await fileInfo(docPath)},
 {id:'f-video',kind:'file',title:'短片素材.mp4',body:'',tags:'',path:videoPath,projectId:'',created:now,updated:now,...await fileInfo(videoPath)},
 {id:'f-sheet',kind:'file',title:'投递记账.xlsx',body:'',tags:'',path:sheetPath,projectId:'',created:now,updated:now,...await fileInfo(sheetPath)},
 {id:'f-broken',kind:'file',title:'已移动的合同.pdf',body:'',tags:'',path:brokenPath,projectId:'',created:now,updated:now,size:204800,mtime:now});
s.runs.push({id:'r1',group:'g1',sourceId:'i1',memberId:'codex',title:'整理本周想法交给 AI',input:'',instruction:'整理',attachments:[],status:'review',result:'整理好了',attempt:1,created:now});
await writeFile(join(dir,'workbench.json'),JSON.stringify(s,null,2));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.'),'--enable-unsafe-swiftshader','--use-angle=swiftshader'],env});
const page=await app.firstWindow();page.setDefaultTimeout(20000);
page.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));
const shot=async n=>{await page.screenshot({path:join(shots,n)});console.log('SHOT',n);};
const nav=name=>page.locator('.modular-sidebar').getByRole('button',{name,exact:true}).first();
try{
 await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
 await page.waitForTimeout(1300);
 // 00 首页最近留下的（摘录/标签与想法页一致）
 await shot(`${pass}-00-home-recent.png`);
 await page.evaluate(()=>document.querySelector('.widget-recent')?.scrollIntoView({block:'center'}));
 await page.waitForTimeout(700);
 await shot(`${pass}-00b-home-recent-cards.png`);
 // 01 待办分组
 await nav('待办').click();await page.waitForTimeout(1200);
 console.log('TODO-GROUPS',JSON.stringify(await page.evaluate(()=>({
  groups:[...document.querySelectorAll('.todo-group')].map(g=>g.querySelector('.todo-group-title,summary')?.textContent?.trim()),
  doneOpen:document.querySelector('.done-group')?.open,
  chips:[...document.querySelectorAll('.meta-chip')].map(e=>e.textContent.trim()),
  overflow:document.documentElement.scrollWidth>innerWidth}))));
 await shot(`${pass}-01-todos.png`);
 await page.locator('.done-group summary').click();await page.waitForTimeout(600);
 await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(500);
 await shot(`${pass}-01b-todos-done.png`);
 // 02 想法与笔记筛选
 await nav('想法与笔记').click();await page.waitForTimeout(1100);
 console.log('IDEA-CAPSULES',JSON.stringify(await page.evaluate(()=>
  [...document.querySelectorAll('.filter-capsules button')].map(b=>b.textContent.trim()))));
 await shot(`${pass}-02-ideas.png`);
 await page.getByRole('tab',{name:/笔记/}).click();await page.waitForTimeout(700);
 console.log('NOTE-ONLY',JSON.stringify(await page.evaluate(()=>
  [...document.querySelectorAll('.item-card .item-title-text')].map(e=>e.textContent))));
 await shot(`${pass}-02b-notes.png`);
 // 03 素材收件箱：缩略图/类型大小/断链
 await nav('素材收件箱').click();await page.waitForTimeout(1800);
 console.log('FILES',JSON.stringify(await page.evaluate(()=>({
  capsules:[...document.querySelectorAll('.filter-capsules button')].map(b=>b.textContent.trim()),
  thumb:!!document.querySelector('.file-thumb'),
  broken:[...document.querySelectorAll('.is-broken .item-title-text')].map(e=>e.textContent),
  relink:!![...document.querySelectorAll('button')].find(b=>b.textContent.includes('重新关联原文件')),
  metas:[...document.querySelectorAll('.item-card .item-meta')].map(e=>e.textContent.trim()),
  overflow:document.documentElement.scrollWidth>innerWidth}))));
 await shot(`${pass}-03-files.png`);
 // 03b 待整理筛选 + 多选批量归类
 await page.getByRole('tab',{name:/待整理/}).click();await page.waitForTimeout(700);
 const boxes=page.locator('.file-select');
 console.log('PENDING-COUNT',await boxes.count());
 await boxes.nth(0).check();await boxes.nth(1).check();await page.waitForTimeout(500);
 await shot(`${pass}-03b-files-bulk.png`);
 await page.getByLabel('归入项目').selectOption('p1');
 await page.getByRole('button',{name:/归入所选/}).click();await page.waitForTimeout(900);
 console.log('AFTER-BULK',JSON.stringify(await page.evaluate(()=>({
  capsules:[...document.querySelectorAll('.filter-capsules button')].map(b=>b.textContent.trim()),
  bulkBar:!!document.querySelector('.bulk-bar')}))));
 await shot(`${pass}-03c-files-after-bulk.png`);
 // 04 设置子导航
 await nav('设置').click();await page.waitForTimeout(1300);
 console.log('SETTINGS-NAV',JSON.stringify(await page.evaluate(()=>({
  nav:[...document.querySelectorAll('.settings-subnav button')].map(b=>b.textContent.trim()+(b.classList.contains('active')?'*':'')),
  sections:[...document.querySelectorAll('[data-settings-section]')].map(e=>e.dataset.settingsSection),
  overflow:document.documentElement.scrollWidth>innerWidth}))));
 await shot(`${pass}-04-settings.png`);
 await page.locator('.settings-subnav').getByRole('button',{name:'MCP',exact:true}).click();
 await page.waitForTimeout(1100);
 console.log('SETTINGS-MCP',JSON.stringify(await page.evaluate(()=>({
  active:document.querySelector('.settings-subnav button.active')?.textContent.trim(),
  mcpTop:Math.round(document.getElementById('settings-mcp')?.getBoundingClientRect().top)}))));
 await shot(`${pass}-04b-settings-mcp.png`);
 // 05 AI 团队页一键直达 AI 成员与接入
 await page.getByRole('button',{name:'AI 空间',exact:true}).first().click();await page.waitForTimeout(1300);
 await shot(`${pass}-05-ai-team.png`);
 await page.getByRole('button',{name:/AI 成员与接入设置/}).click();await page.waitForTimeout(1800);
 console.log('SETTINGS-AI-JUMP',JSON.stringify(await page.evaluate(()=>({
  h1:document.querySelector('h1')?.textContent,
  active:document.querySelector('.settings-subnav button.active')?.textContent.trim(),
  aiTop:Math.round(document.getElementById('settings-ai')?.getBoundingClientRect().top),
  viewport:innerHeight}))));
 await page.waitForTimeout(700);
 await shot(`${pass}-05b-settings-ai.png`);
 // 06 深色抽查：设置切深色后看待办分组
 await page.locator('.settings-subnav').getByRole('button',{name:'外观',exact:true}).click();await page.waitForTimeout(900);
 await page.getByLabel('界面主题').selectOption('dark');await page.waitForTimeout(700);
 await page.getByRole('button',{name:'个人空间',exact:true}).first().click();await page.waitForTimeout(1100);
 await nav('待办').click();await page.waitForTimeout(1100);
 await shot(`${pass}-06-todos-dark.png`);
 // 07 窄屏设置：子导航横向胶囊
 await page.setViewportSize({width:760,height:900}).catch(()=>{});
 await page.waitForTimeout(600);
 await nav('设置').click().catch(async()=>{await page.getByRole('button',{name:'打开空间设置'}).click();});
 await page.waitForTimeout(1200);
 console.log('NARROW-SETTINGS',JSON.stringify(await page.evaluate(()=>({
  navDirection:getComputedStyle(document.querySelector('.settings-subnav')).flexDirection,
  overflow:document.documentElement.scrollWidth>innerWidth}))));
 await shot(`${pass}-07-settings-narrow.png`);
 console.log('DONE',pass);
}catch(e){console.log('FAIL',String(e.message||e).slice(0,600));await shot(`${pass}-fail.png`).catch(()=>{});}
await Promise.race([app.close().catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);process.exit(0);
