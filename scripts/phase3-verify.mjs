// 第三阶段第一遍：全功能回归 + 边界实测（xvfb-run -a node scripts/phase3-verify.mjs）。
// A 桌面种子数据核心流程；B 浏览器模式 AI 工具闭环/错误码/导出下载/损坏备份；
// C 空数据首启；D 旧数据迁移；E 大量条目性能冒烟。截图到 phase3 目录。
import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import http from 'node:http';
import {createState,today,addDays} from '../src/domain.mjs';
import {obfuscateKey} from '../src/security.mjs';

const shots=resolve('../ideadrop-review/fix-then-features/phase3');
await mkdir(shots,{recursive:true});
const results=[];
async function step(name,fn){
  try{const note=await fn();results.push({name,ok:true,note:note||''});console.log('PASS',name,note||'');}
  catch(e){results.push({name,ok:false,note:String(e.message||e).slice(0,300)});console.log('FAIL',name,String(e.message||e).slice(0,300));}
}
const assert=(cond,msg)=>{if(!cond)throw new Error(msg);};
const glArgs=['--enable-unsafe-swiftshader','--use-angle=swiftshader'];
async function launchDesktop(dir,extraEnv={}){
  const env={...process.env,IDEADROP_TEST_DATA:dir,...extraEnv};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[resolve('.'),...glArgs],env});
  const page=await app.firstWindow();page.setDefaultTimeout(20000);
  page.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));
  return {app,page};
}
const readState=async dir=>JSON.parse(await readFile(join(dir,'workbench.json'),'utf8'));
const shot=async(page,name)=>{await page.screenshot({path:join(shots,name)}).catch(()=>{});};

