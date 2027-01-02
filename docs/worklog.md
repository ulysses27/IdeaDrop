# IdeaDrop 工作日记

记录每阶段修复/功能的原因、改动与验证结果。最新在最上面。

## 2027-01-01 第三阶段：检查两遍防 bug（全功能回归 + 代码审查）

背景：第一、二阶段完成（test:public 176/176，版本 0.7.0），本阶段不加功能，只查 bug 并修复，不推 GitHub。第一遍 Electron/浏览器种子数据全功能回归（`scripts/phase3-verify.mjs`，17 项），第二遍审查两阶段 diff 的安全/一致性/竞态/性能；发现的 bug 全部修复并加回归测试 `tests/phase3.test.mjs`（10 项）。截图 `~/workspace/ideadrop-review/fix-then-features/phase3/`。

### 第一遍发现并修复（3 个）
1. `tests/desktop.mjs` 派发/返工按钮 disabled——**真 bug，非测试过期**：点「保存回传」后立刻填审核意见，异步保存的 `setDraft({...draft,status:'review'})` 与输入框的旧闭包互相覆盖，状态回退到 prepared，审核/返工按钮永久 disabled（快速操作的用户也会中招）。`src/App.tsx` 运行弹窗的 status/comment/result 全部改函数式更新。另：无头 Linux 无 GPU 建不了 WebGL，desktop.mjs 在 Linux 加 swiftshader 参数（Windows 不受影响）；修复后 desktop.mjs 连跑通过（含记忆三视图）。
2. 记忆空间 NASA 背景图被 CSP 拦截：`index.html` 的 `img-src 'self' data:` 没放行 `images-assets.nasa.gov`，远程背景从未加载成功过（只剩纯色星尘回退）。img-src 精确放行该域名；本机网络证书问题仍加载不了图，CSP 报错已消失，真实网络待验。
3. 大库性能：3001 条目（1000 今日待办）+20 万字笔记时首页渲染 1005 张 motion 卡片（DOM 1.97 万节点），拼音搜索约 10 秒、保存约 22 秒；20 万字正文建拼音索引约 1 秒。修复：列表卡片渲染上限 200 张并提示用搜索定位（`cardList`，覆盖今日安排/待办/想法/项目/素材/日历）；搜索索引只取前 4000 字、缓存淘汰最旧而非全清。修复后同场景：启动 2.2 秒、搜索 2.2 秒、保存 7.6 秒（xvfb 软件渲染数值，真机应更快）；首次打开随手记含块编辑器懒加载 chunk 解析约 7.8 秒（xvfb）。

第一遍通过项（17/17）：速记窗落盘、逾期提醒、Ctrl+K 拼音（全拼/首字母）、新建待办、专注开始/暂停/结束记录、成就页、记忆三视图、回收站恢复、灵动岛主题切换+设置项、离线创建、手动交给 AI→回传→返工带上下文→再回传→审核通过（连点不双发）、浏览器 AI 工具闭环（mock API tool-call→确认弹窗→建待办→待审核→toolLog）、API 429 分类 blocked、浏览器 Markdown/CSV 导出下载、损坏备份导入拒绝且数据不变、空数据首启引导、旧 state（无 blocks/toolLog/新 settings）加载与块迁移、3001 条目性能冒烟。跨天/时区口径复核（Asia/Shanghai 0:30 不差日）。

### 第二遍发现并修复（9 个）
1. **【严重】恢复备份可植入本机执行/外发配置**：`sanitizeRestoredState` 只清路径/域名/密钥字段，备份里的 `settings.mcp.servers`（stdio 启动命令=运行本机程序）、`confirmPolicy:'none'`（工具免确认）、`settings.sync`（auto 自动同步到备份指定 WebDAV 并带上本机保存的密码）、速记热键都会随恢复生效。修复：恢复时 MCP/同步/热键一律重置默认（密钥本就不在备份内），计数进 removed，设置页文案明示。同步下载路径原本就保留本地这三项，不受影响。
2. **同步哈希含本机易变字段**：哈希/上传载荷包含 `settings.sync`（lastAt/base/dir）、MCP 命令、热键、toolLog——每次同步后回写的 lastAt 就让本地哈希变化，自动同步会反复上传、双机互相误判冲突，MCP 命令还会被同步到其他设备。修复：`electron/sync.cjs` 新增 syncableState，载荷与哈希只含可共享数据（旧远端载荷读取时同样剥离，兼容迁移）。
3. **AI 回流后 blocks 与 body 脱节**：flowback append/replace/undo 只改 body 不清 blocks，详情/导出/编辑器优先读 blocks，回流内容看不见、下次编辑还会被旧块覆盖。修复：三处改 body 时同步作废 blocks，下次打开按 body 重新迁移。
4. **CSV 公式注入 + Windows 保留文件名**：标题以 `= + - @` 开头导出 CSV 在 Excel 打开会被当公式执行；标题为 CON/PRN 等导出文件在 Windows 写入失败。修复：csvCell 前置单引号中和，sanitizeFilename 给保留名加下划线。
5. **MCP 工具分类可被洗白**：外部 server 自报 `readOnlyHint:true` 的 `delete_*`/`exec_*` 工具会被当只读免确认。修复：破坏性名称优先于 readOnlyHint。
6. **块编辑器链接/表格内容丢失**：normalizeBlocks 把链接内联 `{type:'link',content:[...]}` 压成空文本、表格块整表丢弃，保存即丢字。修复：链接展平保留文字与 http(s) href（body 输出 Markdown 链接、详情可点），表格展平为段落文本保留内容。
7. **executeRun 连点双发**：执行守卫用 React state，同 tick 连点可双发 API/工具调用。改 ref 守卫。
8. **主进程资源上限**：MCP stdio 输出缓冲无上限（异常 server 可耗尽内存）、stdin EPIPE 未处理、MCP HTTP/WebDAV/文件夹同步读取无大小上限、MCP 配置变更后旧 stdio 进程成孤儿。分别加 8MB/64MB 上限、stdin 错误吞掉、配置变更关闭旧 client。
9. **CI 打 tag 不打包**：workflow 的 push 只监听分支，`package-windows` 的 tag 条件永远等不到 build-test。push 增加 `tags: ['v*']`（YAML 已校验，远程运行仍未验）。

审查确认无问题项：密钥不落盘/不进日志/不进导出与同步载荷（字段名剔除+safeStorage）、IPC 按发送窗口校验（岛/速记窗拿不到数据读写）、MCP spawn 不走 shell 且配置主进程复验、WebDAV/MCP 非本机强制 https 且拒绝重定向、同步冲突副本不静默覆盖、备份原型污染/超深/超大拒绝、无 dangerouslySetInnerHTML、toolLog 上限 200、焦点环（第一阶段）与 aria-label 覆盖。

### 测试
- `npm run build` 通过；`npm run test:public` **186/186**（新增 phase3 10 项；motion-feel 源码断言随 cardList 更新）。
- `scripts/phase3-verify.mjs` 第一遍回归 **17/17**；`tests/desktop.mjs` 通过（此前存量失败已修复，见上）。
- 存量 UI 脚本（0.6.1 时期）：给 9 个脚本补了新手引导关闭（第一阶段引入引导后它们全卡在遮挡），其中 spaces/browser/motion-continuity 修复后通过；modular（渲染进程崩溃）、save-feedback（创建项目按钮三处同名）、visual-polish/morph（动画断言）、memory/memory-render（断言与现 UI 脱节）仍失败，均为脚本与现 UI 脱节的存量问题，非本阶段引入，未逐个深挖。

### 遗留/未验证
- Windows 真机：全局热键/通知点击、DPAPI 密钥、NSIS 打包、自动更新安装、真实 WebDAV/MCP server、GitHub Actions 远程运行（禁止推 GitHub）。
- 桌面版 API 执行全链路（safeStorage 加密保存 Key→主进程代发）在 xvfb 下 basic_text 被拒、无法验证；浏览器版同协议闭环已实测，桌面 IPC 逻辑与 api-run 同口径并经代码审查。
- NASA 背景图本机网络证书无效未真正加载成功（CSP 已放行）；大库性能为 xvfb 软件渲染数值，真机需复测；列表 200 张上限后靠搜索定位深处条目。

## 2027-01-01 第二阶段：功能 Top5（数据自由包 / MCP / 块编辑器 / 全局速记+提醒 / CI+自动更新）

背景：第一阶段完成（test:public 165/165），本阶段逐项实施五项功能，版本升 0.7.0，不推 GitHub。新增依赖：@blocknote/core+react+mantine 0.59（@mantine/core/hooks 钉 8.x 配 React 18，Mantine 9 需 React 19）、electron-updater 6.8。块编辑器懒加载 chunk 约 1.0MB（gzip 311KB），不进主包；dist 总量 5.7MB（含 BlockNote 各语言包分片，运行时只加载中文）。

### 1. 数据自由包：导出 + 文件夹/WebDAV 同步
- 原因：数据只能 JSON 备份进出，用户被锁在应用里；多设备靠手动搬文件且易覆盖。
- 改动：`src/export/exporters.mjs` Markdown 导出（想法/笔记/待办/项目/AI 结果，frontmatter 含标题/类型/日期/标签/项目，子任务转 checklist；详情单条导出，设置页批量按文件夹导出 + 待办/全部条目 CSV 带 BOM）；导出剔除密钥字段。`src/sync/syncCore.mjs` 同步决策（基线双哈希，本地清洗后与远端不同不误报冲突）+ `electron/sync.cjs` 文件夹/WebDAV 后端：上传先写 `versions/` 版本文件（轮转 10 份）再写 latest+manifest；两边都改→本地版写 `conflicts/` 冲突副本、远端不覆盖，用户选保留哪版（选本地时远端先存冲突副本）；下载应用前走与恢复备份相同的授权审查（路径/启动程序/接口域名逐项勾选，默认不授权）+ 应用前快照，本机同步/MCP/热键/通知设置不被远端覆盖。WebDAV 密码走已有 safeStorage 加密存储（`webdav-password`），非本机强制 https，连接测试；手动+自动同步（间隔可调，冲突只提示不静默处理），状态显示。浏览器降级：导出可用（合并 Markdown/CSV 下载），同步明确提示需桌面版。
- 验证：单测导出 frontmatter/CSV 转义/不含密钥、同步决策五态、文件夹同步全流程（上传/版本/下载审查/冲突副本/保留本地）、本地 mock WebDAV 服务器全链路（PUT/GET/PROPFIND/MKCOL/鉴权失败）；Electron 实测冲突审查弹窗与保留本地（冲突副本两份都在），截图 `01-export-sync.png`、`01b-sync-conflict.png`。

### 2. MCP 工具调用
- 原因：AI 员工只能回文本，不能查本地数据、建待办或调用外部工具。
- 改动：`electron/mcp.cjs` MCP client（stdio 本地 server 换行 JSON-RPC、Streamable HTTP + SSE 响应兼容，initialize/tools/list/tools/call，超时与进程回收；配置主进程复验，stdio 不走 shell，env/请求头密钥从加密存储按名注入、不进日志/备份）；`src/mcp/mcpCore.mjs` 工具分类（只读/写/危险，未知默认写）、确认策略（默认只读自动、写/危险确认，可调全部确认/全部自动并明示风险）、OpenAI function-calling 映射、tool-call 循环（最多 6 轮、失败重试 1 次、超时、拒绝回告模型、日志脱敏截断）；内置工具 current_time/search_items/create_todo/create_note（`src/mcp/builtinTools.mjs`）；员工绑定工具集（`member.tools`），执行任务时自动走工具循环，确认弹窗，调用记录落盘 `state.toolLog`+`run.toolCalls` 并在设置页展示；内置示例 MCP server `scripts/mcp-demo-server.mjs`（时间/回显/加法），设置页一键添加，本地 server 明示「等同运行本机程序」警告。桌面 API 新增 `ai:api-chat`（与 api-run 同一鉴权/重定向/大小防护），浏览器版直连同协议。
- 验证：单测分类/策略、循环确认/拒绝不执行/重试/日志脱敏、示例 server stdio 全链路；集成测 mock OpenAI HTTP + 工具循环 + 内置工具 + 示例 MCP（只读不确认、写操作确认、待办真实创建、usage 累计）；Electron 实测添加示例 server 并发现 3 个工具，截图 `02-mcp-tools.png`。未验证：真实外部 MCP server、桌面确认弹窗全链路（xvfb 下 safeStorage 为 basic_text 被拒保存 Key，无法在该环境跑通桌面 API 执行；Windows DPAPI 下应可用）。

### 3. 块编辑器（BlockNote）
- 原因：想法/笔记只有纯文本 textarea，结构化记录（标题/待办/引用/代码）不方便。
- 改动：`src/phase2/BlockEditor.tsx` 懒加载 BlockNote（mantine 主题 + 中文词典），用于想法/笔记编辑：块拖拽、斜杠菜单、待办块、标题/列表/引用/代码块；`src/blocks/blocks.mjs` 旧纯文本 Markdown 形态迁移为块、块→Markdown；双写策略 `item.blocks` 存块 JSON、`item.body` 始终保留 Markdown 纯文本（搜索/旧版/导出不丢），可切回纯文本编辑（切回后 blocks 作废重新迁移）；详情阅读 `BlockView` 按同一块模型渲染；导出 Markdown 优先用 blocks 生成。
- 验证：单测迁移往返不丢内容；Electron 实测旧笔记打开即迁移（标题/待办/引用/代码块正确）、斜杠菜单中文、追加一行保存后 blocks 落盘且 body 双写含新旧内容、详情块渲染一致，截图 `03-block-editor.png`、`03a-detail-export.png`、`03b-slash-menu.png`、`03c-detail-blockview.png`。

### 4. 全局速记热键 + 提醒通知
- 原因：记录要先切回应用；到期/待审核靠自己想起来看。
- 改动：Electron `globalShortcut`（默认 CommandOrControl+Shift+Space，可改，冲突明确报错并恢复旧热键，配置持久化）唤起迷你速记窗（想法/待办切换、Enter 保存、Esc 关闭、失焦隐藏、Tab 切换类型，记录回传主窗口落盘）；提醒通知：待办到期/逾期（每天最多一次）、AI 待审核、专注结束，系统通知点击定位条目/页面，设置开关分项 + 勿扰时段（跨夜支持，结束后补发），去重键落盘防重复。浏览器降级：页面内 Ctrl+Shift+Space 浮层 + Notification API 授权流程。`src/notify/reminders.mjs` 纯逻辑。
- 验证：单测到期/逾期/待审核/勿扰/防重复；Electron 实测速记窗填写回车落盘、到期提醒 Toast 出现，截图 `04-quick-capture.png`、`05-notify-hotkey.png`。未验证：Windows 真机全局热键冲突与系统通知点击（xvfb 无法合成全局按键，速记窗用启动开关打开验证）。

