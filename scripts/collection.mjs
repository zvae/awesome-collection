import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { starsBadgeUrl } from '../web/directory.mjs';
import { previewKey, sameResource, assertUniqueCollection } from './identity.mjs';

export const LABELS = {
  collection: ['5319e7', '收藏投稿'],
  pending: ['fbca04', '等待人工审核'],
  approved: ['0e8a16', '指定维护者批准当前版本'],
  included: ['1d76db', '已写入导航'],
  'needs-info': ['d876e3', '需要补充或修正内容'],
  rejected: ['b60205', '不予收录'],
  duplicate: ['cfd3d7', '已经收录'],
  removal: ['b35b13', '请求移除已收录收藏'],
  removed: ['8c5660', '已按审核结果从目录移除'],
};
const HEADINGS = ['仓库地址', '预览地址', '分类', '推荐理由（说明）', '标签'];
export const REVIEW_LABELS = ['approved', 'rejected', 'duplicate', 'needs-info'];
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const clean = (value = '') => value.replace(/\r\n?/g, '\n').trim();
const optional = value => /^(_No response_|无|none|n\/a|暂无)?$/i.test(clean(value)) ? '' : clean(value);
export const bodyHash = body => createHash('sha256').update(clean(body)).digest('hex');
export const escapeMarkdown = value => String(value ?? '').replace(/[\r\n]+/g, ' ')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/[\\`*_{}\[\]()|#!]/g, '\\$&');

export function repositoryAddress(value) {
  value = optional(value);
  if (!value) return null;
  if (/^[\w.-]+\/[\w.-]+$/.test(value)) value = `https://github.com/${value}`;
  let url;
  try { url = new URL(value); } catch { throw new Error('仓库地址应为 https://github.com/owner/repo。'); }
  if (url.protocol !== 'https:' || url.host !== 'github.com' || url.username || url.password || url.search || url.hash) {
    throw new Error('仓库地址只支持不带参数的 GitHub HTTPS 仓库链接。');
  }
  const match = url.pathname.match(/^\/([a-zA-Z0-9][a-zA-Z0-9-]{0,38})\/([a-zA-Z0-9_.-]{1,100})\/?$/);
  if (!match || ['.', '..'].includes(match[2])) throw new Error('请填写仓库首页，不要填写文件、Issue 或分支地址。');
  const name = match[2].replace(/\.git$/, '');
  if (!name || ['.', '..'].includes(name)) throw new Error('仓库名称无效。');
  return `${match[1]}/${name}`;
}

export function previewAddress(value) {
  value = optional(value);
  if (!value) return null;
  let url;
  try { url = new URL(value); } catch { throw new Error('预览地址应为完整的 http:// 或 https:// 地址。'); }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password || value.length > 2048) {
    throw new Error('预览地址只支持不含用户名和密码的 HTTP/HTTPS 链接。');
  }
  return url.href;
}

