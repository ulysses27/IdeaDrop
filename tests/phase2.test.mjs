import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createState} from '../src/domain.mjs';
import {itemToMarkdown,exportBundle,todosToCsv,itemsToCsv,bundleToSingleMarkdown} from '../src/export/exporters.mjs';
import {textToBlocks,blocksToMarkdown,ensureBlocks,normalizeBlocks} from '../src/blocks/blocks.mjs';
import {decideSync,canonicalStringify,validateWebDavUrl} from '../src/sync/syncCore.mjs';
import {classifyTool,needsConfirm,runToolLoop,redactForLog,BUILTIN_TOOLS} from '../src/mcp/mcpCore.mjs';
import {dueReminders,inQuietHours,filterNewReminders} from '../src/notify/reminders.mjs';
import * as security from '../src/security.mjs';
import * as syncCore from '../src/sync/syncCore.mjs';

const require=createRequire(import.meta.url);
const {createSync,folderBackend,webdavBackend}=require('../electron/sync.cjs');
const {McpClient,validateServerConfig}=require('../electron/mcp.cjs');

function seedState(){
  const s=createState();
  s.projects.push({id:'p1',title:'产品计划',body:'项目说明',created:'2027-01-01T00:00:00.000Z'});
  s.items.push(
    {id:'i1',kind:'idea',title:'一个想法',body:'第一行\n第二行',tags:'灵感 产品',date:'2027-01-01',projectId:'p1',created:'2027-01-01T01:00:00.000Z',memory:true},
    {id:'i2',kind:'todo',title:'交报告,带逗号',body:'',tags:'工作',date:'2027-01-02',priority:'重要',subtasks:'收集数据\n写结论',subDone:{0:true},done:false,created:'2027-01-01T02:00:00.000Z'},
    {id:'i3',kind:'note',title:'旧笔记',body:'# 标题\n- [x] 已做\n- [ ] 未做\n> 引用\n```js\ncode()\n```',tags:'复盘',date:'2027-01-01',created:'2027-01-01T03:00:00.000Z'},
    {id:'i4',kind:'note',title:'已删除',body:'不该导出',deleted:'2027-01-01T04:00:00.000Z',created:'2027-01-01T03:00:00.000Z'},
  );
  s.runs.push({id:'r1',title:'分析任务',status:'accepted',memberId:'codex',instruction:'分析',result:'结果正文',created:'2027-01-01T05:00:00.000Z'});
  s.members[0].api={baseUrl:'https://api.example.com',model:'m',apiKey:'sk-should-not-export'};
  return s;
}

test('Markdown 导出：frontmatter/标签/日期/子任务，删除项不导出，不含密钥',()=>{
  const s=seedState();
  const md=itemToMarkdown(s.items[1],{projectName:'产品计划'});
  assert.match(md,/^---\n/);assert.match(md,/title: "交报告,带逗号"|title: 交报告/);
  assert.match(md,/tags: \[工作\]/);assert.match(md,/date: 2027-01-02/);
  assert.match(md,/- \[x\] 收集数据/);assert.match(md,/- \[ \] 写结论/);
  const bundle=exportBundle(s);
  const paths=bundle.map(f=>f.path);
  assert.ok(paths.some(p=>p.startsWith('想法/'))&&paths.some(p=>p.startsWith('待办/'))
    &&paths.some(p=>p.startsWith('项目/'))&&paths.some(p=>p.startsWith('AI结果/'))
    &&paths.includes('待办.csv')&&paths.includes('全部条目.csv'));
  const all=bundle.map(f=>f.content).join('\n');
  assert.ok(!all.includes('不该导出'));assert.ok(!all.includes('sk-should-not-export'));
  assert.ok(bundleToSingleMarkdown(s).includes('# 一个想法'));
});

test('CSV 导出：BOM/引号转义/表头',()=>{
  const s=seedState();
  const csv=todosToCsv(s.items);
  assert.ok(csv.startsWith('\uFEFF标题,状态,日期'));
  assert.ok(csv.includes('"交报告,带逗号"'));
  assert.ok(itemsToCsv(s.items,()=>'产品计划').includes('想法,一个想法'));
});

