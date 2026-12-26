# IdeaDrop 工作台

Windows 本地桌面应用，集个人工作台与 AI 控制台于一体。可以随手记下想法、管理待办和项目，把内容整理成任务，并记录 AI 返回的结果与审核意见。源码还包含独立的动效设计台。

## 安装

[下载 Windows x64 安装包](https://github.com/ulysses27/IdeaDrop/releases/latest)。无需另装 Node.js。安装包未签名，Windows 可能提示未知发布者。升级前请从设置中的本地数据区域导出备份，再退出旧版。备份包含记录和文件路径，原文件需另存。

首次启动没有预置个人记录。数据保存在本机。AI 成员需自行配置，任务文本与结果可手动复制，不包含第三方账号或服务凭据。

## 从源码运行

使用 Node.js 24 和 npm 11，在仓库根目录运行以下命令。

    npm ci
    npm run build
    npm start

单独运行 npm run motion-lab 可打开动效设计台。建议只在本机运行开发服务。

## 测试范围

运行 npm run test:public 可执行不依赖本机历史交付档案的测试。公开快照不含带有本机路径的 deliveries 目录，依赖它的 7 个测试文件会列出并跳过。原始完整测试命令 npm test 需要这些档案。历史打包脚本会写入上级目录，日常体验请直接使用 Releases 中的安装包。
