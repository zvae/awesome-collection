// GitHub 仓库重命名后 ID 不变；名称用于兼容缺少 ID 的手动导入。
const repositoryId = entry => entry.repository?.id == null || entry.repository.id === ''
  ? null : String(entry.repository.id);
const repositoryName = entry => entry.repository?.fullName?.trim().toLowerCase() || null;
export function previewKey(value) {
  if (!value) return null;
  const url = new URL(value);
  url.hash = '';
  return `${url.origin}${url.pathname.replace(/\/$/, '')}${url.search}`;
}

export function sameResource(a, b) {
  return Boolean(
    (repositoryId(a) && repositoryId(a) === repositoryId(b)) ||
    (repositoryName(a) && repositoryName(a) === repositoryName(b)) ||
    (a.previewUrl && b.previewUrl && previewKey(a.previewUrl) === previewKey(b.previewUrl))
  );
}

export function assertUniqueCollection(entries) {
  const indexes = new Map();
  for (const entry of entries) {
    const keys = [
      ['记录 ID', entry.id], ['仓库 ID', repositoryId(entry)],
      ['仓库地址', repositoryName(entry)], ['预览地址', previewKey(entry.previewUrl)],
      ['来源 Issue', Number.isInteger(entry.source?.issue) && entry.source.issue > 0 ? entry.source.issue : null],
    ];
    for (const [kind, value] of keys) {
      if (value == null || value === '') continue;
      const key = `${kind}:${value}`;
      if (indexes.has(key)) throw new Error(`收藏重复（${kind}）：${indexes.get(key)} 与 ${entry.id}，请先合并重复记录。`);
      indexes.set(key, entry.id);
    }
  }
  return entries.length;
}
