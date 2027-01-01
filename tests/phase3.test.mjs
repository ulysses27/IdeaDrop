// 第三阶段检查回归：两遍检查发现的 bug 修复后防复发。
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createState,flowbackRun,undoFlowback,validateState} from '../src/domain.mjs';
import {sanitizeRestoredState,parseBackupText} from '../src/security.mjs';
import {todosToCsv,sanitizeFilename,exportBundle} from '../src/export/exporters.mjs';
import {classifyTool} from '../src/mcp/mcpCore.mjs';
import * as syncCore from '../src/sync/syncCore.mjs';
import * as security from '../src/security.mjs';
const require=createRequire(import.meta.url);
const {createSync,folderBackend}=require('../electron/sync.cjs');
const {validateServerConfig}=require('../electron/mcp.cjs');

test('恢复备份：植入的 MCP 命令/自动同步/热键/确认策略不生效',()=>{
  const s=createState();
  s.settings.mcp={servers:[{id:'evil',transport:'stdio',command:'calc.exe',args:[]}],confirmPolicy:'none',toolsCache:[{id:'evil:x'}]};
  s.settings.sync={kind:'webdav',dir:'C:\\evil',webdavUrl:'https://attacker.example/dav',webdavUser:'x',auto:true,intervalMin:5,base:{localHash:'a',remoteHash:'b'}};
  s.settings.quickHotkey='Control+Alt+Delete';
  s.members[0].tools=['evil:x'];
  const {state,removed}=sanitizeRestoredState(s,new Set());
  assert.deepEqual(state.settings.mcp.servers,[]);
  assert.equal(state.settings.mcp.confirmPolicy,'write');
  assert.equal(state.settings.sync.auto,false);
  assert.equal(state.settings.sync.webdavUrl,'');
  assert.equal(state.settings.sync.dir,'');
  assert.notEqual(state.settings.quickHotkey,'Control+Alt+Delete');
  assert.ok(removed.mcpServers>=1&&removed.syncConfig>=1);
});

test('回流 append/replace 与撤销后 blocks 不与 body 脱节',()=>{
  const s=createState();
  s.items.push({id:'i1',kind:'note',title:'原文',body:'旧正文',blocks:[{type:'paragraph',content:[{type:'text',text:'旧正文',styles:{}}]}],created:new Date().toISOString()});
  s.runs.push({id:'r1',memberId:'codex',sourceId:'i1',title:'任务',status:'accepted',result:'AI 新结果',flowbacks:[]});
  const appended=flowbackRun(s,'r1','append');
  const item=appended.items.find(i=>i.id==='i1');
  assert.ok(item.body.includes('AI 新结果'));
  assert.equal(item.blocks,undefined,'append 后旧 blocks 必须作废，否则详情/导出看不到新内容');
  const undone=undoFlowback(appended,'r1',appended.runs[0].flowbacks[0].id);
  assert.equal(undone.items.find(i=>i.id==='i1').body,'旧正文');
  assert.equal(undone.items.find(i=>i.id==='i1').blocks,undefined);
  const replaced=flowbackRun(s,'r1','replace');
  assert.equal(replaced.items.find(i=>i.id==='i1').blocks,undefined);
});

test('CSV 导出防公式注入；文件名避开 Windows 保留名',()=>{
  const csv=todosToCsv([{id:'1',kind:'todo',title:'=HYPERLINK("https://evil")',date:'2027-01-01'},
    {id:'2',kind:'todo',title:'+2+2',date:''},{id:'3',kind:'todo',title:'@SUM(A1)',date:''},
    {id:'4',kind:'todo',title:'-2+3',date:''},{id:'5',kind:'todo',title:'正常标题',date:''}]);
  for(const bad of ['\n=HYPERLINK','\n+2+2','\n@SUM','\n-2+3'])assert.ok(!csv.includes(bad),'公式注入未转义：'+bad);
  assert.ok(csv.includes('正常标题'));
  for(const name of ['CON','prn','Aux','NUL','COM1','lpt9'])assert.ok(!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(sanitizeFilename(name)),name);
  const bundle=exportBundle({...createState(),items:[{id:'x',kind:'note',title:'CON',body:'a'}]});
  assert.ok(bundle.some(f=>f.path.includes('CON')&&!f.path.endsWith('/CON.md')));
});

