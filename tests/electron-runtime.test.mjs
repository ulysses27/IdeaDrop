import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
test('同版运行副本完整复制与复用；损坏副本拒绝覆盖；原安装不修改',async()=>{const {prepareRuntime}=await import('../scripts/prepare-electron-runtime.mjs');const root=await mkdtemp(join(tmpdir(),'runtime-contract-')),dist=join(root,'source'),base=join(root,'runtime');await mkdir(dist);await writeFile(join(dist,'electron.exe'),'测试字节，不执行');await writeFile(join(dist,'version'),'40.10.6');const a=await prepareRuntime({dist,base});assert.equal(await readFile(a.executablePath,'utf8'),'测试字节，不执行');assert.deepEqual(await prepareRuntime({dist,base}),a);await writeFile(a.executablePath,'损坏');await assert.rejects(prepareRuntime({dist,base}),/不一致|损坏/);assert.equal(await readFile(a.executablePath,'utf8'),'损坏');assert.equal(await readFile(join(dist,'electron.exe'),'utf8'),'测试字节，不执行');});
