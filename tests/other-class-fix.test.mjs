// 其他类 22/26/27/30 修复断言（2027-01-02；29 隐藏成就为稀有度标签，保留直接列出）。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mcpSecretIds,knownSecretIds,orphanSecretIds,orphanSecretLabel} from '../src/secret-orphans.mjs';
import {exportBundle,bundleToSingleMarkdown,todosToCsv,itemsToCsv} from '../src/export/exporters.mjs';
import {createState} from '../src/domain.mjs';
import {makeNotification} from '../src/notifications.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const app=read('../src/App.tsx'),phase2=read('../src/phase2/Phase2Panel.tsx'),
  memory=read('../src/Memory.tsx'),aiClient=read('../src/aiClient.ts');

test('22 孤儿判定：现存成员/MCP/WebDAV 不算孤儿，删后成孤儿',()=>{
  const state={members:[{id:'codex'}],settings:{mcp:{servers:[{id:'s1',headerKeys:['Authorization'],envKeys:['API_KEY']}]}}};
  assert.deepEqual(mcpSecretIds(state.settings.mcp.servers[0]).sort(),['mcp-s1-API_KEY','mcp-s1-Authorization']);
  assert.ok(knownSecretIds(state).has('webdav-password'));
  assert.deepEqual(orphanSecretIds(['codex','mcp-s1-API_KEY','webdav-password','gone-member','mcp-old-TOKEN'],state),
    ['gone-member','mcp-old-TOKEN']);
  assert.match(orphanSecretLabel('mcp-old-TOKEN'),/MCP/);
  assert.match(orphanSecretLabel('gone-member'),/成员/);
});

test('22 删除成员/MCP 一并清密钥，存量孤儿可见可删',()=>{
  assert.match(app,/cd\.kind==='member'[\s\S]{0,200}clearApiKey\(cd\.id\)/);
  assert.match(app,/API Key 会一并清理/);
  assert.match(app,/孤儿密钥（\{orphanKeys\.length\}）/);
  assert.match(app,/删除孤儿密钥/);
  assert.match(aiClient,/listStoredKeyIds/);
  assert.match(phase2,/mcpSecretIds\(server\)[\s\S]{0,120}secrets\.clear/);
  assert.doesNotMatch(phase2,/可在系统凭据中另行清理/);
});

test('26 浏览器版导出全部含真 CSV，标签与实际一致',()=>{
  const state=createState();
  state.items=[{id:'t1',kind:'todo',title:'待办一',date:'2027-01-02'}];
  const files=exportBundle(state);
  assert.ok(files.some(f=>f.path==='待办.csv'&&f.content.includes('待办一')));
  assert.ok(files.some(f=>f.path==='全部条目.csv'));
  assert.ok(todosToCsv(state.items).includes('待办一'));
  assert.ok(itemsToCsv(state.items).includes('待办一'));
  assert.ok(!bundleToSingleMarkdown(state).includes('.csv'));
  // 浏览器分支除合并 Markdown 外还下载两份 CSV
  assert.match(phase2,/downloadBlob\('待办\.csv'/);
  assert.match(phase2,/downloadBlob\('全部条目\.csv'/);
  assert.match(phase2,/导出全部（Markdown\+CSV）/);
});

test('27 记忆空间文案不再误导拖拽加入',()=>{
  assert.doesNotMatch(memory,/把想法、照片拖进这里/);
  assert.doesNotMatch(memory,/拖卡片进来加入记忆/);
  assert.match(memory,/在想法与笔记、素材里把内容加入记忆/);
  assert.match(memory,/点选星点看详情，或写下一份记忆/);
});

test('30 快捷键表补 Ctrl+B，缓慢旋转禁用有说明',()=>{
  assert.match(app,/Ctrl\/⌘ \+ B/);
  assert.match(app,/折叠 \/ 展开左侧导航/);
  assert.match(memory,/已开启减少动态效果，缓慢旋转不可用/);
  assert.match(memory,/memory-rotate-note/);
});

test('走查顺手修：通知标题不再只有类名',()=>{
  assert.equal(makeNotification({text:'审核通过，可在下方一键回流结果'}).title,'审核通过，可在下方一键回流结果');
  assert.match(makeNotification({text:'已准备任务：未配置 API'}).title,/已准备任务/);
});
