import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseSubmission, repositoryAddress, previewAddress, bodyHash, applyApprovalEvent, prepare, finalize, renderReadme, GitHub, ApiError } from '../scripts/collection.mjs';

const config = { title: '我的收藏', description: '测试', maintainers: ['reviewer'], autoApproveMaintainers: true,
  categories: ['开发工具', '其他'], refreshRepositoryMetadata: true };
const now = '2026-12-05T01:23:00.000Z';
const body = (overrides = {}) => {
  const fields = { '仓库地址': 'https://github.com/example/tool', '预览地址': '_No response_', '分类': '开发工具', '推荐理由（说明）': '用来整理文件。', '标签': '_No response_', ...overrides };
  return Object.entries(fields).map(([key, value]) => `### ${key}\n\n${value}`).join('\n\n');
};
const issue = (overrides = {}) => ({ number: 1, title: '[收藏] tool', body: body(), state: 'open', labels: [{ name: 'collection' }, { name: 'pending' }], user: { login: 'visitor' }, ...overrides });
const metadata = { id: 100, fullName: 'example/tool', description: 'demo', stars: 10, language: 'JavaScript', archived: false, available: true };
const approval = target => ({ bodyHash: bodyHash(target.body), approvedBy: 'owner', approvedAt: now });
class FakeApi {
  constructor(issues = [], options = {}) { this.issues = issues; this.options = options; this.repository = 'owner/list'; this.writes = []; }
  base() { return '/repos/owner/list'; }
  async pages(path) {
    if (path.includes('/comments')) return this.options.comments ?? [];
    return this.issues.filter(x => x.state === 'open');
  }
  async issue(number) {
    const found = this.issues.find(x => x.number === number);
    if (!found) throw new ApiError(404, 'issue');
    return found;
  }
  async repositoryInfo() {
    if (this.options.error) throw this.options.error;
    return structuredClone(metadata);
  }
  async request(path, method, payload) { this.writes.push({ path, method, payload }); return {}; }
}
async function run(issues, overrides = {}) {
  const api = overrides.api ?? new FakeApi(issues);
  return prepare({ config, collection: { version: 1, entries: [] }, approvals: {}, event: {}, repository: api.repository, api, now, ...overrides });
}

