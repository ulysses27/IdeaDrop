import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('src/App.tsx'),ach=read('src/achievements.tsx'),css=read('src/motion-feel.css'),feel=read('src/components/motionFeel.tsx');

test('列表卡片 AnimatePresence layout 进出 + 完成沉降',()=>{
  assert.match(app,/mode="popLayout"/);
  assert.match(app,/layout=\{springOn\}/); // 审计第三批 #34：长列表/搜索中降级关闭 layout spring，小列表保留
  assert.match(app,/exit=\{feelReduced\?\{opacity:0\}:\{opacity:0,y:10,scale:\.97/);
  assert.match(app,/scale:i\.done\?\.995:1/);
  assert.equal((app.match(/map\(itemCard\)/g)||[]).length,0); // 审计第三批：全部列表走 cardList 分页渲染
  assert.equal((app.match(/cardList\(/g)||[]).length,7); // 7 处列表调用（阶段2待办分组/想法/素材拆分后）
  assert.equal((app.match(/mode="popLayout"/g)||[]).length,8);
});
test('完成勾选描边 + 数字滚动组件尊重 reduced',()=>{
  assert.match(feel,/pathLength:checked\?1:0/);
  assert.match(feel,/useReducedMotion/);
  assert.match(feel,/if\(reduced\|\|from===to\)\{setShown\(to\);return;\}/);
  assert.ok((app.match(/AnimatedNumber/g)||[]).length>=10);
});
test('成就解锁只有一个动画：玻璃胶囊弹出→飞入挂件串，无旧成就 Toast',()=>{
  assert.doesNotMatch(app,/AchievementToasts|achievementQueue/);
  assert.doesNotMatch(ach,/AchievementToasts|achievement-toast-stack/);
  assert.match(app,/ach-unlock-pop/);
  assert.match(app,/ach-charm-fly/);
  assert.match(app,/charmFlightQueue\.current\.push/); // 多成就仍排队逐个弹出/飞行
  assert.match(app,/className="toast-stack"/); // 普通 Toast 不受影响
});
test('玻璃：对角渐变边 + 噪点 + 内容区降透明',()=>{
  assert.match(css,/--glass-edge:linear-gradient\(135deg/);
  assert.match(css,/feTurbulence/);
  assert.match(css,/\.command-palette\{--glass-bg:color-mix\(in srgb,var\(--module-bg,#fff\) 95%/);
  assert.match(css,/\.search\{--glass-bg:color-mix\(in srgb,var\(--module-bg,#fff\) 86%/);
});
test('荧光黄收敛：装饰黄改中性，进度条不用黄',()=>{
  assert.match(css,/\.chip\.chip-strong\{background:var\(--module-ink/);
  assert.match(css,/\.widget-focus \.timer span\{color:#8b8f84\}/);
  assert.match(css,/\.project-progress span[^{]*\{[^}]*linear-gradient\(90deg,#55584f,#8a8c80\)/);
});
test('浮层退场：命令面板 / 普通 toast / 联动提示 / 投放坞都有 exit',()=>{
  assert.match(app,/key="palette"[^>]*exit=\{\{opacity:0\}\}/);
  assert.match(app,/ToastItem key=\{t\.id\}/);assert.match(app,/className=\{'toast toast-'\+toast\.type\}[\s\S]*?exit=/);
  assert.match(app,/key="memory-suggest"[^>]*exit=/);
  assert.match(app,/key="drop-dock"[^>]*exit=/);
  assert.match(app,/toast-progress/);
  assert.match(app,/MotionConfig reducedMotion=\{reduceMotion\?'always':'user'\}/); // #27 reduced 统一口径
});
test('reduced-motion CSS 停 shine 与删除线过渡',()=>{
  assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{[^}]*achievement-shine|@media \(prefers-reduced-motion:reduce\)\{[\s\S]*?animation:none!important/);
});
