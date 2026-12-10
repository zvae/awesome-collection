# 使用与部署

这是一个不需要数据库或服务器的收藏导航仓库。Node.js 22 或更新版本即可运行，没有第三方 npm 依赖。

## 发布到 GitHub

1. 在你的 GitHub 账号下新建一个空的公开仓库，例如 `awesome-collection`。不要勾选初始化 README。
2. 在本地项目目录运行下面的命令，把 `YOUR_NAME` 换成你的 GitHub 用户名：

   ```powershell
   git remote add origin https://github.com/YOUR_NAME/awesome-collection.git
   git push -u origin main
   ```

3. 检查仓库 Settings → General → Features，确认 Issues 已启用；在 Settings → Actions → General 中允许 GitHub Actions 运行。
4. 首次推送会运行“收藏审核与目录更新”，自动创建所需标签。也可以在 Actions 中选择该工作流，点击 Run workflow 手动初始化。
5. 在 Issues → New issue 中选择“收藏推荐”，提交一条试用投稿。

工作流使用 GitHub 自动提供的 `GITHUB_TOKEN`，无须保存个人访问令牌。YAML 已申请 `contents: write` 与 `issues: write`。组织策略或分支保护仍可能限制写入；本版本需要机器人能向默认分支直接推送。如果无法推送，任务失败，回复和关闭步骤不会执行。

默认分支使用 `main`。如果你改用别的分支，同时修改两个工作流的 `push.branches`。Issue、定时和手动触发仍从仓库默认分支检出代码。

## 投稿字段

| 字段 | 要求 |
| --- | --- |
| 仓库地址 | 与预览地址至少填一个。目前支持 GitHub 仓库首页，也接受 `owner/repo` |
| 预览地址 | 与仓库地址至少填一个。支持完整 HTTP/HTTPS 网站、产品页、演示链接 |
| 分类 | 必填，从下拉列表选择 |
| 推荐理由（说明） | 必填，最多 600 字符 |
| 标签 | 可选，中英文逗号分隔；最多 8 个，每个不超过 24 字符 |

GitHub Issue Form 不能直接设置“两个输入至少填一个”，所以两个地址在表单中均为可选，提交后由脚本执行联合校验。两者都不填时会收到 `needs-info` 提示。

标签为自由文本，不需要预先创建或维护固定清单。可以同时填写用途与个人使用状态，例如 `数据库, Rust, 观察中`、`macOS, 常用` 或 `AI, 待体验`；网页会自动统计新标签并提供筛选。“观察中”表示已收录但仍在评估，与 Issue 的 `pending`（尚未审核）无关。未标“观察中”的条目也不代表已经实际验证。

有仓库地址时以仓库名展示，只有预览地址时以域名展示。不访问预览页面、不自动抓取标题，也不验证网站是否可用。GitHub 仓库会检查公开可访问性，并刷新 Star 数、语言和归档状态。

## 维护者和自动批准

修改 `config.json`：

```json
{
  "maintainers": ["你的协作者用户名"],
  "autoApproveMaintainers": true
}
```

仓库所有者自动视为维护者。个人账号下的仓库无需填写自己的用户名；组织仓库应在 `maintainers` 中填写实际负责审核的个人账号。指定协作者还需要在 GitHub 仓库中拥有至少 Triage 权限，才能添加标签。

默认自己和维护者的投稿自动批准。设置 `autoApproveMaintainers: false` 后，所有投稿都需要指定维护者手动添加 `approved`。

## 定时与手动更新

