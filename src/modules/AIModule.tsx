import {useEffect,useState} from 'react';
import {ArrowUpRight,Send} from 'lucide-react';
import {motionTokens} from '../motion.tokens';
import {isApiReady} from '../aiClient';
export default function AIModule({member,runs,onLaunch,onDispatch,onRetry,executing}:{member:any,runs:any[],onLaunch:()=>void,onDispatch:(body:string)=>Promise<void>,onRetry?:(run:any)=>void,executing?:string[]}){
 const key='ideadrop.module.draft.'+member.id;
 const [draft,setDraft]=useState(()=>localStorage.getItem(key)||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const id=setTimeout(()=>{try{localStorage.setItem(key,draft);}catch{setError('草稿暂时无法保存在本机');}},motionTokens.timing.persist);const flush=()=>{try{localStorage.setItem(key,draft);}catch{}};window.addEventListener('beforeunload',flush);return()=>{clearTimeout(id);window.removeEventListener('beforeunload',flush);};},[draft,key]);
 const latest=runs.filter(r=>r.memberId===member.id).at(-1);
 return <div className="ai-module"><div className="module-ai-status"><span style={{background:member.color}}/>{isApiReady(member)?'API 已接通 · 自动执行':member.path?'已配置桌面应用':'尚未配置应用'}<button className="subtle" onClick={onLaunch}>打开 <ArrowUpRight size={12}/></button></div><textarea aria-label={member.name+' 模块草稿'} placeholder="写下要交给它的内容…" value={draft} onChange={e=>setDraft(e.target.value)}/><div className="module-actions"><span>{isApiReady(member)?'交给 AI 后自动执行，结果待你审核':'由你检查并发送'}</span><button disabled={!draft.trim()||busy} onClick={async()=>{setBusy(true);try{await onDispatch(draft);setDraft('');setError('');}catch(e:any){setError(e.message);}finally{setBusy(false);}}}><Send size={12}/>{busy?'发送中':'交给 AI'}</button></div>{latest&&<div className="module-latest"><small>最近任务：{latest.title} · {{prepared:'待交接',sent:'已发送·等待结果',review:'待审核',accepted:'已通过',rework:'需返工',blocked:'失败'}[latest.status as string]||latest.status}</small>{latest.status==='blocked'&&latest.error?<><p className="run-error" role="alert">失败原因：{latest.error}</p>{onRetry&&<button className="subtle" disabled={executing?.includes(latest.id)} onClick={()=>onRetry(latest)}>{executing?.includes(latest.id)?'重试中…':'重试执行'}</button>}</>:<p>{latest.result||'尚未回传结果'}</p>}</div>}{error&&<p role="alert">{error}</p>}</div>;
}

