import {Lock,BookOpen,CalendarCheck,CalendarDays,CheckCheck,Flag,Flame,Folder,HelpCircle,Keyboard,Lightbulb,ListChecks,Moon,Network,Orbit,Paperclip,Pin,Send,ShieldCheck,Sunrise,Tag,Timer,Trophy,Users,Wrench,Zap} from 'lucide-react';
import {achievementVisual} from './achievement-icons.mjs';
import {uid,localDate,subtaskProgress} from './domain.mjs';
import {useEffect} from 'react';
import {AnimatePresence,motion} from 'framer-motion';
import {motionTokens as mt} from './motion.tokens';
import {AnimatedNumber,useFeelReduced} from './components/motionFeel';

export type Rarity='common'|'rare'|'epic'|'legendary';
export interface AchievementDef{
  key:string;title:string;desc:string;group:string;rarity:Rarity;hidden?:boolean;
  icon:any;target:number;unit?:string;progress:(m:Metrics)=>number;
}
export interface Metrics{
  todosDone:number;clearDay:number;streak:number;ideas:number;tagged:number;
  focusSeconds:number;focusMax:number;memory:number;relations:number;
  dispatched:number;accepted:number;membersUsed:number;reworkPass:number;
  projects:number;projectDoneMax:number;nightOwl:number;burst:number;paletteOpens:number;
  scheduled:number;files:number;subtasksDone:number;urgentDone:number;focusDays:number;
  dispatchTotal:number;earlyBird:number;longNotes:number;projectItemsMax:number;
  memoryDated:number;reviews:number;
}
type Row=Record<string,any>;
const dayOf=(iso?:string)=>localDate(iso)||'';

export function achievementMetrics(s:any):Metrics{
  const items:Row[]=(s.items||[]).filter((i:Row)=>!i.deleted);
  const todos=items.filter(i=>i.kind==='todo');
  const done=todos.filter(i=>i.done);
  // 单日清零：某天到期的待办全部完成（且至少 1 条）
  const byDate=new Map<string,Row[]>();
  for(const t of todos)if(t.date)byDate.set(t.date,[...(byDate.get(t.date)||[]),t]);
  const clearDay=[...byDate.values()].some(list=>list.length>0&&list.every(t=>t.done))?1:0;
  // 连续完成天数（历史最长）
  const doneDays=[...new Set(done.map(t=>dayOf(t.completedAt)).filter(Boolean))].sort();
  let streak=0,run=0,prev='';
  for(const d of doneDays){
    if(prev){const gap=(new Date(d+'T12:00:00').getTime()-new Date(prev+'T12:00:00').getTime())/86400000;run=gap===1?run+1:1;}
    else run=1;
    streak=Math.max(streak,run);prev=d;
  }
  const ideas=items.filter(i=>['idea','note'].includes(i.kind));
  const focus:Row[]=s.focus||[];
  const runs:Row[]=s.runs||[];
  const projectDone=new Map<string,number>();
  for(const t of done)if(t.projectId)projectDone.set(t.projectId,(projectDone.get(t.projectId)||0)+1);
  const createdByDay=new Map<string,number>();
  for(const i of items){const d=dayOf(i.created);if(d)createdByDay.set(d,(createdByDay.get(d)||0)+1);}
  const projectItems=new Map<string,number>();
  for(const i of items)if(i.projectId)projectItems.set(i.projectId,(projectItems.get(i.projectId)||0)+1);
  return{
    todosDone:done.length,clearDay,streak,
    ideas:ideas.length,tagged:ideas.filter(i=>String(i.tags||'').trim()).length,
    focusSeconds:focus.reduce((a,f)=>a+(f.seconds||0),0),
    focusMax:focus.reduce((a,f)=>Math.max(a,f.seconds||0),0),
    memory:items.filter(i=>i.memory).length,
    relations:(s.relations||[]).length,
    dispatched:new Set(runs.map(r=>r.group)).size,
    accepted:runs.filter(r=>r.status==='accepted').length,
    membersUsed:new Set(runs.map(r=>r.memberId)).size,
    reworkPass:runs.filter(r=>r.status==='accepted'&&(r.attempt>1||r.parentId)).length,
    projects:(s.projects||[]).length,
    projectDoneMax:Math.max(0,...projectDone.values()),
    nightOwl:items.some(i=>i.created&&new Date(i.created).getHours()===2)?1:0,
    burst:Math.max(0,...createdByDay.values()),
    paletteOpens:s.settings?.paletteOpens||0,
    scheduled:todos.filter(t=>t.date).length,
    files:items.filter(i=>i.kind==='file').length,
    subtasksDone:items.reduce((a,i)=>a+(subtaskProgress(i)?.done||0),0), // 与卡片/详情同一行解析（#16），删行后旧勾选不计数
    urgentDone:done.filter(t=>t.priority==='紧急').length,
    focusDays:new Set(focus.map(f=>dayOf(f.date)).filter(Boolean)).size,
    dispatchTotal:runs.length,
    earlyBird:items.some(i=>i.created&&new Date(i.created).getHours()===5)?1:0,
    longNotes:ideas.filter(i=>String(i.body||'').trim().length>=800).length,
    projectItemsMax:Math.max(0,...projectItems.values()),
    memoryDated:items.filter(i=>i.memory&&i.memoryDate).length,
    reviews:(s.reviews||[]).length,
  };
}

