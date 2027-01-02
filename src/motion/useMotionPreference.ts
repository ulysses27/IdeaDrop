import {useEffect,useState} from 'react';

// reduced-motion 统一口径（审计第一批 #27）：reduced = 应用内设置 || 系统偏好。
// 调用方传入应用设置（boolean）时按统一口径；不传（动效台预览，内部不开发）保持原样，
// 预览不被系统偏好强制降级。
export function useSystemReducedMotion(){
 const [system,setSystem]=useState(()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'
  ?window.matchMedia('(prefers-reduced-motion: reduce)').matches:false);
 useEffect(()=>{
  if(typeof window==='undefined'||typeof window.matchMedia!=='function')return;
  const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
  const onChange=()=>setSystem(mq.matches);
  onChange();
  mq.addEventListener?.('change',onChange);
  return ()=>mq.removeEventListener?.('change',onChange);
 },[]);
 return system;
}
export function useMotionPreference(applicationReduced?:boolean){
 const system=useSystemReducedMotion();
 if(applicationReduced===undefined)return false;
 return applicationReduced||system;
}
