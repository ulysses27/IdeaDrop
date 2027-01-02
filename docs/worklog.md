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