// 单一数据源：加成就只改这里。first-todo / first-focus / first-memory 与旧版 key 兼容。
export const ACHIEVEMENTS:AchievementDef[]=[
  {key:'first-todo',title:'迈出第一步',desc:'完成任意一条待办',group:'待办',rarity:'common',icon:CheckCheck,target:1,progress:m=>m.todosDone},
  {key:'todo-10',title:'渐入佳境',desc:'累计完成 10 条待办',group:'待办',rarity:'common',icon:CheckCheck,target:10,progress:m=>m.todosDone},
  {key:'todo-50',title:'执行者',desc:'累计完成 50 条待办',group:'待办',rarity:'rare',icon:CheckCheck,target:50,progress:m=>m.todosDone},
  {key:'todo-200',title:'清道夫',desc:'累计完成 200 条待办',group:'待办',rarity:'legendary',icon:CheckCheck,target:200,progress:m=>m.todosDone},
  {key:'todo-clear-day',title:'今日清零',desc:'把某一天到期的待办全部完成',group:'待办',rarity:'common',icon:CalendarCheck,target:1,progress:m=>m.clearDay},
  {key:'todo-streak-7',title:'七日不辍',desc:'连续 7 天都有完成待办',group:'待办',rarity:'rare',icon:Flame,target:7,unit:'天',progress:m=>m.streak},
  {key:'idea-10',title:'念头收集者',desc:'记下 10 条想法与笔记',group:'想法',rarity:'common',icon:Lightbulb,target:10,progress:m=>m.ideas},
  {key:'idea-100',title:'灵感喷泉',desc:'记下 100 条想法与笔记',group:'想法',rarity:'epic',icon:Lightbulb,target:100,progress:m=>m.ideas},
  {key:'idea-tagged-20',title:'井井有条',desc:'20 条想法带上标签',group:'想法',rarity:'common',icon:Tag,target:20,progress:m=>m.tagged},
  {key:'first-focus',title:'专注的开始',desc:'完成一轮专注计时',group:'专注',rarity:'common',icon:Timer,target:1,progress:m=>m.focusSeconds>0?1:0},
  {key:'focus-1h',title:'一小时沉浸',desc:'累计专注 1 小时',group:'专注',rarity:'common',icon:Timer,target:3600,unit:'秒',progress:m=>m.focusSeconds},
  {key:'focus-10h',title:'心流常客',desc:'累计专注 10 小时',group:'专注',rarity:'rare',icon:Timer,target:36000,unit:'秒',progress:m=>m.focusSeconds},
  {key:'focus-50h',title:'深度工作者',desc:'累计专注 50 小时',group:'专注',rarity:'legendary',icon:Timer,target:180000,unit:'秒',progress:m=>m.focusSeconds},
  {key:'focus-90min',title:'长跑选手',desc:'单次专注达到 90 分钟',group:'专注',rarity:'rare',icon:Zap,target:5400,unit:'秒',progress:m=>m.focusMax},
  {key:'first-memory',title:'留下第一份记忆',desc:'把任意内容加入记忆空间',group:'记忆',rarity:'common',icon:Orbit,target:1,progress:m=>m.memory},
  {key:'memory-10',title:'记忆星图',desc:'记忆空间里有 10 条内容',group:'记忆',rarity:'common',icon:Orbit,target:10,progress:m=>m.memory},
  {key:'memory-50',title:'宇宙馆长',desc:'记忆空间里有 50 条内容',group:'记忆',rarity:'epic',icon:Orbit,target:50,progress:m=>m.memory},
  {key:'relations-10',title:'织网者',desc:'建立 10 条内容关系',group:'记忆',rarity:'common',icon:Network,target:10,progress:m=>m.relations},
  {key:'ai-first-dispatch',title:'第一次交接',desc:'首次把内容交给 AI',group:'AI 团队',rarity:'common',icon:Send,target:1,progress:m=>m.dispatched},
  {key:'ai-accepted-10',title:'审核官',desc:'审核通过 10 次 AI 结果',group:'AI 团队',rarity:'rare',icon:ShieldCheck,target:10,progress:m=>m.accepted},
  {key:'ai-three-members',title:'全员出动',desc:'三个 AI 员工都接过任务',group:'AI 团队',rarity:'rare',icon:Users,target:3,progress:m=>m.membersUsed},
  {key:'ai-rework-pass',title:'打磨成器',desc:'一份返工后的结果最终审核通过',group:'AI 团队',rarity:'rare',icon:Wrench,target:1,progress:m=>m.reworkPass},
  {key:'project-3',title:'多线并进',desc:'创建 3 个项目',group:'项目',rarity:'common',icon:Folder,target:3,progress:m=>m.projects},
  {key:'project-done-20',title:'项目攻坚',desc:'在同一个项目内完成 20 条待办',group:'项目',rarity:'rare',icon:Folder,target:20,progress:m=>m.projectDoneMax},
  {key:'night-owl',title:'夜猫子',desc:'凌晨 2 点记下一条内容',group:'隐藏',rarity:'rare',hidden:true,icon:Moon,target:1,progress:m=>m.nightOwl},
  {key:'burst-20',title:'灵感爆发',desc:'一天之内记下 20 条内容',group:'隐藏',rarity:'epic',hidden:true,icon:Zap,target:20,progress:m=>m.burst},
  {key:'palette-50',title:'键盘侠',desc:'用 Ctrl+K 打开命令面板 50 次',group:'隐藏',rarity:'rare',hidden:true,icon:Keyboard,target:50,progress:m=>m.paletteOpens},
  {key:'todo-scheduled-30',title:'排期达人',desc:'为 30 条待办安排日期',group:'待办',rarity:'common',icon:CalendarCheck,target:30,progress:m=>m.scheduled},
  {key:'subtask-10',title:'拆解新手',desc:'勾完 10 个子任务',group:'待办',rarity:'common',icon:ListChecks,target:10,progress:m=>m.subtasksDone},
  {key:'todo-urgent-10',title:'救火队长',desc:'完成 10 条紧急待办',group:'待办',rarity:'rare',icon:Flag,target:10,progress:m=>m.urgentDone},
  {key:'todo-500',title:'不动如山',desc:'累计完成 500 条待办',group:'待办',rarity:'legendary',icon:CheckCheck,target:500,progress:m=>m.todosDone},
  {key:'idea-long-5',title:'长文作者',desc:'写下 5 条正文不少于 800 字的想法或笔记',group:'想法',rarity:'epic',icon:BookOpen,target:5,progress:m=>m.longNotes},
  {key:'focus-days-7',title:'专注节律',desc:'在 7 个不同的日子完成专注',group:'专注',rarity:'rare',icon:CalendarCheck,target:7,unit:'天',progress:m=>m.focusDays},
  {key:'memory-dated-20',title:'时间旅行者',desc:'为 20 条记忆标上回忆日期',group:'记忆',rarity:'epic',icon:CalendarDays,target:20,progress:m=>m.memoryDated},
  {key:'ai-dispatch-25',title:'流水线调度',desc:'累计向 AI 员工交接 25 次任务',group:'AI 团队',rarity:'rare',icon:Send,target:25,progress:m=>m.dispatchTotal},
  {key:'ai-reviews-30',title:'严选主编',desc:'完成 30 次 AI 结果审核',group:'AI 团队',rarity:'epic',icon:ShieldCheck,target:30,progress:m=>m.reviews},
  {key:'project-items-50',title:'项目园丁',desc:'让同一个项目积累 50 条内容',group:'项目',rarity:'epic',icon:Folder,target:50,progress:m=>m.projectItemsMax},
  {key:'file-10',title:'素材猎手',desc:'在素材收件箱关联 10 个文件',group:'素材',rarity:'common',icon:Paperclip,target:10,progress:m=>m.files},
  {key:'early-bird',title:'晨光捕手',desc:'清晨 5 点记下一条内容',group:'隐藏',rarity:'rare',hidden:true,icon:Sunrise,target:1,progress:m=>m.earlyBird},
  {key:'todo-streak-30',title:'三十日长明',desc:'连续 30 天都有完成待办',group:'隐藏',rarity:'legendary',hidden:true,icon:Flame,target:30,unit:'天',progress:m=>m.streak},
];
export const rarityNames:Record<Rarity,string>={common:'普通',rare:'稀有',epic:'史诗',legendary:'罕见'};
export const achievementByKey=(key:string)=>ACHIEVEMENTS.find(a=>a.key===key);
// 图标系统：类别图标+递进色阶（achievement-icons.mjs），徽章颜色走 CSS 变量。
export const badgeStyle=(def:AchievementDef,unlocked=true)=>{const v=achievementVisual(def,unlocked);return{'--ach-fg':v.fg,'--ach-bg':v.bg,'--ach-ring':v.ring} as React.CSSProperties;};
export {achievementVisual};

