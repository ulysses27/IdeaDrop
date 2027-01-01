export const uid = () => crypto.randomUUID();
// 本地日期口径（全站统一）：日期字符串保留日历语义，带时区的时刻转换为本地日期。
// 禁止再用 toISOString().slice(0,10)（UTC，北京时间 0-8 点会差一天）。
export function localDate(value){
 if(value instanceof Date||typeof value==='number'){
  const d=value instanceof Date?value:new Date(value);
  return Number.isFinite(d.getTime())?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:null;
 }
 if(typeof value!=='string'||!value)return null;
 if(/^\d{4}-\d{2}-\d{2}$/.test(value)){
  const [y,m,d]=value.split('-').map(Number),date=new Date(0);date.setUTCFullYear(y,m-1,d);date.setUTCHours(12,0,0,0);
  return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d?value:null;
 }
 if(/^\d{4}-\d{2}-\d{2}T/.test(value)&&!localDate(value.slice(0,10)))return null;
 const d=new Date(value);return Number.isFinite(d.getTime())?localDate(d):null;
}
export const today = (now=new Date()) => localDate(now);
export function addDays(dateStr,days){
 const base=localDate(dateStr);if(!base)return null;
 const d=new Date(base+'T12:00:00');d.setDate(d.getDate()+days);return localDate(d);
}
// 距下一个本地午夜的毫秒数（午夜刷新今日/逾期/往年今日用）。
export function msUntilMidnight(now=new Date()){
 const next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,0,50);
 return Math.max(50,next.getTime()-now.getTime());
}
export function toggleTodo(state,id,now=new Date()){
  const n=structuredClone(state),item=n.items.find(i=>i.id===id&&!i.deleted);
  if(!item||item.kind!=='todo')throw new Error('待办不存在');
  item.done=!item.done;
  if(!item.done){delete item.completedAt;return n;} // 取消完成清完成时间，再完成时重新记
  const iso=now.toISOString();
  item.completedAt=iso;
  if(!item.everCompleted){item.everCompleted=true;n.events.push({id:uid(),title:'完成：'+item.title,type:'todo',sourceId:id,date:iso});}
  // 重复任务：基准取 max(原日期, 今天)，逾期很久完成也不会生成一串过去的任务；
  // 已生成的下一次被删除（软删/彻底删）后，再完成可重新生成；下一次还在则不重复生成。
  if(item.repeat&&item.repeat!=='无'&&!n.items.some(i=>i.repeatParentId===id&&!i.deleted)){
    const base=[localDate(item.date),today(now)].filter(Boolean).sort().at(-1);
    const next={...item,id:uid(),done:false,date:addDays(base,item.repeat==='每周'?7:1),created:iso,repeatParentId:id};
    delete next.completedAt;delete next.subDone;delete next.everCompleted;n.items.push(next);
  }
  return n;
}
export function createState() {
  return {schema:1,items:[],projects:[],runs:[],reviews:[],events:[],relations:[],achievements:[],focus:[],favorites:[],toolLog:[],
    members:[{id:'codex',name:'Codex',color:'#a8cfac',path:'',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}},{id:'deepseek',name:'DeepSeek',color:'#9bb9f4',path:'',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}},{id:'workbuddy',name:'WorkBuddy',color:'#e7b8e7',path:'',capabilities:{launch:'unverified',input:'unverified',attachment:'unverified',result:'manual'}}],
    settings:{island:true,islandTheme:'hybrid',achievementSound:false,featuredAchievements:[],paletteOpens:0,accent:'default',petSkin:'default',universeBg:'carina',nav:'side',activeSpace:'personal',spacePages:{personal:'home',ai:'console'},view:'mixed',ratio:65,memory:'universe',reduced:false,pet:true,petColor:'#adcdff',retention:30,lastBackupAt:'',backupSnoozeUntil:'',onboarded:false,
    sync:{kind:'folder',dir:'',webdavUrl:'',webdavUser:'',auto:false,intervalMin:30,base:null,lastAt:'',lastStatus:'never',lastMessage:''},
    mcp:{servers:[],confirmPolicy:'write'},
    quickHotkey:'CommandOrControl+Shift+Space',
    notify:{enabled:true,todos:true,review:true,focus:true,quietStart:'22:00',quietEnd:'08:00'},
    notifiedKeys:[],widgets:['tasks','calendar','recent','focus','favorites'],hidden:[],sizes:{}}};
}
export function dispatchTask(state, sourceId, members, instruction) {
  const n=structuredClone(state), source=n.items.find(i=>i.id===sourceId&&!i.deleted);
  if(!source) throw new Error('找不到要交给 AI 的内容');
  const targets=[...new Set(members)];
  if(!targets.length || targets.some(id=>!n.members.some(m=>m.id===id))) throw new Error('请选择已配置的 AI');
  const group=uid(), now=new Date().toISOString();
  for(const memberId of targets) n.runs.push({id:uid(),group,sourceId,memberId,title:source.title,input:source.body||'',instruction:instruction||'请处理这份内容',attachments:source.path?[source.path]:[],status:'prepared',result:'',attempt:1,created:now});
  n.events.push({id:uid(),type:'dispatch',title:`交给 AI：${source.title}`,date:now,sourceId});
  return n;
}
export function reviewRun(state, runId, decision, comment) {
  const n=structuredClone(state), r=n.runs.find(r=>r.id===runId);
  if(!r || !r.result?.trim() || r.status!=='review') throw new Error('需要先回传结果并进入待审核');
  if(!['accepted','rework'].includes(decision)) throw new Error('审核决定无效');
  if(decision==='rework'&&!comment.trim()) throw new Error('请填写返工意见');
  const now=new Date().toISOString();
  r.status=decision;
  n.reviews.push({id:uid(),runId,decision,comment,date:now});
  n.events.push({id:uid(),title:`${decision==='accepted'?'审核通过':'要求返工'}：${r.title}`,type:'review',date:now,sourceId:r.sourceId});
  if(decision==='rework'){
    // 返工带上一版结果作上下文：手动复制与 API 自动执行走同一份 instruction，不从零重做。
    const prev=String(r.result||'').trim();
    const prevText=prev.length>8000?prev.slice(0,8000)+'\n…（上一版结果过长，已截断）':prev;
    const {usage,usageAt,...rest}=r;
    n.runs.push({...rest,id:uid(),parentId:r.id,status:'prepared',result:'',error:'',errorAt:'',flowbacks:[],
      previousResult:prev,instruction:r.instruction+'\n\n上一版结果（请在此基础上修改，不要从零开始）：\n'+prevText+'\n\n返工要求：'+comment,
      attempt:r.attempt+1,created:now});
  }
  return n;
}
export function validateState(value) {
  if(!value||value.schema!==1) throw new Error('备份版本不受支持');
  for(const k of ['items','projects','runs','reviews','events','relations','achievements','focus','favorites','members']) {
    if(!Array.isArray(value[k])||value[k].some(x=>!x||typeof x!=='object'||typeof x.id!=='string')) throw new Error('备份数据格式错误：'+k);
    if(new Set(value[k].map(x=>x.id)).size!==value[k].length) throw new Error('备份中有重复编号');
  }
  if(!value.settings||!Array.isArray(value.settings.widgets)||!Array.isArray(value.settings.hidden)) throw new Error('备份设置格式错误');
  for(const i of value.items) if(typeof i.title!=='string'||typeof i.kind!=='string') throw new Error('备份内容格式错误');
  return value;
}

