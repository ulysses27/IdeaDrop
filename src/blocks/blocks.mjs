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
    default:return text;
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
      // 表格块不在双写模型内：展平为段落文本保留内容，避免保存后整表消失。
      const rows=(b.content.rows||[]).map(r=>(r.cells||[]).map(cell=>inlineText(Array.isArray(cell)?cell:cell?.content)).join(' | '));
      out.type='paragraph';out.content=inline(rows.join('\n'));
    }
    if(Array.isArray(b.children)&&b.children.length)out.children=clean(b.children);
    return out;
  });
  return clean(blocks);
}
