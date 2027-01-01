const fs=require('node:fs/promises');
const path=require('node:path');
const SNAPSHOT_KEEP=5;
const AUTO_SNAPSHOT_INTERVAL=6*3600*1000;
class Storage {
  constructor(dir,validate,empty){this.dir=dir;this.file=path.join(dir,'workbench.json');this.validate=validate;this.empty=empty;this.queue=Promise.resolve();this.lastAutoSnapshot=0;}
  async load(){
    await fs.mkdir(this.dir,{recursive:true});
    try{return this.validate(JSON.parse(await fs.readFile(this.file,'utf8')));}
    catch(e){
      if(e.code==='ENOENT')return this.empty();
      try{const recovered=this.validate(JSON.parse(await fs.readFile(this.file+'.bak','utf8')));return {...recovered,recoveryNotice:'主数据损坏，已读取上次有效副本。请先导出备份。'};}catch{throw new Error('本地数据无法读取，请保留数据文件并从备份恢复。'+e.message);}
    }
  }
  // 快照轮转：backups/<label>-<时间>.json，每类保留最近 SNAPSHOT_KEEP 份，旧的删除。
  async snapshot(label='auto'){
    let raw;
    try{raw=await fs.readFile(this.file,'utf8');this.validate(JSON.parse(raw));}
    catch{return null;} // 当前数据不存在/损坏时不留坏快照
    const dir=path.join(this.dir,'backups');
    await fs.mkdir(dir,{recursive:true});
    const name=label+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    await fs.writeFile(path.join(dir,name),raw,'utf8');
    const files=(await fs.readdir(dir)).filter(f=>f.startsWith(label+'-')&&f.endsWith('.json')).sort().reverse();
    for(const old of files.slice(SNAPSHOT_KEEP))await fs.rm(path.join(dir,old),{force:true}).catch(()=>{});
    return name;
  }
  async info(){
    const dir=path.join(this.dir,'backups');
    let files=[];try{files=await fs.readdir(dir);}catch{}
    const auto=files.filter(f=>f.startsWith('auto-')).sort().reverse();
    const pre=files.filter(f=>f.startsWith('pre-restore-')).sort().reverse();
    let usage='未知';try{usage=(await fs.stat(this.file)).size+' B';}catch{}
    return {engine:'桌面文件存储',usage,autoBackupAt:auto[0]||'尚未生成',autoSnapshots:auto.length,preRestoreSnapshots:pre.length};
  }
  save(data){
    const snapshot=JSON.stringify(this.validate(data));
    const op=this.queue.then(async()=>{
      await fs.mkdir(this.dir,{recursive:true});
      try{this.validate(JSON.parse(await fs.readFile(this.file,'utf8')));await fs.copyFile(this.file,this.file+'.bak');}catch(e){if(e.code!=='ENOENT') { /* 保留损坏现场，不覆盖有效恢复副本。 */ }}
      await fs.writeFile(this.file+'.tmp',snapshot,'utf8');
      await fs.rename(this.file+'.tmp',this.file);
      // 自动快照节流 6 小时一份、轮转保留最近 5 份（失败不影响主保存）。
      const now=Date.now();
      if(now-this.lastAutoSnapshot>AUTO_SNAPSHOT_INTERVAL){this.lastAutoSnapshot=now;await this.snapshot('auto').catch(()=>{});}
    });this.queue=op.catch(()=>{});return op;
  }
}
module.exports={Storage,SNAPSHOT_KEEP};