function fields(body, headings) {
  const sections = new Map();
  let heading;
  for (const line of clean(body).split('\n')) {
    const match = line.match(/^### (.+?)\s*$/);
    if (match && headings.includes(match[1])) {
      if (sections.has(match[1])) throw new Error(`字段“${match[1]}”重复，请按模板填写。`);
      heading = match[1];
      sections.set(heading, []);
    } else if (heading) sections.get(heading).push(line);
  }
  return key => optional((sections.get(key) ?? []).join('\n'));
}

export function parseSubmission(body, config) {
  const get = fields(body, HEADINGS);
  const repository = repositoryAddress(get('仓库地址'));
  const previewUrl = previewAddress(get('预览地址'));
  if (!repository && !previewUrl) throw new Error('仓库地址、预览地址至少填写一个。');
  const category = get('分类');
  if (!config.categories.includes(category)) throw new Error('请选择模板中的有效分类。');
  const reason = get('推荐理由（说明）').replace(/\s+/g, ' ');
  if (!reason || reason.length > 600) throw new Error('推荐理由（说明）必填，且不能超过 600 字符。');
  const tags = [...new Set(get('标签').split(/[,，\n]/).map(x => x.trim()).filter(Boolean))];
  if (tags.length > 8 || tags.some(x => x.length > 24)) throw new Error('最多填写 8 个标签，每个不超过 24 字符。');
  return { repository, previewUrl, category, reason, tags };
}

export function parseRemoval(body) {
  const get = fields(body, ['仓库地址', '预览地址', '移除理由']);
  const repository = repositoryAddress(get('仓库地址'));
  const previewUrl = previewAddress(get('预览地址'));
  if (!repository && !previewUrl) throw new Error('仓库地址、预览地址至少填写一个，请填写目录中已有的地址。');
  const reason = get('移除理由').replace(/\s+/g, ' ');
  if (!reason || reason.length > 600) throw new Error('移除理由必填，且不能超过 600 字符。');
  return { repository, previewUrl, reason };
}

export function submissionKind(issue) {
  if (!issue || issue.pull_request) return null;
  if (issue.title?.startsWith('[移除收藏]') || hasLabel(issue, 'removal')) return 'remove';
  if (issue.title?.startsWith('[收藏]') || hasLabel(issue, 'collection')) return 'add';
  return null;
}
export function isSubmission(issue) {
  return submissionKind(issue) !== null;
}
export function isRelevantIssueEvent(event) {
  if (!isSubmission(event.issue)) return false;
  if (['opened', 'edited', 'reopened'].includes(event.action)) return true;
  return ['labeled', 'unlabeled'].includes(event.action) && REVIEW_LABELS.includes(event.label?.name);
}
export const hasLabel = (issue, name) => (issue.labels ?? []).some(x => (typeof x === 'string' ? x : x.name) === name);
const managedLabels = issue => Object.keys(LABELS).filter(name => hasLabel(issue, name)).sort();
export function isMaintainer(login, owner, config) {
  return [owner, ...config.maintainers].some(x => x.toLowerCase() === String(login).toLowerCase());
}
const denied = issue => ['rejected', 'duplicate', 'removed'].some(x => hasLabel(issue, x));
export function findDuplicate(entries, candidate, issueNumber) {
  return entries.find(entry =>
    !(Number.isInteger(issueNumber) && issueNumber > 0 && entry.source?.issue === issueNumber) &&
    sameResource(entry, candidate));
}

export function applyApprovalEvent(approvals, event, owner, config, now) {
  const issue = event.issue;
  if (!issue || !isSubmission(issue)) return;
  const number = String(issue.number);
  const hash = bodyHash(issue.body ?? '');
  if (event.action === 'unlabeled' && event.label?.name === 'approved') delete approvals[number];
  if (event.action === 'labeled' && ['rejected', 'needs-info', 'duplicate'].includes(event.label?.name)) delete approvals[number];
  if (event.action === 'labeled' && event.label?.name === 'approved' && !denied(issue) &&
      isMaintainer(event.sender?.login, owner, config)) {
    approvals[number] = { kind: submissionKind(issue), bodyHash: hash, approvedBy: event.sender.login, approvedAt: now };
  }
}

export function removalTarget(entries, request) {
  const matches = entries.filter(entry =>
    (!request.repository || entry.repository?.fullName.toLowerCase() === request.repository.toLowerCase()) &&
    (!request.previewUrl || (entry.previewUrl && previewKey(entry.previewUrl) === previewKey(request.previewUrl))));
  if (matches.length !== 1) throw new Error(matches.length ? '地址对应多条收藏，请使用更准确的地址。' : '未找到同时符合所填地址的收藏，请复制目录中的仓库或预览地址。');
  return matches[0];
}

export function renderReadme(config, collection) {
  assertUniqueCollection(collection.entries);
  const entries = collection.entries;
  const lines = [
    `# ${escapeMarkdown(config.title)}`, '', escapeMarkdown(config.description), '',
    `目前共收藏 **${entries.length}** 项。欢迎通过 Issue 投稿，审核通过后自动更新。`, '',
    '提交入口：仓库顶部 **Issues → New issue → 收藏推荐**。仓库地址、预览地址至少填一个，分类和说明必填，标签可选。', '',
    '移除入口：**Issues → New issue → 移除收藏**，填写现有地址和移除理由；审核通过后自动更新目录和网页。', '',
    `${config.siteUrl && /^https:\/\/[a-zA-Z0-9.-]+(?:\/[^\s<>]*)?$/.test(config.siteUrl) ? `[在线导航](<${config.siteUrl}>) · ` : ''}[使用与部署](docs/SETUP.md) · [网页部署](docs/PAGES.md) · [审核规则](docs/MODERATION.md) · [原始数据](data/collection.json)`, '',
    'Stars 使用 [Shields.io 动态徽章](https://shields.io/badges/git-hub-repo-stars)，数量可能有缓存延迟。', '',
    '<!-- 本文件由 npm run build 自动生成，请修改 config.json 或 data/collection.json。 -->', '',
    '## 分类目录', '',
    ...config.categories.map((name, i) => `- [${escapeMarkdown(name)}](#category-${i + 1})（${entries.filter(x => x.category === name).length}）`), '',
  ];
  config.categories.forEach((category, i) => {
    lines.push(`<a id="category-${i + 1}"></a>`, '', `## ${escapeMarkdown(category)}`, '');
    const items = entries.filter(x => x.category === category).sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id));
    if (!items.length) lines.push('暂无收藏。', '');
    else lines.push('| 项目 | 推荐理由（说明） | 标签 | Stars | 预览 | 来源 |', '| --- | --- | --- | --- | --- | --- |');
    for (const entry of items) {
      const title = entry.repository?.fullName ?? new URL(entry.previewUrl).hostname;
      const url = value => value.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/\|/g, '%7C');
      const projectUrl = entry.repository ? `https://github.com/${entry.repository.fullName}` : entry.previewUrl;
      const status = entry.repository?.available === false ? '（仓库不可访问）' : entry.repository?.archived ? '（已归档）' : '';
      const project = `[${escapeMarkdown(title)}](<${url(projectUrl)}>)${status}`;
      const preview = entry.previewUrl ? `[预览](<${url(entry.previewUrl)}>)` : '—';
      const badge = starsBadgeUrl(entry);
      const stars = badge ? `[![Stars](${badge})](https://github.com/${entry.repository.fullName}/stargazers)` : '—';
      const source = Number.isInteger(entry.source?.issue) && entry.source.issue > 0
        ? `[投稿 #${entry.source.issue}](${entry.source.url})` : '手动收录';
      lines.push(`| ${project} | ${escapeMarkdown(entry.reason)} | ${entry.tags.map(escapeMarkdown).join(' · ') || '—'} | ${stars} | ${preview} | ${source} |`);
    }
    if (items.length) lines.push('');
  });
  return `${lines.join('\n').trimEnd()}\n`;
}

