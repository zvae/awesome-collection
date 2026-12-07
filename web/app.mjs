import { allTags, entryTitle, filterEntries, normalizeState, repositoryUrl, safeUrl, starsBadgeUrl } from './directory.mjs';

const $ = id => document.getElementById(id);
const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};
const icons = ['▦', '✳', '⌘', '◷', '◈', '▥', '◫', '⋯'];
let data;
let state;
let tags;

function externalLink(label, href, className = '') {
  const link = node('a', className, label);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function readState() {
  const params = new URL(location.href).searchParams;
  let preferredView;
  try { preferredView = localStorage.getItem('awesome-collection:view'); } catch { /* 禁用存储时仍可切换。 */ }
  return normalizeState({ query: params.get('q'), category: params.get('category'), tag: params.get('tag'), sort: params.get('sort'), view: params.get('view') ?? preferredView }, data.categories, tags.map(x => x[0]));
}

function writeState() {
  const url = new URL(location.href);
  for (const [key, value] of [['q', state.query], ['category', state.category], ['tag', state.tag], ['sort', state.sort === 'recent' ? '' : state.sort], ['view', state.view]]) {
    if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
  }
  history.replaceState(null, '', url);
}

function choose(changes) {
  state = { ...state, ...changes };
  if (changes.view) {
    try { localStorage.setItem('awesome-collection:view', state.view); } catch { /* URL 仍保留选择。 */ }
  }
  writeState();
  render();
}

function renderCategories() {
  const fragment = document.createDocumentFragment();
  for (const [index, category] of ['', ...data.categories].entries()) {
    const button = node('button', 'category-button');
    button.type = 'button';
    button.dataset.category = category;
    button.setAttribute('aria-pressed', String(state.category === category));
    const icon = node('span', 'category-icon', icons[index % icons.length]);
    icon.setAttribute('aria-hidden', 'true');
    button.append(icon, node('span', '', category || '全部收藏'), node('span', 'category-count', String(category ? data.entries.filter(x => x.category === category).length : data.entries.length)));
    button.addEventListener('click', () => choose({ category }));
    fragment.append(button);
  }
  $('categories').replaceChildren(fragment);
}

function renderTags() {
  const fragment = document.createDocumentFragment();
  if (!tags.length) fragment.append(node('span', 'no-tags', '还没有标签'));
  for (const [tag, count] of tags) {
    const button = node('button', `tag-button${tag === '观察中' ? ' watch-tag' : ''}`, `${tag} ${count}`);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(state.tag === tag));
    button.setAttribute('aria-label', `${tag}，${count} 项收藏`);
    button.addEventListener('click', () => choose({ tag: state.tag === tag ? '' : tag }));
    fragment.append(button);
  }
  $('tags').replaceChildren(fragment);
}

function initializeTagDisclosure() {
  const list = $('tags');
  const toggle = $('tags-toggle');
  const buttons = [...list.querySelectorAll('button')];
  let expanded = false;
  let frame;
  const update = () => {
    const focused = document.activeElement;
    for (const button of buttons) button.hidden = false;
    toggle.hidden = true;
    const limit = Number(getComputedStyle(list).getPropertyValue('--tag-rows')) || 2;
    const rows = () => [...new Set(buttons.map(button => button.offsetTop))];
    if (rows().length <= limit) expanded = false;
    else {
      toggle.hidden = false;
      // 预留展开按钮的宽度后再测量；整行隐藏，避免裁切标签或留下不可见的 Tab 焦点。
      const lastTop = rows()[limit - 1];
      const overflow = buttons.filter(button => button.offsetTop > lastTop);
      if (!expanded) for (const button of overflow) button.hidden = true;
      toggle.setAttribute('aria-label', expanded ? '收起标签' : `展开其余 ${overflow.length} 个标签`);
      if (focused === toggle || overflow.includes(focused) && !expanded) toggle.focus({ preventScroll: true });
    }
    toggle.setAttribute('aria-expanded', String(expanded));
    $('tags-toggle-label').textContent = expanded ? '收起' : '展开';
  };
  toggle.addEventListener('click', () => { expanded = !expanded; update(); });
  update();
  let width;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === width) return;
    width = entry.contentRect.width;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  }).observe(list.parentElement);
}

