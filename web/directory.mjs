export const SORTS = ['recent', 'stars', 'name'];
export const VIEWS = ['cards', 'table'];

export function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function repositoryUrl(entry) {
  const name = entry.repository?.fullName;
  return /^[\w.-]+\/[\w.-]+$/.test(name ?? '') ? `https://github.com/${name}` : null;
}

export function starsBadgeUrl(entry) {
  return repositoryUrl(entry) ? `https://img.shields.io/github/stars/${entry.repository.fullName}?style=social` : null;
}

export function entryTitle(entry) {
  if (repositoryUrl(entry)) return entry.repository.fullName;
  const preview = safeUrl(entry.previewUrl);
  return preview ? new URL(preview).hostname : '未命名收藏';
}

export function allTags(entries) {
  const counts = new Map();
  for (const entry of entries) for (const tag of new Set(entry.tags ?? [])) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'));
}

export function normalizeState(state, categories, tags) {
  return {
    query: String(state.query ?? '').slice(0, 300),
    category: categories.includes(state.category) ? state.category : '',
    tag: tags.includes(state.tag) ? state.tag : '',
    sort: SORTS.includes(state.sort) ? state.sort : 'recent',
    view: VIEWS.includes(state.view) ? state.view : 'cards',
  };
}

export function filterEntries(entries, state) {
  const words = state.query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtered = entries.filter(entry => {
    if (state.category && entry.category !== state.category) return false;
    if (state.tag && !entry.tags?.includes(state.tag)) return false;
    const text = [entryTitle(entry), entry.reason, entry.category, entry.previewUrl,
      entry.repository?.description, entry.repository?.language, ...(entry.tags ?? [])].join(' ').toLocaleLowerCase();
    return words.every(word => text.includes(word));
  });
  return filtered.sort((a, b) => {
    const recent = () => (Date.parse(b.addedAt) || 0) - (Date.parse(a.addedAt) || 0) || a.id.localeCompare(b.id);
    if (state.sort === 'name') return entryTitle(a).localeCompare(entryTitle(b), 'zh-CN') || recent();
    if (state.sort === 'stars') return (b.repository?.stars ?? -1) - (a.repository?.stars ?? -1) || recent();
    return recent();
  });
}
