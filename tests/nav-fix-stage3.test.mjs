import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {resolvePageRoute,parseDeepLink,AI_TEAM_TABS,updateSourceState,isPlaceholderUpdateFeed,motionLabTarget} from '../src/domain.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('阶段3合并路由兼容: workspace→AI团队原生应用页签',()=>{
 assert.deepEqual(resolvePageRoute('workspace'),{page:'console',aiTab:'native',legacy:true});
 assert.deepEqual(resolvePageRoute('console'),{page:'console',aiTab:null,legacy:false});
 assert.deepEqual(resolvePageRoute('tasks'),{page:'tasks',aiTab:null,legacy:false});
 assert.deepEqual(parseDeepLink('#workspace'),{page:'console',aiTab:'native',legacy:true});
 assert.deepEqual(parseDeepLink('#console/native'),{page:'console',aiTab:'native',legacy:false});
 assert.deepEqual(parseDeepLink('#console/tasks'),{page:'console',aiTab:'tasks',legacy:false});
 assert.equal(parseDeepLink('#'),null);assert.equal(parseDeepLink(''),null);
 assert.deepEqual(AI_TEAM_TABS.map(t=>t.label),['团队任务','原生应用']);
 const app=read('src/App.tsx');
 assert.match(app,/resolvePageRoute\(rawNext\)/);            // setPage 统一解析（收藏/Ctrl+K/快捷键都走它）
 assert.match(app,/parseDeepLink\(location\.hash\)/);       // 深链
 assert.match(app,/addEventListener\('hashchange'/);
 assert.match(app,/前往原生应用/);                            // Ctrl+K 入口
 assert.match(app,/aiTab==='native'&&nativeApps\(\)/);
 assert.match(app,/role="tablist" ariaLabel="AI 团队页签"/);
});

test('阶段3左栏无独立工作区项，空间名统一个人空间/AI空间',()=>{
 const app=read('src/App.tsx'),sidebar=read('src/sidebar/Sidebar.tsx'),space=read('src/components/SpaceNavigation.tsx');
 assert.doesNotMatch(app,/\['workspace','AI 工作区'/);
 assert.doesNotMatch(sidebar,/'workspace'/);
 assert.match(sidebar,/ai=\['console','projects','files','settings'\]/);
 assert.match(sidebar,/\['协作',\['console'\]\]/);
 for(const src of [app,sidebar,space])assert.doesNotMatch(src,/AI 工作区|个人工作区|独立窗口/);
 assert.match(space,/'个人空间':'AI 空间'/);
 assert.match(app,/space==='ai'\?'AI 空间':'个人空间'/);   // 面包屑
 assert.match(sidebar,/'AI 空间导航':'个人空间导航'/);
 // 原生应用手动流程诚实标注，不假装自动填入/附件/读取
 assert.match(app,/不会替你发送/); // 文案减法后保留信任短句
 assert.match(app,/复制说明 → 应用内发送 → 回传结果/);
 assert.match(app,/待交接任务/);assert.match(app,/打开应用/);
 // 模块墙只在团队任务页签，避免与原生应用重复堆成员卡
 assert.match(app,/hidden=\{page!=='console'\|\|aiTab!=='tasks'\}/);
 assert.doesNotMatch(read('src/modules/MembersModule.tsx'),/展开 AI 窗口/);
});

test('阶段3动效台入口: 侧栏+设置，桌面新窗口/浏览器新标签，失败有提示',()=>{
 assert.deepEqual(motionLabTarget('http://127.0.0.1:5177/'),{ok:true,url:'http://127.0.0.1:5177/motion-lab.html',message:''});
 assert.equal(motionLabTarget('http://127.0.0.1:5173/index.html').url,'http://127.0.0.1:5173/motion-lab.html');
 const file=motionLabTarget('file:///dist/index.html');
 assert.equal(file.ok,false);assert.match(file.message,/npm run motion-lab/);
 const app=read('src/App.tsx'),sidebar=read('src/sidebar/Sidebar.tsx');
 assert.match(sidebar,/label="动效台"/);assert.match(app,/onMotionLab=\{\(\)=>void openMotionLab\(\)\}/);
 assert.match(app,/打开动效台/);                            // 设置里入口
 assert.match(app,/window\.desktop\.openMotionLab/);        // 桌面走主进程
 assert.match(app,/motionLabTarget\(location\.href\)/);     // 浏览器新标签+预检
 assert.match(app,/当前服务下没有动效台页面/);               // 失败提示
 assert.match(read('electron/preload.cjs'),/openMotionLab:invoke\('motion-lab:open'\)/);
 const main=read('electron/main.cjs');
 assert.match(main,/handle\('motion-lab:open'/);
 assert.match(main,/IDEADROP_DEV_URL/);
 assert.match(main,/动效台未打进正式安装包/);
});

test('阶段3自动更新未配置诚实化: 占位不算配置，检查禁用',()=>{
 assert.equal(isPlaceholderUpdateFeed(''),true);
 assert.equal(isPlaceholderUpdateFeed('https://example.com/ideadrop-updates/'),true);
 assert.equal(isPlaceholderUpdateFeed('https://updates.example.com/x/'),true);
 assert.equal(isPlaceholderUpdateFeed('https://updates.myhost.cn/ideadrop/'),false);
 const un=updateSourceState({desktop:true,packaged:true,feedUrl:''});
 assert.equal(un.status,'unconfigured');assert.equal(un.canCheck,false);assert.match(un.message,/签名证书/);
 assert.equal(updateSourceState({desktop:true,packaged:true,feedUrl:'https://example.com/x/'}).canCheck,false);
 assert.equal(updateSourceState({desktop:true,packaged:false,feedUrl:'https://updates.myhost.cn/'}).status,'dev');
 assert.equal(updateSourceState({desktop:true,packaged:true,feedUrl:'https://updates.myhost.cn/'}).canCheck,true);
 assert.equal(updateSourceState({desktop:false}).status,'browser');
 const panel=read('src/phase2/Phase2Panel.tsx');
 assert.match(panel,/未配置正式更新源，自动更新暂不可用/);
 assert.match(panel,/disabled=\{!!busy\|\|!source\.canCheck\}/);   // 检查更新禁用
 assert.match(panel,/example\.com 是占位地址/);
 assert.match(panel,/签名证书与真实更新源/);
 const main=read('electron/main.cjs');
 assert.match(main,/updateSourceState\(\{desktop:true,packaged:app\.isPackaged,feedUrl:updateFeedUrl\}\)/);
 assert.match(main,/isPlaceholderUpdateFeed\(value\)/);            // 主进程拒绝保存占位
 const pkg=JSON.parse(read('package.json'));
 assert.match(pkg.build.publish[0].url,/example\.com/);           // 打包占位仍在，但 UI/逻辑明确标注
});