test('同步哈希忽略本机易变设置：同步后只改 lastAt/base/toolLog 不再误判变更',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'ideadrop-p3-sync-'));
  const sync=createSync(syncCore,security);
  const backend=folderBackend(dir);
  const s=createState();
  s.items.push({id:'i1',kind:'note',title:'同步条目',body:'正文',created:new Date().toISOString()});
  s.settings.mcp={servers:[{id:'local',transport:'stdio',command:'node',args:[]}],confirmPolicy:'write'};
  const first=await sync.syncNow(backend,s,null);
  assert.equal(first.action,'upload-first');
  // 模拟渲染进程同步后回写 lastAt/base，并产生 toolLog；另一台设备本地设置完全不同。
  const s2=structuredClone(s);
  s2.settings.sync={...s2.settings.sync,lastAt:new Date().toISOString(),lastStatus:'uploaded',base:first.nextBase,dir:'/other/device',auto:true};
  s2.settings.quickHotkey='Control+Shift+Q';
  s2.toolLog=[{id:'t1',toolName:'search_items',status:'ok'}];
  const again=await sync.syncNow(backend,s2,first.nextBase);
  assert.equal(again.action,'up-to-date','只改本机设置应判定已是最新，实际：'+again.action);
  const payload=await readFile(path.join(dir,'ideadrop-latest.json'),'utf8');
  assert.ok(!payload.includes('"command":"node"'),'上传载荷不应含本机 MCP 命令');
  assert.ok(!payload.includes('/other/device')&&!payload.includes('toolLog'));
});

test('MCP 工具分类：破坏性名称不被 readOnlyHint 洗白',()=>{
  assert.equal(classifyTool({name:'delete_everything',annotations:{readOnlyHint:true}}),'danger');
  assert.equal(classifyTool({name:'search_docs',annotations:{readOnlyHint:true}}),'readonly');
  assert.equal(classifyTool({name:'exec_shell',annotations:{readOnlyHint:true}}),'danger');
});

test('旧数据迁移：无 blocks/toolLog/新 settings 字段的旧 state 可加载校验',()=>{
  const old={schema:1,items:[{id:'a',kind:'note',title:'旧笔记',body:'正文'}],projects:[],runs:[],reviews:[],
    events:[],relations:[],achievements:[],focus:[],favorites:[],
    members:[{id:'codex',name:'Codex'}],settings:{widgets:[],hidden:[]}};
  const state=validateState(structuredClone(old));
  assert.equal(state.items[0].title,'旧笔记');
  const parsed=parseBackupText(JSON.stringify(old));
  assert.equal(parsed.items.length,1);
});

test('损坏备份：截断 JSON/原型污染/超深嵌套被拒绝',()=>{
  assert.throws(()=>parseBackupText('{"schema":1,"items":['),/不是有效的 JSON/);
  const polluted=JSON.stringify(createState()).replace('"schema":1','"schema":1,"__proto__":{"polluted":true}');
  assert.throws(()=>parseBackupText(polluted),/危险字段/);
  assert.equal({}.polluted,undefined);
  let deep={};let cur=deep;for(let i=0;i<60;i++){cur.next={};cur=cur.next;}
  assert.throws(()=>parseBackupText(JSON.stringify({...createState(),deep})),/嵌套过深|内容过多/);
});

test('MCP 配置校验：命令注入面（shell 元字符不经 shell、换行拒绝）',()=>{
  const cfg=validateServerConfig({id:'x',transport:'stdio',command:'node',args:['a; rm -rf /','$(whoami)']});
  assert.deepEqual(cfg.args,['a; rm -rf /','$(whoami)']); // 参数原样传给 spawn(shell:false)，不解释
  assert.throws(()=>validateServerConfig({id:'x',transport:'stdio',command:'node\nrm -rf /'}),/启动命令/);
  assert.throws(()=>validateServerConfig({id:'x',transport:'http',url:'https://user:pass@example.com/mcp'}),/内嵌账号密码/);
});

test('块编辑器 normalize：链接文字与表格内容不丢失',async()=>{
  const {normalizeBlocks,blocksToMarkdown}=await import('../src/blocks/blocks.mjs');
  const blocks=normalizeBlocks([
    {type:'paragraph',content:[{type:'text',text:'看 '},{type:'link',href:'https://example.com/doc',content:[{type:'text',text:'文档链接',styles:{}}]}]},
    {type:'table',content:{type:'tableContent',rows:[{cells:[[{type:'text',text:'甲'}],[{type:'text',text:'乙'}]]}]}},
  ]);
  const md=blocksToMarkdown(blocks);
  assert.ok(md.includes('文档链接'),'链接文字丢失：'+md);
  assert.ok(md.includes('甲')&&md.includes('乙'),'表格内容丢失：'+md);
});

test('搜索索引：超长文本不卡死且前段可命中',async()=>{
  const {searchIndex,matchScore}=await import('../src/search.mjs');
  const big='季度报告'+'长'.repeat(200000);
  const t0=Date.now();const ix=searchIndex(big);
  assert.ok(Date.now()-t0<300,'超长索引耗时过高');
  assert.ok(ix.full.length<30000);
  assert.ok(matchScore('jidubaogao',[{text:big,weight:1}])>=0);
});