test('块迁移：旧纯文本 -> 块 -> Markdown 不丢内容',()=>{
  const body='# 标题\n正文段落\n- [x] 已做\n- [ ] 未做\n- 普通列表\n1. 编号\n> 引用\n```js\ncode()\n```';
  const blocks=textToBlocks(body);
  assert.deepEqual(blocks.map(b=>b.type),
    ['heading','paragraph','checkListItem','checkListItem','bulletListItem','numberedListItem','quote','codeBlock']);
  assert.equal(blocks[2].props.checked,true);
  const md=blocksToMarkdown(blocks);
  for(const frag of ['# 标题','正文段落','- [x] 已做','- [ ] 未做','> 引用','code()'])assert.ok(md.includes(frag),frag);
  // ensureBlocks：无 blocks 从 body 迁移；有 blocks 优先
  assert.equal(ensureBlocks({body:'你好'})[0].content[0].text,'你好');
  assert.equal(ensureBlocks({body:'旧',blocks:[{type:'paragraph',content:[{type:'text',text:'新',styles:{}}]}]})[0].content[0].text,'新');
  // normalizeBlocks 剔除内部字段
  const norm=normalizeBlocks([{type:'paragraph',id:'x',props:{textAlignment:'left',bad:{nested:1}},
    content:[{type:'text',text:'hi',styles:{bold:true},extra:1}]}]);
  assert.deepEqual(norm,[{type:'paragraph',props:{textAlignment:'left'},content:[{type:'text',text:'hi',styles:{bold:true}}]}]);
});

test('同步决策：首次/上传/下载/冲突/清洗后未变',()=>{
  assert.equal(decideSync({localHash:'a',remoteHash:null,base:null}),'upload-first');
  assert.equal(decideSync({localHash:'a',remoteHash:'a',base:null}),'up-to-date');
  assert.equal(decideSync({localHash:'a',remoteHash:'b',base:null}),'conflict');
  const base={localHash:'a',remoteHash:'a'};
  assert.equal(decideSync({localHash:'b',remoteHash:'a',base}),'upload');
  assert.equal(decideSync({localHash:'a',remoteHash:'b',base}),'download');
  assert.equal(decideSync({localHash:'b',remoteHash:'c',base}),'conflict');
  // 下载应用后本地经清洗与远端不同，但两侧都没再变 -> 不误报冲突
  assert.equal(decideSync({localHash:'clean',remoteHash:'raw',base:{localHash:'clean',remoteHash:'raw'}}),'up-to-date');
  assert.equal(canonicalStringify({b:1,a:{d:2,c:3}}),canonicalStringify({a:{c:3,d:2},b:1}));
  assert.equal(validateWebDavUrl('http://dav.example.com').ok,false);
  assert.equal(validateWebDavUrl('https://dav.example.com/dav').ok,true);
  assert.equal(validateWebDavUrl('https://user:pw@dav.example.com').ok,false);
});

