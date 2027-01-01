// 数据自由包：Markdown / CSV 导出纯逻辑（浏览器与桌面共用）。
// 导出内容绝不含 API Key / 同步密码：只读条目、项目、AI 结果的业务字段，
// 并对疑似密钥字段做最后一道剔除（与 security.sanitizeStateSecrets 同口径的字段名规则）。
import {blocksToMarkdown,isValidBlocks} from '../blocks/blocks.mjs';
import {localDate} from '../domain.mjs';

export const KIND_LABEL={idea:'想法',note:'笔记',todo:'待办',file:'素材'};
const SECRET_FIELD=/^(api[-_]?key|apikey|authorization|password|passwd|secret|access[-_]?token|refresh[-_]?token|token)$/i;
export function stripSecretsDeep(value){
  if(!value||typeof value!=='object')return value;
  if(Array.isArray(value))return value.map(stripSecretsDeep);
  const out={};
  for(const [k,v] of Object.entries(value))if(!SECRET_FIELD.test(k))out[k]=stripSecretsDeep(v);
  return out;
}
export const splitTags=tags=>String(tags||'').split(/[\s,，、]+/).map(t=>t.trim()).filter(Boolean);
const yamlValue=v=>{
  const s=String(v??'');
  return /[:#\[\]{}'",\n]|^\s|\s$/.test(s)?JSON.stringify(s):s;
};
function frontmatter(fields){
  const lines=['---'];
  for(const [k,v] of Object.entries(fields)){
    if(v===undefined||v===null||v==='')continue;
    if(Array.isArray(v)){if(v.length)lines.push(k+': ['+v.map(yamlValue).join(', ')+']');}
    else lines.push(k+': '+yamlValue(v));
  }
  lines.push('---','');
  return lines.join('\n');
}
export function itemBodyMarkdown(item){
  if(isValidBlocks(item?.blocks)){
    const md=blocksToMarkdown(item.blocks);
    if(md)return md;
  }
  return String(item?.body||'').trim();
}
export function itemToMarkdown(item,{projectName=''}={}){
  const tags=splitTags(item.tags);
  const head=frontmatter({
    title:item.title||'未命名',type:KIND_LABEL[item.kind]||item.kind||'记录',id:item.id,
    date:item.date||localDate(item.created)||'',created:item.created||'',updated:item.updated||'',
    project:projectName||'',tags,
    ...(item.kind==='todo'?{done:!!item.done,priority:item.priority||'',repeat:item.repeat||''}:{}),
    ...(item.memory?{memory:true}:{}),
    source:'IdeaDrop',
  });
  const parts=[head,'# '+(item.title||'未命名'),''];
  const body=itemBodyMarkdown(item);
  if(body)parts.push(body,'');
  const subs=String(item.subtasks||'').split('\n').map(s=>s.trim()).filter(Boolean);
  if(subs.length){
    parts.push('## 子任务','');
    subs.forEach((s,idx)=>parts.push(`- [${item.subDone?.[idx]?'x':' '}] ${s}`));
    parts.push('');
  }
  if(item.path)parts.push('> 关联文件：`'+item.path+'`','');
  return parts.join('\n').trimEnd()+'\n';
}
export function projectToMarkdown(project,items=[]){
  const head=frontmatter({title:project.title||'未命名项目',type:'项目',id:project.id,
    date:project.date||localDate(project.created)||'',created:project.created||'',source:'IdeaDrop'});
  const parts=[head,'# '+(project.title||'未命名项目'),''];
  if(project.body?.trim())parts.push(project.body.trim(),'');
  const mine=items.filter(i=>i.projectId===project.id&&!i.deleted);
  if(mine.length){
    parts.push('## 项目内记录','');
    for(const i of mine)parts.push(`- [${KIND_LABEL[i.kind]||i.kind}] ${i.title}${i.date?'（'+i.date+'）':''}`);
    parts.push('');
  }
  return parts.join('\n').trimEnd()+'\n';
}
export function runToMarkdown(run,{memberName=''}={}){
  const head=frontmatter({title:run.title||'AI 任务',type:'AI 任务结果',id:run.id,
    status:run.status||'',member:memberName||run.memberId||'',created:run.created||'',source:'IdeaDrop'});
  const parts=[head,'# '+(run.title||'AI 任务'),''];
  if(run.instruction)parts.push('## 任务说明','',String(run.instruction).trim(),'');
  if(run.result)parts.push('## 结果','',String(run.result).trim(),'');
  return parts.join('\n').trimEnd()+'\n';
}
export function sanitizeFilename(name,fallback='未命名'){
  const clean=String(name||'').replace(/[\\/:*?"<>|\0-\x1f]/g,' ').replace(/\s+/g,' ').trim().replace(/^\.+|\.+$/g,'');
  const out=(clean||fallback).slice(0,80);
  // Windows 保留设备名（CON/PRN/AUX/NUL/COM1-9/LPT1-9）作文件名会写入失败。
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(out)?out+'_':out;
}
function uniqueName(used,name){
  if(!used.has(name)){used.add(name);return name;}
  const dot=name.lastIndexOf('.'),stem=dot>0?name.slice(0,dot):name,ext=dot>0?name.slice(dot):'';
  let n=2;while(used.has(`${stem} (${n})${ext}`))n++;
  const out=`${stem} (${n})${ext}`;used.add(out);return out;
}
export function singleItemFile(item,opts={}){
  return {name:sanitizeFilename(item.title)+'.md',content:itemToMarkdown(item,opts)};
}
// 批量导出包：按类型分文件夹的 Markdown + CSV 表格 + 说明。返回 [{path,content}]。
export function exportBundle(state){
  const clean=stripSecretsDeep(state||{});
  const items=(clean.items||[]).filter(i=>!i.deleted);
  const projects=clean.projects||[];
  const projectName=id=>projects.find(p=>p.id===id)?.title||'';
  const files=[],used=new Set();
  const add=(path,content)=>files.push({path:uniqueName(used,path),content});
  for(const item of items){
    const folder=item.kind==='todo'?'待办':item.kind==='idea'?'想法':item.kind==='file'?'素材':'笔记';
    add(`${folder}/${sanitizeFilename(item.title)}.md`,itemToMarkdown(item,{projectName:projectName(item.projectId)}));
  }
  for(const p of projects)add(`项目/${sanitizeFilename(p.title)}.md`,projectToMarkdown(p,items));
  const memberName=id=>(clean.members||[]).find(m=>m.id===id)?.name||id;
  for(const run of (clean.runs||[]).filter(r=>r.result?.trim()))
    add(`AI结果/${sanitizeFilename(run.title)}.md`,runToMarkdown(run,{memberName:memberName(run.memberId)}));
  add('待办.csv',todosToCsv(items));
  add('全部条目.csv',itemsToCsv(items,projectName));
  add('导出说明.md',frontmatter({title:'IdeaDrop 数据导出',exportedAt:new Date().toISOString(),source:'IdeaDrop'})
    +`# IdeaDrop 数据导出\n\n- 条目 ${items.length} 条，项目 ${projects.length} 个。\n- Markdown 文件带 frontmatter（标题/类型/日期/标签），可直接导入 Obsidian 等工具。\n- 本导出不含 API Key 与同步密码。完整恢复请使用工作台的 JSON 备份。\n`);
  return files;
}
// 批量合并为单个 Markdown（浏览器单文件下载用）。
export function bundleToSingleMarkdown(state){
  return exportBundle(state).filter(f=>f.path.endsWith('.md'))
    .map(f=>`<!-- ${f.path} -->\n\n${f.content}`).join('\n---\n\n');
}
const csvCell=v=>{
  let s=String(v??'');
  // 公式注入：以 = + - @ 或制表/回车开头的单元格在 Excel/Sheets 打开会被当公式执行，前置单引号中和。
  if(/^[=+\-@\t\r]/.test(s))s="'"+s;
  return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
};
const toCsv=(header,rows)=>'\uFEFF'+[header,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
export function todosToCsv(items){
  const rows=(items||[]).filter(i=>i.kind==='todo'&&!i.deleted).map(i=>[
    i.title,i.done?'已完成':'未完成',i.date||'',i.priority||'',i.repeat||'',
    splitTags(i.tags).join(' '),String(i.subtasks||'').split('\n').filter(Boolean).join('；'),
    i.completedAt||'',localDate(i.created)||'',i.id]);
  return toCsv(['标题','状态','日期','优先级','重复','标签','子任务','完成时间','创建时间','编号'],rows);
}
export function itemsToCsv(items,projectName=()=>'' ){
  const rows=(items||[]).filter(i=>!i.deleted).map(i=>[
    KIND_LABEL[i.kind]||i.kind,i.title,i.date||localDate(i.created)||'',projectName(i.projectId),
    splitTags(i.tags).join(' '),itemBodyMarkdown(i).replace(/\n+/g,' ').slice(0,500),
    i.memory?'是':'',i.updated||'',i.id]);
  return toCsv(['类型','标题','日期','项目','标签','正文摘要','加入记忆','更新时间','编号'],rows);
}
