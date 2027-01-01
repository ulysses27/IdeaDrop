const fs=require('node:fs/promises');
const path=require('node:path');
// API Key 加密存储（仅主进程）：safeStorage 系统加密（Windows DPAPI / macOS Keychain / Linux 密钥环），
// 密文落 userData/api-keys.json。渲染进程只能查询「是否已保存」、写入、清除，永远拿不到明文。
// 加密不可用（含 Linux basic_text 混淆后端）时拒绝保存，绝不降级明文落盘。
const MEMBER_ID=/^[\w-]{1,64}$/;
class SecretStore{
  constructor(dir,safeStorage){
    this.file=path.join(dir,'api-keys.json');
    this.safe=safeStorage;
    this.queue=Promise.resolve();
  }
  backend(){
    try{return this.safe.getSelectedStorageBackend?.()||'';}catch{return '';}
  }
  available(){
    try{return !!this.safe.isEncryptionAvailable()&&this.backend()!=='basic_text';}catch{return false;}
  }
  assertAvailable(){
    if(!this.available())throw new Error('系统加密存储不可用，API Key 未保存（不会以明文保存）。请检查系统密钥环/登录状态后重试。');
  }
  static checkId(id){if(typeof id!=='string'||!MEMBER_ID.test(id))throw new Error('成员编号无效');}
  static checkValue(value){
    if(typeof value!=='string'||!value.trim()||value.length>4096||/[\s\0-\x1f\x7f]/.test(value.trim()))
      throw new Error('API Key 格式无效');
    return value.trim();
  }
  async read(){
    try{
      const data=JSON.parse(await fs.readFile(this.file,'utf8'));
      if(data&&data.version===1&&data.keys&&typeof data.keys==='object')return data;
    }catch(e){if(e.code!=='ENOENT')throw new Error('加密密钥文件无法读取，请保留该文件并重新填写 Key。');}
    return {version:1,keys:{}};
  }
  write(data){
    const op=this.queue.then(async()=>{
      await fs.mkdir(path.dirname(this.file),{recursive:true});
      const tmp=this.file+'.tmp';
      await fs.writeFile(tmp,JSON.stringify(data),{encoding:'utf8',mode:0o600});
      await fs.rename(tmp,this.file);
      try{await fs.chmod(this.file,0o600);}catch{/* Windows 无 POSIX 权限位，靠 DPAPI+用户目录 ACL */}
    });
    this.queue=op.catch(()=>{});
    return op;
  }
  async status(){
    const data=await this.read().catch(()=>({keys:{}}));
    const has={};for(const id of Object.keys(data.keys))has[id]=true;
    return {available:this.available(),backend:this.backend(),encrypted:true,has};
  }
  async set(id,value){
    SecretStore.checkId(id);this.assertAvailable();
    const cipher=this.safe.encryptString(SecretStore.checkValue(value)).toString('base64');
    const data=await this.read();
    data.keys[id]={cipher,updatedAt:new Date().toISOString()};
    await this.write(data);
    return this.status();
  }
  async clear(id){
    SecretStore.checkId(id);
    const data=await this.read();
    delete data.keys[id];
    await this.write(data);
    return this.status();
  }
  // 旧明文迁移：已有加密 Key 时不覆盖旧值，但仍报告已处理，渲染进程据此删除明文。
  async migrate(entries){
    if(!Array.isArray(entries)||entries.length>50)throw new Error('迁移条目无效');
    const clean=entries.filter(e=>e&&MEMBER_ID.test(e.memberId||'')&&typeof e.value==='string'&&e.value.trim());
    if(!clean.length)return {migrated:[],kept:[],...(await this.status())};
    this.assertAvailable();
    const data=await this.read(),migrated=[],kept=[];
    for(const {memberId,value} of clean){
      if(data.keys[memberId]){kept.push(memberId);continue;}
      data.keys[memberId]={cipher:this.safe.encryptString(SecretStore.checkValue(value)).toString('base64'),updatedAt:new Date().toISOString(),migratedFrom:'plaintext'};
      migrated.push(memberId);
    }
    if(migrated.length)await this.write(data);
    return {migrated,kept,...(await this.status())};
  }
  // 仅主进程内部使用（发起 API 请求），不经 IPC 暴露。
  async get(id){
    SecretStore.checkId(id);
    const data=await this.read();
    const entry=data.keys[id];
    if(!entry?.cipher)return '';
    this.assertAvailable();
    return this.safe.decryptString(Buffer.from(entry.cipher,'base64'));
  }
}
module.exports={SecretStore};
