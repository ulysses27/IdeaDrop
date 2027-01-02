import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ACHIEVEMENT_SERIES,achievementVisual,selectCharms,displacedCharms,hueDistance} from '../src/achievement-icons.mjs';

const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/edit-layout-fix.css',import.meta.url),'utf8');
const achSrc=readFileSync(new URL('../src/achievements.tsx',import.meta.url),'utf8');
const defs=[...achSrc.matchAll(/\{key:'([^']+)',title:'[^']+',desc:'[^']+',group:'[^']+',rarity:'(\w+)'(,hidden:true)?,icon:(\w+)/g)]
  .map(m=>({key:m[1],rarity:m[2],hidden:!!m[3],icon:m[4]}));
const rec=(key,date)=>({key,date});

test('挂件最多 4 个：稀有度从高到低，同级最近解锁优先',()=>{
  const records=[rec('first-todo','2027-01-01'),rec('todo-10','2027-01-05'),rec('focus-1h','2027-01-04'),
    rec('idea-10','2027-01-03'),rec('todo-50','2027-01-02'),rec('memory-50','2027-01-01'),rec('todo-200','2026-12-31')];
  const charms=selectCharms(records,defs,4);
  assert.equal(charms.length,4);
  assert.deepEqual(charms.map(c=>c.rarity),['legendary','epic','rare','common']);
  assert.equal(charms[0].key,'todo-200');
  assert.equal(charms[3].key,'todo-10'); // 普通里最近解锁的那个留下
  assert.ok(charms.every(c=>!c.secret));
});

test('已解锁不足 4 个补 1 个隐藏问号，总数仍 ≤4；满 4 不补',()=>{
  const few=selectCharms([rec('first-todo','2027-01-01')],defs,4);
  assert.equal(few.length,2);
  assert.equal(few[1].secret,true);
  assert.equal(few[1].key,'todo-streak-30'); // 隐藏里稀有度最高（罕见）
  const none=selectCharms([],defs,4);
  assert.equal(none.length,1);assert.equal(none[0].secret,true);
  const full=selectCharms([rec('first-todo','2027-01-01'),rec('todo-10','2027-01-02'),rec('focus-1h','2027-01-03'),rec('idea-10','2027-01-04')],defs,4);
  assert.equal(full.length,4);assert.ok(full.every(c=>!c.secret));
});

test('新解锁挤掉最低稀有度：displacedCharms 算出被挤掉者',()=>{
  const before=selectCharms([rec('first-todo','2027-01-01'),rec('todo-10','2027-01-02'),rec('focus-1h','2027-01-03'),rec('idea-10','2027-01-04')],defs,4).map(c=>c.key);
  const after=selectCharms([rec('first-todo','2027-01-01'),rec('todo-10','2027-01-02'),rec('focus-1h','2027-01-03'),rec('idea-10','2027-01-04'),rec('todo-50','2027-01-05')],defs,4).map(c=>c.key);
  assert.equal(after[0],'todo-50'); // 稀有排最前
  assert.deepEqual(displacedCharms(before,after,'todo-50'),['first-todo']); // 最旧普通被挤掉
  // 新解锁稀有度不够进前 4：不挤掉任何人，自己不落位
  const after2=selectCharms([rec('todo-200','2027-01-01'),rec('memory-50','2027-01-02'),rec('todo-50','2027-01-03'),rec('ai-accepted-10','2027-01-04'),rec('first-todo','2027-01-05')],defs,4).map(c=>c.key);
  assert.ok(!after2.includes('first-todo'));
  assert.deepEqual(displacedCharms(['todo-200','memory-50','todo-50','ai-accepted-10'],after2,'first-todo'),[]);
});

test('跨类别色相拉开：任意两类别代表色相距足够远（同类递进除外）',()=>{
  const reps=Object.entries(ACHIEVEMENT_SERIES).map(([id,s])=>{const t=s.tiers[s.tiers.length-1];
    return{id,hue:t.hue,sat:Number(t.fg.match(/ (\d+)% /)[1])};});
  // 24 个类别挤在色轮上不可能两两远离；综合距离=色相距+饱和度差（灰棕 vs 艳橙靠饱和度分开），
  // 要求不存在综合距离几乎重合的类别对
  for(let i=0;i<reps.length;i++)for(let j=i+1;j<reps.length;j++){
    const d=hueDistance(reps[i].hue,reps[j].hue)+Math.abs(reps[i].sat-reps[j].sat);
    assert.ok(d>=18,`${reps[i].id} 与 ${reps[j].id} 颜色太接近（综合距 ${d}）`);
  }
  // 常见组合（用户截图的 1/3 相近问题）：待办绿 vs 专注蓝 vs 想法琥珀 vs 记忆紫，彼此远离
  const h=k=>achievementVisual({key:k},true).hue;
  for(const [a,b] of [['todo-10','focus-1h'],['todo-10','idea-10'],['focus-1h','idea-10'],['idea-10','memory-10'],['ai-first-dispatch','project-3']])
    assert.ok(hueDistance(h(a),h(b))>=40,`${a} 与 ${b} 应明显区分`);
});

test('挂件串相邻徽章颜色可区分（同稀有度组内重排拉开色相）',()=>{
  // 四个普通成就：绿/蓝/琥珀/紫，相邻色相距应 ≥40
  const records=[rec('todo-10','2027-01-04'),rec('focus-1h','2027-01-03'),rec('idea-10','2027-01-02'),rec('memory-10','2027-01-01')];
  const charms=selectCharms(records,defs,4);
  assert.equal(charms.length,4);
  for(let i=1;i<charms.length;i++){
    const d=hueDistance(achievementVisual({key:charms[i].key},true).hue,achievementVisual({key:charms[i-1].key},true).hue);
    assert.ok(d>=40,`相邻 ${charms[i-1].key}/${charms[i].key} 色相距 ${d} 太小`);
  }
});

