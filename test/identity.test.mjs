import test from 'node:test';
import assert from 'node:assert/strict';
import { assertUniqueCollection, sameResource, previewKey } from '../scripts/identity.mjs';
import { findDuplicate, prepare, renderReadme } from '../scripts/collection.mjs';
import { buildSite } from '../scripts/build-site.mjs';

const entry = { id: 'issue-1', repository: { id: 100, fullName: 'owner/tool' }, previewUrl: 'https://example.com/tool/', source: { issue: 1 } };
test('仓库 ID 防重命名重复；完整名称不区分大小写，兼容无 ID 的手动导入', () => {
  assert.ok(sameResource(entry, { repository: { id: 100, fullName: 'new/name' } }));
  assert.ok(sameResource(entry, { repository: { fullName: 'Owner/TOOL' } }));
  assert.ok(sameResource({ repository: { fullName: 'Owner/TOOL' } }, entry));
  assert.equal(sameResource({ repository: { fullName: 'owner/tool' } }, { repository: { fullName: 'other/tool' } }), false);
  assert.equal(sameResource({ repository: { id: null, fullName: 'owner/tool' } }, { repository: { id: null, fullName: 'other/tool' } }), false);
});
test('预览地址规范化主机名、默认端口、末尾斜杠与片段，保留路径及查询参数', () => {
  assert.equal(previewKey('https://EXAMPLE.com:443/tool/#section'), previewKey(entry.previewUrl));
  assert.ok(sameResource(entry, { previewUrl: 'https://example.com/tool' }));
  assert.equal(sameResource(entry, { previewUrl: 'https://example.com/another' }), false);
  assert.notEqual(previewKey('https://example.com/tool?q=1'), previewKey('https://example.com/tool?q=2'));
  assert.notEqual(previewKey('https://example.com/tool?q=/'), previewKey('https://example.com/tool?q='));
});
test('同一 Issue 可更新原记录，其他 Issue 与手动导入仍参与去重', () => {
  assert.equal(findDuplicate([entry], entry, 1), undefined);
  assert.equal(findDuplicate([entry], entry, 2), entry);
  const manual = { ...entry, source: undefined };
  assert.equal(findDuplicate([manual], entry), manual);
  assert.equal(findDuplicate([manual], entry, 2), manual);
});
test('数据完整性检查拦截重复记录、仓库、预览与来源 Issue', () => {
  const other = { id: 'other', repository: { id: 200, fullName: 'other/tool' }, previewUrl: 'https://other.example.com/', source: { issue: 2 } };
  assert.equal(assertUniqueCollection([entry, other]), 2);
  for (const overrides of [
    { id: entry.id }, { repository: { ...other.repository, id: 100 } },
    { repository: { ...other.repository, fullName: 'OWNER/Tool' } },
    { previewUrl: 'https://example.com/tool#demo' }, { source: { issue: 1 } },
  ]) assert.throws(() => assertUniqueCollection([entry, { ...other, ...overrides }]), /收藏重复/);
});
test('收录和网页构建在写入前拒绝现有重复数据', async () => {
  const collection = { entries: [entry, { ...entry, id: 'copy' }] };
  const config = { categories: [] };
  assert.throws(() => renderReadme(config, collection), /收藏重复/);
  await assert.rejects(prepare({ config, collection, approvals: {}, repository: 'owner/list' }), /收藏重复/);
  await assert.rejects(buildSite({ config, collection, repository: 'owner/list' }), /收藏重复/);
});
test('README 欢迎语保持动态统计', () => {
  assert.match(renderReadme({ title: '收藏', description: '', categories: [] }, { entries: [entry] }), /目前共收藏 \*\*1\*\* 项。欢迎通过 Issue 投稿，审核通过后自动更新。/);
});
