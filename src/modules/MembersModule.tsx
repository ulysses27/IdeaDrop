import {ArrowUpRight} from 'lucide-react';
import {isApiReady} from '../aiClient';
import {memberGrowth,memberUsageTotals,formatTokens} from '../domain.mjs';
// LobeHub 工牌感成员卡：头像 / 角色 / 在线状态 / 技能标签（只借卡片结构，配色保留 IdeaDrop）
// 成长数据（等级/一次通过率/擅长标签）由 memberGrowth 从 runs/reviews 派生
export const memberRole=(m:any)=>m.role||({codex:'代码与工程',deepseek:'分析与推理',workbuddy:'日常协作'} as any)[m.id]||'AI 员工';
export const memberSkills=(m:any)=>m.skills?.length?m.skills:({codex:['写代码','改项目','跑测试'],deepseek:['长文分析','方案推演'],workbuddy:['整理','总结','跟进']} as any)[m.id]||['待配置技能'];
export const memberStatus=(m:any)=>isApiReady(m)?{label:'API 已接通',cls:'online'}:m.path?{label:'桌面应用已配置',cls:'ready'}:{label:'待配置',cls:'idle'};
export function MemberBadge({member,growth,usage}:{member:any,growth?:any,usage?:any}){
 const status=memberStatus(member);
 const strengths=growth?.strengths?.length?growth.strengths:memberSkills(member);
 return <div className="member-badge">
  <span className="member-avatar" style={{'--pet-color':member.color} as React.CSSProperties}><i/><i/><em className={'member-presence '+status.cls}/></span>
  <div className="member-badge-main"><strong>{member.name}{growth&&<span className="member-level" title={`经验 ${growth.xp}${growth.nextXp?' / '+growth.nextXp:''}`}>Lv.{growth.level} {growth.title}</span>}</strong><small>{memberRole(member)} · {status.label}</small>
  {growth&&<span className="member-growth"><span className="member-growth-bar"><i style={{transform:'scaleX('+Math.max(0,Math.min(1,growth.progress))+')'}}/></span><small>{growth.firstPassRate==null?(growth.accepted||growth.rework?'一次通过率待统计':'暂无审核记录'):`一次通过率 ${Math.round(growth.firstPassRate*100)}%（${growth.firstAccepted}/${growth.firstReviewed}）`} · 通过 {growth.accepted} · 返工 {growth.rework}</small></span>}
  <span className="member-skills">{strengths.map((s:string)=><em key={s} title={growth?.strengths?.length?'擅长（由通过任务的标签/项目派生）':undefined}>{s}</em>)}</span>
  {usage&&<small className="member-usage" title={`输入 ${usage.promptTokens} · 输出 ${usage.completionTokens}（${usage.runs} 次 API 执行）`}>累计 token {formatTokens(usage.totalTokens)}（{usage.runs} 次）</small>}</div>
 </div>;
}
export default function MembersModule({members,runs,reviews,items,projects,onLaunch,onExpand}:{members:any[],runs?:any[],reviews?:any[],items?:any[],projects?:any[],onLaunch:(id:string)=>void,onExpand:()=>void}){
 const state={runs:runs||[],reviews:reviews||[],items:items||[],projects:projects||[]};
 return <div className="members-module"><p>AI 员工工牌</p>{members.map(m=><div className="module-member" key={m.id}><MemberBadge member={m} growth={memberGrowth(state,m.id)} usage={memberUsageTotals(state,m.id)}/><button className="icon" aria-label={'打开 '+m.name} onClick={()=>onLaunch(m.id)}><ArrowUpRight size={15}/></button></div>)}<button className="subtle" onClick={onExpand}>打开原生应用 <ArrowUpRight size={13}/></button>{members.some(m=>!m.api?.baseUrl?.trim())&&<p className="module-hint">未配置 API，手动复制交接</p>}</div>;
}
