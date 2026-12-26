import {readdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
// 未发布带有本机路径的历史交付档案，单独列出依赖这些档案的测试文件。
const files=readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f);
const selected=files.filter(f=>{
 if(/['"](?:\.\.\/)?deliveries(?:\/|['"])/.test(readFileSync(f,'utf8'))){console.log('需要本地交付档案，未执行',f);return false;}
 return true;
});
if(!selected.length)throw Error('未找到测试');
process.exitCode=spawnSync(process.execPath,['--test',...selected],{stdio:'inherit'}).status??1;
