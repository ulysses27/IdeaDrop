import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const {readGrantedImage}=createRequire(import.meta.url)('../electron/media.cjs');
test('记忆缩略图仅可读取授权图片，伪装文件和超限文件被拒绝',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'memory-media-')),photo=join(dir,'photo.png'),svg=join(dir,'script.svg'),large=join(dir,'large.png');
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGLZt6oHAAAA//9KiiBgAAAABklEQVQDAAQuAfnWqewqAAAAAElFTkSuQmCC','base64');
 await writeFile(photo,png);await writeFile(svg,'<svg/>');await writeFile(large,Buffer.alloc(20*1024*1024+1));
 await assert.rejects(readGrantedImage(photo,new Set()),/授权|关联/);
 assert.deepEqual(await readGrantedImage(photo,new Set([photo])),png);
 await assert.rejects(readGrantedImage(svg,new Set([svg])),/格式/);
 await assert.rejects(readGrantedImage(large,new Set([large])),/过大/);
 await writeFile(photo,'this is not an image');await assert.rejects(readGrantedImage(photo,new Set([photo])),/图片/);
});
