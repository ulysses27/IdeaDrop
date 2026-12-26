import {readFileSync,writeFileSync,readdirSync,statSync,existsSync,mkdirSync,cpSync,lstatSync} from 'node:fs';
import {resolve,dirname,relative,join,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const read=p=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const inventory=p=>readdirSync(p,{withFileTypes:true}).flatMap(e=>{
  const path=join(p,e.name);
  if(lstatSync(path).isSymbolicLink())throw Error('输入不允许符号链接：'+path);
  return e.isDirectory()?inventory(path):[{path,bytes:statSync(path).size,sha256:hash(path)}];
});
export function validateBatch(value){
  if(!/^G1-R-\d+-\d{8}-\d{2}$/.test(value??''))throw Error('批次标识无效，须为G1-R-任务号-日期-序号');
  return value;
}
export function reserveDirectory(path){
  try{mkdirSync(path);}catch(error){if(error.code==='EEXIST')throw Error('目录已存在，禁止覆盖：'+path);throw error;}
}
export function validateDist(project,files){
  const dist=resolve(project,'dist');
  if(!existsSync(join(dist,'index.html')))throw Error('dist入口缺失');
  for(const f of files){
    const path=resolve(project,f.path),rel=relative(dist,path);
    if(!rel||rel.startsWith('..')||isAbsolute(rel))throw Error('快照路径越界：'+f.path);
    if(!existsSync(path))throw Error('快照文件缺失：'+f.path);
    if(lstatSync(path).isSymbolicLink())throw Error('快照路径不允许符号链接');
    if(hash(path)!==f.sha256)throw Error('快照哈希不一致：'+f.path);
  }
  const all=inventory(dist);
  if(all.length!==files.length||new Set(files.map(f=>resolve(project,f.path))).size!==all.length)throw Error('dist文件集合不一致');
  const html=readFileSync(join(dist,'index.html'),'utf8');
  for(const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)){
    const ref=match[1].split(/[?#]/)[0];
    if(/^(?:https?:|data:|#)/.test(ref))continue;
    const path=resolve(dist,ref),rel=relative(dist,path);
    if(rel.startsWith('..')||isAbsolute(rel)||!existsSync(path))throw Error('入口资源不存在或越界：'+ref);
  }
  return all;
}
async function main(){
  const project=resolve(dirname(fileURLToPath(import.meta.url)),'..'),workspace=dirname(project);
  const args=process.argv.slice(2);
  if(args.length!==1||!args[0].startsWith('--batch='))throw Error('用法：node scripts/package-candidate.mjs --batch=G1-R-58316-20261104-01');
  const batch=validateBatch(args[0].slice(8));
  const sourceManifest=join(project,'docs/motion/G/G1-74182-20261103-01/G1-manifest.json');
  const source=read(sourceManifest);
  if(source.currentRenderer!=='PASS')throw Error('G1来源没有通过renderer静态核验');
  for(const f of source.files)if(hash(resolve(project,f.path))!==f.sha256)throw Error('G1原证据已变化：'+f.path);
  const before=validateDist(project,source.currentDist);
  const pkg=read(join(project,'package.json'));
  const version=pkg.version+'-g1r.'+batch.split('-').slice(2).map(v=>String(Number(v))).join('.');
  const stageRoot=join(workspace,'.build/candidates',batch),stage=join(stageRoot,'app');
  const output=join(workspace,'delivery/candidates',batch);
  const evidence=join(project,'test-results/G',batch);
  for(const p of [stageRoot,output])if(existsSync(p))throw Error('候选目录已存在，禁止覆盖：'+p);
  const cache=join(workspace,'.electron-cache');
  const runtime=existsSync(join(cache,'runtime40/electron.exe'))?join(cache,'runtime40'):join(project,'node_modules/electron/dist');
  if(!existsSync(join(runtime,'electron.exe')))throw Error('本地Electron运行时缺失；不下载依赖');
  for(const dir of ['nsis-3.0.4.1','nsis-resources-3.4.1'])if(!existsSync(join(cache,'builder',dir)))throw Error('本地打包缓存缺失：'+dir);
  mkdirSync(dirname(stageRoot),{recursive:true});mkdirSync(dirname(output),{recursive:true});mkdirSync(evidence,{recursive:true});
  reserveDirectory(stageRoot);reserveDirectory(output);mkdirSync(stage);
  const logPath=join(evidence,'G1-R-build-log.txt');writeFileSync(logPath,'',{flag:'wx'});
  for(const name of ['dist','electron'])cpSync(join(project,name),join(stage,name),{recursive:true,errorOnExist:true,force:false});
  mkdirSync(join(stage,'src'));cpSync(join(project,'src/domain.mjs'),join(stage,'src/domain.mjs'),{errorOnExist:true,force:false});
  writeFileSync(join(stage,'package.json'),JSON.stringify({name:pkg.name+'-candidate',version,type:pkg.type,main:pkg.main,description:'内部候选包，仅供G1-R静态核验，未经发行入口验证',author:'IdeaDrop',dependencies:{}},null,2));
  const config={extends:null,appId:'local.ideadrop.workbench.candidate',productName:'IdeaDrop 内部候选',executableName:'IdeaDrop-Candidate',electronVersion:require('electron/package.json').version,
    directories:{app:stage,output},electronDist:runtime,asar:true,npmRebuild:false,nodeGypRebuild:false,
    files:pkg.build.files,win:{target:[{target:'nsis',arch:['x64']}],signAndEditExecutable:false},
    nsis:{oneClick:false,allowToChangeInstallationDirectory:true,createDesktopShortcut:false,createStartMenuShortcut:false,runAfterFinish:false,artifactName:'IdeaDrop-INTERNAL-CANDIDATE-'+batch+'-${version}-${arch}.${ext}'},publish:null};
  const configPath=join(evidence,'builder-candidate.json');writeFileSync(configPath,JSON.stringify(config,null,2));
  const buildArgs=[join(project,'node_modules/electron-builder/cli.js'),'--config',configPath,'--win','nsis','--x64','--publish','never'];
  const record={batch,version,startedAtUtc:new Date().toISOString(),sourceManifest,sourceManifestSha256:hash(sourceManifest),dist:before,stage,output,runtime,electronBuilderVersion:require('electron-builder/package.json').version,nodeVersion:process.version,platform:process.platform,arch:process.arch,command:[process.execPath,...buildArgs],config,runtimeExecuted:false,installerExecuted:false,G2Started:false,launcherUpdated:false};
  writeFileSync(join(evidence,'build-input.json'),JSON.stringify(record,null,2));
  const env={...process.env,ELECTRON_BUILDER_CACHE:join(cache,'builder'),CSC_IDENTITY_AUTO_DISCOVERY:'false'};
  // 子进程仅运行打包器，不运行原package脚本、测试、安装器或候选程序。
  const exitCode=await new Promise((ok,bad)=>{const child=spawn(process.execPath,buildArgs,{cwd:project,env,shell:false,windowsHide:true,stdio:['ignore','pipe','pipe']});for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{writeFileSync(logPath,data,{flag:'a'});process.stdout.write(data);});child.once('error',bad);child.once('close',ok);});
  record.endedAtUtc=new Date().toISOString();record.exitCode=exitCode;
  writeFileSync(join(evidence,'build-result.json'),JSON.stringify(record,null,2));
  if(exitCode!==0)throw Error('独立打包失败，保留现场；退出码：'+exitCode);
  validateDist(project,source.currentDist);
  const asarPath=join(output,'win-unpacked/resources/app.asar');
  const asar=require('@electron/asar');
  asar.listPackage(asarPath);
  for(const f of source.currentDist){const archivePath=f.path.replaceAll('/','\\');const actual=createHash('sha256').update(asar.extractFile(asarPath,archivePath)).digest('hex');if(actual!==f.sha256)throw Error('app.asar中的dist内容不一致：'+f.path);}
  const artifactRecord={batch,createdAtUtc:new Date().toISOString(),files:inventory(output),appAsarSha256:hash(asarPath),distMatches:true,runtimeExecuted:false,installerExecuted:false};
  writeFileSync(join(evidence,'candidate-files.json'),JSON.stringify(artifactRecord,null,2));
  console.log('候选包仅打包和静态读取完成：'+output);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error);process.exitCode=1;});