test('文件夹同步：上传/版本/下载审查/冲突副本不覆盖',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'ideadrop-sync-'));
  const sync=createSync(syncCore,security);
  const backend=folderBackend(dir);
  const s1=seedState();delete s1.members[0].api.apiKey;
  const first=await sync.syncNow(backend,s1,null);
  assert.equal(first.action,'upload-first');
  const versions=await readdir(path.join(dir,'versions'));
  assert.equal(versions.length,1);
  // 本地改动 -> 上传
  const s2=structuredClone(s1);s2.items[0].title='改过的想法';
  const up=await sync.syncNow(backend,s2,first.nextBase);
  assert.equal(up.action,'uploaded');
  // 另一台设备改远端 -> 本地未变时 download-pending，带风险清单（api 域名）
  const s3=structuredClone(s2);s3.items[0].title='远端改的';
  await sync.upload(backend,s3);
  const down=await sync.syncNow(backend,s2,up.nextBase);
  assert.equal(down.action,'download-pending');
  assert.ok(down.risks.some(r=>r.kind==='api-host'));
  // 两边都改 -> conflict：远端 latest 不被覆盖，冲突副本存在
  const s4=structuredClone(s2);s4.items[0].title='本地又改';
  const conflict=await sync.syncNow(backend,s4,up.nextBase);
  assert.equal(conflict.action,'conflict');
  const latest=JSON.parse(await readFile(path.join(dir,'ideadrop-latest.json'),'utf8'));
  assert.equal(latest.items[0].title,'远端改的');
  const copy=JSON.parse(await readFile(path.join(dir,conflict.conflictCopy),'utf8'));
  assert.equal(copy.items[0].title,'本地又改');
  // 保留本地：远端先存冲突副本再覆盖
  const kept=await sync.resolveKeepLocal(backend,s4);
  assert.ok(kept.conflictCopy.includes('远端'));
  const latest2=JSON.parse(await readFile(path.join(dir,'ideadrop-latest.json'),'utf8'));
  assert.equal(latest2.items[0].title,'本地又改');
});

