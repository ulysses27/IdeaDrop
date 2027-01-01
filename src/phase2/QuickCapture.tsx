// 迷你速记窗：想法/待办切换、回车保存、Esc 关闭。桌面版为独立小窗，浏览器为页面内浮层。
import {useEffect,useRef,useState} from 'react';

export default function QuickCapture({onSave,onClose,standalone=false}:{
  onSave:(kind:string,title:string)=>Promise<void>|void,onClose:()=>void,standalone?:boolean,
}){
  const [kind,setKind]=useState<'idea'|'todo'>('idea');
  const [title,setTitle]=useState('');
  const [error,setError]=useState('');
  const inputRef=useRef<HTMLInputElement>(null);
  useEffect(()=>{inputRef.current?.focus();
    const desktop=(window as any).desktop;
    if(standalone&&desktop?.quick?.onShow)return desktop.quick.onShow(()=>{setTitle('');setError('');setTimeout(()=>inputRef.current?.focus(),30);});
  },[standalone]);
  const save=async()=>{
    const value=title.trim();
    if(!value){setError('先写点什么再保存');return;}
    try{await onSave(kind,value);setTitle('');if(!standalone)onClose();}
    catch(e:any){setError(e?.message||'保存失败');}
  };
  return <div className={'quick-capture'+(standalone?' standalone':'')} role="dialog" aria-label="速记">
    <div className="quick-head">
      <div className="segmented" role="tablist" aria-label="速记类型">
        <button type="button" role="tab" aria-selected={kind==='idea'} className={kind==='idea'?'active':''}
          onClick={()=>{setKind('idea');inputRef.current?.focus();}}>想法</button>
        <button type="button" role="tab" aria-selected={kind==='todo'} className={kind==='todo'?'active':''}
          onClick={()=>{setKind('todo');inputRef.current?.focus();}}>待办</button>
      </div>
      <span className="muted">Enter 保存 · Esc 关闭</span>
    </div>
    <input ref={inputRef} value={title} aria-label="速记内容"
      placeholder={kind==='todo'?'要做什么？（存为今日待办）':'记下这个想法…'}
      onChange={e=>{setTitle(e.target.value);setError('');}}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();void save();}
        if(e.key==='Escape'){e.preventDefault();onClose();}
        if(e.key==='Tab'){e.preventDefault();setKind(k=>k==='idea'?'todo':'idea');}
      }}/>
    {error&&<p className="form-save-error" role="alert">{error}</p>}
    <div className="row">
      <button type="button" className="primary" onClick={()=>void save()}>保存</button>
      <button type="button" onClick={onClose}>关闭</button>
    </div>
  </div>;
}
