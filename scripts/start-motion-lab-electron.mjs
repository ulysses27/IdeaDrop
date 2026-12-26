import {createServer} from 'vite';
import {spawn} from 'node:child_process';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepareRuntime} from './prepare-electron-runtime.mjs';
// 本地开发工作台入口；原生产 npm start、业务窗口与原数据路径不变。
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');let server,child;
try{
 const runtime=await prepareRuntime(),profile=join(process.env.LOCALAPPDATA,'IdeaDropMotionLab','profile');
 server=await createServer({root,configFile:join(root,'vite.config.ts'),server:{host:'127.0.0.1',port:5187,strictPort:true,open:false}});await server.listen();
 const env={...process.env,IDEADROP_TEST_DATA:profile,IDEADROP_DEV_URL:'http://127.0.0.1:5187/motion-lab.html'};delete env.ELECTRON_RUN_AS_NODE;
 child=spawn(runtime.executablePath,['--user-data-dir='+profile,root],{cwd:root,env,stdio:'inherit',windowsHide:false});console.log('动效窗口运行包：'+runtime.executablePath);console.log('独立数据目录：'+profile);
 const exit=await new Promise((done,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>done({code,signal}));});process.exitCode=exit.code??1;
}catch(error){console.error('动效窗口启动失败：'+String(error));process.exitCode=1;}finally{await server?.close();}