test('WebDAV 同步：本地 mock 服务器全链路（PUT/GET/PROPFIND/鉴权）',async()=>{
  const http=await import('node:http');
  const store=new Map();
  const server=http.createServer((req,res)=>{
    const auth=req.headers.authorization||'';
    if(auth!=='Basic '+Buffer.from('user:pw').toString('base64')){res.writeHead(401);return res.end();}
    const key=decodeURIComponent(new URL(req.url,'http://x').pathname.replace(/^\//,''));
    if(req.method==='MKCOL'){res.writeHead(201);return res.end();}
    if(req.method==='PUT'){let body='';req.on('data',c=>body+=c);req.on('end',()=>{store.set(key,body);res.writeHead(201);res.end();});return;}
    if(req.method==='GET'){
      if(!store.has(key)){res.writeHead(404);return res.end();}
      res.writeHead(200,{'Content-Type':'application/json'});return res.end(store.get(key));
    }
    if(req.method==='PROPFIND'){
      const names=[...store.keys()].filter(k=>k.startsWith(key?key+'/':''));
      res.writeHead(207,{'Content-Type':'application/xml'});
      return res.end('<multistatus>'+names.map(n=>`<response><href>/${n}</href></response>`).join('')+'</multistatus>');
    }
    if(req.method==='DELETE'){store.delete(key);res.writeHead(204);return res.end();}
    res.writeHead(405);res.end();
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
    const base=`http://127.0.0.1:${server.address().port}/dav`;
    const backend=webdavBackend(base,'user','pw');
    assert.equal(await backend.test(),true);
    await assert.rejects(()=>webdavBackend(base,'user','wrong').test(),/鉴权失败/);
    const sync=createSync(syncCore,security);
    const s=seedState();delete s.members[0].api.apiKey;
    const first=await sync.syncNow(backend,s,null);
    assert.equal(first.action,'upload-first');
    assert.ok([...store.keys()].some(k=>k.includes('ideadrop-latest.json')));
    const again=await sync.syncNow(backend,s,first.nextBase);
    assert.equal(again.action,'up-to-date');
  }finally{server.closeAllConnections?.();server.close();}
});

test('MCP 工具分类与确认策略',()=>{
  assert.equal(classifyTool({name:'search_items',annotations:{readOnlyHint:true}}),'readonly');
  assert.equal(classifyTool({name:'delete_file'}),'danger');
  assert.equal(classifyTool({name:'frobnicate'}),'write');
  assert.equal(needsConfirm({name:'get_time'},'write'),false);
  assert.equal(needsConfirm({name:'create_todo'},'write'),true);
  assert.equal(needsConfirm({name:'get_time'},'all'),true);
  assert.equal(needsConfirm({name:'delete_file'},'none'),false);
  assert.ok(!redactForLog({token:'abc123',nested:{password:'pw'}}).includes('abc123'));
  assert.ok(BUILTIN_TOOLS.length>=4);
});

test('MCP tool-call 循环：确认/拒绝/重试/日志脱敏',async()=>{
  const tools=[{id:'builtin:search_items',name:'search_items',source:'builtin',annotations:{readOnlyHint:true},inputSchema:{type:'object',properties:{}}},
    {id:'builtin:create_todo',name:'create_todo',source:'builtin',inputSchema:{type:'object',properties:{}}}];
  let round=0;const logs=[];let createAttempts=0;
  const chat=async(messages)=>{
    round++;
    if(round===1)return {content:'',usage:{promptTokens:10,completionTokens:5,totalTokens:15},
      toolCalls:[{id:'c1',name:'builtin__search_items',args:'{"query":"报告"}'},
                 {id:'c2',name:'builtin__create_todo',args:'{"title":"新待办"}'}]};
    const toolMsgs=messages.filter(m=>m.role==='tool');
    return {content:'完成，工具结果 '+toolMsgs.length+' 条',usage:{promptTokens:5,completionTokens:5,totalTokens:10}};
  };
  const result=await runToolLoop({chat,tools,messages:[{role:'user',content:'查报告并建待办'}],
    confirm:async tool=>tool.name!=='create_todo', // 拒绝写操作
    callTool:async tool=>{if(tool.name==='create_todo'){createAttempts++;}return '找到 1 条';},
    onLog:e=>logs.push(e)});
  assert.match(result.text,/完成/);
  assert.equal(result.usage.totalTokens,25);
  assert.equal(createAttempts,0); // 被拒绝的工具没有真正执行
  assert.deepEqual(logs.map(l=>l.status),['ok','denied']);
  // 失败重试一次后成功
  let tries=0;round=0;
  const retry=await runToolLoop({tools:[tools[0]],messages:[],
    chat:async()=>{round++;return round===1?{toolCalls:[{id:'c9',name:'builtin__search_items',args:{}}]}:{content:'ok'};},
    confirm:async()=>true,
    callTool:async()=>{if(++tries===1)throw new Error('临时故障');return '好了';},
    onLog:e=>logs.push(e)});
  assert.equal(retry.text,'ok');assert.equal(tries,2);
});

test('MCP stdio 示例 server 全链路：initialize/tools/list/tools/call',async()=>{
  const client=new McpClient(validateServerConfig({id:'demo',name:'示例',transport:'stdio',
    command:process.execPath,args:[path.join(process.cwd(),'scripts/mcp-demo-server.mjs')]}));
  try{
    const tools=await client.listTools(10000);
    assert.deepEqual(tools.map(t=>t.name),['current_time','echo','add']);
    assert.equal(await client.callTool('add',{a:2,b:3},10000),'5');
    assert.equal(await client.callTool('echo',{text:'你好'},10000),'你好');
    await assert.rejects(()=>client.callTool('nope',{},10000),/未知工具/);
  }finally{client.close();}
  assert.throws(()=>validateServerConfig({id:'x',transport:'http',url:'http://example.com/mcp'}),/https/);
  assert.throws(()=>validateServerConfig({id:'x',transport:'stdio',command:''}),/启动命令/);
});

test('提醒：到期/逾期/待审核、勿扰、防重复',()=>{
  const s=seedState();
  s.items.push({id:'t-over',kind:'todo',title:'逾期事',date:'2026-12-30',done:false,created:'2026-12-29T00:00:00.000Z'},
    {id:'t-today',kind:'todo',title:'今天事',date:'2027-01-01',done:false,created:'2026-12-31T00:00:00.000Z'},
    {id:'t-future',kind:'todo',title:'未来事',date:'2027-01-05',done:false,created:'2026-12-31T00:00:00.000Z'});
  s.runs.push({id:'r-review',title:'待审任务',status:'review',sourceId:'i1',created:'2027-01-01T00:00:00.000Z'});
  const now=new Date(2027,0,1,10,0,0);
  const list=dueReminders(s,now,{});
  assert.deepEqual(list.map(r=>r.kind).sort(),['ai-review','todo-due','todo-overdue']);
  assert.equal(filterNewReminders(list,list.map(r=>r.key)).length,0);
  assert.equal(dueReminders(s,now,{notifyTodos:false}).length,1);
  assert.equal(inQuietHours(new Date(2027,0,1,23,0),{start:'22:00',end:'08:00'}),true);
  assert.equal(inQuietHours(new Date(2027,0,1,12,0),{start:'22:00',end:'08:00'}),false);
  assert.equal(inQuietHours(new Date(2027,0,1,3,0),{start:'22:00',end:'08:00'}),true);
});

test('全链路集成：mock OpenAI HTTP + 工具循环 + 内置工具 + 示例 MCP server',async()=>{
  const http=await import('node:http');
  const {executeBuiltinTool}=await import('../src/mcp/builtinTools.mjs');
  const {today,uid}=await import('../src/domain.mjs');
  let rounds=0;
  const server=http.createServer((req,res)=>{
    let body='';req.on('data',c=>body+=c);req.on('end',()=>{
      const payload=JSON.parse(body||'{}');rounds++;
      res.writeHead(200,{'Content-Type':'application/json'});
      if(rounds===1){
        assert.ok(payload.tools.length>=3);
        res.end(JSON.stringify({choices:[{message:{content:'',tool_calls:[
          {id:'c1',type:'function',function:{name:'builtin__search_items',arguments:'{"query":"报告"}'}},
          {id:'c2',type:'function',function:{name:'builtin__create_todo',arguments:'{"title":"AI 工具创建的待办"}'}},
          {id:'c3',type:'function',function:{name:'demo__add',arguments:'{"a":20,"b":22}'}},
        ]}}],usage:{prompt_tokens:100,completion_tokens:20,total_tokens:120}}));
      }else{
        const toolMsgs=payload.messages.filter(m=>m.role==='tool');
        res.end(JSON.stringify({choices:[{message:{content:'处理完毕，工具结果 '+toolMsgs.length+' 条'}}],
          usage:{prompt_tokens:80,completion_tokens:30,total_tokens:110}}));
      }
    });
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const client=new McpClient(validateServerConfig({id:'demo',transport:'stdio',
    command:process.execPath,args:[path.join(process.cwd(),'scripts/mcp-demo-server.mjs')]}));
  try{
    const state=seedState();
    const demoTools=await client.listTools(10000);
    const tools=[...BUILTIN_TOOLS.filter(t=>['search_items','create_todo'].includes(t.name)),
      ...demoTools.filter(t=>t.name==='add')];
    const logs=[];const confirmed=[];
    const result=await runToolLoop({
      tools,messages:[{role:'user',content:'查报告、建待办、算 20+22'}],policy:'write',
      chat:async(messages,openAiTools)=>{
        const res=await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`,{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({model:'mock',messages,tools:openAiTools})});
        const data=await res.json();const msg=data.choices[0].message;
        return {content:msg.content||'',usage:{promptTokens:data.usage.prompt_tokens,
          completionTokens:data.usage.completion_tokens,totalTokens:data.usage.total_tokens},
          toolCalls:(msg.tool_calls||[]).map(c=>({id:c.id,name:c.function.name,args:c.function.arguments}))};
      },
      confirm:async tool=>{confirmed.push(tool.name);return true;},
      callTool:async(tool,args)=>tool.source==='builtin'
        ?executeBuiltinTool(tool,args,{getState:()=>state,update:async fn=>fn(state),today,uid,kindNames:{todo:'待办',idea:'想法',note:'笔记'}})
        :client.callTool(tool.name,args,10000),
      onLog:e=>logs.push(e),
    });
    assert.match(result.text,/工具结果 3 条/);
    assert.equal(result.usage.totalTokens,230);
    assert.deepEqual(confirmed,['create_todo']); // 只读工具不确认，写操作确认
    assert.ok(state.items.some(i=>i.title==='AI 工具创建的待办'&&i.kind==='todo'));
    assert.deepEqual(logs.map(l=>l.status),['ok','ok','ok']);
    assert.equal(logs[2].result,'42');
  }finally{client.close();server.closeAllConnections?.();server.close();}
});
