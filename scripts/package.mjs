import {cp,mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';

const project=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const workspace=dirname(project);
const pkg=JSON.parse(await readFile(join(project,'package.json'),'utf8'));
if(!/^\d+\.\d+\.\d+$/.test(pkg.version))throw new Error('发布版本格式无效');
// 发布到独立目录，避免继承旧工程目录中导致本机程序无法启动的文件属性。
const stage=join(workspace,'.build',pkg.version,'app');
const delivery=join(workspace,'delivery');
const output=join(delivery,pkg.version);
const cache=join(workspace,'.electron-cache');
await mkdir(stage,{recursive:true});
await mkdir(output,{recursive:true});
for(const name of ['dist','electron'])await cp(join(project,name),join(stage,name),{recursive:true});
await mkdir(join(stage,'src'),{recursive:true});
for(const rel of ['src/domain.mjs','src/island.mjs','src/security.mjs','src/sync/syncCore.mjs','scripts/mcp-demo-server.mjs']){
  await mkdir(dirname(join(stage,rel)),{recursive:true});
  await cp(join(project,rel),join(stage,rel));
}
const appPackage={name:pkg.name,version:pkg.version,type:pkg.type,main:pkg.main,description:'离线个人工作台与 AI 团队控制台',author:'IdeaDrop',dependencies:{}};
await writeFile(join(stage,'package.json'),JSON.stringify(appPackage,null,2));
let runtime=join(cache,'runtime40');
try{await access(join(runtime,'electron.exe'));}catch{runtime=join(project,'node_modules','electron','dist');}
const args=[join(project,'node_modules','electron-builder','cli.js'),'--win','nsis','--publish','never',
  '--config.directories.app='+stage,'--config.directories.output='+output,'--config.electronDist='+runtime];
const env={...process.env,ELECTRON_BUILDER_CACHE:join(cache,'builder')};
if(process.env.IDEADROP_BINARY_MIRROR)env.ELECTRON_BUILDER_BINARIES_MIRROR=process.env.IDEADROP_BINARY_MIRROR;
async function run(args,environment=env){
  await new Promise((resolveRun,reject)=>{
    const child=spawn(process.execPath,args,{cwd:project,env:environment,stdio:'inherit',windowsHide:true,shell:false});
    const timeout=setTimeout(()=>{child.kill();reject(new Error('发布验证超过三分钟，停止发布。'));},180000);
    child.once('error',error=>{clearTimeout(timeout);reject(error);});
    child.once('exit',code=>{clearTimeout(timeout);code===0?resolveRun():reject(new Error('构建或验证失败，退出码：'+code));});
  });
}
await run(args);
// 真正启动已打包程序，不能用源码构建成功替代交付验收。
const executable=join(output,'win-unpacked','IdeaDrop.exe');
const checkEnv={...env,IDEADROP_PACKAGED_EXECUTABLE:executable};
for(const test of ['desktop.mjs','spaces.mjs','save-feedback.mjs','modular.mjs','browser.mjs','visual-polish.mjs','memory.mjs','memory-render.mjs','morph.mjs','motion-continuity.mjs'])await run([join(project,'tests',test)],checkEnv);
const installer=join(output,`IdeaDrop 工作台 Setup ${pkg.version}.exe`);
const hashes={};
for(const file of [executable,installer])hashes[file]=createHash('sha256').update(await readFile(file)).digest('hex');
await writeFile(join(output,'verification.json'),JSON.stringify({version:pkg.version,verifiedAt:new Date().toISOString(),tests:['desktop','spaces','save-feedback','modular','browser','visual-polish','memory','memory-render','morph','motion-continuity'],hashes},null,2));
// 只有全部验收通过后，才将双击入口指向此版本。旧版本目录保留。
const launcher=[`Set shell = CreateObject("WScript.Shell")`,`Set fso = CreateObject("Scripting.FileSystemObject")`,`root = fso.GetParentFolderName(WScript.ScriptFullName)`,`appPath = fso.BuildPath(root, "${pkg.version}\\win-unpacked\\IdeaDrop.exe")`,`shell.Environment("PROCESS").Remove "ELECTRON_RUN_AS_NODE"`,`shell.Run Chr(34) & appPath & Chr(34), 1, False`].join('\r\n');
await writeFile(join(delivery,'Open IdeaDrop.vbs'),launcher,'ascii');
console.log('独立程序验收通过。交付目录：'+output);
