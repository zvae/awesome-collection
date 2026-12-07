# GitHub Pages 导航网站

导航网页与 README 使用同一份 `data/collection.json`。网站支持关键词搜索、分类、标签组合筛选，以及最近收录、Stars 和名称排序。可切换卡片与表格视图，保留筛选和排序条件，并在本机记住视图选择。可直接分享包含筛选条件与 `view=table` 的地址，支持桌面和手机布局；手机上的表格可横向滑动。

标签筛选默认在桌面显示两行，在宽度不超过 760px 的手机等小屏显示一行；超出时提供“展开 / 收起”，窗口尺寸变化后按实际换行重新计算。折叠的标签不会进入键盘 Tab 导航，筛选结果区仍会显示当前选择的标签。手机端使用横向滚动分类、单列卡片和更适合触控的操作间距。

右上角通过太阳、月亮、显示器三个图标切换浅色、深色、跟随系统，只显示图标，选中项以圆形底色高亮；支持键盘方向键选择。首次访问默认跟随系统。手动选择在本机保存；选择跟随系统后，会实时响应系统外观变化。卡片、表格和筛选控件均支持深色主题。

外观切换旁的 GitHub 图标在新窗口打开当前收藏仓库，与投稿入口使用相同的仓库配置；未配置仓库时隐藏。

切换主题时，选中圆点平滑移动，页面颜色渐变过渡；系统设置“减少动态效果”时关闭动画。页脚显示网站最近一次构建的更新时间，统一使用北京时间；刷新页面不会改变时间，下次重新构建发布时更新。

HTML 中的样式和入口脚本带有构建版本标识，避免重新发布后浏览器继续使用旧缓存。

README 按分类生成表格，首页文件结构保持不变。README、卡片和表格中的 Star 数量统一使用 [Shields.io 动态徽章](https://shields.io/badges/git-hub-repo-stars)，有缓存延迟，数量更新无需重新部署网页。网页只为当前视图创建徽章并按需加载；徽章加载失败时回退到最近同步的数字。Stars 排序仍基于 Actions 同步的数据，可能与徽章显示值暂时不同。

仓库地址和预览地址均可单独展示，也可同时展示。网站只发布已收录数据；待审核 Issue 和审核记录不在发布文件中。

## 首次启用

1. 按 [使用与部署](SETUP.md) 将仓库推送到 GitHub。
2. 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
3. 打开 **Actions → 部署 GitHub Pages → Run workflow**，选择默认分支运行一次。如果最初推送时尚未启用 Pages，该次部署可能失败，启用后重跑即可。
4. 部署成功后，从工作流 `github-pages` environment 中打开实际网站地址。普通项目仓库通常是 `https://用户名.github.io/仓库名/`；用户主页仓库或自定义域名以 GitHub 显示的地址为准。

默认分支为 `main`。如果改名，需同步修改 `pages.yml`、`collection.yml`、`test.yml` 的 `push.branches`。也需要允许默认分支向 `github-pages` 环境部署。

本地仓库尚未关联 GitHub 时，无法替你启用仓库设置或实际发布；源码与工作流已准备好，不需要个人访问令牌或额外服务器。

## 自动更新

- 你推送网页、配置、脚本或收藏数据时，Pages 工作流会构建并部署。
- Issue 审核收录后，收藏工作流会直接调用可复用的 Pages 工作流。
- 获批的移除请求也会更新数据并部署，网页底部提供“申请移除收藏”入口。
- 每日定时任务和手动收藏更新也会补发网页，方便恢复失败的部署。
- 只有待审核状态变化且收藏数据不变时，不额外部署网页。

机器人使用 `GITHUB_TOKEN` 推送的提交通常不会触发普通 `push` 工作流，所以这里使用显式 `workflow_call`，避免“README 已更新，但网页一直不更新”。部署任务检出默认分支的最新数据，并只上传 `dist/`。

数据提交成功后，即使机器人更新 Issue 状态失败，网页部署仍会执行。若 Pages 部署失败，收藏和 README 不会丢失，在 Pages 工作流中重跑，或等待下一次定时补发即可。

## 本地预览

先安装 Node.js 22 或更新版本，无须 `npm install`：

```powershell
npm test
npm run build
npm run preview
```

打开终端打印的 `http://127.0.0.1:4173/`。停止预览用 `Ctrl+C`。不要直接双击 HTML：网页通过 HTTP 加载本地 JSON 数据。

构建结果在 `dist/`，已加入 `.gitignore`，由 Actions 构建并上传，无需提交。`npm run build` 同时生成 README 和网站，`npm run build:site` 仅生成网站。

所有资源使用相对地址，适配 GitHub Pages 的 `/仓库名/` 子路径，无需配置 base URL。测试子路径可设置 `$env:PREVIEW_BASE='/awesome-collection/'` 后运行预览，再打开终端中的地址。

线上构建优先从 Actions 的 `GITHUB_REPOSITORY` 生成投稿和源码链接；本地使用 `config.json` 的 `repository`。两者都未配置时隐藏入口。README 的在线导航链接来自配置中的 `siteUrl`。

## 网页文件

- `web/index.html`：页面结构。
- `web/styles.css`：响应式样式。
- `web/app.mjs`：页面交互，使用 DOM 文本节点显示投稿内容。
- `web/theme.js`：提前应用外观偏好、监听系统主题并保存手动选择。
- `web/directory.mjs`：搜索、筛选、排序与安全链接工具。
- `scripts/build-site.mjs`：构建静态站点，仅导出已收录条目及必要配置。
- `.github/workflows/pages.yml`：独立运行或供收藏工作流调用的 Pages 部署任务。

标题、简介和分类继续从 `config.json` 读取。没有收藏时展示真实空状态，不生成演示收藏。页面只从 Shields.io 加载 Star 徽章，不加载第三方字体或脚本。

## 参考

- [使用 Actions 发布 GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [GITHUB_TOKEN 的工作流触发限制](https://docs.github.com/en/actions/concepts/security/github_token)
