import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {groupTodos,subtaskProgress,ideaNoteCounts,filterIdeasNotes,itemExcerpt,parseTags,
 isPendingFile,fileInboxCounts,filterFiles,fileMeta,formatFileSize,SETTINGS_SECTIONS} from '../src/domain.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const todo=(id,extra={})=>({id,kind:'todo',title:id,date:'',priority:'普通',...extra});

test('阶段2待办分组: 逾期/今日/未来/待安排/已完成，未来不并入待安排',()=>{
 const groups=groupTodos([
  todo('future2',{date:'2027-01-10'}),todo('overdue-new',{date:'2027-01-01'}),
  todo('today-normal',{date:'2027-01-02'}),todo('unscheduled'),
  todo('overdue-old',{date:'2026-12-30',priority:'紧急'}),
  todo('today-urgent',{date:'2027-01-02',priority:'紧急'}),
  todo('future1',{date:'2027-01-05',priority:'重要'}),
  todo('done-old',{date:'2026-12-01',done:true,completedAt:'2027-01-01T10:00:00Z'}),
  todo('done-new',{date:'2027-01-02',done:true,completedAt:'2027-01-02T09:00:00Z'}),
  todo('deleted',{date:'2026-01-01',deleted:'2027-01-01'}),
  {id:'idea1',kind:'idea',title:'不是待办',date:'2026-01-01'},
  todo('bad-date',{date:'不是日期'}),
 ],'2027-01-02');
 assert.deepEqual(groups.map(g=>g.id),['overdue','today','future','unscheduled','done']);
 assert.deepEqual(groups.map(g=>g.label),['逾期','今日','未来','待安排','已完成']);
 const byId=Object.fromEntries(groups.map(g=>[g.id,g.items.map(i=>i.id)]));
 assert.deepEqual(byId.overdue,['overdue-old','overdue-new']);       // 日期近→远（越久越靠前）
 assert.deepEqual(byId.today,['today-urgent','today-normal']);       // 今日按优先级
 assert.deepEqual(byId.future,['future1','future2']);                 // 未来单列，不混待安排
 assert.deepEqual(byId.unscheduled,['unscheduled','bad-date']);      // 无/坏日期归待安排
 assert.deepEqual(byId.done,['done-new','done-old']);                 // 已完成新→旧
 assert.deepEqual(groupTodos(null,'2027-01-02').map(g=>g.items.length),[0,0,0,0,0]);
});

