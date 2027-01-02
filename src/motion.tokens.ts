// 审计第四批动效词表（唯一来源）：4 缓动 + 5 时长。
// CSS 变量（--ease-* / --dur-*）与 JS 常量（EASE / DUR）同源于此文件，
// 存量硬编码时长/缓动一律收敛到词表；弹性变体只保留 spring 一档。
export const EASE={
 out:[.22,1,.36,1],        // 入场/展开：快起慢收
 inOut:[.45,0,.2,1],       // 位移/形变/退场：两端收
 spring:[.34,1.4,.4,1],    // 弹性：胶囊指示器、按压回弹（六种旧变体收敛为此）
 linear:[0,0,1,1],         // spinner/进度/倒计时：匀速
} as const;
export const DUR={
 instant:.12, // 按压、勾选描边、微反馈
 fast:.18,    // hover、tooltip/peek、退场、菜单关闭
 base:.28,    // 切页交叉淡化、胶囊滑动、内容过渡、菜单打开
 slow:.42,    // 弹窗开合、侧栏、进度条
 xl:.56,      // 形变弹窗、抽屉、大面积展开
} as const;
export type EaseName=keyof typeof EASE;
export type DurName=keyof typeof DUR;
export const easeCss=(name:EaseName)=>'cubic-bezier('+EASE[name].join(',')+')';

export const motionTokens={
 ease:{...EASE,sidebar:EASE.inOut},
 dur:DUR,
 hold:{mouse:320,touch:400,tolerance:8},
 spring:{shift:{type:'spring',stiffness:300,damping:34,restDelta:.5},settle:{type:'spring',stiffness:260,damping:28},follow:{type:'spring',stiffness:520,damping:42,mass:.7}},
 // 旧语义名保留为词表别名，值全部落在 5 档时长内，不再新增档位。
 timing:{shift:DUR.base,ghost:DUR.fast,reject:DUR.base,tooltip:DUR.fast,tooltipDelay:260,sidebar:DUR.slow,labelIn:DUR.base,labelOut:DUR.fast,labelDelay:.08,drawer:DUR.xl,hover:DUR.fast,press:DUR.instant,space:DUR.slow,content:DUR.base,navigateOut:DUR.fast,dialog:DUR.slow,morph:DUR.xl,settle:DUR.slow,menu:DUR.base,save:DUR.slow,persist:400},
 geometry:{expanded:240,collapsed:64,row:180,gap:16,edge:80,maxScroll:12},
 opacity:{other:.55,target:.25,ghost:.6},
} as const;
if(typeof document!=='undefined'){
 const style=document.documentElement.style;
 for(const [name,value]of Object.entries(EASE))style.setProperty('--ease-'+name,easeCss(name as EaseName));
 for(const [name,value]of Object.entries(DUR))style.setProperty('--dur-'+name,String(value)+'s');
 for(const [name,value]of Object.entries(motionTokens.timing))if(name!=='persist'&&name!=='tooltipDelay')style.setProperty('--motion-'+name,String(value)+'s');
 style.setProperty('--sidebar-ease',easeCss('inOut'));
 style.setProperty('--motion-ease',easeCss('inOut'));
}
