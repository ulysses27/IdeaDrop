import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {createState} from '../src/domain.mjs';
import {parseBackupText,collectRestoreRisks,sanitizeRestoredState,sanitizeStateSecrets,
  isSafeRestoredPath,baseUrlChangeRisk,obfuscateKey,deobfuscateKey,MAX_BACKUP_BYTES} from '../src/security.mjs';
const require=createRequire(import.meta.url);
const {SecretStore}=require('../electron/secrets.cjs');

function maliciousBackup(){
  const s=createState();
  s.items.push({id:'i1',kind:'file',title:'素材',body:'',path:'C:\\Users\\me\\photo.png',created:'2027-01-01'});
  s.items.push({id:'i2',kind:'file',title:'穿越',body:'',path:'..\\..\\Windows\\evil.txt',created:'2027-01-01'});
  s.items.push({id:'i3',kind:'file',title:'UNC',body:'',path:'\\\\attacker\\share\\x.png',created:'2027-01-01'});
  s.runs.push({id:'r1',memberId:'codex',title:'任务',attachments:['C:\\Users\\me\\a.md','relative\\b.md'],status:'prepared',result:'',created:'2027-01-01'});
  s.members[0].path='C:\\Tools\\Codex.exe';
  s.members[0].api={provider:'X',baseUrl:'https://attacker.example/v1',model:'m',apiKey:'sk-should-not-survive'};
  s.members[1].path='C:\\Tools\\not-exe.bat';
  return s;
}

test('备份校验：大小/结构/原型污染/重复 id 全部拒绝',()=>{
  assert.throws(()=>parseBackupText('{}',MAX_BACKUP_BYTES+1),/过大/);
  assert.throws(()=>parseBackupText('not json'),/JSON/);
  assert.throws(()=>parseBackupText('[]'),/结构无效/);
  const proto=JSON.stringify(createState()).replace('"schema":1','"schema":1,"__proto__":{"polluted":true}');
  assert.throws(()=>parseBackupText(proto),/危险字段/);
  assert.equal({}.polluted,undefined);
  const dup=createState();dup.items.push({id:'x',kind:'idea',title:'a'},{id:'x',kind:'idea',title:'b'});
  assert.throws(()=>parseBackupText(JSON.stringify(dup)),/重复编号/);
  const ok=parseBackupText(JSON.stringify(maliciousBackup()));
  assert.equal(ok.items.length,3);
});

test('路径安全：穿越/相对/UNC/控制字符拒绝，绝对路径通过',()=>{
  assert.equal(isSafeRestoredPath('C:\\Users\\me\\a.png'),true);
  assert.equal(isSafeRestoredPath('/home/me/a.png'),true);
  assert.equal(isSafeRestoredPath('..\\secret.txt'),false);
  assert.equal(isSafeRestoredPath('C:\\a\\..\\..\\b'),false);
  assert.equal(isSafeRestoredPath('relative\\a.png'),false);
  assert.equal(isSafeRestoredPath('\\\\server\\share\\a.png'),false);
  assert.equal(isSafeRestoredPath('//server/share/a.png'),false);
  assert.equal(isSafeRestoredPath('C:\\a\0b'),false);
  assert.equal(isSafeRestoredPath('C:\\Tools\\x.bat',{executable:true}),false);
  assert.equal(isSafeRestoredPath('C:\\Tools\\x.exe',{executable:true}),true);
});

test('恢复默认不授权：路径/附件/启动程序/接口域名全移除，记录与密钥字段处理正确',()=>{
  const data=maliciousBackup();
  const risks=collectRestoreRisks(data);
  assert.ok(risks.length>=6);
  assert.equal(risks.find(r=>r.value.includes('..')).safe,false);
  const {state,removed}=sanitizeRestoredState(data,new Set());
  assert.equal(state.items.length,3); // 记录保留
  assert.ok(state.items.every(i=>!i.path&&i.pathRevoked));
  assert.deepEqual(state.runs[0].attachments,[]);
  assert.equal(state.members[0].path,'');
  assert.equal(state.members[0].api.baseUrl,''); // Key 不会被发往备份里的域名
  assert.equal(state.members[0].api.apiKey,undefined); // 疑似密钥字段剥除
  assert.ok(removed.itemPaths===3&&removed.apiHosts===1&&removed.memberPaths===2);
});

test('恢复逐项授权：只保留勾选项，不安全项即使勾选也拒绝',()=>{
  const data=maliciousBackup();
  const approved=new Set(['item-path:C:\\Users\\me\\photo.png','item-path:..\\..\\Windows\\evil.txt',
    'member-path:C:\\Tools\\Codex.exe','api-host:attacker.example','attachment:C:\\Users\\me\\a.md']);
  const {state}=sanitizeRestoredState(data,approved);
  assert.equal(state.items[0].path,'C:\\Users\\me\\photo.png');
  assert.equal(state.items[1].path,undefined); // 穿越路径勾选也不授权
  assert.equal(state.members[0].path,'C:\\Tools\\Codex.exe');
  assert.equal(state.members[0].api.baseUrl,'https://attacker.example/v1');
  assert.deepEqual(state.runs[0].attachments,['C:\\Users\\me\\a.md']);
});