// 评估并写入新解锁，返回新解锁定义（调用方决定是否弹 toast）。已解锁记录原样保留。
export function evaluateAchievements(state:any):AchievementDef[]{
  const metrics=achievementMetrics(state);
  const have=new Set((state.achievements||[]).map((a:Row)=>a.key));
  const fresh:AchievementDef[]=[];
  for(const def of ACHIEVEMENTS){
    if(have.has(def.key))continue;
    if(def.progress(metrics)>=def.target){
      state.achievements.push({id:uid(),key:def.key,title:def.title,date:new Date().toISOString()});
      state.events.push({id:uid(),title:'达成成就：'+def.title,type:'achievement',date:new Date().toISOString()});
      fresh.push(def);
    }
  }
  return fresh;
}

export function progressLabel(def:AchievementDef,value:number){
  const shown=Math.min(value,def.target);
  if(def.unit==='秒'){
    const fmt=(sec:number)=>sec>=3600?`${Math.floor(sec/3600)} 小时`:sec>=60?`${Math.floor(sec/60)} 分钟`:`${sec} 秒`;
    return `${fmt(shown)} / ${fmt(def.target)}`;
  }
  return `${shown} / ${def.target}${def.unit||''}`;
}

// WebAudio 合成短音：两声上扬（E6→A6），无外部音频文件
let audioCtx:AudioContext|null=null;
export function playAchievementSound(){
  try{
    audioCtx=audioCtx||new (window.AudioContext||(window as any).webkitAudioContext)();
    if(audioCtx.state==='suspended')void audioCtx.resume();
    const t=audioCtx.currentTime;
    [1318.5,1760].forEach((freq,i)=>{
      const osc=audioCtx!.createOscillator(),gain=audioCtx!.createGain();
      osc.type='sine';osc.frequency.value=freq;
      gain.gain.setValueAtTime(0,t+i*0.09);
      gain.gain.linearRampToValueAtTime(0.12,t+i*0.09+0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001,t+i*0.09+0.45);
      osc.connect(gain).connect(audioCtx!.destination);
      osc.start(t+i*0.09);osc.stop(t+i*0.09+0.5);
    });
  }catch{/* 音频不可用时静默 */}
}

