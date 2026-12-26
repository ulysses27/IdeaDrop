import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {verifyDelivery,readParameterFile} from '../src/motion-lab/deliveryFormat.ts';
import {sha256} from '../src/motion-lab/deliveryHash.ts';
// 只读核验本工作台输出的 UTF-8 无压缩 ZIP，不解压到磁盘。
export function verifyArchive(bytes){
 if(bytes.length>6_000_000)throw Error('交付包过大');const files={};let at=0,entries=0;const offsets=[];
 const crc32=body=>{let crc=0xffffffff;for(const byte of body){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
 while(at+30<=bytes.length&&bytes.readUInt32LE(at)===0x04034b50){const flags=bytes.readUInt16LE(at+6),method=bytes.readUInt16LE(at+8),size=bytes.readUInt32LE(at+18),length=bytes.readUInt16LE(at+26),extra=bytes.readUInt16LE(at+28),start=at+30+length+extra,end=start+size;
  if(flags!==0x800||method!==0||extra!==0||size!==bytes.readUInt32LE(at+22)||end>bytes.length)throw Error('不支持或损坏的ZIP记录');const name=bytes.subarray(at+30,at+30+length).toString('utf8'),body=bytes.subarray(start,end);if(!name||name.includes('/')||name.includes('\\')||name.includes('..')||Object.hasOwn(files,name)||crc32(body)!==bytes.readUInt32LE(at+14))throw Error('文件路径、重复文件或CRC校验失败');files[name]=body.toString('utf8');offsets.push(at);at=end;entries++;
 }
 const centralStart=at;let centralCount=0;while(at+46<=bytes.length&&bytes.readUInt32LE(at)===0x02014b50){const length=bytes.readUInt16LE(at+28),extra=bytes.readUInt16LE(at+30),comment=bytes.readUInt16LE(at+32),name=bytes.subarray(at+46,at+46+length).toString('utf8');if(Object.keys(files)[centralCount]!==name||bytes.readUInt32LE(at+42)!==offsets[centralCount])throw Error('ZIP目录不一致');at+=46+length+extra+comment;centralCount++;}
 if(at+22!==bytes.length||bytes.readUInt32LE(at)!==0x06054b50||centralCount!==entries||bytes.readUInt16LE(at+8)!==entries||bytes.readUInt16LE(at+10)!==entries||bytes.readUInt32LE(at+12)!==at-centralStart||bytes.readUInt32LE(at+16)!==centralStart)throw Error('ZIP结束目录无效');
 const parameter=Object.keys(files).find(n=>n.startsWith('parameters.'));if(!parameter)throw Error('缺少合同参数文件');const {payload,contentHash}=readParameterFile(files[parameter]);return verifyDelivery({id:payload.deliveryId,contentHash,payload,files,fileHashes:Object.fromEntries(Object.entries(files).map(([name,text])=>[name,sha256(text)]))});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{if(!process.argv[2])throw Error('用法：node scripts/verify-motion-delivery.mjs <交付包.zip>');const record=verifyArchive(readFileSync(process.argv[2]));console.log(`内容核验通过：${record.id}\n合同 ${record.payload.definition.motionKind}/v${record.payload.definition.contractVersion}，确认 ${record.payload.confirmationId}\nSHA-256 ${record.contentHash}\n仅核验内容一致性，不是数字签名；未重新检查当前源码或生产运行。`);}catch(e){console.error(String(e));process.exitCode=1;}}
