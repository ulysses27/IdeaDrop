import {_electron as electron} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdtemp} from 'node:fs/promises';
import {join,resolve,extname,sep} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const root=resolve('dist'),dir=await mkdtemp(join(tmpdir(),'ideadrop-browser-'));
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css'};res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(resolveListen=>server.listen(0,'127.0.0.1',resolveListen));
const env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.')],executablePath:process.env.IDEADROP_PACKAGED_EXECUTABLE,env});
try{
 await app.firstWindow();const opened=app.waitForEvent('window');
 await app.evaluate(async({BrowserWindow},url)=>{const win=new BrowserWindow({width:1440,height:960,show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});await win.loadURL(url);},'http://127.0.0.1:'+server.address().port);
 const page=await opened;page.setDefaultTimeout(10000);await page.locator('h1').waitFor();{const ob=page.getByRole('button',{name:'不再显示',exact:true});if(await ob.count())await ob.click();} /* 第一阶段新手引导：先关闭再走流程 */assert.match(await page.evaluate(()=>window.desktop.dataPath()),/浏览器/);
 await page.locator('header').getByRole('button',{name:'随手记',exact:true}).click();await page.getByLabel('标题',{exact:true}).fill('浏览器离线记录');await page.getByRole('button',{name:'保存内容',exact:true}).click();await page.locator('.modal').waitFor({state:'hidden'});
 await page.reload();await page.getByRole('button',{name:'浏览器离线记录',exact:true}).waitFor();
 await page.context().setOffline(true);await page.getByRole('group',{name:'切换工作空间'}).getByRole('button',{name:'AI 工作区',exact:true}).click();assert.equal(await page.locator('.bento-card').count(),6);await page.getByLabel('DeepSeek 模块草稿').fill('纯浏览器中的草稿');
 console.log('PASS: 无原生桥的浏览器界面、本地存储重载恢复、断网切换和模块操作。');
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await new Promise(resolveClose=>server.close(resolveClose));}
