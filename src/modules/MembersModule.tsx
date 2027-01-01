import {ArrowUpRight} from 'lucide-react';
import {isApiReady} from '../aiClient';
// LobeHub 工牌感成员卡：头像 / 角色 / 在线状态 / 技能标签（只借卡片结构，配色保留 IdeaDrop）
export const memberRole=(m:any)=>m.role||({codex:'代码与工程',deepseek:'分析与推理',workbuddy:'日常协作'} as any)[m.id]||'AI 员工';
export const memberSkills=(m:any)=>m.skills?.length?m.skills:({codex:['写代码','改项目','跑测试'],deepseek:['长文分析','方案推演'],workbuddy:['整理','总结','跟进']} as any)[m.id]||['待配置技能'];
export const memberStatus=(m:any)=>isApiReady(m)?{label:'API 已接通',cls:'online'}:m.path?{label:'桌面应用已配置',cls:'ready'}:{label:'待配置',cls:'idle'};
export function MemberBadge({member}:{member:any}){
 const status=memberStatus(member);
 return <div className="member-badge">
  <span className="member-avatar" style={{'--pet-color':member.color} as React.CSSProperties}><i/><i/><em className={'member-presence '+status.cls}/></span>
  <div className="member-badge-main"><strong>{member.name}</strong><small>{memberRole(member)} · {status.label}</small>
  <span className="member-skills">{memberSkills(member).map((s:string)=><em key={s}>{s}</em>)}</span></div>
 </div>;
}
export default function MembersModule({members,onLaunch,onExpand}:{members:any[],onLaunch:(id:string)=>void,onExpand:()=>void}){
 return <div className="members-module"><p>AI 员工工牌</p>{members.map(m=><div className="module-member" key={m.id}><MemberBadge member={m}/><button className="icon" aria-label={'打开 '+m.name} onClick={()=>onLaunch(m.id)}><ArrowUpRight size={15}/></button></div>)}<button className="subtle" onClick={onExpand}>展开 AI 窗口 <ArrowUpRight size={13}/></button><p className="module-hint">在设置里为员工配置 API 后，投放任务可自动执行并回填结果；未配置时走手动复制。</p></div>;
}
