import {resolve} from 'node:path';
import {createServer} from 'vite';
import {m07R2PreviewPlugin} from './m07-r2-preview-plugin.mjs';
const server=await createServer({cacheDir:resolve('node_modules/.vite-m07-r2-preview'),plugins:[m07R2PreviewPlugin()],server:{host:'127.0.0.1',port:5198,strictPort:true,open:false}});await server.listen();
console.log('M07 R2隔离真实应用：http://127.0.0.1:5198/');
console.log('正式5177保持R1；本入口不会迁移或覆盖业务数据。首次使用可用随手记创建自己的临时体验内容。');
const close=async()=>{await server.close();process.exit(0);};process.on('SIGINT',close);process.on('SIGTERM',close);

