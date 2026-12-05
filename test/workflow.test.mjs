import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, bodyHash, finalize, isRelevantIssueEvent, parseRemoval, prepare } from '../scripts/collection.mjs';

const config = { title: '收藏', description: '说明', categories: ['开发工具'], maintainers: ['reviewer'], autoApproveMaintainers: true, refreshRepositoryMetadata: true };
const now = '2026-12-05T06:00:00.000Z';
const form = values => Object.entries(values).map(([key, value]) => `### ${key}\n\n${value}`).join('\n\n');
const addBody = form({ '仓库地址': 'https://github.com/example/tool', '预览地址': 'https://example.com/tool', '分类': '开发工具', '推荐理由（说明）': '有用的工具', '标签': '观察中' });
const removeBody = (values = {}) => form({ '仓库地址': 'https://github.com/example/tool', '预览地址': '', '移除理由': '已有替代工具', ...values });
const source = () => ({ number: 1, title: '[收藏] example/tool', body: addBody, user: { login: 'owner' }, state: 'closed', labels: [{ name: 'collection' }, { name: 'included' }, { name: 'approved' }] });
const removal = (overrides = {}) => ({ number: 2, title: '[移除收藏] example/tool', body: removeBody(), user: { login: 'owner' }, state: 'open', labels: [], ...overrides });
const metadata = { id: 100, fullName: 'example/tool', description: 'tool', stars: 50, language: 'Rust', archived: false, available: true };
function seed() {
  return { collection: { version: 1, entries: [{ id: 'issue-1', repository: structuredClone(metadata), previewUrl: 'https://example.com/tool', category: '开发工具', reason: '有用的工具', tags: ['观察中'], addedAt: now, source: { issue: 1, bodyHash: bodyHash(addBody), url: 'https://github.com/owner/list/issues/1', author: 'owner' } }] },
    approvals: { 1: { kind: 'add', bodyHash: bodyHash(addBody), approvedBy: 'owner', approvedAt: now } }, removals: {} };
}
class Api {
  constructor(issues) { this.issues = structuredClone(issues); this.reads = []; this.repoReads = []; this.writes = []; this.comments = new Map(); this.repository = 'owner/list'; }
  base() { return '/repos/owner/list'; }
  async pages(path) {
    this.reads.push(path);
    const comments = path.match(/\/issues\/(\d+)\/comments$/);
    if (comments) return this.comments.get(Number(comments[1])) ?? [];
    assert.ok(path.includes('issues?state=open'));
    return structuredClone(this.issues.filter(issue => issue.state === 'open'));
  }
  async issue(number) {
    this.reads.push(`${this.base()}/issues/${number}`);
    const result = this.issues.find(issue => issue.number === number);
    if (!result) throw new ApiError(404, 'issue');
    return structuredClone(result);
  }
  async repositoryInfo(name) { this.repoReads.push(name); return name === 'other/tool' ? { ...metadata, id: 200, fullName: name } : structuredClone(metadata); }
  async request(path, method, payload) {
    if (this.failOnce && path === this.failOnce) { this.failOnce = null; throw new ApiError(503, path); }
    this.writes.push({ path, method, payload });
    const number = Number(path.match(/\/issues\/(\d+)/)?.[1]);
    const target = this.issues.find(issue => issue.number === number);
    if (path.endsWith('/labels') && method === 'POST') {
      const names = new Set(target.labels.map(label => label.name));
      for (const name of payload.labels) names.add(name);
      target.labels = [...names].map(name => ({ name }));
    } else if (path.includes('/labels/') && method === 'DELETE') {
      target.labels = target.labels.filter(label => label.name !== decodeURIComponent(path.split('/').at(-1)));
    } else if (path.endsWith('/comments') && method === 'POST') {
      this.comments.set(number, [...(this.comments.get(number) ?? []), { user: { login: 'github-actions[bot]' }, body: payload.body }]);
    } else if (method === 'PATCH') Object.assign(target, payload);
    return {};
  }
}
async function run(api, event, overrides = {}) {
  return prepare({ config, ...seed(), event, eventName: 'issues', repository: 'owner/list', api, now, ...overrides });
}
const opened = issue => ({ action: 'opened', issue, sender: issue.user });
const approved = issue => ({ action: 'labeled', label: { name: 'approved' }, issue, sender: { login: 'reviewer' } });

