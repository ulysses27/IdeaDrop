// 文件夹 / WebDAV 同步（仅主进程）：版本文件 + 冲突副本保留，绝不静默覆盖。
// 远端数据下载后不在这里直接落盘：返回给渲染进程走与「恢复备份」相同的授权审查
// （路径/启动程序/接口域名默认不授权），审查通过后才应用，同步不能绕过授权收紧。
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');

const timeoutSignal=ms=>{const c=new AbortController();const t=setTimeout(()=>c.abort(new Error('timeout')),ms);t.unref?.();return c.signal;};
// 同步载荷/哈希只含可跨设备共享的数据：本机设置（同步配置含 lastAt/base、MCP 命令、
 // 热键、通知、备份提醒）与本机 toolLog 不上传也不进哈希。否则每次同步后回写的
 // lastAt/base 都会让本地哈希变化，自动同步反复上传、双机互相误判冲突。
function syncableState(security,state){
  const clean=security.sanitizeStateSecrets(state);
  delete clean.toolLog;
  if(clean.settings){
    for(const k of ['sync','mcp','quickHotkey','notify','notifiedKeys','lastBackupAt','backupSnoozeUntil'])
      delete clean.settings[k];
  }
  return clean;
}
const hashState=(core,state)=>crypto.createHash('sha256').update(core.canonicalStringify(state)).digest('hex');

// ---------- 文件夹后端 ----------
function folderBackend(dir){
  const safeJoin=rel=>{
    const target=path.resolve(dir,rel);
    if(target!==path.resolve(dir)&&!target.startsWith(path.resolve(dir)+path.sep))throw new Error('同步路径越界');
    return target;
  };
  return {
    kind:'folder',
    async read(rel){
      try{
        const target=safeJoin(rel);
        const stat=await fs.stat(target);
        if(stat.size>128*1024*1024)throw new Error('同步文件过大（上限 128MB），已拒绝读取');
        return await fs.readFile(target,'utf8');
      }catch(e){if(e.code==='ENOENT')return null;throw e;}
    },
    async write(rel,content){
      const target=safeJoin(rel);
      await fs.mkdir(path.dirname(target),{recursive:true});
      const tmp=target+'.tmp-'+crypto.randomUUID();
      await fs.writeFile(tmp,content,'utf8');
      await fs.rename(tmp,target);
    },
    async list(rel){
      try{return await fs.readdir(safeJoin(rel));}catch(e){if(e.code==='ENOENT')return [];throw e;}
    },
    async remove(rel){await fs.rm(safeJoin(rel),{force:true});},
  };
}
// ---------- WebDAV 后端（Basic Auth，密码由调用方从加密存储取，不落盘不进日志） ----------
function webdavBackend(baseUrl,username,password,fetchImpl=fetch){
  const base=String(baseUrl).replace(/\/+$/,'');
  const auth='Basic '+Buffer.from(String(username||'')+':'+String(password||'')).toString('base64');
  const urlFor=rel=>base+'/'+rel.split('/').map(encodeURIComponent).join('/');
  const request=async(method,rel,body)=>{
    const res=await fetchImpl(urlFor(rel),{method,redirect:'manual',
      signal:timeoutSignal(30000),
      headers:{Authorization:auth,...(body!==undefined?{'Content-Type':'application/json'}:{})},
      ...(body!==undefined?{body}:{})});
    if(res.status>=300&&res.status<400)throw new Error('WebDAV 返回重定向，已拒绝跟随（防止密码被转发到其他域名）');
    return res;
  };
  const ensureDir=async rel=>{
    const parts=rel.split('/').slice(0,-1);
    let cur='';
    for(const part of parts){
      cur=cur?cur+'/'+part:part;
      const res=await request('MKCOL',cur);
      if(![200,201,204,301,405].includes(res.status)&&res.status!==404)
        throw new Error('WebDAV 建目录失败（'+res.status+'）');
    }
  };
  return {
    kind:'webdav',
    async read(rel){
      const res=await request('GET',rel);
      if(res.status===404)return null;
      if(res.status===401||res.status===403)throw new Error('WebDAV 鉴权失败（'+res.status+'）：请检查账号与密码/应用专用密码');
      if(!res.ok)throw new Error('WebDAV 读取失败（'+res.status+'）');
      const text=await res.text();
      if(text.length>128*1024*1024)throw new Error('WebDAV 同步文件过大（上限 128MB），已拒绝读取');
      return text;
    },
    async write(rel,content){
      await ensureDir(rel);
      const res=await request('PUT',rel,content);
      if(res.status===401||res.status===403)throw new Error('WebDAV 鉴权失败（'+res.status+'）：请检查账号与密码/应用专用密码');
      if(!res.ok&&res.status!==201&&res.status!==204)throw new Error('WebDAV 写入失败（'+res.status+'）');
    },
    async list(rel){
      const res=await fetchImpl(urlFor(rel),{method:'PROPFIND',redirect:'manual',
        signal:timeoutSignal(30000),headers:{Authorization:auth,Depth:'1'}});
      if(res.status===404)return [];
      if(!res.ok&&res.status!==207)throw new Error('WebDAV 列目录失败（'+res.status+'）');
      const text=await res.text();
      const names=[...text.matchAll(/<[^>]*href[^>]*>([^<]+)</gi)].map(m=>{
        try{return decodeURIComponent(m[1].replace(/\/+$/,'').split('/').pop());}catch{return '';}
      }).filter(n=>n&&n!==rel.split('/').pop());
      return [...new Set(names)];
    },
    async remove(rel){
      const res=await request('DELETE',rel);
      if(!res.ok&&res.status!==404)throw new Error('WebDAV 删除失败（'+res.status+'）');
    },
    async test(){
      const res=await fetchImpl(base+'/',{method:'PROPFIND',redirect:'manual',
        signal:timeoutSignal(15000),headers:{Authorization:auth,Depth:'0'}});
      if(res.status===401||res.status===403)throw new Error('鉴权失败（'+res.status+'）：账号或密码不正确');
      if(res.status===404)throw new Error('地址不存在（404）：请确认 WebDAV 路径（有些服务需要 /dav/ 等后缀）');
      if(res.status>=300&&res.status<400)throw new Error('服务器返回重定向，请填写重定向后的最终地址');
      if(!res.ok&&res.status!==207)throw new Error('连接测试失败（'+res.status+'）');
      return true;
    },
  };
}

