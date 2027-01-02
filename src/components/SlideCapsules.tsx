import {useLayoutEffect,useRef,useState,type ReactNode} from 'react';

/* 审计第四批 #30：胶囊/页签滑动指示器。
   选中底色由一块绝对定位的指示器承载，切换时以 transform 滑动到目标按钮，
   按钮本身不再换底色/字重，整排宽度不跳。横排与竖排（设置子导航）共用，
   窄屏子导航转横排时按实测位置自动适配。reduced-motion 下 CSS 关过渡。 */
export default function SlideCapsules({className='',activeKey,role,ariaLabel,children}:{
 className?:string;activeKey:string;role?:string;ariaLabel?:string;children:ReactNode;
}){
 const root=useRef<HTMLDivElement>(null);
 const [box,setBox]=useState<{x:number,y:number,w:number,h:number}|null>(null);
 useLayoutEffect(()=>{
  const el=root.current;if(!el)return;
  const measure=()=>{
   const btn=el.querySelector<HTMLElement>('button.active');
   if(!btn){setBox(null);return;}
   const next={x:btn.offsetLeft,y:btn.offsetTop,w:btn.offsetWidth,h:btn.offsetHeight};
   setBox(old=>old&&old.x===next.x&&old.y===next.y&&old.w===next.w&&old.h===next.h?old:next);
  };
  measure();
  const ro=new ResizeObserver(measure);ro.observe(el);
  el.querySelectorAll('button').forEach(b=>ro.observe(b));
  return ()=>ro.disconnect();
 },[activeKey,children]);
 return <div ref={root} className={'slide-capsules '+className} role={role} aria-label={ariaLabel}>
  {box&&<span className="slide-indicator" aria-hidden="true"
   style={{transform:`translate(${box.x}px,${box.y}px)`,width:box.w,height:box.h}}/>}
  {children}
 </div>;
}
