// OpenAI 兼容 API 客户端。
// 桌面版：Key 由主进程 safeStorage 系统加密保存，API 请求也由主进程发起，渲染进程不落明文、拿不到明文。
// 浏览器版：无系统加密，只能混淆存储（非加密，设置页明示风险），请求时在内存中还原。
import {obfuscateKey,deobfuscateKey,isObfuscatedKey} from './security.mjs';
import {normalizeUsage,classifyApiError,checkAiPayload} from './domain.mjs';
export type ApiConfig={baseUrl?:string,model?:string,systemPrompt?:string,provider?:string};
const LEGACY_PREFIX='ideadrop.apiKey.';       // 旧版明文（待迁移）
const OBF_PREFIX='ideadrop.apiKey.obf.';      // 浏览器版混淆存储
const isDesktop=()=>!!(window as any).desktop?.secrets;
let desktopHas:Record<string,boolean>={};
let desktopAvailable=true;
export const keyStorageMode=()=>isDesktop()
  ?(desktopAvailable?'electron-encrypted':'electron-unavailable')
  :'browser-obfuscated';

function legacyEntries():{memberId:string,value:string}[]{
  const out:{memberId:string,value:string}[]=[];
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||'';
      if(k.startsWith(LEGACY_PREFIX)&&!k.startsWith(OBF_PREFIX)){
        const value=localStorage.getItem(k)||'';
        if(value)out.push({memberId:k.slice(LEGACY_PREFIX.length),value});
      }else if(k.startsWith(OBF_PREFIX)&&isDesktop()){
        const value=deobfuscateKey(localStorage.getItem(k)||'');
        if(value)out.push({memberId:k.slice(OBF_PREFIX.length),value});
      }
    }
  }catch{}
  return out;
}
function removeLocalKeys(memberId?:string){
  try{
    const keys:string[]=[];
    for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(k.startsWith(LEGACY_PREFIX))keys.push(k);}
    for(const k of keys)if(!memberId||k===LEGACY_PREFIX+memberId||k===OBF_PREFIX+memberId)localStorage.removeItem(k);
  }catch{}
}
// 启动时调用：迁移旧明文 Key（桌面→加密存储，浏览器→混淆存储），并刷新「是否已保存」状态。
export async function initApiKeys():Promise<{migrated:number,mode:string}>{
  const legacy=legacyEntries();
  if(isDesktop()){
    let migrated=0;
    if(legacy.length){
      try{
        const r=await (window as any).desktop.secrets.migrate(legacy);
        migrated=(r.migrated||[]).length;
        removeLocalKeys(); // 已加密保存（或已有新 Key），明文/混淆副本一律删除
      }catch{/* 加密不可用时保留旧值并在设置页提示，不静默丢 Key */}
    }
    const status=await (window as any).desktop.secrets.status().catch(()=>null);
    if(status){desktopHas=status.has||{};desktopAvailable=!!status.available;}
    return {migrated,mode:keyStorageMode()};
  }
  for(const {memberId,value} of legacy){
    try{
      if(!localStorage.getItem(OBF_PREFIX+memberId))localStorage.setItem(OBF_PREFIX+memberId,obfuscateKey(value));
      localStorage.removeItem(LEGACY_PREFIX+memberId);
    }catch{}
  }
  return {migrated:legacy.length,mode:keyStorageMode()};
}
export function hasApiKey(memberId:string):boolean{
  if(isDesktop())return !!desktopHas[memberId];
  try{
    if(isObfuscatedKey(localStorage.getItem(OBF_PREFIX+memberId)||''))return true;
    return !!(localStorage.getItem(LEGACY_PREFIX+memberId)||''); // 迁移前旧明文仍视为已配置
  }catch{return false;}
}
export async function setApiKey(memberId:string,value:string):Promise<void>{
  const v=value.trim();if(!v)return;
  if(isDesktop()){
    const status=await (window as any).desktop.secrets.set(memberId,v);
    desktopHas=status.has||{};desktopAvailable=!!status.available;
    removeLocalKeys(memberId);
    return;
  }
  localStorage.setItem(OBF_PREFIX+memberId,obfuscateKey(v));
  try{localStorage.removeItem(LEGACY_PREFIX+memberId);}catch{}
}
export async function clearApiKey(memberId:string):Promise<void>{
  if(isDesktop()){
    const status=await (window as any).desktop.secrets.clear(memberId);
    desktopHas=status.has||{};
  }
  removeLocalKeys(memberId);
}
// 列出本机已保存密钥的 id（只回 id 不回明文），供孤儿密钥清理判定。
export async function listStoredKeyIds():Promise<string[]>{
  if(isDesktop()){
    const status=await (window as any).desktop.secrets.status().catch(()=>null);
    if(status){desktopHas=status.has||{};desktopAvailable=!!status.available;return Object.keys(desktopHas);}
    return Object.keys(desktopHas);
  }
  const ids=new Set<string>();
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||'';
      if(k.startsWith(OBF_PREFIX))ids.add(k.slice(OBF_PREFIX.length));
      else if(k.startsWith(LEGACY_PREFIX))ids.add(k.slice(LEGACY_PREFIX.length));
    }
  }catch{}
  return [...ids];
}
export const isApiReady=(member:any)=>!!(member?.api?.baseUrl?.trim()&&member?.api?.model?.trim()&&hasApiKey(member.id));

