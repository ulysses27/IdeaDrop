import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile,mkdir,copyFile,lstat,access} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,join,resolve,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function prepareRuntime(options={}){
 const dist=resolve(options.dist??dirname(require('electron'))),base=options.base??(process.env.LOCALAPPDATA?join(process.env.LOCALAPPDATA,'IdeaDropMotionLab','runtime'):null);if(!base)throw Error('缺少LOCALAPPDATA，不能猜测运行位置');
 const files={};async function scan(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const full=join(directory,entry.name),stat=await lstat(full);if(stat.isSymbolicLink())throw Error('运行包含链接，拒绝复制');if(stat.isDirectory())await scan(full);else if(stat.isFile())files[relative(dist,full).replaceAll('\\','/')]=sha(await readFile(full));}}await scan(dist);
 const version=(await readFile(join(dist,'version'),'utf8')).trim();if(!/^\d+\.\d+\.\d+$/.test(version)||!files['electron.exe'])throw Error('原运行包身份不完整');const target=resolve(base,version+'-'+files['electron.exe'].slice(0,12)),result={version,executablePath:join(target,'electron.exe'),files};
 let exists=true;try{await access(target);}catch{exists=false;}
 if(exists){const manifest=JSON.parse(await readFile(join(target,'runtime-manifest.json'),'utf8'));if(JSON.stringify(manifest)!==JSON.stringify(result))throw Error('已有运行副本与来源不一致，拒绝覆盖');}
 else{await mkdir(target,{recursive:true});for(const name of Object.keys(files)){const dest=resolve(target,name),part=relative(target,dest);if(part.startsWith('..')||isAbsolute(part))throw Error('拒绝包外路径');await mkdir(dirname(dest),{recursive:true});await copyFile(join(dist,name),dest);}}
 for(const [name,hash]of Object.entries(files))if(sha(await readFile(join(target,name)))!==hash)throw Error('运行副本损坏或不一致，拒绝启动及覆盖');
 if(!exists)await writeFile(join(target,'runtime-manifest.json'),JSON.stringify(result,null,2),{flag:'wx'});return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const result=await prepareRuntime();console.log('已校验同版独立运行包：'+result.executablePath);}catch(error){console.error(String(error));process.exitCode=1;}}
