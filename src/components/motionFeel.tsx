import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {animate,motion,useReducedMotion} from 'framer-motion';
import {DUR,EASE} from '../motion.tokens';

// Top5 第3组「动效手感」共享件：数字滚动、完成勾选描边。
// reduced 同时尊重应用内设置与系统 prefers-reduced-motion。
export function useFeelReduced(applicationReduced=false){
  const system=useReducedMotion();
  return applicationReduced||!!system;
}
// 应用级 reduced 上下文（#27）：App 把统一口径（设置 || 系统）注入，
// AnimatedNumber 等无 prop 组件也跟随，不再只看系统偏好。
export const ReducedMotionContext=createContext(false);
export function ReducedMotionProvider({reduced,children}:{reduced:boolean,children:ReactNode}){
  return <ReducedMotionContext.Provider value={reduced}>{children}</ReducedMotionContext.Provider>;
}

// 数字滚动：值变化时从旧值滚到新值（tabular-nums 防抖宽）；reduced 时直接落值。
export function AnimatedNumber({value,suffix='',className}:{value:number,suffix?:string,className?:string}){
  const reduced=useFeelReduced(useContext(ReducedMotionContext));
  const [shown,setShown]=useState(value);
  const prev=useRef(value);
  useEffect(()=>{
    const from=prev.current,to=value;
    prev.current=value;
    if(reduced||from===to){setShown(to);return;}
    const controls=animate(from,to,{
      duration:Math.min(DUR.xl,DUR.base+Math.abs(to-from)*.04),
      ease:[...EASE.out],
      onUpdate:v=>setShown(Math.round(v)),
    });
    return()=>controls.stop();
  },[value,reduced]);
  return <span className={'animated-number'+(className?' '+className:'')}>{shown}{suffix}</span>;
}

// 完成勾选描边：pathLength 描画出对勾，取消时反向收起。
export function CheckMark({checked,reduced}:{checked:boolean,reduced?:boolean}){
  const feelReduced=useFeelReduced(!!reduced);
  return <svg className="check-mark" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
    <motion.path d="M4.5 12.8 9.6 17.8 19.5 6.4" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"
      initial={false}
      animate={{pathLength:checked?1:0,opacity:checked?1:0}}
      transition={feelReduced?{duration:0}:{pathLength:{duration:DUR.base,ease:[...EASE.inOut]},opacity:{duration:DUR.instant}}}/>
  </svg>;
}
