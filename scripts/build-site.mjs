import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { safeUrl, repositoryUrl } from '../web/directory.mjs';
import { assertUniqueCollection } from './identity.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export async function buildSite({ root = ROOT, outDir = resolve(root, 'dist'), repository, config, collection, builtAt = new Date().toISOString() } = {}) {
  config ??= JSON.parse(await readFile(resolve(root, 'config.json'), 'utf8'));
  if (repository === undefined) repository = process.env.GITHUB_REPOSITORY ?? config.repository ?? null;
  collection ??= JSON.parse(await readFile(resolve(root, 'data/collection.json'), 'utf8'));
  if (repository && !/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('GITHUB_REPOSITORY 格式无效。');
  if (!Array.isArray(config.categories) || !Array.isArray(collection.entries)) throw new Error('分类或收藏数据格式无效。');
  assertUniqueCollection(collection.entries);
  const entries = collection.entries.map(entry => {
    if (!config.categories.includes(entry.category)) throw new Error(`收藏 ${entry.id} 的分类无效。`);
    if (entry.repository && !repositoryUrl(entry)) throw new Error(`收藏 ${entry.id} 的仓库地址无效。`);
    if (entry.previewUrl && !safeUrl(entry.previewUrl)) throw new Error(`收藏 ${entry.id} 的预览地址无效。`);
    if (!entry.repository && !entry.previewUrl) throw new Error(`收藏 ${entry.id} 缺少地址。`);
    if (!Array.isArray(entry.tags) || entry.tags.some(tag => typeof tag !== 'string')) throw new Error(`收藏 ${entry.id} 的标签无效。`);
    return {
      id: entry.id, repository: entry.repository, previewUrl: entry.previewUrl,
      category: entry.category, reason: entry.reason, tags: entry.tags, addedAt: entry.addedAt,
    };
  });
  const buildDate = new Date(builtAt);
  if (Number.isNaN(buildDate.valueOf())) throw new Error('网站构建时间无效。');
  builtAt = buildDate.toISOString();
  const parts = Object.fromEntries(new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(buildDate).map(part => [part.type, part.value]));
  const values = { TITLE: config.title, DESCRIPTION: config.description, BUILT_AT: builtAt, ASSET_VERSION: buildDate.getTime().toString(36),
    UPDATED_LABEL: `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}` };
  await mkdir(outDir, { recursive: true });
  const template = await readFile(resolve(root, 'web/index.html'), 'utf8');
  const index = template.replace(/\{\{(TITLE|DESCRIPTION|BUILT_AT|UPDATED_LABEL|ASSET_VERSION)\}\}/g, (_, key) => html(values[key]));
  await writeFile(resolve(outDir, 'index.html'), index);
  for (const filename of ['app.mjs', 'directory.mjs', 'theme.js', 'styles.css', 'favicon.svg']) await copyFile(resolve(root, 'web', filename), resolve(outDir, filename));
  await writeFile(resolve(outDir, 'site-data.json'), `${JSON.stringify({ title: config.title, description: config.description, categories: config.categories, repository, builtAt, entries }, null, 2)}\n`);
  await writeFile(resolve(outDir, '.nojekyll'), '');
  return { outDir, count: entries.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildSite().then(({ count }) => console.log(`已生成 GitHub Pages 网站，共 ${count} 项收藏：dist/`))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
