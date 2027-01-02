import {useEffect,useMemo,useRef,useState} from 'react';
import {MoreHorizontal,Check,RotateCcw,Play,Pause,ArrowUpRight,Orbit,CalendarDays,Search,X,Trophy,FileImage,Send,Plus,Pencil,ArchiveRestore,Lightbulb,NotebookPen,CheckCheck,Tag} from 'lucide-react';
import {MemoryScene} from './memory/MemoryScene';
import {projectMemories,filterMemoryByDate} from './memory/model.mjs';
import {useMotionPreference} from './motion/useMotionPreference';
import './memory/memory.css';
import {GlassDatePicker} from './components/GlassCalendar';
import SlideCapsules from './components/SlideCapsules';
import {DUR} from './motion.tokens';
type Row=Record<string,any>;
type Props={items:Row[],achievements:Row[],projects:Row[],mode:string,relations:Row[],onSelect:(item:Row)=>void,reduced:boolean,onMode:(mode:string)=>void,onCreate:()=>void,onDispatch:(id:string)=>void,onRemember:(id:string)=>Promise<unknown>,onEdit?:(item:Row)=>void,onRemoveMemory?:(id:string)=>Promise<unknown>,focus?:{date?:string,sourceId?:string}|null,bgTint?:string};
const modes=[['universe','时间宇宙'],['tree','记忆树'],['sphere','记忆球']];
const kindLabel:Row={idea:'想法',note:'笔记',todo:'待办',file:'素材',achievement:'成就'};
const kindIcon:Row={idea:Lightbulb,note:NotebookPen,todo:CheckCheck,file:FileImage,achievement:Trophy};
const kindColor:Row={idea:'#f1fa00',note:'#d7dce3',todo:'#9fd66e',file:'#c9a7e8',achievement:'#ffb84d'};
const tagList=(item:Row)=>Array.isArray(item?.tags)?item.tags:String(item?.tags||'').split(/[,，#\s]+/).filter(Boolean);
export default function Memory({items,achievements,projects,mode,relations,onSelect,reduced,onMode,onCreate,onDispatch,onRemember,onEdit,onRemoveMemory,focus,bgTint}:Props){
 const host=useRef<HTMLDivElement>(null),scene=useRef<MemoryScene|null>(null),selectCallback=useRef<(id:string|null)=>void>(()=>{});
 const [selected,setSelected]=useState<string|null>(null),[from,setFrom]=useState(focus?.date||''),[to,setTo]=useState(focus?.date||''),[query,setQuery]=useState(''),[kind,setKind]=useState('all'),[menu,setMenu]=useState(false),[rotating,setRotating]=useState(false),[failed,setFailed]=useState(false),[hover,setHover]=useState(false),[feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[tip,setTip]=useState<{title:string,x:number,y:number}|null>(null),[expanded,setExpanded]=useState(false);
 const menuRoot=useRef<HTMLDivElement>(null),menuButton=useRef<HTMLButtonElement>(null),menuPanel=useRef<HTMLDivElement>(null);
 const reduce=useMotionPreference(reduced);
 const [preview,setPreview]=useState(''),[previewError,setPreviewError]=useState(''),[ledgerLimit,setLedgerLimit]=useState(60),[bgFailed,setBgFailed]=useState(false),[menuClosing,setMenuClosing]=useState(false);
 const all=useMemo(()=>projectMemories(items,achievements,relations,projects),[items,achievements,relations,projects]);
 const rangeInvalid=!!(from&&to&&from>to);
 const graph=useMemo(()=>{
  const dated=rangeInvalid?all:filterMemoryByDate(all,{from,to});
  const projectTitle=new Map(projects.map(p=>[p.id,p.title]));
  const q=query.trim().toLowerCase();
  const nodes=dated.nodes.filter((n:Row)=>{
   if(kind!=='all'&&n.kind!==kind)return false;
   if(!q)return true;
   const src=n.type==='record'?items.find(i=>i.id===n.sourceId):achievements.find(i=>i.id===n.sourceId);
   const hay=[n.title,src?.body,tagList(src||{}).join(' '),projectTitle.get(src?.projectId),kindLabel[n.kind]].join(' ').toLowerCase();
   return hay.includes(q);
  });
  const ids=new Set(nodes.map((n:Row)=>n.id));
  return {...dated,nodes,links:dated.links.filter((l:Row)=>ids.has(l.source)&&ids.has(l.target)),groups:dated.groups.map((g:Row)=>({...g,memberIds:g.memberIds.filter((id:string)=>ids.has(id))})).filter((g:Row)=>g.memberIds.length)};
 },[all,from,to,query,kind,rangeInvalid,items,achievements,projects]);
 const ledger=useMemo(()=>[...graph.nodes].sort((a:Row,b:Row)=>(b.localDate||'').localeCompare(a.localDate||'')||a.title.localeCompare(b.title)),[graph]);
 const active=graph.nodes.find((n:Row)=>n.id===selected),source=active?.type==='record'?items.find(i=>i.id===active.sourceId):achievements.find(i=>i.id===active?.sourceId);
 const months=useMemo(()=>[...new Set(all.nodes.map((n:Row)=>n.localDate?.slice(0,7)).filter(Boolean))].sort().reverse() as string[],[all]);
 const kindsPresent=useMemo(()=>Object.keys(kindLabel).filter(k=>all.nodes.some((n:Row)=>n.kind===k)),[all]);
 const related=useMemo(()=>{if(!active)return[];const ids=new Set<string>();for(const l of all.links){if(l.source===active.id)ids.add(l.target);if(l.target===active.id)ids.add(l.source);}return all.nodes.filter((n:Row)=>ids.has(n.id));},[all,active]);
 const filtering=!!(from||to||query||kind!=='all');
 selectCallback.current=id=>{setSelected(id);setExpanded(false);};
 useEffect(()=>{if(!host.current)return;const el=host.current,error=()=>setFailed(true);el.addEventListener('memory-render-error',error);try{scene.current=new MemoryScene(el,id=>selectCallback.current(id),()=>setRotating(false),(t,x,y)=>setTip(t?{title:t,x,y}:null),state=>setBgFailed(state==='failed'));}catch{setFailed(true);}return()=>{el.removeEventListener('memory-render-error',error);scene.current?.dispose();scene.current=null;};},[]);
 useEffect(()=>{scene.current?.setGraph(graph);if(selected&&!graph.nodes.some((n:Row)=>n.id===selected))setSelected(null);},[graph]);
 useEffect(()=>{scene.current?.setMode(mode);},[mode]);
 useEffect(()=>{if(bgTint)scene.current?.setBgTint(bgTint);},[bgTint]);
 useEffect(()=>{scene.current?.select(selected);},[selected]);
 useEffect(()=>{
  let cancelled=false;setPreview('');setPreviewError('');scene.current?.setPreview(null);
  const path=source?.path;
  if(active?.kind==='file'&&path&&/\.(png|jpe?g|webp|gif|bmp)$/i.test(path)){
   window.desktop.preview(path).then((url:string)=>{if(!cancelled){setPreview(url);scene.current?.setPreview(active.id,url);}}).catch(()=>{if(!cancelled)setPreviewError('预览不可用，原文件可能已移动。打开原内容可重新关联。');});
  }
  return()=>{cancelled=true;};
 },[active?.id,source?.path]);
 useEffect(()=>{scene.current?.setReduced(reduce);if(reduce)setRotating(false);},[reduce]);
 useEffect(()=>{scene.current?.setRotating(rotating);},[rotating]);
 useEffect(()=>{if(focus?.date){setFrom(focus.date);setTo(focus.date);}if(focus?.sourceId)setSelected(focus.sourceId);},[focus]);
 useEffect(()=>{if(!menu)return;requestAnimationFrame(()=>menuPanel.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());const close=(e:PointerEvent)=>{if(!menuRoot.current?.contains(e.target as Node))closeMenu();};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[menu]);
 function closeMenu(){if(reduce){setMenu(false);menuButton.current?.focus();return;}setMenuClosing(true);setTimeout(()=>{setMenu(false);setMenuClosing(false);menuButton.current?.focus();},DUR.fast*1000);}
 function monthRange(value:string){if(from?.slice(0,7)===value&&to?.slice(0,7)===value){setFrom('');setTo('');return;}setFrom(value+'-01');const [year,month]=value.split('-').map(Number);setTo(value+'-'+String(new Date(year,month,0).getDate()).padStart(2,'0'));}
 function clear(){setFrom('');setTo('');setQuery('');setKind('all');}
 function accepts(e:React.DragEvent){return e.dataTransfer.types.includes('text/ideadrop');}
 async function drop(e:React.DragEvent){e.preventDefault();setHover(false);const id=e.dataTransfer.getData('text/ideadrop');if(!id||busy)return;setBusy(true);try{await onRemember(id);setFeedback('已加入记忆，原内容保持完整');}catch(e:any){setFeedback(e.message||'未能加入记忆，请重试');}finally{setBusy(false);}}
 async function removeMemory(){if(!source||busy)return;setBusy(true);try{await onRemoveMemory?.(source.id);setSelected(null);setFeedback('已移出记忆空间，原内容还在想法与笔记里');}catch(e:any){setFeedback(e.message||'移出失败，请重试');}finally{setBusy(false);}}
 const optionsKey=(e:React.KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();closeMenu();return;}const buttons=Array.from(menuPanel.current?.querySelectorAll<HTMLElement>('button:not(:disabled)')||[]),index=buttons.indexOf(document.activeElement as HTMLElement);if(['ArrowDown','ArrowUp','Home','End','Tab'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowUp'||(e.key==='Tab'&&e.shiftKey)?-1:1)+buttons.length)%buttons.length;buttons[next]?.focus();}};
 const ActiveIcon=active?(kindIcon[active.kind]||Orbit):Orbit;
 const body=source?.body||'';
 return <section className="memory-explorer" aria-label="记忆浏览器">
  <div className="memory-filter-bar"><label className="memory-search"><Search size={16}/><input aria-label="搜索记忆" placeholder="寻找一段记忆（标题 / 内容 / 标签）" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" className="icon" aria-label="清除搜索" onClick={()=>setQuery('')}><X size={14}/></button>}</label>
   <SlideCapsules className="memory-kind-chips" activeKey={kind} role="group" ariaLabel="按类型筛选"><button className={kind==='all'?'active':''} aria-pressed={kind==='all'} onClick={()=>setKind('all')}>全部</button>{kindsPresent.map(k=><button key={k} className={kind===k?'active':''} aria-pressed={kind===k} onClick={()=>setKind(kind===k?'all':k)}><i style={{background:kindColor[k]}}/>{kindLabel[k]}</button>)}</SlideCapsules>
   <div className="memory-date-range"><CalendarDays size={15}/><GlassDatePicker ariaLabel="记忆开始日期" placeholder="开始日期" invalid={rangeInvalid} reduced={reduce} value={from} onChange={setFrom}/><span>—</span><GlassDatePicker ariaLabel="记忆结束日期" placeholder="结束日期" align="end" invalid={rangeInvalid} reduced={reduce} value={to} onChange={setTo}/></div>
   {filtering&&<button className="memory-clear" onClick={clear}><X size={14}/>清除筛选</button>}</div>
  {rangeInvalid&&<p className="memory-feedback memory-feedback-error" role="alert">开始日期不能晚于结束日期，已先按全部时间显示。</p>}
  <div className="memory-stage-layout">
   <div className={'memory-scene '+(hover?'is-receiving ':'')+(failed?'is-failed':'')} onDragOver={e=>{if(accepts(e)&&!busy){e.preventDefault();e.dataTransfer.dropEffect='copy';setHover(true);}}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setHover(false);}} onDrop={drop}>
    <div className="memory-canvas-host" ref={host}/>
    <div className="memory-scene-meta" aria-live="polite"><span className="memory-status-light"/>{filtering?`${graph.nodes.length} / ${all.nodes.length} 个条目`:`${graph.nodes.length} 个真实条目`} <span className="memory-meta-divider">/</span> {months.length} 个时间章节</div>
    <SlideCapsules className="memory-mode-switch" activeKey={mode} role="group" ariaLabel="记忆视图">{modes.map(([id,label])=><button key={id} className={mode===id?'active':''} aria-pressed={mode===id} onClick={()=>onMode(id)}>{label}</button>)}</SlideCapsules>
    {tip&&<div className="memory-tip" style={{left:tip.x,top:tip.y}}>{tip.title}</div>}
    {!graph.nodes.length&&<div className="memory-empty"><div className="memory-empty-orbit"><Orbit size={27}/></div><h2>{all.nodes.length?'这个范围还没有记忆':'为生活留一个坐标'}</h2><p>{all.nodes.length?'换个关键词、类型或日期范围，或清除筛选再看看。':'随手记时打开「加入记忆」，或在想法与笔记、素材里把内容加入记忆，它们会在星图里相遇。'}</p><button onClick={all.nodes.length?clear:onCreate}>{all.nodes.length?'查看全部记忆':'写下第一份记忆'}<Plus size={15}/></button></div>}
    {failed&&graph.nodes.length>0&&<div className="memory-fallback" role="status"><Orbit size={26}/><h2>当前无法显示三维画面</h2><p>记忆完整保留，可在下方列表继续查看、搜索与编辑。</p></div>}
    <div className="memory-scene-caption">{modes.find(([id])=>id===mode)?.[1]||'时间宇宙'}<span>{mode==='sphere'?'同标签 / 同项目聚成一簇 · 拖动旋转探索':mode==='tree'?'按分组层级排布 · 点选星点看详情':bgFailed?'按月份星系沿时间纵深 · 星尘背景':'按月份星系沿时间纵深 · 背景 NASA 船底座星云'}</span></div>
    <div className="memory-options" ref={menuRoot}>
     {menu&&<div className={'memory-options-panel'+(menuClosing?' is-closing':'')} role="menu" aria-label="记忆视图选项" ref={menuPanel} onKeyDown={optionsKey}><small>观看方式</small>{modes.map(([id,label])=><button key={id} role="menuitemradio" aria-checked={mode===id} onClick={()=>{onMode(id);closeMenu();}}><span>{label}</span>{mode===id&&<Check size={15}/>}</button>)}<div className="memory-menu-divider"/><button role="menuitem" onClick={()=>{scene.current?.fit();closeMenu();}}><RotateCcw size={15}/>回到中心</button><button role="menuitem" disabled={reduce} title={reduce?'已开启减少动态效果，缓慢旋转不可用':undefined} aria-describedby={reduce?'memory-rotate-note':undefined} onClick={()=>{setRotating(!rotating);closeMenu();}}>{rotating?<Pause size={15}/>:<Play size={15}/>} {rotating?'暂停缓慢旋转':'缓慢旋转'}</button>{reduce&&<p className="memory-rotate-note" id="memory-rotate-note">已开启减少动态效果，缓慢旋转不可用；关闭后可恢复。</p>}</div>}
     <button className="memory-options-button" ref={menuButton} aria-label="视图选项" title="视图选项" aria-haspopup="menu" aria-expanded={menu} onClick={()=>menu?closeMenu():setMenu(true)}><MoreHorizontal size={20}/></button>
    </div>
    {(hover||busy)&&<div className="memory-drop-feedback" role="status"><Plus size={23}/>{busy?'正在加入记忆…':'松手，将这份内容加入记忆'}</div>}
   </div>
   <aside className="memory-inspector" aria-label="记忆详情">
    {active&&source?<><div className="memory-inspector-type"><span className="memory-type-badge" style={{background:kindColor[active.kind]}}><ActiveIcon size={15}/></span><span>{kindLabel[active.kind]||'记忆'}</span><button className="icon" aria-label="取消选择记忆" onClick={()=>setSelected(null)}><X size={15}/></button></div><h2>{active.title}</h2><time>{active.localDate||'未标注日期'}{source.projectId?' · '+(projects.find(p=>p.id===source.projectId)?.title||''):''}</time>
     {tagList(source).length>0&&<div className="memory-tags">{tagList(source).map((t:string)=><button key={t} onClick={()=>setQuery(t)} title={'搜索标签 '+t}><Tag size={11}/>{t}</button>)}</div>}
     {preview&&<img className="memory-photo-preview" src={preview} alt={active.title+'的预览'}/>}{previewError&&<p className="memory-preview-error" role="status">{previewError}</p>}
     <p className="memory-inspector-copy">{body?(expanded?body:body.slice(0,220)+(body.length>220?'…':'')):(active.type==='achievement'?'这是你真实完成行动后留下的成就。':source.path?'原文件仍保存在你选择的位置。':'给这份记忆补充几句话，以后会更容易找回。')}</p>
     {body.length>220&&<button className="subtle memory-expand" onClick={()=>setExpanded(v=>!v)}>{expanded?'收起':'展开全文'}</button>}
     {related.length>0&&<div className="memory-related"><h3>相连的记忆</h3>{related.map((n:Row)=><button key={n.id} onClick={()=>{setSelected(n.id);setExpanded(false);}}><i style={{background:kindColor[n.kind]}}/>{n.title}</button>)}</div>}
     {active.type==='record'&&<div className="memory-inspector-actions"><button onClick={()=>onSelect(source)}>查看原内容<ArrowUpRight size={15}/></button>{onEdit&&<button className="subtle" onClick={()=>onEdit(source)}><Pencil size={14}/>编辑</button>}<button className="subtle" onClick={()=>onDispatch(source.id)}><Send size={15}/>交给 AI</button>{onRemoveMemory&&<button className="subtle memory-remove" disabled={busy} onClick={removeMemory}><ArchiveRestore size={14}/>移出记忆</button>}</div>}
     <div className="memory-detail-separator"/><p className="memory-detail-group">{all.groups.find((g:Row)=>g.id===active.groupId)?.label}</p></>
    :<div className="memory-inspector-intro"><Orbit size={26}/><h2>拾起一段记忆</h2><p>点选星点看详情，或写下一份记忆。</p><button className="memory-intro-create" onClick={onCreate}><Plus size={15}/>写下一份记忆</button>{ledger.length>0&&<div className="memory-recent"><h3>最近记忆</h3>{ledger.slice(0,5).map((node:Row)=><button key={node.id} onClick={()=>{setSelected(node.id);setExpanded(false);}}><i style={{background:kindColor[node.kind]}}/>{node.title}</button>)}</div>}</div>}
    {months.length>0&&<div className="memory-chapters"><h3>时间章节</h3>{months.map(month=><button key={month} className={from?.slice(0,7)===month&&to?.slice(0,7)===month?'active':''} aria-pressed={from?.slice(0,7)===month&&to?.slice(0,7)===month} onClick={()=>monthRange(month)}><span>{month.replace('-',' / ')}</span><small>{all.nodes.filter((n:Row)=>n.localDate?.startsWith(month)).length}</small></button>)}</div>}
   </aside>
  </div>
  {feedback&&<div className="memory-feedback" role="status">{feedback}<button className="icon" aria-label="关闭记忆提示" onClick={()=>setFeedback('')}><X size={15}/></button></div>}
  <div className="memory-ledger-heading"><h2>留下的记忆 <span>{graph.nodes.length}</span></h2><p>每个星点，都有真实的来处。</p><button className="memory-ledger-add" onClick={onCreate} aria-label="写下一份记忆"><Plus size={16}/></button></div>
  {ledger.length?<div className="memory-ledger">{ledger.slice(0,ledgerLimit).map((node:Row)=>{const Icon=kindIcon[node.kind]||Orbit;return <button key={node.id} className={'memory-ledger-item '+(selected===node.id?'is-selected':'')} aria-label={'选择记忆：'+node.title} aria-pressed={selected===node.id} onClick={()=>{setSelected(selected===node.id?null:node.id);setExpanded(false);}}><span className={'memory-kind-mark kind-'+node.kind} style={{background:kindColor[node.kind]+'2e',color:'#3d4020'}}><Icon size={17}/></span><span><strong>{node.title}</strong><small>{node.localDate||'未标注日期'} · {kindLabel[node.kind]||'记忆'}</small></span><ArrowUpRight size={15}/></button>;})}{ledger.length>ledgerLimit&&<button type="button" className="show-more" onClick={()=>setLedgerLimit(ledgerLimit+60)}>显示更多（已显示 {Math.min(ledgerLimit,ledger.length)} / 共 {ledger.length} 条）</button>}</div>
  :<div className="memory-ledger-empty"><button type="button" className="empty-mark" onClick={all.nodes.length?clear:onCreate} aria-label={all.nodes.length?'清除筛选':'写下第一份记忆'}>＋</button><p>{all.nodes.length?'没有符合当前筛选的记忆。':'还没有记忆。随手记时打开「加入记忆」，或从这里写下第一份。'}</p><button className="subtle" onClick={all.nodes.length?clear:onCreate}>{all.nodes.length?'查看全部记忆':'写下第一份记忆'}<ArrowUpRight size={14}/></button></div>}
 </section>;
}