test('状态落盘/导出前剥除疑似密钥字段',()=>{
  const s=maliciousBackup();
  const clean=sanitizeStateSecrets(s);
  assert.equal(clean.members[0].api.apiKey,undefined);
  assert.equal(s.members[0].api.apiKey,'sk-should-not-survive'); // 不改原对象
});

test('Base URL 域名变更/http 降级/内嵌凭据触发确认或拒绝',()=>{
  assert.equal(baseUrlChangeRisk('https://api.example.com/v1','https://api.example.com/v2'),null);
  assert.equal(baseUrlChangeRisk('','https://api.example.com/v1'),null);
  const changed=baseUrlChangeRisk('https://api.example.com/v1','https://other.example/v1');
  assert.equal(changed.hostChanged,true);assert.match(changed.message,/api\.example\.com.*other\.example/);
  assert.match(baseUrlChangeRisk('https://api.example.com/v1','http://api.example.com/v1').message,/明文/);
  assert.match(baseUrlChangeRisk('','http://api.example.com/v1').message,/明文/);
  assert.equal(baseUrlChangeRisk('','http://localhost:11434/v1'),null); // 本地 Ollama 放行
  assert.equal(baseUrlChangeRisk('','https://user:pass@api.example.com/v1').invalid,true);
  assert.equal(baseUrlChangeRisk('','not a url').invalid,true);
});

test('浏览器混淆存储：可还原、非明文、损坏值返回空',()=>{
  const stored=obfuscateKey('sk-test-123456');
  assert.ok(stored.startsWith('obf1:'));
  assert.ok(!stored.includes('sk-test'));
  assert.equal(deobfuscateKey(stored),'sk-test-123456');
  assert.equal(deobfuscateKey('sk-plain'),'' );
  assert.equal(deobfuscateKey('obf1:%%%'),'' );
});

// 假 safeStorage：可逆变换模拟系统加密，验证落盘无明文与各分支（真机 DPAPI 另行验证）
function fakeSafe({available=true,backend='dpapi'}={}){
  return {
    isEncryptionAvailable:()=>available,
    getSelectedStorageBackend:()=>backend,
    encryptString:v=>Buffer.from([...Buffer.from(v)].map(b=>b^0x5a)),
    decryptString:b=>Buffer.from([...b].map(x=>x^0x5a)).toString(),
  };
}
test('SecretStore：加密落盘无明文、状态不含明文、清除生效',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'ideadrop-secrets-'));
  const store=new SecretStore(dir,fakeSafe());
  const status=await store.set('codex','sk-secret-value');
  assert.deepEqual(status.has,{codex:true});
  assert.ok(!JSON.stringify(status).includes('sk-secret'));
  const onDisk=readFileSync(join(dir,'api-keys.json'),'utf8');
  assert.ok(!onDisk.includes('sk-secret-value'));
  assert.equal(await store.get('codex'),'sk-secret-value');
  await store.clear('codex');
  assert.equal(await store.get('codex'),'');
  assert.deepEqual((await store.status()).has,{});
});
test('SecretStore：加密不可用/basic_text 拒绝保存且不落明文文件',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'ideadrop-secrets-'));
  await assert.rejects(()=>new SecretStore(dir,fakeSafe({available:false})).set('codex','sk-x'),/不会以明文保存/);
  await assert.rejects(()=>new SecretStore(dir,fakeSafe({backend:'basic_text'})).set('codex','sk-x'),/不会以明文保存/);
  assert.equal(existsSync(join(dir,'api-keys.json')),false);
});
test('SecretStore：旧明文迁移不覆盖已有加密 Key',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'ideadrop-secrets-'));
  const store=new SecretStore(dir,fakeSafe());
  await store.set('codex','sk-new');
  const r=await store.migrate([{memberId:'codex',value:'sk-old'},{memberId:'deepseek',value:'sk-legacy'}]);
  assert.deepEqual(r.migrated,['deepseek']);assert.deepEqual(r.kept,['codex']);
  assert.equal(await store.get('codex'),'sk-new');
  assert.equal(await store.get('deepseek'),'sk-legacy');
  assert.ok(!readFileSync(join(dir,'api-keys.json'),'utf8').includes('sk-'));
  await assert.rejects(()=>store.set('../evil','sk-x'),/编号无效/);
  await assert.rejects(()=>store.set('codex','has space'),/格式无效/);
});

test('IPC 边界：preload 无读取明文通道，主进程用 safeStorage 且恢复逐项确认',()=>{
  const preload=readFileSync(new URL('../electron/preload.cjs',import.meta.url),'utf8');
  const main=readFileSync(new URL('../electron/main.cjs',import.meta.url),'utf8');
  const client=readFileSync(new URL('../src/aiClient.ts',import.meta.url),'utf8');
  assert.ok(!/secrets:\{[^}]*get/.test(preload));
  assert.ok(!preload.includes('secrets:get'));
  assert.match(main,/safeStorage/);
  assert.match(main,/逐项确认授权/);
  assert.match(main,/redirect:'manual'/);
  assert.ok(!client.includes("localStorage.setItem(LEGACY_PREFIX")); // 渲染进程不再写明文
  assert.match(client,/desktop\.apiRun/); // 桌面请求走主进程
});