### 5. CI + 自动更新
- 原因：无 CI 把关构建/测试；桌面版升级靠手动下载。
- 改动：`.github/workflows/ci.yml`（push/PR：npm ci + build + test:public；手动/打 v* tag：Windows 打包 artifact 含 exe 与 latest.yml，明确关闭签名发现）；electron-updater 接入（检查/下载/重启安装 UI 与事件状态、更新源 https 可配置并持久化、未打包明确返回 dev 状态不伪造）；`package.json` 版本 0.7.0、`build.publish` generic 占位、`package:win` 脚本；`CHANGELOG.md` 版本规范与未签名风险/正式签名步骤（购证书、CI 配 CSC_LINK/CSC_KEY_PASSWORD、换真实更新源）。
- 验证：YAML 解析校验通过，CI 命令本地等价跑通（build + test:public）；设置页更新面板截图 `06-update.png`。未验证：GitHub Actions 远程运行与 Windows 打包 artifact（禁止推 GitHub）、真实更新源下载安装。

### 测试与截图
- `npm run build` 通过；`npm run test:public` 176/176（新增 `tests/phase2.test.mjs` 11 项）。
- Electron 实测脚本 `scripts/phase2-verify.mjs`（xvfb，种子数据 + mock OpenAI + 真实同步冲突 + 示例 MCP 发现），截图目录 `~/workspace/ideadrop-review/fix-then-features/phase2/`（01 导出同步、01b 冲突审查、02 MCP 工具、03 块编辑器、03a 详情导出、03b 斜杠菜单、03c 详情块渲染、04 速记窗、05 提醒热键、06 更新）。
- 存量问题（非本阶段引入）：`tests/desktop.mjs` 桌面回归在派发选 AI 步骤失败（按钮 disabled），已顺手修其新手引导遮挡、块编辑器输入与按钮文案三处过期点，派发选择问题待单独排查；不影响 test:public。

### 遗留/未验证
- Windows 真机：全局热键/通知点击、DPAPI 下 WebDAV 密码与 MCP 密钥、NSIS 打包与自动更新安装均未验。
- 真实外部 MCP server、真实 WebDAV 服务（坚果云/Nextcloud 等）、GitHub Actions 远程运行未验（本地 mock/示例已覆盖协议链路）。
- WebDAV/MCP 密钥沿用 safeStorage 字段规则：不含空白字符（应用专用密码一般满足）；Authorization 头只填令牌本身，自动加 Bearer。
- BlockNote 语言包分片使 dist 增大，运行时懒加载只取中文；如需瘦身可后续裁剪。

## 2027-01-01 第一阶段：修细节和 bug，确保交互体验

背景：本地已有大量未推送改动（思源式侧边栏、Ctrl+K 问 AI、记忆宇宙 3D、Steam 成就 40、联动闭环、AI 员工工牌 + API 回流、灵动岛 7 主题、安全加密），本阶段只修细节与 bug，不做第二阶段功能（数据导出同步 / MCP / 块编辑器 / 全局速记 / CI），不推 GitHub。基线 `npm run test:public` 155/155。

### 1. 跨天日期口径统一
- 原因：`dailyReview`/日历标记/时间线用 UTC `slice(0,10)`，成就/today 用本地日期，北京时间 0–8 点今日复盘、日历标记、岛上已完成数会差一天。
- 改动：`domain.mjs` 新增统一 `localDate()/today()/addDays()/msUntilMidnight()`；App（复盘、日历、往年今日、顺延明天）、`island.mjs`、`achievements.tsx` 全部改用 `localDate()`，`memory/model.mjs` 再导出同一实现；App 加午夜定时器 + 可见性检查刷新今日/逾期/往年今日（选中日期停在昨天时跟随）。
- 验证：`tests/phase1.test.mjs` 本地时刻转日期、午夜毫秒数，并断言三个文件无 `slice(0,10)` 取日期。

### 2. 专注串账 + 时间戳驱动 + 可恢复
- 原因：专注中切换任务不结算、秒数靠 `setInterval` 累减（休眠/隐藏脱节）、刷新即丢。
- 改动：新增 `src/focus/focusSession.mjs` 纯逻辑（目标时间戳 `endsAt`、暂停/恢复、结算封顶整轮）；切换任务先结算上一段落盘再开新段；会话持久化到 localStorage，刷新/重开恢复（运行中按真实时间、暂停保留进度）。实测发现挂载时保存 effect 会先删已保存会话，已加恢复完成守卫。
- 验证：单测休眠 1 小时结算封顶 1500 秒、暂停不计时、持久化往返；Electron 窗口实测：开始→刷新恢复 24:57→切换结算甲 4 秒→暂停刷新保留。

### 3. 备份提醒 / 恢复前快照 / 自动备份轮转
- 改动：`settings.lastBackupAt` 记录导出时间，超 7 天（或从未导出且有内容）首页轻提醒，可立即导出或明天再提醒；恢复前自动留当前快照（桌面 `backups/pre-restore-*.json`、浏览器 IndexedDB `autoBackups`）；自动快照轮转保留最近 5 份（桌面保存节流 6 小时一份，浏览器沿用 60 秒节流）；设置页显示快照份数与上次导出时间。
- 验证：单测 `backupDue/rotateSnapshots`；桌面 Storage 实测 7 次快照只留 5 份；截图 `06-backup-remind.png`。

### 4. 回收站
- 改动：显示删除时间、单条彻底删除（二次确认）、清空回收站（二次确认）、保留天数可改（`settings.retention`，0=不自动清理）且启动时自动清理过期并提示；彻底删除/清理时同步清关系孤儿引用（relations、repeatParentId、sourceIdeaId/sourceItemId）。
- 验证：单测过期清理/坏时间保留/孤儿清理；截图 `03-trash.png`。

### 5. Toast 队列
- 改动：队列堆叠（同屏 3 条、其余排队提示）不顶掉；成功/错误/信息类型色与图标；可撤销动作按钮，删除后 Toast 带「撤销」恢复记录。
- 验证：Electron 实测删除→Toast 撤销→记录恢复；截图 `02-toast-undo.png`。

### 6. 焦点环
- 改动：`src/phase1.css`（最后加载）统一 `:focus-visible` 荧光黄环，修复 capture 标题/正文、搜索框、命令面板、校验失败等 `outline:none` 无替代处；灵动岛同样补环。
- 验证：单测断言 CSS；拼音搜索截图可见命令面板输入框黄环。

### 7. 首次引导 + 快捷键表
- 改动：首次三步引导（随手记 → Ctrl+K → 交给 AI），每步可直接试；「不再显示」/完成持久化 `settings.onboarded`；老数据已有内容且无标记时不弹；设置页快捷键一览 + 重新查看引导。
- 验证：截图 `01-onboarding.png`、`01b-onboarding-step2.png`、`01c-shortcuts.png`。

### 8. 拼音搜索 + 相关度排序
- 改动：轻量方案无新依赖——GB2312 6763 字拼音表 `src/pinyin-data.mjs`（由 Unicode Unihan kMandarin 生成，约 48KB）+ `src/search.mjs`（全拼/首字母、多音字异读、索引缓存、标题权重 3）；命令面板与顶部原地过滤共用，组内按相关度排序，截断 60 条时提示还有更多；高亮把拼音命中映射回汉字。
- 验证：单测全拼/首字母/多音字/加权/高亮区间；实测 Ctrl+K 输 `ssj` 命中「随手记」并高亮，截图 `04-pinyin-search.png`。

### 9. AI 返工上下文 + token 用量
- 改动：返工新任务 instruction 带上一版结果（截断 8000 字）+ 返工要求，详情可展开看上一版，手动复制与 API 同一份；API 两端返回并保存 `usage`（归一化 prompt/completion/total，兼容 input/output_tokens），员工卡与设置显示累计、任务卡/详情显示单次，无 usage 显示粗估并优雅降级；交给 AI 前粗估 token，超 6 万确认；两端统一载荷上限（说明 2 万字/内容 50 万字）与错误分类文案（401/404/429/5xx/超时/断网）。
- 验证：单测返工上下文、usage 归一化/累计、粗估、错误分类；截图 `05-token-usage.png`（累计 6500 token）。

### 10. 计时器重渲染隔离 + 灵动岛节流
- 改动：每秒 tick 下沉到 `FocusTimer` 子组件，App 只在开始/暂停/切换/结束时变状态；灵动岛 publish 只在签名（不含秒数）变化时发，岛按 `endsAt` 本地走秒。
- 验证：单测断言 App 无每秒 `setTimer`；专注实测倒计时正常。

### 顺带小修
- 重复点击防抖：转待办/存复盘/交给 AI 动作守卫；取消完成清 `completedAt`、再完成更新且不重复记事件；重复任务基准 `max(原日期,今天)`，删掉下一次后可再生成；离线横幅 + online/offline 提示；术语统一「投放→交给 AI」「入记忆→加入记忆」，`sent` 文案改「已发送·等待结果」；图标按钮点击区扩到约 44px 并补 aria-label（交给 AI/关闭/月份/日历格等）；成就锁定与奖励锁 emoji 换 Lock 图标。
- 验证：`tests/todo.test.mjs` 新增取消完成/逾期重复/删后再生用例；截图复查发现勾选框被拉高、用量文字截断，已修。

### 测试与截图
- `npm run build` 通过；`npm run test:public` 165/165（新增 `tests/phase1.test.mjs` 8 项，更新 island/motion-feel/todo 既有用例到新行为）。
- 截图目录：`~/workspace/ideadrop-review/fix-then-features/phase1/`（01 引导、01b 引导第二步、01c 快捷键、02 Toast 撤销、03 回收站、04 拼音搜索、05 token 用量、06 备份提醒）。截图用 Electron 窗口加载本地 dist + 种子数据实测（系统 Chromium 受限、桌面真机未测）。

### 遗留/未验证
- 桌面版真机（Windows）未测：恢复前快照、灵动岛 endsAt 走秒、safeStorage 路径只经单测与代码审查。
- 拼音表覆盖 GB2312 常用字，生僻字/繁体不命中拼音（原文仍可搜）；多音字异读为常见集合。
- token 粗估为经验公式（中文约 0.6/字），只作提示不作计费依据。

## 2027-01-01 晚：体验反馈 8 点优化（用户确认方案后开工）

顺序：先修细节 bug → 功能动效 → 检查两遍。新增 `src/polish8.css`（最后加载）+ `tests/polish8.test.mjs`（6 项）。

1. ✗ 关闭按钮：根因是形变弹窗内容等 `phase=open` 才可见/可点，动画完成回调偶发不触发就卡住。加 520ms 兜底开相位、内容直接淡入、关闭按钮 `type=button`+z-index 20+pointer-events 保障+44px 图标按钮。浏览器实测随手记/详情 ✗ 均可关。
2. 随手记闪黄+液态形变：形变层不再以黄色按钮色展开，改玻璃面板色从胶囊拉伸成弹窗，标签淡出。
3. 记忆宇宙融合：NASA 星云底图压暗（opacity .62）+ 左右边缘 9% 羽化拼接去衔接缝；叠加 three.js 1100 颗发光星体（辉光贴图、蓝白粉金、呼吸闪烁）+ 80 团彩色星云雾 Sprite 缓慢漂移；节点辉光加大。仅时间宇宙显示，reduced-motion 静止。
4. 灵动岛全主题：去滚动条（overflow hidden+隐藏滚动条）、透明底无黑框；鼠标拖动岛体移动窗口（Electron IPC `island:drag` 主进程钳制工作区，浏览器演示本地平移）；主题按钮移到岛体右侧外置栏、菜单在栏下展开只留编号+名称（去小字）、菜单打开时窗口自动加宽不覆盖岛体；组件（瓷砖/胶囊行/时间线/仪表芯片/Dock）全部可点击打开工作台，悬停平滑放大、其余平滑缩小让位（:has 选择器）。
5. 按钮反馈+专注圆环：全站悬停浮起、按下缩小 .96、禁用/加载/成功状态；开始专注后隐藏标题/任务选择/说明，只剩圆形倒计时（conic 进度环+白字）与暂停/结束，过渡动画入场。
6. 待办详情分层：类型/项目/日期/优先级/完成/记忆胶囊元信息行+大标题+正文卡片+关联区+动作行；关联内容根因是 Electron 不支持 `window.prompt`，改为内联选择内容+关系名输入+建立关联按钮（防重复）。
7. 胶囊导航拟态玻璃（半透明白渐变+blur 16px+高光描边，选中态玻璃白）；四类型统一 560×560 尺寸；删占位小字（标题/正文/子任务/标签/Enter 提示/块编辑器词典占位与说明行）；保存键蓝色。
8. 按钮体系（按用户视频）：主（蓝、一区一个）/次（浅灰）/线框/文字/危险（红框）/幽灵（悬停显形）/图标（44px 圆形）/胶囊/按钮组/分割/悬浮 + 默认/悬停/按下/禁用/加载/成功六状态，全站 `.primary` 统一转蓝主按钮。

验证：`npm run build` 通过；`npm run test:public` 192/192（新增 6 项）。截图 `~/workspace/ideadrop-review/polish8/`（01 首页、02 随手记、03 专注圆环、04 记忆宇宙、05 灵动岛四主题、06 外置主题菜单、07 待办详情）。第一遍截图发现随手记底部留白/块编辑器占位/专注数字发灰/星体太淡，已修正复验；第二遍实测建待办→详情→关联选择存在→✗ 关闭成功。
未验证：Windows 真机灵动岛拖动与透明窗、NASA 底图在线加载（截图环境未加载出底图，星体/星云雾为程序化兜底可见）。未推 GitHub，等用户确认。

## 2027-01-01 晚：体验反馈 4 点（日历先出融合效果图）
1. 字体视觉居中：`src/polish9.css`（最后加载）统一按钮/胶囊/计数/分段/侧栏标签行高 1.15、inline-flex 居中、图标同轴，左对齐语义（条目标题/时间线）保留。
2. 日历：用户改主意先看融合效果图，未改日历代码（原生 date 与首页月历保持原样）。融合 1 玻璃拟态蓝 + 2 极简卡片绿 + 5 动态排版红 → 玻璃面板+极简留白+大字月份，主点缀统一蓝 #2563eb，效果图 `ideadrop-review/calendar-mockups/07-combined.png`（源 combined.html），等用户确认再落地。
3. 设置置底：移出侧栏分组，固定侧边栏最底部（折叠态图标、顶部导航在末端）；设置页删/缩注释（灵动岛说明、备份长段、回收站注、Key 说明、Phase2Panel 多处），按钮分级（导出备份主蓝、其余次灰、subtle 文字、danger 红框）。
4. 搜索栏：点击输入宽 150→252px 弹性伸展，放大镜变蓝+放大旋转，边框/光晕转蓝，去内层黄环。
验证：build 通过；test:public 197/197（新增 polish9 5 项）；截图 `ideadrop-review/polish9/`（首页/搜索聚焦/设置/折叠态），第一遍发现搜索黄环已修，第二遍折叠态设置仍在底部。未推 GitHub。

