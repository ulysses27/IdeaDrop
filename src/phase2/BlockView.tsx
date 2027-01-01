// 详情阅读渲染：与块编辑器同一数据模型（blocks JSON），语义化 HTML 呈现，不加载 BlockNote。
import React from 'react';
import {inlineText} from '../blocks/blocks.mjs';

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
    default:
      return <><p className="block-paragraph"><Inline content={block.content}/></p>{children}</>;
  }
}
export default function BlockView({blocks}:{blocks:any[]}){
  if(!blocks?.length)return <p className="body-text">还没有详细说明。</p>;
  return <div className="block-view" data-testid="block-view">
    {blocks.map((b:any,i:number)=><Block key={i} block={b}/>)}
  </div>;
}
