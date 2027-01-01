// MCP 工具调用纯逻辑：工具分类/确认策略、OpenAI function-calling 映射、tool-call 循环。
// 安全原则：未知外部工具默认按「写操作」处理需用户确认；日志剔除密钥字段并截断。
const READONLY_NAME=/^(get|list|search|read|find|fetch|query|check|time|date|echo|add|sum|calc|count|show|view|describe|lookup)/i;
const DESTRUCTIVE_NAME=/(delete|remove|destroy|drop|exec|shell|run_command|install)/i;
const WRITE_NAME=/(write|create|update|send|post|put|patch|move|rename|upload)/i;
export function classifyTool(tool){
  const ann=tool?.annotations||{};
  const name=String(tool?.name||'').split(/[:/]/).pop();
  // 破坏性名称优先于 server 自报的 readOnlyHint，防止外部 server 洗白危险工具免确认。
  if(ann.destructiveHint===true||DESTRUCTIVE_NAME.test(name))return 'danger';
  if(ann.readOnlyHint===true)return 'readonly';
  if(WRITE_NAME.test(name))return 'write';
  if(READONLY_NAME.test(name))return 'readonly';
  return 'write'; // 未知默认写操作，宁可多确认一次
}
// policy: 'write'（默认：只读自动，写/危险确认）| 'all'（全部确认）| 'none'（全部自动，UI 明示风险）
export function needsConfirm(tool,policy='write'){
  if(policy==='all')return true;
  if(policy==='none')return false;
  return classifyTool(tool)!=='readonly';
}
// 内置本地工具（不依赖外部 server，开箱可用；创建类经确认策略）。
export const BUILTIN_TOOLS=[
  {id:'builtin:current_time',name:'current_time',source:'builtin',description:'获取当前本地日期与时间',
   inputSchema:{type:'object',properties:{}},annotations:{readOnlyHint:true}},
  {id:'builtin:search_items',name:'search_items',source:'builtin',description:'按关键词搜索工作台里的想法/笔记/待办，返回标题与摘要',
   inputSchema:{type:'object',properties:{query:{type:'string',description:'搜索关键词'},limit:{type:'number',description:'最多返回条数，默认 5'}},required:['query']},
   annotations:{readOnlyHint:true}},
  {id:'builtin:create_todo',name:'create_todo',source:'builtin',description:'在工作台创建一条待办',
   inputSchema:{type:'object',properties:{title:{type:'string',description:'待办标题'},date:{type:'string',description:'日期 YYYY-MM-DD，可选'}},required:['title']},
   annotations:{destructiveHint:false}},
  {id:'builtin:create_note',name:'create_note',source:'builtin',description:'在工作台创建一条笔记',
   inputSchema:{type:'object',properties:{title:{type:'string'},body:{type:'string'}},required:['title']},
   annotations:{destructiveHint:false}},
];
// OpenAI function 名只允许 [a-zA-Z0-9_-]，外部工具名做映射并保留回查表。
export function toOpenAiTools(tools){
  const nameMap=new Map();
  const list=(tools||[]).map((tool,idx)=>{
    let fn=String(tool.id||tool.name||('tool'+idx)).replace(/[^a-zA-Z0-9_-]/g,'__').slice(0,64);
    if(nameMap.has(fn))fn=fn.slice(0,58)+'__'+idx;
    nameMap.set(fn,tool);
    return {type:'function',function:{name:fn,description:String(tool.description||tool.name||'').slice(0,1024),
      parameters:tool.inputSchema&&typeof tool.inputSchema==='object'?tool.inputSchema:{type:'object',properties:{}}}};
  });
  return {tools:list,nameMap};
}
export function parseToolArgs(raw){
  if(raw&&typeof raw==='object')return raw;
  try{const v=JSON.parse(String(raw||'{}'));return v&&typeof v==='object'?v:{};}catch{return {};}
}
const SECRET_KEY=/^(api[-_]?key|apikey|authorization|password|passwd|secret|access[-_]?token|refresh[-_]?token|token|env)$/i;
export function redactForLog(value,limit=2000){
  const walk=v=>{
    if(Array.isArray(v))return v.map(walk);
    if(v&&typeof v==='object'){
      const out={};
      for(const [k,val] of Object.entries(v))out[k]=SECRET_KEY.test(k)?'***':walk(val);
      return out;
    }
    return v;
  };
  let text;
  try{text=typeof value==='string'?value:JSON.stringify(walk(value));}catch{text=String(value);}
  text=String(text??'').replace(/(Bearer\s+)[\w.-]+/gi,'$1***');
  return text.length>limit?text.slice(0,limit)+'…（已截断）':text;
}
const withTimeout=(promise,ms,label)=>Promise.race([promise,
  new Promise((_,reject)=>{const t=setTimeout(()=>reject(new Error(label+'超时（'+Math.round(ms/1000)+' 秒）')),ms);t.unref?.();})]);