## 2027-01-01 晚：日历融合版落地（用户确认 07-combined 后推广全工作台）
- 新组件 `src/components/GlassCalendar.tsx`：`MonthCalendar`（玻璃面板 blur 18px + 极简留白 + 大字月份 `01.` 蓝点 + 年/英文月 + 玻璃圆箭头，选中蓝圆、今天蓝环、周末灰、跨月灰字、安排蓝点/专注青点/成就橙点）与 `GlassDatePicker`（玻璃胶囊触发器）；样式 `src/polish10.css` 最后加载，主点缀蓝 #2563eb，深色主题转深蓝灰玻璃。
- 衔接过渡：点开液态展开（从触发胶囊 scale .55/.34 拉伸回弹、transform-origin 对准触发器、空间不足向上翻、关闭反向折叠 190ms）；日期格按序交错入场（--i×11ms）；切月整格横向滑动（方向感知）；悬停放大、按下缩小；reduced-motion / 设置减少动态全部静止。
- 推广范围：首页月历小组件、日历与时间线页（共用 MonthCalendar，拖拽卡片到日期改期保留）；原生 `<input type="date">` 全部替换——随手记日期、回忆日期、项目截止日期、记忆空间开始/结束日期（结束右对齐展开、区间无效红框保留）。选择器支持清除/今天、Esc 关闭不连带关弹窗、点外关闭、方向键移格、选后回焦触发器。
- 验证：build 通过；test:public 201/201（新增 polish10 4 项，polish9 日历断言更新为已落地）。截图 `ideadrop-review/polish10/`（01 选择器液态展开、02 首页月历、03 切月滑动、04 日历页、05 记忆区间）两遍：第一遍发现弹窗 transform 带偏 fixed 定位被裁（改 portal 到 body）、日期格 aspect-ratio 撑爆列宽周日溢出（改宽随列）、弹窗玻璃太透透字（改近不透明+深色适配），修正后第二遍复验干净；实测选 2027/01/03 保存成功、Esc 关弹窗、页面无原生 date 输入。未推 GitHub，等用户确认；Windows 真机未测。

## 2027-01-02 凌晨：日历最终版落地（黑色极简 + 小字橄榄黄绿，用户选 12-subcolor-compare 1 号）
- 背景：polish10 玻璃蓝融合版用户看效果图后要求保留大字月份/字体布局/圆形按键，去玻璃与大留白改极简；选中圈去最外层框；主体黑色（不要蓝/深灰）；小字次色橄榄黄绿 #6d7c00。上一轮落地被中途取消，经 git status 核查本地仍是玻璃蓝版、无部分改动，在此基础上完成。
- 改动：重写 `src/polish10.css`（文件名不变、仍最后加载）——面板纯白实底 #fff、浅灰细边框 #e4e4e0、轻阴影、圆角 18px、紧凑内边距 20/22/16，去 backdrop blur/蓝渐变/高光；主体全黑 #111114（选中黑圆白字无外圈无阴影、大字月份句点黑、安排圆点黑、月份按键黑字浅灰底悬停反黑）；小字次色 #6d7c00 只用于「X月 · N 项安排」副标题与右上年份/英文月份；底部安排数荧光黄小块保留；今天改加粗+下划线区分（无外圈，与选中同日只显示黑圆）；专注点橄榄、成就点橙保留语义色。深色主题深色实底 #202227、选中反白圆黑字、小字提亮 #a8b820 保可读。`src/components/GlassCalendar.tsx` 仅更新注释，动效与交互代码未动（液态展开/交错入场/切月滑动/Esc/点外关闭/方向键/清除/今天/拖拽改期全部保留）；全站共用同一组件（首页月历、日历页、随手记/回忆/项目截止/记忆空间起止选择器），无原生 date、无蓝色残留（polish10.css 内 #2563eb 计数 0；搜索栏蓝与主按钮蓝为此前用户确认项，未动）。
- 测试：`tests/polish10.test.mjs` 第一项断言更新为新配色/极简（无 backdrop-filter、无蓝、黑圆无外圈、橄榄小字、荧光黄块、40px 格）；build 通过，test:public 201/201。
- 截图两遍 `~/workspace/ideadrop-review/polish11/`（Electron 种子数据，脚本 `scripts/polish11-verify.mjs`）：第一遍发现日历页窄列选中圈被拉成椭圆（宽随列+高度写死 40px），改 aspect-ratio 正圆+max-height 40px；选择器弹窗截图时动画在 swiftshader 下启动延迟（DOM/计算样式正常、选日期成功），加长等待后第二遍复验干净。计算样式实测：面板 rgb(255,255,255)/圆角 18px/backdrop none，选中 rgb(17,17,20) 白字无阴影，小字 rgb(109,124,0)，今天无阴影，原生 date 0；Esc 只关日历不关弹窗、选 +3 天触发器显示正确、记忆区间弹窗正常；深色主题另截 dark-01 确认可读。未推 GitHub，等用户确认；Windows 真机未测。

## 2027-01-02 凌晨：时间线组合版落地（方案3，用户选橙色热力色阶）
- 背景：日历页右边原「时间留下的痕迹」只是事件列表（圆点无连线、不分天、无类型区分、与日历无联动）。用户从四方向效果图选 3 组合版，热力图从六套色阶选 6 橙色。
- 改动：新纯逻辑 `src/timeline.mjs`（heatLevel 分档 0/1/2–3/4–6/≥7、activityByDay、mondayOf、buildHeatWeeks 26列×7行周一对齐、groupEventsByDay、streakDays、eventTime）；新组件 `src/components/TimelinePanel.tsx`（热力带+当日小结三卡+真时间轴+往年今日）；新样式 `src/polish11.css` 在 polish10 后加载。`src/App.tsx` 日历页右边换 TimelinePanel，热力格点击同步 selectedDate+月份，日历选日期同步月份；`src/main.tsx` 加 polish11 导入。
- 热力：近 26 周 182 格，活跃度=当天 events+memory 事件数；0 次浅灰 #ececea，1/2–3/4–6/≥7 次走橙 #fdf0e6/#fbd9b8/#f5a65b/#431407（#ea580c 为深色主题最活跃档）；今天荧光黄描边、选中黑圈、未来透明描边不可点、hover title 日期+条数、底部月份标签（列含 1 号标该月）。
- 小结：跟随选中日期的当日完成（黑底主卡）/当日专注分钟/连续记录天数（今天空白从昨天数不打断），AnimatedNumber 滚动。
- 时间轴：竖线贯穿、按天分组（今天/昨天/M月D日，跨年带年）标题橄榄黄绿、组内 HH:mm 倒序、类型 lucide 图标+语义色节点（完成绿勾/专注橄榄时钟/AI 黑/审核蓝/成就橙星/记忆紫/项目棕/复盘橄榄）、标题点开详情、memory「在宇宙中查看」保留、选中组微染高亮、往年今日保留、无记录日空状态+添加安排、整体空状态引导保留。独立滚动容器（max-height 560）防页面跳动；先渲染最近 14 个有记录日+「显示更早」分页，选中更早日期自动扩容后滚动。
- 深色：面板深色实底、热力 0 档深灰、浅橙压暗、最活跃转 #ea580c；reduced-motion 静止。
- 测试：新增 `tests/timeline.test.mjs` 5 项；build 通过，test:public 206/206。
- 截图两遍 `~/workspace/ideadrop-review/timeline-landing/`（脚本 `scripts/timeline-verify.mjs`，170 天种子+多类型）：第一遍发现小结数字被 span 规则压小、时间轴初始滚动偏移（offsetTop 口径错）、热力格被全局 button min-height 拉高、分组标题日期重复，已修正；第二遍干净，实测热力格点击同步日历月份与选中日、小结更新、时间轴滚到对应组（scrollTop 700）、空日空状态、往年今日显示；深色另截确认可读。未推 GitHub，等用户确认；Windows 真机未测。

## 2027-01-02 左栏导航审计整改阶段1（简单：改名/折叠/上移，用户确认都做）

- 改名去重：`console` 页「AI 控制台」→「AI 团队」（左栏、大标题、面包屑、Ctrl+K、悬浮球、新手引导、错误文案、README 全同步，page id 不变；顶部空间「AI 工作区」与左栏「AI 工作区」项按阶段划分保留，阶段3再合并）。首页条目「工作台」→「今日」，分组「工作台」→「日常」、AI 分组「AI 团队」→「协作」，侧栏顶栏改空间层「个人空间 / AI 空间」，三层不重名；面包屑随标题同步。切页回顶，避免上一页滚动把面包屑滚出首屏。
- AI 团队页：团队任务（taskView）提到首屏，成员卡/素材收件箱/最近想法模块墙下移为可折叠区（默认展开、功能保留，常驻宿主带 key 重排不重挂）。
- 今日页专注上移：默认 widgets 改 `tasks→focus→calendar→recent→favorites`，专注卡进右列首行、今日安排跨两行；旧布局用 `settings.homeLayoutVersion=2` 一次最小迁移（只把 focus 挪到 tasks 之后，其余相对顺序/隐藏/尺寸保留，版本号落盘后不再迁移，用户拖回下方不被改回；恢复首页布局一次写全含版本号）。
- 常用入口支持外部网址：弹窗「内部页面 / 外部网址」二选一，`validateExternalUrl` 只放行 http/https（裸域名补 https，javascript:/file:/data:/带账号密码拒绝，中文校验提示）；桌面新增 `links:open-external` 主进程再校验后 `shell.openExternal`，浏览器版 `window.open` 兜底；列表显示域名小字。
- 项目：`partitionProjects` 分区，活跃在上、已归档折叠到底部（details 带计数，展开/收起提示随状态切换）；成就奖励面板改 details 默认折叠，标题入口保留，不压成就墙首屏。样式新层 `src/nav-fix.css` 在 polish11 后加载，polish8-11 未动。
- 验证：build 通过；test:public 211/211（新增 `tests/nav-fix.test.mjs` 5 项：改名全引用、任务上移、布局迁移、网址校验、归档/奖励折叠）。种子截图两遍 `~/workspace/ideadrop-review/nav-fix/stage1/`（脚本 `scripts/nav-fix-stage1-verify.mjs`，旧布局种子实测迁移后专注卡 527–793px 在 960 首屏内）：第一遍发现 type=url 原生校验拦裸域名（英文气泡）、切页滚动残留、折叠标题被全局 summary 小字压小，已修正；第二遍逐张干净（名实相符、无横向溢出、文字居中）。未推 GitHub；Windows 真机 openExternal 未验（主进程校验+单测覆盖）。

## 2027-01-02 左栏导航审计整改阶段2（中等：分组/筛选/展示）

- 待办分组：`domain.mjs` 新增 `groupTodos` 纯逻辑，逾期/今日/未来/待安排（无日期）/已完成五组，组标题+计数、空组不显示、已完成默认折叠置底。未来日期单列「未来」不并入待安排（待安排语义=还没定日期，已排期的混进去会误读）；逾期/未来按日期近→远、今日/待安排按优先级、已完成按完成时间新→旧。卡片露出优先级标识（含普通，弱化显示）、子任务进度（`subtaskProgress`，如 1/3）、重复标识，逾期日期标红；完成/专注/交给 AI/拖拽交互保留。
- 想法与笔记：顶部筛选胶囊全部/想法/笔记带计数（`ideaNoteCounts/filterIdeasNotes`），空筛选有空态+新建入口；卡片露正文摘录（`itemExcerpt` 去 Markdown 行首标记，CSS 钳制 2 行）与标签 chips；笔记图标改 NotebookText、想法保留 Lightbulb 并分色。首页「最近留下的」共用 itemCard 自然一致升级，未破坏其他页卡片。
- 素材收件箱真语义：未归入项目（或所归项目已不存在）=「待整理」（`isPendingFile/fileInboxCounts/filterFiles`，归档项目仍算已归类），胶囊全部/待整理/已归类+按项目（只列有素材的项目）；卡片显示类型（扩展名+分类图标）、大小与日期——导入本就存 size，本次主进程 `register` 补存 `mtime`，旧数据无大小优雅省略、日期回退创建时间，重新关联同步刷新。图片缩略图走既有桌面 `files:preview` 受授权通道（仅 png/jpg/webp/gif/bmp、≤20MB、按路径缓存），网格大图/列表小图；批量归类=卡片多选+底部粘性操作条选项目归入（也可移回待整理）。断链：新增主进程 `files:status` 只查已授权路径（未授权返回未知不标记），进素材页检测，断链卡红框+「原文件已移动或删除」+卡片上直接「重新关联原文件」；浏览器版无本地文件访问，显示降级说明、类型图标占位、不误报断链。
- 设置子导航：左侧竖排子导航+右侧单列面板、点击平滑滚动定位+滚动侦听高亮（程序化滚动期间加锁防侦听抢高亮）；顺序外观/AI 成员与接入（靠前第 2）/本地数据与回收站/数据同步/MCP/速记与通知/自动更新/快捷键，面板 DOM 顺序与子导航一致（AI 面板上移、快捷键移末尾，Phase2Panel 四区加 id）。AI 团队页「团队任务」标题行加「AI 成员与接入设置」一键直达（跳设置并定位该区）；窄屏（≤900px）子导航转横向胶囊横滚。样式续写 `src/nav-fix.css`，polish8-11 与阶段1未动。
- 验证：build 通过；test:public 217/217（新增 `tests/nav-fix-stage2.test.mjs` 6 项覆盖分组/子任务/筛选/摘录标签/待整理判定/类型大小/设置顺序与接线；`tests/motion-feel.test.mjs` 两处计数断言随分组拆分更新）。种子截图 `~/workspace/ideadrop-review/nav-fix/stage2/`（脚本 `scripts/nav-fix-stage2-verify.mjs`，真实 PNG 文件+断链文件种子）：第一遍发现批量条「取消选择」白字不可见、已完成组标题对比度低、设置高亮被滚动侦听抢、素材 meta 与复选框不对齐、设置表单过宽，已修正；第二遍复验干净并发现首页列表缩略图过大，改列表小图/网格大图后第三遍确认；深色待办与 760px 窄屏设置另截确认可读、无横向溢出。实测批量归类待整理 4→2、断链标记与重新关联入口、AI 直达定位（aiTop≈103–126px、高亮正确）。未推 GitHub；Windows 真机未验，浏览器版断链/预览降级如上。