function starsBadge(entry) {
  const href = repositoryUrl(entry);
  const src = starsBadgeUrl(entry);
  if (!href || !src) return node('span', 'stars-empty', '—');
  const link = externalLink('', `${href}/stargazers`, 'stars-badge');
  link.setAttribute('aria-label', `查看 ${entryTitle(entry)} 的 GitHub Stars`);
  const image = node('img');
  image.alt = `${entryTitle(entry)} 的 Stars（动态徽章）`;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.height = 20;
  image.addEventListener('error', () => {
    const fallback = node('span', 'stars-fallback', `★ ${Intl.NumberFormat('zh-CN').format(entry.repository.stars ?? 0)}`);
    fallback.title = '徽章暂不可用，显示最近同步的 Star 数量';
    image.replaceWith(fallback);
  }, { once: true });
  image.src = src;
  link.append(image);
  return link;
}

function entryTags(entry, className = 'card-tags') {
  const list = node('div', className);
  for (const tag of entry.tags) {
    const button = node('button', `card-tag${tag === '观察中' ? ' watch-tag' : ''}`, tag);
    button.type = 'button';
    button.setAttribute('aria-label', `筛选标签：${tag}`);
    button.addEventListener('click', () => choose({ tag }));
    list.append(button);
  }
  return list;
}

function renderCard(entry) {
  const article = node('article', 'card');
  const top = node('div', 'card-top');
  const repoLink = repositoryUrl(entry);
  const previewLink = safeUrl(entry.previewUrl);
  const icon = node('div', `entry-icon${repoLink ? '' : ' web'}`, repoLink ? '⌘' : '◎');
  icon.setAttribute('aria-hidden', 'true');
  const heading = node('div', 'card-heading');
  heading.append(node('h3', '', entryTitle(entry)), node('span', 'entry-kind', repoLink ? 'GITHUB REPOSITORY' : 'WEBSITE & TOOL'));
  top.append(icon, heading, node('span', 'category-chip', entry.category));
  article.append(top, node('p', 'card-reason', entry.reason));
  article.append(entryTags(entry));
  if (entry.repository?.available === false) article.append(node('p', 'entry-warning', '仓库当前不可访问'));
  else if (entry.repository?.archived) article.append(node('p', 'entry-warning', '仓库已归档'));
  const bottom = node('div', 'card-bottom');
  const meta = node('div', 'entry-meta');
  if (repoLink) {
    meta.append(starsBadge(entry));
    if (entry.repository.language) meta.append(node('span', '', entry.repository.language));
  } else meta.append(node('span', '', '在线网站'));
  const date = new Date(entry.addedAt);
  if (!Number.isNaN(date.valueOf())) {
    const dateNode = node('time', '', date.toISOString().slice(0, 10));
    dateNode.dateTime = entry.addedAt;
    meta.append(dateNode);
  }
  const links = node('div', 'card-links');
  if (repoLink) links.append(externalLink('仓库', repoLink));
  if (previewLink) links.append(externalLink('预览', previewLink));
  bottom.append(meta, links);
  article.append(bottom);
  return article;
}

function renderRow(entry) {
  const row = node('tr');
  const project = node('th', 'table-project');
  project.scope = 'row';
  const repo = repositoryUrl(entry);
  const preview = safeUrl(entry.previewUrl);
  const title = entryTitle(entry);
  project.append(repo || preview ? externalLink(title, repo || preview) : node('span', '', title));
  if (entry.repository?.language) project.append(node('small', 'table-language', entry.repository.language));
  if (entry.repository?.available === false) project.append(node('small', 'table-warning', '仓库当前不可访问'));
  else if (entry.repository?.archived) project.append(node('small', 'table-warning', '仓库已归档'));
  const category = node('td', 'table-category', entry.category);
  const reason = node('td', 'table-reason', entry.reason);
  const labels = node('td', 'table-tags');
  labels.append(entry.tags.length ? entryTags(entry, 'table-tag-list') : node('span', 'table-muted', '—'));
  const stars = node('td', 'table-stars');
  stars.append(starsBadge(entry));
  const links = node('td', 'table-links');
  const actions = node('div', 'card-links');
  if (repo) actions.append(externalLink('仓库', repo));
  if (preview) actions.append(externalLink('预览', preview));
  links.append(actions);
  row.append(project, category, reason, labels, stars, links);
  return row;
}

