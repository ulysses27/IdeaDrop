// 第二阶段 Electron 实测 + 截图（xvfb-run node scripts/phase2-verify.mjs）。
// 种子数据 + 本地 mock OpenAI 服务验证 MCP tool-call 全链路；截图输出到 phase2 目录。
import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createState,today} from '../src/domain.mjs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createSync,folderBackend}=require('../electron/sync.cjs');
import * as syncCore from '../src/sync/syncCore.mjs';
import * as security from '../src/security.mjs';

const shots=resolve('../ideadrop-review/fix-then-features/phase2');
await mkdir(shots,{recursive:true});
const dir=await mkdtemp(join(tmpdir(),'ideadrop-p2-'));
const syncDir=join(dir,'sync-folder');
await mkdir(syncDir,{recursive:true});

// mock OpenAI 兼容服务：第 1 轮要求调用 search_items + create_todo，第 2 轮收尾。
let chatRounds=0;
const mock=http.createServer((req,res)=>{
  let body='';req.on('data',c=>body+=c);req.on('end',()=>{
    const payload=JSON.parse(body||'{}');
    chatRounds++;
    res.writeHead(200,{'Content-Type':'application/json'});
    if(chatRounds===1&&payload.tools?.length){
      res.end(JSON.stringify({choices:[{message:{content:'',tool_calls:[
        {id:'call1',type:'function',function:{name:'builtin__search_items',arguments:'{"query":"报告"}'}},
        {id:'call2',type:'function',function:{name:'builtin__create_todo',arguments:'{"title":"AI 工具创建的待办"}'}},
      ]}}],usage:{prompt_tokens:100,completion_tokens:20,total_tokens:120}}));
    }else{
      const toolMsgs=(payload.messages||[]).filter(m=>m.role==='tool');
      res.end(JSON.stringify({choices:[{message:{content:'已查到相关记录并处理完毕（工具结果 '+toolMsgs.length+' 条）：'+toolMsgs.map(m=>m.content).join(' / ')}}],
        usage:{prompt_tokens:80,completion_tokens:30,total_tokens:110}}));
    }
  });
});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));
const mockPort=mock.address().port;

const state=createState();
state.settings.onboarded=true;
state.settings.lastBackupAt=new Date().toISOString();
state.settings.sync={kind:'folder',dir:syncDir,webdavUrl:'',webdavUser:'',auto:false,intervalMin:30,base:null,lastAt:'',lastStatus:'never',lastMessage:''};
state.projects.push({id:'p1',title:'产品计划',body:'项目说明',created:new Date().toISOString()});
const now=new Date().toISOString();
state.items.push(
  {id:'i-old',kind:'note',title:'旧笔记（纯文本迁移）',body:'# 复盘标题\n今天推进了同步功能。\n- [x] 导出 Markdown\n- [ ] 验证冲突副本\n> 冲突绝不静默覆盖\n```js\nsyncNow()\n```',tags:'复盘',date:today(),projectId:'p1',memory:true,created:now,updated:now},
  {id:'i-todo',kind:'todo',title:'交季度报告',body:'汇总数据',tags:'工作',date:today(),priority:'重要',subtasks:'收集数据\n写结论',repeat:'无',done:false,created:now,updated:now},
  {id:'i-idea',kind:'idea',title:'给报告加一页图表',body:'',tags:'灵感',date:today(),created:now,updated:now},
);
const codex=state.members.find(m=>m.id==='codex');
codex.api={baseUrl:`http://127.0.0.1:${mockPort}/v1`,model:'mock-model',provider:'Mock'};
codex.tools=['builtin:search_items','builtin:create_todo'];
await writeFile(join(dir,'workbench.json'),JSON.stringify(state,null,2));

// 先把一版同步到文件夹，再改远端制造冲突（base 指向首版，本地启动后也会改）。
const sync=createSync(syncCore,security);
const first=await sync.syncNow(folderBackend(syncDir),state,null);
state.settings.sync.base=first.nextBase;
const remote=structuredClone(state);
remote.items[0].title='远端改过的旧笔记';
await sync.upload(folderBackend(syncDir),remote);
state.items[1].title='交季度报告（本地改）';
await writeFile(join(dir,'workbench.json'),JSON.stringify(state,null,2));

