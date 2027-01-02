// 25 AI 供应商预设 + 本机 AI 通用检测表（纯逻辑，可单测）。
// 供应商预设：选预设自动填 Base URL + 推荐模型，填完仍可改；自定义不填。
// 本机检测：面向每个下载使用者的电脑——按平台给常见 AI 应用/CLI 的候选路径与命令名，
// 主进程逐个探测（文件存在 / PATH 命令），结果逐个列出；检测不到走手动添加（选文件/填路径/填名称）。

export const AI_PROVIDER_PRESETS=[
  {id:'deepseek',label:'DeepSeek',baseUrl:'https://api.deepseek.com/v1',model:'deepseek-chat'},
  {id:'openai',label:'OpenAI',baseUrl:'https://api.openai.com/v1',model:'gpt-4o-mini'},
  {id:'moonshot',label:'Moonshot · Kimi',baseUrl:'https://api.moonshot.cn/v1',model:'moonshot-v1-8k'},
  {id:'qwen',label:'通义千问',baseUrl:'https://dashscope.aliyuncs.com/compatible-mode/v1',model:'qwen-plus'},
  {id:'zhipu',label:'智谱 GLM',baseUrl:'https://open.bigmodel.cn/api/paas/v4',model:'glm-4-flash'},
  {id:'siliconflow',label:'硅基流动',baseUrl:'https://api.siliconflow.cn/v1',model:'deepseek-ai/DeepSeek-V3'},
  {id:'ollama',label:'本地 Ollama',baseUrl:'http://127.0.0.1:11434/v1',model:'llama3.1'},
  {id:'custom',label:'自定义',baseUrl:'',model:''},
];
export function providerPreset(id){
  return AI_PROVIDER_PRESETS.find(p=>p.id===id)||null;
}
// 按已存 provider 文本/ Base URL 反推当前预设（旧数据 provider 是自由文本）。
export function matchProviderPreset(member){
  const api=member?.api||{};
  const byId=providerPreset(api.provider);
  if(byId)return byId.id;
  const text=String(api.provider||'').trim().toLowerCase();
  const url=String(api.baseUrl||'').trim().replace(/\/+$/,'').toLowerCase();
  for(const p of AI_PROVIDER_PRESETS){
    if(p.id==='custom')continue;
    if(text&&(text===p.id||text===p.label.toLowerCase()||p.label.toLowerCase().includes(text)))return p.id;
    if(url&&p.baseUrl&&url===p.baseUrl.toLowerCase())return p.id;
  }
  return 'custom';
}
// 应用预设：返回要写入的 api 字段；自定义只记 provider 名，不动 URL/模型。
export function applyProviderPreset(member,presetId){
  const preset=providerPreset(presetId);
  if(!preset)return null;
  if(preset.id==='custom')return {provider:'custom'};
  return {provider:preset.id,baseUrl:preset.baseUrl,model:preset.model};
}