- 新建收藏或移除 Issue、修改正文、重新打开时，只处理当前 Issue。
- 仅 `approved`、`rejected`、`needs-info`、`duplicate` 的标签变化参与处理；其他标签变化跳过采集。新建表单不附带初始标签，机器人处理后补上状态，避免一次投稿触发三次运行。
- Issue 事件不扫描其他投稿，不刷新全部仓库；每日定时任务和手动运行才全量复查与刷新。代码推送仅校验和生成目录。
- 每天北京时间 09:23 定时处理待收录内容，并刷新已收录仓库元数据。
- 随时可在 Actions 中点击 Run workflow。
- GitHub API 只读请求遇到网络中断、超时或临时服务错误时，分别等待 1 秒、2 秒重试，最多请求 3 次；仍失败则停止，并记录请求路径及底层网络错误。写请求不自动重试，避免重复留言等副作用。
- GitHub 定时任务不保证准点；公开仓库连续 60 天无活动时可能自动停用，重新启用后可手动补跑。
- 有效任务共用写入锁，使用 `queue: max` 按平台队列上限逐条等待，不以新任务替换旧的等待任务。无关标签可能产生 skipped 记录，但不会启动采集任务。若某次人工批准事件未执行成功，重跑该工作流，或移除并重新添加 `approved`。

修改执行时间：编辑 `.github/workflows/collection.yml` 的 cron，默认按 UTC 解释。例如 `23 1 * * *` 是 UTC 01:23，即北京时间 09:23。

## 本地使用

```powershell
npm test
npm run build
```

`npm run build` 从 `config.json` 和 `data/collection.json` 同时生成 README 与 `dist/` 导航网页，不请求网络。不要手工修改生成的 README；开头说明、标题和分类从配置读取。网页预览与发布见 [GitHub Pages 部署](PAGES.md)。

修改分类时，同时修改 `config.json` 的 `categories` 与 `.github/ISSUE_TEMPLATE/collect.yml` 的分类选项，并迁移已收录数据中的旧分类；测试会检查它们是否一致。

`prepare`、`labels`、`finalize` 是线上管理命令，使用 Actions 提供的环境变量。日常本地维护无需运行它们。

## 数据与恢复

- `data/collection.json`：已发布收藏，记录地址、分类、说明、标签及来源 Issue。
- 手动导入的收藏使用 `source.type: "manual"`，不伪造来源 Issue；后续投稿仍可检测与这些条目的重复。
- `data/approvals.json`：指定维护者批准的正文哈希。不要通过外部投稿 PR 接受对该文件的随意修改。
- `data/removals.json`：已执行移除的理由、审核人、时间和来源 Issue，用于审计及防止旧投稿恢复条目。
- README：根据收藏数据重新生成。

重复执行不会增加同一条收藏。先推送数据，再写入 Issue 状态；如果推送失败，修复权限或冲突后重跑。若推送已成功、更新 Issue 失败，也可重跑或手动运行工作流，已收录数据会用于补齐状态。机器人通过正文哈希和留言标记避免重复留言。

本版本将收藏 Issue 正文修改视作新版本。旧版本一直保留到新版本审核通过。

## 移除收藏

在 **Issues → New issue → 移除收藏** 填写目录中已有的仓库地址或预览地址，以及移除理由。两个地址至少填写一个；两者都填时必须属于同一条收藏。也可从网页底部“申请移除收藏”进入。

仓库所有者或指定维护者提交的移除请求默认自动批准；关闭 `autoApproveMaintainers` 后也需要人工加 `approved`。其他用户提交时，需要指定维护者审核并添加 `approved`，否则不会下架。

通过后，机器人先提交收藏数据、README 和移除记录，再标记 `removed`、留言并关闭请求；有来源 Issue 时，同时移除其 `approved`/`included` 状态并标记 `removed`。手动导入的条目同样支持移除。无需手工编辑 JSON。

旧来源 Issue 即使重开也不会重新收录。若以后想恢复，提交一个新的“收藏推荐”Issue；不要编辑或重开已执行的移除请求。重复运行移除请求不会再次删除后来恢复的新条目。

关闭收藏 Issue、撤销批准或加 `rejected` 不会自动删除已发布条目；请使用移除表单。移除记录和 Git 历史保留追溯信息。若提交已成功但机器人更新 Issue 失败，重跑或每日全量任务会重试状态更新。

## 参考

- [GitHub Issue 表单](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms)
- [Actions 事件与定时触发](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
- [GITHUB_TOKEN 权限](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions)
