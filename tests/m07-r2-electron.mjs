import {m07R2PreviewPlugin} from '../scripts/m07-r2-preview-plugin.mjs';
import {_electron as electron} from 'playwright';
import {createServer} from 'vite';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {prepareRuntime} from '../scripts/prepare-electron-runtime.mjs';
import {exerciseM07} from './m07-production-ui.mjs';
const dir=resolve('test-results/m07-r2/electron'),profile=await mkdtemp(join(tmpdir(),'ideadrop-m07-r2-'));
await mkdir(dir,{recursive:true});let app,server;const report={status:'进行中',profile,checks:0};
try{
 server=await createServer({configFile:resolve('vite.config.ts'),plugins:[m07R2PreviewPlugin()],cacheDir:join(profile,'vite-cache'),server:{host:'127.0.0.1',port:0,open:false}});await server.listen();
 const url='http://127.0.0.1:'+server.httpServer.address().port+'/',runtime=await prepareRuntime(),env={...process.env,IDEADROP_TEST_DATA:profile,IDEADROP_DEV_URL:url};delete env.ELECTRON_RUN_AS_NODE;
 app=await electron.launch({executablePath:runtime.executablePath,args:['--user-data-dir='+profile,resolve('.')],env,timeout:25000});const p=await app.firstWindow();await p.getByRole('heading',{name:'给想法一个落脚点。',exact:true}).waitFor();
 const info=await app.evaluate(async({app,BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];if(!w.isVisible())await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('实际窗口未显示')),6000);w.once('show',()=>{clearTimeout(timer);resolve();});});return {visible:w.isVisible(),profile:app.getPath('userData'),preferences:w.webContents.getLastWebPreferences(),electron:process.versions.electron};});
 assert.equal(info.profile,profile);assert.ok(info.visible);assert.ok(info.preferences.sandbox&&info.preferences.contextIsolation&&!info.preferences.nodeIntegration);assert.ok((await p.title()).includes('R2待验收'));report.checks+=4;report.window=info;report.url=url;report.isolatedR2=true;
 await p.emulateMedia({reducedMotion:'reduce'});await p.setViewportSize({width:1440,height:1000});report.production=await exerciseM07(p,dir,{maskOpacity:.32});report.checks+=report.production.passed;report.status='通过';console.log('PASS M07 R2隔离真实Electron窗口：'+report.checks+'项检查（含18项生产交互）');
}catch(error){report.status='失败';report.error=String(error);console.error(String(error));process.exitCode=1;}
finally{
 // 本任务不测关闭确认框：测试结束只退出自己创建的隔离实例，不计正常关闭/重开通过。
 if(app){await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});report.cleanup='主动退出隔离测试实例；未测试正常关闭/重开';}
 await server?.close();await writeFile(join(dir,'result.json'),JSON.stringify(report,null,2));
}
