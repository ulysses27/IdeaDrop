// polish11 日历最终版截图验收：xvfb-run -a node scripts/polish11-verify.mjs [pass1|pass2]
import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createState,today,addDays} from '../src/domain.mjs';
const pass=process.argv[2]||'pass1';
const shots=resolve('../ideadrop-review/polish11');await mkdir(shots,{recursive:true});
const dir=await mkdtemp(join(tmpdir(),'ideadrop-p11-'));
const s=createState(),now=new Date().toISOString();
s.settings.onboarded=true;s.settings.lastBackupAt=now;s.settings.island=false;if(process.env.P11_THEME)s.settings.theme=process.env.P11_THEME;s.settings.pet=false;
s.items.push(
 {id:'t1',kind:'todo',title:'交季度报告',body:'',tags:'工作',date:today(),priority:'重要',subtasks:'',repeat:'无',done:false,created:now,updated:now},
 {id:'t2',kind:'todo',title:'剪完分镜',body:'',tags:'',date:addDays(today(),2),priority:'普通',subtasks:'',repeat:'无',done:false,created:now,updated:now},
 {id:'n1',kind:'note',title:'复盘笔记',body:'正文',tags:'复盘',date:addDays(today(),5),memory:true,created:now,updated:now},
);
s.focus.push({id:'f1',taskId:'t1',date:now,seconds:1500});
await writeFile(join(dir,'workbench.json'),JSON.stringify(s,null,2));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.'),'--enable-unsafe-swiftshader','--use-angle=swiftshader'],env});
const page=await app.firstWindow();page.setDefaultTimeout(20000);
page.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));
const shot=async n=>{await page.screenshot({path:join(shots,n)});console.log('SHOT',n);};
try{
 await page.getByRole('button',{name:'随手记',exact:true}).first().waitFor();
 await page.waitForTimeout(1200);
 await shot(`${pass}-01-home.png`);
 // 计算样式断言（首页月历）
 const cs=await page.evaluate(()=>{
  const cal=document.querySelector('.glass-calendar'),sel=document.querySelector('.gc-selected'),
   sub=document.querySelector('.gc-sub'),meta=document.querySelector('.gc-meta'),td=document.querySelector('.gc-today');
  const g=e=>e?getComputedStyle(e):null;
  return {panelBg:g(cal)?.backgroundColor,panelRadius:g(cal)?.borderRadius,backdrop:g(cal)?.backdropFilter,
   selBg:sel?g(sel).backgroundColor:null,selColor:sel?g(sel).color:null,selShadow:sel?g(sel).boxShadow:null,
   subColor:g(sub)?.color,metaColor:g(meta)?.color,todayShadow:td?g(td).boxShadow:null,
   todayWeight:td?g(td).fontWeight:null,subText:sub?.textContent,
   nativeDate:document.querySelectorAll('input[type="date"]').length};
 });
 console.log('STYLES',JSON.stringify(cs));
 // 日历页
 await page.getByRole('button',{name:/日历与时间线/}).first().click();
 await page.waitForTimeout(1800);
 await shot(`${pass}-02-calendar-page.png`);
 // 切月滑动后回本月
 await page.getByRole('button',{name:'下个月'}).first().click();await page.waitForTimeout(600);
 await page.getByRole('button',{name:'上个月'}).first().click();await page.waitForTimeout(600);
 // 随手记日期选择器展开
 await page.getByRole('button',{name:'随手记',exact:true}).first().click();
 await page.waitForTimeout(800);
 const trig=page.getByRole('button',{name:'日期',exact:true}).first();
 await trig.click();await page.waitForTimeout(900);await page.locator('.gdp-pop').waitFor({state:'visible'});
 for(let i=0;i<6;i++){await page.waitForTimeout(500);await page.mouse.move(600+i*10,400);
  console.log('POPANIM',i,await page.evaluate(()=>{const p=document.querySelector('.gdp-pop');return p?getComputedStyle(p).opacity+' '+p.getAnimations().map(a=>a.playState+':'+Math.round(a.currentTime||0)).join(','):'gone';}));}
 console.log('POPRECT',JSON.stringify(await page.evaluate(()=>{const p=document.querySelector('.gdp-pop');if(!p)return null;const r=p.getBoundingClientRect(),cs=getComputedStyle(p);return{rect:[r.x,r.y,r.width,r.height],opacity:cs.opacity,z:cs.zIndex,transform:cs.transform,display:cs.display,visibility:cs.visibility};})));
 await shot(`${pass}-03-picker-open.png`);
 const pop=await page.evaluate(()=>{const p=document.querySelector('.gdp-pop .glass-calendar');
  return p?{bg:getComputedStyle(p).backgroundColor,backdrop:getComputedStyle(p).backdropFilter,
   sel:document.querySelector('.gdp-pop .gc-selected')?.getAttribute('data-date')}:null;});
 console.log('POP',JSON.stringify(pop));
 // Esc 只关日历不关弹窗
 await page.keyboard.press('Escape');await page.waitForTimeout(500);
 console.log('ESC popGone=',await page.evaluate(()=>!document.querySelector('.gdp-pop')),
  'modalStill=',await page.evaluate(()=>!!document.querySelector('.modal,.capture-modal,[role="dialog"]')));
 // 重开选 +3 天
 await trig.click();await page.waitForTimeout(700);
 const target=addDays(today(),3);
 await page.locator(`.gdp-pop .gc-day[data-date="${target}"]`).click();await page.waitForTimeout(600);
 console.log('PICK triggerText=',(await trig.textContent())?.trim(),'target=',target);
 await shot(`${pass}-04-picker-picked.png`);
 await page.keyboard.press('Escape');await page.waitForTimeout(600);
 // 记忆空间日期区间
 await page.getByRole('button',{name:/记忆空间/}).first().click();await page.waitForTimeout(1500);
 const memTrig=page.getByRole('button',{name:'记忆开始日期'}).first();
 if(await memTrig.count()){await memTrig.click();await page.waitForTimeout(900);await shot(`${pass}-05-memory-range.png`);
  await page.keyboard.press('Escape');await page.waitForTimeout(400);}
 console.log('DONE',pass);
}catch(e){console.log('FAIL',String(e.message||e).slice(0,400));await shot(`${pass}-fail.png`).catch(()=>{});}
await Promise.race([app.close().catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);process.exit(0);