export class ApiError extends Error {
  constructor(status, path) { super(`GitHub API 请求失败（${status}）：${path}`); this.status = status; }
}
export class GitHub {
  constructor(token, repository, fetcher = fetch, wait = sleep) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repository ?? '')) throw new Error('缺少有效的 GITHUB_REPOSITORY。');
    if (!token) throw new Error('缺少 GH_TOKEN（在 Actions 中使用 github.token）。');
    this.repository = repository;
    this.fetcher = fetcher;
    this.wait = wait;
    this.headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'awesome-collection' };
  }
  async request(path, method = 'GET', data) {
    if (!path.startsWith('/repos/')) throw new Error('不支持的 API 路径。');
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await this.fetcher(`https://api.github.com${path}`, {
          method, headers: { ...this.headers, 'Content-Type': 'application/json' },
          ...(data === undefined ? {} : { body: JSON.stringify(data) }),
          signal: AbortSignal.timeout(30000),
        });
        if (!response.ok) throw new ApiError(response.status, path);
        return response.status === 204 ? null : await response.json();
      } catch (error) {
        const networkFailure = error instanceof TypeError || error.name === 'TimeoutError';
        const transient = networkFailure || (error instanceof ApiError && [500, 502, 503, 504].includes(error.status));
        if (networkFailure) {
          const detail = error.cause?.code ?? error.cause?.message;
          error = new TypeError(`GitHub API 网络请求失败（${method} ${path}）：${error.message}${detail ? `（${detail}）` : ''}`, { cause: error });
        }
        // 写请求可能已在服务端完成，不能自动重试留言、标签或状态变更。
        if (method !== 'GET' || !transient || attempt >= 2) throw error;
        const delay = 1000 * 2 ** attempt;
        console.warn(`${error.message}；${delay / 1000} 秒后重试（第 ${attempt + 2}/3 次请求）。`);
        await this.wait(delay);
      }
    }
  }
  async pages(path) {
    const all = [];
    for (let page = 1; ; page++) {
      const items = await this.request(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      all.push(...items);
      if (items.length < 100) return all;
    }
  }
  base() { return `/repos/${this.repository}`; }
  issue(number) { return this.request(`${this.base()}/issues/${number}`); }
  async repositoryInfo(fullName) {
    const repo = await this.request(`/repos/${fullName}`);
    if (repo.private) throw new Error('仅收录公开 GitHub 仓库。');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.full_name)) throw new Error('GitHub 返回的仓库名称无效。');
    return { id: repo.id, fullName: repo.full_name, description: repo.description ?? '', stars: repo.stargazers_count, language: repo.language, archived: repo.archived, available: true };
  }
}

