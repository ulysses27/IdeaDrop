const fs=require('node:fs/promises');
const path=require('node:path');
// 只读用户已经关联的图片，不接受任意路径或可执行 SVG 内容。
async function readGrantedImage(file,granted){
 if(typeof file!=='string'||!path.isAbsolute(file)||!granted.has(file))throw Error('请先选择或重新关联这张图片，路径未授权');
 if(!/\.(png|jpe?g|webp|gif|bmp)$/i.test(file))throw Error('此格式暂不支持预览，请用原应用打开');
 const handle=await fs.open(file,'r');
 try{
  const stat=await handle.stat();if(!stat.isFile())throw Error('不是图片文件');if(stat.size>20*1024*1024)throw Error('图片过大，请查看原文件');
  const bytes=await handle.readFile();
  const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  const webp=bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
  const gif=['GIF87a','GIF89a'].includes(bytes.subarray(0,6).toString()),bmp=bytes.subarray(0,2).toString()==='BM';
  if(!png&&!jpg&&!webp&&!gif&&!bmp)throw Error('文件内容不是可预览的图片');
  return bytes;
 }finally{await handle.close();}
}
module.exports={readGrantedImage};
