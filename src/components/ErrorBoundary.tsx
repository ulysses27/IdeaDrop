import React from 'react';

// 根部错误边界（审计第一批 #1/#2）：渲染崩溃不再白屏，给出导出原始数据 / 重置 / 重新加载出口。
// 原始数据导出尽力而为：浏览器版读 IndexedDB 主数据与 localStorage 镜像/草稿；
// 桌面版数据在本地文件里，这里只能导出浏览器侧缓存，界面文案会说明。

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function idbGet(key: string): Promise<any> {
  return new Promise(resolve => {
    try {
      const req = indexedDB.open('ideadrop', 1);
      req.onerror = () => resolve(undefined);
      req.onsuccess = () => {
        try {
          const r = req.result.transaction('kv').objectStore('kv').get(key);
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => resolve(undefined);
        } catch { resolve(undefined); }
      };
    } catch { resolve(undefined); }
  });
}

export async function exportRawData() {
  const local: Record<string, string | null> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('ideadrop')) local[k] = localStorage.getItem(k);
    }
  } catch { /* 存储不可读时仍导出能拿到的部分 */ }
  const [data, autoBackup] = await Promise.all([idbGet('data'), idbGet('autoBackup')]);
  download('IdeaDrop-原始数据.json', JSON.stringify({
    exportedAt: new Date().toISOString(),
    indexedDbData: data ?? null,
    indexedDbAutoBackup: autoBackup ?? null,
    localStorage: local,
  }, null, 2));
}

export async function resetLocalData() {
  if (!window.confirm('重置将清空浏览器里的工作台数据（IndexedDB 与本地缓存/草稿），此操作不可撤销。建议先导出原始数据。确定重置吗？')) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('ideadrop')) keys.push(k);
    }
    keys.forEach(k => localStorage.removeItem(k));
  } catch { /* 忽略，继续清 IDB */ }
  await new Promise<void>(resolve => {
    try {
      const req = indexedDB.deleteDatabase('ideadrop');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    } catch { resolve(); }
  });
  location.reload();
}

export function RecoveryActions({ onRestore }: { onRestore?: () => void }) {
  return <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
    {onRestore && <button className="primary" onClick={onRestore}>从备份恢复</button>}
    <button onClick={() => void exportRawData()}>导出原始数据</button>
    <button className="danger" onClick={() => void resetLocalData()}>重置本地数据</button>
    <button onClick={() => location.reload()}>重新加载</button>
  </div>;
}

export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('IdeaDrop 渲染错误', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="loading" role="alert">
      <h2>界面遇到了问题，数据还在</h2>
      <p>工作台渲染时出错，已停在这里避免白屏。可以先导出原始数据留底，再从备份恢复或重置。</p>
      <p className="muted">{String(this.state.error.message || this.state.error)}</p>
      <RecoveryActions />
    </div>;
  }
}