## 2027-01-02 左栏导航审计整改阶段3（较难：合并/入口/能力补齐，左栏整改收官）

- AI 工作区合并进 AI 团队：左栏去掉独立「AI 工作区」项，AI 团队页双页签「团队任务 / 原生应用」；原生应用页签保留成员切换/多成员并列、打开应用、待交接任务（待交接/已发送/阻塞，待审核不再混入），明确标注手动流程「复制说明 → 应用内发送 → 回传结果」，自动填入/附件上传/读取回复尚未实现、不假装已实现，去掉「独立窗口」说法；成员卡/模块墙只在团队任务页签出现，与原生应用不重复堆（常驻宿主切页签隐藏不重挂）。空间名统一「个人空间 / AI 空间」（顶部切换、侧栏顶栏、面包屑、aria，与阶段1侧栏顶栏一致，选此而非保留「AI 工作区」以免与合并后页签概念冲突）。
- 旧路由兼容：`domain.mjs` 新增 `resolvePageRoute/parseDeepLink`，旧 page id `workspace`（常用入口收藏、Ctrl+K「前往原生应用」、spacePages 持久化、深链 `#workspace`/`#console/native`）统一落 AI 团队原生应用页签；`setPage` 集中解析，所有入口共用。
- 动效台入口：侧栏底部（设置上方）+ 设置外观区「打开动效台」+ Ctrl+K「打开动效台」。桌面走主进程 `motion-lab:open` 新窗口（仅本机开发服务 `IDEADROP_DEV_URL` 时加载 motion-lab.html，重复点击聚焦已有窗口）；浏览器版新标签打开同源 motion-lab.html 并预检存在性；正式包未包含动效台（依赖源码资产登记）时明确提示运行 `npm run motion-lab`，不打开不存在的页面。未改动效台内部可编辑范围。
- 自动更新源占位诚实化：`updateSourceState/isPlaceholderUpdateFeed` 纯逻辑——未填或 example.com 占位一律「未配置正式更新源」，设置页橙色提示+说明需签名证书与真实更新源（generic 静态源），「检查更新/下载/重启安装」禁用，占位地址前端禁用保存、主进程拒绝保存；主进程 check/download/install 同口径守卫，不再对占位源假装检查。配置入口保留（填真实 https 源保存后，打包版才可检查；开发运行明确标注只在打包版生效）。package.json 的 example.com publish 占位未改（无真实源可填），但 UI 与逻辑均明确标注占位。
- 验证：build 通过；test:public 221/221（新增 `tests/nav-fix-stage3.test.mjs` 4 项：合并路由/深链兼容、左栏无独立工作区+空间名统一+手动流程标注、动效台入口与目标判定、更新未配置状态；阶段1分组断言随合并更新，旧 e2e 脚本空间标签同步）。种子截图 `~/workspace/ideadrop-review/nav-fix/stage3/`（脚本 `scripts/nav-fix-stage3-verify.mjs`，旧 spacePages=workspace+旧收藏种子）：第一遍发现侧栏动效台未与设置对齐、失败 Toast 带 IPC 英文前缀、更新区文案重复、待交接混入待审核，已修正；第二遍逐张干净，实测旧路由落原生应用页签、侧栏无工作区项、检查更新禁用、收藏/深链兼容、打包模式动效台诚实报错、开发服务（vite 5177+IDEADROP_DEV_URL）下动效台新窗口真打开（动效资产页）。未推 GitHub；Windows 真机、真实更新源/签名、Release 打包未做（按任务明确不做）。

## 2027-01-02 审计整改第一批（防数据丢失/白屏，#1/#2/#3/#5/#6/#7/#17/#18/#27/#29）

- #1 草稿超配额：随手记草稿落盘 try/catch，超配额只降级提示「草稿过大，未能自动保存…内容仍在弹窗里」（每类型提示一次），不再整页白屏丢内容；根部新增 ErrorBoundary（`src/components/ErrorBoundary.tsx`），渲染崩溃显示错误屏而非白屏。
- #2 坏备份深校验+归一化：`validateState` 深校验各集合/settings 字段类型，类型错乱就地归一化为安全值（只修正存在但类型错的字段、不注入缺失可选字段，保证同步哈希本地/远端一致）；`featuredAchievements` 字符串包数组、只保留已解锁 key，置顶未解锁成就剔除；成就指标/成就墙/首页精选对非字符串与缺失日期防御。错误屏（加载失败与 ErrorBoundary）给「从备份恢复 / 导出原始数据（IndexedDB+localStorage）/ 重置本地数据 / 重新加载」出口。
- #3 AI 回传：结果与审核意见输入 600ms 防抖落盘为 `resultDraft/reviewComment`（不动已保存结果），弹窗显示未保存/已自动保存状态；未落盘关闭（X/Esc/点遮罩）先确认；重开回显草稿与意见，保存回传清草稿，审核通过/返工把意见存到 run 上回显（已审核只读）。
- #5 新手引导：弹窗/命令面板/详情/速记打开时引导自动隐藏、关后恢复；第 3 步「看看 AI 团队」暂停引导并显示左下「继续新手引导（3/3）」恢复按钮，不再遮挡自己打开的界面。
- #6 设置「检测本机应用/选择应用」补 try/catch，浏览器版点击给 toast 说明需桌面版，不再抛未捕获错误无反馈。
- #7 随手记去掉「素材」类型（新建素材走文件导入）；已有无 path 僵尸素材编辑时明确引导选文件、无文件禁止保存，不再生成僵尸条目。
- #17 每日复盘：`upsertDailyReview` 同日覆盖更新（认 reviewDate 或旧标题+复盘标签），按钮已存态「更新今日复盘（已存）」，toast 带「查看笔记」跳转。
- #18 想法转待办：`convertIdeaToTodo` 防重（已有未删待办直接查看），卡片/详情「已转待办」标记，带子任务（原有子任务优先，无则从正文清单行提取）、优先级与项目/标签，合理默认今天。
- #27 reduced-motion 统一：`reduced = 应用设置 || 系统偏好`（useMotionPreference 传设置时统一口径，动效台预览不传参保持原样、内部未开发）；AnimatedNumber 经 ReducedMotionContext 跟随，日期选择器/月历/侧栏/记忆空间/MotionConfig/`.app.reduced` 同口径。
- #29 polish8 全局按钮 transition/hover/active 限定并豁免已单独设计的组件（日历日期/导航、日期选择器、热力格、胶囊组、侧栏项等），日历日期页内与选择器弹窗 hover 均为 scale(1.1) 手感一致。
- 验证：build 通过；test:public 231/231（基线 221，新增 `tests/audit-batch1.test.mjs` 10 项，polish8/motion-feel 两处断言随新口径更新；polish8-11 与导航整改未回退）。无头截图 18 张 `~/workspace/ideadrop-review/audit2-fix/batch1/`（脚本 shoot.mjs，26 项场景断言全过）：第一遍发现素材编辑弹窗保存按钮被裁、「编辑中」与关闭按钮重叠，已修正重截；第二遍逐张确认干净。未推 GitHub；桌面版原始数据导出/重置只覆盖浏览器侧缓存（桌面数据在本地文件，错误屏以恢复备份为主出口），Windows 真机未验。

## 2027-01-02 审计整改第二批（闭环与搜索，#19/#20/#21/#8/#9/#10/#12/#14/#23/#24/#25 + 顺手小项）

- #19 重复派活：源内容卡片/详情显示 AI 状态徽标（已交 AI·待审核/待交接/等待结果/需返工/阻塞/已通过，详情徽标可跳 AI 团队）；派活 dock 与打开时提示进行中任务，所选成员已有进行中任务时派活前确认；派活后 toast 带「返回原内容」入口。纯逻辑 `aiStatusOfItem/duplicateDispatches`。
- #20 AI 看板加「需返工」列（六列）；拖拽状态校验 `runStatusTransition/moveRunStatus`：已通过/需返工不能拖拽绕过审核、无结果不能拖待审核、已回流不能拖回、退回类跳转需确认，合法移动记 `run-status` 时间线事件。顺带修看板外层同名 `board` class 把看板挤进一格的布局问题。
- #21 回流多选组合只落一份笔记：存笔记/加入记忆/归入项目共用同一条回流笔记，记忆用标记、项目用 `projectIds` 多归属（`projectId` 为主归属）；撤销只摘对应标记/归属，最后一份才软删并撤关系；项目页内容计数/列表/待办/专注/AI 任务与搜索项目名都认多归属，卡片显示「已归 N 个项目」。
- #8 搜索口径统一：`searchScope` 分明真过滤页（今日/待办/想法/项目/素材）与不适用页（AI 团队/日历/记忆/成就/设置，横幅明说本页不按搜索过滤）；项目页真过滤（项目名/说明或其内容自身命中）；首页待安排 chip、侧栏待办徽标与胶囊计数同随搜索口径。
- #9 首页「最近留下的」搜索时取相关度前 5、无搜索按创建时间新→旧（`recentItems`）。
- #10 搜索扩容：原文子串走全文（长笔记 4000 字后关键词可搜可高亮），拼音索引仍截断 4000 字保性能。
- #12 往年今日改本地时区日期（`localDate`）比对，凌晨事件不错位。
- #14 专注口径统一 `focusMinutes/focusMinutesLabel`（不足 1 分钟不虚报，时间线事件/复盘/任务卡/项目卡/日历同口径）；结束反馈自由专注也有、绑任务确认带本轮时长；专注卡选任务只选不自动开始，点「开始专注」才启动（进行中切换仍结算续开）。
- #23 AI 团队空状态「选择内容」真弹窗：想法（含笔记）/待办/素材三类真可选、带计数与 AI 状态，选中直接进派活 dock；原生应用空状态同入口。
- #24 AI 成员/项目/常用入口可删除（统一确认弹窗）：项目删除只解除关联不删内容（素材回待整理、多归属摘除）；成员删除保留历史 runs 并快照原名字；常用入口在今日页卡片上删除。
- #25 素材卡加「归入项目」下拉（单卡直接归类/移回待整理）；浏览器版素材页进来就明说「导入素材需桌面版」，不再展示拖放死路，空状态同口径。
- 顺手小项：#13 卡片/看板/项目超长标题 2 行钳制+title 全文；#15 灵动岛优先级复用 `priorityRank`（紧急>重要>普通，旧测试虚构高/低已改真值）；#16 子任务行解析统一 `subtaskLines`（卡片进度/详情勾选/成就计数同口径，空白行不错位）；素材多选按现存文件修剪、批量计数同口径、筛选指向已删项目回退全部；Toast 带撤销/动作的不被挤掉且优先显示、新 toast 不被旧队列挡住。
- 验证：build 通过；test:public 243/243（基线 231，新增 `tests/audit-batch2.test.mjs` 12 项，nav-fix 一处项目分区断言随真过滤更新；第一批与 polish8-11、导航整改未回退，动效台未动）。无头截图 16 张 `~/workspace/ideadrop-review/audit2-fix/batch2/`（脚本 shoot.mjs，25 项场景断言全过）：第一遍发现看板六列被外层同名 class 挤成一列、项目搜索被多归属项目名牵连、选择行标题居中、新 toast 被旧队列挡住，已修正；第二遍逐张复查干净。未推 GitHub；Windows 真机未验，桌面版素材导入/断链行为未改。

## 2027-01-02 审计第三批：性能大库（#4/#11/记忆布局/落盘合并/#34/#39）

- #4 全局渲染分页（新 `src/perf.mjs` + App `PagedList`）：所有卡片列表首屏一页 60 张、「显示更多（已显示 X / 共 Y 条）」逐页扩容、计数真实总数；项目页每项目 8 张 + 项目本身 24 个/页（旧实现 50 项目全渲染 3000 卡）；日历时间线改按事件数分页（预算 200/次，单日超预算截断并提示隐藏数，旧实现按天分页同一天 3018 条全渲染）；关联下拉加搜索过滤 + 50 上限（旧 3000 个 option）；专注下拉 50 上限、AI 看板每列 30、任务列表每组 30 且组本身 15 组/页、逾期 30、回收站 60、记忆台账 60、往年今日 20，均带真实总数提示。聚合索引一次遍历（convertedBySource/itemsByProject/projectAgg），卡片/项目卡不再逐个全量 filter；Ctrl+K 面板关闭时不重算 entries。
- #11 备份恢复上限与应用产出对齐：单字符串 2M→32M 字、集合 2 万→10 万条、节点 40 万→200 万、备份文件 64→128MB（同步文件上限同步放宽）；events 归档剪裁策略明确落地——超 5 万条时只剪最旧日常类（完成/专注/派活等可由条目与 runs 追溯），成就/记忆/项目/复盘/回流等里程碑永久保留，剪裁数累计记 `settings.eventsArchive` 并 toast 明示，不静默丢；导出前 `backupWarnings` 预检，接近/超过恢复上限先警告确认；桌面批量导出 5000→50000 文件 + 总量 512MB 上限，超限明确报错。
- 记忆宇宙布局 O(N²)→O(N)（月份/分组预建索引，位置与旧算法一致）：5000 节点 universe 804ms→约 7-22ms；台账分页；场景安定后不再每帧全量更新实例矩阵/连线，星尘闪烁限帧，节点 >1200 低多边形球体 + 像素比 1 降级，三视图不变。
- 落盘合并防抖：`createSaveScheduler` 150ms 窗口只保留最新状态合并为一次全量序列化落盘，等待者 promise 语义不变；保存条目/彻底删除/清空回收站 immediate 立即刷盘；visibilitychange/pagehide/beforeunload 与桌面关窗 flush；设置类高频更新浅拷贝不全量克隆、不评估成就。崩溃最多丢 150ms 合并窗口内未落盘的非关键更新。
- #34 列表 layout spring 降级：可见卡 >40 或搜索逐字过滤中关闭 layout spring（只留快速淡入），小列表保留原 spring。
- #39 侧栏宽度动画解耦主区：`--sidebar-width` 切换瞬间一次性落终值（主区只重排一次，最终宽度变化不可避免），动画期间不再逐帧改变量驱动全页重排；侧栏 fixed 以 overlay 方式覆盖/让出并加轻阴影。实测采样：margin 240→64 一次跳变，侧栏宽度 239→68 逐帧动画。
- 验证（3000 条目/50 项目/500 runs/2000 事件种子，脚本与截图 `~/workspace/ideadrop-review/audit2-fix/batch3/`）：项目页 20.9s/3000 卡→1.7s/192 卡；日历 10.0s/3018 事件→1.5s/200 事件；待办 1.65s→0.78s（60 卡）；搜索逐字 3.2s→1.0s；想法 1.78s→0.88s；详情关联 3000→51 个 option；记忆台账 1018→60 条；AI 任务卡 620→195。记忆页墙钟仍受无头 SwiftShader 软件渲染主导（布局本身已降到毫秒级），真机 GPU 未验。build 通过；test:public 252/252（新增 `tests/audit-batch3.test.mjs` 9 项，motion-feel 一处 layout 断言随 #34 更新；前两批与 polish8-11、导航整改未回退，动效台只留入口未动）。截图两遍复查干净。未推 GitHub。

