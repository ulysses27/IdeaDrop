import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {emptyV2} from '../src/motion-lab/modelV2.ts';
import {registerProjectCatalog} from '../src/motion-lab/catalogOperations.ts';
import {connect2DProject} from '../src/motion-lab/designOperations.ts';
import {createScheme} from '../src/motion-lab/schemeOperations.ts';
import {default2D} from '../src/motion-lab/motion2D.ts';
import {v2Key} from '../src/motion-lab/repositoryV2.ts';
let data=connect2DProject(registerProjectCatalog(emptyV2()),'project:M03');const d=data.definitions.find(d=>d.id===data.projects.find(p=>p.id==='project:M03').definitionId),params=default2D();params.transition.delayMs=150;params.from.x=-21.125;params.to.shadow=13.25;
data=createScheme(data,{kind:'project',id:'project:M03'},d.id,'新界面隔离验证',params);data=createScheme(data,{kind:'project',id:'project:M01'},'definition:M01-v2','隔离R4参数',{mode:'physics',stiffness:98,damping:70,restDelta:1});
const browser=await chromium.launch({channel:'msedge',headless:true}),context=await browser.newContext({viewport:{width:1480,height:1080},reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']}),p=await context.newPage();p.setDefaultTimeout(6500);let checks=0;const check=(v,m)=>{assert.ok(v,m);checks++;},dir='test-results/e01-final-integration',base='http://127.0.0.1:5177/motion-lab.html',route=(id,s)=>base+'#'+new URLSearchParams({view:'design',kind:'project',id,scheme:s});await mkdir(dir,{recursive:true});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
try{
 await p.goto(base);await p.evaluate(({key,data})=>localStorage.setItem(key,JSON.stringify(data)),{key:v2Key,data});await p.goto(route('project:M03',data.schemes[0].id));await p.reload();const g=p.getByRole('main',{name:'二维动效设计'});
 await g.getByLabel('起点X（px）',{exact:true}).waitFor();check(await g.getByRole('button',{name:'基础设置',exact:true}).getAttribute('aria-pressed')==='true','默认基础页');
 check(await g.getByLabel('延迟（ms）',{exact:true}).inputValue()==='150','基础提供真实延迟');check(await g.getByLabel('终点透明度',{exact:true}).isVisible(),'基础提供最终透明度');
 await g.getByLabel('起点X（px）',{exact:true}).fill('-35.125');await g.getByLabel('终点透明度',{exact:true}).fill('.8');
 const picker=g.getByRole('group',{name:'动画曲线选择'});await picker.getByRole('button',{name:'弹簧',exact:true}).click();
 check(await g.getByLabel('二维运动模式',{exact:true}).inputValue()==='spring','弹簧卡片切换真实计算方式');check(await picker.getByRole('button',{name:'弹簧',exact:true}).getAttribute('aria-pressed')==='true','弹簧选中态真实');
 await g.getByRole('button',{name:'复制当前参数',exact:true}).click();let copy=JSON.parse(await p.evaluate(()=>navigator.clipboard.readText()));check(copy.parameters.transition.mode==='spring'&&!('ease'in copy.parameters.transition),'没有贝塞尔冒充弹簧');check(copy.parameters.from.x===-35.125&&copy.parameters.to.opacity===.8&&copy.parameters.transition.delayMs===150&&copy.parameters.to.shadow===13.25,'模式切换保留位置/透明度/延迟/高级属性');
 await g.getByRole('button',{name:'高级设置',exact:true}).click();await g.getByLabel('二维阻尼',{exact:true}).fill('35');await g.getByRole('button',{name:'基础设置',exact:true}).click();check(await g.getByLabel('二维阻尼',{exact:true}).count()===0,'物理精细参数归入高级');
 await g.getByRole('button',{name:'保存二维新版本',exact:true}).click();await g.getByText('已保存二维版本 R2',{exact:true}).waitFor();await p.reload();check(await picker.getByRole('button',{name:'弹簧',exact:true}).getAttribute('aria-pressed')==='true','刷新恢复真实弹簧');
 await picker.screenshot({path:dir+'/curves-after.png',animations:'disabled'});
 await picker.getByRole('button',{name:'自定义',exact:true}).click();check(await g.getByRole('button',{name:'高级设置',exact:true}).getAttribute('aria-pressed')==='true','自定义进入高级');await g.getByLabel('Bezier y1',{exact:true}).fill('1.2');await g.getByRole('button',{name:'基础设置',exact:true}).click();check(await g.getByLabel('起点X（px）',{exact:true}).inputValue()==='-35.125','基础高级双向保留参数');
 const range=g.getByLabel('起点X（px）滑块',{exact:true});check(await range.evaluate(el=>getComputedStyle(el).getPropertyValue('--lab-thumb').trim())==='#fff','滑块按钮白色');check(await g.evaluate(el=>getComputedStyle(el).getPropertyValue('--lab-accent').trim())==='#2563eb','统一蓝色辅助色');
 await g.locator('.g2d-controls').evaluate(el=>{el.scrollTop=0;});await g.locator('.g2d-controls').screenshot({path:dir+'/panel-after.png',animations:'disabled'});await p.screenshot({path:dir+'/workbench-after.png',animations:'disabled'});
 await p.setViewportSize({width:390,height:844});check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'窄屏不溢出');await picker.screenshot({path:dir+'/curves-mobile.png',animations:'disabled'});
 await p.goto(route('project:M01',data.schemes[1].id));await p.reload();const m=p.getByRole('main',{name:'独立动效设计'});await m.getByRole('button',{name:'高级设置',exact:true}).waitFor();check(await m.getByLabel('弹簧刚度',{exact:true}).count()===0,'M01基础用手感预设，专业参数在高级');await m.getByRole('button',{name:'高级设置',exact:true}).click();check(await m.getByLabel('弹簧刚度',{exact:true}).inputValue()==='98'&&await m.getByLabel('停止位移阈值',{exact:true}).inputValue()==='1','高级完整物理参数不变');await m.getByRole('button',{name:'基础设置',exact:true}).click();await m.getByRole('button',{name:'复制当前参数',exact:true}).click();copy=JSON.parse(await p.evaluate(()=>navigator.clipboard.readText()));check(copy.parameters.stiffness===98&&copy.parameters.damping===70&&copy.parameters.restDelta===1,'隐藏物理参数仍完整复制');check(errors.length===0,errors.join('\n'));console.log(`PASS E01黑白蓝与真实弹簧：${checks}项断言。`);
}finally{await browser.close();}
