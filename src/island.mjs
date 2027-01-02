// 桌面灵动岛：纯逻辑（主窗口汇总状态、快速记录解析、IPC 载荷清洗、显隐决策），可单测。
// 主窗口把 islandSummary 的结果经 IPC 推给灵动岛窗口；灵动岛只展示与回传快速记录，不持有业务数据。
import {today,localDate,priorityRank} from './domain.mjs';

// 优先级与应用统一口径 紧急>重要>普通（审计第二批 #15，复用 domain.priorityRank）。
// 灵动岛布局主题（用户选定 1/2/4/5/6/7/9，默认 9 混合版）：id 存 settings.islandTheme。
export const ISLAND_THEMES=[
  {id:'hybrid',no:9,label:'混合版',desc:'胶囊收起，悬停展开左右分栏'},
  {id:'bento',no:1,label:'Bento 便当盒',desc:'专注大格，AI/待办小格'},
  {id:'capsule',no:2,label:'胶囊展开卡',desc:'平时一条胶囊，悬停展开'},
  {id:'dashboard',no:4,label:'仪表盘圆环',desc:'专注圆环居中，信息环绕'},
  {id:'timeline',no:5,label:'时间线日程流',desc:'按先后竖排'},
  {id:'split',no:6,label:'左右分栏',desc:'左专注大区，右信息列'},
  {id:'dock',no:7,label:'Dock 横条',desc:'图标角标，悬停放大'},
];
export const DEFAULT_ISLAND_THEME='hybrid';
export function normalizeIslandTheme(value){return ISLAND_THEMES.some(t=>t.id===value)?value:DEFAULT_ISLAND_THEME;}
// 只有混合版/胶囊是收起→展开两态，其余主题常驻完整面板。
export function islandCollapsible(theme){return theme==='hybrid'||theme==='capsule';}
export function formatCountdown(seconds){
  const s=Math.max(0,Math.round(Number(seconds)||0));
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}
// 今日待办 = 未完成且日期为今天或已逾期（与工作台「今日安排」口径一致）；下一条按日期、优先级排序。
export function todayTodos(state,day=today()){
  return (state?.items||[])
    .filter(i=>i&&!i.deleted&&i.kind==='todo'&&!i.done&&i.date&&i.date<=day)
    .sort((a,b)=>a.date.localeCompare(b.date)||priorityRank(a.priority)-priorityRank(b.priority)||String(a.created||'').localeCompare(String(b.created||'')));
}
export function islandSummary(state,{timer=0,running=false,paused=false,focusTitle='',executing=0,focusTotal=25*60,focusEndsAt=0}={}){
  const todos=todayTodos(state);
  const runs=state?.runs||[];
  const day=today();
  return {
    enabled:state?.settings?.island!==false,
    reduced:!!state?.settings?.reduced,
    theme:normalizeIslandTheme(state?.settings?.islandTheme),
    focus:{running:!!running,paused:!!paused&&!running,seconds:Math.max(0,Math.round(Number(timer)||0)),total:Math.max(60,Math.round(Number(focusTotal)||25*60)),label:formatCountdown(timer),title:String(focusTitle||'').slice(0,60),endsAt:running&&Number.isFinite(Number(focusEndsAt))?Math.round(Number(focusEndsAt)):0},
    ai:{running:Math.max(0,Number(executing)||0),review:runs.filter(r=>r.status==='review').length,reviewId:(runs.find(r=>r.status==='review')||{}).sourceId||''},
    todos:{count:todos.length,next:todos[0]?String(todos[0].title).slice(0,60):'',nextId:todos[0]?.id||'',done:(state?.items||[]).filter(i=>i&&!i.deleted&&i.kind==='todo'&&i.done&&localDate(i.completedAt)===day).length},
  };
}
// 快速记录：默认存想法；「待办：xxx」「todo: xxx」前缀或界面选了待办时存待办（日期为今天）。
export function parseQuickCapture(text,preferredKind='idea'){
  let title=String(text||'').trim();
  let kind=preferredKind==='todo'?'todo':'idea';
  const m=title.match(/^(待办|todo)\s*[:：]\s*/i);
  if(m){kind='todo';title=title.slice(m[0].length).trim();}
  return {kind,title:title.slice(0,200)};
}
const clampInt=(v,max)=>Math.min(max,Math.max(0,Math.round(Number(v)||0)));
// 主进程侧清洗渲染进程推来的状态，避免异常载荷撑坏小窗。
export function sanitizeIslandState(value){
  const v=value&&typeof value==='object'?value:{};
  return {
    enabled:v.enabled!==false,
    reduced:!!v.reduced,
    theme:normalizeIslandTheme(v.theme),
    focus:{running:!!v.focus?.running,paused:!!v.focus?.paused&&!v.focus?.running,seconds:clampInt(v.focus?.seconds,24*3600),total:Math.min(24*3600,Math.max(60,clampInt(v.focus?.total,24*3600)||25*60)),label:formatCountdown(clampInt(v.focus?.seconds,24*3600)),title:String(v.focus?.title||'').slice(0,60),endsAt:Number.isFinite(Number(v.focus?.endsAt))&&Number(v.focus?.endsAt)>0?Math.round(Number(v.focus.endsAt)):0},
    ai:{running:clampInt(v.ai?.running,99),review:clampInt(v.ai?.review,999),reviewId:String(v.ai?.reviewId||'').slice(0,80)},
    todos:{count:clampInt(v.todos?.count,9999),next:String(v.todos?.next||'').slice(0,60),nextId:String(v.todos?.nextId||'').slice(0,80),done:clampInt(v.todos?.done,9999)},
  };
}
export function sanitizeCapture(value){
  const {kind,title}=parseQuickCapture(value?.text,value?.kind);
  if(!title)throw new Error('记录内容不能为空');
  return {kind,title};
}
// 灵动岛只在主窗口不可见（关闭到岛/隐藏）或最小化时出现；退出流程中不出现。
export function shouldShowIsland({enabled=true,mainVisible=true,mainMinimized=false,quitting=false}={}){
  return !!enabled&&!quitting&&(!mainVisible||!!mainMinimized);
}
export const ISLAND_SIZE={compact:{width:368,height:60},expanded:{width:408,height:216}};
// 各主题岛窗尺寸（含窗口内边距）；收起态仅混合版/胶囊用 compact。
const ISLAND_THEME_SIZE={
  hybrid:{compact:{width:384,height:72},expanded:{width:656,height:372}},
  bento:{compact:{width:576,height:356},expanded:{width:576,height:356}},
  capsule:{compact:{width:432,height:72},expanded:{width:544,height:316}},
  dashboard:{compact:{width:536,height:448},expanded:{width:536,height:448}},
  timeline:{compact:{width:496,height:448},expanded:{width:496,height:448}},
  split:{compact:{width:656,height:372},expanded:{width:656,height:372}},
  dock:{compact:{width:576,height:236},expanded:{width:576,height:236}},
};
export function islandSize(theme,expanded,menu=false){
  const size=ISLAND_THEME_SIZE[normalizeIslandTheme(theme)];
  const base=expanded?size.expanded:size.compact;
  // 宽度含右侧外置主题栏(48)与窗口边距；菜单打开时再加菜单宽，菜单不覆盖岛体、无滚动条。
  return {width:base.width+64+(menu?188:0),height:Math.max(base.height+16,menu?330:0)};
}

// 23b 磁贴深链目标：每块磁贴直达对应页/条目，label 是右上角去向小标。
// summary 需带 nextId/reviewId（islandSummary 填充）；无条目时落到对应页，不假装直达条目。
export const ISLAND_TILE_TARGETS={
  focus:{page:'home',anchor:'focus',label:'今日 · 专注'},
  review:{page:'console',anchor:'review',label:'AI 团队 · 待审核'},
  todos:{page:'tasks',label:'待办页'},
  next:{page:'tasks',label:'待办详情'},
  home:{page:'home',label:'今日页'},
};
export function islandTileTarget(tile,summary){
  const base=ISLAND_TILE_TARGETS[tile];
  if(!base)return null;
  const itemId=tile==='next'?(summary?.todos?.nextId||'')
    :tile==='review'?(summary?.ai?.reviewId||''):'';
  return {...base,tile,itemId:String(itemId||'').slice(0,80)};
}
// 主进程侧清洗岛回传的深链目标：只认白名单磁贴，itemId 限长。
export function sanitizeIslandOpen(value){
  const target=islandTileTarget(value?.tile,null);
  if(!target)return null;
  return {...target,itemId:String(value?.itemId||'').slice(0,80)};
}