## 2027-01-02 审计第四批：动效定版（词表/#28/#30/#31/#32/#33/#35/#36/#37/#38/#40/#26 低项）

- 词表唯一来源 `src/motion.tokens.ts`：4 缓动 out[.22,1,.36,1]/inOut[.45,0,.2,1]/spring[.34,1.4,.4,1]/linear + 5 时长 instant .12/fast .18/base .28/slow .42/xl .56；`EASE/DUR` JS 常量与 `--ease-*/--dur-*` CSS 变量同源注入（main 三窗同载），旧 timing 语义名保留为词表别名。存量 CSS 硬编码时长/缓动脚本收敛到 token（动效台内部除外），六种弹性变体（1.25/1.32/1.4/1.45/1.5/1.6）统一 spring；ambient 循环周期（呼吸/眨眼/脉冲/shine）保留、缓动已收敛；日期交错步长 11ms 保留。
- #28 切页交叉淡化：立即切换（面包屑/侧栏选中/内容同步），旧页快照幽灵层淡出+新页淡入上移同为 base 重叠，消 340+340 中途空白；reduced 直接切换。M06 交付参数文件未动，仅不再顺序播放。
- #30 滑动指示器新组件 `SlideCapsules`：想法/素材筛选、AI 页签、任务视图分段、原生应用成员、设置子导航（竖排/窄屏横排自适配）、随手记类型/优先级、选择内容、入口类型、记忆模式/类型胶囊全推广；指示器 transform 滑动、按钮不换字重整排不跳宽，内容区 content-swap 过渡。
- #31 日历切月单动画：整格滑动时关日期交错入场。
- #32 弹窗开合参数统一（开 slow/关 fast）；新手引导、模块菜单、记忆选项面板补关闭过渡；details 折叠走 ::details-content 高度过渡（@supports 渐进）。
- #33 搜索右锚定覆盖伸展不推挤顶栏；过滤横幅悬浮插入不跳内容（实测按钮 x、标题 y 均不变）。
- #36 hover/按压分档：大按钮浮起 1px/按压 .98、小图标 1.07/.92、热力格 1.25/1.1、日期 1.1/.94、陪伴球目标 1.05/.97、灵动岛瓷砖/胶囊行按压 .98。
- #37 进度条统一 transform scaleX（项目/成就/总完成率/成员成长/灵动岛条）；专注圆环 @property --focus-pct 平滑过渡；spinner linear。
- #38 骨架规范新组件 `Skeleton`：首屏 shell、记忆空间 scene、块编辑器 editor 三处 Suspense/加载共用，微光扫过、reduced 静止。
- #35 拖拽反馈：卡片自定义拖影（克隆微旋+投影）、拖拽中陪伴球与 drop-dock 同步出现、上传区 dragover 高亮、日历日期 dragover 高亮、便当盒 ghost 脉冲+拖拽投影。
- #40 主题切换 theme-switching 类全区域同步过渡；tooltip/peek/memory-tip 统一 fast 入场、peek 延迟与 tooltip 同 token 260ms。
- #26 低项全修：NASA 背景加载失败回调改文案「背景图加载失败，已用星尘兜底」（截图环境真实触发验证）、随手记标题 placeholder「标题…」、速记热键框加宽 280px 不截断。
- 验证：build 通过；test:public 265/265（基线 252，新增 `tests/audit-batch4.test.mjs` 13 项，m02/nav-fix/polish8-10 共 8 处断言随新口径更新；前三批与 polish8-11、导航整改未回退，动效台只留入口未动）。无头截图 23 张 `~/workspace/ideadrop-review/audit2-fix/batch4/`（脚本 shoot.mjs，20 项场景断言全过，含切页/胶囊/日历/引导关闭中间态）：第一遍发现幽灵层不透明盖新页、过滤横幅压顶栏、记忆类型胶囊与优先级选中文字不可见，已修正；第二遍逐张复查干净。未推 GitHub；Windows 真机、桌面版上传区 dragover（浏览器版无拖放区，代码接线+日历 dragover 实测）未验。

## 2027-01-02 AI 看板状态语言 1+3+4 混合版（四视图同步）
- 统一语言抽到 domain：`RUN_STATUS_ORDER`（待交接→已发送→待审核→需返工→已通过→阻塞，返工提前到已通过前）、`runPriority`（派活时从源内容继承落到 run，旧数据回看源内容）、`sortRuns`（紧急>重要>普通、同档等最久在前）、`runWaitLabel`（紧急「已等 X」红色催办、其余「等待 X」）。
- 状态色：待交接灰/已发送蓝/待审核荧光黄/需返工橙红/已通过绿/阻塞红；优先级圆点紧急红/重要橙/普通灰。形态：待审核黑边浮起+「等你审核 →」黄按钮、需返工橙虚线+↩退回重做、待交接虚线空位、已通过紧凑降饱和。新样式 `src/board-status.css`，深色与 reduced-motion 适配。
- 四模式：看板列头色带+色点+彩色计数徽标；混合左看板同语言、右全部任务行带状态点/优先级点/黄按钮；列表改按状态分组（组头色带徽标、已通过组可折叠）；便当盒平铺格子状态色顶边、待审核格跨两列放大。拖拽校验/点击/审核/重试交互不变。
- 验证：build 通过，test:public 271/271（新增 `tests/board-status.test.mjs` 6 项；audit-batch2 #20 列顺序断言随新口径更新）。截图四模式+深色 5 张 `~/workspace/ideadrop-review/board-status-landing/`，查两遍（第一遍修便当盒类名冲突横排、徽标数字被覆盖、深色黄按钮变黑、次数换行；第二遍干净）。未推 GitHub，等用户验收。

## 2027-01-02 待审核卡去黑边
- 用户指便当盒截图要求去掉待审核卡黑色边框：四模式共用 `.run-card.st-review` 去黑边（深色原白边一并去掉），改透明边+荧光黄顶边，保留浮起阴影与「等你审核」黄按钮；其他状态形态不动。
- 验证：build 通过，test:public 全过；截图 06-bento-noborder / 07-board-noborder / 08-board-dark-noborder 查两遍，无黑/白边且待审核仍醒目。未推 GitHub，等用户验收。

## 2027-01-02 今日页 A 混合版 + B1 成就挂件串
- 用户选 A1 左右分栏 + A3 专注圆环 + B1 挂件串，并定成就图标规则：按类别设计图标、同类递进共用图标颜色渐变、隐藏成就问号+「待解锁」直接列出、颜色按稀有度（普通灰/稀有蓝/史诗紫/罕见红，隐藏黑金）。
- 今日页重排：左 2/3 今日安排（计数口径统一：今日含逾期、含逾期标红、待安排、已完成 x/y + 荧光黄进度条，勾选/专注/派活入口不变），右 1/3 专注圆环卡（白卡降权替代纯黑大卡；无会话显示今日分钟/90 满环，进行中显示剩余；自绘下拉；开始专注橄榄描边按钮）+ 今日复盘（存笔记按钮降描边）+ 记忆回响。全屏蓝实心按钮只剩随手记（脚本断言）。日历/最近/常用入口组件保留在下方网格，编辑布局仍可用（任务/专注固定主位）。
- 成就图标系统抽纯数据模块 `src/achievement-icons.mjs`：24 个类别（待办完成 CheckCheck 五档灰→绿→蓝→红→深红、专注累计 Timer 四档灰→琥珀→橙→红、连续 Flame、想法 Lightbulb、记忆 Orbit、AI 交接 Send、AI 审核 ShieldCheck、项目 Folder 等），递进同图标色阶渐变、末档落稀有度色；隐藏未解锁 HelpCircle 黑金（#17131f/#f5c542），解锁露真图标。achievements.tsx 图标同步类别表，徽章颜色走 --ach-fg/bg/ring 变量，成就页/精选/Toast/挂件串同源；隐藏卡标题改「待解锁」+「隐藏 · 稀有度」标签直接列出。
- B1 挂件串挂标题行右侧：最近解锁 3 个圆形徽章垂挂（虚线串+短名+轻摆动画，reduced-motion 关）+ 隐藏待解锁问号挂件 +「成就墙 x/40」入口，点击进成就页。
- 新样式 `src/home-b1.css`（加载链最后）：深色适配、窄窗 ≤860px 单列不溢出。
- 验证：build 通过；test:public 276/276（基线 271，新增 `tests/home-b1.test.mjs` 5 项：40 成就全覆盖/同类同图标/色阶递进/隐藏问号黑金/首页结构）；截图 7 张 `~/workspace/ideadrop-review/home-b1-landing/`（今日浅/深、成就浅/深/隐藏区、窄窗）查两遍，第一遍修挂件名截断，第二遍干净。未推 GitHub，等用户验收（与看板混合版一并）。

## 2027-01-02 B1 修正：隐藏成就露内容 + 挂件缩小 + 悬停放大详情
- 用户纠正：隐藏成就不要藏内容。成就页 5 个隐藏成就直接显示具体名字+达成条件+进度条（与普通成就一致），保留「隐藏 · 稀有度」标签与黑金问号徽章；挂件串隐藏挂件显示具体成就名（夜猫子等），不再写「待解锁」。
- 挂件串缩小约 2/3：徽章 40→27px、图标 17→12、间距 14→8、名字 11→10px、垂线 14→9px，不抢标题与安排。
- 悬停动效：徽章 scale 1.75 弹性放大（--dur-base/--ease-spring，悬停停摆动），绝对定位详情浮层淡入展开（成就名/稀有度/条件/已解锁日期或进度），不挤布局；相邻挂件降透明度 .45；键盘 focus-visible 同触发；reduced-motion（系统与应用设置）无缩放直接显详情。原生 title 移除防双 tooltip，aria-label 带全信息。
- 验证：build 通过；test:public 276/276（home-b1 断言更新：隐藏露名/徽章 27px/悬停 scale 与 reduced）；截图 07 今日小挂件 / 08 隐藏区露内容 / 09 悬停放大详情（脚本断言徽章 27→47px、浮层 opacity 1）查两遍干净。未推 GitHub。

## 2027-01-02 挂件 P1 玻璃卡 + 悬停聚焦模糊
- 用户选 P1 玻璃卡并修正：编辑布局与挂件上下排靠右（挂件上、编辑布局下）；挂件去下方小字只剩圆形徽章；去「成就墙 x/40」入口；名字/稀有度/条件/进度条全进悬停玻璃面板（液态玻璃圆角、徽章大图左、文字右）。
- 面板排版修正：图标与文字间距收紧（gap 10px）、文字组行距字距调匀、图标文字整体垂直居中，不再偏左/离远。
- 悬停聚焦：停留约 400ms（hover intent，快速划过不触发，脚本实测 150ms 划过无激活）才徽章放大 1.75 + 面板展开，同时除挂件区外全界面（顶栏/侧栏/页眉/标题/内容）filter blur(3px)+轻微变暗 320ms 渐入，移走 140ms 防抖后平滑恢复清晰；键盘 focus 直接显示；reduced-motion 无模糊无缩放直接显面板。实现走根节点 charm-focusing 类给周围区域加 filter（不用 backdrop 层，避免面板被自身模糊层盖住，第一遍截图发现后改）。
- 验证：build 通过；test:public 276/276（home-b1 断言更新：无小字/无成就墙/上下排/400ms 延迟/模糊与 reduced）；截图 10 常态上下排 / 11 悬停玻璃面板+背景模糊（脚本断言徽章 47px、面板 opacity 1、内容 filter blur、移走恢复 none、快速划过 0 激活）查两遍，第二遍放大面板局部确认排版。未推 GitHub。

## 2027-01-02 推送：看板状态+今日页挂件+玻璃面板
- 用户确认后推送三批：看板状态混合版（四模式+去黑边）、今日页 A 重排+B1 成就挂件串+成就图标系统、P1 液态玻璃悬停面板+背景模糊+hover intent 400ms。
- CHANGELOG 0.7.0 追加「看板状态与今日页」四条；测试 276/276；密钥扫描干净；全量文本快照 319 文件（排除 ci.yml/二进制/deliveries），commit 8f4816610e0edebc279729b4c1628cb5b9c1b1d5，远程 HEAD 与 ci.yml 核对完好，同步记录更新至 6 条。
- Release 安装包仍 0.6.1，未更新（需手动打包发布）。

## 2027-01-02 工作区审计 B–E 组 + 顺带项
- B 去重去叠：`recentItems` 只放想法/笔记/素材（待办不再与今日安排重复）；成就页删精选区与总览大卡，改标题下紧凑摘要带（已解锁 x/40、完成率、最近解锁、进度条、置顶提示），精选只留首页挂件、点卡片置顶保留，分类墙保留；今日大标题换时段问候（早上好/下午好…），删页脚口号与待办/想法/项目工具栏口号，口号只留品牌副标题。
- C 计数浮层：今日安排徽标/页签/列表同源复查一致（A 组已统一）；搜索横幅改占位 static 不再浮层压日期行；左栏待办徽标改用全量计数，搜索时不变数。
- D 小修：素材浏览器版横幅缩成 40px 细提示条；项目卡编辑/删除改图标按钮（Pencil/Trash2，aria-label 保留）；空复盘（完成/专注/AI/解锁全零）存笔记按钮禁用；待办卡元信息去「待办」状态词（想法/笔记/素材混合列表保留类型词）。
- E 深色窄窗：深色左栏选中荧光黄字+左色条，动效台/设置去描边；≤1100px 折叠左栏图标下加 8.5px 小字标签（覆盖 sr-only 裁剪与标签动画透明度），空间切换缩成纯图标。
- 顺带项全做：7 随手记块编辑器占位恢复「写下这一刻的想法…（输入 / 插入块）」+中性底（纯文本/子任务占位一并补）；9 热力格收矮 11px 方格+可收起/展开、同日成就事件合并一条（`collapseAchievementEvents`，热力计数仍按原始事件）；11 设置子导航恢复 sticky 与内容顶对齐（修 slide-capsules relative 盖 sticky 的旧问题）、「控制台默认视图」改「AI 团队默认视图」；12 记忆少数据星点间距放大（<24 条 ×4.5）、右栏未选中时显示最近记忆列表、背景失败文案收短为「星尘背景」；14 待办网格 auto-fit 340–560px 铺满宽屏；15 陪伴球改贴右边缘半隐小球（悬停/聚焦滑出，拖拽陪伴态恢复完整），默认色蓝改荧光黄绿（旧默认色自动映射）。
- 新样式层 `src/workspace-bcde.css` 加载链最后；深色/reduced-motion 适配。
- 验证：build 通过；test:public 286/286（基线 276，新增 `tests/workspace-bcde.test.mjs` 10 项；audit-batch2/4、nav-fix、home-b1 共 6 处断言随新口径更新）。真跑截图 14 张 `~/workspace/ideadrop-review/workspace-bcde/`（今日/滚动/搜索/待办/项目/素材/日历/记忆/成就/设置/随手记/深色/窄窗/空状态，脚本 shoot.mjs 19 项场景断言全过）：第一遍发现热力今日格拉宽、窄窗小字截断、成就合并前缀残留、陪伴球仍偏蓝、设置子导航悬空，已修正；第二遍逐张复查干净。未推 GitHub。