function browserKey(memberId:string):string{
  try{
    const obf=localStorage.getItem(OBF_PREFIX+memberId)||'';
    if(isObfuscatedKey(obf))return deobfuscateKey(obf);
    return localStorage.getItem(LEGACY_PREFIX+memberId)||'';
  }catch{return '';}
}
export type ApiResult={text:string,usage:any};
// 返回 {text,usage}：usage 为归一化 token 用量，服务商不返回时为 null（UI 优雅降级）。
export async function runViaApi(member:any,instruction:string,input:string):Promise<ApiResult>{
  const payloadError=checkAiPayload(instruction,input);
  if(payloadError)throw new Error(payloadError);
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new Error('当前离线：网络恢复后可重试，任务内容已保留');
  if(isDesktop()){
    const r=await (window as any).desktop.apiRun(member.id,instruction,input); // 主进程解密并请求
    if(typeof r==='string')return {text:r,usage:null}; // 旧主进程兼容
    return {text:String(r?.text||''),usage:normalizeUsage(r?.usage)};
  }
  const base=String(member.api.baseUrl).replace(/\/+$/,'');
  const url=base.endsWith('/chat/completions')?base:base+'/chat/completions';
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),120000);
  try{
    const res=await fetch(url,{method:'POST',signal:controller.signal,redirect:'error',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+browserKey(member.id)},
      body:JSON.stringify({model:member.api.model,messages:[
        ...(member.api.systemPrompt?.trim()?[{role:'system',content:member.api.systemPrompt.trim()}]:[]),
        {role:'user',content:instruction+'\n\n'+input}]})});
    if(!res.ok)throw new Error(classifyApiError('API 返回 '+res.status+'：'+(await res.text()).slice(0,200)));
    const data=await res.json();
    const text=data?.choices?.[0]?.message?.content;
    if(!text?.trim())throw new Error('API 未返回内容，可重试或换模型');
    return {text:text.trim(),usage:normalizeUsage(data?.usage)};
  }catch(e:any){
    if(e?.name==='AbortError')throw new Error(classifyApiError('API 请求超时'));
    throw new Error(classifyApiError(e));
  }
  finally{clearTimeout(timer);}
}

// tool-calling 对话：messages/tools 为 OpenAI 兼容格式，返回 {content,toolCalls,usage}。
export async function runChat(member:any,messages:any[],tools?:any[]):Promise<{content:string,toolCalls:any[],usage:any}>{
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new Error('当前离线：网络恢复后可重试，任务内容已保留');
  if(isDesktop()){
    const r=await (window as any).desktop.apiChat(member.id,messages,tools);
    return {content:String(r?.content||''),toolCalls:r?.toolCalls||[],usage:normalizeUsage(r?.usage)};
  }
  const base=String(member.api.baseUrl).replace(/\/+$/,'');
  const url=base.endsWith('/chat/completions')?base:base+'/chat/completions';
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),120000);
  try{
    const res=await fetch(url,{method:'POST',signal:controller.signal,redirect:'error',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+browserKey(member.id)},
      body:JSON.stringify({model:member.api.model,messages,...(tools?.length?{tools,tool_choice:'auto'}:{})})});
    if(!res.ok)throw new Error(classifyApiError('API 返回 '+res.status+'：'+(await res.text()).slice(0,200)));
    const data=await res.json();
    const message=data?.choices?.[0]?.message||{};
    const toolCalls=(message.tool_calls||[]).map((c:any)=>({id:c.id||'',name:c.function?.name||'',args:c.function?.arguments||'{}'})).filter((c:any)=>c.name);
    if(!message.content?.trim()&&!toolCalls.length)throw new Error('API 未返回内容，可重试或换模型');
    return {content:String(message.content||''),toolCalls,usage:normalizeUsage(data?.usage)};
  }catch(e:any){
    if(e?.name==='AbortError')throw new Error(classifyApiError('API 请求超时'));
    throw new Error(classifyApiError(e));
  }finally{clearTimeout(timer);}
}