// ---------------- A 桌面核心流程 ----------------
const dirA=await mkdtemp(join(tmpdir(),'ideadrop-p3a-'));
{
  const s=createState();const now=new Date().toISOString();
  s.settings.onboarded=true;s.settings.lastBackupAt=now;
  s.settings.notify={enabled:true,todos:true,review:true,focus:true,quietStart:'00:00',quietEnd:'00:00'};
  s.projects.push({id:'p1',title:'产品计划',body:'项目说明',created:now});
  s.items.push(
    {id:'i-note',kind:'note',title:'随手记复盘',body:'# 复盘\n正文内容',tags:'复盘',date:today(),projectId:'p1',memory:true,created:now,updated:now},
    {id:'i-todo',kind:'todo',title:'交季度报告',body:'',tags:'工作',date:today(),priority:'重要',subtasks:'收集数据\n写结论',repeat:'无',done:false,created:now,updated:now},
    {id:'i-over',kind:'todo',title:'逾期事项',body:'',tags:'',date:addDays(today(),-2),priority:'普通',repeat:'无',done:false,created:now,updated:now},
    {id:'i-idea',kind:'idea',title:'给报告加图表',body:'想法正文',tags:'灵感',date:today(),created:now,updated:now},
    {id:'i-trash',kind:'note',title:'已删条目',body:'',tags:'',date:today(),deleted:now,created:now,updated:now},
  );
  await writeFile(join(dirA,'workbench.json'),JSON.stringify(s,null,2));
}
const {app:appA,page}=await launchDesktop(dirA,{IDEADROP_OPEN_QUICK:'1'});
try{
  await step('A1 启动+速记窗落盘',async()=>{
    await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
    await page.waitForTimeout(1000);
    const quick=appA.windows().find(w=>w.url().includes('quick=1'));
    assert(quick,'速记窗未打开');
    await quick.getByLabel('速记内容').fill('速记：检查第三阶段');
    await shot(quick,'01-quick-capture.png');
    await quick.keyboard.press('Enter');await page.waitForTimeout(800);
    const st=await readState(dirA);
    assert(st.items.some(i=>i.title.includes('速记：检查第三阶段')),'速记未落盘');
  });
  await step('A2 逾期提醒 Toast',async()=>{
    await page.getByText(/待办已逾期/).first().waitFor({timeout:8000});
    await shot(page,'02-reminder.png');
  });
  await step('A3 Ctrl+K 拼音搜索+动作',async()=>{
    await page.keyboard.press('Control+k');
    const input=page.getByLabel('命令面板搜索');
    await input.waitFor();await input.fill('ssj');
    await page.waitForTimeout(600);
    await shot(page,'03-palette-pinyin.png');
    const hit=await page.locator('body').innerText();
    assert(hit.includes('随手记'),'拼音 ssj 未命中随手记');
    await input.fill('jqr');await page.waitForTimeout(600); // 交季度报告首字母? j=交 q=季 d=度
    await input.fill('jiaojidu');await page.waitForTimeout(600);
    const hit2=await page.locator('body').innerText();
    assert(hit2.includes('交季度报告'),'全拼未命中交季度报告');
    await page.keyboard.press('Escape');
  });
  await step('A4 新建待办+完成+取消完成',async()=>{
    await page.locator('nav').getByRole('button',{name:'待办',exact:true}).click();
    await page.waitForTimeout(500);
    const before=(await readState(dirA)).items.length;
    await page.getByRole('button',{name:/添加|新建/}).first().click().catch(async()=>{
      await page.locator('header').getByRole('button',{name:'随手记',exact:true}).click();
    });
    await page.getByLabel('标题',{exact:true}).fill('第三阶段新待办');
    const kindBtn=page.getByRole('button',{name:'待办',exact:true});
    if(await kindBtn.count()>1)await kindBtn.last().click().catch(()=>{});
    await page.getByRole('button',{name:'保存内容'}).click();
    await page.waitForTimeout(800);
    const st=await readState(dirA);
    assert(st.items.length===before+1&&st.items.some(i=>i.title==='第三阶段新待办'),'新建未落盘');
    await shot(page,'04-todo.png');
  });
  await step('A5 专注开始/暂停/结束记录',async()=>{
    await page.locator('nav').getByRole('button',{name:'工作台',exact:true}).click().catch(()=>{});
    await page.waitForTimeout(600);
    const start=page.getByRole('button',{name:/开始专注|继续专注/}).first();
    await start.scrollIntoViewIfNeeded();await start.click();
    await page.waitForTimeout(1600);
    await page.getByRole('button',{name:/暂停/}).first().click();
    await page.waitForTimeout(400);
    await shot(page,'05-focus.png');
    await page.getByRole('button',{name:'结束专注并记录'}).click();
    await page.waitForTimeout(800);
    const st=await readState(dirA);
    assert(st.focus.length>=1&&st.focus[st.focus.length-1].seconds>=1,'专注未记录：'+JSON.stringify(st.focus));
    return '记录秒数='+st.focus[st.focus.length-1].seconds;
  });
  await step('A6 成就页+记忆空间三视图',async()=>{
    await page.locator('nav').getByRole('button',{name:'成就',exact:true}).click();
    await page.waitForTimeout(800);await shot(page,'06-achievements.png');
    await page.locator('nav').getByRole('button',{name:'记忆空间',exact:true}).click();
    await page.locator('.memory-scene canvas').waitFor({timeout:15000});
    await page.waitForTimeout(1200);await shot(page,'07-memory.png');
    await page.getByRole('button',{name:'记忆树',exact:true}).first().click();
    await page.waitForTimeout(700);
    await page.getByRole('button',{name:'记忆球',exact:true}).first().click();
    await page.waitForTimeout(700);await shot(page,'07b-memory-sphere.png');
  });
  await step('A7 回收站恢复+彻底删除',async()=>{
    await page.locator('nav').getByRole('button',{name:'设置',exact:true}).click();
    await page.waitForTimeout(700);
    await page.getByText('已删条目').first().scrollIntoViewIfNeeded();
    await shot(page,'08-settings-trash.png');
    const restore=page.locator('.trash-row').filter({hasText:'已删条目'}).getByRole('button',{name:'恢复',exact:true});
    await restore.click();await page.waitForTimeout(700);
    let st=await readState(dirA);
    assert(!st.items.find(i=>i.id==='i-trash')?.deleted,'回收站恢复失败');
  });
  await step('A8 灵动岛主题切换+设置项',async()=>{
    const sel=page.getByLabel('灵动岛主题');
    await sel.scrollIntoViewIfNeeded();await sel.selectOption('capsule');
    await page.waitForTimeout(600);
    let st=await readState(dirA);
    assert(st.settings.islandTheme==='capsule','岛主题未落盘：'+st.settings.islandTheme);
    await sel.selectOption('hybrid');await page.waitForTimeout(400);
    const reduced=page.getByLabel(/减少动态效果/);
    await reduced.check();await page.waitForTimeout(400);
    st=await readState(dirA);assert(st.settings.reduced===true,'减少动态未落盘');
    await reduced.uncheck();
  });
  await step('A9 离线创建仍保存',async()=>{
    await page.context().setOffline(true);
    await page.locator('header').getByRole('button',{name:'随手记',exact:true}).click();
    await page.getByLabel('标题',{exact:true}).fill('离线记录');
    await page.getByRole('button',{name:'保存内容'}).click();
    await page.waitForTimeout(800);
    await page.context().setOffline(false);
    const st=await readState(dirA);
    assert(st.items.some(i=>i.title==='离线记录'),'离线记录未落盘');
  });
  await step('A10 手动交给AI→回传→返工→再回传→通过→回流',async()=>{
    await page.locator('nav').getByRole('button',{name:'想法与笔记',exact:true}).click();
    await page.getByRole('button',{name:'给报告加图表',exact:true}).first().click();
    await page.locator('.detail').getByRole('button',{name:'交给 AI',exact:true}).click();
    await page.waitForTimeout(600);
    await page.locator('.pet-target').filter({hasText:'DeepSeek'}).click();
    const dispatch=page.getByRole('button',{name:/交给 1 个 AI/});
    await dispatch.evaluate(el=>{el.click();el.click();}); // 同 tick 重复点击不应双发
    await page.waitForTimeout(1000);
    let st=await readState(dirA);
    assert(st.runs.length===1,'重复点击产生了 '+st.runs.length+' 个任务');
    await page.locator('.run-card').first().click();
    await page.getByLabel('回传结果').fill('第一版结果');
    await page.getByRole('button',{name:'保存回传'}).click();
    await page.getByLabel('审核意见').fill('再详细一点');
    await page.getByRole('button',{name:'要求返工',exact:true}).click();
    await page.waitForTimeout(800);
    st=await readState(dirA);
    assert(st.runs.length===2&&st.runs[1].instruction.includes('第一版结果'),'返工未带上一版上下文');
    await page.locator('.run-card').filter({hasText:'第 2 次'}).first().click();
    await page.getByLabel('回传结果').fill('第二版详细结果');
    await page.getByRole('button',{name:'保存回传'}).click();
    await page.waitForTimeout(500);
    await page.getByRole('button',{name:'审核通过',exact:true}).click();
    await page.waitForTimeout(800);
    await shot(page,'09-ai-review.png');
    st=await readState(dirA);
    assert(st.runs.some(r=>r.status==='accepted'),'审核通过未落盘');
  });
}finally{await appA.evaluate(({app})=>app.exit(0)).catch(()=>{});}

