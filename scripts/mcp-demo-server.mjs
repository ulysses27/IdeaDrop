#!/usr/bin/env node
// IdeaDrop 内置示例 MCP server（stdio）：无外部 server 时演示/验证工具调用全链路。
// 工具：current_time（只读）、echo（只读）、add（只读）。不读文件、不联网、不执行命令。
import readline from 'node:readline';
const tools=[
  {name:'current_time',description:'获取当前本地日期与时间',inputSchema:{type:'object',properties:{}},annotations:{readOnlyHint:true}},
  {name:'echo',description:'原样返回传入文本',inputSchema:{type:'object',properties:{text:{type:'string'}},required:['text']},annotations:{readOnlyHint:true}},
  {name:'add',description:'计算两个数字之和',inputSchema:{type:'object',properties:{a:{type:'number'},b:{type:'number'}},required:['a','b']},annotations:{readOnlyHint:true}},
];
const send=msg=>process.stdout.write(JSON.stringify(msg)+'\n');
const rl=readline.createInterface({input:process.stdin});
rl.on('line',line=>{
  let msg;try{msg=JSON.parse(line);}catch{return;}
  if(msg.id===undefined)return; // 通知不回复
  const reply=result=>send({jsonrpc:'2.0',id:msg.id,result});
  const fail=(code,message)=>send({jsonrpc:'2.0',id:msg.id,error:{code,message}});
  if(msg.method==='initialize')
    return reply({protocolVersion:msg.params?.protocolVersion||'2025-03-26',capabilities:{tools:{}},
      serverInfo:{name:'ideadrop-demo',version:'1.0.0'}});
  if(msg.method==='tools/list')return reply({tools});
  if(msg.method==='tools/call'){
    const {name,arguments:args={}}=msg.params||{};
    const text=t=>reply({content:[{type:'text',text:t}],isError:false});
    if(name==='current_time')return text(new Date().toLocaleString('zh-CN',{hour12:false}));
    if(name==='echo')return text(String(args.text??''));
    if(name==='add'){
      const a=Number(args.a),b=Number(args.b);
      if(!Number.isFinite(a)||!Number.isFinite(b))return reply({content:[{type:'text',text:'参数必须是数字'}],isError:true});
      return text(String(a+b));
    }
    return fail(-32602,'未知工具：'+name);
  }
  if(msg.method==='ping')return reply({});
  return fail(-32601,'不支持的方法：'+msg.method);
});