// ---- AI 闭环：结果回流 / 员工成长 / 失败记录（纯函数，可单测） ----
export const FLOWBACK_MODES={note:'存为笔记',append:'追加到原文',replace:'替换原文',memory:'加入记忆',project:'归入项目'};
export function flowbackRun(state,runId,mode,options={}){
  const n=structuredClone(state),r=n.runs.find(r=>r.id===runId);
  if(!r||r.status!=='accepted'||!r.result?.trim())throw new Error('只有审核通过的结果才能回流');
  if(!FLOWBACK_MODES[mode])throw new Error('回流方式无效');
  r.flowbacks=r.flowbacks||[];
  if(r.flowbacks.some(f=>f.mode===mode&&!f.undone))throw new Error('已用这种方式回流过，可先撤销再重新回流');
  const source=n.items.find(i=>i.id===r.sourceId&&!i.deleted);
  const now=new Date().toISOString(),member=n.members.find(m=>m.id===r.memberId);
  const record={id:uid(),mode,date:now,undone:false};
  if(mode==='append'||mode==='replace'){
    if(!source)throw new Error('原文不存在，无法回写');
    record.itemId=source.id;record.prevBody=source.body||'';
    const suffix=(source.body?.trim()?'\n\n---\n':'')+`【${member?.name||'AI'} 结果 · ${today()}】\n`+r.result.trim();
    source.body=mode==='append'?(source.body||'')+suffix:r.result.trim();delete source.blocks; // body 已变，旧块作废，下次打开按 body 重新迁移，避免详情/导出仍显示旧内容
    source.updated=now;record.appliedBody=source.body;
  }else{
    let projectId=source?.projectId||'';
    if(mode==='project'){
      if(!options.projectId||!n.projects.some(p=>p.id===options.projectId))throw new Error('请选择要归入的项目');
      projectId=options.projectId;
    }
    const item={id:uid(),kind:'note',title:(options.title||r.title+' · AI 结果').slice(0,80),body:r.result.trim(),
      projectId,tags:'AI结果',date:today(),priority:'普通',subtasks:'',repeat:'无',
      memory:mode==='memory',created:now,updated:now,sourceRunId:r.id,sourceItemId:r.sourceId||'',memberId:r.memberId};
    n.items.push(item);record.itemId=item.id;
    if(source){const rel={id:uid(),from:source.id,to:item.id,label:'AI 结果'};n.relations.push(rel);record.relationId=rel.id;}
  }
  r.flowbacks.push(record);
  n.events.push({id:uid(),type:'flowback',title:`结果回流（${FLOWBACK_MODES[mode]}）：${r.title}`,date:now,sourceId:record.itemId});
  return n;
}
export function undoFlowback(state,runId,flowbackId){
  const n=structuredClone(state),r=n.runs.find(r=>r.id===runId);
  const record=r?.flowbacks?.find(f=>f.id===flowbackId&&!f.undone);
  if(!record)throw new Error('找不到可撤销的回流记录');
  const item=n.items.find(i=>i.id===record.itemId);
  if(record.mode==='append'||record.mode==='replace'){
    if(!item||item.deleted)throw new Error('原文不存在，无法撤销回写');
    if((item.body||'')!==record.appliedBody)throw new Error('原文在回流后已被修改，为避免覆盖新内容，请手动处理');
    item.body=record.prevBody;delete item.blocks;item.updated=new Date().toISOString();
  }else if(item&&!item.deleted){
    item.deleted=new Date().toISOString(); // 软删除，可在回收站恢复
  }
  if(record.relationId)n.relations=n.relations.filter(rel=>rel.id!==record.relationId);
  record.undone=true;record.undoneAt=new Date().toISOString();
  n.events.push({id:uid(),type:'flowback-undo',title:`撤销回流（${FLOWBACK_MODES[record.mode]}）：${r.title}`,date:record.undoneAt,sourceId:record.itemId});
  return n;
}
// 行级差异预览（LCS），供回写前确认；超长文本截断保护
export function diffPreview(before,after,limit=200){
  const a=String(before||'').split('\n'),b=String(after||'').split('\n');
  if(a.length>limit||b.length>limit)return[...a.slice(0,limit).map(text=>({type:'del',text})),...b.slice(0,limit).map(text=>({type:'add',text}))];
  const dp=Array.from({length:a.length+1},()=>new Array(b.length+1).fill(0));
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const out=[];let i=0,j=0;
  while(i<a.length&&j<b.length){
    if(a[i]===b[j]){out.push({type:'same',text:a[i]});i++;j++;}
    else if(dp[i+1][j]>=dp[i][j+1])out.push({type:'del',text:a[i++]});
    else out.push({type:'add',text:b[j++]});
  }
  while(i<a.length)out.push({type:'del',text:a[i++]});
  while(j<b.length)out.push({type:'add',text:b[j++]});
  return out;
}
export function writebackPreview(state,runId,mode){
  const r=state.runs.find(r=>r.id===runId),source=state.items.find(i=>i.id===r?.sourceId&&!i.deleted);
  if(!r||!source)return null;
  const member=state.members.find(m=>m.id===r.memberId);
  const suffix=(source.body?.trim()?'\n\n---\n':'')+`【${member?.name||'AI'} 结果 · ${today()}】\n`+(r.result||'').trim();
  const after=mode==='append'?(source.body||'')+suffix:(r.result||'').trim();
  return diffPreview(source.body||'',after);
}
const LEVEL_STEPS=[[0,'新手'],[10,'熟练'],[30,'骨干'],[60,'专家'],[100,'大师'],[160,'传奇']];
// 员工成长全部从现有 runs/reviews 派生，不新增存储
export function memberGrowth(state,memberId){
  const runs=(state.runs||[]).filter(r=>r.memberId===memberId);
  const reviewByRun=new Map((state.reviews||[]).map(rv=>[rv.runId,rv]));
  let accepted=0,rework=0,firstReviewed=0,firstAccepted=0;
  const strengthCount=new Map();
  for(const r of runs){
    const rv=reviewByRun.get(r.id);
    if(r.status==='accepted')accepted++;
    if(rv?.decision==='rework')rework++;
    if((r.attempt||1)===1&&rv){firstReviewed++;if(rv.decision==='accepted')firstAccepted++;}
    if(r.status==='accepted'){
      const src=(state.items||[]).find(i=>i.id===r.sourceId);
      for(const tag of String(src?.tags||'').split(/[\s,，]+/).filter(Boolean))strengthCount.set(tag,(strengthCount.get(tag)||0)+1);
      const proj=(state.projects||[]).find(p=>p.id===src?.projectId);
      if(proj)strengthCount.set(proj.title,(strengthCount.get(proj.title)||0)+1);
    }
  }
  const xp=Math.max(0,accepted*10+firstAccepted*5-rework*2);
  let level=1;LEVEL_STEPS.forEach(([need],idx)=>{if(xp>=need)level=idx+1;});
  const next=LEVEL_STEPS[level]||null;
  return {level,title:LEVEL_STEPS[level-1][1],xp,nextXp:next?next[0]:null,
    progress:next?Math.min(1,(xp-LEVEL_STEPS[level-1][0])/(next[0]-LEVEL_STEPS[level-1][0])):1,
    total:runs.length,accepted,rework,firstReviewed,firstAccepted,
    firstPassRate:firstReviewed?firstAccepted/firstReviewed:null,
    strengths:[...strengthCount.entries()].sort((x,y)=>y[1]-x[1]).slice(0,3).map(([t])=>t)};
}
export function setRunError(state,runId,error){
  const n=structuredClone(state),r=n.runs.find(r=>r.id===runId);
  if(!r)throw new Error('任务不存在');
  r.status='blocked';r.error=String(error||'执行失败');r.errorAt=new Date().toISOString();
  return n;
}

