// BlockNote 块编辑器（懒加载 chunk，不进主包）：块拖拽/斜杠菜单/待办块/标题/列表/引用/代码块。
// 数据双写由调用方负责：onChange 同时回传块 JSON 与 Markdown 纯文本（body）。
// 重新设计 7：斜杠插入菜单按「基础 / 媒体与结构」分组，找得到图片/表格/代码。
import {useCreateBlockNote,SuggestionMenuController,getDefaultReactSlashMenuItems} from '@blocknote/react';
import {BlockNoteView} from '@blocknote/mantine';
import {zh} from '@blocknote/core/locales';
import '@blocknote/mantine/style.css';
import {normalizeBlocks,blocksToMarkdown} from '../blocks/blocks.mjs';

const MEDIA_KEYS=new Set(['image','video','audio','file','table','code_block','divider','emoji']);
export const slashGroupOf=(key:string)=>MEDIA_KEYS.has(key)?'媒体与结构':'基础';

export default function BlockEditor({initialBlocks,onChange,editable=true,theme='light'}:{
  initialBlocks:any[],onChange:(blocks:any[],markdown:string)=>void,editable?:boolean,theme?:string,
}){
  const editor=useCreateBlockNote({
    initialContent:(initialBlocks?.length?initialBlocks:[{type:'paragraph',content:[]}]) as any,
    dictionary:{...zh,placeholders:{...(zh as any).placeholders,default:'写下这一刻的想法…（输入 / 插入块）',heading:'标题'}} as any,
  });
  return <div className="block-editor" data-testid="block-editor">
    <BlockNoteView editor={editor} editable={editable} theme={theme==='dark'?'dark':'light'} slashMenu={false}
      onChange={()=>{
        const blocks=normalizeBlocks(editor.document as any[]);
        onChange(blocks,blocksToMarkdown(blocks));
      }}>
      <SuggestionMenuController triggerCharacter="/"
        getItems={async(query:string)=>{
          const items=getDefaultReactSlashMenuItems(editor as any)
            .map((item:any)=>({...item,group:slashGroupOf(item.key)}));
          const q=query.trim().toLowerCase();
          const filtered=q?items.filter((item:any)=>
            [item.title,item.subtext,...(item.aliases||[])].join(' ').toLowerCase().includes(q)):items;
          return [...filtered.filter((i:any)=>i.group==='基础'),
                  ...filtered.filter((i:any)=>i.group!=='基础')];
        }}/>
    </BlockNoteView>
  </div>;
}
