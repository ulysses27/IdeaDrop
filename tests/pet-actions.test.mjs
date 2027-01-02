import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {petState,petFocusFraction,isPetIdle,PET_IDLE_MS} from '../src/pet.mjs';
import {createState,validateState} from '../src/domain.mjs';
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/pet-actions.css',import.meta.url),'utf8');

test('陪伴球五状态：优先级 开心跳>专注>轻跳>打盹>轻呼吸',()=>{
  assert.equal(petState({}).state,'breathe');
  assert.equal(petState({idle:true}).state,'sleep');
  assert.equal(petState({idle:true,alerting:true}).state,'alert');
  assert.equal(petState({alerting:true,focus:true}).state,'focus');
  assert.equal(petState({focus:true,celebrating:true}).state,'celebrate');
});
test('感叹号独立于状态：有未读常驻，读完消失；关动作/reduced 只留感叹号',()=>{
  assert.equal(petState({unread:3}).bang,true);
  assert.equal(petState({unread:0}).bang,false);
  assert.deepEqual(petState({unread:2,actions:false,celebrating:true,idle:true}),
    {state:'still',bang:true,animate:false});
  assert.deepEqual(petState({unread:1,reduced:true,alerting:true}),
    {state:'still',bang:true,animate:false});
  assert.equal(petState({focus:true,actions:false}).state,'focus'); // 圆环为状态指示，静止保留
});
test('专注圆环弧长=剩余占比，打盹阈值 3 分钟',()=>{
  assert.equal(petFocusFraction(900000,1500),0.6);
  assert.equal(petFocusFraction(0,1500),0);
  assert.equal(petFocusFraction(9999999,1500),1);
  assert.equal(petFocusFraction(1000,0),0);
  assert.equal(PET_IDLE_MS,180000);
  assert.equal(isPetIdle(0,PET_IDLE_MS-1),false);
  assert.equal(isPetIdle(0,PET_IDLE_MS),true);
});
test('设置：petActions 默认开，旧数据缺失不注入、坏类型归一',()=>{
  assert.equal(createState().settings.petActions,true);
  const st=createState();delete st.settings.petActions;
  assert.equal(validateState(structuredClone(st)).settings.petActions,undefined);
  const bad=createState();bad.settings.petActions='yes';
  assert.equal(validateState(structuredClone(bad)).settings.petActions,true);
  assert.match(app,/陪伴球动作/);
  assert.match(app,/setting\('petActions',e\.target\.checked\)/);
});
test('落地接线：去方块底衬/感叹号/未读增加轻跳/成就同步/闲置打盹/reduced 静止',()=>{
  assert.match(css,/button\.floating-pet:hover[\s\S]*?background:transparent/);
  assert.match(css,/\.pet-bang\{[^}]*background:#f59e0b[^}]*color:#17181b/); // 橙底黑字
  assert.match(css,/\.pet-panel-unread\{[^}]*background:#f59e0b/); // 面板入口同款
  assert.doesNotMatch(app,/pet-unread-dot/); // 红点已退役
  assert.match(app,/petPrevUnread/); // 未读增加才轻跳，首次加载不跳
  assert.match(app,/setPetCelebrate\(celebrateKey\)/); // 与解锁胶囊 pop 同步
  assert.match(app,/isPetIdle\(petLastActivity\.current/);
  assert.match(app,/data-pet-state=\{pet\.state\}/);
  assert.match(css,/data-pet-state="alert"\] \.pet\{animation:pet-alert-hop 1\.15s var\(--ease-out\) 1 both\}/); // 跳两下不循环
  assert.match(css,/data-pet-state="sleep"\] \.pet\{[^}]*saturate\(\.45\)/);
  assert.match(css,/prefers-reduced-motion:reduce[\s\S]*?\.floating-pet \.pet[^{]*\{animation:none!important\}/);
  assert.match(css,/\.app\.reduced \.floating-pet \.pet/);
  const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
  assert.match(main,/pet-actions\.css/);
});