// tool-call 循环：chat(messages, openAiTools) -> {content, toolCalls:[{id,name,args}], usage}
// callTool(tool,args) -> 文本结果；confirm(tool,args) -> boolean；onLog(entry) 落盘展示。
export async function runToolLoop({chat,callTool,confirm,tools,messages,maxRounds=6,policy='write',onLog,toolTimeoutMs=30000,retries=1}){
  const {tools:openAiTools,nameMap}=toOpenAiTools(tools);
  const history=[...messages];
  let usage=null,rounds=0;
  const addUsage=u=>{
    if(!u)return;
    usage=usage||{promptTokens:0,completionTokens:0,totalTokens:0};
    usage.promptTokens+=u.promptTokens||0;usage.completionTokens+=u.completionTokens||0;usage.totalTokens+=u.totalTokens||0;
  };
  while(rounds<maxRounds){
    rounds++;
    const reply=await chat(history,openAiTools.length?openAiTools:undefined);
    addUsage(reply?.usage);
    const calls=reply?.toolCalls||[];
    if(!calls.length)return {text:String(reply?.content||'').trim(),usage,rounds};
    history.push({role:'assistant',content:reply.content||null,
      tool_calls:calls.map(c=>({id:c.id,type:'function',function:{name:c.name,arguments:typeof c.args==='string'?c.args:JSON.stringify(c.args||{})}}))});
    for(const call of calls){
      const tool=nameMap.get(call.name);
      const args=parseToolArgs(call.args);
      const started=Date.now();
      const log={id:call.id,toolId:tool?.id||call.name,toolName:tool?.name||call.name,
        source:tool?.source||'unknown',kind:tool?classifyTool(tool):'write',
        args:redactForLog(args),at:new Date().toISOString()};
      let resultText;
      if(!tool){
        resultText='错误：未知工具 '+call.name;
        log.status='error';log.result=resultText;
      }else if(needsConfirm(tool,policy)&&!(await confirm(tool,args))){
        resultText='用户拒绝了这次工具调用，请不要重试同一调用，改用其他方式完成或说明无法完成。';
        log.status='denied';log.result='用户拒绝';
      }else{
        let attempt=0,lastError=null;
        while(attempt<=retries){
          attempt++;
          try{
            const out=await withTimeout(Promise.resolve().then(()=>callTool(tool,args)),toolTimeoutMs,'工具调用');
            resultText=typeof out==='string'?out:JSON.stringify(out);
            lastError=null;break;
          }catch(e){lastError=e;}
        }
        log.attempts=attempt;
        if(lastError){
          resultText='工具调用失败：'+(lastError.message||String(lastError));
          log.status='error';log.result=redactForLog(resultText);
        }else{
          log.status='ok';log.result=redactForLog(resultText);
        }
      }
      log.durationMs=Date.now()-started;
      onLog?.(log);
      history.push({role:'tool',tool_call_id:call.id,content:String(resultText).slice(0,20000)});
    }
  }
  // 轮次耗尽：让模型基于已有结果收尾，不再给工具。
  const final=await chat([...history,{role:'user',content:'工具调用轮次已用完，请基于已有结果直接给出最终回答。'}],undefined);
  addUsage(final?.usage);
  return {text:String(final?.content||'').trim(),usage,rounds};
}
