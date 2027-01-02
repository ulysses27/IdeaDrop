// 块文档纯逻辑：旧纯文本 body <-> BlockNote 块 JSON <-> Markdown。
// 双写策略：item.blocks 存块 JSON（新字段），item.body 始终保留 Markdown 形态的纯文本，
// 旧版本/搜索/导出读 body 不丢内容；详情阅读按 blocks 渲染，无 blocks 时按 body 段落渲染。
const inline = text => (text ? [{type:'text', text:String(text), styles:{}}] : []);
export function inlineText(content){
  if(typeof content==='string')return content;
  if(!Array.isArray(content))return '';
  return content.map(c=>{
    if(typeof c==='string')return c;
    const text=c?.text??c?.content?.map?.(x=>x.text||'').join('')??'';
    return c?.href&&text?`[${text}](${c.href})`:text;
  }).join('');
}
// Markdown 形态纯文本 -> 块（标题/待办/列表/引用/代码块/段落），旧笔记迁移用。
export function textToBlocks(text){
  const lines=String(text||'').replace(/\r\n?/g,'\n').split('\n');
  const blocks=[];let i=0;
  while(i<lines.length){
    const line=lines[i];
    if(/^```/.test(line)){
      const lang=line.slice(3).trim();const buf=[];i++;
      while(i<lines.length&&!/^```/.test(lines[i]))buf.push(lines[i++]);
      i++;blocks.push({type:'codeBlock',props:lang?{language:lang}:{},content:inline(buf.join('\n'))});continue;
    }
    if(!line.trim()){i++;continue;}
    let m;
    if((m=line.match(/^(#{1,3})\s+(.*)$/)))blocks.push({type:'heading',props:{level:m[1].length},content:inline(m[2])});
    else if((m=line.match(/^\s*[-*]\s+\[( |x|X)\]\s*(.*)$/)))blocks.push({type:'checkListItem',props:{checked:m[1].toLowerCase()==='x'},content:inline(m[2])});
    else if((m=line.match(/^\s*[-*]\s+(.*)$/)))blocks.push({type:'bulletListItem',content:inline(m[1])});
    else if((m=line.match(/^\s*\d+[.)]\s+(.*)$/)))blocks.push({type:'numberedListItem',content:inline(m[1])});
    else if((m=line.match(/^>\s?(.*)$/)))blocks.push({type:'quote',content:inline(m[1])});
    else blocks.push({type:'paragraph',content:inline(line)});
    i++;
  }
  return blocks.length?blocks:[{type:'paragraph',content:[]}];
}
export function isValidBlocks(blocks){
  return Array.isArray(blocks)&&blocks.length>0&&blocks.every(b=>b&&typeof b.type==='string');
}
// 条目当前块：有合法 blocks 用它，否则从旧 body 迁移生成（不回写，由编辑保存时双写落盘）。
export function ensureBlocks(item){
  if(isValidBlocks(item?.blocks))return item.blocks;
  return textToBlocks(item?.body||'');
}
// 媒体/结构块（重新设计 7）：详情正确渲染，导出不支持时给占位说明+原文件引用，不静默丢。
export const MEDIA_BLOCK_LABEL={image:'图片',video:'视频',audio:'音频',file:'文件'};
export function blockFileName(block){
  const url=String(block?.props?.url||'');
  const name=String(block?.props?.name||block?.props?.caption||'').trim();
  if(name)return name;
  const tail=url.split(/[?#]/)[0].split('/').filter(Boolean).pop();
  try{return tail?decodeURIComponent(tail):'未命名';}catch{return tail||'未命名';}
}
export function tableRows(block){
  const rows=block?.content?.type==='tableContent'?block.content.rows:(Array.isArray(block?.content)?block.content:[]);
  return (rows||[]).map(r=>(r?.cells||[]).map(cell=>inlineText(Array.isArray(cell)?cell:cell?.content).replace(/\|/g,'\\|').replace(/\n+/g,' ')));
}
export function blockExportPlaceholder(block){
  const label=MEDIA_BLOCK_LABEL[block?.type];
  if(label){
    const url=String(block?.props?.url||'');
    return `[${label}块：${blockFileName(block)}，导出为附件链接]`+(url?`\n原文件：${url}`:'');
  }
  if(block?.type==='divider')return '---';
  const text=inlineText(block?.content);
  return `[不支持的块：${block?.type||'未知'}，内容已保留在原数据中]`+(text?`\n${text}`:'');
}
const KNOWN_BLOCKS=new Set(['paragraph','heading','checkListItem','bulletListItem','numberedListItem','toggleListItem','quote','codeBlock','table','image','video','audio','file','divider']);
function blockLine(block,depth=0){
  const text=inlineText(block?.content);
  const pad='  '.repeat(depth);
  switch(block?.type){
    case 'heading':return '#'.repeat(Math.min(3,Math.max(1,block.props?.level||1)))+' '+text;
    case 'checkListItem':return `${pad}- [${block.props?.checked?'x':' '}] ${text}`;
    case 'bulletListItem':return `${pad}- ${text}`;
    case 'numberedListItem':return `${pad}1. ${text}`;
    case 'quote':return '> '+text;
    case 'codeBlock':return '```'+(block.props?.language||'')+'\n'+text+'\n```';
    case 'toggleListItem':return `${pad}- ${text}`;
    case 'table':{
      const rows=tableRows(block).filter(r=>r.length);
      if(!rows.length)return blockExportPlaceholder(block);
      const width=Math.max(...rows.map(r=>r.length));
      const norm=rows.map(r=>[...r,...Array(width-r.length).fill('')]);
      return [norm[0],Array(width).fill('---'),...norm.slice(1)]
        .map(r=>'| '+r.join(' | ')+' |').join('\n');
    }
    case 'paragraph':return text;
    default:return blockExportPlaceholder(block);
  }
}
export function blocksToMarkdown(blocks){
  if(!isValidBlocks(blocks))return '';
  const out=[];
  const walk=(list,depth)=>{for(const b of list||[]){out.push(blockLine(b,depth));if(b.children?.length)walk(b.children,depth+1);}};
  walk(blocks,0);
  // 连续空段落收敛为单个空行，首尾去空
  return out.join('\n').replace(/\n{3,}/g,'\n\n').trim();
}
// body 双写形态与 Markdown 导出共用同一转换，保证导出不丢内容。
export const blocksToPlainText=blocksToMarkdown;
// 保存时归一化编辑器文档：只保留可序列化字段，避免把编辑器内部状态写进数据。
export function normalizeBlocks(blocks){
  if(!Array.isArray(blocks))return [];
  const clean=list=>list.filter(b=>b&&typeof b.type==='string').map(b=>{
    const out={type:b.type};
    if(b.props&&typeof b.props==='object'){
      const props={};
      for(const [k,v] of Object.entries(b.props))if(['string','number','boolean'].includes(typeof v))props[k]=v;
      if(Object.keys(props).length)out.props=props;
    }
    if(Array.isArray(b.content))out.content=b.content.filter(c=>c&&typeof c==='object').map(c=>{
      // 链接内联：{type:'link',href,content:[text]} 展平保留文字与 href（仅 http(s)），否则保存即丢字。
      if(c.type==='link'){
        const text=inlineText(c.content);
        const href=/^https?:\/\//i.test(String(c.href||''))?String(c.href):'';
        return {type:'text',text,styles:{},...(href?{href}:{})};
      }
      return {type:c.type||'text',text:String(c.text??''),styles:(c.styles&&typeof c.styles==='object')?c.styles:{}};
    });
    else if(typeof b.content==='string')out.content=inline(b.content);
    else if(b.content?.type==='tableContent'){
      // 表格块保留结构（重新设计 7）：详情渲染真表格，导出 Markdown 表格，不再展平消失。
      out.type='table';
      out.content={type:'tableContent',rows:(b.content.rows||[]).map(r=>({cells:(r.cells||[]).map(cell=>{
        const c=Array.isArray(cell)?cell:(cell?.content||[]);
        return c.filter(x=>x&&typeof x==='object').map(x=>({type:x.type||'text',text:String(x.text??''),styles:(x.styles&&typeof x.styles==='object')?x.styles:{}}));
      })}))};
    }
    if(Array.isArray(b.children)&&b.children.length)out.children=clean(b.children);
    return out;
  });
  return clean(blocks);
}
