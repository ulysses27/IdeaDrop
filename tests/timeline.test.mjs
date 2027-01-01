import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {heatLevel,activityByDay,mondayOf,buildHeatWeeks,groupEventsByDay,streakDays,eventTime,dayGroupLabel} from '../src/timeline.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('时间线热力分档: 0/1/2-3/4-6/≥7 五档',()=>{
 assert.equal(heatLevel(0),0);assert.equal(heatLevel(1),1);
 assert.equal(heatLevel(2),2);assert.equal(heatLevel(3),2);
 assert.equal(heatLevel(4),3);assert.equal(heatLevel(6),3);
 assert.equal(heatLevel(7),4);assert.equal(heatLevel(99),4);
 assert.equal(heatLevel(-1),0);assert.equal(heatLevel(undefined),0);
});

test('时间线热力格: 26列×7行周一对齐，未来置灰、今天标记、月份标签',()=>{
 // 2027-01-02 是周六，本周一 2026-12-28，周日 2027-01-03 为未来
 assert.equal(mondayOf('2027-01-02'),'2026-12-28');
 assert.equal(mondayOf('2026-12-28'),'2026-12-28');
 assert.equal(mondayOf('2027-01-03'),'2026-12-28');
 const counts=new Map([['2027-01-02',8],['2027-01-01',2]]);
 const {weeks,monthLabels}=buildHeatWeeks('2027-01-02',counts,26);
 assert.equal(weeks.length,26);
 assert.ok(weeks.every(c=>c.length===7));
 const last=weeks[25];
 assert.equal(last[0].date,'2026-12-28'); // 周一
 assert.equal(last[5].date,'2027-01-02'); // 周六=今天
 assert.equal(last[5].isToday,true);assert.equal(last[5].level,4);
 assert.equal(last[4].level,2);
 assert.equal(last[6].date,'2027-01-03');assert.equal(last[6].future,true);
 assert.equal(monthLabels.length,26);
 assert.ok(monthLabels.includes('1月'));
 assert.equal(weeks[0][0].date,'2026-07-06'); // 25 周前的周一
});

test('时间线分组: 按天倒序、今天/昨天/M月D日标题、组内倒序',()=>{
 const events=[
  {id:'a',type:'todo',title:'旧',date:'2026-12-30T09:00:00'},
  {id:'b',type:'focus',title:'早',date:'2027-01-02T09:00:00'},
  {id:'c',type:'todo',title:'晚',date:'2027-01-02T15:30:00'},
  {id:'d',type:'memory',title:'回忆',date:'2027-01-01'},
  {id:'e',type:'todo',title:'坏日期',date:'not-a-date'},
 ];
 const groups=groupEventsByDay(events,'2027-01-02');
 assert.deepEqual(groups.map(g=>g.date),['2027-01-02','2027-01-01','2026-12-30']);
 assert.deepEqual(groups.map(g=>g.label),['今天','昨天','2026年12月30日']);
 assert.deepEqual(groups[0].events.map(e=>e.id),['c','b']);
 assert.equal(dayGroupLabel('2025-06-15','2027-01-02'),'2025年6月15日');
 assert.equal(eventTime('2027-01-02T15:30:00'),'15:30');
 assert.equal(eventTime('2027-01-01'),'');
});

test('时间线连续记录: 今天活跃从今天数，今天空白从昨天数，断档清零',()=>{
 const counts=activityByDay([
  {date:'2027-01-02T10:00:00'},{date:'2027-01-01T10:00:00'},
  {date:'2026-12-31T10:00:00'},{date:'2026-12-29T10:00:00'},
 ]);
 assert.equal(counts.get('2027-01-02'),1);
 assert.equal(streakDays(counts,'2027-01-02'),3);
 const noToday=new Map([['2027-01-01',1],['2026-12-31',1]]);
 assert.equal(streakDays(noToday,'2027-01-02'),2); // 今天还没记录不打断
 assert.equal(streakDays(new Map(),'2027-01-02'),0);
 assert.equal(streakDays(new Map([['2026-12-30',1]]),'2027-01-02'),0);
});

test('时间线组合版落地: 橙色阶/联动/独立滚动/深色/reduced',()=>{
 const css=read('src/polish11.css'),comp=read('src/components/TimelinePanel.tsx'),app=read('src/App.tsx');
 for(const c of ['#fdf0e6','#fbd9b8','#f5a65b','#ea580c','#431407'])assert.ok(css.includes(c),c);
 assert.match(css,/\.tl-cell\.is-today\{[^}]*#f1fa00/);      // 今天荧光黄标记
 assert.match(css,/\.tl-cell\.is-selected\{[^}]*#111114/);    // 选中黑圈
 assert.match(css,/\.tl-day\{[^}]*color:#6d7c00/);            // 分组标题橄榄黄绿
 assert.match(css,/\.tl-axis:before/);                        // 真竖线
 assert.match(css,/\.tl-scroll\{[^}]*overflow-y:auto/);       // 独立滚动防页面跳动
 assert.match(css,/\.theme-dark \.tl-panel/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(comp,/buildHeatWeeks\(todayStr,counts,26\)/);
 assert.match(comp,/useMemo/);
 assert.match(comp,/scrollTo/);                               // 选日期滚到分组
 assert.match(comp,/显示更早的记录/);                          // 分页渲染防卡
 assert.match(app,/<TimelinePanel events=\{events\}/);
 assert.match(app,/onSelectDate=\{d=>\{setSelectedDate\(d\);setMonth/); // 热力格同步日历月份
 assert.match(read('src/main.tsx'),/polish10\.css'\);await import\('\.\/polish11\.css'\)/); // 加载顺序在 polish10 后
});
