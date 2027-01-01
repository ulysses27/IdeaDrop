import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {
  createState,localDate,today,addDays,msUntilMidnight,dispatchTask,reviewRun,
  purgeTrash,hardDeleteItem,emptyTrash,backupDue,rotateSnapshots,
  normalizeUsage,memberUsageTotals,estimateTokens,checkAiPayload,classifyApiError,validateState,
} from '../src/domain.mjs';
import {createFocusSession,pauseFocus,resumeFocus,remainingMs,elapsedMs,settleFocus,loadFocusSession,saveFocusSession} from '../src/focus/focusSession.mjs';
import {matchScore,pinyinOf,highlightRanges} from '../src/search.mjs';

const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const phase1css=readFileSync(new URL('../src/phase1.css',import.meta.url),'utf8');

test('本地日期口径：UTC 时刻转本地日期，日期字符串保留日历语义',()=>{
  // 用本地构造的时刻验证，不依赖运行机器时区
  const local=new Date(2027,0,2,1,30); // 本地 1月2日凌晨
  assert.equal(localDate(local.toISOString()),'2027-01-02');
  assert.equal(localDate('2027-01-02'),'2027-01-02');
  assert.equal(localDate('2027-02-30'),null);
  assert.equal(localDate(''),null);
  assert.equal(localDate(null),null);
  assert.equal(today(new Date(2027,11,31,23,59)),'2027-12-31');
  assert.equal(addDays('2027-01-31',1),'2027-02-01');
  const ms=msUntilMidnight(new Date(2027,0,1,23,59,0));
  assert.ok(ms>59000&&ms<62000,'午夜定时器约 60 秒后触发，实际 '+ms);
  // App/island/achievements 不再用 UTC slice 取日期
  for(const f of ['../src/App.tsx','../src/island.mjs','../src/achievements.tsx']){
    const src=readFileSync(new URL(f,import.meta.url),'utf8');
    assert.ok(!/\.slice\(0,10\)/.test(src),f+' 仍有 slice(0,10) 取日期');
  }
  assert.match(app,/msUntilMidnight/);
});

