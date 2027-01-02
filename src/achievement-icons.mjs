// 成就图标系统（2027-01-02 用户规则）：按类别设计小图标；同类递进成就共用同一图标、
// 颜色随档位逐渐变化，不逐个新设计；隐藏成就未解锁用问号徽章，名字与条件直接列出，
// 颜色取最罕见档（黑金）；稀有度色：普通灰 / 稀有蓝 / 史诗紫 / 罕见红，
// 递进色阶在类别内由浅到深、末档落到该档稀有度色。
// 纯数据模块（图标只记 lucide 名），achievements.tsx 负责映射到组件，可单测。

export const RARITY_COLORS={
  common:{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'},
  rare:{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'},
  epic:{fg:'#7c3aed',bg:'#efe7fd',ring:'#d3bdf7'},
  legendary:{fg:'#dc2626',bg:'#fde8e8',ring:'#f3b3b3'},
};
// 隐藏未解锁：黑金（比罕见红更罕见一档的观感）
export const HIDDEN_LOCKED={fg:'#f5c542',bg:'#17131f',ring:'#8a6d1f'};

// 类别（series）：icon=lucide 图标名，tiers=递进色阶（浅→深），keys 按档位从低到高。
export const ACHIEVEMENT_SERIES={
  'todo-done':{label:'待办完成',icon:'CheckCheck',
    tiers:[{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'},{fg:'#4d7c0f',bg:'#eef6d8',ring:'#cfe3a1'},{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'},{fg:'#dc2626',bg:'#fde8e8',ring:'#f3b3b3'},{fg:'#991b1b',bg:'#fbd5d5',ring:'#e58a8a'}],
    keys:['first-todo','todo-10','todo-50','todo-200','todo-500']},
  'todo-day':{label:'日程安排',icon:'CalendarCheck',
    tiers:[{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'},{fg:'#4d7c0f',bg:'#eef6d8',ring:'#cfe3a1'}],
    keys:['todo-clear-day','todo-scheduled-30']},
  'streak':{label:'连续坚持',icon:'Flame',
    tiers:[{fg:'#ea580c',bg:'#fdeede',ring:'#f6c79b'},{fg:'#dc2626',bg:'#fde8e8',ring:'#f3b3b3'}],
    keys:['todo-streak-7','todo-streak-30']},
  'todo-craft':{label:'拆解与救火',icon:'ListChecks',
    tiers:[{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'}],keys:['subtask-10']},
  'todo-urgent':{label:'紧急处理',icon:'Flag',
    tiers:[{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'}],keys:['todo-urgent-10']},
  'idea':{label:'想法积累',icon:'Lightbulb',
    tiers:[{fg:'#b45309',bg:'#fdf3e0',ring:'#eed3a3'},{fg:'#7c3aed',bg:'#efe7fd',ring:'#d3bdf7'}],
    keys:['idea-10','idea-100']},
  'idea-organize':{label:'整理标注',icon:'Tag',
    tiers:[{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'}],keys:['idea-tagged-20']},
  'idea-long':{label:'长文写作',icon:'BookOpen',
    tiers:[{fg:'#7c3aed',bg:'#efe7fd',ring:'#d3bdf7'}],keys:['idea-long-5']},
  'focus-total':{label:'专注累计',icon:'Timer',
    tiers:[{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'},{fg:'#b45309',bg:'#fdf3e0',ring:'#eed3a3'},{fg:'#ea580c',bg:'#fdeede',ring:'#f6c79b'},{fg:'#dc2626',bg:'#fde8e8',ring:'#f3b3b3'}],
    keys:['first-focus','focus-1h','focus-10h','focus-50h']},
  'focus-single':{label:'单次长专注',icon:'Zap',
    tiers:[{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'}],keys:['focus-90min']},
  'focus-days':{label:'专注节律',icon:'CalendarCheck',
    tiers:[{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'}],keys:['focus-days-7']},
  'memory':{label:'记忆积累',icon:'Orbit',
    tiers:[{fg:'#64748b',bg:'#eef2f6',ring:'#ccd6e2'},{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'},{fg:'#7c3aed',bg:'#efe7fd',ring:'#d3bdf7'}],
    keys:['first-memory','memory-10','memory-50']},
  'memory-link':{label:'记忆织网',icon:'Network',
    tiers:[{fg:'#64748b',bg:'#eef2f6',ring:'#ccd6e2'}],keys:['relations-10']},
  'memory-dated':{label:'回忆标注',icon:'CalendarDays',
    tiers:[{fg:'#7c3aed',bg:'#efe7fd',ring:'#d3bdf7'}],keys:['memory-dated-20']},
  'ai-dispatch':{label:'AI 交接',icon:'Send',
    tiers:[{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'},{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'}],
    keys:['ai-first-dispatch','ai-dispatch-25']},
  'ai-review':{label:'AI 审核',icon:'ShieldCheck',
    tiers:[{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'},{fg:'#7c3aed',bg:'#efe7fd',ring:'#d3bdf7'}],
    keys:['ai-accepted-10','ai-reviews-30']},
  'ai-team':{label:'AI 团队',icon:'Users',
    tiers:[{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'}],keys:['ai-three-members']},
  'ai-rework':{label:'返工打磨',icon:'Wrench',
    tiers:[{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'}],keys:['ai-rework-pass']},
  'project':{label:'项目推进',icon:'Folder',
    tiers:[{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'},{fg:'#2563eb',bg:'#e3ecfd',ring:'#b9cff9'},{fg:'#7c3aed',bg:'#efe7fd',ring:'#d3bdf7'}],
    keys:['project-3','project-done-20','project-items-50']},
  'file':{label:'素材收集',icon:'Paperclip',
    tiers:[{fg:'#6b7280',bg:'#f1f1eb',ring:'#d8d8ce'}],keys:['file-10']},
  // 隐藏单项：解锁后露真图标，颜色按各自稀有度（罕见红等），未解锁一律问号黑金。
  'hidden-night':{label:'隐藏 · 夜',icon:'Moon',tiers:[RARITY_COLORS.rare],keys:['night-owl']},
  'hidden-burst':{label:'隐藏 · 爆发',icon:'Zap',tiers:[RARITY_COLORS.epic],keys:['burst-20']},
  'hidden-palette':{label:'隐藏 · 键盘',icon:'Keyboard',tiers:[RARITY_COLORS.rare],keys:['palette-50']},
  'hidden-early':{label:'隐藏 · 晨光',icon:'Sunrise',tiers:[RARITY_COLORS.rare],keys:['early-bird']},
};

const BY_KEY={};
for(const [seriesId,s] of Object.entries(ACHIEVEMENT_SERIES))
  s.keys.forEach((key,tier)=>{BY_KEY[key]={series:seriesId,label:s.label,icon:s.icon,tier,tiers:s.tiers.length,...s.tiers[Math.min(tier,s.tiers.length-1)]};});

// def: {key,rarity,hidden}；unlocked: 是否已解锁。
// 返回 {icon,fg,bg,ring,series,label,tier,tiers,secret}
export function achievementVisual(def,unlocked=true){
  const base=BY_KEY[def?.key];
  if(def?.hidden&&!unlocked)
    return{icon:'HelpCircle',...HIDDEN_LOCKED,series:base?.series||'hidden',label:'隐藏成就',tier:base?.tier??0,tiers:base?.tiers??1,secret:true};
  if(base)return{...base,secret:false};
  const c=RARITY_COLORS[def?.rarity]||RARITY_COLORS.common;
  return{icon:'Trophy',...c,series:'misc',label:'成就',tier:0,tiers:1,secret:false};
}
export const achievementVisualKeys=()=>Object.keys(BY_KEY);
