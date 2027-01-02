// 详情阅读渲染：与块编辑器同一数据模型（blocks JSON），语义化 HTML 呈现，不加载 BlockNote。
// 重新设计 7：图片/表格正确渲染；视频/音频/文件/未知块给虚线占位说明+原文件引用，不静默消失。
import React from 'react';
import {inlineText,tableRows,blockFileName,MEDIA_BLOCK_LABEL} from '../blocks/blocks.mjs';

function Inline({content}:{content:any}){
  if(typeof content==='string')return <>{content}</>;
  if(!Array.isArray(content))return null;
  return <>{content.map((c:any,idx:number)=>{
    let node:React.ReactNode=String(c?.text??'');
    const styles=c?.styles||{};
    if(styles.code)node=<code>{node}</code>;
    if(styles.bold)node=<strong>{node}</strong>;
    if(styles.italic)node=<em>{node}</em>;
    if(styles.strike)node=<s>{node}</s>;
    if(styles.underline)node=<u>{node}</u>;
    if(c?.href&&/^https?:\/\//i.test(c.href))node=<a href={c.href} target="_blank" rel="noreferrer">{node}</a>;
    return <React.Fragment key={idx}>{node}</React.Fragment>;
  })}</>;
}
const safeMediaUrl=(url:string)=>/^(https?:\/\/|data:image\/|blob:)/i.test(url||'');
function MediaPlaceholder({block}:{block:any}){
  const label=(MEDIA_BLOCK_LABEL as any)[block.type]||'媒体';
  const url=String(block.props?.url||'');
  return <div className="block-media-placeholder" data-block-type={block.type}>
    <strong>[{label}块：{blockFileName(block)}]</strong>
    {url&&<small>原文件：{/^https?:\/\//i.test(url)
      ?<a href={url} target="_blank" rel="noreferrer">{url}</a>:url}</small>}
  </div>;
}
function Block({block}:{block:any}){
  const children=block.children?.length
    ?<div className="block-children">{block.children.map((b:any,i:number)=><Block key={i} block={b}/>)}</div>:null;
  switch(block.type){
    case 'heading':{
      const level=Math.min(3,Math.max(1,block.props?.level||1));
      const Tag=('h'+(level+1)) as any;
      return <><Tag className="block-heading"><Inline content={block.content}/></Tag>{children}</>;
    }
    case 'checkListItem':
      return <><label className="block-check"><input type="checkbox" checked={!!block.props?.checked} readOnly/>
        <span className={block.props?.checked?'done':''}><Inline content={block.content}/></span></label>{children}</>;
    case 'bulletListItem':case 'toggleListItem':
      return <><div className="block-bullet">• <Inline content={block.content}/></div>{children}</>;
    case 'numberedListItem':
      return <><div className="block-bullet"><Inline content={block.content}/></div>{children}</>;
    case 'quote':
      return <><blockquote className="block-quote"><Inline content={block.content}/></blockquote>{children}</>;
    case 'codeBlock':
      return <><pre className="block-code"><code>{inlineText(block.content)}</code></pre>{children}</>;
    case 'divider':
      return <><hr className="block-divider"/>{children}</>;
    case 'image':{
      const url=String(block.props?.url||'');
      return <>{safeMediaUrl(url)
        ?<figure className="block-image"><img src={url} alt={blockFileName(block)} loading="lazy"/>
          {block.props?.caption&&<figcaption>{block.props.caption}</figcaption>}</figure>
        :<MediaPlaceholder block={block}/>}{children}</>;
    }
    case 'video':case 'audio':case 'file':
      return <><MediaPlaceholder block={block}/>{children}</>;
    case 'table':{
      const rows=tableRows(block).filter((r:string[])=>r.length);
      if(!rows.length)return <><div className="block-media-placeholder"><strong>[表格块：空表格]</strong></div>{children}</>;
      const [head,...body]=rows;
      return <><div className="block-table-wrap"><table className="block-table">
        <thead><tr>{head.map((c:string,i:number)=><th key={i}>{c}</th>)}</tr></thead>
        <tbody>{body.map((r:string[],i:number)=><tr key={i}>{r.map((c:string,j:number)=><td key={j}>{c}</td>)}</tr>)}</tbody>
      </table></div>{children}</>;
    }
    case 'paragraph':
      return <><p className="block-paragraph"><Inline content={block.content}/></p>{children}</>;
    default:
      return <><div className="block-media-placeholder" data-block-type={block.type}>
        <strong>[不支持的块：{block.type}，内容已保留在原数据中]</strong>
        {inlineText(block.content)&&<small>{inlineText(block.content)}</small>}
      </div>{children}</>;
  }
}
export default function BlockView({blocks}:{blocks:any[]}){
  if(!blocks?.length)return <p className="body-text">还没有详细说明。</p>;
  return <div className="block-view" data-testid="block-view">
    {blocks.map((b:any,i:number)=><Block key={i} block={b}/>)}
  </div>;
}