// prepare 仅执行 GET：先产出数据和计划，推送成功后才由 finalize 写入 Issue。
export async function prepare({ config, collection, approvals, removals = {}, event = {}, eventName = event.issue ? 'issues' : 'schedule', repository, api, now = new Date().toISOString() }) {
  assertUniqueCollection(collection.entries);
  collection = structuredClone(collection);
  approvals = structuredClone(approvals);
  removals = structuredClone(removals);
  const owner = repository.split('/')[0];
  const fullSync = ['schedule', 'workflow_dispatch'].includes(eventName);
  const incremental = eventName === 'issues';
  const output = plan => {
    return { collection, approvals, removals, plan, readme: renderReadme(config, collection) };
  };
  if (incremental && !isRelevantIssueEvent(event)) return output([]);
  applyApprovalEvent(approvals, event, owner, config, now);
  const issues = new Map();
  if (fullSync) {
    for (const issue of await api.pages(`${api.base()}/issues?state=open`)) if (isSubmission(issue)) issues.set(issue.number, issue);
  }
  const numbers = new Set(fullSync ? Object.keys(approvals).map(Number) : []);
  if (incremental) numbers.add(event.issue.number);
  for (const number of numbers) {
    if (!issues.has(number)) {
      try { issues.set(number, await api.issue(number)); }
      catch (error) { if (error.status === 404 || error.status === 410) delete approvals[number]; else throw error; }
    }
  }
  const plan = [];
  const repoCache = new Map();
  const getRepo = async fullName => {
    const key = fullName.toLowerCase();
    if (!repoCache.has(key)) repoCache.set(key, api.repositoryInfo(fullName));
    return repoCache.get(key);
  };
  // 先执行获批的移除，再处理添加；同次补扫不能把刚移除的来源重新收录。
  const orderedIssues = [...issues.values()].sort((a, b) => (submissionKind(a) === 'remove' ? 0 : 1) - (submissionKind(b) === 'remove' ? 0 : 1) || a.number - b.number);
  for (const issue of orderedIssues) {
    if (!isSubmission(issue)) { delete approvals[issue.number]; continue; }
    const kind = submissionKind(issue);
    const hash = bodyHash(issue.body ?? '');
    const result = (status, message) => plan.push({ number: issue.number, bodyHash: hash, status, message,
      kind,
      autoApproved: config.autoApproveMaintainers && isMaintainer(issue.user?.login, owner, config),
      labelSnapshot: managedLabels(issue) });
    const executedRemoval = kind === 'remove' ? removals[issue.number] : null;
    if (executedRemoval) {
      if (executedRemoval.bodyHash === hash) {
        result('removed', '已按本请求移除收藏，数据和目录已更新。如需重新收录，请提交新的收藏 Issue。');
        plan.at(-1).sourceCleanup = executedRemoval.sourceIssue ? { number: executedRemoval.sourceIssue, bodyHash: executedRemoval.sourceBodyHash, removalIssue: issue.number } : null;
      } else {
        result('needs-info', '本移除请求已经执行，修改正文不会再次删除其他收藏。请新建移除 Issue。');
      }
      continue;
    }
    const blockedSource = kind === 'add' && Object.values(removals).find(record => record.sourceIssue === issue.number);
    if (blockedSource) {
      delete approvals[issue.number];
      result('removed', `此收藏已按移除请求 #${blockedSource.removalIssue} 下架。如需重新收录，请提交新的收藏 Issue。`);
      continue;
    }
    if (denied(issue)) { delete approvals[issue.number]; continue; }
    const trusted = config.autoApproveMaintainers && isMaintainer(issue.user?.login, owner, config);
    if (trusted && (issue.state === 'open' || (event.issue?.number === issue.number && ['edited', 'reopened'].includes(event.action)))) {
      if (approvals[issue.number]?.bodyHash !== hash || (approvals[issue.number]?.kind ?? 'add') !== kind) approvals[issue.number] = { kind, bodyHash: hash, approvedBy: issue.user.login, approvedAt: now };
    }
    let approval = approvals[issue.number];
    if (approval && (!isMaintainer(approval.approvedBy, owner, config) || approval.bodyHash !== hash || (approval.kind ?? 'add') !== kind)) {
      delete approvals[issue.number];
      result('pending', '正文已变化或审核人已不在维护者名单中，请重新审核。已发布的旧条目会保留。');
      continue;
    }
    // 普通投稿的 approved 必须与受信任的 labeled 事件记录对应，不能只看标签。
    if (approval && !trusted && !hasLabel(issue, 'approved')) {
      delete approvals[issue.number]; approval = null;
    }
    if (issue.state === 'closed' && !hasLabel(issue, 'included')) continue;
    let submission;
    try { submission = kind === 'remove' ? parseRemoval(issue.body ?? '') : parseSubmission(issue.body ?? '', config); }
    catch (error) {
      delete approvals[issue.number];
      result('needs-info', error.message);
      continue;
    }
    if (!approval) {
      result('pending', hasLabel(issue, 'approved') ? '未找到有效的审核记录。请指定维护者先移除 approved，再重新添加。' : '格式校验通过，等待指定维护者审核后添加 approved 标签。');
      continue;
    }
    if (kind === 'remove') {
      let target;
      try { target = removalTarget(collection.entries, submission); }
      catch (error) {
        delete approvals[issue.number];
        result('needs-info', error.message);
        continue;
      }
      const record = {
        entryId: target.id, repository: target.repository?.fullName ?? null, previewUrl: target.previewUrl,
        sourceIssue: target.source?.issue ?? null, sourceBodyHash: target.source?.bodyHash ?? null,
        removalIssue: issue.number, bodyHash: hash, reason: submission.reason,
        approvedBy: approval.approvedBy, approvedAt: approval.approvedAt, removedAt: now,
      };
      removals[issue.number] = record;
      collection.entries = collection.entries.filter(entry => entry.id !== target.id);
      if (record.sourceIssue) delete approvals[record.sourceIssue];
      result('removed', '已按本请求移除收藏，数据和目录已更新。如需重新收录，请提交新的收藏 Issue。');
      plan.at(-1).sourceCleanup = record.sourceIssue ? { number: record.sourceIssue, bodyHash: record.sourceBodyHash, removalIssue: issue.number } : null;
      continue;
    }
    let metadata = null;
    try { if (submission.repository) metadata = await getRepo(submission.repository); }
    catch (error) {
      if (error.status && ![404, 410, 451].includes(error.status)) throw error;
      if (error instanceof TypeError || error.name === 'TimeoutError') throw error;
      delete approvals[issue.number];
      result('needs-info', error.status ? '仓库不存在、不可公开访问或已被限制访问，请检查地址。' : error.message);
      continue;
    }
    const candidate = { repository: metadata, previewUrl: submission.previewUrl };
    const duplicate = findDuplicate(collection.entries, candidate, issue.number);
    if (duplicate) {
      delete approvals[issue.number];
      const reference = Number.isInteger(duplicate.source?.issue) && duplicate.source.issue > 0
        ? `见投稿 #${duplicate.source.issue}` : '见目录中的手动收录条目';
      result('duplicate', `该仓库或预览地址已经收录，${reference}。`);
      continue;
    }
    const index = collection.entries.findIndex(x => x.source?.issue === issue.number);
    const previous = collection.entries[index];
    const entry = {
      id: previous?.id ?? `issue-${issue.number}`,
      ...candidate, category: submission.category, reason: submission.reason, tags: submission.tags,
      addedAt: previous?.addedAt ?? now,
      source: { issue: issue.number, url: `https://github.com/${repository}/issues/${issue.number}`, author: issue.user.login, bodyHash: hash },
    };
    if (index < 0) collection.entries.push(entry); else collection.entries[index] = entry;
    result('included', '已收录，收藏数据与 README 目录已更新。后续修改正文需要重新审核。');
  }
  if (fullSync && config.refreshRepositoryMetadata) {
    for (const entry of collection.entries) {
      if (!entry.repository) continue;
      try { entry.repository = await getRepo(entry.repository.fullName); }
      catch (error) {
        if ([404, 410, 451].includes(error.status)) entry.repository.available = false;
        else throw error;
      }
    }
  }
  collection.entries.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  return output(plan);
}