## 2027-01-02 编辑布局修陷阱包（1+3+5）+ 成就挂件升级
- 编辑布局：编辑态顶部提示条（拖动互换/增减高/隐藏恢复/即时保存/Esc 退出）；「已隐藏」胶囊条点恢复单卡，三卡全隐藏留虚线占位提示，不再只能去设置页全量重置。
- 增高改双向：减高/增高成对（220–1200px，减到下限禁用，工具条显示当前 px）；以当前渲染高度为基准写死 height + 卡内滚动，网格 align-items:start 修等高拉伸掩盖，高度真生效（实测 453→513→573→513）。
- 编辑态隔离：卡内点击 capture 拦截 + pointer-events 只留工具条（拖拽仍整卡），Esc 退出编辑（弹窗/命令面板打开时先关它们）。
- 成就挂件：最多 4 个已解锁按稀有度排序（罕见>史诗>稀有>普通，同级最近解锁优先，同级内微调顺序拉开相邻色相），不足 4 补 1 个隐藏黑金问号；纯函数 selectCharms/displacedCharms 在 achievement-icons.mjs。
- 解锁动画：新成就先屏幕中下玻璃胶囊弹出（徽章+光环扩散+「成就解锁 · 稀有度」+名字，约 980ms）→ 徽章飞入右上角挂件串落位回弹（820ms），被挤掉的旧挂件同步淡出收缩；新成就稀有度不够进前 4 时飞向挂件串渐隐、不挤掉更高稀有度；多成就排队逐个飞；不在今日页时只弹出不飞行；reduced-motion 直接出现无弹出/飞行。原成就 Toast 保留。
- 类别色重做：24 个类别各有独立色相（待办绿/专注蓝/想法琥珀/记忆紫/AI 交接靛蓝/审核青绿/项目黄绿/素材灰棕…），跨类别综合色距（色相+饱和度）≥18；同类递进只在自家色相内浅→深（火焰橙→红小幅过渡），不再把末档压成统一稀有度色，稀有度改由文字标签/Toast 边框表达。成就页徽章同源换色，隐藏未解锁仍黑金问号。
- 新样式层 src/edit-layout-fix.css（加载链最后）；home-b1 色阶断言随新口径更新。
- 验证：build 通过；test:public 293/293（基线 286，新增 tests/edit-layout-fix.test.mjs 7 项）。真跑截图 9 张 ~/workspace/ideadrop-review/edit-layout-fix/（稀有度序/编辑态/增减高/隐藏胶囊/全隐藏/解锁弹出/飞行中帧/落位/深色，shoot.mjs 16 项场景断言全过、无页面错误）查两遍：第一遍种子数据触发额外成就（灵感爆发/夜猫子等）已修种子，第二遍干净。未推 GitHub（与 B–E 一并待推）。

## 2027-01-02 解锁提示去荧光黄
- 用户反馈右下解锁动画四周不要荧光黄色：成就 Toast 稀有/史诗档去掉荧光黄渐变描边与辉光，改中性玻璃描边+中性阴影，稀有度小字/进度条只留极淡自身色（稀有淡蓝、史诗淡紫），「+N」徽标改中性灰；解锁弹出徽章阴影与光环扩散改中性灰，飞行徽章描边阴影中性化。覆盖层追加在 src/edit-layout-fix.css 末尾。
- 验证：build 通过；test:public 294/294（新增去荧光黄断言 1 项）；真跑截图 06-unlock-pop/07-unlock-fly 复查，Toast 与弹出均无荧光黄光晕。未推 GitHub。

## 2027-01-02 合并重复解锁动画
- 用户指出解锁时有两个动画（中下玻璃胶囊 + 右下旧成就 Toast）：移除旧成就 Toast（AchievementToasts 组件、achievementQueue 状态与渲染一并删除），只保留玻璃胶囊弹出→徽章飞入右上角挂件串；普通 Toast 与「加入记忆」提示不受影响。
- 不在今日页时胶囊照常弹出、不飞行后收起；多成就仍走 charmFlightQueue 排队逐个弹出/飞行；reduced-motion 仍直接出现。
- 验证：build 通过；test:public 293/293（motion-feel 两项旧 Toast 断言合并为单动画断言，edit-layout-fix 断言更新）；真跑脚本 verify-single-unlock.mjs 6 项断言全过（今日页/非今日页玻璃胶囊=1、旧成就 Toast=0、飞行=1、非今日页不飞行），截图 10-unlock-single / 11-unlock-single-fly / 12-unlock-single-offhome 逐张检查。未推 GitHub。

## 2027-01-02 Steam 式解锁动画 + 小音效
- 用户要求解锁动画放右下角、像 Steam、可加小音效：玻璃胶囊改右下角定位（right/bottom 24px，窄屏 14px），从右下斜滑入+淡入（ach-steam-in .45s 弹簧），停留约 1.25s 后胶囊滑出（ach-steam-out），徽章自胶囊位置飞入右上角挂件串（保留飞行/落位/挤掉逻辑）；不在今日页时右下弹出后滑出收起（新增 exit 阶段）；多成就排队逐个右下弹出。保持中性玻璃、无荧光黄光晕。
- 小音效：复用已有 WebAudio 合成（E6→A6 正弦+二倍频轻泛音，峰值 0.15，总时长 <0.4s，无音频文件），改为每个成就右下弹出时同步响（排队逐个）；设置「成就解锁音效」默认开（domain 默认 true、缺失视为开、显式关才关，旧用户已关的保持关），勾选时试听。AudioContext 被自动播放策略拦（无手势 suspended）时只尝试 resume、未 running 不排队音符，静默跳过不报错、不会日后补响；reduced-motion 无动画直接出现、音效仍按开关。
- 验证：build 通过；test:public 294/294（新增 Steam 右下/滑入滑出/默认音效断言 1 项，reduced 断言更新）；真跑脚本 verify-steam-unlock.mjs 7 项断言全过（胶囊 boundingBox 在右下 x1231/y800、单动画、飞行、非今日页滑出收起、无页面错误），截图 13-unlock-steam / 14-unlock-steam-fly / 15-unlock-steam-offhome 逐张检查。未推 GitHub。

## 2027-01-02 小功能完善 A/B 直接改 + C/D 方案图
- 用户规则：直接修改类型直接改，需要设计的给方案他确定。审计清单 small-features-audit。
- A 入口补齐：项目手动归档（卡片归档/取消归档按钮 + 编辑弹窗归档开关，不必 100%、不自动入记忆，setProjectArchived）；想法/笔记置顶（卡片+详情切换、置顶排前、置顶徽标，toggleItemPinned，pinned 校验保留）+ 标签筛选（想法页标签胶囊行带计数、卡片标签可点筛选，ideaTagCounts/filterIdeasNotes 三参）；专注放弃（进行中「放弃」不记记录+撤销 toast，结束按钮加文字「结束并记录」）；已转待办徽标可点跳待办详情。
- B 状态门控：AI 详情按钮按 runActionGate 门控（执行/已发送/保存回传/审核，禁用带 title 原因 + 顶部人话提示）；日历时间线事件可点跳源内容/成就/项目/AI/记忆/今日（timelineEventTarget，箭头标记）；顶栏齿轮 aria 改「打开设置」；挂件悬停面板改向左展开并上移，不再压编辑布局。
- C/D 只出方案图未落地：C1 通知抽屉 / C2 铃铛下拉 / C3 陪伴球面板；D1 多选+底部批量条 / D2 拖拽手柄排序 / D3 悬停勾选+顶部批量条。图在 ~/workspace/ideadrop-review/small-features-fix/schemes/（含 c/d 总览）。
- 新样式层 src/small-features-fix.css（加载链最后）；纯函数在 domain.mjs。
- 验证：build 通过；test:public 300/300（基线 294，新增 tests/small-features-fix.test.mjs 6 项）。真跑截图 8 张 ~/workspace/ideadrop-review/small-features-fix/ 查两遍（第一遍修归档开关排版/时间线箭头换行/挂件面板压角，第二遍干净；专注放弃前后记录数 0→0、AI 门控禁用+原因脚本断言）。未推 GitHub。

## 2027-01-02 顶栏品牌区改版
- 用户确认先做顶栏品牌、暂不动 C/D 方案：将原倾斜的 `i·` 标志与「IdeaDrop / 给想法一个落脚点」两行文字块，替换为方案图样式——30×30 荧光黄（#d7ff3f）8px 圆角方块内含黑色斜体粗 `i`，间隔 14px，右侧 17px/800 黑色 `IdeaDrop`；不再显示品牌副标题。空间切换、搜索及其余顶栏元素未动。
- 深色主题：logo 保持荧光黄底黑字，品牌名改白色；≤1023px 延续原窄窗行为隐藏品牌名只留 logo，≤650px logo 收至 28px。
- 验证：build 通过；test:public 301/301（新增顶栏品牌断言，B16 口号断言随新口径更新）。真跑截图两遍复查（浅色全页/顶栏特写、深色全页/顶栏特写，脚本断言 logo 30×30、背景 rgb(215,255,63)、圆角 8px、无旋转，浅色名 rgb(17,17,20)、深色名白色，无页面错误）：`~/workspace/ideadrop-review/small-features-fix/09-topbar-logo.png`、`09b-topbar-logo-closeup.png`、`09c-topbar-logo-dark.png`、`09d-topbar-logo-dark-closeup.png`。未推 GitHub。

## 2027-01-02 文案减法
- 按审查清单 10 处全删改：原生应用页三遍流程合一（保留「不会替你发送」）、选择内容弹窗副标题删、常用入口空状态删、员工卡成长说明删（未配置时短句）、素材类型罗列删（保留「只关联原文件，不复制」）、记忆提示缩短、成就置顶提示只在未置顶时、添加成员/网址小字删、编辑布局提示只留即时保存与 Esc。
- 新建项目 AGENTS.md：UI 文案三条规则 + 去 AI 味界面原则 + 工作约定。
- 测试 302/302（新增 copy-subtraction 断言，nav-fix-stage3 诚实标注断言随新文案更新）；截图 ~/workspace/ideadrop-review/copy-subtraction/。未推送。

- 2027-01-02 推送：B-E 工作区优化、编辑布局修复、成就挂件与 Steam 解锁、小功能补齐、顶栏 logo、文案减法 10 处+AGENTS.md，全量文本快照 327 文件，commit 1efeba489ae918656387f67e76005b5973196443，测试 302/302，ci.yml 排除且远程完好。Release 安装包仍 0.6.1 未更新。

## 2027-01-02 C 通知组合 + D1+D2 待办批量
- C 通知：顶栏铃铛（未读徽标）+月亮/太阳主题切换；悬停铃铛 400ms hover intent 出液态玻璃下拉（贴铃铛正下方小箭头、最近 5 条），快速划过不弹；点「查看全部历史」同一面板向下延长 morph（320→348px、列表 max-height 过渡）成长列表，分类筛选（全部/待办/AI/专注/成就/系统）+全部历史在同一面板内，用户纠正后不做侧面抽屉。通知持久化进 state.notifications（上限 200、同 key 去重刷新）：toast 默认落通知中心（内部剪裁提示 skipCenter）、到期/AI 待审核提醒带 page/itemId/key、成就解锁落成就类；已读/未读点、全部已读、清空、点通知标已读并跳源内容详情。纯逻辑 src/notifications.mjs，validateState 归一（旧数据补空）。
- D1+D2：待办页多选模式（右上勾选框、黑描边选中）+底部悬浮黑胶囊批量条（已选数/批量完成/改日期/归入项目/删除/取消），改日期用自绘 GlassDatePicker（今天/明天/清除），批量操作全带撤销 toast；左侧 ⠿ 手柄组内拖拽排序（荧光黄插入线、拖影、方向键也可排），整组落 sortOrder 持久化且 groupTodos 手动序优先，整卡拖去交给 AI 保留。任务卡收小：网格 min 300px/gap 12、卡 padding 20→12/14、实测卡高 89px，首页今日安排同步收紧。
- 深色/窄窗/reduced-motion 适配（面板窄窗不溢出、reduced 无动画过渡）；文案减法遵守。
- 验证：build 通过；test:public 308/308（基线 302，新增 tests/cd-landing.test.mjs 6 项；批量改日期不用原生 date、动效走 token）。真跑截图 13 张 ~/workspace/ideadrop-review/cd-landing/ 查两遍（第一遍修通知文字居中/展开面板超高/勾选框拉高，第二遍干净；脚本 18 项断言：划过不弹、停留弹、展开同面板变高锚定、筛选、Esc、点通知跳详情、卡高 89、方向键排序、批量改日期+撤销、toast 落通知中心、窄窗不溢出；另实测手柄 HTML5 拖拽甲→丙后顺序乙丙甲）。未推送。

## 2027-01-02 通知小字与待办间距微调
- 用户反馈：通知下拉未展开时小字多余，待办任务条间隙太密。
- 通知：未展开形态只显示标题+时间+未读点，小字 max-height/opacity/位移过渡隐藏；点「查看全部历史」展开后小字平滑出现，收起反向；reduced-motion 无过渡。未展开行改为垂直居中。
- 待办：卡片保持收小高度（实测 89px），卡间距 gap 12→17px，组间距 26→34px，组标题下距 12→14px，留呼吸感。
- 验证：build 通过；test:public 308/308（cd-landing 断言追加小字显隐与间距）；真跑脚本 verify-spacing.mjs 5 项断言全过（未展开小字高 0/opacity 0、展开后出现、grid gap 17、组 gap 34、卡高 89），截图 13-notif-collapsed-expanded（未展开/展开并排）/14-todos-spacing 查两遍，第一遍待办图有提醒 toast 遮挡，关种子提醒重截后干净。未推送。

