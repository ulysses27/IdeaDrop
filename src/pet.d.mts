export const PET_IDLE_MS:number;
export function petState(opts?:any):{state:string,bang:boolean,animate:boolean};
export function petFocusFraction(remaining:number,durationSec:number):number;
export function isPetIdle(lastActivity:number,now:number,threshold?:number):boolean;