test('仓库、预览地址均可单独填写，也可同时填写；标签可选', () => {
  assert.equal(parseSubmission(body(), config).repository, 'example/tool');
  const site = parseSubmission(body({ '仓库地址': '', '预览地址': 'https://example.com/demo' }), config);
  assert.equal(site.repository, null);
  assert.equal(site.previewUrl, 'https://example.com/demo');
  assert.deepEqual(site.tags, []);
  assert.equal(parseSubmission(body({ '预览地址': 'https://example.com' }), config).previewUrl, 'https://example.com/');
});
test('两种地址都缺失时校验不通过', () => {
  assert.throws(() => parseSubmission(body({ '仓库地址': '', '预览地址': '_No response_' }), config), /至少填写一个/);
});
test('分类与说明必填，标签支持中英文逗号并去重', () => {
  assert.throws(() => parseSubmission(body({ '分类': '不存在' }), config), /分类/);
  assert.throws(() => parseSubmission(body({ '推荐理由（说明）': '' }), config), /必填/);
  assert.deepEqual(parseSubmission(body({ '标签': 'JS，自动化,JS' }), config).tags, ['JS', '自动化']);
  assert.throws(() => parseSubmission(body({ '标签': 'a'.repeat(25) }), config), /标签/);
});
test('拒绝伪造 GitHub 域名、非仓库路径、脚本和带密码的 URL', () => {
  for (const value of ['https://github.com.evil.test/o/r', 'https://github.com/o/r/issues', 'https://user@github.com/o/r', 'http://github.com/o/r', 'https://github.com/o/r?x=1']) {
    assert.throws(() => repositoryAddress(value));
  }
  for (const value of ['javascript:alert(1)', 'data:text/html,hello', 'https://user:pass@example.com']) assert.throws(() => previewAddress(value));
  assert.equal(repositoryAddress('owner/repo.git'), 'owner/repo');
});
test('预览保留 SPA 路由，重复字段不能伪造覆盖', () => {
  assert.equal(previewAddress('https://example.com/#/tool'), 'https://example.com/#/tool');
  assert.throws(() => parseSubmission(`${body()}\n\n### 仓库地址\nhttps://github.com/evil/repo`, config), /重复/);
});
test('普通投稿只进入待审核，不自动获取仓库或收录', async () => {
  const api = new FakeApi([issue()], { error: new Error('不应请求仓库') });
  const result = await run(api.issues, { api });
  assert.equal(result.collection.entries.length, 0);
  assert.equal(result.plan[0].status, 'pending');
  assert.deepEqual(api.writes, []);
});
test('普通投稿者自带 approved 标签不能越过审核', async () => {
  const target = issue({ labels: [{ name: 'approved' }] });
  const event = { action: 'labeled', label: { name: 'approved' }, issue: target, sender: { login: 'visitor' } };
  const result = await run([target], { event });
  assert.equal(result.collection.entries.length, 0);
  assert.equal(result.plan[0].status, 'pending');
});
test('指定维护者批准后收录，prepare 没有任何外部写操作', async () => {
  const target = issue({ labels: [{ name: 'approved' }] });
  const api = new FakeApi([target]);
  const result = await run([target], { api, event: { action: 'labeled', label: { name: 'approved' }, issue: target, sender: { login: 'reviewer' } } });
  assert.equal(result.collection.entries[0].repository.fullName, 'example/tool');
  assert.equal(result.approvals[1].approvedBy, 'reviewer');
  assert.equal(result.plan[0].status, 'included');
  assert.deepEqual(api.writes, []);
});
test('自己或指定维护者提交可自动收录，包括只有预览地址', async () => {
  for (const login of ['owner', 'reviewer']) {
    const target = issue({ user: { login }, body: body({ '仓库地址': '', '预览地址': 'https://example.com/tool' }) });
    const result = await run([target]);
    assert.equal(result.collection.entries[0].repository, null);
    assert.equal(result.plan[0].autoApproved, true);
    assert.match(result.readme, /example\.com/);
  }
});
test('可以关闭自动批准，自己的投稿也要人工加标签', async () => {
  const result = await run([issue({ user: { login: 'owner' } })], { config: { ...config, autoApproveMaintainers: false } });
  assert.equal(result.collection.entries.length, 0);
});
test('批准后换正文失效：使用 labeled 事件中的快照，不批准随后修改的内容', async () => {
  const original = issue({ labels: [{ name: 'approved' }] });
  const changed = { ...original, body: body({ '预览地址': 'https://changed.example.com' }) };
  const result = await run([changed], { event: { action: 'labeled', label: { name: 'approved' }, issue: original, sender: { login: 'owner' } } });
  assert.equal(result.collection.entries.length, 0);
  assert.equal(result.plan[0].status, 'pending');
  assert.equal(result.approvals[1], undefined);
});
test('审核人退出名单、撤销标签、拒绝标签都会阻止收录', async () => {
  const target = issue({ labels: [{ name: 'approved' }] });
  const removed = await run([target], { approvals: { 1: { ...approval(target), approvedBy: 'former-maintainer' } } });
  assert.equal(removed.plan[0].status, 'pending');
  const revoked = await run([issue()], { approvals: { 1: approval(target) } });
  assert.equal(revoked.collection.entries.length, 0);
  const rejected = issue({ labels: [{ name: 'approved' }, { name: 'rejected' }] });
  const result = await run([rejected], { approvals: { 1: approval(target) } });
  assert.equal(result.collection.entries.length, 0);
});
test('格式不正确标记 needs-info，修正后可恢复待审核', async () => {
  const bad = issue({ body: body({ '仓库地址': '' }) });
  assert.equal((await run([bad])).plan[0].status, 'needs-info');
  const fixed = issue({ labels: [{ name: 'needs-info' }] });
  assert.equal((await run([fixed], { event: { action: 'edited', issue: fixed } })).plan[0].status, 'pending');
});
test('按仓库 ID 去重，也按预览地址去重', async () => {
  const first = issue({ user: { login: 'owner' }, body: body({ '预览地址': 'https://example.com/' }) });
  const initial = await run([first]);
  for (const fields of [{}, { '仓库地址': '', '预览地址': 'https://example.com/#route' }]) {
    const next = issue({ number: 2, user: { login: 'owner' }, body: body(fields) });
    const result = await run([next], { collection: initial.collection });
    assert.equal(result.collection.entries.length, 1);
    assert.equal(result.plan[0].status, 'duplicate');
  }
});
test('已收录正文修改后保留旧版本，新审核通过后更新同一条目', async () => {
  const original = issue({ labels: [{ name: 'approved' }] });
  const first = await run([original], { approvals: { 1: approval(original) } });
  const changed = issue({ state: 'closed', body: body({ '推荐理由（说明）': '新的说明' }), labels: [{ name: 'approved' }, { name: 'included' }] });
  const stale = await run([changed], { collection: first.collection, approvals: first.approvals, event: { action: 'edited', issue: changed } });
  assert.equal(stale.collection.entries[0].reason, '用来整理文件。');
  assert.equal(stale.plan[0].status, 'pending');
  const reopened = { ...changed, state: 'open', labels: [{ name: 'approved' }] };
  const updated = await run([reopened], { collection: stale.collection, event: { action: 'labeled', label: { name: 'approved' }, issue: reopened, sender: { login: 'owner' } } });
  assert.equal(updated.collection.entries.length, 1);
  assert.equal(updated.collection.entries[0].reason, '新的说明');
  assert.equal(updated.collection.entries[0].addedAt, first.collection.entries[0].addedAt);
});
test('API 瞬时失败使 prepare 失败，不能把网络问题当成拒绝', async () => {
  const target = issue({ user: { login: 'owner' } });
  const api = new FakeApi([target], { error: new ApiError(503, '/repos/example/tool') });
  await assert.rejects(run([target], { api }), /503/);
  assert.deepEqual(api.writes, []);
});
test('私有或不存在的仓库不收录', async () => {
  const target = issue({ user: { login: 'owner' } });
  const result = await run([target], { api: new FakeApi([target], { error: new ApiError(404, '/repos/example/tool') }) });
  assert.equal(result.plan[0].status, 'needs-info');
});
test('pull request 不是收藏投稿', async () => {
  const result = await run([issue({ pull_request: {}, user: { login: 'owner' } })]);
  assert.equal(result.collection.entries.length, 0);
});
test('finalize 才会回复和关闭，且关闭是最后一步', async () => {
  const target = issue({ user: { login: 'reviewer' } });
  const api = new FakeApi([target]);
  const result = await run([target], { api });
  await finalize(api, result.plan);
  assert.equal(api.writes.at(-1).payload.state, 'closed');
  assert.ok(api.writes.some(x => x.path.endsWith('/comments')));
});
test('finalize 遇到审批后的新修改或拒绝，不覆盖状态、不关闭', async () => {
  const original = issue({ user: { login: 'owner' } });
  const result = await run([original]);
  for (const target of [{ ...original, body: `${original.body}\nchanged` }, { ...original, labels: [{ name: 'rejected' }] }]) {
    const api = new FakeApi([target]);
    await finalize(api, result.plan);
    assert.deepEqual(api.writes, []);
  }
});
test('重试不重复留言，修改后的已关闭 Issue 恢复待审核', async () => {
  const target = issue({ state: 'closed', labels: [{ name: 'approved' }, { name: 'included' }] });
  const result = await run([target], { approvals: { 1: { ...approval(target), bodyHash: 'old' } } });
  const first = new FakeApi([target]);
  await finalize(first, result.plan);
  const comment = first.writes.find(x => x.path.endsWith('/comments')).payload;
  const second = new FakeApi([target], { comments: [{ user: { login: 'github-actions[bot]' }, ...comment }] });
  await finalize(second, result.plan);
  assert.equal(second.writes.some(x => x.path.endsWith('/comments')), false);
  assert.equal(second.writes.at(-1).payload.state, 'open');
});
test('README 把说明中的 HTML、Markdown 当作文本，不注入链接或脚本', async () => {
  const target = issue({ user: { login: 'owner' }, body: body({ '推荐理由（说明）': '<script>alert(1)</script> [恶意](javascript:alert(1)) | test' }) });
  const result = await run([target]);
  assert.doesNotMatch(result.readme, /<script>/);
  assert.match(result.readme, /&lt;script&gt;/);
  assert.equal(result.readme, renderReadme(config, result.collection));
});
test('GitHub 客户端固定 API 域名，正确分页并处理非成功响应', async () => {
  const urls = [];
  const client = new GitHub('test-token', 'owner/list', async (url, options) => {
    urls.push(url);
    assert.equal(options.method, 'GET');
    return { ok: true, status: 200, json: async () => urls.length === 1 ? Array(100).fill({}) : [{}] };
  });
  assert.equal((await client.pages('/repos/owner/list/issues')).length, 101);
  assert.equal(urls[1], 'https://api.github.com/repos/owner/list/issues?per_page=100&page=2');
  await assert.rejects(client.request('https://evil.example'), /不支持/);
  const failed = new GitHub('test', 'owner/list', async () => ({ ok: false, status: 403 }));
  await assert.rejects(failed.issue(1), /403/);
});
test('GitHub 只读请求在网络中断、超时或读取响应中断后重试', async () => {
  for (const failure of ['fetch', 'timeout', 'body']) {
    const waits = [];
    const signals = [];
    const client = new GitHub('test-token', 'owner/list', async (url, options) => {
      signals.push(options.signal);
      assert.equal(url, 'https://api.github.com/repos/example/tool');
      if (signals.length === 1) {
        if (failure === 'timeout') throw new DOMException('请求超时', 'TimeoutError');
        const error = new TypeError('fetch failed', { cause: Object.assign(new Error('socket closed'), { code: 'ECONNRESET' }) });
        if (failure === 'fetch') throw error;
        return { ok: true, status: 200, json: async () => { throw error; } };
      }
      return { ok: true, status: 200, json: async () => ({ full_name: 'example/tool', id: 100 }) };
    }, async delay => { waits.push(delay); });
    assert.equal((await client.repositoryInfo('example/tool')).id, 100);
    assert.deepEqual(waits, [1000]);
    assert.equal(signals.length, 2);
    assert.notEqual(signals[0], signals[1]);
  }
});
test('GitHub 临时服务错误可恢复，认证、权限和资源错误直接失败', async () => {
  for (const status of [500, 502, 503, 504, 401, 403, 404, 410, 422, 429, 451]) {
    let calls = 0;
    const waits = [];
    const client = new GitHub('test-token', 'owner/list', async () => {
      calls++;
      return calls === 1 ? { ok: false, status } : { ok: true, status: 200, json: async () => ({ number: 1 }) };
    }, async delay => { waits.push(delay); });
    if ([500, 502, 503, 504].includes(status)) {
      assert.equal((await client.issue(1)).number, 1);
      assert.equal(calls, 2);
      assert.deepEqual(waits, [1000]);
    } else {
      await assert.rejects(client.issue(1), error => error instanceof ApiError && error.status === status);
      assert.equal(calls, 1);
      assert.deepEqual(waits, []);
    }
  }
});
test('GitHub 重试达到三次后仍失败，保留请求地址和底层错误且不泄露令牌', async () => {
  for (const failure of ['network', 'server']) {
    let calls = 0;
    const waits = [];
    const original = new TypeError('fetch failed', { cause: Object.assign(new Error('socket closed'), { code: 'ECONNRESET' }) });
    const client = new GitHub('secret-test-token', 'owner/list', async () => {
      calls++;
      if (failure === 'network') throw original;
      return { ok: false, status: 503 };
    }, async delay => { waits.push(delay); });
    await assert.rejects(client.issue(1), error => {
      assert.match(error.message, /\/repos\/owner\/list\/issues\/1/);
      assert.doesNotMatch(error.message, /secret-test-token/);
      if (failure === 'network') {
        assert.ok(error instanceof TypeError);
        assert.equal(error.cause, original);
        assert.match(error.message, /GET .*fetch failed.*ECONNRESET/);
      } else assert.equal(error.status, 503);
      return true;
    });
    assert.equal(calls, 3);
    assert.deepEqual(waits, [1000, 2000]);
  }
});
test('GitHub 写请求遇到网络或服务错误不自动重试，避免重复留言等副作用', async () => {
  for (const method of ['POST', 'PATCH', 'DELETE']) {
    for (const failure of ['network', 'server']) {
      let calls = 0;
      const client = new GitHub('test-token', 'owner/list', async () => {
        calls++;
        if (failure === 'network') throw new TypeError('fetch failed');
        return { ok: false, status: 503 };
      }, async () => { assert.fail('写请求不应等待重试'); });
      await assert.rejects(client.request('/repos/owner/list/issues/1/comments', method, { body: 'test' }));
      assert.equal(calls, 1);
    }
  }
});
test('删除 approved 事件撤销记录，且审批快照哈希对 CRLF 稳定', () => {
  const target = issue();
  const records = { 1: approval(target) };
  applyApprovalEvent(records, { action: 'unlabeled', label: { name: 'approved' }, issue: target }, 'owner', config, now);
  assert.deepEqual(records, {});
  assert.equal(bodyHash(target.body), bodyHash(target.body.replace(/\n/g, '\r\n')));
});