function createSync(core,security){
  // 上传：先写版本文件，再写 latest + manifest；版本轮转保留最近 SYNC_VERSION_KEEP 份。
  async function upload(backend,state,device=''){
    const clean=syncableState(security,state);
    const hash=hashState(core,clean);
    const payload=JSON.stringify(clean);
    await backend.write(core.versionName(),payload);
    await backend.write(core.SYNC_LATEST,payload);
    await backend.write(core.SYNC_MANIFEST,JSON.stringify({hash,updatedAt:new Date().toISOString(),device},null,2));
    const versions=(await backend.list('versions').catch(()=>[])).filter(n=>n.endsWith('.json')).sort().reverse();
    for(const old of versions.slice(core.SYNC_VERSION_KEEP))await backend.remove('versions/'+old).catch(()=>{});
    return hash;
  }
  async function readRemote(backend){
    const raw=await backend.read(core.SYNC_LATEST);
    if(raw===null)return null;
    const bytes=Buffer.byteLength(raw,'utf8');
    const state=security.parseBackupText(raw,bytes); // 与恢复备份同一校验：大小/结构/危险字段
    let manifest=null;
    try{manifest=JSON.parse(await backend.read(core.SYNC_MANIFEST)||'null');}catch{manifest=null;}
    return {state,hash:hashState(core,syncableState(security,state)),manifest};
  }
  // 主同步入口。localState 为当前工作台数据（已清洗密钥），base 为上次基线。
  // 返回 {action, ...}；download/conflict 时带 remoteState+risks，由渲染进程审查后应用，
  // 应用完成后渲染进程再调 confirmApplied 更新基线（或直接采用返回的 nextBase 规则）。
  async function syncNow(backend,localState,base,device=''){
    const localHash=hashState(core,syncableState(security,localState));
    const remote=await readRemote(backend);
    const decision=core.decideSync({localHash,remoteHash:remote?.hash||null,base});
    if(decision==='up-to-date')
      return {action:'up-to-date',nextBase:{localHash,remoteHash:remote.hash},at:new Date().toISOString()};
    if(decision==='upload'||decision==='upload-first'){
      const hash=await upload(backend,localState,device);
      return {action:decision==='upload-first'?'upload-first':'uploaded',nextBase:{localHash:hash,remoteHash:hash},at:new Date().toISOString()};
    }
    if(decision==='download'){
      return {action:'download-pending',remoteState:remote.state,remoteHash:remote.hash,
        risks:security.collectRestoreRisks(remote.state),at:new Date().toISOString()};
    }
    // conflict：本地版先写冲突副本到远端 conflicts/，远端 latest 原样保留，等用户选择。
    const copyPath=core.conflictName('local');
    await backend.write(copyPath,JSON.stringify(syncableState(security,localState)));
    return {action:'conflict',conflictCopy:copyPath,remoteState:remote.state,remoteHash:remote.hash,
      risks:security.collectRestoreRisks(remote.state),at:new Date().toISOString()};
  }
  // 冲突时用户选「保留本地」：远端版先存冲突副本，再上传本地覆盖 latest。
  async function resolveKeepLocal(backend,localState,device=''){
    const remote=await readRemote(backend);
    let copyPath=null;
    if(remote){copyPath=core.conflictName('remote');await backend.write(copyPath,JSON.stringify(remote.state));}
    const hash=await upload(backend,localState,device);
    return {action:'uploaded',conflictCopy:copyPath,nextBase:{localHash:hash,remoteHash:hash},at:new Date().toISOString()};
  }
  return {syncNow,resolveKeepLocal,readRemote,upload,hashState:state=>hashState(core,syncableState(security,state))};
}
module.exports={createSync,folderBackend,webdavBackend,hashState};