function render() {
  const entries = filterEntries(data.entries, state);
  // 分类、标签控件只在选中状态变化时重建，避免搜索输入导致焦点丢失。
  for (const button of $('categories').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.category === state.category));
  for (let i = 0; i < tags.length; i++) $('tags').children[i]?.setAttribute('aria-pressed', String(tags[i][0] === state.tag));
  $('search').value = state.query;
  $('sort').value = state.sort;
  $('results-title').textContent = state.category || '全部收藏';
  $('result-count').textContent = `${entries.length} 项收藏`;
  const filters = [state.query && `搜索：${state.query}`, state.category, state.tag && `标签：${state.tag}`].filter(Boolean);
  $('active-filters').hidden = !filters.length;
  $('filter-summary').textContent = filters.join(' · ');
  const tableMode = state.view === 'table';
  $('view-cards').setAttribute('aria-pressed', String(!tableMode));
  $('view-table').setAttribute('aria-pressed', String(tableMode));
  // 只挂载当前视图，避免两套徽章同时请求或被屏幕阅读器重复读取。
  $('cards').replaceChildren(...(tableMode ? [] : entries.map(renderCard)));
  $('table-body').replaceChildren(...(tableMode ? entries.map(renderRow) : []));
  $('cards').hidden = tableMode || !entries.length;
  $('table-view').hidden = !tableMode || !entries.length;
  $('table-hint').hidden = !tableMode || !entries.length;
  $('cards').setAttribute('aria-busy', 'false');
  $('empty').hidden = entries.length > 0;
  const isFiltered = data.entries.length > 0 || filters.length > 0;
  $('empty-title').textContent = isFiltered ? '还没有找到这一项' : '收藏夹准备好了';
  $('empty-description').textContent = isFiltered ? '换个关键词，或清除筛选再看看。' : '把第一个值得留下的发现，放进来吧。';
  $('empty-reset').hidden = !isFiltered;
  $('empty-submit').hidden = isFiltered || !data.repository;
}

async function initialize() {
  const response = await fetch(new URL('./site-data.json', import.meta.url), { cache: 'no-cache' });
  if (!response.ok) throw new Error('收藏数据加载失败');
  data = await response.json();
  if (!Array.isArray(data.entries) || !Array.isArray(data.categories)) throw new Error('收藏数据格式错误');
  tags = allTags(data.entries);
  state = readState();
  document.title = data.title;
  $('site-title').textContent = data.title;
  $('site-description').textContent = data.description;
  $('entry-count').textContent = data.entries.length;
  $('category-count').textContent = data.categories.length;
  $('tag-count').textContent = tags.length;
  if (/^[\w.-]+\/[\w.-]+$/.test(data.repository ?? '')) {
    const repository = `https://github.com/${data.repository}`;
    for (const id of ['submit-link', 'empty-submit']) {
      $(id).href = `${repository}/issues/new?template=collect.yml`;
      $(id).hidden = false;
    }
    for (const id of ['repository-link', 'header-repository-link']) {
      $(id).href = repository;
      $(id).hidden = false;
    }
    $('remove-link').href = `${repository}/issues/new?template=remove.yml`;
    $('remove-link').hidden = false;
  }
  renderCategories();
  renderTags();
  initializeTagDisclosure();
  render();
  $('search').addEventListener('input', event => choose({ query: event.target.value }));
  $('sort').addEventListener('change', event => choose({ sort: event.target.value }));
  $('view-cards').addEventListener('click', () => choose({ view: 'cards' }));
  $('view-table').addEventListener('click', () => choose({ view: 'table' }));
  const reset = () => choose({ query: '', category: '', tag: '' });
  $('clear').addEventListener('click', reset);
  $('empty-reset').addEventListener('click', reset);
  addEventListener('popstate', () => { state = readState(); render(); });
  addEventListener('keydown', event => {
    const editing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (event.key === '/' && !editing && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); $('search').focus(); }
    if (event.key === 'Escape' && document.activeElement === $('search')) choose({ query: '' });
  });
}

$('retry').addEventListener('click', () => location.reload());
initialize().catch(() => {
  $('cards').setAttribute('aria-busy', 'false');
  $('result-count').textContent = '加载失败';
  $('empty').hidden = false;
  $('empty-title').textContent = '暂时无法加载收藏';
  $('empty-description').textContent = '请检查网络连接后再试一次。';
  $('retry').hidden = false;
});
