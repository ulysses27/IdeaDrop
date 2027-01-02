import React from 'react';
import {createRoot} from 'react-dom/client';
import './platform';
import './motion.tokens'; // 审计第四批：词表变量注入（主窗/灵动岛/速记窗同源）

// ?island=1 灵动岛小窗；?quick=1 全局速记小窗。两者都只加载各自 UI，不加载整个工作台。
const params=new URLSearchParams(location.search);
if(params.has('island')){
  import('./island/Island').then(({default:Island})=>{
    createRoot(document.getElementById('root')!).render(<React.StrictMode><Island/></React.StrictMode>);
  });
}else if(params.has('quick')){
  (async()=>{
    await import('./style.css');await import('./phase2.css');
    const {default:QuickCapture}=await import('./phase2/QuickCapture');
    const desktop=(window as any).desktop;
    createRoot(document.getElementById('root')!).render(<React.StrictMode>
      <QuickCapture standalone
        onSave={async(kind,title)=>{await desktop.quick.capture({kind,title});}}
        onClose={()=>desktop.quick.close()}/>
    </React.StrictMode>);
  })();
}else{
  // CSS 顺序即层叠顺序（覆盖层最后），故顺序加载而非并行
  (async()=>{
    await import('./style.css');await import('./modular.css');await import('./visual.css');
    await import('./improvements.css');await import('./motion-feel.css');await import('./phase1.css');
    await import('./phase2.css');await import('./polish8.css');await import('./polish9.css');await import('./polish10.css');await import('./polish11.css');await import('./nav-fix.css');await import('./audit-batch2.css');await import('./audit-batch3.css');await import('./audit-batch4.css');await import('./board-status.css');await import('./home-b1.css');await import('./workspace-bcde.css');await import('./edit-layout-fix.css');await import('./small-features-fix.css');await import('./cd-landing.css');await import('./c3-edit-scope.css');await import('./pet-actions.css');await import('./half-finished-fix.css');await import('./redesign-landing.css');await import('./icon-centering.css');await import('./focus-a.css');await import('./redesign-121718.css');await import('./redesign-192325.css');await import('./walkthrough-fix.css');await import('./mixed-view.css');
    const {default:App}=await import('./App');
    const {default:ErrorBoundary}=await import('./components/ErrorBoundary');
    createRoot(document.getElementById('root')!).render(<React.StrictMode><ErrorBoundary><App/></ErrorBoundary></React.StrictMode>);
  })();
}
