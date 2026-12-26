import {_electron as electron} from 'playwright';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
const dir=await mkdtemp(join(tmpdir(),'ideadrop-palette-')),env={...process.env,IDEADROP_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:[resolve('.')],env});
try{await app.firstWindow();const opened=app.waitForEvent('window');await app.evaluate(async({BrowserWindow},path)=>{const w=new BrowserWindow({width:1600,height:1100,show:false,webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}});await w.loadFile(path);},resolve('design/dark-palette-options.html'));const page=await opened;await page.screenshot({path:'design/dark-palette-options.png',fullPage:true});console.log('已生成四套深色配色对比图。');}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
