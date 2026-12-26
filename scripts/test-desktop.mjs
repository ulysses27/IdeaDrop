import {spawn} from 'node:child_process';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
for(const name of ['desktop','spaces','save-feedback','modular','browser','visual-polish','memory','memory-render','morph','motion-continuity']){
 await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[join(root,'tests',name+'.mjs')],{cwd:root,env:process.env,stdio:'inherit',windowsHide:true,shell:false});p.once('error',reject);p.once('exit',code=>code===0?resolve():reject(new Error(name+' 验收失败，退出码 '+code)));});
}
