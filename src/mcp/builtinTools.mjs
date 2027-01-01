// 内置本地工具执行器：时间 / 条目搜索 / 创建待办 / 创建笔记。
// 依赖注入（getState/update）便于单测；App 中 update 走正常落盘链路。
export async function executeBuiltinTool(tool,args,{getState,update,today,uid,kindNames={}}){
  if(tool.name==='current_time')return new Date().toLocaleString('zh-CN',{hour12:false});
  if(tool.name==='search_items'){
    const q=String(args.query||'').toLowerCase();
    const hits=(getState().items||[]).filter(i=>!i.deleted
      &&(i.title+' '+(i.body||'')+' '+(i.tags||'')).toLowerCase().includes(q))
      .slice(0,Math.max(1,Math.min(20,Number(args.limit)||5)));
    return hits.length
      ?hits.map(i=>`[${kindNames[i.kind]||i.kind}] ${i.title}${i.date?'（'+i.date+'）':''}：${String(i.body||'').slice(0,120)}`).join('\n')
      :'没有找到相关记录';
  }
  if(tool.name==='create_todo'||tool.name==='create_note'){
    const title=String(args.title||'').trim();if(!title)throw new Error('标题不能为空');
    const now=new Date().toISOString(),id=uid();
    await update(n=>{n.items.push({id,kind:tool.name==='create_todo'?'todo':'note',title,
      body:String(args.body||''),projectId:'',tags:'AI工具',
      date:tool.name==='create_todo'?(args.date||today()):today(),
      priority:'普通',subtasks:'',repeat:'无',memory:false,created:now,updated:now});});
    return '已创建'+(tool.name==='create_todo'?'待办':'笔记')+'：'+title;
  }
  throw new Error('未知内置工具：'+tool.name);
}
