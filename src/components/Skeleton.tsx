/* 审计第四批 #38：骨架/加载态规范。
   首屏、记忆空间、块编辑器 Suspense 共用：灰块占位 + 微光扫过（reduced-motion 静止），
   尺寸贴近真实内容，加载完成不跳版。 */
export default function Skeleton({variant='rows',label='正在加载'}:{variant?:'rows'|'scene'|'editor'|'shell';label?:string}){
 if(variant==='scene')return <div className="skeleton skeleton-scene" role="status" aria-label={label}>
  <span className="sk sk-orbit"/><span className="sk sk-line sk-w40"/><span className="sk sk-line sk-w25"/>
 </div>;
 if(variant==='shell')return <div className="skeleton skeleton-shell" role="status" aria-label={label}>
  <div className="sk-side"><span className="sk sk-logo"/>{[0,1,2,3,4,5].map(i=><span key={i} className="sk sk-nav"/>)}</div>
  <div className="sk-main"><span className="sk sk-title"/><span className="sk sk-line sk-w60"/>
   <div className="sk-cards">{[0,1,2,3].map(i=><span key={i} className="sk sk-card"/>)}</div></div>
 </div>;
 if(variant==='editor')return <div className="skeleton skeleton-editor" role="status" aria-label={label}>
  <span className="sk-editor-hint">写下这一刻的想法…</span>
  {[92,78].map((w,i)=><span key={i} className="sk sk-line" style={{width:w+'%'}}/>)}
 </div>;
 return <div className={'skeleton skeleton-'+variant} role="status" aria-label={label}>
  {[92,100,78,88,64].map((w,i)=><span key={i} className="sk sk-line" style={{width:w+'%'}}/>)}
 </div>;
}