export async function ensureLabels(api) {
  const existing = new Set((await api.pages(`${api.base()}/labels`)).map(x => x.name));
  for (const [name, [color, description]] of Object.entries(LABELS)) {
    if (!existing.has(name)) await api.request(`${api.base()}/labels`, 'POST', { name, color, description });
  }
}

async function updateIssueStatus(api, issue, item) {
  const base = `${api.base()}/issues/${issue.number}`;
  const completedApproval = item.status === 'included' || (item.kind === 'remove' && item.status === 'removed');
  const add = [item.kind === 'remove' ? 'removal' : 'collection', item.status, ...(completedApproval ? ['approved'] : [])].filter(x => !hasLabel(issue, x));
  if (add.length) await api.request(`${base}/labels`, 'POST', { labels: add });
  const remove = ['pending', 'needs-info', 'duplicate', 'included', 'removed'].filter(x => x !== item.status);
  if (!completedApproval) remove.push('approved');
  for (const label of remove) if (hasLabel(issue, label)) await api.request(`${base}/labels/${encodeURIComponent(label)}`, 'DELETE');
  const marker = `<!-- collection:${item.status}:${item.bodyHash}:${bodyHash(item.message).slice(0, 12)} -->`;
  const comments = await api.pages(`${base}/comments`);
  if (!comments.some(x => x.user?.login === 'github-actions[bot]' && x.body?.includes(marker))) {
    await api.request(`${base}/comments`, 'POST', { body: `${marker}\n${item.message}` });
  }
  if (['included', 'duplicate', 'removed'].includes(item.status) && issue.state !== 'closed') {
    await api.request(base, 'PATCH', { state: 'closed', state_reason: 'completed' });
  } else if (item.status === 'pending' && issue.state === 'closed') {
    await api.request(base, 'PATCH', { state: 'open' });
  }
}

