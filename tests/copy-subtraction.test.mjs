import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('文案减法10处：多余说明已删，必要短句保留',()=>{
 const app=read('src/App.tsx'),mem=read('src/Memory.tsx'),ach=read('src/achievements.tsx'),mod=read('src/modules/MembersModule.tsx');
 for(const s of ['这里只负责打开应用','手动流程：','选一条想法、待办或素材','固定常用页面或网址','照片、视频、Word','保存后，可在设置中选择','只支持 http / https，点击后','拖动卡片互换位置'])assert.ok(!app.includes(s),s);
 assert.ok(app.includes('复制说明 → 应用内发送 → 回传结果。不会替你发送。'));
 assert.ok(app.includes('只关联原文件，不复制'));
 assert.ok(app.includes('改动即时保存 · Esc 退出'));
 assert.ok(!mod.includes('等级与一次通过率'));assert.ok(mod.includes('未配置 API，手动复制交接'));
 assert.ok(mem.includes('点选星点看详情，或写下一份记忆')) // 27 误导文案已改准;assert.ok(!mem.includes('点选星点或下方条目'));
 assert.ok(ach.includes("pinned.length?'已置顶 '"));
 const agents=read('AGENTS.md');
 for(const s of ['默认不添加辅助说明文字','只有涉及后果','文案减法审查'])assert.ok(agents.includes(s),s);
});