// ---- 回收站：彻底删除 / 清空 / 按保留天数启动清理，并清关系孤儿引用 ----
function cleanOrphans(n){
  const ids=new Set(n.items.map(i=>i.id));
  n.relations=(n.relations||[]).filter(r=>ids.has(r.from)&&ids.has(r.to));
  for(const i of n.items){
    if(i.repeatParentId&&!ids.has(i.repeatParentId))delete i.repeatParentId;
    if(i.sourceIdeaId&&!ids.has(i.sourceIdeaId))delete i.sourceIdeaId;
    if(i.sourceItemId&&!ids.has(i.sourceItemId))delete i.sourceItemId;
  }
  return n;
}
export function hardDeleteItem(state,id){
  const n=structuredClone(state),item=n.items.find(i=>i.id===id);
  if(!item)throw new Error('记录不存在');
  n.items=n.items.filter(i=>i.id!==id);
  return cleanOrphans(n);
}
export function emptyTrash(state){
  const n=structuredClone(state);
  n.items=n.items.filter(i=>!i.deleted);
  return cleanOrphans(n);
}
// retentionDays<=0 表示不自动清理；deleted 时间无法解析的保留（不误删）。
export function purgeTrash(state,retentionDays,now=new Date()){
  const days=Number(retentionDays);
  if(!Number.isFinite(days)||days<=0)return {state,purged:0};
  const cutoff=now.getTime()-days*86400000;
  const doomed=(state.items||[]).filter(i=>{
    if(!i.deleted)return false;
    const t=new Date(i.deleted).getTime();
    return Number.isFinite(t)&&t<cutoff;
  });
  if(!doomed.length)return {state,purged:0};
  const n=structuredClone(state),ids=new Set(doomed.map(i=>i.id));
  n.items=n.items.filter(i=>!ids.has(i.id));
  return {state:cleanOrphans(n),purged:doomed.length};
}

