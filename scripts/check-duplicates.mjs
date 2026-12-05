import { readFile } from 'node:fs/promises';
import { assertUniqueCollection } from './identity.mjs';

try {
  const collection = JSON.parse(await readFile(new URL('../data/collection.json', import.meta.url), 'utf8'));
  const count = assertUniqueCollection(collection.entries);
  console.log(`已检查 ${count} 项收藏：记录 ID、仓库 ID、仓库地址、预览地址、来源 Issue 均无重复。`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