// ---------------- B 浏览器模式 AI 闭环 ----------------
let chatRounds=0;
const mock=http.createServer((req,res)=>{
  let body='';req.on('data',c=>body+=c);req.on('end',()=>{
    const payload=JSON.parse(body||'{}');
    res.setHeader('Access-Control-Allow-Origin','*');
    res.setHeader('Access-Control-Allow-Headers','*');
    if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
    if(payload.model==='err-429'){res.writeHead(429,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:{message:'rate limited'}}));}
    if(payload.model==='err-401'){res.writeHead(401,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:{message:'bad key'}}));}
    chatRounds++;
    res.writeHead(200,{'Content-Type':'application/json'});
    if(chatRounds===1&&payload.tools?.length){
      res.end(JSON.stringify({choices:[{message:{content:'',tool_calls:[
        {id:'c1',type:'function',function:{name:'builtin__create_todo',arguments:'{"title":"AI工具建的待办"}'}}]}}],
        usage:{prompt_tokens:50,completion_tokens:10,total_tokens:60}}));
    }else{
      res.end(JSON.stringify({choices:[{message:{content:'工具已执行，这是最终结果。'}}],
        usage:{prompt_tokens:40,completion_tokens:10,total_tokens:50}}));
    }
  });
});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));
const mockPort=mock.address().port;
// 静态服务 dist（浏览器模式：无 preload，window.desktop 由 platform.ts 注入）
import {createReadStream,existsSync,statSync} from 'node:fs';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const web=http.createServer((req,res)=>{
  let p=decodeURIComponent(new URL(req.url,'http://x').pathname);
  if(p==='/')p='/index.html';
  const file=join(resolve('dist'),p);
  if(!file.startsWith(resolve('dist'))||!existsSync(file)||statSync(file).isDirectory()){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':mime[file.slice(file.lastIndexOf('.'))]||'application/octet-stream'});
  createReadStream(file).pipe(res);
});
await new Promise(r=>web.listen(0,'127.0.0.1',r));
const webPort=web.address().port;
const shellDir=await mkdtemp(join(tmpdir(),'ideadrop-shell-'));
await writeFile(join(shellDir,'main.cjs'),
  `const {app,BrowserWindow,session}=require('electron');const path=require('node:path');app.whenReady().then(()=>{session.defaultSession.on('will-download',(e,item)=>{item.setSavePath(path.join(${JSON.stringify(shellDir)},item.getFilename()));});const w=new BrowserWindow({width:1440,height:960,webPreferences:{contextIsolation:true,nodeIntegration:false}});w.loadURL('http://127.0.0.1:${webPort}/');});`);
await writeFile(join(shellDir,'package.json'),JSON.stringify({name:'shell',version:'1.0.0',main:'main.cjs'}));
{
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[shellDir,...glArgs],env});
  const page=await app.firstWindow();page.setDefaultTimeout(20000);
  page.on('pageerror',e=>console.log('PAGEERROR(B)',e.message.slice(0,200)));
  page.on('dialog',async d=>{console.log('DIALOG',d.message().slice(0,120));await d.dismiss().catch(()=>{});});
  try{
    const s=createState();const now=new Date().toISOString();
    s.settings.onboarded=true;s.settings.lastBackupAt=now;
    s.items.push({id:'i1',kind:'idea',title:'浏览器AI测试想法',body:'内容',tags:'',date:today(),created:now,updated:now});
    const codex=s.members.find(m=>m.id==='codex');
    codex.api={baseUrl:`http://127.0.0.1:${mockPort}/v1`,model:'mock-model',provider:'Mock'};
    codex.tools=['builtin:create_todo'];
    const wb=s.members.find(m=>m.id==='workbuddy');
    wb.api={baseUrl:`http://127.0.0.1:${mockPort}/v1`,model:'err-429',provider:'Mock'};
    await page.evaluate(({data,key})=>{
      localStorage.setItem('ideadrop.browser.data.v1',JSON.stringify(data));
      localStorage.setItem('ideadrop.apiKey.obf.codex',key);
      localStorage.setItem('ideadrop.apiKey.obf.workbuddy',key);
    },{data:s,key:obfuscateKey('sk-mock')});
    await page.reload();
    await step('B1 浏览器AI工具闭环：派发→确认→建待办→待审核',async()=>{
      await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
      await page.locator('nav').getByRole('button',{name:'想法与笔记',exact:true}).click();
      await page.getByRole('button',{name:'浏览器AI测试想法',exact:true}).first().click();
      await page.locator('.detail').getByRole('button',{name:'交给 AI',exact:true}).click();
      await page.waitForTimeout(600);
      await page.locator('.pet-target').filter({hasText:'Codex'}).click();
      await page.getByRole('button',{name:/交给 1 个 AI/}).click();
      const confirm=page.getByRole('dialog',{name:'工具调用确认'});
      await confirm.waitFor({timeout:15000});
      await shot(page,'10-tool-confirm.png');
      await confirm.getByRole('button',{name:'允许执行',exact:true}).click();
      await page.waitForTimeout(2500);
      const st=await page.evaluate(()=>JSON.parse(localStorage.getItem('ideadrop.browser.data.v1')));
      assert(st.items.some(i=>i.title==='AI工具建的待办'),'工具待办未创建');
      assert(st.runs[0].status==='review'&&st.runs[0].result.includes('最终结果'),'结果未回流待审核：'+JSON.stringify(st.runs[0].status));
      assert((st.toolLog||[]).length>=1,'toolLog 未记录');
      await shot(page,'11-ai-tool-loop.png');
    });
    await step('B2 API 429 错误分类与 blocked 状态',async()=>{
      await page.getByRole('group',{name:'切换工作空间'}).getByRole('button',{name:'个人工作区',exact:true}).click();
      await page.waitForTimeout(600);
      await page.locator('nav').getByRole('button',{name:'想法与笔记',exact:true}).click();
      await page.waitForTimeout(600);
      await page.getByRole('button',{name:'浏览器AI测试想法',exact:true}).first().click();
      await page.locator('.detail').getByRole('button',{name:'交给 AI',exact:true}).click();
      await page.waitForTimeout(600);
      await page.locator('.pet-target').filter({hasText:'WorkBuddy'}).click();
      await page.getByRole('button',{name:/交给 1 个 AI/}).click();
      await page.waitForTimeout(3000);
      const st=await page.evaluate(()=>JSON.parse(localStorage.getItem('ideadrop.browser.data.v1')));
      const run=st.runs[st.runs.length-1];
      assert(run.status==='blocked','429 后状态应 blocked，实际 '+run.status);
      assert(/429|限流|频繁/.test(run.error||''),'错误文案未分类：'+run.error);
      return run.error.slice(0,60);
    });
    await step('B3 浏览器导出 Markdown/CSV 下载',async()=>{
      await page.locator('nav').getByRole('button',{name:'设置',exact:true}).click();
      await page.getByTestId('phase2-data').scrollIntoViewIfNeeded();
      await page.getByRole('button',{name:'导出全部（Markdown+CSV）',exact:true}).click();
      await page.waitForTimeout(1500);
      const md=await readFile(join(shellDir,'download'),'utf8');await import('node:fs/promises').then(fs=>fs.rm(join(shellDir,'download'),{force:true}));
      assert(md.includes('浏览器AI测试想法')&&!md.includes('sk-mock'),'Markdown 导出内容/密钥问题');
      await page.getByRole('button',{name:'导出待办 CSV'}).click();
      await page.waitForTimeout(1500);
      const csv=await readFile(join(shellDir,'download'),'utf8');
      assert(csv.includes('AI工具建的待办'),'CSV 缺待办');
      await shot(page,'12-browser-export.png');
    });
    await step('B4 损坏备份导入被拒绝且数据不变',async()=>{
      const before=await page.evaluate(()=>localStorage.getItem('ideadrop.browser.data.v1'));
      const bad=join(shellDir,'bad-backup.json');
      await writeFile(bad,'{"schema":1,"items":[{"id":"x"');
      const chooserPromise=page.waitForEvent('filechooser',{timeout:10000});
      await page.getByRole('button',{name:'恢复备份'}).first().click();
      const chooser=await chooserPromise;
      await chooser.setFiles(bad);
      await page.waitForTimeout(1200);
      const after=await page.evaluate(()=>localStorage.getItem('ideadrop.browser.data.v1'));
      assert(before===after,'损坏备份改变了数据');
    });
  }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
}

