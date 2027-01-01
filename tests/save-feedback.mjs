import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'ideadrop-save-'));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.')],executablePath:process.env.IDEADROP_PACKAGED_EXECUTABLE,env});
try{
 const page=await app.firstWindow();page.setDefaultTimeout(10000);
 await page.getByRole('heading',{name:'给想法一个落脚点。'}).waitFor();{const ob=page.getByRole('button',{name:'不再显示',exact:true});if(await ob.count())await ob.click();} /* 第一阶段新手引导：先关闭再走流程 */
 // 使用真实文件系统错误验证失败反馈，不替换应用保存函数。
 await mkdir(join(dir,'workbench.json.tmp'));
 await page.locator('header').getByRole('button',{name:'随手记',exact:true}).click();
 await page.getByLabel('标题',{exact:true}).fill('保存故障保留输入');const originalDialog=await page.getByRole('dialog').elementHandle();
 await page.getByRole('button',{name:'保存内容',exact:true}).click();
 await page.locator('.modal').getByRole('button',{name:'重试保存',exact:true}).waitFor();
 await page.waitForFunction(()=>!document.querySelector('[data-morph-phase="closing"]'));assert.equal(await page.evaluate(el=>el===document.querySelector('[role=dialog]'),originalDialog),true,'保存失败不能替换当前形变面板');assert.equal(await page.getByLabel('标题',{exact:true}).inputValue(),'保存故障保留输入');
 assert.equal(await page.getByRole('button',{name:'保存成功',exact:true}).count(),0);
 await rm(join(dir,'workbench.json.tmp'),{recursive:true});
 await page.locator('.modal').getByRole('button',{name:'重试保存',exact:true}).click();
 await page.getByRole('button',{name:'保存成功',exact:true}).waitFor();
 await page.locator('.modal').waitFor({state:'hidden'});
 const data=JSON.parse(await readFile(join(dir,'workbench.json'),'utf8'));
 assert.equal(data.items.length,1,'失败重试不得产生重复记录');
 assert.equal(data.items[0].title,'保存故障保留输入');
 await page.getByRole('navigation').getByRole('button',{name:'项目',exact:true}).click();await page.getByRole('button',{name:'创建项目',exact:true}).click();await page.getByLabel('项目名称',{exact:true}).fill('失败后重试的项目');await mkdir(join(dir,'workbench.json.tmp'));await page.getByRole('button',{name:'保存项目',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.error-banner')?.textContent.includes('保存失败'));assert.equal(await page.getByLabel('项目名称',{exact:true}).inputValue(),'失败后重试的项目');await rm(join(dir,'workbench.json.tmp'),{recursive:true});await page.getByRole('button',{name:'保存项目',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});const retryData=JSON.parse(await readFile(join(dir,'workbench.json'),'utf8'));assert.equal(retryData.projects.length,1,'项目保存失败后重试不能重复创建');
 console.log('PASS: 真实磁盘保存失败保留输入、不显示假成功，重试成功对勾且只保存一条。');
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
