import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('src/App.tsx'),css=read('src/audit-batch4.css'),tokens=read('src/motion.tokens.ts');

test('词表：4 缓动 + 5 时长唯一来源，CSS 变量与 JS 常量同源',async()=>{
 const {EASE,DUR,motionTokens}=await import('../src/motion.tokens.ts');
 assert.deepEqual(Object.keys(EASE),['out','inOut','spring','linear']);
 assert.deepEqual(Object.keys(DUR),['instant','fast','base','slow','xl']);
 assert.ok(Object.entries(motionTokens.timing).filter(([k])=>!['labelDelay','tooltipDelay','persist'].includes(k)).map(([,v])=>v).every(v=>Object.values(DUR).includes(v)));
 assert.match(tokens,/style\.setProperty\('--ease-'\+name/);
 assert.match(tokens,/style\.setProperty\('--dur-'\+name/);
 // 存量 CSS 无硬编码 cubic-bezier（动效台内部除外），弹性只剩 spring 一档
 const walk=d=>readdirSync(new URL('../'+d,import.meta.url),{withFileTypes:true})
  .flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):e.name.endsWith('.css')?[d+'/'+e.name]:[]);
 for(const f of walk('src').filter(f=>!f.includes('motion-lab'))){
  assert.doesNotMatch(read(f),/cubic-bezier\(/,f+' 仍有硬编码缓动');
 }
});

test('#28 切页交叉淡化：立即切换同步面包屑/选中，幽灵层淡出无空白',()=>{
 assert.match(app,/page-ghost/);
 assert.match(app,/classList\.add\('page-enter'\)/);
 assert.doesNotMatch(app,/movePage\(false\)/); // 不再先退场 340 再进场 340
 assert.match(css,/\.page-content\.page-enter\{animation:page-cross-in var\(--dur-base\)/);
 assert.match(css,/\.page-ghost\{[^}]*animation:page-cross-out var\(--dur-base\)/);
});

test('#30 胶囊滑动指示器推广主要胶囊组 + 内容过渡 + 不跳宽',()=>{
 const comp=read('src/components/SlideCapsules.tsx');
 assert.match(comp,/slide-indicator/);
 assert.match(comp,/offsetLeft/);
 for(const label of ['想法与笔记筛选','素材筛选','AI 团队页签','设置子导航','选择成员','内容类型','入口类型','类型','优先级'])
  assert.match(app,new RegExp('ariaLabel="'+label+'"'),label);
 const mem=read('src/Memory.tsx');
 assert.match(mem,/SlideCapsules className="memory-mode-switch"/);
 assert.match(mem,/SlideCapsules className="memory-kind-chips"/);
 assert.match(css,/\.slide-indicator\{[^}]*transition:transform var\(--dur-base\) var\(--ease-spring\)/);
 assert.match(css,/\.slide-capsules>button\.active\{[^}]*font-weight:inherit/);
 assert.match(app,/className="content-grid content-swap"/);
});

test('#31 日历切月单动画：滑动时关日期交错',()=>{
 assert.match(css,/\.gc-grid\.gc-slide-next \.gc-day[^{]*\{animation:none\}/);
});

test('#32 弹窗开合统一 + 新手引导/模块菜单关闭 + details 折叠',()=>{
 const dlg=read('src/components/DialogSurface.tsx');
 assert.match(dlg,/exit=\{morph\?\{\}:\{opacity:0,transition:\{duration:reduce\?0:t\.dur\.fast/);
 assert.match(app,/onboardClosing\?' is-closing'/);
 assert.match(read('src/layout/GridCanvas.tsx'),/menuClosing\?' is-closing'/);
 assert.match(read('src/Memory.tsx'),/menuClosing\?' is-closing'/);
 assert.match(css,/details::details-content\{transition:height var\(--dur-base\)/);
});

test('#33 搜索右锚定不推挤 + 过滤横幅占位不压日期行（B–E C6 新口径）',()=>{
 assert.match(app,/className="search-slot"/);
 assert.match(css,/\.search-slot \.search\{position:absolute;right:0/);
 assert.match(read('src/workspace-bcde.css'),/\.app \.filter-banner\{position:static/);
});

test('#36 hover/按压分档：大按钮/小图标/热力格/日期/灵动岛',()=>{
 assert.match(css,/\.primary:not\(:disabled\):hover[^{]*\{transform:translateY\(-1px\)\}/);
 assert.match(css,/\.icon:not\(:disabled\):hover[^{]*\{transform:scale\(1\.07\)\}/);
 assert.match(css,/\.tl-cell:hover:not\(:disabled\)\{transform:scale\(1\.25\)\}/);
 assert.match(css,/\.gc-day:hover\{transform:scale\(1\.1\)\}/);
 assert.match(read('src/island/island.css'),/\.tile:active[^{]*\{transform:scale\(\.98\)\}/);
});

test('#37 进度条 transform 统一 + 专注圆环平滑 + spinner linear',()=>{
 assert.match(app,/initial=\{\{scaleX:0\}\} animate=\{\{scaleX:pct\/100\}\}/);
 const ach=read('src/achievements.tsx');
 assert.match(ach,/whileInView=\{\{scaleX:total\?done\/total:0\}\}/);
 assert.match(ach,/whileInView=\{\{scaleX:Math\.min\(1,value\/def\.target\)\}\}/);
 assert.match(read('src/modules/MembersModule.tsx'),/transform:'scaleX\('/);
 assert.doesNotMatch(app,/animate=\{\{width:pct/);
 assert.match(css,/@property --focus-pct/);
 assert.match(css,/\.timer-ring\{transition:--focus-pct var\(--dur-xl\) var\(--ease-linear\)\}/);
 assert.match(css,/\.save-spinner\{animation:save-spin calc\(var\(--dur-xl\)\*1\.6\) var\(--ease-linear\) infinite\}/);
});

test('#38 骨架规范：首屏/记忆空间/块编辑器 Suspense',()=>{
 assert.match(app,/<Skeleton variant="shell"/);
 assert.match(app,/<Skeleton variant="scene"/);
 assert.match(app,/<Skeleton variant="editor"/);
 assert.match(css,/\.sk\{[^}]*animation:sk-shimmer/);
});

test('#35 拖拽反馈：拖影/陪伴球同步/上传高亮/便当盒过渡',()=>{
 assert.match(app,/setDragImage/);
 assert.match(app,/drag\?' is-companion'/);
 assert.match(app,/uploadOver\?' is-dragover'/);
 assert.match(css,/\.upload-zone\.is-dragover\{/);
 assert.match(css,/\.bento-ghost\{[^}]*animation:ghost-pulse/);
 assert.match(read('src/components/GlassCalendar.tsx'),/gc-dragover/);
});

test('#40 主题切换同步 + tooltip/peek 策略统一',()=>{
 assert.match(app,/themeSwitching\?' theme-switching'/);
 assert.match(css,/\.app\.theme-switching[\s\S]{0,200}?transition:background-color var\(--dur-base\)/);
 assert.match(app,/setTimeout\(\(\)=>setHover\(i\.id\),mt\.timing\.tooltipDelay\)/);
 assert.match(css,/\.peek,\.sidebar-tooltip,\.memory-tip\{animation:tip-in var\(--dur-fast\)/);
});

test('#26 低项：NASA 失败文案/随手记标题 placeholder/速记热键框加宽',()=>{
 assert.match(read('src/memory/MemoryScene.ts'),/onBgState\('failed'\)/);
 assert.match(read('src/Memory.tsx'),/星尘背景/);
 assert.match(app,/placeholder="标题…"/);
 assert.match(css,/input\[aria-label="速记热键"\]\{width:280px/);
});

test('reduced-motion：新动效在 .reduced 与系统偏好下静止',()=>{
 assert.match(css,/\.app\.reduced \.slide-indicator/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{[\s\S]*\.slide-indicator/);
 assert.match(app,/if\(reduceMotion\)\{apply\(\);/); // 切页 reduced 直接切换
});