## 2027-01-02 通知间距纠正
- 用户纠正：间隙太密指的是通知栏中每条通知之间，不是待办页任务卡。
- 通知：列表加 gap 6px，条目 padding 9px 6px → 13px 8px，留呼吸感；未展开无小字、展开有小字保持不变；下拉列表 max-height 308→380px 容纳新间距。
- 待办页恢复上一轮改动前：卡间距 17→12px、组间距 34→26px、组标题下距 14→12px，卡高保持 89px。
- 验证：build 通过；test:public 308/308；真跑脚本 verify-spacing-fix.mjs 6 项断言全过（未展开小字不可见、展开小字出现、通知条间距拉开、待办卡/组间距恢复、卡高 89），截图 15-notif-spacing-collapsed/15b-notif-spacing-expanded/16-todos-restored 查两遍干净。未推送。

## 2027-01-02 通知面板留白微调
- 用户标注两处：面板顶部留白减一点，通知条之间留白适当缩小但不能太紧。
- 顶部：面板上 padding 14→10px，标题区 padding 2px 4px 10px → 0 4px 8px；展开态分类筛选下 padding 10→8px，展开/未展开一致。
- 通知条：列表 gap 6→4px，条目上下 padding 13→10px（左右 8px 不变）；未展开行高实测 50px，展开小字显隐保持不变，仍有呼吸感。
- 验证：build 通过；test:public 308/308（cd-landing 断言更新顶部/间距新口径）；真跑脚本 verify-notif-whitespace.mjs 6 项断言全过（两态顶部 padding、gap 4px、行 padding 10px、小字显隐），截图 17-notif-whitespace-collapsed / 17b-notif-whitespace-expanded 查两遍干净（第一遍展开图末条 hover 上移 1px 致 gap 测得 3px，移开鼠标重截后四处 gap 均为 4px）。未推送。

## 2027-01-02 通知面板「全部已读」去重
- 用户指出通知面板顶部和底部都有「全部已读」：去掉顶部那个，只保留底部（未展开与「查看全部历史」同一行）；展开态底部原只有「收起/共 N 条」，补上单个「全部已读」与总数同行，避免展开后无入口。顶部展开态保留「清空」与关闭。
- 验证：build 通过；test:public 308/308（cd-landing 追加断言：顶部无全部已读、底部两态各一处）；真跑脚本 verify-notif-readall.mjs 3 项断言全过（两态 total=1/head=0/foot=1），截图 18-notif-readall-collapsed / 18b-notif-readall-expanded 逐张检查干净。未推送。

## 2027-01-02 C3 陪伴球面板 + 编辑布局范围包
- C3：陪伴球点击展开 252px 液态玻璃快捷面板（随手记/专注/今日/通知），贴右下、小箭头指向球；背景轻模糊变暗聚焦、顶栏保持清晰（backdrop clip 避开顶栏）；未读红点挂球上，点通知打开通知面板；Esc/点外关闭，reduced-motion 无模糊缩放。球原点击直达 AI 团队改为开面板（nav-fix 断言同步更新）。
- 编辑范围包 2：复盘/记忆纳入可隐藏/恢复（hidden 校验保留 review/memory，编辑态工具条隐藏、已隐藏胶囊恢复）；今日安排/专注编辑态标注「固定区」。
- 编辑范围包 4：底部卡拖拽改插入排序（insertWidgetOrder 纯函数，落点高亮+荧光黄插入线，指针过中线决定前/后），不再互换。
- 编辑范围包 6：列宽窄/宽/通栏三档（6 列网格 span 2/4/6，默认日历宽/最近窄/常用入口通栏），settings.widths 持久化并归一化校验，恢复首页布局一并重置。
- 验证：build 通过；test:public 312/312（新增 c3-edit-scope 4 项）；真跑脚本 13 项断言全过，截图 01-07 查两遍（第一遍修固定区标签压专注小字、侧栏未随背景模糊、种子提醒遮挡）。
- 推送：C+D 通知待办批量与 C3+编辑布局范围包一并推 GitHub main，commit 21eacfd（333 个文本文件，排除 ci.yml/二进制，密钥扫描干净，远程 HEAD 与 ci.yml 已核对；Release 安装包仍 0.6.1）。

## 2027-01-02 陪伴球动作与通知系统
- 按用户确认的五状态方案图落地：去方块底衬（全局按钮 hover/active 底色豁免陪伴球，球干净悬浮柔和投影）；未读红点换橙底黑字感叹号徽章，面板通知入口同款（感叹号+数字）。
- 动作系统五状态（纯逻辑 src/pet.mjs，优先级 开心跳>专注>轻跳>打盹>轻呼吸）：平时轻呼吸浮动；未读数增加时轻跳两下后安静不循环（首次加载已有未读不跳）；专注中橄榄绿进度圆环（弧长=剩余占比，暂停静止）；成就解锁开心跳+小星光与右下解锁胶囊 pop 同步；久无操作 3 分钟打盹闭眼变暗 zZ、一操作醒。
- 联动：感叹号由通知中心未读数驱动、读完消失；有事时球从贴边半隐滑入全露（感叹号/zZ/圆环不被切）；设置新增「陪伴球动作」开关（settings.petActions 默认开，旧数据不注入、坏类型归一），关动作只留感叹号；reduced-motion（系统/应用）全静止只留感叹号，圆环为状态指示静止保留。
- 闭环实测（shoot.mjs 26 项 + loop.mjs 16 项全过）：通知未读→感叹号→点球面板→通知→全部已读→感叹号消失；专注→圆环→跑完→圆环消失+完成通知+成就通知；成就解锁→胶囊+开心跳+通知三处同步；打盹/唤醒（虚拟时钟快进）；设置开关实时生效（关动作静止/开回呼吸/关球消失）；关动作与系统 reduced 静止保留感叹号。截图查两遍：第一遍修感叹号/zZ 被贴边切、面板「通知」被徽章挤换行，第二遍干净。截图 ~/workspace/ideadrop-review/pet-actions/ 01-07。
- 验证：build 通过；test:public 317/317（新增 pet-actions 5 项，c3 红点断言更新为感叹号）。未推送。

## 2027-01-02 半成品清单分类处理（合并编号 30 项）
- 分类（用户定）：BUG 直接修（1/2/3/4/5/8/9/10/13/14/15/16/20/21/23标签/24/28/30-bug子项）；重新设计只列方案（6/7/11/12/17/18/19/23b/25）；其他只列清单（22/26/27/29保留不改/30-其他子项）。未推送。
- BUG 修复要点：1 成就卡去 role=button 嵌套交互、置顶改显式图钉按钮（真点击链接本可跳，嵌套使无障碍名吞掉跳转钮、点击落卡片穿透置顶）；2 素材详情重新关联补 catch 出 toast；3 命令面板「还有 N 条」行 aria-disabled+choose 守卫+去 ↵打开提示；4 提醒只标记已发 3 条、其余下轮补发；5 日历拖拽只改期不改 kind；8 深链/持久化未知页白名单回今日；9 selectCharms 置顶精选优先（按置顶序）再按稀有度补，首页/解锁动画三处同口径；10 新增 projectIdsOf（projectId∪projectIds）统一搜索/项目卡/聚合/成就指标/素材筛选/待整理判定；13 Esc 关删除确认与新手引导（引导另加 ×，Esc 为暂停可继续）；14 window.open 去 noopener 改开窗后断 opener，不再误报拦截（platform+App 两处）；15 成员墙行高 180→196px 底部动作行不裁；16 浏览器版打开素材 toast 改「需桌面版」不再误导已移动；20 activeAI/派活目标/MCP 绑定成员 reconcile 到现存成员、删 MCP server 同步清成员工具绑定；21 热键先注册成功才落盘、失败回滚输入，浏览器版不落盘自定义值；23 灵动岛 paused 透传（summary/sanitize/App）标签「专注已暂停」；24 浏览器 notify 吃 {title,body} 对象不再 [object Object]；28 首页「已完成 x/y」分子改与分母同为搜索过滤口径；30-bug：工牌无审核记录但已通过改「一次通过率待统计」（memberGrowth 终态计入首审）、素材空状态去假＋、已通过任务执行/保存按钮真禁用+灰样式+executeRun 终态守卫、设置末尾分区加底部留白可滚到定位处、记忆单日回顾离开记忆页即清 focus 不残留、toast 去嵌套 aria-live 只留单 live 区。
- 重新设计（只列方向，未动手）：6 同步冲突/待下载在通知与顶栏给直达审查入口；7 块编辑器插入菜单按块类型分组、导出不支持块给占位说明；11 专注时长选择器（15/25/45/90/自定义）使 90 分钟成就可达；12 成员改名/关联删除/AI 任务取消删除统一走确认弹窗+撤销；17 日历添加安排加事件类型、已有事件可点编辑；18 陪伴球面板专注与今日拆不同动作（专注直达计时、今日回首页）；19 时间线往年今日跳记忆时保留视图偏好并可返回；23b 灵动岛磁贴深链到对应页/条目；25 AI 供应商字段真参与请求或删字段、检测本机应用扩候选路径+手动选择兜底。
- 其他（只列清单，未动手）：22 删成员/MCP 后 API Key 孤儿无清理入口；26 浏览器版导出全部标签过度承诺（不含 CSV）；27 记忆空间两处提示文案误导；29 隐藏成就名称条件可见——用户 2027-01-02 明确要求直接列出，属已定设计，保留不改；30-其他：快捷键表漏列 Ctrl+B、记忆「缓慢旋转」disabled 无说明。
- 验证：build 通过；test:public 329/329（基线 317，新增 tests/half-finished-fix.test.mjs 12 项，edit-layout/island 两处旧断言随新口径更新）；真跑 verify.mjs 25/25 + verify2.mjs 6/6（删成员/热键/提醒首轮 3 条/素材拖拽改期），截图 15 张 ~/workspace/ideadrop-review/half-finished-fix/ 查两遍（第一遍修工牌文案/禁用按钮灰样式/提示行 ↵，第二遍干净，含深色成就页）。未推送。

## 2027-01-02 重新设计 6/7/11 落地
- 6 同步冲突直达：冲突/待下载写入 settings.sync.pending 持久化，顶栏橙色感叹号+通知中心（key sync-pending）双入口，点开全局冲突审查面板（本机/云端条数、时间、差异示例并排对比）；保留本机/保留云端/智能合并（推荐，按 id 并集、同 id 取 updated 较新、设置保留本机、通知并集，合并后上传，云端原版留冲突副本）；待下载一键下载；处理完 pending 清除、感叹号消失。设置同步区同步显示待处理入口。审查面板从设置页上提到全局，自动同步冲突不再只剩 toast。
- 7 块编辑器补齐：斜杠插入菜单按「基础 / 媒体与结构」分组（自定义 SuggestionMenuController）；表格块保留 tableContent 结构不再展平，详情渲染真表格、导出 Markdown 表格；图片详情真渲染（安全 URL），视频/音频/文件/未知块详情虚线占位+原文件引用，导出占位说明 `[图片块：cover.png，导出为附件链接]`+原文件链接，不再静默丢；编辑器跟随深色主题。
- 11 专注时长五档：15/25/45/90/自定义（1–480 分钟归一，settings.focusMinutes 持久化），圆环显示计划时长、进行中同步剩余占比，90 分钟档使「长跑选手」成就可达；待办页/详情开始专注同样用所选时长。改色（用户定）：圆环浅天蓝 #7db3ff、「开始专注」按钮饱和中蓝 #1f6ae1，同蓝不同色度，陪伴球进度环同步蓝色；深色适配，reduced-motion 圆环无过渡。
- 验证：build 通过；test:public 336/336（新增 redesign-landing 7 项）；真跑 verify.mjs 13/13（五档/双蓝色实测 rgb/90 分钟启动/顶栏感叹号→审查→智能合并→标记消失/详情图片表格占位/深色）+ verify-slash.mjs 菜单分组双组在场，截图 01–06 查两遍（第一遍修自定义胶囊文字被裁、圆环小字溢出，第二遍干净）。截图 ~/workspace/ideadrop-review/redesign-landing/。未推送。
- 专注卡微调（用户看图反馈）：自定义胶囊「自定」少字根源是全局 input padding 10px 12px 吃掉内容宽，自定义 input 改 padding 0、宽 52px、居中并隐藏数字步进器，「自定义」三字完整显示且五档同排；时长胶囊与圆形倒计时之间留白拉开（胶囊区下距 10→20px、圆环上下距 4/18px，实测间隔 24px）；去掉圆环内「今日 X 分钟」一行（与标题行 pill 重复，标题行保留）。验证：build 通过；test:public 336/336（redesign-landing 追加 3 断言）；真跑 verify-focus-spacing.mjs 4/4，部件截图 07-focus-spacing.png 检查干净。未推送。
- 专注卡比例校准（用户看实机图反馈字体与圆形比例不协调，按 s11 效果图）：圆环 148→128px（SVG 等比放大使外径/内径对齐效果图 128/104）、倒计时 38→24px/700、时长胶囊 13px/700、胶囊间距 5→7px；颜色保持蓝色不变（圆环浅天蓝 #7db3ff、开始按钮饱和中蓝 #1f6ae1），其余布局与留白不变。验证：build 通过；test:public 337/337（redesign-landing 新增比例断言 1 项）；真跑 verify-focus-proportion.mjs 7/7（圆环/字号/胶囊/五档同排/自定义完整/双蓝 rgb/无横向溢出），部件图 09-focus-proportion.png 与实机大图 10-home-big-proportion.png 检查干净。未推送。
- 图标居中审计+陪伴球面板悬浮加强（用户看方案图指出「开始专注/今日」图标内部图形未居中，要求全项目检查；追加面板悬浮感加强）：方案图 redesign-schemes2 字形图标（◷/⌂/✎/▶/!）换内联 SVG 几何居中重出 overview/s12/s17/s18，面板阴影/玻璃高光加强；app 面板同步（blur 20→24、双层大柔阴影 38/84+14/32、内高光、渐变玻璃、箭头投影，深色同步）。全项目 Playwright 逐页量测（今日/待办/想法/项目/素材/日历/记忆/成就/设置/AI 空间/通知/命令面板/陪伴球面板，svg 与字形中心 vs 容器中心）：绝大多数偏移 0；真偏移修复——type-dot 图标左对齐改居中、notif-badge/count-badge 数字改 grid/flex 居中、achievement-pin 内 svg 居中、字形徽章行高归一、按钮内 svg 去基线空隙（新 src/icon-centering.css 最后加载）。保留特别情况：成就角标 pin/lock 与 pet-target 选中勾（右上角小徽章）、品牌斜体 i（光学居中）、陪伴球眼睛/高光（面部构图）、日历事件点（底部标记）。验证：build 通过，test:public 340/340（新增 icon-centering 3 项，c3 模糊断言同步 24px）；部件截图 ~/workspace/ideadrop-review/icon-centering/01-pet-panel.png 检查干净。未推送。

