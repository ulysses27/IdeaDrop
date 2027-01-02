// 孤儿密钥判定（纯逻辑）：已保存密钥的 id 若不再对应现存成员 / MCP server / WebDAV，即为孤儿，可清理。
// 密钥 id 约定：成员 = member.id；MCP = `mcp-<serverId>-<密钥名>`；WebDAV 密码 = 'webdav-password'。
export function mcpSecretIds(server){
  if(!server?.id)return [];
  const names=[...(server.headerKeys||[]),...(server.envKeys||[])];
  return [...new Set(names.filter(Boolean).map(name=>`mcp-${server.id}-${name}`))];
}
export function knownSecretIds(state){
  const known=new Set(['webdav-password']);
  for(const m of state?.members||[])if(m?.id)known.add(m.id);
  for(const server of state?.settings?.mcp?.servers||[])for(const id of mcpSecretIds(server))known.add(id);
  return known;
}
export function orphanSecretIds(storedIds,state){
  const known=knownSecretIds(state);
  return [...new Set((storedIds||[]).filter(id=>typeof id==='string'&&id&&!known.has(id)))].sort();
}
export function orphanSecretLabel(id){
  if(String(id).startsWith('mcp-'))return '已移除 MCP server 的密钥';
  return '已删除成员的 API Key';
}