test('配置分类、表单选项与已收录分类保持一致', async () => {
  const actual = JSON.parse(await readFile(new URL('../config.json', import.meta.url), 'utf8'));
  const form = await readFile(new URL('../.github/ISSUE_TEMPLATE/collect.yml', import.meta.url), 'utf8');
  const options = [...form.matchAll(/^        - (.+)$/gm)].map(x => x[1]);
  assert.deepEqual(options, actual.categories);
  const data = JSON.parse(await readFile(new URL('../data/collection.json', import.meta.url), 'utf8'));
  for (const entry of data.entries) assert.ok(actual.categories.includes(entry.category));
});

test('待审核计划不能覆盖稍后发生的人工批准', async () => {
  const target = issue();
  const result = await run([target]);
  const newlyApproved = { ...target, labels: [...target.labels, { name: 'approved' }] };
  const api = new FakeApi([newlyApproved]);
  await finalize(api, result.plan);
  assert.deepEqual(api.writes, []);
});

test('定时刷新已关闭的已收录投稿，数据稳定且可补齐未完成的 Issue 操作', async () => {
  const target = issue({ labels: [{ name: 'approved' }] });
  const first = await run([target], { approvals: { 1: approval(target) } });
  const closed = { ...target, state: 'closed', labels: [{ name: 'approved' }, { name: 'included' }] };
  const next = await run([closed], { collection: first.collection, approvals: first.approvals, now: '2026-12-06T01:23:00.000Z' });
  assert.deepEqual(next.collection, first.collection);
  assert.deepEqual(next.approvals, first.approvals);
  assert.equal(next.plan[0].status, 'included');
  const unclosed = await run([target], { collection: first.collection, approvals: first.approvals });
  assert.equal(unclosed.collection.entries.length, 1);
  const api = new FakeApi([target]);
  await finalize(api, unclosed.plan);
  assert.equal(api.writes.at(-1).payload.state, 'closed');
});