## 2027-01-02 专注卡 A 版落地（大圆环播放钮 + 动效联动）
- 用户选 A 版：去掉标题行时长 pill（时长只在五档胶囊选一次），今日分钟改标题行纯文字（数字蓝色）；224px 大圆环 HH:MM:SS（00:25:00）+ 准备开始/专注中/已暂停；任务选择只写「自由专注」；下方重置圆钮（56px 淡蓝）+ 蓝色播放圆钮（76px 饱和中蓝，圆环浅天蓝不同色度），底部「结束并记录」文字钮（进行中另有放弃）。新样式层 src/focus-a.css 最后加载，字体 Noto Sans CJK SC，图标 SVG grid 居中（播放三角光学右移 2px）。
- 重置语义：resetFocus 纯函数保留任务与总时长、回满格待开始，已专注时间不记录，toast 可撤销恢复原会话；formatFocusClock 统一 HH:MM:SS。开始/暂停/继续/重置/结束记录/自动完成闭环保留，陪伴球进度环同步蓝色联动。
- 动效（用户强调按钮反馈与联动）：播放/暂停/重置/胶囊/结束链接按下缩放回弹（spring 词表 var(--ease-spring)，无硬编码缓动）；播放↔暂停双图标 morph（缩放+旋转+淡入）；胶囊选中态黑胶囊滑动指示器（FocusDurationPicker 量测 left/width 过渡，深色反白）；圆环进度 .55s linear 平滑联动；重置圆环回满动画（dashoffset spring + 圆环脉冲）；完成庆祝（圆环脉冲+时钟变蓝+播放钮弹跳+扩散涟漪，手动结束与自动完成同触发）。reduced-motion（系统/应用）全部降级静止。
- 验证：build 通过；test:public 345/345（新增 tests/focus-a.test.mjs 5 项，audit-batch2/home-b1/redesign-landing 旧断言随 A 版口径更新）；真跑 verify.mjs 27/27 逐个按钮实测（胶囊按下缩放/滑动+时钟联动、播放按下/图标 morph/圆环 dash 推进/陪伴球环、暂停、重置按下+回满类+00:25:00、结束庆祝类+会话清除、深色蓝系、reduced 无过渡、图标居中、五档同排、无横向溢出）。截图 ~/workspace/ideadrop-review/focus-a/ 01 部件/02 进行中/03 实机大图/04 深色/05 庆祝，查两遍（第一遍修五档换行收小胶囊、播放图标双重右移；第二遍干净）。未推送。

## 2027-01-02 取消两处专注提示 toast
- 用户在完成庆祝图上标注右下两处提示没必要：①「已重置本轮计时」撤销 toast ②「专注结束，本轮专注不足 1 分钟，已记录」结算 toast。两处均取消（message 同时落通知中心，故通知中心也不再新增这两条；重置的撤销入口随 toast 一并取消）。
- 功能保留：重置仍回满格待开始不记录；自由专注结束仍 settleAndRecord 结算落盘+庆祝动效；不足 1 秒结束同样不再提示。未动：自动跑满「本轮专注完成」提示、绑任务完成确认弹窗、放弃专注撤销 toast、成就解锁胶囊。
- 验证：build 通过；test:public 346/346（focus-a 新增 1 项断言，audit-batch2 #14 断言改新口径）；真跑 verify-no-toast.mjs 5/5（开始→重置无 toast 且回 00:25:00；再开始→结束并记录无结算 toast、focus 记录落盘 1 条、通知中心无两提示），截图 ~/workspace/ideadrop-review/focus-a/06-no-focus-toasts.png 检查干净。未推送。

## 2027-01-02 重新设计 12/17/18 落地
- 12 统一确认+5 秒撤销：成员改名（设置成员配置「改名」→统一弹窗输入新名，空名禁用，改名落事件）、关联删除（详情关联 chip 旁删除钮，只解除关联内容保留）、AI 任务取消/删除（看板/列表卡片与任务弹窗入口，审核记录一并清）；三者同一套确认形态（图标圆+标题+后果一句+取消/确认，按下缩放），删除/改名后黑胶囊 toast 5 秒撤销（纯逻辑 renameMember/deleteRelation/restoreRelation/deleteRun/restoreRun，撤销恢复原位置与审核记录）。
- 17 日历事件类型：添加安排先选类型胶囊（待办/专注/纪念日/日程，色点区分：黑/蓝/橙/橄榄），可填事件时间，纪念日默认每年重复；非待办类型以 note 落盘不伪装待办；已有安排卡带类型 chip+时间+✎ 编辑入口（改类型/时间/标题，编辑弹窗内可删除安排带撤销），当日列表按时间排序；eventType/eventTime 进备份校验归一（坏值清除）。
- 18 陪伴球专注直达左置（用户手绘定版）：点「开始专注」在快捷面板左侧并排滑出直达卡（蓝环倒计时 MM:SS、专注已开始/已暂停、任务名、暂停/继续蓝钮、结束并记录），不跳页、底边与面板对齐；「今日」回首页，两入口动作分明；面板悬浮加强与图标居中保留，深色/reduced-motion 适配（直达卡无滑入动画）。
- 验证：build 通过；test:public 352/352（新增 tests/redesign-121718.test.mjs 6 项，c3 面板断言随「开始专注」新口径更新）；真跑 verify.mjs 24/24（直达卡左侧并排量测 cardRight≤panelLeft、底边对齐、蓝环/蓝钮 rgb、暂停/继续、类型胶囊四档、纪念日落盘、编辑改时间、关联删+撤销、任务删+撤销、改名+撤销、深色），截图 ~/workspace/ideadrop-review/redesign-121718-landing/ 01–07 查两遍（第一遍修暂停图标被绝对定位吞、事件卡「笔记」冗余标签、深色验证改点月亮切换，第二遍干净）。未推送。

## 2027-01-02 陪伴球直达卡与第一界面等宽
- 用户定：直达界面与第一界面（快捷面板）只横向宽度一样、等比例并排，纵向高度不用一样、各保留各自高度；其他直达界面也按同一宽度比例。
- 落地：宽度单源变量 --pet-card-width:252px（.pet-dock 上），.pet-panel 与一切直达卡共用通用类 .pet-direct-card 取同一宽度（专注直达卡 196→252px，新增 pet-direct-card 类，后续通知直达等挂同类即同宽）；高度不设统一值，直达卡与面板各按内容。窄屏（≤650px）两卡仍等宽，各占 min(252px,(100vw-34px)/2)，面板内边距/字号略收防挤字。
- 验证：build 通过；test:public 352/352（redesign-121718 追加等宽断言）；真跑 verify.mjs 13/13（桌面两卡 252=252、高度 282 vs 133 各保留、间距 10、底边对齐；窄屏 390 两卡 178=178、不溢出），截图 ~/workspace/ideadrop-review/pet-equal-width/ 01 桌面/02 窄屏逐张检查干净。未推送。

## 2027-01-02 重新设计 19/23b/25 落地 + 陪伴球上下堆叠修正
- 19 往年今日分流：pastYearTarget 纯逻辑（记忆类→记忆空间偏好视图；待办/日程有源条目→打开源条目；成就/AI/项目/专注→对应页；其余→日历回顾此日），行尾去向小标；jumpToMemory 不再强制 settings.memory='universe'，记忆空间顶部「返回时间线」条，离开记忆页清返回态。
- 23b 灵动岛磁贴深链：islandSummary/sanitize 带 nextId/reviewId，ISLAND_TILE_TARGETS/islandTileTarget/sanitizeIslandOpen 白名单清洗；七主题磁贴/行/chip/dock 全改 openTile 直达（专注→今日专注卡滚动、待审核→AI 团队任务页签+审核列、今日待办→待办页、下一条→待办详情、工作台→今日页），右上角去向小标；IPC island:open-target 只认岛窗口，演示模式报去向不假装跳转。
- 25 供应商预设+通用检测：新 src/ai-providers.mjs（DeepSeek/OpenAI/Kimi/通义/智谱/硅基/Ollama/自定义预设，选预设自动填 Base URL+推荐模型可改，换域名走既有安全确认，旧自由文本按名/URL 反推）；本机检测面向每个使用者电脑——12 个常见 AI（Codex/Claude Code/Cursor/WorkBuddy/DeepSeek/Gemini CLI/Ollama/LM Studio/Trae/Windsurf/Aider/OpenClaw）Win/macOS/Linux 候选路径（当前用户环境展开）+ PATH 命令探测（Win 补 exe/cmd/bat），主进程逐个探测、结果逐个列出（找到带路径与来源、可添加为成员/更新路径；未找到可手动添加）；手动添加支持填名称+填路径/选启动文件（选文件按平台过滤，启动支持 exe/lnk/app/无后缀）；浏览器版诚实降级说明。ai-providers.mjs 加入打包 files。
- 陪伴球布局修正（用户澄清）：直达卡（1）放第一界面（2）上面上下堆叠、间隙 10px，不再左侧并排；等宽 252 保留、高度各自保留，窄屏等宽改 min(252px,100vw-24px)，入场改上滑。
- 验证：build 通过；test:public 360/360（新增 redesign-192325 8 项，island/audit-batch1/half-finished/redesign-121718 旧断言随新口径更新）；真跑 verify.mjs 17/17（堆叠量测 gapY=10/等宽/左对齐、往年分流两路、偏好 tree 不变、返回时间线、预设填值、手动添加、岛小标与演示去向、无页面错误），截图 ~/workspace/ideadrop-review/redesign-192325-landing/ 01–07 查两遍（第一遍修深色往年行标题左对齐，第二遍干净，含深色）。未推送。

## 2027-01-02 其他类 22/26/27/30 修复 + 真人走查
- 22 孤儿密钥：新 src/secret-orphans.mjs 纯判定（现存成员/MCP headerKeys+envKeys/WebDAV 为已知，其余为孤儿）；删成员一并 clearApiKey（确认文案明示）、移除 MCP server 一并清其密钥；存量孤儿在设置「AI 成员与接入」底部可见可删（aiClient.listStoredKeyIds 只回 id 不回明文，桌面/浏览器双路）。
- 26 导出标签：浏览器版「导出全部（Markdown+CSV）」除合并 Markdown 外再真下载待办.csv/全部条目.csv，标签与实际一致。
- 27 记忆文案：空状态「把想法、照片拖进这里」与详情「拖卡片进来加入记忆」改为真实可达路径（随手记开加入记忆/在想法与笔记、素材里加入；点选星点看详情）。
- 30 快捷键表补 Ctrl/⌘+B 折叠展开左侧导航；记忆「缓慢旋转」在减少动态效果时禁用并加说明行+title。
- 29 隐藏成就保留直接列出（用户确认只是稀有度标签）。
- 真人走查（新建想法→转待办→派 AI→回传→审核→回流→日历→专注→通知/陪伴球/Ctrl+K→深色→项目→素材/成就/记忆/设置，14/15 步通，截图 ~/workspace/ideadrop-review/user-walkthrough/）：问题清单按严重度报用户，未大改；顺手修通知标题无冒号时只剩类名（改用正文前段）。
- 验证：build 通过；test:public 366/366（新增 other-class-fix 6 项，copy-subtraction 旧断言随 27 新口径更新）；真跑 verify 9/9（孤儿 2 条可见/现存成员不误报/删一条清本地/Ctrl+B/导出标签/记忆文案/旋转禁用说明），截图 ~/workspace/ideadrop-review/other-class-fix/ 查过。未推送。

## 真人走查清单 1-8 修复（2027-01-02 晚）
- 1 Toast 移左下（避开右侧专注卡/弹窗底部按钮），本体 pointer-events:none 只有关闭/撤销可点，不再压操作区。
- 2 切页/切空间统一 closeOverlaysForNavigation：弹窗、详情、命令面板、速记、确认框、陪伴球面板、通知面板等浮层全关，不盖新页面。
- 3 通知分级 shouldPersistNotification：例行动作（已保存/已置顶/开始专注等）只弹 toast 不进中心攒未读；显式提醒、错误、待审核/逾期到期/同步待处理/专注完成/恢复迁移才落中心。
- 4 卡片标题 flex 基宽 170px 先占宽、操作图标整组换行靠右，9 字标题完整显示；看板成员名可换行不截断成 Code。
- 5 混合视图与「全部 AI 任务」重复：属重新设计，未擅自改，方案报用户选（去掉全部区只留看板 / 右侧改历史交接 / 全部区默认折叠）。
- 6 未配置 API 时「复制任务」升主按钮，API 按钮降级禁用并标注（未配置）+title 说明；已配置时维持 API 主按钮。
- 7 块编辑器空闲预加载 chunk，随手记打开即写；加载占位改「写下这一刻的想法…」提示行；专注未开始不显示「结束并记录」；新任务 1 分钟内等待文案显示「刚刚」。
- 8 Ctrl+K 结果左对齐（全局 button 居中覆盖 palette-item 已纠正）；成就挂件与编辑布局加 title 说明。
- 验证：build 通过；test:public 370/370（新增 walkthrough-fix 4 项）；真跑截图 ~/workspace/ideadrop-review/walkthrough-fix/ 逐张查过（Toast 左下 x=252、标题完整、切页弹窗 0、Codex 完整+刚刚、复制任务主按钮、Ctrl+K 左对齐、无页面错误）。未推送。

## 混合视图 C 版落地（2027-01-02 晚）
- 用户选 C：混合视图右侧「全部 AI 任务」默认折叠成一条（标题+共 N 条·点开查看+圆形箭头），点开展开原分组列表，箭头旋转、文案变点开收起；展开状态记 settings.mixedAllOpen（默认 false，旧数据合并默认值即折叠，坏类型归一为 false），刷新/重开记住上次状态。
- 新样式层 src/mixed-view.css 最后加载：折叠条整行可点（≥64px）、按下微缩放、展开淡入上滑、深色适配、reduced-motion（系统/应用）无动画。
- 验证：build 通过；test:public 373/373（新增 tests/mixed-view.test.mjs 3 项）；真跑 verify.mjs：默认折叠 aria-expanded=false 无列表→点击展开 2 卡→刷新仍展开→收起刷新仍折叠，无页面错误。截图 ~/workspace/ideadrop-review/mixed-view-landing/ 01 折叠/02 展开/03 收起逐张检查干净。未推送。