const groupPage:Record<string,string>={'待办':'tasks','想法':'ideas','专注':'home','记忆':'memory','AI 团队':'console','项目':'projects','素材':'files','隐藏':'achievements'};
export function AchievementWall({state,onToggleFeatured,onJump}:{state:any;onToggleFeatured:(key:string)=>void;onJump?:(page:string)=>void}){
  const metrics=achievementMetrics(state);
  const feelReduced=useFeelReduced(!!state.settings?.reduced);
  const unlocked=new Map<string,Row>((state.achievements||[]).map((a:Row)=>[a.key,a]));
  const total=ACHIEVEMENTS.length,done=ACHIEVEMENTS.filter(a=>unlocked.has(a.key)).length;
  const recent=[...unlocked.values()].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0];
  const recentDef=recent?achievementByKey(recent.key):undefined;
  const pinned:string[]=(Array.isArray(state.settings?.featuredAchievements)?state.settings.featuredAchievements:[]).filter((k:string)=>unlocked.has(k));
  const rarityRank:Record<Rarity,number>={legendary:0,epic:1,rare:2,common:3};
  const featured=(pinned.length?pinned.map(achievementByKey).filter(Boolean) as AchievementDef[]
    :ACHIEVEMENTS.filter(a=>unlocked.has(a.key)).sort((a,b)=>rarityRank[a.rarity]-rarityRank[b.rarity]||String(unlocked.get(b.key)?.date||'').localeCompare(String(unlocked.get(a.key)?.date||'')))
  ).slice(0,4);
  const dateLabel=(s:string)=>new Date(s).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const groups=[...new Set(ACHIEVEMENTS.map(a=>a.group))];
  return <>
    <section className="panel achievement-intro">
      <Trophy size={36}/>
      <div className="achievement-summary">
        <h2>每一小步，都有回响。</h2>
        <p>已解锁 <strong><AnimatedNumber value={done}/> / {total}</strong> · 完成率 <AnimatedNumber value={total?Math.round(done/total*100):0} suffix="%"/>{recentDef&&<> · 最近解锁「{recentDef.title}」{dateLabel(recent.date)}</>}</p>
        <div className="achievement-total-bar" role="progressbar" aria-valuenow={done} aria-valuemax={total} aria-label="成就完成率"><motion.span initial={{scaleX:0}} whileInView={{scaleX:total?done/total:0}} viewport={{once:true}} transition={{duration:feelReduced?0:mt.dur.slow,ease:mt.ease.out}}/></div>
      </div>
    </section>
    {featured.length>0&&<section className="panel wide achievement-featured">
      <div className="card-heading"><h2>精选成就</h2><span className="pill">{pinned.length?'已置顶 · 点卡片取消':'自动按稀有度 · 点已解锁卡片置顶'}</span></div>
      <div className="achievement-featured-row">{featured.map(def=>{const Icon=def.icon;return <div key={def.key} className={'achievement-featured-item rarity-'+def.rarity}><span className="achievement-badge" style={badgeStyle(def)}><Icon size={26}/></span><div><strong>{def.title}</strong><small>{rarityNames[def.rarity]}{unlocked.get(def.key)?.date?' · '+dateLabel(unlocked.get(def.key)!.date):''}</small></div></div>;})}</div>
    </section>}
    {groups.map(group=><section className="panel wide achievement-group" key={group}>
      <div className="card-heading"><h2>{group}</h2><span className="count"><AnimatedNumber value={ACHIEVEMENTS.filter(a=>a.group===group&&unlocked.has(a.key)).length}/> / {ACHIEVEMENTS.filter(a=>a.group===group).length}</span></div>
      <div className="achievement-wall">
        {ACHIEVEMENTS.filter(a=>a.group===group).map(def=>{
          const got=unlocked.get(def.key);
          const value=def.progress(metrics);
          const secret=def.hidden&&!got;
          const Icon=secret?HelpCircle:def.icon;
          const isPinned=pinned.includes(def.key);
          return <article key={def.key} className={'achievement-card rarity-'+def.rarity+(got?' unlocked':' locked')+(isPinned?' pinned':'')}
            onClick={got?()=>onToggleFeatured(def.key):undefined}
            title={got?(isPinned?'点击取消置顶精选':'点击置顶为精选成就'):undefined}
            role={got?'button':undefined} tabIndex={got?0:undefined}
            onKeyDown={got?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onToggleFeatured(def.key);}}:undefined}>
            <span className={'achievement-badge'+(secret?' secret':'')} style={badgeStyle(def,!!got)}><Icon size={26}/>{isPinned&&<Pin size={12} className="achievement-pin"/>}{!got&&!secret&&<Lock size={12} className="achievement-pin" aria-label="未解锁"/>}</span>
            <div className="achievement-card-main">
              <div className="achievement-card-head"><strong>{def.title}</strong><em className="achievement-rarity">{secret?'隐藏 · ':''}{rarityNames[def.rarity]}</em></div>
              <p>{def.desc}</p>
              {got?<><small className="achievement-date">已解锁 · {dateLabel(got.date)}</small>{onJump&&groupPage[def.group]&&<button type="button" className="achievement-jump" onClick={e=>{e.stopPropagation();onJump(groupPage[def.group]);}}>去{def.group}看看 →</button>}</>
                 :<><div className="achievement-progress" role="progressbar" aria-valuenow={Math.min(value,def.target)} aria-valuemax={def.target} aria-label={def.title+'进度'}><motion.span initial={{scaleX:0}} whileInView={{scaleX:Math.min(1,value/def.target)}} viewport={{once:true}} transition={{duration:feelReduced?0:mt.dur.slow,ease:mt.ease.out}}/></div><small>{progressLabel(def,value)}</small></>}
            </div>
          </article>;
        })}
      </div>
    </section>)}
  </>;
}

