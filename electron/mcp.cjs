// MCP client（仅主进程）：stdio 本地 server + Streamable HTTP / SSE 远程 server。
// 安全：stdio 命令由用户在设置里明确配置（UI 明示「等同运行本机程序」警告），
// spawn 不走 shell；env 密钥由调用方从加密存储注入，不进日志、不回传渲染进程。
const {spawn}=require('node:child_process');

const timeoutSignal=ms=>{const c=new AbortController();const t=setTimeout(()=>c.abort(new Error('timeout')),ms);t.unref?.();return c.signal;};
const PROTOCOL_VERSION='2025-03-26';
function rpcError(error){
  const msg=error?.message||JSON.stringify(error||{});
  return new Error('MCP server 返回错误：'+String(msg).slice(0,300));
}
// stdio 传输：换行分隔 JSON-RPC 2.0。进程按需拉起、调用后保留复用，空闲由 close 回收。
class StdioTransport{
  constructor(config,env={}){
    this.config=config;this.env=env;this.child=null;this.seq=0;
    this.pending=new Map();this.buffer='';this.stderrTail='';
  }
  start(){
    if(this.child&&this.child.exitCode===null)return;
    const {command,args=[]}=this.config;
    if(!command||typeof command!=='string')throw new Error('MCP server 未配置启动命令');
    this.child=spawn(command,args.map(String),{shell:false,windowsHide:true,
      env:{...process.env,...this.env,...(this.config.runAsNode?{ELECTRON_RUN_AS_NODE:'1'}:{})},stdio:['pipe','pipe','pipe']});
    this.child.stdout.setEncoding('utf8');
    this.child.stdin.on('error',()=>{}); // server 已退出时写入触发 EPIPE，不让主进程崩
    this.child.stdout.on('data',chunk=>{
      this.buffer+=chunk;
      if(this.buffer.length>8*1024*1024){ // 异常 server 狂刷输出时防内存耗尽
        for(const entry of this.pending.values())entry.reject(new Error('MCP server 输出过大，已终止'));
        this.pending.clear();this.buffer='';this.close();return;
      }
      let idx;
      while((idx=this.buffer.indexOf('\n'))>=0){
        const line=this.buffer.slice(0,idx).trim();this.buffer=this.buffer.slice(idx+1);
        if(!line)continue;
        let msg;try{msg=JSON.parse(line);}catch{continue;}
        const entry=this.pending.get(msg.id);
        if(!entry)continue;
        this.pending.delete(msg.id);
        if(msg.error)entry.reject(rpcError(msg.error));else entry.resolve(msg.result);
      }
    });
    this.child.stderr.setEncoding('utf8');
    this.child.stderr.on('data',chunk=>{this.stderrTail=(this.stderrTail+chunk).slice(-2000);});
    const failAll=err=>{for(const entry of this.pending.values())entry.reject(err);this.pending.clear();};
    this.child.on('error',e=>failAll(new Error('MCP server 启动失败：'+e.message+'（请检查命令路径）')));
    this.child.on('exit',code=>{
      if(this.pending.size)failAll(new Error('MCP server 已退出（code '+code+'）'+(this.stderrTail?'：'+this.stderrTail.trim().split('\n').pop().slice(0,200):'')));
      this.child=null;
    });
  }
  request(method,params,timeoutMs=30000){
    this.start();
    const id=++this.seq;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('MCP 调用超时（'+Math.round(timeoutMs/1000)+' 秒）：'+method));},timeoutMs);
      this.pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});
      this.child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
    });
  }
  notify(method,params){
    this.start();
    this.child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params})+'\n');
  }
  close(){
    if(this.child&&this.child.exitCode===null){try{this.child.stdin.end();this.child.kill();}catch{}}
    this.child=null;
  }
}
// Streamable HTTP 传输：POST JSON-RPC，接受 JSON 或 SSE 响应；
// 旧版 HTTP+SSE：先 GET 事件流拿 endpoint 再 POST（尽力兼容，失败给出明确错误）。
class HttpTransport{
  constructor(config,headers={}){
    this.url=config.url;this.headers=headers;this.seq=0;this.sessionId='';
  }
  async post(url,payload,timeoutMs){
    const res=await fetch(url,{method:'POST',redirect:'manual',signal:timeoutSignal(timeoutMs),
      headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',
        ...(this.sessionId?{'Mcp-Session-Id':this.sessionId}:{}),...this.headers},
      body:JSON.stringify(payload)});
    if(res.status>=300&&res.status<400)throw new Error('MCP server 返回重定向，已拒绝跟随');
    const sid=res.headers.get('mcp-session-id');if(sid)this.sessionId=sid;
    return res;
  }
  async request(method,params,timeoutMs=30000){
    const id=++this.seq;
    let res;
    try{res=await this.post(this.url,{jsonrpc:'2.0',id,method,params},timeoutMs);}
    catch(e){throw new Error(e?.name==='TimeoutError'?'MCP 调用超时：'+method:'MCP 连接失败：'+e.message);}
    if(res.status===401||res.status===403)throw new Error('MCP 鉴权失败（'+res.status+'）：请检查访问令牌');
    if(!res.ok&&res.status!==202)throw new Error('MCP server 返回 '+res.status);
    const type=res.headers.get('content-type')||'';
    const text=await res.text();
    if(text.length>8*1024*1024)throw new Error('MCP 响应过大，已拒绝');
    if(type.includes('text/event-stream')){
      for(const line of text.split('\n')){
        if(!line.startsWith('data:'))continue;
        try{const msg=JSON.parse(line.slice(5).trim());if(msg.id===id){if(msg.error)throw rpcError(msg.error);return msg.result;}}catch(e){if(e.message.startsWith('MCP'))throw e;}
      }
      throw new Error('MCP SSE 响应中没有对应结果');
    }
    if(!text.trim())return {};
    let msg;try{msg=JSON.parse(text);}catch{throw new Error('MCP 响应不是有效 JSON');}
    if(msg.error)throw rpcError(msg.error);
    return msg.result;
  }
  async notify(method,params){
    try{await this.post(this.url,{jsonrpc:'2.0',method,params},10000);}catch{/* 通知失败不阻断 */ }
  }
  close(){}
}
class McpClient{
  constructor(config,envOrHeaders={}){
    this.config=config;
    this.transport=config.transport==='http'
      ?new HttpTransport(config,envOrHeaders)
      :new StdioTransport(config,envOrHeaders);
    this.initialized=false;this.serverInfo=null;
  }
  async initialize(timeoutMs=30000){
    if(this.initialized)return this.serverInfo;
    const result=await this.transport.request('initialize',{
      protocolVersion:PROTOCOL_VERSION,capabilities:{},
      clientInfo:{name:'IdeaDrop',version:'0.7.0'}},timeoutMs);
    this.serverInfo=result?.serverInfo||null;
    await this.transport.notify('notifications/initialized',{});
    this.initialized=true;
    return this.serverInfo;
  }
  async listTools(timeoutMs=30000){
    await this.initialize(timeoutMs);
    const result=await this.transport.request('tools/list',{},timeoutMs);
    return (result?.tools||[]).map(t=>({
      id:this.config.id+':'+t.name,name:t.name,serverId:this.config.id,source:'mcp',
      description:t.description||'',inputSchema:t.inputSchema||{type:'object',properties:{}},
      annotations:t.annotations||{}}));
  }
  async callTool(name,args,timeoutMs=60000){
    await this.initialize(timeoutMs);
    const result=await this.transport.request('tools/call',{name,arguments:args||{}},timeoutMs);
    const text=(result?.content||[]).map(c=>c.type==='text'?c.text:JSON.stringify(c)).join('\n');
    if(result?.isError)throw new Error(text||'工具执行返回错误');
    return text||JSON.stringify(result?.structuredContent??result??{});
  }
  close(){this.transport.close();this.initialized=false;}
}
// server 配置校验（渲染进程传入，主进程再验一遍）：stdio 命令必填；http 需 http(s) 且非本机必须 https。
function validateServerConfig(config){
  if(!config||typeof config!=='object')throw new Error('MCP server 配置无效');
  if(!/^[\w-]{1,64}$/.test(config.id||''))throw new Error('MCP server 编号无效');
  if(config.transport==='http'){
    let url;try{url=new URL(config.url||'');}catch{throw new Error('MCP server 地址无效');}
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('MCP 地址需为 http(s) 且不能内嵌账号密码');
    const local=/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(url.host);
    if(url.protocol==='http:'&&!local)throw new Error('非本机 MCP server 必须用 https（令牌会明文传输）');
    return {id:config.id,name:String(config.name||config.id).slice(0,60),transport:'http',url:url.href,
      headerKeys:Array.isArray(config.headerKeys)?config.headerKeys.filter(k=>/^[\w-]{1,64}$/.test(k)).slice(0,10):[]};
  }
  const command=String(config.command||'').trim();
  if(!command||command.length>512||/[\0\r\n]/.test(command))throw new Error('请填写 MCP server 启动命令');
  const args=Array.isArray(config.args)?config.args.map(a=>String(a).slice(0,1024)).slice(0,32):[];
  if(args.some(a=>/[\0\r\n]/.test(a)))throw new Error('启动参数无效');
  return {id:config.id,name:String(config.name||config.id).slice(0,60),transport:'stdio',command,args,runAsNode:config.runAsNode===true,
    envKeys:Array.isArray(config.envKeys)?config.envKeys.filter(k=>/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(k)).slice(0,20):[]};
}
module.exports={McpClient,StdioTransport,HttpTransport,validateServerConfig,PROTOCOL_VERSION};