test('初始标签和无关标签不触发处理，审批标签、正文修改和重开有效', async () => {
  const target = removal();
  const api = new Api([target]);
  for (const name of ['collection', 'pending', 'removal', 'included', 'removed', 'custom']) {
    const event = { action: 'labeled', label: { name }, issue: target };
    assert.equal(isRelevantIssueEvent(event), false);
    assert.equal((await run(api, event)).plan.length, 0);
  }
  assert.deepEqual(api.reads, []);
  assert.equal(isRelevantIssueEvent(approved(target)), true);
  assert.equal(isRelevantIssueEvent({ action: 'edited', issue: target }), true);
  assert.equal(isRelevantIssueEvent({ action: 'reopened', issue: target }), true);
});
test('增量 Issue 事件只读取当前请求，不扫其他 Issue，不刷新其他仓库', async () => {
  const target = { ...source(), number: 7, state: 'open', labels: [], user: { login: 'visitor' }, body: addBody.replaceAll('example/tool', 'other/tool') };
  const api = new Api([source(), target]);
  const result = await run(api, opened(target));
  assert.deepEqual(api.reads, ['/repos/owner/list/issues/7']);
  assert.deepEqual(api.repoReads, []);
  assert.equal(result.plan[0].status, 'pending');
  assert.equal(result.collection.entries.length, 1);
});
test('获批的增量添加只获取这一仓库的元数据', async () => {
  const target = { ...source(), number: 7, state: 'open', labels: [{ name: 'approved' }], user: { login: 'visitor' }, body: addBody.replaceAll('example/tool', 'other/tool').replaceAll('https://example.com/tool', 'https://other.example.com') };
  const api = new Api([source(), target]);
  const result = await run(api, approved(target));
  assert.deepEqual(api.repoReads, ['other/tool']);
  assert.equal(api.reads.length, 1);
  assert.equal(result.collection.entries.length, 2);
});
test('定时任务仍全量复查，代码 push 只生成目录', async () => {
  const api = new Api([source()]);
  await run(api, {}, { eventName: 'schedule' });
  assert.ok(api.reads.some(path => path.includes('issues?state=open')));
  assert.deepEqual(api.repoReads, ['example/tool']);
  const pushApi = new Api([source()]);
  const result = await run(pushApi, {}, { eventName: 'push' });
  assert.deepEqual(pushApi.reads, []);
  assert.deepEqual(pushApi.repoReads, []);
  assert.equal(result.plan.length, 0);
  assert.match(result.readme, /example\/tool/);
});
test('移除表单要求至少一种地址、说明必填，重复字段被拒绝', () => {
  assert.equal(parseRemoval(removeBody()).repository, 'example/tool');
  assert.equal(parseRemoval(removeBody({ '仓库地址': '', '预览地址': 'https://example.com/tool' })).repository, null);
  assert.throws(() => parseRemoval(removeBody({ '仓库地址': '', '预览地址': '' })), /至少填写一个/);
  assert.throws(() => parseRemoval(removeBody({ '移除理由': '' })), /移除理由/);
  assert.throws(() => parseRemoval(`${removeBody()}\n\n### 仓库地址\nhttps://github.com/other/tool`), /重复/);
});
test('未批准的外部移除请求不能删除，即使自带 approved 标签', async () => {
  const target = removal({ user: { login: 'visitor' }, labels: [{ name: 'approved' }] });
  const api = new Api([target]);
  const result = await run(api, { ...approved(target), sender: { login: 'visitor' } });
  assert.equal(result.collection.entries.length, 1);
  assert.equal(result.plan[0].status, 'pending');
  assert.deepEqual(result.removals, {});
});
test('维护者发起移除可自动执行，保存审计信息并撤销原投稿审批', async () => {
  const target = removal();
  const api = new Api([source(), target]);
  const result = await run(api, opened(target));
  assert.equal(result.collection.entries.length, 0);
  assert.equal(result.approvals[1], undefined);
  assert.equal(result.approvals[2].kind, 'remove');
  assert.equal(result.removals[2].approvedBy, 'owner');
  assert.equal(result.removals[2].sourceIssue, 1);
  assert.equal(result.removals[2].reason, '已有替代工具');
  assert.equal(result.plan[0].status, 'removed');
  assert.deepEqual(api.writes, []);
  assert.deepEqual(api.repoReads, []);
});
test('普通投稿的移除请求经指定维护者批准后执行', async () => {
  const target = removal({ user: { login: 'visitor' }, labels: [{ name: 'approved' }] });
  const result = await run(new Api([target]), approved(target));
  assert.equal(result.collection.entries.length, 0);
  assert.equal(result.removals[2].approvedBy, 'reviewer');
});
test('关闭自动批准后，维护者发起的移除也须手动批准', async () => {
  const target = removal();
  const result = await run(new Api([target]), opened(target), { config: { ...config, autoApproveMaintainers: false } });
  assert.equal(result.collection.entries.length, 1);
  assert.equal(result.plan[0].status, 'pending');
});
test('移除审批绑定快照；审批后更换地址不能删新目标', async () => {
  const original = removal({ user: { login: 'visitor' }, labels: [{ name: 'approved' }] });
  const changed = { ...original, body: removeBody({ '仓库地址': 'https://github.com/other/tool' }) };
  const result = await run(new Api([changed]), approved(original));
  assert.equal(result.collection.entries.length, 1);
  assert.equal(result.plan[0].status, 'pending');
  assert.deepEqual(result.removals, {});
});
test('不能把收藏审批通过改标题复用成移除审批', async () => {
  const target = removal({ user: { login: 'visitor' }, labels: [{ name: 'approved' }] });
  const state = seed();
  state.approvals[2] = { kind: 'add', bodyHash: bodyHash(target.body), approvedBy: 'reviewer', approvedAt: now };
  const result = await run(new Api([target]), { action: 'edited', issue: target }, state);
  assert.equal(result.collection.entries.length, 1);
  assert.equal(result.plan[0].status, 'pending');
});
test('两个地址指向不同条目时要求修正，不批量误删', async () => {
  const target = removal({ body: removeBody({ '预览地址': 'https://other.example.com/' }) });
  const state = seed();
  state.collection.entries.push({ ...structuredClone(state.collection.entries[0]), id: 'other', repository: { ...metadata, id: 200, fullName: 'other/tool' }, previewUrl: 'https://other.example.com/', source: { type: 'manual' } });
  const result = await run(new Api([target]), opened(target), state);
  assert.equal(result.collection.entries.length, 2);
  assert.equal(result.plan[0].status, 'needs-info');
});
test('也能移除手动导入和只有预览地址的收藏', async () => {
  const target = removal({ body: removeBody({ '仓库地址': '', '预览地址': 'https://example.com/tool' }) });
  const state = seed();
  state.collection.entries[0].repository = null;
  state.collection.entries[0].source = { type: 'manual' };
  state.approvals = {};
  const result = await run(new Api([target]), opened(target), state);
  assert.equal(result.collection.entries.length, 0);
  assert.equal(result.removals[2].sourceIssue, null);
  assert.equal(result.plan[0].sourceCleanup, null);
});
test('提交成功后才标记并关闭移除 Issue，同时清理原投稿状态', async () => {
  const target = removal();
  const api = new Api([source(), target]);
  const result = await run(api, opened(target));
  await finalize(api, result.plan);
  for (const number of [1, 2]) {
    const current = api.issues.find(issue => issue.number === number);
    assert.equal(current.state, 'closed');
    assert.ok(current.labels.some(label => label.name === 'removed'));
  }
  assert.equal(api.issues[0].labels.some(label => label.name === 'included' || label.name === 'approved'), false);
  assert.equal(api.comments.get(1).length, 1);
  assert.equal(api.comments.get(2).length, 1);
});
test('全量补扫先处理移除，再处理旧来源，旧投稿不会复活', async () => {
  const target = removal();
  const reopened = { ...source(), state: 'open' };
  const api = new Api([reopened, target]);
  const result = await run(api, {}, { eventName: 'workflow_dispatch' });
  assert.equal(result.collection.entries.length, 0);
  assert.equal(result.approvals[1], undefined);
  assert.ok(result.plan.some(item => item.number === 1 && item.status === 'removed'));
});
test('旧来源重开不能恢复；可用新收藏 Issue 重新收录；旧移除重放不能误删新条目', async () => {
  const target = removal();
  const removed = await run(new Api([target]), opened(target));
  const reopened = { ...source(), state: 'open' };
  const blocked = await run(new Api([reopened]), { action: 'reopened', issue: reopened }, removed);
  assert.equal(blocked.collection.entries.length, 0);
  assert.equal(blocked.plan[0].status, 'removed');
  const restore = { ...reopened, number: 3, labels: [] };
  const restored = await run(new Api([restore]), opened(restore), removed);
  assert.equal(restored.collection.entries[0].source.issue, 3);
  const replay = await run(new Api([target]), { action: 'reopened', issue: target }, restored);
  assert.equal(replay.collection.entries.length, 1);
  assert.equal(replay.collection.entries[0].source.issue, 3);
});
test('移除后改正文要求新建请求，不删除另一个项目', async () => {
  const target = removal();
  const removed = await run(new Api([target]), opened(target));
  const changed = { ...target, body: removeBody({ '仓库地址': 'https://github.com/other/tool' }), state: 'closed', labels: [{ name: 'removed' }] };
  const result = await run(new Api([changed]), { action: 'edited', issue: changed }, removed);
  assert.equal(result.plan[0].status, 'needs-info');
  assert.deepEqual(result.removals, removed.removals);
});
test('来源状态更新失败可由每日任务重试，重复执行不重复留言', async () => {
  const target = removal();
  const api = new Api([source(), target]);
  const removed = await run(api, opened(target));
  api.failOnce = '/repos/owner/list/issues/1/labels';
  await assert.rejects(finalize(api, removed.plan), /503/);
  const retry = await run(api, {}, { ...removed, eventName: 'workflow_dispatch' });
  await finalize(api, retry.plan);
  assert.equal(api.comments.get(1).length, 1);
  assert.equal(api.comments.get(2).length, 1);
  const again = await run(api, {}, { ...retry, eventName: 'workflow_dispatch' });
  await finalize(api, again.plan);
  assert.equal(api.comments.get(1).length, 1);
  assert.equal(api.comments.get(2).length, 1);
  assert.deepEqual(again.removals, removed.removals);
});
