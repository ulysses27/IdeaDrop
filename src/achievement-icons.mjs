// 成就图标系统（2027-01-02 用户规则）：按类别设计小图标；同类递进成就共用同一图标、
// 颜色随档位逐渐变化，不逐个新设计；隐藏成就未解锁用问号徽章，名字与条件直接列出，
// 颜色取最罕见档（黑金）。
// 2027-01-02 二改（用户：不同类型颜色不要太相近）：每个类别有自己的色相，
// 跨类别在色轮上拉开；同类递进只在自家色相内由浅到深（饱和升、明度降），
// 稀有度改由文字标签与 Toast 边框表达，不再把所有类别末档压成同一种稀有度色。
// 纯数据模块（图标只记 lucide 名），achievements.tsx 负责映射到组件，可单测。

export const RARITY_COLORS={
  common:{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'},
  rare:{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'},
  epic:{fg:'#7c3aed',bg:'#efe7fd',ring:'#d3bdf7'},
  legendary:{fg:'#dc2626',bg:'#fde8e8',ring:'#f3b3b3'},
};
export const RARITY_RANK={common:0,rare:1,epic:2,legendary:3};
// 隐藏未解锁：黑金（比罕见红更罕见一档的观感）
export const HIDDEN_LOCKED={fg:'#f5c542',bg:'#17131f',ring:'#8a6d1f'};

// 类别（series）：icon=lucide 图标名，hue=类别色相（色轮上彼此拉开），
// hueEnd=递进末档色相（可选，档位间平滑过渡，如火焰橙→红），
// sat=[首档,末档] 饱和度%，light=[首档,末档] 前景明度%（黄/橙档明度压低保对比）。
// tiers 由 hue/sat/light 按档位生成：浅→深、淡→浓。
const SERIES_DEF={
  'todo-done':{label:'待办完成',icon:'CheckCheck',hue:112,sat:[38,72],light:[40,30],
    keys:['first-todo','todo-10','todo-50','todo-200','todo-500']},
  'todo-day':{label:'日程安排',icon:'CalendarCheck',hue:140,sat:[42,68],light:[38,30],
    keys:['todo-clear-day','todo-scheduled-30']},
  'streak':{label:'连续坚持',icon:'Flame',hue:24,hueEnd:2,sat:[82,84],light:[42,40],
    keys:['todo-streak-7','todo-streak-30']},
  'todo-craft':{label:'拆解与救火',icon:'ListChecks',hue:210,sat:[55,62],light:[42,38],
    keys:['subtask-10']},
  'todo-urgent':{label:'紧急处理',icon:'Flag',hue:342,sat:[72,78],light:[44,40],
    keys:['todo-urgent-10']},
  'idea':{label:'想法积累',icon:'Lightbulb',hue:40,sat:[78,84],light:[36,32],
    keys:['idea-10','idea-100']},
  'idea-organize':{label:'整理标注',icon:'Tag',hue:320,sat:[58,66],light:[42,38],
    keys:['idea-tagged-20']},
  'idea-long':{label:'长文写作',icon:'BookOpen',hue:264,sat:[52,60],light:[46,40],
    keys:['idea-long-5']},
  'focus-total':{label:'专注累计',icon:'Timer',hue:202,sat:[40,80],light:[44,34],
    keys:['first-focus','focus-1h','focus-10h','focus-50h']},
  'focus-single':{label:'单次长专注',icon:'Zap',hue:256,sat:[72,78],light:[52,46],
    keys:['focus-90min']},
  'focus-days':{label:'专注节律',icon:'CalendarCheck',hue:176,sat:[62,70],light:[34,28],
    keys:['focus-days-7']},
  'memory':{label:'记忆积累',icon:'Orbit',hue:280,sat:[36,62],light:[50,40],
    keys:['first-memory','memory-10','memory-50']},
  'memory-link':{label:'记忆织网',icon:'Network',hue:192,sat:[66,74],light:[36,30],
    keys:['relations-10']},
  'memory-dated':{label:'回忆标注',icon:'CalendarDays',hue:298,sat:[56,64],light:[44,38],
    keys:['memory-dated-20']},
  'ai-dispatch':{label:'AI 交接',icon:'Send',hue:238,sat:[42,74],light:[48,40],
    keys:['ai-first-dispatch','ai-dispatch-25']},
  'ai-review':{label:'AI 审核',icon:'ShieldCheck',hue:156,sat:[52,66],light:[36,28],
    keys:['ai-accepted-10','ai-reviews-30']},
  'ai-team':{label:'AI 团队',icon:'Users',hue:222,sat:[66,72],light:[46,40],
    keys:['ai-three-members']},
  'ai-rework':{label:'返工打磨',icon:'Wrench',hue:28,sat:[34,42],light:[38,32],
    keys:['ai-rework-pass']},
  'project':{label:'项目推进',icon:'Folder',hue:76,sat:[30,52],light:[38,30],
    keys:['project-3','project-done-20','project-items-50']},
  'file':{label:'素材收集',icon:'Paperclip',hue:32,sat:[14,20],light:[42,36],
    keys:['file-10']},
  // 隐藏单项：解锁后露真图标与自家色相，未解锁一律问号黑金。
  'hidden-night':{label:'隐藏 · 夜',icon:'Moon',hue:248,sat:[58,64],light:[46,40],keys:['night-owl']},
  'hidden-burst':{label:'隐藏 · 爆发',icon:'Zap',hue:308,sat:[70,76],light:[46,40],keys:['burst-20']},
  'hidden-palette':{label:'隐藏 · 键盘',icon:'Keyboard',hue:184,sat:[30,38],light:[34,28],keys:['palette-50']},
  'hidden-early':{label:'隐藏 · 晨光',icon:'Sunrise',hue:24,sat:[84,88],light:[40,36],keys:['early-bird']},
};

const lerp=(a,b,t)=>a+(b-a)*t;
function tierColors(def){
  const n=def.keys.length;
  return def.keys.map((_,i)=>{
    const t=n===1?0.65:i/(n-1); // 单档取偏深一档，颜色立得住
    const hue=Math.round(lerp(def.hue,def.hueEnd??def.hue,t));
    const sat=Math.round(lerp(def.sat[0],def.sat[1],t));
    const light=Math.round(lerp(def.light[0],def.light[1],t));
    return{
      hue,
      fg:`hsl(${hue} ${sat}% ${light}%)`,
      bg:`hsl(${hue} ${Math.min(88,sat+22)}% ${Math.round(lerp(94,89,t))}%)`,
      ring:`hsl(${hue} ${Math.min(80,sat+8)}% ${Math.round(lerp(80,66,t))}%)`,
    };
  });
}

export const ACHIEVEMENT_SERIES={};
for(const [id,def] of Object.entries(SERIES_DEF))
  ACHIEVEMENT_SERIES[id]={label:def.label,icon:def.icon,hue:def.hue,tiers:tierColors(def),keys:def.keys};

const BY_KEY={};
for(const [seriesId,s] of Object.entries(ACHIEVEMENT_SERIES))
  s.keys.forEach((key,tier)=>{BY_KEY[key]={series:seriesId,label:s.label,icon:s.icon,tier,tiers:s.tiers.length,...s.tiers[Math.min(tier,s.tiers.length-1)]};});

// def: {key,rarity,hidden}；unlocked: 是否已解锁。
// 返回 {icon,fg,bg,ring,hue,series,label,tier,tiers,secret}
export function achievementVisual(def,unlocked=true){
  const base=BY_KEY[def?.key];
  if(def?.hidden&&!unlocked)
    return{icon:'HelpCircle',...HIDDEN_LOCKED,hue:45,series:base?.series||'hidden',label:'隐藏成就',tier:base?.tier??0,tiers:base?.tiers??1,secret:true};
  if(base)return{...base,secret:false};
  const c=RARITY_COLORS[def?.rarity]||RARITY_COLORS.common;
  return{icon:'Trophy',...c,hue:45,series:'misc',label:'成就',tier:0,tiers:1,secret:false};
}
export const achievementVisualKeys=()=>Object.keys(BY_KEY);

// 色相环距离（0–180）。挂件相邻徽章靠它判断是否太相近。
export function hueDistance(a,b){
  const d=Math.abs(((a-b)%360+360)%360);
  return Math.min(d,360-d);
}

// 首页挂件选择（2027-01-02 用户规则）：置顶精选（featured）优先展示（按置顶顺序），
// 其余名额最多补到 4 个已解锁，按稀有度从高到低
// （罕见>史诗>稀有>普通），同稀有度最近解锁优先；同稀有度内部再微调顺序，
// 让相邻徽章色相尽量拉开（不跨稀有度换位）。已解锁不足 4 个时，
// 补 1 个隐藏未解锁（黑金问号，稀有度最高者）留个念想，总数仍 ≤4。
// records:[{key,date}]，defs:成就定义数组（{key,rarity,hidden}）。
// 返回 [{key,rarity,date,secret}]，secret=true 为隐藏未解锁补位。
export function selectCharms(records,defs,limit=4,featured=[]){
  const byKey=new Map((defs||[]).map(d=>[d.key,d]));
  const unlocked=(records||[])
    .map(r=>({key:r.key,date:r.date||'',rarity:byKey.get(r.key)?.rarity||'common',secret:false}))
    .filter(e=>byKey.has(e.key))
    .sort((a,b)=>(RARITY_RANK[b.rarity]-RARITY_RANK[a.rarity])||String(b.date).localeCompare(String(a.date)));
  const byUnlockedKey=new Map(unlocked.map(e=>[e.key,e]));
  const pinned=[...new Set(featured||[])].map(k=>byUnlockedKey.get(k)).filter(Boolean).slice(0,limit);
  const pinnedKeys=new Set(pinned.map(e=>e.key));
  const picked=[...pinned,...unlocked.filter(e=>!pinnedKeys.has(e.key)).slice(0,Math.max(0,limit-pinned.length))];
  // 同稀有度组内贪心重排：每步挑与前一个色相最远的（首个保持最近解锁）；置顶段保持用户顺序不重排
  const ordered=[...pinned];
  picked.splice(0,pinned.length);
  for(let i=0;i<picked.length;){
    let j=i;
    while(j<picked.length&&picked[j].rarity===picked[i].rarity)j++;
    const group=picked.slice(i,j);
    if(ordered.length&&group.length>1){
      const prevHue=achievementVisual({key:ordered[ordered.length-1].key},true).hue;
      group.sort((a,b)=>hueDistance(achievementVisual({key:b.key},true).hue,prevHue)
        -hueDistance(achievementVisual({key:a.key},true).hue,prevHue));
    }
    // 组内后续也尽量与前一个拉开
    for(let k=1;k<group.length;k++){
      const prevHue=achievementVisual({key:group[k-1].key},true).hue;
      let best=k,bestDist=-1;
      for(let m=k;m<group.length;m++){
        const d=hueDistance(achievementVisual({key:group[m].key},true).hue,prevHue);
        if(d>bestDist){bestDist=d;best=m;}
      }
      [group[k],group[best]]=[group[best],group[k]];
    }
    ordered.push(...group);
    i=j;
  }
  if(ordered.length<limit){
    const have=new Set(ordered.map(e=>e.key));
    const hidden=(defs||[]).filter(d=>d.hidden&&!have.has(d.key)&&!(records||[]).some(r=>r.key===d.key))
      .sort((a,b)=>RARITY_RANK[b.rarity]-RARITY_RANK[a.rarity])[0];
    if(hidden)ordered.push({key:hidden.key,rarity:hidden.rarity,date:'',secret:true});
  }
  return ordered;
}

// 新解锁后被挤出挂件串的 key（旧串有、新串无、且不是新解锁本身）。
export function displacedCharms(beforeKeys,afterKeys,freshKey){
  const after=new Set(afterKeys);
  return (beforeKeys||[]).filter(k=>k!==freshKey&&!after.has(k));
}
