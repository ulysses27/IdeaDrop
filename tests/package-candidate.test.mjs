import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {validateDist,reserveDirectory,validateBatch} from '../scripts/package-candidate.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
function fixture(){const root=mkdtempSync(join(tmpdir(),'g1r-'));mkdirSync(join(root,'dist'));mkdirSync(join(root,'dist/assets'));const html='<script type="module" src="./assets/app.js"></script>';writeFileSync(join(root,'dist/index.html'),html);writeFileSync(join(root,'dist/assets/app.js'),'export const value=1;');return{root,files:[{path:'dist/index.html',sha256:hash(html)},{path:'dist/assets/app.js',sha256:hash('export const value=1;')}]};}
test('完整且一致的dist可以作为输入',()=>{const f=fixture();assert.equal(validateDist(f.root,f.files).length,2);});
test('来源哈希改变时拒绝打包',()=>{const f=fixture();writeFileSync(join(f.root,'dist/assets/app.js'),'changed');assert.throws(()=>validateDist(f.root,f.files),/哈希/);});
test('来源文件缺失时拒绝打包',()=>{const f=fixture();f.files.push({path:'dist/assets/missing.js',sha256:'x'});assert.throws(()=>validateDist(f.root,f.files),/缺失/);});
test('HTML引用的缺失资源不能忽略',()=>{const f=fixture();const html='<script src="./assets/missing.js"></script>';writeFileSync(join(f.root,'dist/index.html'),html);f.files[0].sha256=hash(html);assert.throws(()=>validateDist(f.root,f.files),/资源/);});
test('快照路径越界时拒绝',()=>{const f=fixture();assert.throws(()=>validateDist(f.root,[{path:'../outside',sha256:'x'}]),/路径/);});
test('未登记的额外dist文件拒绝',()=>{const f=fixture();writeFileSync(join(f.root,'dist/assets/extra.js'),'x');assert.throws(()=>validateDist(f.root,f.files),/文件集合/);});
test('已有候选目录不覆盖且保留标记',()=>{const root=mkdtempSync(join(tmpdir(),'g1r-reserve-'));const p=join(root,'candidate');reserveDirectory(p);writeFileSync(join(p,'keep'),'old');assert.throws(()=>reserveDirectory(p),/存在/);assert.ok(existsSync(join(p,'keep')));});
test('批次不能包含路径或伪装正式版本',()=>{assert.equal(validateBatch('G1-R-58316-20261104-01'),'G1-R-58316-20261104-01');for(const name of ['../0.6.0','0.6.0','','a/b'])assert.throws(()=>validateBatch(name),/批次/);});