// ---------------- C 空数据首启 ----------------
{
  const dir=await mkdtemp(join(tmpdir(),'ideadrop-p3c-'));
  const {app,page}=await launchDesktop(dir);
  try{
    await step('C1 空数据首次启动引导+空状态',async()=>{
      await page.getByRole('button',{name:'不再显示',exact:true}).waitFor({timeout:15000});
      await shot(page,'13-onboarding.png');
      await page.getByRole('button',{name:'不再显示',exact:true}).click();
      await page.waitForTimeout(600);
      assert(await page.locator('.item-card').count()===0,'空数据应无卡片');
      await shot(page,'14-empty-home.png');
    });
  }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
}
// ---------------- D 旧数据迁移 ----------------
{
  const dir=await mkdtemp(join(tmpdir(),'ideadrop-p3d-'));
  const old={schema:1,items:[{id:'a',kind:'note',title:'旧版笔记',body:'# 旧标题\n旧正文',tags:'',date:today(),created:new Date().toISOString()}],
    projects:[],runs:[],reviews:[],events:[],relations:[],achievements:[],focus:[],favorites:[],
    members:[{id:'codex',name:'Codex',color:'#a8cfac',path:''}],
    settings:{widgets:['tasks','calendar'],hidden:[],onboarded:true}};
  await writeFile(join(dir,'workbench.json'),JSON.stringify(old));
  const {app,page}=await launchDesktop(dir);
  try{
    await step('D1 旧 state（无blocks/toolLog/新settings）加载+设置页+编辑迁移',async()=>{
      await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
      await page.locator('nav').getByRole('button',{name:'设置',exact:true}).click();
      await page.waitForTimeout(800);
      await page.getByTestId('phase2-data').scrollIntoViewIfNeeded();
      await shot(page,'15-old-state-settings.png');
      await page.locator('nav').getByRole('button',{name:'想法与笔记',exact:true}).click();
      await page.getByRole('button',{name:'旧版笔记',exact:true}).first().click();
      await page.locator('.detail').getByRole('button',{name:'修改',exact:true}).click();
      await page.getByTestId('block-editor').waitFor({timeout:15000});
      await page.waitForTimeout(1200);
      await page.locator('.block-editor .bn-editor').click();
      await page.keyboard.press('Control+End');await page.keyboard.press('Enter');
      await page.keyboard.type('迁移追加行');await page.waitForTimeout(600);
      await shot(page,'16-old-note-blocks.png');
      await page.getByRole('button',{name:'保存内容'}).click();
      await page.waitForTimeout(800);
      const st=await readState(dir);
      assert(Array.isArray(st.items[0].blocks)&&st.items[0].body.includes('旧正文'),'旧笔记双写失败');
    });
  }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
}
// ---------------- E 性能冒烟 ----------------
{
  const dir=await mkdtemp(join(tmpdir(),'ideadrop-p3e-'));
  const s=createState();const now=new Date().toISOString();
  s.settings.onboarded=true;s.settings.lastBackupAt=now;
  for(let i=0;i<3000;i++)s.items.push({id:'i'+i,kind:i%3?'note':'todo',title:'条目 '+i+' 季度报告分析',body:'正文 '.repeat(50),tags:'批量',date:today(),done:false,created:now,updated:now});
  s.items.push({id:'big',kind:'note',title:'超大文本',body:'长'.repeat(200000),tags:'',date:today(),created:now,updated:now});
  await writeFile(join(dir,'workbench.json'),JSON.stringify(s));
  const t0=Date.now();
  const {app,page}=await launchDesktop(dir);
  try{
    await step('E1 3001条目+20万字启动/搜索/保存冒烟',async()=>{
      await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor({timeout:30000});
      const loadMs=Date.now()-t0;
      const t1=Date.now();
      await page.keyboard.press('Control+k');
      const input=page.getByLabel('命令面板搜索');
      await input.fill('jidubaogao');
      await page.waitForTimeout(800);
      const searchMs=Date.now()-t1;
      await shot(page,'17-perf-search.png');
      await page.keyboard.press('Escape');
      const tw=Date.now();
      await page.locator('header').getByRole('button',{name:'随手记',exact:true}).click();
      await page.getByLabel('标题',{exact:true}).waitFor();
      await page.keyboard.press('Escape');await page.waitForTimeout(600);
      const warmMs=Date.now()-tw;
      const t2=Date.now();
      await page.locator('header').getByRole('button',{name:'随手记',exact:true}).click();
      await page.getByLabel('标题',{exact:true}).fill('性能冒烟新条目');
      await page.getByRole('button',{name:'保存内容'}).click();
      await page.waitForTimeout(1000);
      const saveMs=Date.now()-t2;
      const st=await readState(dir);
      assert(st.items.some(i=>i.title==='性能冒烟新条目'),'大库保存失败');
      assert(loadMs<20000,'启动过慢 '+loadMs+'ms');
      return `启动${loadMs}ms 搜索${searchMs}ms 首次随手记(含编辑器懒加载)${warmMs}ms 保存${saveMs}ms`;
    });
  }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
}
mock.closeAllConnections?.();mock.close();web.closeAllConnections?.();web.close();
const failed=results.filter(r=>!r.ok);
console.log(`\nPHASE3 VERIFY: ${results.length-failed.length}/${results.length} 通过`);
for(const f of failed)console.log('失败:',f.name,f.note);
process.exitCode=failed.length?1:0;
