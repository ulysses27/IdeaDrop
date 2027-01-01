// BlockNote 块编辑器（懒加载 chunk，不进主包）：块拖拽/斜杠菜单/待办块/标题/列表/引用/代码块。
// 数据双写由调用方负责：onChange 同时回传块 JSON 与 Markdown 纯文本（body）。
import {useCreateBlockNote} from '@blocknote/react';
import {BlockNoteView} from '@blocknote/mantine';
import {zh} from '@blocknote/core/locales';
import '@blocknote/mantine/style.css';
import {normalizeBlocks,blocksToMarkdown} from '../blocks/blocks.mjs';

export default function BlockEditor({initialBlocks,onChange,editable=true}:{
  initialBlocks:any[],onChange:(blocks:any[],markdown:string)=>void,editable?:boolean,
}){
  const editor=useCreateBlockNote({
    initialContent:(initialBlocks?.length?initialBlocks:[{type:'paragraph',content:[]}]) as any,
    dictionary:{...zh,placeholders:Object.fromEntries(Object.keys((zh as any).placeholders||{}).map(k=>[k,'']))} as any,
  });
  return <div className="block-editor" data-testid="block-editor">
    <BlockNoteView editor={editor} editable={editable} theme="light"
      onChange={()=>{
        const blocks=normalizeBlocks(editor.document as any[]);
        onChange(blocks,blocksToMarkdown(blocks));
      }}/>
  </div>;
}
