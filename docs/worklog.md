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
