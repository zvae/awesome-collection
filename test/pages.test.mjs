import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, sep } from 'node:path';
import { buildSite } from '../scripts/build-site.mjs';
import { allTags, entryTitle, filterEntries, normalizeState, repositoryUrl, safeUrl, starsBadgeUrl } from '../web/directory.mjs';

const config = { title: '我的收藏', description: '开源工具与网站', categories: ['开发工具', '学习资源'] };
const entries = [
  { id: 'issue-1', repository: { id: 10, fullName: 'example/Alpha', description: '整理代码', language: 'TypeScript', stars: 50 }, previewUrl: 'https://alpha.example.com/', category: '开发工具', reason: '编写代码与自动化', tags: ['开源', '自动化'], addedAt: '2026-12-01T01:00:00Z', source: { issue: 1, author: 'owner', bodyHash: 'secret-approval-hash' } },
  { id: 'issue-2', repository: null, previewUrl: 'https://learn.example.com/#/start', category: '学习资源', reason: '学习 JavaScript', tags: ['免费'], addedAt: '2026-12-03T01:00:00Z', source: { issue: 2 } },
  { id: 'issue-3', repository: { id: 30, fullName: 'example/Beta', language: 'Python', stars: 500 }, previewUrl: null, category: '开发工具', reason: '自动化处理文件', tags: ['开源', '自动化'], addedAt: '2026-12-02T01:00:00Z', source: { issue: 3 } },
];
const state = { query: '', category: '', tag: '', sort: 'recent', view: 'cards' };
async function temporary(t) {
  const base = resolve(tmpdir());
  const path = await mkdtemp(join(base, 'awesome-pages-'));
  if (!resolve(path).startsWith(`${base}${sep}awesome-pages-`)) throw new Error('临时目录越界');
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

test('搜索覆盖说明、标签、仓库语言、简介与预览域名，并支持多个关键词', () => {
  assert.deepEqual(filterEntries(entries, { ...state, query: '自动化 PYTHON' }).map(x => x.id), ['issue-3']);
  assert.deepEqual(filterEntries(entries, { ...state, query: 'learn.example' }).map(x => x.id), ['issue-2']);
  assert.deepEqual(filterEntries(entries, { ...state, query: '整理代码' }).map(x => x.id), ['issue-1']);
});
test('分类、标签和关键词组合筛选，空结果不会回退到未筛选内容', () => {
  const result = filterEntries(entries, { ...state, category: '开发工具', tag: '开源', query: '代码' });
  assert.deepEqual(result.map(x => x.id), ['issue-1']);
  assert.equal(filterEntries(entries, { ...state, category: '学习资源', tag: '开源' }).length, 0);
  assert.equal(filterEntries([], state).length, 0);
});
test('最近、Stars、名称排序正确，纯网站条目可参与排序且不改变原数据', () => {
  const initial = structuredClone(entries);
  assert.deepEqual(filterEntries(entries, state).map(x => x.id), ['issue-2', 'issue-3', 'issue-1']);
  assert.deepEqual(filterEntries(entries, { ...state, sort: 'stars' }).map(x => x.id), ['issue-3', 'issue-1', 'issue-2']);
  assert.deepEqual(filterEntries(entries, { ...state, sort: 'name' }).map(x => x.id), ['issue-1', 'issue-3', 'issue-2']);
  assert.deepEqual(entries, initial);
});
test('统计标签去重且保留中文，链接筛选条件可规范化恢复', () => {
  const tags = allTags(entries);
  assert.equal(tags.find(x => x[0] === '自动化')[1], 2);
  assert.deepEqual(normalizeState({ query: '自动化', category: '开发工具', tag: '开源', sort: 'stars' }, config.categories, tags.map(x => x[0])), { query: '自动化', category: '开发工具', tag: '开源', sort: 'stars', view: 'cards' });
  assert.deepEqual(normalizeState({ category: '旧分类', tag: '不存在', sort: 'random' }, config.categories, []), state);
});
test('危险协议和带凭据链接不可点击；预览地址保留 SPA 路由', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,bad', 'https://name:password@example.com', '/relative']) assert.equal(safeUrl(value), null);
  assert.equal(safeUrl('https://example.com/#/tool'), 'https://example.com/#/tool');
  assert.equal(entryTitle(entries[1]), 'learn.example.com');
  assert.equal(repositoryUrl(entries[2]), 'https://github.com/example/Beta');
  assert.equal(repositoryUrl({ repository: { fullName: 'evil/../../path' } }), null);
});
test('网站仅导出收藏数据，不包含审核记录、投稿人或正文哈希', async t => {
  const outDir = await temporary(t);
  const result = await buildSite({ outDir, config, collection: { entries }, repository: 'owner/list' });
  assert.equal(result.count, 3);
  const data = JSON.parse(await readFile(join(outDir, 'site-data.json'), 'utf8'));
  assert.equal(data.entries.length, 3);
  assert.equal(data.entries[1].repository, null);
  assert.equal(data.repository, 'owner/list');
  assert.equal(data.entries[0].source, undefined);
  assert.deepEqual((await readdir(outDir)).sort(), ['.nojekyll', 'app.mjs', 'directory.mjs', 'theme.js', 'favicon.svg', 'index.html', 'site-data.json', 'styles.css'].sort());
  assert.doesNotMatch(JSON.stringify(data), /secret-approval-hash|approvedBy|maintainers/);
});
test('空收藏可以生成真实空站，HTML 配置转义，不需要真实 GitHub 地址', async t => {
  const outDir = await temporary(t);
  await buildSite({ outDir, config: { ...config, title: '<script>"x"</script>', description: 'A&B' }, collection: { entries: [] }, repository: null });
  const index = await readFile(join(outDir, 'index.html'), 'utf8');
  assert.match(index, /&lt;script&gt;&quot;x&quot;&lt;\/script&gt;/);
  assert.doesNotMatch(index, /<script>"x"/);
  assert.match(index, /A&amp;B/);
  const data = JSON.parse(await readFile(join(outDir, 'site-data.json'), 'utf8'));
  assert.deepEqual(data.entries, []);
  assert.equal(data.repository, null);
});