export async function finalize(api, plan) {
  for (const item of plan) {
    const issue = await api.issue(item.number);
    // prepare 与提交之间的编辑不得被本次结果关闭，也不得覆盖人工拒绝。
    if (bodyHash(issue.body ?? '') !== item.bodyHash || hasLabel(issue, 'rejected') || submissionKind(issue) !== (item.kind ?? 'add')) continue;
    // 不用较早的校验结果覆盖提交过程中刚发生的人工批准、撤销或拒绝。
    if (item.labelSnapshot && JSON.stringify(managedLabels(issue)) !== JSON.stringify(item.labelSnapshot)) continue;
    if ((item.status === 'included' || (item.kind === 'remove' && item.status === 'removed')) && !hasLabel(issue, 'approved') && issue.user.login.toLowerCase() !== api.repository.split('/')[0].toLowerCase()) {
      // 配置中的维护者自动批准场景由 prepare 记录授权；无需原有 approved 标签。
      if (!item.autoApproved) continue;
    }
    await updateIssueStatus(api, issue, item);
    if (item.sourceCleanup) {
      let source;
      try { source = await api.issue(item.sourceCleanup.number); }
      catch (error) { if ([404, 410].includes(error.status)) continue; throw error; }
      if (submissionKind(source) !== 'add' || bodyHash(source.body ?? '') !== item.sourceCleanup.bodyHash) continue;
      await updateIssueStatus(api, source, { kind: 'add', status: 'removed', bodyHash: item.sourceCleanup.bodyHash,
        message: `此收藏已按移除请求 #${item.sourceCleanup.removalIssue} 下架。如需重新收录，请提交新的收藏 Issue。` });
    }
  }
}

