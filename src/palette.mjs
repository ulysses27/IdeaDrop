// Ctrl+K 命令面板的纯逻辑：键盘路由、问 AI 选员工、答案落盘字段、面包屑。
// UI 与闭包动作在 App.tsx；这里只放可单测的决定。

// 当前层级按一个键该做什么。mode: 'search' | 'submenu' | 'ask'
// 返回: 'down' | 'up' | 'open' | 'push' | 'pop' | 'close' | 'ask' | 'none'
/** @param {{key?:string,ctrlKey?:boolean,metaKey?:boolean,hasChildren?:boolean,depth?:number,mode?:string,hasQuery?:boolean}} opts */
export function paletteKeyAction({key, ctrlKey=false, metaKey=false, hasChildren=false, depth=0, mode='search', hasQuery=false}={}){
  if(key==='ArrowDown')return mode==='ask'?'none':'down';
  if(key==='ArrowUp')return mode==='ask'?'none':'up';
  if(key==='Enter'){
    if((ctrlKey||metaKey)&&hasQuery&&mode!=='ask')return 'ask'; // Ctrl+Enter 直接问 AI
    return mode==='ask'?'none':'open';
  }
  if(key==='Tab'||key==='ArrowRight')return mode!=='ask'&&hasChildren?'push':'none';
  if(key==='ArrowLeft')return mode==='ask'||depth>0?'pop':'none';
  if(key==='Escape')return mode==='ask'||depth>0?'pop':'close';
  return 'none';
}

// 已配置 API 的员工（isReady 由调用方注入，含密钥检查）；没配置就返回空，UI 必须明说去设置。
export function readyMembers(members,isReady){
  return (members||[]).filter(m=>{try{return !!isReady(m);}catch{return false;}});
}
// 问 AI 用哪个员工：优先指定且已配置的，否则第一个已配置的；都没有返回 null（不假装）。
export function pickAskMember(members,isReady,preferredId=''){
  const ready=readyMembers(members,isReady);
  return ready.find(m=>m.id===preferredId)||ready[0]||null;
}

// 答案一键落盘的字段（id/时间戳由调用方补）。kind: 'idea' | 'todo' | 'memory'
export function answerItemPayload(kind,query,answer,todayStr=''){
  const title=String(query||'').trim().slice(0,80)||'AI 回答';
  const body=String(answer||'').trim();
  const base={title,body,projectId:'',tags:'AI回答',priority:'普通',subtasks:'',repeat:'无'};
  if(kind==='todo')return {...base,kind:'todo',date:todayStr,memory:false};
  if(kind==='memory')return {...base,kind:'idea',date:'',memory:true};
  return {...base,kind:'idea',date:'',memory:false};
}

// 面包屑：命令面板 › 各级子菜单标题（› 问 AI）
export function breadcrumbLabels(stackTitles=[],ask=false){
  return ['命令面板',...stackTitles.filter(Boolean),...(ask?['问 AI']:[])];
}