test('专注会话：时间戳驱动，休眠/暂停/恢复/结算封顶',()=>{
  const t0=1_700_000_000_000;
  let s=createFocusSession('task-a',25*60,t0);
  assert.equal(remainingMs(s,t0+60_000),24*60_000);
  // 休眠 1 小时后回来：已超时，结算封顶整轮 1500 秒
  assert.equal(remainingMs(s,t0+3600_000),0);
  assert.deepEqual(settleFocus(s,t0+3600_000),{taskId:'task-a',seconds:1500,completed:true});
  // 暂停期间不计时
  s=pauseFocus(s,t0+5*60_000);
  assert.equal(elapsedMs(s,t0+3600_000),5*60_000);
  s=resumeFocus(s,t0+3600_000);
  assert.equal(remainingMs(s,t0+3600_000+60_000),19*60_000);
  // 持久化可恢复，坏数据返回 null
  const store=new Map();
  const fake={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  saveFocusSession(fake,s);
  assert.equal(loadFocusSession(fake).taskId,'task-a');
  saveFocusSession(fake,null);
  assert.equal(loadFocusSession(fake),null);
  fake.setItem('ideadrop-focus-session','{bad');
  assert.equal(loadFocusSession(fake),null);
  // App 接线：切换结算、计时下沉子组件
  assert.match(app,/切换任务先结算上一段|切换先结算上一段/);
  assert.match(app,/function FocusTimer/);
  assert.ok(!/setInterval\(\(\)=>setTimer/.test(app),'App 不应每秒 setTimer 整页重渲染');
});

test('回收站：按保留天数清理、彻底删除、清空、关系孤儿清理',()=>{
  const now=new Date('2027-01-31T12:00:00');
  let s=createState();
  s.items.push(
    {id:'old',kind:'idea',title:'旧',deleted:'2026-12-01T00:00:00.000Z'},
    {id:'recent',kind:'idea',title:'新删',deleted:'2027-01-30T00:00:00.000Z'},
    {id:'alive',kind:'todo',title:'活着',repeatParentId:'old'},
    {id:'bad',kind:'idea',title:'时间坏',deleted:'not-a-date'},
  );
  s.relations.push({id:'r1',from:'alive',to:'old',label:'参考'},{id:'r2',from:'alive',to:'recent',label:'参考'});
  const {state,purged}=purgeTrash(s,30,now);
  assert.equal(purged,1);
  assert.ok(!state.items.some(i=>i.id==='old'));
  assert.ok(state.items.some(i=>i.id==='recent')&&state.items.some(i=>i.id==='bad'),'未过期/坏时间保留');
  assert.equal(state.relations.length,1,'指向被清记录的关系一并清理');
  assert.equal(state.items.find(i=>i.id==='alive').repeatParentId,undefined);
  assert.equal(purgeTrash(s,0,now).purged,0,'保留 0 天=不自动清理');
  const hard=hardDeleteItem(state,'recent');
  assert.equal(hard.relations.length,0);
  assert.throws(()=>hardDeleteItem(state,'nope'),/不存在/);
  const empty=emptyTrash(state);
  assert.ok(empty.items.every(i=>!i.deleted));
  assert.match(app,/彻底删除/);assert.match(app,/清空回收站/);assert.match(app,/删除于/);
});

test('备份：7 天提醒判定与快照轮转保留最近 N 份',()=>{
  const now=new Date('2027-01-10T12:00:00');
  assert.equal(backupDue('',now),true);
  assert.equal(backupDue('2027-01-09T12:00:00.000Z',now),false);
  assert.equal(backupDue('2026-12-20T12:00:00.000Z',now),true);
  const list=Array.from({length:8},(_,i)=>({at:'2027-01-0'+(i+1)}));
  const {keep,drop}=rotateSnapshots(list,5);
  assert.equal(keep.length,5);assert.equal(drop.length,3);
  assert.equal(keep[0].at,'2027-01-08');
  assert.match(app,/lastBackupAt/);assert.match(app,/backup-remind/);
});

test('桌面存储快照轮转：恢复前快照与自动快照各保留 5 份',async()=>{
  const {Storage}=createRequire(import.meta.url)('../electron/storage.cjs');
  const dir=mkdtempSync(join(tmpdir(),'ideadrop-snap-'));
  try{
    const store=new Storage(dir,validateState,createState);
    await store.save(createState());
    for(let i=0;i<7;i++)await store.snapshot('pre-restore');
    const files=readdirSync(join(dir,'backups')).filter(f=>f.startsWith('pre-restore-'));
    assert.equal(files.length,5);
    const info=await store.info();
    assert.equal(info.preRestoreSnapshots,5);
    assert.ok(info.autoSnapshots>=1,'保存触发自动快照');
  }finally{rmSync(dir,{recursive:true,force:true});}
  const main=readFileSync(new URL('../electron/main.cjs',import.meta.url),'utf8');
  assert.match(main,/snapshot\('pre-restore'\)/,'恢复前留快照');
  const platform=readFileSync(new URL('../src/platform.ts',import.meta.url),'utf8');
  assert.match(platform,/pre-restore/,'浏览器恢复前留快照');
  assert.match(platform,/rotateSnapshots/,'浏览器自动备份轮转');
});

test('拼音搜索：全拼/首字母/多音字/标题加权/高亮映射',()=>{
  assert.deepEqual(pinyinOf('随手记'),{full:'suishouji',initials:'ssj'});
  assert.ok(matchScore('suishouji',[{text:'随手记',weight:3}])>0);
  assert.ok(matchScore('ssj',[{text:'随手记',weight:3}])>0);
  assert.ok(matchScore('sui',[{text:'随手记',weight:3}])>0);
  assert.ok(matchScore('chongxin',[{text:'重新开始',weight:3}])>0,'多音字异读');
  assert.ok(matchScore('zhongxin',[{text:'重新开始',weight:3}])>0,'多音字主读');
  const titleHit=matchScore('xiangfa',[{text:'想法',weight:3},{text:'别的',weight:1}]);
  const bodyHit=matchScore('xiangfa',[{text:'别的',weight:3},{text:'想法',weight:1}]);
  assert.ok(titleHit>bodyHit,'标题命中加权');
  assert.equal(matchScore('xyz',[{text:'随手记',weight:3}]),-1);
  assert.deepEqual(highlightRanges('随手记想法','ssj'),[[0,3]]);
  assert.deepEqual(highlightRanges('随手记想法','shouji'),[[1,3]]);
  assert.deepEqual(highlightRanges('随手记想法','手记'),[[1,3]]);
  assert.match(app,/还有 .*条结果/,'截断提示');
});

test('AI 返工带上一版结果，usage 归一化/累计/粗估/错误分类',()=>{
  let s=createState();
  s.items.push({id:'i1',kind:'idea',title:'分镜',body:'原文'});
  s=dispatchTask(s,'i1',['codex'],'扩写');
  s.runs[0].result='上一版扩写结果';s.runs[0].status='review';
  s.runs[0].usage={promptTokens:100,completionTokens:50,totalTokens:150};
  s=reviewRun(s,s.runs[0].id,'rework','节奏再快一点');
  const child=s.runs.at(-1);
  assert.match(child.instruction,/上一版结果/);
  assert.match(child.instruction,/上一版扩写结果/);
  assert.match(child.instruction,/返工要求：节奏再快一点/);
  assert.equal(child.previousResult,'上一版扩写结果');
  assert.equal(child.usage,undefined,'返工新任务不继承旧用量');
  assert.deepEqual(normalizeUsage({prompt_tokens:10,completion_tokens:5}),{promptTokens:10,completionTokens:5,totalTokens:15});
  assert.deepEqual(normalizeUsage({input_tokens:3,output_tokens:2,total_tokens:5}),{promptTokens:3,completionTokens:2,totalTokens:5});
  assert.equal(normalizeUsage(null),null);
  assert.equal(normalizeUsage({}),null);
  const totals=memberUsageTotals(s,'codex');
  assert.deepEqual(totals,{runs:1,promptTokens:100,completionTokens:50,totalTokens:150});
  assert.equal(memberUsageTotals(s,'deepseek'),null,'无 usage 优雅降级');
  assert.ok(estimateTokens('你好世界')>0&&estimateTokens('')===0);
  assert.match(checkAiPayload('x'.repeat(20001),''),/过长/);
  assert.equal(checkAiPayload('短','短'),'');
  assert.match(classifyApiError('API 返回 401: bad key'),/鉴权失败/);
  assert.match(classifyApiError('API 返回 429: slow'),/频繁|额度/);
  assert.match(classifyApiError('Failed to fetch'),/网络连不上/);
  assert.match(app,/累计 token|memberUsageTotals/);
});

test('Toast 队列/类型色/撤销、焦点环、点击区、引导与快捷键接线',()=>{
  assert.match(app,/toast-stack/);
  assert.match(app,/actionLabel:'撤销'/,'删除后可撤销');
  assert.match(app,/toast-success|toast-'\+toast\.type/);
  assert.match(phase1css,/:focus-visible\{[^}]*outline:2px solid/);
  assert.match(phase1css,/\.icon\{min-width:44px;min-height:44px/);
  assert.match(phase1css,/\.toast-error/);
  assert.match(app,/新手引导/);
  assert.match(app,/onboarded/);
  assert.match(app,/shortcut-table/);
  assert.match(app,/重新查看新手引导/);
  // 术语统一：UI 不再用「投放/入记忆/已手动发送」
  assert.ok(!/投放/.test(app.replace(/走投放链路/g,'')),'App 仍有投放文案');
  assert.ok(!/已手动发送/.test(app));
  assert.match(app,/已发送·等待结果/);
});