async function json(path) { return JSON.parse(await readFile(resolve(ROOT, path), 'utf8')); }
async function save(path, value) {
  const target = resolve(ROOT, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
}
async function main(command) {
  const config = await json('config.json');
  if (!Array.isArray(config.categories) || !config.categories.length || !Array.isArray(config.maintainers)) throw new Error('config.json 分类或维护者配置无效。');
  if (command === 'render') {
    await save('README.md', renderReadme(config, await json('data/collection.json')));
    return;
  }
  const api = new GitHub(process.env.GH_TOKEN, process.env.GITHUB_REPOSITORY);
  if (command === 'labels') return ensureLabels(api);
  const planFile = process.env.COLLECTION_PLAN;
  if (!planFile) throw new Error('缺少 COLLECTION_PLAN。');
  if (command === 'finalize') return finalize(api, JSON.parse(await readFile(planFile, 'utf8')));
  if (command !== 'prepare') throw new Error('用法：node scripts/collection.mjs render|labels|prepare|finalize');
  const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8')) : {};
  const result = await prepare({ config, collection: await json('data/collection.json'), approvals: await json('data/approvals.json'), removals: await json('data/removals.json'), event, eventName: process.env.GITHUB_EVENT_NAME ?? (event.issue ? 'issues' : 'workflow_dispatch'), repository: api.repository, api });
  await save('data/collection.json', result.collection);
  await save('data/approvals.json', result.approvals);
  await save('data/removals.json', result.removals);
  await save('README.md', result.readme);
  await mkdir(dirname(planFile), { recursive: true });
  await writeFile(planFile, `${JSON.stringify(result.plan, null, 2)}\n`);
  console.log(`收藏 ${result.collection.entries.length} 项，待处理 Issue 状态 ${result.plan.length} 项。`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv[2]).catch(error => { console.error(error.message); process.exitCode = 1; });
}
