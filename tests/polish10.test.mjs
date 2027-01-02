import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('日历最终版: 黑色极简+橄榄黄绿小字，无玻璃无蓝',()=>{
 const css=read('src/polish10.css'),comp=read('src/components/GlassCalendar.tsx');
 assert.match(css,/--cal-ink:#111114/);assert.match(css,/--cal-sub:#6d7c00/);
 assert.doesNotMatch(css,/backdrop-filter/);            // 去玻璃
 assert.doesNotMatch(css,/#2563eb|37,99,235|147,197,253/); // 无蓝色残留
 assert.match(css,/\.glass-calendar\{[^}]*border-radius:18px[^}]*background:#fff;border:1px solid var\(--cal-border\)/);
 assert.match(css,/\.gc-big\{font-size:clamp\(40px,14cqw,56px\);font-weight:800/);
 assert.match(css,/\.gc-big b\{color:var\(--cal-ink\)/); // 大字月份句点黑
 assert.match(css,/\.gc-sub\{[^}]*color:var\(--cal-sub\)/);  // 副标题橄榄黄绿
 assert.match(css,/\.gc-meta\{color:var\(--cal-sub\)/);      // 年份/英文月橄榄黄绿
 assert.match(css,/\.gc-day\.gc-selected\{background:var\(--cal-ink\);color:#fff;font-weight:700;box-shadow:none\}/); // 黑圆白字无外圈
 assert.doesNotMatch(css,/\.gc-day\.gc-today\{[^}]*box-shadow/); // 今天不用外圈框
 assert.match(css,/\.gc-day\.gc-today\{color:var\(--cal-ink\);font-weight:800\}/);
 assert.match(css,/\.gc-dot\{width:5px;height:5px;border-radius:50%;background:var\(--cal-ink\)\}/); // 安排圆点黑
 assert.match(css,/\.gc-foot \.animated-number\{[^}]*background:#f1fa00/); // 底部荧光黄小块保留
 assert.match(css,/width:min\(40px,100%\);aspect-ratio:1;height:auto;max-height:40px/); // 日期格紧凑 40px 且窄列不变椭圆
 assert.match(comp,/MONTH_EN/);assert.match(comp,/gc-big/);
 assert.match(read('src/main.tsx'),/polish9\.css'\);await import\('\.\/polish10\.css'\)/);
});
test('日历最终版: 液态展开+交错入场+切月滑动+reduced',()=>{
 const css=read('src/polish10.css'),comp=read('src/components/GlassCalendar.tsx');
 assert.match(css,/@keyframes gdp-liquid-in/);
 assert.match(css,/\.gdp-pop\{[^}]*animation:gdp-liquid-in var\(--dur-slow\) var\(--ease-spring\)/);
 assert.match(css,/animation-delay:calc\(var\(--i\)\*11ms\)/);
 assert.match(css,/@keyframes gc-slide-next/);assert.match(css,/@keyframes gc-slide-prev/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(comp,/transformOrigin:pos\.origin/);
 assert.match(comp,/gdp-closing/);
 assert.match(comp,/createPortal\(<div ref=\{pop\}/); // portal 到 body，避免弹窗 transform 带偏 fixed 定位
});
test('日历最终版: 推广全工作台且无原生 date',()=>{
 const app=read('src/App.tsx'),mem=read('src/Memory.tsx');
 assert.doesNotMatch(app,/type="date"/);assert.doesNotMatch(mem,/type="date"/);
 assert.match(app,/<MonthCalendar month=\{month\}/);           // 首页月历 + 日历页共用
 assert.match(app,/ariaLabel="日期"/);                          // 随手记
 assert.match(app,/ariaLabel="回忆日期"/);
 assert.match(app,/ariaLabel="截止日期"/);                      // 项目
 assert.match(mem,/ariaLabel="记忆开始日期"/);
 assert.match(mem,/ariaLabel="记忆结束日期"[^>]*align="end"/);
 assert.match(app,/onDropDate=/);                               // 拖拽改期保留
});
test('日历最终版: 选择器键盘与关闭行为',()=>{
 const comp=read('src/components/GlassCalendar.tsx');
 assert.match(comp,/e\.key==='Escape'/);
 assert.match(comp,/ArrowLeft.*ArrowRight.*ArrowUp.*ArrowDown/s);
 assert.match(comp,/aria-haspopup="dialog"/);
 assert.match(comp,/清除/);assert.match(comp,/今天/);
});