// 成就 Toast 排队不堆叠：同时只展示队首一个，退场后下一个才入场（mode="wait"）。
// 分级辉光在 motion-feel.css：普通灰底 / 稀有+史诗荧光黄辉光 / 罕见红光+shine。
const TOAST_SECONDS:Record<Rarity,number>={common:4,rare:5,epic:5.5,legendary:6.5};
export function AchievementToasts({queue,onDone,reduced}:{queue:AchievementDef[],onDone:()=>void,reduced?:boolean}){
  const def=queue[0];
  const feelReduced=useFeelReduced(!!reduced);
  const seconds=def?TOAST_SECONDS[def.rarity]:0;
  useEffect(()=>{
    if(!def)return;
    const id=setTimeout(onDone,seconds*1000);
    return()=>clearTimeout(id);
    // 只依赖队首 key：队列追加不重置当前 toast 的停留与进度条
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[def?.key]);
  const Icon=def?.icon;
  return <div className="achievement-toast-stack" aria-live="polite">
    <AnimatePresence mode="wait">
    {def&&Icon&&<motion.div className={'achievement-toast rarity-'+def.rarity} key={def.key}
      initial={feelReduced?{opacity:0}:{opacity:0,x:64,scale:.97}}
      animate={{opacity:1,x:0,scale:1}}
      exit={feelReduced?{opacity:0}:{opacity:0,x:44,scale:.98}}
      transition={feelReduced?{duration:0}:def.rarity==='legendary'
        ?mt.spring.shift
        :mt.spring.settle}>
      <span className="achievement-badge" style={badgeStyle(def)}><Icon size={28}/></span>
      <div><small>成就解锁 · {rarityNames[def.rarity]}</small><strong>{def.title}</strong><p>{def.desc}</p></div>
      {queue.length>1&&<span className="achievement-toast-more">+{queue.length-1}</span>}
      <motion.span className="achievement-toast-progress" aria-hidden="true"
        initial={{scaleX:feelReduced?1:0}} animate={{scaleX:1}}
        transition={{duration:feelReduced?0:seconds,ease:'linear'}}/>
    </motion.div>}
    </AnimatePresence>
  </div>;
}