test('页脚更新时间固定于构建，HTML 与数据一致并转换为北京时间', async t => {
  const outDir = await temporary(t);
  const options = { outDir, config, collection: { entries: [] }, repository: null };
  for (const [builtAt, label] of [
    ['2026-12-05T18:07:00.000Z', '2026-12-06 02:07'],
    ['2026-12-06T00:00:00.000Z', '2026-12-06 08:00'],
  ]) {
    await buildSite({ ...options, builtAt });
    const index = await readFile(join(outDir, 'index.html'), 'utf8');
    const data = JSON.parse(await readFile(join(outDir, 'site-data.json'), 'utf8'));
    assert.equal(data.builtAt, builtAt);
    assert.ok(index.includes(`datetime="${builtAt}">${label}</time>（北京时间）`));
    const version = new Date(builtAt).getTime().toString(36);
    for (const asset of ['theme.js', 'app.mjs', 'styles.css']) assert.ok(index.includes(`./${asset}?v=${version}`));
    assert.doesNotMatch(index, /\{\{(?:BUILT_AT|UPDATED_LABEL)\}\}/);
  }
  await assert.rejects(buildSite({ ...options, builtAt: 'invalid' }), /构建时间无效/);
});
test('静态资源与数据地址适用于仓库子路径，没有根路径资源依赖', async t => {
  const outDir = await temporary(t);
  await buildSite({ outDir, config, collection: { entries }, repository: 'owner/list' });
  const index = await readFile(join(outDir, 'index.html'), 'utf8');
  assert.match(index, /src="\.\/app\.mjs\?v=[a-z0-9]+"/);
  assert.match(index, /href="\.\/styles\.css\?v=[a-z0-9]+"/);
  const app = await readFile(join(outDir, 'app.mjs'), 'utf8');
  assert.match(app, /new URL\('\.\/site-data\.json', import\.meta\.url\)/);
  const base = 'https://owner.github.io/list/';
  assert.equal(new URL('./app.mjs', base).pathname, '/list/app.mjs');
});
test('构建拒绝坏地址与未知分类，不将潜在危险内容带到发布目录', async t => {
  const outDir = await temporary(t);
  for (const entry of [{ ...entries[0], previewUrl: 'javascript:alert(1)' }, { ...entries[0], category: '未知' }, { ...entries[0], repository: null, previewUrl: null }]) {
    await assert.rejects(buildSite({ outDir, config, collection: { entries: [entry] }, repository: null }));
  }
});

test('本地构建使用配置的真实仓库地址，也可显式隐藏仓库入口', async t => {
  const outDir = await temporary(t);
  const envValue = process.env.GITHUB_REPOSITORY;
  delete process.env.GITHUB_REPOSITORY;
  try {
    await buildSite({ outDir, config: { ...config, repository: 'zvae/awesome-collection' }, collection: { entries: [] } });
    assert.equal(JSON.parse(await readFile(join(outDir, 'site-data.json'), 'utf8')).repository, 'zvae/awesome-collection');
    await buildSite({ outDir, config: { ...config, repository: 'zvae/awesome-collection' }, collection: { entries: [] }, repository: null });
    assert.equal(JSON.parse(await readFile(join(outDir, 'site-data.json'), 'utf8')).repository, null);
  } finally {
    if (envValue === undefined) delete process.env.GITHUB_REPOSITORY; else process.env.GITHUB_REPOSITORY = envValue;
  }
});

test('切换视图不改变筛选排序结果，分享状态可恢复表格视图', () => {
  const shared = normalizeState({ query: '自动化', category: '开发工具', tag: '开源', sort: 'stars', view: 'table' }, config.categories, allTags(entries).map(x => x[0]));
  assert.equal(shared.view, 'table');
  assert.deepEqual(filterEntries(entries, shared), filterEntries(entries, { ...shared, view: 'cards' }));
  assert.equal(normalizeState({ view: 'unknown' }, config.categories, []).view, 'cards');
});

test('动态徽章只为有效 GitHub 仓库生成，不将纯网站或坏路径作为徽章请求', () => {
  assert.equal(starsBadgeUrl(entries[0]), 'https://img.shields.io/github/stars/example/Alpha?style=social');
  assert.equal(starsBadgeUrl(entries[1]), null);
  assert.equal(starsBadgeUrl({ repository: { fullName: 'owner/repo?token=bad' } }), null);
  assert.equal(starsBadgeUrl({ repository: { fullName: 'https://evil.example' } }), null);
});
