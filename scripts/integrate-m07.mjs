import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {verifyArchive} from './verify-motion-delivery.mjs';
import {canonical} from '../src/motion-lab/model.ts';
import {validateSource} from '../src/motion-lab/sourceSnapshot.ts';
// 只接收明确交付包；先核验新鲜源码和身份，再最小修改普通详情入口。
const path=process.argv[2];if(!path)throw Error('请提供M07正式交付包路径');
const bytes=await readFile(path),record=verifyArchive(bytes),p=record.payload;
assert.equal(p.definition.motionKind,'M07');assert.equal(p.targetMotionId,'project:M07');assert.equal(p.targetComponent,'src/components/DialogSurface.tsx');assert.equal(p.owner.kind,'project');
const source=validateSource(await (await fetch('http://127.0.0.1:5177/__motion-lab/source')).json());assert.equal(source.digest,p.sourceSnapshot.digest,'源码已变化，需重新交付，不能继续集成');
await mkdir('deliveries',{recursive:true});await mkdir('test-results/m07',{recursive:true});if(process.argv[3]==='--replace')await mkdir('test-results/m07-r2-integrated',{recursive:true});
const archive='deliveries/M07-R'+p.revisionSequence+'-'+record.id.slice(9)+'.zip';await writeFile(archive,bytes);await writeFile((process.argv[3]==='--replace'?'test-results/m07-r2-integrated/pre-integration.json':'test-results/m07/pre-integration.json'),JSON.stringify({deliveryId:record.id,schemeId:p.schemeId,revisionId:p.revisionId,confirmationId:p.confirmationId,contentHash:record.contentHash,source,parameters:p.parameters},null,2));
const appPath='src/App.tsx',before=await readFile(appPath,'utf8'),replace=process.argv[3]==='--replace',expectedRevision=process.argv[4];
if(replace){
 assert.ok(expectedRevision,'替换必须明确指定当前生产修订');
 const old=await import('../src/motion/m07Production.ts');
 assert.equal(old.m07ProductionSource.revisionId,expectedRevision,'当前生产版本不符，停止替换');
 assert.equal(p.schemeId,old.m07ProductionSource.schemeId,'不能借替换更换方案');
 assert.notEqual(p.revisionId,expectedRevision,'已集成同一版本，不重复执行');
 assert.ok(before.includes('m07={m07ProductionParameters}'),'普通详情入口不符');
 await copyFile('src/motion/m07Production.ts','test-results/m07-r2-integrated/m07Production.before.ts');
}else{assert.ok(!before.includes('m07ProductionParameters'),'M07已接入，拒绝重复改写');await copyFile(appPath,'test-results/m07/App.before.tsx');}
let text="import {m07ProductionParameters} from './motion/m07Production';\n"+before;
const start=text.indexOf('<DialogSurface key="detail"'),end=text.indexOf('</DialogSurface>',start);assert.ok(start>=0&&end>start);const old=text.slice(start,end);let detail=old.replace('className="modal detail"','className="modal detail" m07={m07ProductionParameters}');
detail=detail.replace('</button><span className="eyebrow">','</button><div><span className="eyebrow">').replace('</h1><p className="body-text">','</h1></div><div><p className="body-text">').replace('<h3>关联内容</h3>','</div><div><h3>关联内容</h3>').replace('<div className="detail-actions">','</div><div className="detail-actions">');
assert.notEqual(detail,old);assert.ok(detail.includes('</h1></div><div>')&&detail.includes('</div><div><h3>'));text=text.slice(0,start)+detail+text.slice(end);
const code="import {freezeDeep} from '../motion-lab/model.ts';\nimport {validateM07} from '../motion-lab/m07.ts';\n// 来自本轮授权选择、已保存并确认的M07修订；运行时不读取工作台仓库。\nexport const m07ProductionSource=Object.freeze("+JSON.stringify({schemeId:p.schemeId,revisionId:p.revisionId,confirmationId:p.confirmationId,deliveryId:record.id,contentHash:record.contentHash})+");\nexport const m07ProductionParameters=freezeDeep(validateM07("+JSON.stringify(p.parameters,null,2)+"));\n";
await writeFile('src/motion/m07Production.ts',code);if(!replace)await writeFile(appPath,text);
assert.equal(canonical(verifyArchive(await readFile(archive)).payload.parameters),canonical(p.parameters));console.log('PASS M07交付核验与生产映射 '+archive+' '+p.revisionId);