test('首次手动收录不伪造 Issue，后续投稿也能与手动条目去重', async () => {
  const first = await run([issue({ user: { login: 'owner' } })]);
  const manual = structuredClone(first.collection);
  manual.entries[0].id = 'repo-100';
  manual.entries[0].source = { type: 'manual', author: 'owner', url: 'https://github.com/example/tool' };
  const readme = renderReadme(config, manual);
  assert.match(readme, /手动收录/);
  assert.doesNotMatch(readme, /投稿 #undefined|投稿 #null/);
  const next = await run([issue({ number: 2, user: { login: 'owner' } })], { collection: manual });
  assert.equal(next.collection.entries.length, 1);
  assert.equal(next.plan[0].status, 'duplicate');
  assert.match(next.plan[0].message, /手动收录条目/);
  assert.doesNotMatch(next.plan[0].message, /#undefined|#null/);
});

test('自定义状态标签无需预先登记，观察中条目仍可正常发布', async () => {
  const target = issue({ user: { login: 'owner' }, body: body({ '标签': '观察中, 待体验, 自定义状态' }) });
  const result = await run([target]);
  assert.deepEqual(result.collection.entries[0].tags, ['观察中', '待体验', '自定义状态']);
  assert.equal(result.plan[0].status, 'included');
});

test('定时刷新手动收录仓库保留个人说明和标签', async () => {
  const first = await run([issue({ user: { login: 'owner' }, body: body({ '标签': '观察中' }) })]);
  first.collection.entries[0].source = { type: 'manual' };
  first.collection.entries[0].repository.stars = 1;
  const result = await run([], { collection: first.collection });
  assert.equal(result.collection.entries[0].repository.stars, metadata.stars);
  assert.deepEqual(result.collection.entries[0].tags, ['观察中']);
  assert.equal(result.collection.entries[0].reason, first.collection.entries[0].reason);
});

test('README 分类表格保留导航、来源和动态 Stars，特殊字符不破坏列结构', async () => {
  const target = issue({ user: { login: 'owner' }, body: body({ '推荐理由（说明）': 'A | B <script>text</script>', '预览地址': 'https://example.com/?q=a|b', '标签': '开发|测试, 观察中' }) });
  const result = await run([target]);
  assert.match(result.readme, /\| 项目 \| 推荐理由（说明） \| 标签 \| Stars \| 预览 \| 来源 \|/);
  assert.match(result.readme, /#category-1/);
  assert.match(result.readme, /img\.shields\.io\/github\/stars\/example\/tool\?style=social/);
  assert.doesNotMatch(result.readme, /⭐ 10|<script>/);
  assert.match(result.readme, /&lt;script&gt;/);
  assert.match(result.readme, /q=a%7Cb/);
  assert.match(result.readme, /投稿 #1/);
  const row = result.readme.split('\n').find(line => line.startsWith('| [example/tool]'));
  assert.equal(row.split(/(?<!\\)\|/).length, 8);
});

test('纯预览地址的 README 表格不显示伪造的仓库或 Stars', async () => {
  const target = issue({ user: { login: 'owner' }, body: body({ '仓库地址': '', '预览地址': 'https://website.example.com' }) });
  const result = await run([target]);
  assert.match(result.readme, /\| \[website\.example\.com\]/);
  assert.doesNotMatch(result.readme, /img\.shields\.io/);
});
