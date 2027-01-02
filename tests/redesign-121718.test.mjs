// 重新设计 12/17/18 落地断言（2027-01-02）。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renameMember,deleteRelation,restoreRelation,deleteRun,restoreRun,
  CALENDAR_EVENT_TYPES,normalizeEventType,eventTypeOf,validateState,createState} from '../src/domain.mjs';

const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/redesign-121718.css',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');

test('12 改名/删关联/删任务纯逻辑 + 撤销恢复',()=>{
  const s=createState();
  s.items.push({id:'a',kind:'idea',title:'甲'},{id:'b',kind:'note',title:'乙'});
  s.relations.push({id:'r1',from:'a',to:'b',label:'参考'});
  s.runs.push({id:'run1',group:'g',sourceId:'a',memberId:'codex',title:'甲',status:'prepared',attempt:1,created:'2027-01-02'});
  s.reviews.push({id:'rv1',runId:'run1',decision:'accepted',comment:'',date:'2027-01-02'});

  const renamed=renameMember(s,'codex',' Codex · 文案 ');
  assert.equal(renamed.prev,'Codex');assert.equal(renamed.next,'Codex · 文案');
  assert.equal(renamed.state.members[0].name,'Codex · 文案');
  assert.throws(()=>renameMember(s,'codex','  '),/不能为空/);

  const delRel=deleteRelation(s,'r1');
  assert.equal(delRel.state.relations.length,0);
  assert.equal(restoreRelation(delRel.state,delRel.relation,delRel.index).relations[0].id,'r1');

  const delRun=deleteRun(s,'run1');
  assert.equal(delRun.state.runs.length,0);
  assert.equal(delRun.state.reviews.length,0); // 审核记录一并清
  const restored=restoreRun(delRun.state,delRun.run,delRun.index,delRun.reviews);
  assert.equal(restored.runs[0].id,'run1');assert.equal(restored.reviews[0].id,'rv1');
});

test('12 统一确认弹窗 + 5 秒撤销接线',()=>{
  assert.ok(app.includes('unified-confirm')&&app.includes('成员改名'));
  assert.ok(app.includes("kind:'relation'")&&app.includes("kind:'run'")&&app.includes("kind:'rename-member'"));
  assert.equal((app.match(/duration:5000/g)||[]).length>=3,true);
  assert.ok(app.includes('relation-delete-btn')&&app.includes('run-delete-btn'));
  assert.ok(css.includes('.confirm-icon')&&css.includes('place-items:center'));
});

test('17 事件类型四档、归一与校验',()=>{
  assert.deepEqual(CALENDAR_EVENT_TYPES.map(x=>x.label),['待办','专注','纪念日','日程']);
  assert.equal(normalizeEventType('anniversary'),'anniversary');
  assert.equal(normalizeEventType('bogus'),'todo');
  assert.equal(eventTypeOf({kind:'todo'}),'todo');
  assert.equal(eventTypeOf({kind:'note',eventType:'focus'}),'focus');
  const s=createState();
  s.items.push({id:'e1',kind:'note',title:'妈妈生日',date:'2027-01-02',eventType:'anniversary',eventTime:'09:00',repeat:'每年'},
               {id:'e2',kind:'todo',title:'坏类型',date:'2027-01-02',eventType:'bogus',eventTime:'99:99'});
  const v=validateState(structuredClone(s));
  assert.equal(v.items[0].eventType,'anniversary');assert.equal(v.items[0].eventTime,'09:00');
  assert.equal(v.items[1].eventType,undefined);assert.equal(v.items[1].eventTime,undefined);
});

test('17 类型胶囊、时间、已有事件可编辑接线',()=>{
  assert.ok(app.includes('calendar-type-capsules')&&app.includes('事件类型'));
  assert.ok(app.includes('calendar-edit-btn')&&app.includes('编辑安排'));
  assert.ok(app.includes("type=\"time\"")&&app.includes('eventTime'));
  assert.ok(app.includes("'每年'")&&app.includes('删除这个安排'));
  assert.ok(css.includes('.event-chip.event-focus i{background:#1f6ae1}'));
});

test('18 专注直达卡在快捷面板上方上下堆叠（用户澄清）',()=>{
  assert.ok(app.includes('pet-dock')&&app.includes('PetFocusCard'));
  // DOM 顺序：直达卡在 pet-panel 之前（上方堆叠）
  assert.ok(app.indexOf('pet-focus-card')<app.indexOf('className="pet-panel"')||app.includes('<PetFocusCard'));
  assert.ok(app.indexOf('<PetFocusCard')<app.indexOf('className="pet-panel"'));
  assert.ok(app.includes('开始专注')&&app.includes('pet-focus-entry'));
  assert.ok(css.includes('.pet-dock{--pet-card-width:252px;position:fixed')&&css.includes('display:flex'));
  assert.ok(css.includes('@keyframes pet-focus-in')&&css.includes('translateX(26px)'));
  assert.ok(css.includes('.pet-focus-arc{stroke:#7db3ff'));
  assert.ok(main.includes('redesign-121718.css'));
  // 直达卡与第一界面等宽：宽度单源变量，其他直达界面共用 .pet-direct-card
  assert.ok(app.includes('pet-focus-card pet-direct-card'));
  assert.ok(css.includes('--pet-card-width:252px'));
  assert.ok(css.includes('.pet-dock .pet-panel,.pet-dock .pet-direct-card{width:var(--pet-card-width)'));
  assert.ok(!/\.pet-focus-card\{[^}]*width:/.test(css));
  const css2=readFileSync(new URL('../src/redesign-192325.css',import.meta.url),'utf8');
  assert.ok(css2.includes('.pet-dock{flex-direction:column'));
  assert.ok(css2.includes('--pet-card-width:min(252px,calc(100vw - 24px))'));
});

test('深色与 reduced-motion',()=>{
  assert.ok(css.includes('.theme-dark .pet-focus-card'));
  assert.ok(css.includes('prefers-reduced-motion')&&css.includes('.app.reduced .pet-focus-card{animation:none}'));
});