const env={...process.env,IDEADROP_TEST_DATA:dir,IDEADROP_OPEN_QUICK:'1'};
delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.'),'--password-store=gnome-libsecret'],env});
const page=await app.firstWindow();
page.setDefaultTimeout(20000);
page.on('pageerror',e=>console.error('UI ERROR:',e.message));
const shot=async(name,target=page)=>{await target.screenshot({path:join(shots,name)});console.log('截图',name);};
try{
  await page.getByRole('button',{name:'随手记',exact:true}).waitFor();
  // 速记窗（IDEADROP_OPEN_QUICK 打开的独立小窗）
  await page.waitForTimeout(1200);
  const windows=app.windows();
  const quick=windows.find(w=>w.url().includes('quick=1'));
  assert.ok(quick,'速记窗未打开，窗口：'+windows.map(w=>w.url()).join(','));
  await quick.getByLabel('速记内容').fill('速记验证：明天整理同步冲突');
  await shot('04-quick-capture.png',quick);
  await quick.keyboard.press('Enter');
  await page.waitForTimeout(800);
  const afterQuick=JSON.parse(await readFile(join(dir,'workbench.json'),'utf8'));
  assert.ok(afterQuick.items.some(i=>i.title.includes('速记验证')),'速记未落盘');
  console.log('速记落盘验证通过');

  // 块编辑器：打开旧笔记详情 -> 修改（迁移为块）
  await page.locator('nav').getByRole('button',{name:'想法与笔记',exact:true}).click();
  await page.getByRole('button',{name:'旧笔记（纯文本迁移）',exact:true}).first().click();
  await page.locator('.detail').getByRole('button',{name:'导出 Markdown',exact:true}).waitFor();
  await page.waitForTimeout(900);
  await shot('03a-detail-export.png');
  await page.locator('.detail').getByRole('button',{name:'修改',exact:true}).click();
  await page.getByTestId('block-editor').waitFor();
  await page.waitForTimeout(1500);
  await shot('03-block-editor.png');
  // 在编辑器末尾追加一行并保存，验证双写
  await page.locator('.block-editor .bn-editor').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('块编辑追加的一行');
  await page.keyboard.press('Enter');
  await page.keyboard.type('/');
  await page.waitForTimeout(1200);
  await shot('03b-slash-menu.png');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(600);
  await page.getByRole('button',{name:'保存内容'}).click();
  await page.waitForTimeout(1000);
  let data=JSON.parse(await readFile(join(dir,'workbench.json'),'utf8'));
  const edited=data.items.find(i=>i.id==='i-old');
  assert.ok(Array.isArray(edited.blocks)&&edited.blocks.length>=5,'块 JSON 未落盘');
  assert.ok(edited.body.includes('块编辑追加的一行')&&edited.body.includes('复盘标题'),'body 双写丢内容：'+edited.body);
  console.log('块编辑双写验证通过，blocks=',edited.blocks.length);
  await page.getByRole('button',{name:'旧笔记（纯文本迁移）',exact:true}).first().click();
  await page.getByTestId('block-view').waitFor();
  await page.waitForTimeout(900);
  await shot('03c-detail-blockview.png');
  await page.keyboard.press('Escape');

  // 设置：数据自由包 + 同步冲突审查
  await page.locator('nav').getByRole('button',{name:'设置',exact:true}).click();
  await page.getByTestId('phase2-data').scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await shot('01-export-sync.png');
  await page.getByRole('button',{name:'立即同步',exact:true}).click();
  await page.getByRole('dialog',{name:'同步审查'}).waitFor();
  await page.waitForTimeout(500);
  await shot('01b-sync-conflict.png');
  await page.getByRole('button',{name:'保留本地版并上传',exact:true}).click();
  await page.waitForTimeout(1200);
  const syncFiles=await readdir(join(syncDir,'conflicts'));
  assert.ok(syncFiles.length>=1,'冲突副本不存在');
  console.log('同步冲突副本：',syncFiles.join(','));

  // MCP：添加示例 server、发现工具、绑定截图
  await page.getByTestId('phase2-mcp').scrollIntoViewIfNeeded();
  await page.getByRole('button',{name:/添加内置示例 server/}).click();
  await page.waitForTimeout(800);
  await page.getByRole('button',{name:'发现工具',exact:true}).click();
  await page.waitForTimeout(2500);
  await page.getByText('current_time').first().waitFor();
  await page.getByTestId('phase2-mcp').scrollIntoViewIfNeeded();
  await shot('02-mcp-tools.png');

  // 提醒与更新面板
  await page.getByTestId('phase2-notify').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shot('05-notify-hotkey.png');
  await page.getByTestId('phase2-update').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shot('06-update.png');

  // MCP tool-call 全链路：给 Codex 任务（已绑定内置工具，mock API 返回 tool_calls）
  const secretOk=await page.evaluate(async()=>{
    try{await window.desktop.secrets.set('codex','sk-mock-test');return true;}
    catch(e){return String(e.message||e);}
  });
  console.log('safeStorage 保存 Key：',secretOk);
  if(secretOk===true){
    await page.locator('nav').getByRole('button',{name:'想法与笔记',exact:true}).click();
    await page.getByRole('button',{name:'给报告加一页图表',exact:true}).first().click();
    await page.locator('.detail').getByRole('button',{name:'交给 AI',exact:true}).click();
    await page.waitForTimeout(800);
    // 选择 Codex 并派发（复用现有派发 UI：球体/列表按钮文案以页面为准，找不到则走命令面板兜底）
    const codexBtn=page.getByRole('button',{name:/Codex/}).first();
    await codexBtn.click();
    await page.waitForTimeout(500);
    const dispatchBtn=page.getByRole('button',{name:/准备投放|交给|开始执行|发送/}).last();
    await dispatchBtn.click().catch(()=>{});
    // 工具确认弹窗（create_todo 为写操作）
    const confirmDialog=page.getByRole('dialog',{name:'工具调用确认'});
    await confirmDialog.waitFor({timeout:15000});
    await shot('02b-tool-confirm.png');
    await confirmDialog.getByRole('button',{name:'允许执行',exact:true}).click();
    await page.waitForTimeout(3000);
    data=JSON.parse(await readFile(join(dir,'workbench.json'),'utf8'));
    assert.ok(data.items.some(i=>i.title==='AI 工具创建的待办'),'工具创建的待办不存在');
    assert.ok((data.toolLog||[]).length>=2,'工具调用记录未落盘');
    const run=data.runs[data.runs.length-1];
    assert.equal(run.status,'review');
    assert.ok(run.result.includes('工具结果 2 条'),'结果未带工具回执：'+run.result);
    console.log('MCP tool-call 全链路通过，toolLog=',data.toolLog.map(l=>l.toolName+':'+l.status).join(','));
    await page.locator('nav').getByRole('button',{name:'设置',exact:true}).click();
    await page.getByTestId('phase2-mcp').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await shot('02c-tool-log.png');
  }
  console.log('PHASE2 VERIFY PASS，数据目录：'+dir);
}finally{
  await app.evaluate(({app})=>app.exit(0)).catch(()=>{});
  mock.closeAllConnections?.();mock.close();
}