test('编辑布局修陷阱：隐藏可恢复/全隐藏占位/增减双向/高度真生效/隔离/Esc',()=>{
  assert.match(app,/layout-hidden-capsules/); // 已隐藏胶囊条
  assert.match(app,/已隐藏/);
  assert.match(app,/layout-restore[^>]*onClick=\{\(\)=>setting\('hidden',s\.settings\.hidden\.filter/); // 点胶囊恢复单卡
  assert.match(app,/layout-all-hidden/); // 全隐藏占位提示
  assert.match(app,/底部卡片已全部隐藏/);
  assert.match(app,/adjustWidgetHeight\(key,-60,e\)/); // 减高
  assert.match(app,/adjustWidgetHeight\(key,60,e\)/); // 增高
  assert.match(app,/offsetHeight/); // 以渲染高度为基准
  assert.match(app,/style=\{\{height:s\.settings\.sizes\?\.\[key\]\|\|undefined\}\}/); // 固定高真生效
  assert.doesNotMatch(app,/minHeight:s\.settings\.sizes/); // 不再 minHeight 被拉伸掩盖
  assert.match(css,/\.home-rest-grid\{align-items:start\}/); // 修等高拉伸
  assert.match(css,/\.has-fixed-height\{overflow-y:auto/);
  assert.match(app,/onClickCapture=\{e=>\{if\(editLayout&&!\(e\.target as HTMLElement\)\.closest\('\.layout-tools'\)\)/); // 编辑态点击隔离
  assert.match(css,/\.home-rest-grid\.editing \.panel>\*:not\(\.layout-tools\)\{pointer-events:none/);
  assert.match(app,/layout-edit-hint/); // 操作提示条
  assert.match(app,/Esc 退出/);
  assert.match(app,/if\(editLayout&&!modal&&!detail\)\{setEditLayout\(false\);return;\}/); // Esc 退出编辑
});

test('解锁动画：弹出→飞入落位→挤掉淡出，reduced-motion 直接出现',()=>{
  assert.match(app,/ach-unlock-pop/); // 弹出徽章+名字
  assert.match(app,/成就解锁 · \{rarityNames\[def\.rarity\]\}/);
  assert.match(app,/ach-charm-fly/); // 飞行徽章
  assert.match(app,/phase:'pop'/);
  assert.match(app,/phase:'fly'/);
  assert.match(app,/is-entering/); // 飞行期间占位隐藏
  assert.match(app,/is-leaving/); // 被挤掉淡出
  assert.match(app,/is-landed/); // 落位回弹
  assert.match(app,/if\(reduceMotion\)\{if\(sound\)playAchievementSound\(\);return;\}/); // reduced-motion：挂件直接出现
  assert.match(app,/selectCharms\(s\.achievements\|\|\[\],ACHIEVEMENTS,4,s\.settings\?\.featuredAchievements/); // 挂件串走新选择逻辑（置顶优先）
  assert.match(css,/@keyframes ach-pop-in/);
  assert.match(css,/@keyframes charm-leave/);
  assert.match(css,/@keyframes charm-land/);
  assert.match(css,/prefers-reduced-motion:reduce[\s\S]*?\.ach-charm\.is-entering\{opacity:1\}/);
  const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
  assert.match(main,/edit-layout-fix\.css/);
});

test('解锁提示去荧光黄且只有一个动画：弹出/飞行中性玻璃阴影，无旧成就 Toast',()=>{
  const tail=css.slice(css.indexOf('解锁提示去荧光黄'));
  assert.ok(tail.length>0);
  assert.doesNotMatch(tail,/#eaf600|#c9d400|var\(--yellow\)/i);
  assert.doesNotMatch(app,/AchievementToasts|achievementQueue/); // 旧右下成就 Toast 已移除，只剩玻璃胶囊
  assert.match(tail,/\.ach-unlock-ring\{border-color:rgba\(90,95,105/);
  assert.match(tail,/\.ach-charm-fly\{box-shadow:inset 0 0 0 1\.5px rgba\(0,0,0/);
});

test('Steam 式解锁：右下角滑入停留、滑出、默认开小音效',()=>{
  const tail=css.slice(css.indexOf('Steam 式解锁'));
  assert.match(tail,/\.ach-unlock-pop\{left:auto;top:auto;right:24px;bottom:24px/); // 右下角定位
  assert.match(tail,/@keyframes ach-steam-in/); // 滑入
  assert.match(tail,/@keyframes ach-steam-out/); // 滑出
  assert.match(app,/phase:'exit'/); // 非今日页滑出收起
  assert.match(app,/\},1250\);/); // 停留约 1.2s
  assert.match(app,/if\(item\.sound\)playAchievementSound\(\)/); // 排队逐个响
  assert.match(app,/achievementSound!==false/); // 默认开、显式关才关
  const domain=readFileSync(new URL('../src/domain.mjs',import.meta.url),'utf8');
  assert.match(domain,/achievementSound:true/);
  const ach=readFileSync(new URL('../src/achievements.tsx',import.meta.url),'utf8');
  assert.match(ach,/1318\.5,1760/); // E6→A6
  assert.match(ach,/ctx\.state!=='running'/); // 无手势不排队补响
  assert.doesNotMatch(tail,/#eaf600|#c9d400|var\(--yellow\)/i); // 无荧光黄光晕
});
