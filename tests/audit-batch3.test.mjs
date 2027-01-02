import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PAGE_SIZES,pageSlice,timelinePage,layoutSpringEnabled,createSaveScheduler,pruneEvents,EVENT_CAP} from '../src/perf.mjs';
import {parseBackupText,backupWarnings,BACKUP_LIMITS} from '../src/security.mjs';
import {createState} from '../src/domain.mjs';
import {layoutMemory,projectMemories} from '../src/memory/model.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('src/App.tsx'),sidebar=read('src/sidebar/Sidebar.tsx'),timeline=read('src/components/TimelinePanel.tsx');

test('#4 pageSlice 首屏一页、显示更多扩容、总数真实',()=>{
 const list=Array.from({length:3000},(_,i)=>i);
 const first=pageSlice(list,PAGE_SIZES.cards);
 assert.equal(first.shown,60);assert.equal(first.total,3000);assert.equal(first.hasMore,true);
 const more=pageSlice(list,first.nextCap);
 assert.equal(more.shown,120);
 const all=pageSlice(list,99999);
 assert.equal(all.shown,3000);assert.equal(all.hasMore,false);
 assert.equal(pageSlice([],60).total,0);
 // 项目页每项目 8 张、项目本身 24 个：50 项目首屏卡片有界
 assert.ok(PAGE_SIZES.projects*PAGE_SIZES.projectCards<=200);
});

test('#4 timelinePage 按事件数分页，单日超预算也截断并报告隐藏数',()=>{
 const groups=[{date:'2027-01-02',events:Array.from({length:3018},(_,i)=>({id:'e'+i}))},
  {date:'2027-01-01',events:[{id:'old'}]}];
 const page=timelinePage(groups,200);
 assert.equal(page.shown,200);assert.equal(page.total,3019);assert.equal(page.hasMore,true);
 assert.equal(page.groups[0].hiddenInDay,2818);
 const page2=timelinePage(groups,400);
 assert.equal(page2.shown,400);
 const full=timelinePage(groups,10000);
 assert.equal(full.shown,3019);assert.equal(full.hasMore,false);
});

test('#34 长列表/搜索中关闭 layout spring，小列表保留',()=>{
 assert.equal(layoutSpringEnabled({count:10}),true);
 assert.equal(layoutSpringEnabled({count:41}),false);
 assert.equal(layoutSpringEnabled({count:5,query:'待'}),false);
 assert.equal(layoutSpringEnabled({count:5,reduced:true}),false);
 assert.match(app,/layoutSpringEnabled/);
});

test('落盘合并：连续更新只写最新一份，immediate 立即刷盘，flush 强制落盘',async()=>{
 const saved=[];let timers=[];
 const fakeSet=(fn,ms)=>{const t={fn,ms};timers.push(t);return t;};
 const fakeClear=t=>{timers=timers.filter(x=>x!==t);};
 const sched=createSaveScheduler(async s=>{saved.push(s);return true;},{delayMs:150,setTimer:fakeSet,clearTimer:fakeClear});
 const p1=sched.schedule({v:1}),p2=sched.schedule({v:2}),p3=sched.schedule({v:3});
 assert.equal(timers.length,1); // 窗口内只排一个定时器
 timers[0].fn();
 await Promise.all([p1,p2,p3]);
 assert.deepEqual(saved,[{v:3}]); // 中间状态不逐个刷盘
 const p4=sched.schedule({v:4},{immediate:true});
 await p4;assert.deepEqual(saved,[{v:3},{v:4}]);
 const p5=sched.schedule({v:5});
 await sched.flush();await p5;
 assert.deepEqual(saved,[{v:3},{v:4},{v:5}]);
 // 保存失败时等待者收到拒绝
 const bad=createSaveScheduler(async()=>{throw new Error('disk full');},{delayMs:1});
 await assert.rejects(bad.schedule({v:1},{immediate:true}),/disk full/);
});

test('#11 events 剪裁只动最旧日常类，里程碑永久保留',()=>{
 const events=[];
 for(let i=0;i<100;i++)events.push({id:'e'+i,type:i%10===0?'achievement':'todo',title:'事件'+i});
 const {events:kept,pruned}=pruneEvents(events,50);
 assert.equal(pruned,50);assert.equal(kept.length,50);
 assert.equal(kept.filter(e=>e.type==='achievement').length,10); // 里程碑一条不丢
 assert.equal(kept[kept.length-1].id,'e99'); // 最近的保留
 assert.deepEqual(pruneEvents(events.slice(0,10),50),{events:events.slice(0,10),pruned:0});
 assert.ok(EVENT_CAP>=20000);
});

test('#11 恢复上限覆盖应用实际产出：长正文/大集合可恢复，导出预检提前警告',()=>{
 const s=createState();s.settings.onboarded=true;
 s.items.push({id:'big',kind:'note',title:'长笔记',body:'字'.repeat(3*1024*1024),created:'2027-01-01T00:00:00.000Z'});
 const restored=parseBackupText(JSON.stringify(s)); // 旧上限 2M 字会拒绝
 assert.equal(restored.items[0].body.length,3*1024*1024);
 assert.ok(BACKUP_LIMITS.collection>=50000&&BACKUP_LIMITS.string>=16*1024*1024);
 assert.deepEqual(backupWarnings(s),[]);
 const huge=createState();
 huge.items.push({id:'x',kind:'note',title:'t',body:'字'.repeat(BACKUP_LIMITS.string+1)});
 assert.ok(backupWarnings(huge).some(w=>/超过恢复上限/.test(w)));
});

test('记忆宇宙 5000 节点布局 O(N)，三视图都不阻塞主线程',()=>{
 const items=Array.from({length:5000},(_,i)=>({id:'m'+i,kind:'idea',title:'记忆'+i,memory:true,
  tags:'t'+(i%20),created:`202${i%7}-${String(i%12+1).padStart(2,'0')}-15T02:00:00.000Z`}));
 const g=projectMemories(items,[],[],[]);
 for(const mode of ['universe','tree','sphere']){
  const t=performance.now();const pts=layoutMemory(g,mode);const ms=performance.now()-t;
  assert.equal(pts.size,5000);
  assert.ok(ms<300,`${mode} 布局 ${ms.toFixed(0)}ms 应远低于旧实现 ~800-1758ms`);
 }
});

test('#39 侧栏宽度动画不逐帧驱动主内容区重排',()=>{
 assert.doesNotMatch(sidebar,/onUpdate=.*sidebar-width/);
 assert.match(sidebar,/\[mobile,horizontal,collapsed\]/);
});

test('#4 接线：项目/关联/时间线/runs 都有上限与显示更多',()=>{
 assert.match(app,/PAGE_SIZES\.projectCards/);
 assert.match(app,/搜索要关联的内容/);
 assert.match(app,/PAGE_SIZES\.runs/);
 assert.match(timeline,/timelinePage/);
 assert.match(app,/createSaveScheduler/);
 assert.match(app,/visibilitychange/);
});
