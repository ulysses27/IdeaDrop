// 重新设计 6/7/11 落地断言（2027-01-02）。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeBlocks,blocksToMarkdown,tableRows,blockExportPlaceholder} from '../src/blocks/blocks.mjs';
import {mergeSyncStates,syncStateSummary,syncDiffExamples,syncPendingOf} from '../src/sync/syncCore.mjs';
import {FOCUS_DURATION_PRESETS,normalizeFocusMinutes,isFocusPreset,focusDurationSec,createFocusSession,settleFocus} from '../src/focus/focusSession.mjs';
import {itemToMarkdown} from '../src/export/exporters.mjs';

const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/redesign-landing.css',import.meta.url),'utf8');
const editor=readFileSync(new URL('../src/phase2/BlockEditor.tsx',import.meta.url),'utf8');
const view=readFileSync(new URL('../src/phase2/BlockView.tsx',import.meta.url),'utf8');

test('6 同步冲突：智能合并并集、同 id 取较新、设置保留本机',()=>{
  const local={items:[{id:'1',title:'本机新',updated:'2027-01-02T10:00:00Z',done:true}],
    settings:{theme:'dark'},notifications:[{id:'n1',read:true,created:'2027-01-02'}]};
  const remote={items:[{id:'1',title:'云端旧',updated:'2027-01-01T10:00:00Z'},
    {id:'2',title:'云端独有',updated:'2027-01-02T09:00:00Z'}],
    settings:{theme:'light'},notifications:[{id:'n1',read:false,created:'2027-01-02'}]};
  const merged=mergeSyncStates(local,remote);
  assert.equal(merged.items.length,2);
  assert.equal(merged.items.find(i=>i.id==='1').title,'本机新');
  assert.equal(merged.settings.theme,'dark');
  assert.equal(merged.notifications[0].read,true);
  assert.equal(syncStateSummary(merged).total,2);
  assert.ok(syncDiffExamples(local,remote).some(d=>d.side==='changed'));
  assert.equal(syncPendingOf('conflict'),'conflict');
  assert.equal(syncPendingOf('download-pending'),'download-pending');
  assert.equal(syncPendingOf('uploaded'),'');
});

test('6 双入口接线：顶栏感叹号、通知直达、处理完清除 pending',()=>{
  assert.ok(app.includes('sync-pending-btn')&&app.includes('打开冲突审查'));
  assert.ok(app.includes("n.key==='sync-pending'"));
  assert.ok(app.includes('智能合并（推荐）')&&app.includes('一键下载'));
  assert.ok(app.includes("pending:''"));
  assert.ok(app.includes('sync-compare')&&app.includes('保留本机')&&app.includes('保留云端'));
});

test('7 表格保留结构、导出 Markdown 表格',()=>{
  const blocks=normalizeBlocks([{type:'table',content:{type:'tableContent',rows:[
    {cells:[[{type:'text',text:'项目'}],[{type:'text',text:'进度'}]]},
    {cells:[[{type:'text',text:'IdeaDrop'}],[{type:'text',text:'90%'}]]}]}}]);
  assert.equal(blocks[0].type,'table');
  assert.deepEqual(tableRows(blocks[0]),[['项目','进度'],['IdeaDrop','90%']]);
  const md=blocksToMarkdown(blocks);
  assert.ok(md.includes('| 项目 | 进度 |')&&md.includes('| IdeaDrop | 90% |'));
});

test('7 图片/未知块导出占位说明+原文件引用，不静默丢',()=>{
  const md=blocksToMarkdown([
    {type:'paragraph',content:[{type:'text',text:'前'}]},
    {type:'image',props:{url:'https://example.com/cover.png'}},
    {type:'video',props:{url:'https://example.com/a.mp4',name:'演示.mp4'}},
    {type:'mysteryBlock',content:[{type:'text',text:'保留我'}]},
    {type:'paragraph',content:[{type:'text',text:'后'}]},
  ]);
  assert.ok(md.includes('[图片块：cover.png，导出为附件链接]'));
  assert.ok(md.includes('原文件：https://example.com/cover.png'));
  assert.ok(md.includes('[视频块：演示.mp4'));
  assert.ok(md.includes('[不支持的块：mysteryBlock')&&md.includes('保留我'));
  assert.ok(md.indexOf('前')<md.indexOf('图片块')&&md.indexOf('图片块')<md.indexOf('后'));
  assert.ok(blockExportPlaceholder({type:'divider'})==='---');
  const itemMd=itemToMarkdown({title:'笔记',kind:'note',blocks:[{type:'image',props:{url:'https://x/y.png'}}]});
  assert.ok(itemMd.includes('[图片块：y.png'));
});

test('7 插入菜单分组、详情渲染图片表格占位',()=>{
  assert.ok(editor.includes("'媒体与结构'")&&editor.includes("'基础'"));
  assert.ok(editor.includes('SuggestionMenuController'));
  assert.ok(view.includes('block-table')&&view.includes('block-image')&&view.includes('block-media-placeholder'));
});

test('11 专注五档、自定义归一、90 分钟可达',()=>{
  assert.deepEqual(FOCUS_DURATION_PRESETS,[15,25,45,90]);
  assert.equal(normalizeFocusMinutes(90),90);
  assert.equal(normalizeFocusMinutes(0),1);
  assert.equal(normalizeFocusMinutes(9999),480);
  assert.equal(normalizeFocusMinutes('x'),25);
  assert.ok(isFocusPreset(45)&&!isFocusPreset(30));
  assert.equal(focusDurationSec(90),5400);
  const session=createFocusSession('',focusDurationSec(90),0);
  assert.equal(settleFocus(session,5400*1000).seconds,5400); // 长跑选手 target 5400 秒可达
  assert.ok(app.includes('focus-duration-chip')&&app.includes('自定义专注分钟'));
  assert.ok(!app.includes('<small>今日 {todayMin} 分钟</small>')); // 圆环内不再重复今日分钟（标题行 pill 保留）
  assert.ok(css.includes('.focus-duration-custom input{width:52px;padding:0')); // 全局 input padding 不再裁掉「自定义」
  assert.ok(css.includes('margin:2px 0 20px')); // 时长胶囊与圆环之间留白
});

test('11 圆环与开始按钮同为蓝色、不同色度',()=>{
  assert.ok(css.includes('--focus-ring-blue:#7db3ff'));
  assert.ok(css.includes('--focus-btn-blue:#1f6ae1'));
  assert.ok(css.includes('.focus-ring-arc{stroke:var(--focus-ring-blue)}'));
  assert.ok(css.includes('.btn-outline-focus{background:var(--focus-btn-blue)'));
  assert.ok(css.includes('.theme-dark')&&css.includes('prefers-reduced-motion'));
});

test('11 字体与圆环比例（A 版大圆环覆盖层）、蓝色不变',()=>{
  const focusA=readFileSync(new URL('../src/focus-a.css',import.meta.url),'utf8');
  assert.ok(focusA.includes('.focus-a-card .focus-ring{width:224px;height:224px'));
  assert.ok(focusA.includes('font-size:36px;font-weight:700'));
  assert.ok(css.includes('font-size:13px;font-weight:700')); // 时长胶囊
  assert.ok(css.includes('gap:7px')); // 胶囊间距同效果图
  assert.ok(css.includes('--focus-ring-blue:#7db3ff')&&css.includes('--focus-btn-blue:#1f6ae1'));
});
