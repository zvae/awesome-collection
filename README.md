# 我的收藏导航

记录值得收藏的开源项目、在线工具与网站。

目前共收藏 **26** 项。欢迎通过 Issue 投稿，审核通过后自动更新。

提交入口：仓库顶部 **Issues → New issue → 收藏推荐**。仓库地址、预览地址至少填一个，分类和说明必填，标签可选。

移除入口：**Issues → New issue → 移除收藏**，填写现有地址和移除理由；审核通过后自动更新目录和网页。

[在线导航](<https://zvae.github.io/awesome-collection/>) · [使用与部署](docs/SETUP.md) · [网页部署](docs/PAGES.md) · [审核规则](docs/MODERATION.md) · [原始数据](data/collection.json)

Stars 使用 [Shields.io 动态徽章](https://shields.io/badges/git-hub-repo-stars)，数量可能有缓存延迟。

<!-- 本文件由 npm run build 自动生成，请修改 config.json 或 data/collection.json。 -->

## 分类目录

- [AI 与大模型](#category-1)（4）
- [开发工具](#category-2)（7）
- [效率工具](#category-3)（11）
- [网站与设计](#category-4)（1）
- [数据处理](#category-5)（2）
- [学习资源](#category-6)（0）
- [其他](#category-7)（1）

<a id="category-1"></a>

## AI 与大模型

| 项目 | 推荐理由（说明） | 标签 | Stars | 预览 | 来源 |
| --- | --- | --- | --- | --- | --- |
| [Thysrael/Horizon](<https://github.com/Thysrael/Horizon>) | 聚合多来源资讯并借助 AI 生成中英文简报，适合搭建个人新闻雷达、跟踪关注主题与自动化资讯整理。 | AI · 资讯聚合 · 自动化 · 日报 | [![Stars](https://img.shields.io/github/stars/Thysrael/Horizon?style=social)](https://github.com/Thysrael/Horizon/stargazers) | [预览](<https://www.horizon1123.top/>) | 手动收录 |
| [hypit-ai/hypit](<https://github.com/hypit-ai/hypit>) | 用 AI Agent 串联视频脚本、素材与变体制作，适合研究视频内容创作和自动化生产流程。 | AI · 视频制作 · 自动化 · 内容创作 | [![Stars](https://img.shields.io/github/stars/hypit-ai/hypit?style=social)](https://github.com/hypit-ai/hypit/stargazers) | [预览](<https://hypit.ai/>) | 手动收录 |
| [storytold/craft-anything](<https://github.com/storytold/craft-anything>) | 通过软件界面与行为分析辅助构建网站、应用或游戏，适合研究 AI 辅助的软件理解与项目生成流程。 | AI · 软件分析 · 代码生成 · Rust | [![Stars](https://img.shields.io/github/stars/storytold/craft-anything?style=social)](https://github.com/storytold/craft-anything/stargazers) | — | 手动收录 |
| [Orkas-AI/Orkas](<https://github.com/Orkas-AI/Orkas>) | 开源（MIT）、本地优先的多 Agent 桌面应用，由 Commander 拆解目标并调度内置专家 Agent 以及 Claude Code、Codex、OpenCode 等 CLI Agent 协作，产出报告、演示稿、视频和 Office 文档等成品；项目保存目标、记忆与待办，支持定时任务持续推进。适合需要把资料整理成可编辑报告或汇报材料、并希望数据和密钥留在本地的个人与小团队。 | 开源 · 桌面应用 · 多 Agent 协作 · 本地优先 | [![Stars](https://img.shields.io/github/stars/Orkas-AI/Orkas?style=social)](https://github.com/Orkas-AI/Orkas/stargazers) | [预览](<https://orkas.ai/?source=gh_zvaecollect&lang=zh>) | [投稿 #19](https://github.com/zvae/awesome-collection/issues/19) |

<a id="category-2"></a>

## 开发工具

| 项目 | 推荐理由（说明） | 标签 | Stars | 预览 | 来源 |
| --- | --- | --- | --- | --- | --- |
| [ivankovic/omnidiff](<https://github.com/ivankovic/omnidiff>) | 面向代码、图片、PDF、字体等内容的差异对比工具，可集成 Git 工作流，适合更细致地查看文件变化。 | Rust · 差异对比 · Git · 命令行 | [![Stars](https://img.shields.io/github/stars/ivankovic/omnidiff?style=social)](https://github.com/ivankovic/omnidiff/stargazers) | [预览](<https://ivankovic.github.io/omnidiff/showcase/>) | 手动收录 |
| [orbien-org/orbien](<https://github.com/orbien-org/orbien>) | 将本地服务暴露到公网的轻量隧道工具，提供跨平台桌面客户端与服务端 Web 管理界面，适合自建内网穿透。 | Rust · 内网穿透 · 自托管 · 跨平台 | [![Stars](https://img.shields.io/github/stars/orbien-org/orbien?style=social)](https://github.com/orbien-org/orbien/stargazers) | [预览](<https://orbien-org.github.io/orbien>) | 手动收录 |
| [DEEIX-AI/Winc](<https://github.com/DEEIX-AI/Winc>) | Rust 编写、采用自有渲染引擎的桌面编辑器，可作为轻量原生代码编辑器的候选。 | Rust · 编辑器 · 桌面应用 | [![Stars](https://img.shields.io/github/stars/DEEIX-AI/Winc?style=social)](https://github.com/DEEIX-AI/Winc/stargazers) | [预览](<https://winc.si/>) | 手动收录 |
| [feigeCode/navop](<https://github.com/feigeCode/navop>) | Rust + GPUI 编写的原生桌面工作台，把 MySQL / PostgreSQL / ClickHouse 等数据库客户端、Redis / MongoDB 浏览、SSH / SFTP、终端、端口转发与远程桌面收进同一个窗口，还提供 SQL 生成与 ACP Agent 协作，全程不依赖 WebView 或 Electron。适合后端与运维用一个工具替代数据库客户端加终端工具的组合。 | Rust · 数据库客户端 · SSH · 终端 · 桌面应用 · AI | [![Stars](https://img.shields.io/github/stars/feigeCode/navop?style=social)](https://github.com/feigeCode/navop/stargazers) | [预览](<https://navop.dev/>) | [投稿 #10](https://github.com/zvae/awesome-collection/issues/10) |
| [rokartur/rscode](<https://github.com/rokartur/rscode>) | Rust + GPUI 实现的原生代码编辑器，以重建 VS Code 的工作台、编辑器和服务为目标，保留熟悉的界面、快捷键与设置；通过独立扩展宿主运行 VS Code 扩展，使用 Open VSX 扩展源，支持 macOS、Linux 和 Windows。适合关注原生桌面体验与资源占用、希望沿用 VS Code 操作习惯的开发者。 | Rust · 编辑器 · VS Code · GPUI · 跨平台 · 开发工具 · Open VSX | [![Stars](https://img.shields.io/github/stars/rokartur/rscode?style=social)](https://github.com/rokartur/rscode/stargazers) | [预览](<https://rscode.app/>) | [投稿 #20](https://github.com/zvae/awesome-collection/issues/20) |
| [sufaith/xxf-json-frontend-toolbox](<https://github.com/sufaith/xxf-json-frontend-toolbox>) | 项目自荐。联调接口时，可以把两次返回的 JSON 放在浏览器里对比，检查字段增删和类型变化。处理长整型 ID 时，格式化器的“仅调整空白”模式可以保留原始数字文本，避免把 ID 舍入。还可以从示例生成 TypeScript 接口，或将 Java Properties 配置转为 YAML。上述操作无需注册。 | JSON · TypeScript · YAML · 接口调试 | [![Stars](https://img.shields.io/github/stars/sufaith/xxf-json-frontend-toolbox?style=social)](https://github.com/sufaith/xxf-json-frontend-toolbox/stargazers) | [预览](<https://xxf.app/>) | [投稿 #21](https://github.com/zvae/awesome-collection/issues/21) |
| [net.anagnoraxis.com](<https://net.anagnoraxis.com/>) | 中文网络排障工具集，提供出口与分流核对、IP 归属信息、DNS 解析器对照查询、WebRTC 与 IPv6 检查及 Claude/ChatGPT 连通性测试，并配 12 个主题的排查指南。结果留在本地浏览器、分享默认脱敏，适合排查代理分流、DNS 或 WebRTC 异常。 | 网络诊断 · DNS · 浏览器工具 · 中文 | — | [预览](<https://net.anagnoraxis.com/>) | [投稿 #18](https://github.com/zvae/awesome-collection/issues/18) |

<a id="category-3"></a>

## 效率工具

| 项目 | 推荐理由（说明） | 标签 | Stars | 预览 | 来源 |
| --- | --- | --- | --- | --- | --- |
| [vorssaint/vorssaint-utils](<https://github.com/vorssaint/vorssaint-utils>) | 开源的 macOS 菜单栏工具集，将常用系统操作与实用功能集中到菜单栏，适合整理日常桌面工作流。 | macOS · 菜单栏 · 效率工具 | [![Stars](https://img.shields.io/github/stars/vorssaint/vorssaint-utils?style=social)](https://github.com/vorssaint/vorssaint-utils/stargazers) | [预览](<https://vorssaint.com/>) | 手动收录 |
| [onekb/OpenUU](<https://github.com/onekb/OpenUU>) | 支持整屏远程桌面与单应用窗口串流，可将远端应用放到本机工作区，适合多设备协作与远程办公。 | 远程桌面 · 单应用窗口 · 跨平台 · 自托管 | [![Stars](https://img.shields.io/github/stars/onekb/OpenUU?style=social)](https://github.com/onekb/OpenUU/stargazers) | [预览](<https://openuu.1kb.ren/>) | 手动收录 |
| [kunkundi/crossdesk](<https://github.com/kunkundi/crossdesk>) | 支持 Web 客户端访问的跨平台远程桌面工具，适合远程控制、多端访问及自建远程协作环境。 | 远程桌面 · 跨平台 · Web客户端 · 自托管 | [![Stars](https://img.shields.io/github/stars/kunkundi/crossdesk?style=social)](https://github.com/kunkundi/crossdesk/stargazers) | [预览](<https://www.crossdesk.cn/>) | 手动收录 |
| [marktext/marktext](<https://github.com/marktext/marktext>) | 跨平台的 Markdown 编辑器，支持所见即所得编辑，适合日常写作、文档整理与本地 Markdown 文件编辑。 | Markdown · 编辑器 · 写作 · 跨平台 | [![Stars](https://img.shields.io/github/stars/marktext/marktext?style=social)](https://github.com/marktext/marktext/stargazers) | [预览](<https://www.marktext.me/>) | [投稿 #5](https://github.com/zvae/awesome-collection/issues/5) |
| [zhitongblog/solomd](<https://github.com/zhitongblog/solomd>) | 本地优先的 Markdown 编辑器，集成 AI 与 MCP，适合笔记整理、知识库管理和与编程助手协同处理文档。 | Markdown · 本地优先 · AI · MCP · 知识管理 | [![Stars](https://img.shields.io/github/stars/zhitongblog/solomd?style=social)](https://github.com/zhitongblog/solomd/stargazers) | [预览](<https://solomd.app/>) | [投稿 #6](https://github.com/zvae/awesome-collection/issues/6) |
| [gelenmedya/rustyfiles](<https://github.com/gelenmedya/rustyfiles>) | Rust 编写的 Windows / macOS 文件管理器，作为资源管理器与 Finder 的替代品；支持标签页、双栏、把压缩包当文件夹浏览、空格键快速预览，基于 GPUI 做 GPU 加速渲染，主打大目录下不冻结。适合嫌系统自带文件管理器功能太少、希望文件浏览更快更顺手的桌面用户。 | Rust · 文件管理 · 双栏 · 标签页 · 桌面应用 · Windows · macOS | [![Stars](https://img.shields.io/github/stars/gelenmedya/rustyfiles?style=social)](https://github.com/gelenmedya/rustyfiles/stargazers) | [预览](<https://rustyfiles.com/>) | [投稿 #9](https://github.com/zvae/awesome-collection/issues/9) |
| [zvae/devtools\_hub](<https://github.com/zvae/devtools_hub>) | Rust + egui 编写的桌面小工具集，覆盖 macOS 与 Windows：剪贴板历史管理、文件搜索、JSON 编辑与格式化、时间戳转换、随机密码生成、Base64 / URL / UTF-8 编解码，以及截屏标注与贴图；还参照 uTools 做了鼠标中键快捷面板，选中 JSON 或时间戳后按中键即可带入对应工具。适合想要一个轻量本地工具收纳盒的用户。 | Rust · 剪贴板 · 截图贴图 · JSON · 时间戳 · 密码生成 · 桌面应用 | [![Stars](https://img.shields.io/github/stars/zvae/devtools_hub?style=social)](https://github.com/zvae/devtools_hub/stargazers) | — | [投稿 #11](https://github.com/zvae/awesome-collection/issues/11) |
| [Ray-lea/Argus](<https://github.com/Ray-lea/Argus>) | Rust + GPUI Kit 构建的原生 Windows 任务管理器，提供进程树及 CPU、内存、磁盘、网络、GPU 实时监控，支持性能历史回溯、查找文件占用、查看端口连接，以及管理服务和启动项；还可通过 MCP 向 AI 客户端提供只读系统信息。适合替代系统任务管理器、排查资源占用与系统卡顿。 | Rust · Windows · 任务管理 · 系统监控 · 进程管理 · GPUI · MCP · 桌面应用 | [![Stars](https://img.shields.io/github/stars/Ray-lea/Argus?style=social)](https://github.com/Ray-lea/Argus/stargazers) | [预览](<https://argustask.com/>) | [投稿 #12](https://github.com/zvae/awesome-collection/issues/12) |
| [ZiChuanLan/Resource-radar](<https://github.com/ZiChuanLan/Resource-radar>) | 可自托管的福利与资讯聚合工具，定时采集开发者社区、游戏平台、GitHub、Reddit、Telegram 和 RSS 等来源，通过规则初筛、AI 语义审核与跨源去重，将免费资源、限时优惠、开源项目和新闻分类展示，并按关键词、类别等条件推送到 Telegram。支持 Docker 部署，适合集中追踪软件限免、游戏福利及技术资讯，减少逐站浏览和无关信息干扰。 | 自托管 · 信息聚合 · AI · 自动化 · RSS · Telegram · 限免 · Docker | [![Stars](https://img.shields.io/github/stars/ZiChuanLan/Resource-radar?style=social)](https://github.com/ZiChuanLan/Resource-radar/stargazers) | [预览](<https://radar.zichuanlan.top/>) | [投稿 #13](https://github.com/zvae/awesome-collection/issues/13) |
| [HuhDept/WinRust](<https://github.com/HuhDept/WinRust>) | Rust 编写的原生 Win32 Windows 10/11 Shell 替代与系统工具集（无 .NET / Electron），单个安装程序可选装 topbar 任务栏、标签页文件管理器、基于 NTFS MFT 的即时搜索（Alt+Space）、任务管理器、磁盘占用可视化与磁盘清理等组件，支持 9 种界面风格、13 种语言与沙箱化 Mod，强调轻量、可单独卸载和回滚。适合想精简 Windows 或尝试 Rust 原生桌面工具的用户。注意：项目仍处 v0.x 快速迭代期，替换 Shell 对系统改动较深，安装包暂未代码签名，purge 清理不可逆，建议先在虚拟机或备用机体验。 | Rust · Windows · Shell · 文件管理 · 任务管理 · 系统工具 · 桌面应用 · 观察中 | [![Stars](https://img.shields.io/github/stars/HuhDept/WinRust?style=social)](https://github.com/HuhDept/WinRust/stargazers) | — | [投稿 #26](https://github.com/zvae/awesome-collection/issues/26) |
| [Koimsurai/Arke](<https://github.com/Koimsurai/Arke>) | Rust + GPUI 编写的 GPU 渲染 Windows 10/11 文件管理器，单 exe 分发，另有 Linux 预览版。列表、排序、缩略图、搜索与文件操作均在 UI 线程外执行，大目录和离线网络共享下仍保持流畅；支持标签页与工作区、双栏对比、空格键 Quick Look 预览（图片/RAW/PDF/Office/压缩包/音视频）、标签、即时全盘文件名搜索、批量重命名、Shelf 暂存与可暂停/撤销的文件任务，并可选替代系统资源管理器打开文件夹。默认不改动系统设置，卸载可还原；安装包未做 Windows 代码签名，首次运行可能触发 SmartScreen 提示。 | Rust · GPUI · 文件管理 · 桌面应用 · Windows · 标签页 · 快速预览 · 双栏 | [![Stars](https://img.shields.io/github/stars/Koimsurai/Arke?style=social)](https://github.com/Koimsurai/Arke/stargazers) | [预览](<https://arke.page/>) | [投稿 #30](https://github.com/zvae/awesome-collection/issues/30) |

<a id="category-4"></a>

## 网站与设计

| 项目 | 推荐理由（说明） | 标签 | Stars | 预览 | 来源 |
| --- | --- | --- | --- | --- | --- |
| [robbietilton/Compositor](<https://github.com/robbietilton/Compositor>) | 面向 Mac 的图像编辑工具，可作为图片处理与设计工作流的候选，便于跟踪原生桌面图像编辑方案。 | macOS · 图像编辑 · 设计工具 | [![Stars](https://img.shields.io/github/stars/robbietilton/Compositor?style=social)](https://github.com/robbietilton/Compositor/stargazers) | — | 手动收录 |

<a id="category-5"></a>

## 数据处理

| 项目 | 推荐理由（说明） | 标签 | Stars | 预览 | 来源 |
| --- | --- | --- | --- | --- | --- |
| [SpringHgui/daro](<https://github.com/SpringHgui/daro>) | Rust 构建的跨平台桌面数据库客户端，可作为数据库管理工具的候选，继续观察功能完善度与稳定性。 | 数据库 · 桌面应用 · Rust · 观察中 | [![Stars](https://img.shields.io/github/stars/SpringHgui/daro?style=social)](https://github.com/SpringHgui/daro/stargazers) | — | 手动收录 |
| [D4Vinci/Scrapling](<https://github.com/D4Vinci/Scrapling>) | 覆盖请求、页面解析与爬取流程的 Python Web 采集框架，适合网页数据提取和自动化采集任务。 | Python · 爬虫 · 数据采集 · 自动化 | [![Stars](https://img.shields.io/github/stars/D4Vinci/Scrapling?style=social)](https://github.com/D4Vinci/Scrapling/stargazers) | [预览](<https://scrapling.readthedocs.io/en/latest/>) | 手动收录 |

<a id="category-6"></a>

## 学习资源

暂无收藏。

<a id="category-7"></a>

## 其他

| 项目 | 推荐理由（说明） | 标签 | Stars | 预览 | 来源 |
| --- | --- | --- | --- | --- | --- |
| [ch6vip/novel-sound](<https://github.com/ch6vip/novel-sound>) | 整合小说、听书、漫画等内容的跨平台阅读客户端，适合作为阅读与音频内容管理工具的候选。 | 阅读 · 听书 · Flutter · 跨平台 | [![Stars](https://img.shields.io/github/stars/ch6vip/novel-sound?style=social)](https://github.com/ch6vip/novel-sound/stargazers) | [预览](<https://novel.tttq.de/>) | 手动收录 |
