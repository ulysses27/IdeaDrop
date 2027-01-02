import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Timer,Bot,CheckCheck,Plus,ArrowUpRight,Power,Lightbulb,Palette,Check,Home,Clapperboard} from 'lucide-react';
import {islandSummary,parseQuickCapture,formatCountdown,ISLAND_THEMES,normalizeIslandTheme,islandCollapsible,islandSize,islandTileTarget} from '../island.mjs';
import {uid,today} from '../domain.mjs';
import './island.css';
import {DUR,easeCss} from '../motion.tokens';

declare global {interface Window {desktop:any}}
type Summary=ReturnType<typeof islandSummary>;
const EMPTY:Summary={enabled:true,reduced:false,theme:'hybrid',focus:{running:false,paused:false,seconds:25*60,total:25*60,label:'25:00',title:'',endsAt:0},ai:{running:0,review:0,reviewId:''},todos:{count:0,next:'',nextId:'',done:0}};

// 灵动岛小窗 UI：7 种布局主题（1 Bento/2 胶囊/4 仪表盘/5 时间线/6 分栏/7 Dock/9 混合，默认 9）。
// Electron 中由主进程 IPC 喂状态、快速记录与主题切换回传主窗口落盘；
// 浏览器 ?island=1 为降级演示（可加 &theme=bento &expanded=1 预览），快速记录与主题直接存浏览器数据。
export default function Island(){
  const api=typeof window!=='undefined'?window.desktop?.island:undefined;
  const demo=!api;
  const params=new URLSearchParams(location.search);
  const [summary,setSummary]=useState<Summary>(EMPTY);
  const [theme,setTheme]=useState<string>(()=>normalizeIslandTheme(params.get('theme')||undefined));
  const [expanded,setExpanded]=useState(params.has('expanded'));
  const [menu,setMenu]=useState(false);
  const [text,setText]=useState('');
  const [kind,setKind]=useState<'idea'|'todo'>('idea');
  const [toast,setToast]=useState('');
  const leaveTimer=useRef<any>(null),toastTimer=useRef<any>(null);
  const demoState=useRef<any>(null),demoTimer=useRef(24*60+56);
  const themeRef=useRef(theme);themeRef.current=theme;
  const islandRef=useRef<HTMLDivElement>(null);
  const prevRect=useRef<{width:number,height:number}|null>(null);
  const prevWinSize=useRef<{width:number,height:number}|null>(null);
  const morphAnim=useRef<Animation|null>(null);
  const collapsible=islandCollapsible(theme);
  const open=!collapsible||expanded||menu;

  const say=(t:string)=>{setToast(t);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),3200);};
  const applySummary=(s:Summary)=>{setSummary(s);if(!params.has('theme'))setTheme(normalizeIslandTheme(s.theme));};

  useEffect(()=>{
    if(api){
      let off=()=>{};
      api.getState?.().then((s:Summary)=>s&&applySummary(s)).catch(()=>{});
      off=api.onState?.((s:Summary)=>applySummary(s))||off;
      return ()=>off();
    }
    let alive=true;
    const refresh=()=>{if(alive&&demoState.current)setSummary(islandSummary(demoState.current,{timer:demoTimer.current,running:true,focusTitle:'演示专注',executing:0}));};
    window.desktop.load().then((data:any)=>{demoState.current=data;if(!params.has('theme'))setTheme(normalizeIslandTheme(data?.settings?.islandTheme));refresh();}).catch(()=>{});
    const id=setInterval(()=>{demoTimer.current=Math.max(0,demoTimer.current-1);refresh();},1000);
    return ()=>{alive=false;clearInterval(id);};
  },[]);

  // FLIP 形变：布局直接落到目标尺寸，只用 transform 从旧尺寸缩放到新尺寸（GPU 合成，不逐帧 layout）。
  useLayoutEffect(()=>{
    const el=islandRef.current;if(!el)return;
    const rect=el.getBoundingClientRect();
    const prev=prevRect.current;
    prevRect.current={width:rect.width,height:rect.height};
    if(!prev||summary.reduced||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const sx=Math.min(1.8,Math.max(.4,prev.width/rect.width));
    const sy=Math.min(1.8,Math.max(.4,prev.height/rect.height));
    if(Math.abs(sx-1)<.01&&Math.abs(sy-1)<.01)return;
    morphAnim.current?.cancel();
    el.style.willChange='transform';
    const anim=el.animate(
      [{transform:`scale(${sx},${sy})`},{transform:'scale(1,1)'}],
      {duration:DUR.base*1000,easing:easeCss('out')});
    morphAnim.current=anim;
    anim.onfinish=anim.oncancel=()=>{el.style.willChange='';};
  },[theme,open]);

  // 窗口 resize 与形变同步：先扩到新旧尺寸的 max（防收缩方向被窗口裁切），动画结束再收到目标尺寸。
  useEffect(()=>{
    if(!api?.resize)return;
    const target=islandSize(theme,open,menu);
    const prev=prevWinSize.current;
    prevWinSize.current=target;
    if(!prev||summary.reduced||(prev.width===target.width&&prev.height===target.height)){
      api.resize({theme,expanded:open,menu}).catch?.(()=>{});return;
    }
    api.resize({theme,expanded:open,menu,width:Math.max(prev.width,target.width),height:Math.max(prev.height,target.height)}).catch?.(()=>{});
    const id=setTimeout(()=>api.resize({theme,expanded:open,menu}).catch?.(()=>{}),370);
    return ()=>clearTimeout(id);
  },[theme,open,menu]);

  const expand=()=>{clearTimeout(leaveTimer.current);setExpanded(true);};
  const collapseSoon=()=>{clearTimeout(leaveTimer.current);leaveTimer.current=setTimeout(()=>{setExpanded(false);setMenu(false);},450);};

  async function switchTheme(next:string){
    const value=normalizeIslandTheme(next);
    setTheme(value);setMenu(false);setExpanded(true);
    const label=ISLAND_THEMES.find(t=>t.id===value);
    say('已切换：'+label?.no+' '+label?.label);
    try{
      if(api)await api.setTheme?.(value);
      else if(demoState.current){demoState.current.settings={...demoState.current.settings,islandTheme:value};await window.desktop.save(demoState.current);}
    }catch(e:any){say('主题保存失败：'+(e?.message||e));}
  }

  async function capture(){
    const parsed=parseQuickCapture(text,kind);
    if(!parsed.title)return;
    try{
      if(api){
        await api.capture({kind:parsed.kind,text:parsed.title});
      }else{
        const now=new Date().toISOString();
        demoState.current.items.push({id:uid(),kind:parsed.kind,title:parsed.title,body:'',projectId:'',tags:'灵动岛',date:parsed.kind==='todo'?today():'',priority:'普通',subtasks:'',repeat:'无',memory:false,created:now,updated:now});
        await window.desktop.save(demoState.current);
        setSummary(islandSummary(demoState.current,{timer:demoTimer.current,running:true,focusTitle:'演示专注',executing:0}));
      }
      setText('');
      say(parsed.kind==='todo'?'已存为今日待办':'已存为想法');
    }catch(e:any){say('保存失败：'+(e?.message||e));}
  }
  function openMain(){
    if(api)api.openMain?.().catch?.(()=>{});
    else say('演示模式：点「打开工作台」进入主界面');
  }
  // 23b 磁贴深链：直达对应页/条目；演示模式无主窗口，报去向不假装跳转。
  function openTile(tile:string){
    const target=islandTileTarget(tile,summary);
    if(!target)return;
    if(api?.openTarget)api.openTarget(target).catch?.(()=>say('打开失败，请从工作台进入'));
    else say('演示模式：将打开「'+target.label+'」');
  }
  const gotoBadge=(tile:string)=><span className="tile-goto">{islandTileTarget(tile,summary)?.label} <ArrowUpRight size={11}/></span>;

  const dragRef=useRef<{x:number,y:number,moved:boolean}|null>(null);
  const [demoOffset,setDemoOffset]=useState({x:0,y:0});
  const onDragStart=(e:React.PointerEvent)=>{
    if((e.target as Element).closest('button,input,select,a,textarea'))return;
    dragRef.current={x:e.clientX,y:e.clientY,moved:false};
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };
  const onDragMove=(e:React.PointerEvent)=>{
    const d=dragRef.current;if(!d)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(Math.abs(dx)+Math.abs(dy)<2)return;
    d.moved=true;d.x=e.clientX;d.y=e.clientY;
    if(api?.drag)api.drag({dx,dy}).catch?.(()=>{});
    else setDemoOffset(o=>({x:o.x+dx,y:o.y+dy}));
  };
  const onDragEnd=()=>{dragRef.current=null;};
  const [,setTick]=useState(0);
  useEffect(()=>{
    if(!summary.focus.running||!summary.focus.endsAt)return;
    const id=setInterval(()=>setTick(t=>t+1),1000);
    return ()=>clearInterval(id);
  },[summary.focus.running,summary.focus.endsAt]);
  const liveSeconds=summary.focus.running&&summary.focus.endsAt
    ?Math.max(0,Math.ceil((summary.focus.endsAt-Date.now())/1000)):summary.focus.seconds;
  const focus={...summary.focus,seconds:liveSeconds,label:formatCountdown(liveSeconds)};
  const {ai,todos}=summary;
  const pct=Math.max(0,Math.min(100,Math.round(focus.seconds/Math.max(60,focus.total)*100))); // 进度按剩余比例，刚开始接近满格
  const remainMin=Math.max(0,Math.ceil(focus.seconds/60));
  const focusState=focus.running?'专注中':focus.paused?'专注已暂停':'专注未开始';
  const aiMain=ai.review>0?<>待审核 <b className="y">{ai.review}</b></>:ai.running>0?<>运行中 <b className="y">{ai.running}</b></>:'AI 空闲';
  const nextText=todos.next||'今日没有待办';

  const captureBar=(compact=false)=><div className={'island-capture'+(compact?' compact':'')}>
    {!compact&&<div className="island-kind" role="group" aria-label="记录类型">
      <button type="button" className={kind==='idea'?'active':''} onClick={()=>setKind('idea')}><Lightbulb size={13}/>想法</button>
      <button type="button" className={kind==='todo'?'active':''} onClick={()=>setKind('todo')}><CheckCheck size={13}/>待办</button>
    </div>}
    <input value={text} onChange={e=>setText(e.target.value)}
      onKeyDown={e=>{if(e.key==='Enter')void capture();if(e.key==='Escape'){setExpanded(false);setMenu(false);}}}
      placeholder={compact?'快速记录…':kind==='todo'?'快速记一条今日待办，回车保存':'快速记一个想法，回车保存（待办：…也可）'}
      aria-label="快速记录"/>
    <button type="button" className="island-add" onClick={()=>void capture()} aria-label="保存记录"><Plus size={16}/></button>
  </div>;

  const actions=<div className="island-actions">
    {demo
      ?<a className="island-open" href="./">打开工作台 <ArrowUpRight size={14}/></a>
      :<button type="button" className="island-open" onClick={openMain}>打开工作台 <ArrowUpRight size={14}/></button>}
    {!demo&&<button type="button" className="island-quit" onClick={()=>api.quit?.().catch?.(()=>{})}><Power size={13}/>退出 IdeaDrop</button>}
    {toast&&<span className="island-toast" role="status">{toast}</span>}
  </div>;

  const focusBig=<button type="button" className="tile tile-focus" onClick={()=>openTile('focus')} title="去今日页专注卡">
    <span className="tile-label"><i className={'live-dot'+(focus.running?' on':'')}/>{focusState}{focus.title?' · '+focus.title:''}{gotoBadge('focus')}</span>
    <strong className="focus-num">{focus.label}</strong>
    <span className="tile-sub">{focus.running?('还剩 '+remainMin+' 分钟收尾'):'打开工作台开始一轮'}</span>
    <span className="bar"><i style={{transform:`scaleX(${pct/100})`}}/></span>
  </button>;
  const aiTile=<button type="button" className="tile" onClick={()=>openTile('review')} title="去 AI 团队待审核"><span className="tile-label"><Bot size={13}/>AI 员工{gotoBadge('review')}</span><strong className="tile-big">{aiMain}</strong><span className="tile-sub">运行中 {ai.running} · 待审核 {ai.review}</span></button>;
  const todoTile=<button type="button" className="tile" onClick={()=>openTile('todos')} title="去待办页"><span className="tile-label"><CheckCheck size={13}/>今日待办{gotoBadge('todos')}</span><strong className="tile-big">{todos.count} <small>条</small></strong><span className="tile-sub">已完成 {todos.done}</span></button>;
  const nextTile=<button type="button" className="tile tile-next" onClick={()=>openTile('next')} title="打开这条待办"><span className="tile-label y">下一条 →{gotoBadge('next')}</span><strong className="next-title">{nextText}</strong></button>;

  const splitPanel=<div className="layout-split">{focusBig}<div className="split-col">{aiTile}{todoTile}{nextTile}{captureBar(true)}</div></div>;

  const layouts:Record<string,React.ReactNode>={
    hybrid:open?splitPanel:null,
    split:splitPanel,
    bento:<><div className="layout-bento">{focusBig}{aiTile}{todoTile}{nextTile}</div>{captureBar()}</>,
    capsule:open?<div className="layout-capsule-card">
      <div className="capsule-head"><strong>展开卡 · 状态一览</strong><span>专注 {focus.label}</span></div>
      <button type="button" className="capsule-row" onClick={()=>openTile('review')}><span>AI 运行中{gotoBadge('review')}</span><b>{ai.running} · 待审核 <span className="y">{ai.review}</span></b></button>
      <button type="button" className="capsule-row" onClick={()=>openTile('todos')}><span>今日待办{gotoBadge('todos')}</span><b>{todos.count} 条 · 已完成 {todos.done}</b></button>
      <button type="button" className="capsule-row" onClick={()=>openTile('next')}><span>下一条{gotoBadge('next')}</span><b className="ellipsis">{nextText}</b></button>
      {captureBar()}
    </div>:null,
    dashboard:<>
      <div className="layout-dashboard">
        <button type="button" className="dash-chip tl" onClick={()=>openTile('review')} title="去 AI 团队待审核">待审核 <b className="y">{ai.review}</b></button>
        <button type="button" className="dash-chip tr" onClick={()=>openTile('todos')} title="去待办页">今日待办 <b>{todos.count}</b></button>
        <button type="button" className="dash-ring" onClick={()=>openTile('focus')} title="去今日页专注卡" style={{'--pct':pct} as React.CSSProperties}>
          <span className="tile-label"><Timer size={13}/>{focusState}</span>
          <strong className="focus-num">{focus.label}</strong>
          <span className="tile-sub">{focus.title||'自由专注'}</span>{gotoBadge('focus')}
        </button>
        <button type="button" className="dash-chip bl" onClick={()=>openTile('review')} title="去 AI 团队待审核">AI 运行中 {ai.running}</button>
        <button type="button" className="dash-chip br" onClick={()=>openTile('next')} title="打开这条待办">下一条 · {todos.next?todos.next.slice(0,8):'无'}</button>
      </div>
      {captureBar(true)}
    </>,
    timeline:<>
      <p className="tl-head">今天 · 日程流</p>
      <div className="layout-timeline">
        <button type="button" className="tl-item now" onClick={()=>openTile('focus')} title="去今日页专注卡"><i/><div><span className="tile-label">现在 · {focusState} <b className="tl-badge">{focus.label}</b></span><strong>{focus.title||'自由专注'}{focus.running?'，还剩 '+remainMin+' 分钟收尾':''}</strong><span className="bar"><i style={{transform:`scaleX(${pct/100})`}}/></span></div></button>
        <button type="button" className="tl-item" onClick={()=>openTile('next')} title="打开这条待办"><i/><div><span className="tile-label">接下来 · 下一条{gotoBadge('next')}</span><strong>{nextText}</strong></div></button>
        <button type="button" className="tl-item" onClick={()=>openTile('review')} title="去 AI 团队待审核"><i/><div><span className="tile-label">等你处理{gotoBadge('review')}</span><strong><Bot size={14}/> AI 待审核 <b className="y">{ai.review}</b> <small>运行中 {ai.running}</small></strong></div></button>
        <button type="button" className="tl-item" onClick={()=>openTile('todos')} title="去待办页"><i/><div><span className="tile-label">今日待办{gotoBadge('todos')}</span><strong>还剩 {todos.count} 条 <small>已完成 {todos.done}</small></strong></div></button>
      </div>
      {captureBar()}
    </>,
    dock:<>
      {captureBar(true)}
      <div className="layout-dock">
        <button type="button" className="dock-item" onClick={()=>openTile('review')} title="去 AI 团队待审核"><span className="dock-icon"><Bot size={20}/>{ai.review>0&&<em>{ai.review}</em>}</span>待审核<small>运行中 {ai.running}</small></button>
        <button type="button" className="dock-item main" onClick={()=>openTile('focus')} title="去今日页专注卡"><span className="dock-icon"><Timer size={22}/></span>{focus.label}<small>{focusState}</small></button>
        <button type="button" className="dock-item" onClick={()=>openTile('todos')} title="去待办页"><span className="dock-icon"><CheckCheck size={20}/>{todos.count>0&&<em>{todos.count}</em>}</span>今日待办<small>已完成 {todos.done}</small></button>
        <button type="button" className="dock-item" onClick={()=>openTile('next')} title={'打开待办：'+nextText}><span className="dock-icon"><Clapperboard size={20}/></span>下一条<small className="ellipsis">{todos.next?todos.next.slice(0,6):'无'}</small></button>
        <button type="button" className="dock-item" onClick={()=>openTile('home')} title="去今日页"><span className="dock-icon"><Home size={20}/></span>工作台<small>今日页</small></button>
      </div>
    </>,
  };

  const compactBar=theme==='hybrid'
    ?<div className="island-bar hybrid-bar" onClick={e=>{if(!(e.target as Element).closest('button,input'))expand();}} title="悬停展开">
        <span className={'live-dot'+(focus.running?' on':'')}/>
        <strong className="bar-num">{focus.label}</strong>
        <span className="dim">{focusState}</span>
        <span className="bar-right">待审核{ai.review>0&&<em className="badge">{ai.review}</em>}</span>
      </div>
    :<div className="island-bar capsule-bar" onClick={e=>{if(!(e.target as Element).closest('button,input'))expand();}} title="悬停展开">
        <span className="capsule-pill main"><i className={'live-dot'+(focus.running?' on':'')}/><strong>{focus.label}</strong></span>
        <span className="capsule-pill"><Bot size={13}/>待审核 {ai.review}</span>
        <span className="capsule-pill"><CheckCheck size={13}/>今日 {todos.count}</span>
        <span className="capsule-pill y">下一条 ›</span>
      </div>;

  return <div className={'island-stage'+(demo?' demo':'')}>
    {demo&&<p className="island-demo-note">灵动岛演示 · {ISLAND_THEMES.find(t=>t.id===theme)?.label} · 可拖动</p>}
    <div className="island-wrap" style={demo?{transform:`translate(${demoOffset.x}px,${demoOffset.y}px)`}:undefined}>
    <div ref={islandRef} className={'island theme-'+theme+(open?' expanded':'')+(summary.reduced?' reduced':'')}
      onMouseEnter={expand} onMouseLeave={collapseSoon}
      onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}
      onContextMenu={e=>{if(api){e.preventDefault();api.contextMenu?.().catch?.(()=>{});}}}>
      {collapsible&&!open?compactBar:
        <div className="island-body" key={theme}>
          {theme==='capsule'&&compactBar}
          {layouts[theme]}
          {actions}
        </div>}
      {!open&&toast&&<span className="island-toast floating" role="status">{toast}</span>}
    </div>
    <div className="island-side">
      <button type="button" className="island-theme-btn" aria-label="切换灵动岛主题" title="切换主题"
        onClick={e=>{e.stopPropagation();setExpanded(true);setMenu(v=>!v);}}><Palette size={15}/></button>
      {menu&&<div className="island-theme-menu" role="menu" aria-label="灵动岛主题">
        {ISLAND_THEMES.map(t=><button type="button" key={t.id} role="menuitemradio" aria-checked={theme===t.id}
          className={theme===t.id?'active':''} onClick={()=>void switchTheme(t.id)}>
          <span className="theme-no">{t.no}</span><strong>{t.label}</strong>
          {theme===t.id&&<Check size={15}/>}
        </button>)}
      </div>}
    </div>
    </div>
  </div>;
}
export {formatCountdown};