test('阶段2待办卡片: 子任务进度与优先级/重复标识露出',()=>{
 assert.deepEqual(subtaskProgress({subtasks:'查资料\n写大纲\n做图',subDone:{0:true,2:true}}),{done:2,total:3});
 assert.deepEqual(subtaskProgress({subtasks:'  \n\n'}),null);
 assert.equal(subtaskProgress(null),null);
 const app=read('src/App.tsx');
 assert.match(app,/groupTodos\(filtered,todayStr\)/);
 assert.match(app,/<details key=\{g\.id\} className="todo-group done-group">/); // 已完成默认折叠置底
 assert.doesNotMatch(app,/done-group" open/);
 assert.match(app,/meta-chip priority-/);assert.match(app,/子任务 \{sub\.done\}\/\{sub\.total\}/);
 assert.match(app,/\{i\.repeat\}重复/);
});

test('阶段2想法与笔记: 筛选计数、图标区分、摘录与标签',()=>{
 const items=[
  {id:'i1',kind:'idea',title:'想法一'},{id:'n1',kind:'note',title:'笔记一'},
  {id:'i2',kind:'idea',title:'想法二',deleted:'2027-01-01'},{id:'t1',kind:'todo',title:'待办'},
 ];
 assert.deepEqual(ideaNoteCounts(items),{all:2,idea:1,note:1});
 assert.deepEqual(filterIdeasNotes(items,'note').map(i=>i.id),['n1']);
 assert.deepEqual(filterIdeasNotes(items,'all').map(i=>i.id),['i1','n1']);
 assert.deepEqual(filterIdeasNotes(items,'乱填').map(i=>i.id),['i1','n1']); // 非法筛选按全部
 assert.equal(itemExcerpt('# 标题\n- 第一点\n\n第二段   文字'),'标题 第一点 第二段 文字');
 assert.ok(itemExcerpt('长'.repeat(200)).endsWith('…'));
 assert.equal(itemExcerpt(''),'' );
 assert.deepEqual(parseTags('AI， 复盘 AI、灵感;复盘'),['AI','复盘','灵感']);
 const app=read('src/App.tsx');
 assert.match(app,/aria-label="想法与笔记筛选"/);
 assert.match(app,/NotebookText/);                    // 笔记图标与想法 Lightbulb 区分
 assert.match(app,/className="item-excerpt"/);
 assert.match(app,/className="item-tags"/);
 const css=read('src/nav-fix.css');
 assert.match(css,/\.item-excerpt\{[^}]*-webkit-line-clamp:2/); // 摘录截断 2 行
});

test('阶段2素材收件箱: 待整理判定/筛选/类型/大小',()=>{
 const projects=[{id:'p1',title:'项目一'},{id:'p2',title:'归档项目',archived:true}];
 const files=[
  {id:'f1',kind:'file',title:'a.png',projectId:''},
  {id:'f2',kind:'file',title:'b.docx',projectId:'p1'},
  {id:'f3',kind:'file',title:'c.mp4',projectId:'已删除的项目'},
  {id:'f4',kind:'file',title:'d.zip',projectId:'p2'},
  {id:'f5',kind:'file',title:'e.pdf',projectId:'',deleted:'2027-01-01'},
 ];
 assert.equal(isPendingFile(files[0],projects),true);
 assert.equal(isPendingFile(files[1],projects),false);
 assert.equal(isPendingFile(files[2],projects),true);   // 所归项目不存在也算待整理
 assert.equal(isPendingFile(files[3],projects),false);  // 归档项目仍算已归类
 assert.deepEqual(fileInboxCounts(files,projects),{all:4,pending:2,classified:2});
 assert.deepEqual(filterFiles(files,'pending',projects).map(i=>i.id),['f1','f3']);
 assert.deepEqual(filterFiles(files,'classified',projects).map(i=>i.id),['f2','f4']);
 assert.deepEqual(filterFiles(files,'project:p1',projects).map(i=>i.id),['f2']);
 assert.deepEqual(fileMeta({title:'照片.PNG'}),{ext:'png',category:'image',categoryLabel:'图片',previewable:true});
 assert.equal(fileMeta({path:'D:\\资料\\报告.docx'}).categoryLabel,'文档');
 assert.equal(fileMeta({title:'图.svg'}).previewable,false); // svg 不进预览（防可执行内容）
 assert.equal(fileMeta({title:'无扩展名'}).categoryLabel,'文件');
 assert.equal(formatFileSize(512),'512 B');
 assert.equal(formatFileSize(1536),'1.5 KB');
 assert.equal(formatFileSize(5*1024*1024),'5 MB');
 assert.equal(formatFileSize(undefined),'');            // 旧数据无大小优雅省略
 assert.equal(formatFileSize(-1),'');
});

test('阶段2素材接线: 缩略图/批量归类/断链卡片直达/导入补存文件信息',()=>{
 const app=read('src/App.tsx'),main=read('electron/main.cjs'),preload=read('electron/preload.cjs');
 assert.match(app,/aria-label="素材筛选"/);
 assert.match(app,/待整理/);assert.match(app,/已归类/);
 assert.match(app,/批量归类/);assert.match(app,/bulkAssignFiles/);
 assert.match(app,/重新关联原文件/);                    // 卡片上直达，不藏详情
 assert.match(app,/原文件已移动或删除/);
 assert.match(app,/desktop\.preview\(path\)/);           // 桌面端受授权预览通道
 assert.match(app,/浏览器版无法检测原文件/);             // 浏览器版优雅降级说明
 assert.match(main,/files:status/);
 assert.match(main,/granted\.has\(p\)/);                 // 断链检测只查已授权路径
 assert.match(main,/size:stat\.size,mtime:stat\.mtime/); // 导入补存大小与修改时间
 assert.match(preload,/fileStatus:invoke\('files:status'\)/);
});

test('阶段2设置子导航: AI 接入靠前、滚动定位、AI 团队页直达、窄屏横向胶囊',()=>{
 assert.deepEqual(SETTINGS_SECTIONS.map(s=>s.id),
  ['appearance','ai','data','sync','mcp','notify','update','shortcuts']);
 assert.equal(SETTINGS_SECTIONS[1].label,'AI 成员与接入'); // 仅次于外观，靠前
 const app=read('src/App.tsx'),panel=read('src/phase2/Phase2Panel.tsx'),css=read('src/nav-fix.css');
 assert.match(app,/aria-label="设置子导航"/);
 assert.match(app,/goSettings\('ai'\)/);                  // AI 团队页一键直达
 assert.match(app,/AI 成员与接入设置/);
 assert.match(app,/scrollIntoView/);
 for(const id of ['appearance','ai','data','shortcuts'])
  assert.match(app,new RegExp('id="settings-'+id+'"'));
 for(const id of ['sync','mcp','notify','update'])
  assert.match(panel,new RegExp('id="settings-'+id+'"'));
 // 面板 DOM 顺序与子导航一致（滚动定位不跳序）
 const order=['settings-appearance','settings-ai','settings-data'].map(id=>app.indexOf(id));
 assert.ok(order[0]<order[1]&&order[1]<order[2]);
 assert.ok(app.indexOf('<Phase2Panel')>order[2]&&app.indexOf('settings-shortcuts')>app.indexOf('<Phase2Panel'));
 assert.match(css,/@media\(max-width:900px\)\{[\s\S]*\.settings-subnav\{[^}]*flex-direction:row/); // 窄屏横向胶囊
 assert.match(css,/\.settings-subnav\{position:sticky/);
});
