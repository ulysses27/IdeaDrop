// OpenAI 兼容 API 客户端：配置由用户在设置中填写，密钥只存本机 localStorage，不进状态/备份/代码。
export type ApiConfig={baseUrl?:string,model?:string,systemPrompt?:string,provider?:string};
const keyName=(memberId:string)=>'ideadrop.apiKey.'+memberId;
export const getApiKey=(memberId:string)=>{try{return localStorage.getItem(keyName(memberId))||'';}catch{return '';}};
export const setApiKey=(memberId:string,value:string)=>{try{value?localStorage.setItem(keyName(memberId),value):localStorage.removeItem(keyName(memberId));}catch{}};
export const isApiReady=(member:any)=>!!(member?.api?.baseUrl?.trim()&&member?.api?.model?.trim()&&getApiKey(member.id));
export async function runViaApi(member:any,instruction:string,input:string):Promise<string>{
 const base=String(member.api.baseUrl).replace(/\/+$/,'');
 const url=base.endsWith('/chat/completions')?base:base+'/chat/completions';
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),120000);
 try{
  const res=await fetch(url,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+getApiKey(member.id)},
   body:JSON.stringify({model:member.api.model,messages:[
    ...(member.api.systemPrompt?.trim()?[{role:'system',content:member.api.systemPrompt.trim()}]:[]),
    {role:'user',content:instruction+'\n\n'+input}]})});
  if(!res.ok)throw new Error('API 返回 '+res.status+'：'+(await res.text()).slice(0,200));
  const data=await res.json();
  const text=data?.choices?.[0]?.message?.content;
  if(!text?.trim())throw new Error('API 未返回内容');
  return text.trim();
 }catch(e:any){throw new Error(e?.name==='AbortError'?'API 请求超时（120 秒）':(e?.message||'API 请求失败'));}
 finally{clearTimeout(timer);}
}
