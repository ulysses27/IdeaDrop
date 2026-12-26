const fs=require('node:fs/promises');
const path=require('node:path');
class Storage {
  constructor(dir,validate,empty){this.dir=dir;this.file=path.join(dir,'workbench.json');this.validate=validate;this.empty=empty;this.queue=Promise.resolve();}
  async load(){
    await fs.mkdir(this.dir,{recursive:true});
    try{return this.validate(JSON.parse(await fs.readFile(this.file,'utf8')));}
    catch(e){
      if(e.code==='ENOENT')return this.empty();
      try{const recovered=this.validate(JSON.parse(await fs.readFile(this.file+'.bak','utf8')));return {...recovered,recoveryNotice:'主数据损坏，已读取上次有效副本。请先导出备份。'};}catch{throw new Error('本地数据无法读取，请保留数据文件并从备份恢复。'+e.message);}
    }
  }
  save(data){
    const snapshot=JSON.stringify(this.validate(data));
    const op=this.queue.then(async()=>{
      await fs.mkdir(this.dir,{recursive:true});
      try{this.validate(JSON.parse(await fs.readFile(this.file,'utf8')));await fs.copyFile(this.file,this.file+'.bak');}catch(e){if(e.code!=='ENOENT') { /* 保留损坏现场，不覆盖有效恢复副本。 */ }}
      await fs.writeFile(this.file+'.tmp',snapshot,'utf8');
      await fs.rename(this.file+'.tmp',this.file);
    });this.queue=op.catch(()=>{});return op;
  }
}
module.exports={Storage};