// 本机 AI 目录：id 与默认成员 id 对齐（codex/deepseek/workbuddy），其余检测到可一键添加为成员。
// paths 按平台给候选（%LOCALAPPDATA% 等占位由主进程按当前用户环境展开）；commands 为 PATH 命令名。
export const LOCAL_AI_CATALOG=[
  {id:'codex',name:'Codex',kind:'CLI / 桌面应用',commands:['codex'],
   paths:{win32:['%LOCALAPPDATA%\\Programs\\Codex\\Codex.exe','%USERPROFILE%\\.codex\\bin\\codex.exe'],
          darwin:['/Applications/Codex.app','%HOME%/.local/bin/codex'],
          linux:['%HOME%/.local/bin/codex','/usr/local/bin/codex']}},
  {id:'claude-code',name:'Claude Code',kind:'CLI',commands:['claude'],
   paths:{win32:['%USERPROFILE%\\.local\\bin\\claude.exe','%APPDATA%\\npm\\claude.cmd'],
          darwin:['%HOME%/.local/bin/claude','/opt/homebrew/bin/claude','/usr/local/bin/claude'],
          linux:['%HOME%/.local/bin/claude','/usr/local/bin/claude']}},
  {id:'cursor',name:'Cursor',kind:'编辑器',commands:['cursor'],
   paths:{win32:['%LOCALAPPDATA%\\Programs\\Cursor\\Cursor.exe'],
          darwin:['/Applications/Cursor.app'],
          linux:['%HOME%/.local/bin/cursor','/usr/share/cursor/cursor','/opt/Cursor/cursor']}},
  {id:'workbuddy',name:'WorkBuddy',kind:'桌面应用',commands:['workbuddy'],
   paths:{win32:['%LOCALAPPDATA%\\Programs\\WorkBuddy\\WorkBuddy.exe'],
          darwin:['/Applications/WorkBuddy.app'],
          linux:['%HOME%/.local/bin/workbuddy']}},
  {id:'deepseek',name:'DeepSeek',kind:'桌面应用',commands:[],
   paths:{win32:['%LOCALAPPDATA%\\Programs\\DeepSeek Harness\\DeepSeek Harness.exe','%LOCALAPPDATA%\\Programs\\DeepSeek\\DeepSeek.exe'],
          darwin:['/Applications/DeepSeek.app'],
          linux:['%HOME%/.local/bin/deepseek']}},
  {id:'gemini-cli',name:'Gemini CLI',kind:'CLI',commands:['gemini'],
   paths:{win32:['%APPDATA%\\npm\\gemini.cmd'],
          darwin:['/opt/homebrew/bin/gemini','/usr/local/bin/gemini'],
          linux:['%HOME%/.local/bin/gemini','/usr/local/bin/gemini']}},
  {id:'ollama',name:'Ollama',kind:'本地模型',commands:['ollama'],
   paths:{win32:['%LOCALAPPDATA%\\Programs\\Ollama\\ollama app.exe','%LOCALAPPDATA%\\Programs\\Ollama\\ollama.exe'],
          darwin:['/Applications/Ollama.app','/usr/local/bin/ollama'],
          linux:['/usr/local/bin/ollama','/usr/bin/ollama']}},
  {id:'lm-studio',name:'LM Studio',kind:'本地模型',commands:[],
   paths:{win32:['%LOCALAPPDATA%\\Programs\\LM Studio\\LM Studio.exe'],
          darwin:['/Applications/LM Studio.app'],
          linux:['%HOME%/.local/bin/lm-studio']}},
  {id:'trae',name:'Trae',kind:'编辑器',commands:['trae'],
   paths:{win32:['%LOCALAPPDATA%\\Programs\\Trae\\Trae.exe'],
          darwin:['/Applications/Trae.app'],
          linux:['%HOME%/.local/bin/trae']}},
  {id:'windsurf',name:'Windsurf',kind:'编辑器',commands:['windsurf'],
   paths:{win32:['%LOCALAPPDATA%\\Programs\\Windsurf\\Windsurf.exe'],
          darwin:['/Applications/Windsurf.app'],
          linux:['%HOME%/.local/bin/windsurf']}},
  {id:'aider',name:'Aider',kind:'CLI',commands:['aider'],
   paths:{win32:['%USERPROFILE%\\.local\\bin\\aider.exe'],
          darwin:['%HOME%/.local/bin/aider','/opt/homebrew/bin/aider'],
          linux:['%HOME%/.local/bin/aider','/usr/local/bin/aider']}},
  {id:'openclaw',name:'OpenClaw',kind:'CLI',commands:['openclaw'],
   paths:{win32:['%APPDATA%\\npm\\openclaw.cmd'],
          darwin:['/opt/homebrew/bin/openclaw','/usr/local/bin/openclaw'],
          linux:['%HOME%/.local/bin/openclaw','/usr/local/bin/openclaw']}},
];

// 展开候选路径占位符（env 由主进程传入当前用户环境；缺失的占位整条丢弃，不拼假路径）。
export function expandDetectPaths(entry,platform,env={}){
  const list=entry?.paths?.[platform]||[];
  const out=[];
  for(const raw of list){
    let missing=false;
    const value=String(raw).replace(/%([A-Z_]+)%/g,(m,key)=>{
      const v=env[key]||(key==='HOME'?env.HOME:'');
      if(!v){missing=true;return m;}
      return v;
    });
    if(!missing&&value)out.push(value);
  }
  return out;
}
// PATH 命令候选：Windows 补 .exe/.cmd/.bat 后缀变体。
export function commandCandidates(entry,platform){
  const names=entry?.commands||[];
  if(platform!=='win32')return [...names];
  return names.flatMap(n=>[n+'.exe',n+'.cmd',n+'.bat',n]);
}
// 检测结果归一：逐个目录项一行，found 带 path+via，未找到 found:false（界面逐个列出，不静默）。
export function normalizeDetectResults(results){
  const byId=new Map((Array.isArray(results)?results:[]).map(r=>[r?.id,r]));
  return LOCAL_AI_CATALOG.map(entry=>{
    const r=byId.get(entry.id);
    const found=!!(r&&r.found&&typeof r.path==='string'&&r.path);
    return {id:entry.id,name:entry.name,kind:entry.kind,found,
      path:found?r.path:'',via:found?(r.via==='command'?'command':'path'):''};
  });
}
// 手动添加校验：名称必填；路径可空（只记名称）或绝对路径（win 盘符/UNC、posix / 开头）。
export function validateManualAi({name,path}={}){
  const cleanName=String(name||'').trim().slice(0,40);
  const cleanPath=String(path||'').trim().slice(0,600);
  if(!cleanName)return {ok:false,error:'先填这个 AI 的名称'};
  if(cleanPath&&!/^([a-zA-Z]:[\\/]|\\\\|\/)/.test(cleanPath))
    return {ok:false,error:'路径要填完整位置（以盘符或 / 开头），或留空只记名称'};
  return {ok:true,name:cleanName,path:cleanPath};
}