// ---- 备份提醒与轮转 ----
export function backupDue(lastBackupAt,now=new Date(),days=7){
  if(!lastBackupAt)return true;
  const t=new Date(lastBackupAt).getTime();
  if(!Number.isFinite(t))return true;
  return now.getTime()-t>days*86400000;
}
// 快照列表轮转：按时间新→旧保留最近 keep 份，返回 {keep,drop}。
export function rotateSnapshots(list,keep=5){
  const sorted=[...(list||[])].sort((a,b)=>String(b.at||b.name||'').localeCompare(String(a.at||a.name||'')));
  return {keep:sorted.slice(0,keep),drop:sorted.slice(keep)};
}

// ---- AI token 用量：归一化 / 累计 / 粗估 / 错误分类（两端共用同一口径） ----
export function normalizeUsage(usage){
  if(!usage||typeof usage!=='object')return null;
  const num=v=>Number.isFinite(Number(v))&&Number(v)>=0?Math.round(Number(v)):null;
  const prompt=num(usage.promptTokens??usage.prompt_tokens??usage.input_tokens);
  const completion=num(usage.completionTokens??usage.completion_tokens??usage.output_tokens);
  let total=num(usage.totalTokens??usage.total_tokens);
  if(total==null&&prompt!=null&&completion!=null)total=prompt+completion;
  if(prompt==null&&completion==null&&total==null)return null;
  return {promptTokens:prompt,completionTokens:completion,totalTokens:total};
}
export function memberUsageTotals(state,memberId){
  let runs=0,prompt=0,completion=0,total=0,has=false;
  for(const r of state?.runs||[]){
    if(r.memberId!==memberId)continue;
    const u=normalizeUsage(r.usage);if(!u)continue;
    has=true;runs++;
    prompt+=u.promptTokens||0;completion+=u.completionTokens||0;total+=u.totalTokens||0;
  }
  return has?{runs,promptTokens:prompt,completionTokens:completion,totalTokens:total}:null;
}
export function formatTokens(n){
  if(n==null||!Number.isFinite(Number(n)))return '—';
  const v=Math.round(Number(n));
  return v>=10000?(v/10000).toFixed(1).replace(/\.0$/,'')+' 万':String(v);
}
// 粗估：中文约 0.6 token/字，其余约 1/4；只用于交给 AI 前提示，不作计费依据。
export function estimateTokens(text){
  const s=String(text||'');if(!s)return 0;
  let cjk=0;for(const ch of s)if(ch>='一'&&ch<='鿿')cjk++;
  return Math.max(1,Math.ceil(cjk*0.6+(s.length-cjk)/4));
}
export const AI_LIMITS={instruction:20000,input:500000,estimateWarn:60000};
export function checkAiPayload(instruction,input){
  if(String(instruction||'').length>AI_LIMITS.instruction)return '任务说明过长（上限 '+AI_LIMITS.instruction+' 字），请精简后再交给 AI';
  if(String(input||'').length>AI_LIMITS.input)return '内容过长（上限 '+AI_LIMITS.input+' 字），请拆分后再交给 AI';
  return '';
}
export function classifyApiError(raw){
  const msg=String(raw?.message||raw||'');
  const status=Number(msg.match(/API 返回 (\d{3})/)?.[1]||0);
  if(/超时|timeout|abort/i.test(msg))return '请求超时（120 秒）：服务响应太慢，可稍后重试或换模型';
  if(status===401||status===403)return '鉴权失败（'+status+'）：API Key 无效或无权限，请在设置里检查 Key';
  if(status===404)return '接口不存在（404）：请检查 Base URL 与模型名是否正确';
  if(status===429)return '请求太频繁或额度不足（429）：稍等一会儿再重试，或检查账户额度';
  if(status>=500)return '服务商暂时故障（'+status+'）：稍后重试';
  if(status>=400)return '请求被拒绝（'+status+'）：'+msg.replace(/^API 返回 \d{3}：?/,'').slice(0,120);
  if(/failed to fetch|network|load failed|offline|ERR_/i.test(msg))return '网络连不上：请检查网络连接后重试（内容已保留）';
  if(/重定向/.test(msg))return msg;
  return msg||'API 请求失败';
}
