import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('反馈4点: 按钮胶囊视觉居中',()=>{
 const css=read('src/polish9.css');
 assert.match(css,/\.app button\{line-height:1\.15;text-align:center\}/);
 assert.match(css,/\.chip,\.app \.pill,\.app \.count\{display:inline-flex;align-items:center;justify-content:center/);
 assert.match(css,/\.sidebar-label\{top:0;height:40px;display:flex;align-items:center/);
 assert.match(read('src/main.tsx'),/polish9\.css/);
});
test('反馈4点: 设置置底且不在分组内',()=>{
 const s=read('src/sidebar/Sidebar.tsx');
 assert.doesNotMatch(s,/\['系统',\['settings'\]\]/);
 assert.match(s,/sidebar-bottom[\s\S]*sidebar-settings[\s\S]*SidebarItem id="settings"/);
 assert.match(s,/filter\(id=>id!=='settings'\)/);
});
test('反馈4点: 设置页删小注释按钮分级',()=>{
 const app=read('src/App.tsx'),css=read('src/polish9.css');
 assert.doesNotMatch(app,/最小化或关闭主窗口后常驻小窗/);
 assert.doesNotMatch(app,/彻底删除会同时清理指向它的关联关系/);
 assert.match(app,/className="primary" onClick=\{exportBackup\}/);
 assert.match(css,/\.settings-grid \.panel>button/);
 assert.match(css,/\.settings-grid button\.subtle\{background:transparent;border:0/);
});
test('反馈4点: 搜索伸展放大镜反馈',()=>{
 const app=read('src/App.tsx'),css=read('src/polish9.css');
 assert.match(app,/className="search-icon"><Search/);
 assert.match(css,/\.search input\{width:150px;transition:width var\(--dur-slow\) var\(--ease-spring\)\}/);
 assert.match(css,/\.search:focus-within input\{width:252px\}/);
 assert.match(css,/\.search:focus-within \.search-icon\{color:var\(--cal-blue\);transform:scale\(1\.18\) rotate\(-10deg\)\}/);
});
test('反馈4点: 日历融合效果图已确认并落地（见 polish10）',()=>{
 assert.match(read('src/App.tsx'),/GlassDatePicker/);
});
