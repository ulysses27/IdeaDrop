import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createState,migrateHomeWidgets,validateExternalUrl,partitionProjects,HOME_LAYOUT_VERSION} from '../src/domain.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('阶段1改名: AI 控制台→AI 团队全引用同步，今日页去三重同名',()=>{
 const app=read('src/App.tsx'),sidebar=read('src/sidebar/Sidebar.tsx');
 for(const src of [app,sidebar,read('README.md')])assert.doesNotMatch(src,/AI 控制台/);
 assert.match(app,/\['console','AI 团队',Bot\]/);                 // 左栏项（page id console 保留）
 assert.match(app,/\['home','今日',Home\]/);                       // 首页条目改「今日」
 assert.doesNotMatch(app,/page==='home'\?'给想法一个落脚点/);      // B16：今日大标题换日期问候，不与品牌副标题重复
 assert.doesNotMatch(app,/page==='console'\?'AI 空间'/);         // 不再三处同名
 assert.match(app,/leaf\('前往 AI 团队'/);                         // Ctrl+K
 assert.match(app,/打开陪伴球快捷面板/);                            // 悬浮球（C3 面板）
 assert.match(sidebar,/\['日常',\['home','tasks','calendar'\]\]/); // 分组改「日常」
 assert.match(sidebar,/\['协作',\['console'\]\]/);               // AI 分组「协作」（阶段3合并后只剩 AI 团队）
 assert.match(sidebar,/space==='ai'\?'AI 空间':'个人空间'/);       // 侧栏顶栏=空间层
});

test('阶段1上移: 团队任务在模块墙之前，模块墙可折叠保留功能',()=>{
 const app=read('src/App.tsx');
 assert.ok(app.indexOf('ai-task-section')<app.indexOf('ai-persistent-host'),'任务看板应排在模块墙之前');
 assert.match(app,/<details className="ai-module-wall" open>/);
 assert.match(app,/成员、素材与最近想法/);
 assert.match(app,/key="ai-host"/); // 常驻宿主带 key，重排不重挂丢状态
});

test('阶段1专注上移: 默认顺序与旧布局一次迁移，不重置用户布局',()=>{
 assert.deepEqual(createState().settings.widgets,['tasks','focus','calendar','recent','favorites']);
 assert.equal(createState().settings.homeLayoutVersion,HOME_LAYOUT_VERSION);
 const old={widgets:['calendar','recent','tasks','favorites','focus'],hidden:['recent'],sizes:{tasks:400}};
 assert.equal(migrateHomeWidgets(old),true);
 assert.deepEqual(old.widgets,['calendar','recent','tasks','focus','favorites']); // 只挪 focus，其余相对顺序不变
 assert.deepEqual(old.hidden,['recent']);assert.deepEqual(old.sizes,{tasks:400});
 assert.equal(migrateHomeWidgets(old),false); // 版本落盘后不再迁移，用户拖回下方不被改回
 old.widgets=['tasks','calendar','recent','focus','favorites'];
 assert.equal(migrateHomeWidgets(old),false);
 assert.deepEqual(old.widgets,['tasks','calendar','recent','focus','favorites']);
 const noFocus={widgets:['tasks','calendar']};
 assert.equal(migrateHomeWidgets(noFocus),true);
 assert.deepEqual(noFocus.widgets,['tasks','calendar']); // 没固定专注卡就不强塞
 assert.equal(migrateHomeWidgets(null),false);
 const css=read('src/nav-fix.css');
 assert.match(css,/\.home-grid:has\(>\.widget-focus\)>\.widget-tasks\{grid-row:span 2\}/);
 assert.match(read('src/main.tsx'),/polish11\.css'\);await import\('\.\/nav-fix\.css'\)/);
});

test('阶段1常用入口: 外部网址校验只放行 http/https',()=>{
 assert.deepEqual(validateExternalUrl('https://github.com/foo'),{ok:true,url:'https://github.com/foo',host:'github.com'});
 assert.equal(validateExternalUrl('http://example.com/a?b=1').ok,true);
 assert.equal(validateExternalUrl('example.com/docs').url,'https://example.com/docs'); // 裸域名补 https
 for(const bad of ['','   ','javascript:alert(1)','file:///etc/passwd','data:text/html,x','ftp://example.com','https://exa mple.com','https://user:pass@example.com/','://缺协议']){
  const r=validateExternalUrl(bad);assert.equal(r.ok,false,bad);assert.ok(r.error,bad);
 }
 const app=read('src/App.tsx');
 assert.match(app,/外部网址/);assert.match(app,/validateExternalUrl\(draft\.url\)/);
 assert.match(app,/window\.desktop\.openExternal/);assert.match(app,/内部页面/); // 内部页固定保留
 assert.match(read('electron/main.cjs'),/links:open-external[\s\S]*validateExternalUrl[\s\S]*shell\.openExternal/);
 assert.match(read('electron/preload.cjs'),/openExternal:invoke\('links:open-external'\)/);
 assert.match(read('src/platform.ts'),/openExternal:async/); // 浏览器版 window.open 兜底
});

test('阶段1折叠: 已归档项目分区到底部，成就奖励默认折叠',()=>{
 const {active,archived}=partitionProjects([{id:'a'},{id:'b',archived:true},{id:'c'},{id:'d',archived:true}]);
 assert.deepEqual(active.map(p=>p.id),['a','c']);
 assert.deepEqual(archived.map(p=>p.id),['b','d']);
 assert.deepEqual(partitionProjects(null),{active:[],archived:[]});
 const app=read('src/App.tsx');
 assert.match(app,/partitionProjects\(visibleProjects\)/); // 审计第二批 #8：项目页按搜索真过滤后再分区
 assert.match(app,/<details className="archived-projects"><summary><span>已归档项目<\/span><span className="count">\{archived\.length\}<\/span>/);
 assert.match(app,/<details className="panel wide reward-panel"><summary className="reward-summary"><h2>成就奖励<\/h2>/);
 assert.doesNotMatch(app,/reward-panel" open/); // 默认折叠不压成就墙
});
