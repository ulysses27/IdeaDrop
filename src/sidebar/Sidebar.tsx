import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {motion,LayoutGroup} from 'framer-motion';
import {Menu,PanelLeftClose,PanelLeftOpen,Sparkles,X} from 'lucide-react';
import {motionTokens as t} from '../motion.tokens';
import SidebarItem from './SidebarItem';
import {useMotionPreference} from '../motion/useMotionPreference';
import {m02ProductionParameters} from '../motion/m02Production';
const personal=['home','tasks','ideas','projects','files','calendar','memory','achievements','settings'],ai=['console','projects','files','settings'];
// 思源式分组导航：窄栏图标 + 分组标题 + 树状层级（只借结构，配色保留 IdeaDrop）
const groups:Record<string,[string,string[]][]>= {personal:[['日常',['home','tasks','calendar']],['内容',['ideas','projects','files']],['回顾',['memory','achievements']]],ai:[['协作',['console']],['资源',['projects','files']]]};
const key='ideadrop.sidebar.collapsed';
export default function Sidebar({space,page,pages,onNavigate,onToggle,onMotionLab,mode='side',counts={},reduced=false}:{space:string,page:string,pages:readonly any[],onNavigate:(id:string)=>void,onToggle:()=>void,onMotionLab?:()=>void,mode?:string,counts?:Record<string,number>,reduced?:boolean}){
 const read=()=>{try{const value=localStorage.getItem(key);return value===null?innerWidth<1024:value==='true';}catch{return innerWidth<1024;}};
 const [collapsed,setCollapsed]=useState(read),[mobile,setMobile]=useState(innerWidth<768),[drawer,setDrawer]=useState(false),[error,setError]=useState('');
 const reduce=useMotionPreference(reduced),ref=useRef<HTMLElement>(null);const horizontal=mode==='top'&&!mobile;
 const [topWidth,setTopWidth]=useState(()=>document.documentElement.clientWidth);
 // 顶部只跟随根布局可用宽度；不观察自身动画宽度，也不改变侧栏状态。
 useLayoutEffect(()=>{
  if(!horizontal)return;
  const root=document.documentElement;let previous=-1;
  const syncTopWidth=()=>{const next=root.clientWidth;if(next<=0||next===previous)return;previous=next;setTopWidth(value=>value===next?value:next);};
  syncTopWidth();const observer=new ResizeObserver(syncTopWidth);observer.observe(root);
  window.addEventListener('resize',syncTopWidth);
  return()=>{observer.disconnect();window.removeEventListener('resize',syncTopWidth);};
 },[horizontal]);
 // 只在个人顶部菜单内滚动，保持选中项可见，不移动整页或改变导航状态。
 useLayoutEffect(()=>{
  if(!horizontal||space!=='personal')return;
  const list=ref.current?.querySelector<HTMLElement>('.sidebar-items'),active=list?.querySelector<HTMLElement>('.sidebar-item.active');
  if(!list||!active)return;
  const frame=list.getBoundingClientRect(),item=active.getBoundingClientRect();
  if(item.left<frame.left)list.scrollLeft-=frame.left-item.left;
  else if(item.right>frame.right)list.scrollLeft+=item.right-frame.right;
 },[horizontal,space,page,topWidth]);
 const toggle=()=>{if(mobile){setDrawer(v=>!v);return;}if(horizontal){onToggle();return;}setCollapsed(v=>!v);};
 useEffect(()=>{try{localStorage.setItem(key,String(collapsed));setError('');}catch{setError('侧栏设置未能保存');}},[collapsed]);
 useEffect(()=>{const fn=()=>setMobile(innerWidth<768);window.addEventListener('resize',fn);return()=>window.removeEventListener('resize',fn);},[]);
 useEffect(()=>{setDrawer(false);},[space,page]);
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='b'&&!(e.target instanceof Element&&e.target.closest('input,textarea,[contenteditable=true]'))){e.preventDefault();toggle();}if(e.key==='Escape')setDrawer(false);};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);},[mobile,horizontal]);
 useEffect(()=>{const width=mobile||horizontal?0:collapsed?t.geometry.collapsed:t.geometry.expanded;document.documentElement.style.setProperty('--sidebar-width',width+'px');},[mobile,horizontal]);
 useEffect(()=>{if(!drawer||!mobile)return;const fn=(e:KeyboardEvent)=>{if(e.key!=='Tab')return;const nodes=ref.current?.querySelectorAll<HTMLButtonElement>('button');if(!nodes?.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}};ref.current?.querySelector('button')?.focus();document.addEventListener('keydown',fn);return()=>document.removeEventListener('keydown',fn);},[drawer,mobile]);
 const compact=!horizontal&&!mobile&&collapsed,width=mobile?t.geometry.expanded:horizontal?topWidth:compact?t.geometry.collapsed:t.geometry.expanded;
 const entries=(space==='ai'?ai:personal).filter(id=>id!=='settings').map(id=>pages.find(p=>p[0]===id)).filter(Boolean);const settingsEntry=pages.find(p=>p[0]==='settings');
 return <>{mobile&&<button className="sidebar-mobile-toggle icon" aria-label="打开侧边栏" aria-expanded={drawer} onClick={toggle}><Menu size={19}/></button>}{mobile&&drawer&&<button className="sidebar-backdrop" aria-label="关闭侧边栏遮罩" onClick={()=>setDrawer(false)}/>}
 <motion.nav ref={ref} data-space={space} aria-label={space==='ai'?'AI 空间导航':'个人空间导航'} aria-hidden={mobile&&!drawer} {...(mobile&&!drawer?{inert:''} as any:{})} className={'navigation modular-sidebar '+(compact?'is-collapsed ':'')+(mobile?'is-drawer ':'')+(horizontal?'is-horizontal':'')} style={horizontal?{maxWidth:'100%'}:undefined} initial={false} animate={{width,x:mobile&&!drawer?-t.geometry.expanded:0}} transition={{width:{duration:reduce?0:(!mobile&&!horizontal?m02ProductionParameters.durationMs/1000:t.timing.sidebar),ease:t.ease.sidebar},x:{duration:reduce?0:t.timing.drawer,ease:t.ease.sidebar}}} onUpdate={values=>{if(!mobile&&!horizontal&&typeof values.width==='number')document.documentElement.style.setProperty('--sidebar-width',values.width+'px');}}>
  <motion.div className="sidebar-group" animate={{opacity:compact?0:1}} transition={{duration:t.timing.labelOut}}>{space==='ai'?'AI 空间':'个人空间'}</motion.div>
  <LayoutGroup id={'sidebar-'+space+'-'+(compact?'compact':'expanded')}><motion.div layoutScroll={horizontal&&space==='personal'} layout="position" className="nav-links sidebar-items" style={{marginTop:horizontal?0:compact?18:46}} transition={{duration:reduce?0:t.timing.sidebar,ease:t.ease.sidebar}}>{horizontal?entries.map(([id,label,Icon])=><SidebarItem key={id} id={id} label={label} Icon={Icon} active={page===id} collapsed={compact} onClick={()=>onNavigate(id)} space={space} count={counts[id]||0} reduced={reduce}/>):(groups[space]||[]).map(([group,ids])=><div className="sidebar-nav-group" key={group}>{compact?<span className="sidebar-group-divider" aria-hidden="true"/>:<span className="sidebar-group-label">{group}</span>}{ids.map(id=>entries.find(e=>e[0]===id)).filter(Boolean).map(([id,label,Icon]:any)=><SidebarItem key={id} id={id} label={label} Icon={Icon} active={page===id} collapsed={compact} onClick={()=>onNavigate(id)} space={space} count={counts[id]||0} reduced={reduce}/>)}</div>)}</motion.div></LayoutGroup>
  {settingsEntry&&<div className="sidebar-bottom">{onMotionLab&&<div className="sidebar-motion-lab"><SidebarItem id="motion-lab" label="动效台" Icon={Sparkles} active={false} collapsed={compact} onClick={onMotionLab} space={space} count={0} reduced={reduce}/></div>}<div className="sidebar-settings"><SidebarItem id="settings" label={settingsEntry[1]} Icon={settingsEntry[2]} active={page==='settings'} collapsed={compact} onClick={()=>onNavigate('settings')} space={space} count={0} reduced={reduce}/></div><div className="sidebar-bottom-row"><span className={compact?'sr-only':''}>{error||'仅在本机保存'}</span><button className="nav-switch" aria-label={mobile?'关闭侧边栏':horizontal?'切换导航':compact?'展开侧边栏':'折叠侧边栏'} aria-expanded={!compact} onClick={mobile?()=>setDrawer(false):toggle}>{mobile?<X size={19}/>:compact?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}</button></div></div>}
 </motion.nav></>;
}
