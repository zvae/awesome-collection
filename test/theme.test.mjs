import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../web/theme.js', import.meta.url), 'utf8');
function browser({ saved = null, dark = false, blocked = false, ready = true } = {}) {
  const storage = new Map(saved === null ? [] : [['awesome-collection:theme', saved]]);
  const handlers = {};
  const dataset = {};
  const inputs = ['light', 'dark', 'system'].map(value => ({ name: 'theme', type: 'radio', value, checked: value === 'system' }));
  const system = { matches: dark, addEventListener: (_, fn) => { handlers.system = fn; } };
  let parsed = ready;
  const document = { documentElement: { dataset }, querySelectorAll: () => parsed ? inputs : [], addEventListener: (name, fn) => { handlers[name] = fn; } };
  const localStorage = {
    getItem: key => { if (blocked) throw new Error('blocked'); return storage.get(key) ?? null; },
    setItem: (key, value) => { if (blocked) throw new Error('blocked'); storage.set(key, value); },
    removeItem: key => { if (blocked) throw new Error('blocked'); storage.delete(key); },
  };
  runInNewContext(script, { document, localStorage, window: { matchMedia: () => system, addEventListener: (_, fn) => { handlers.storage = fn; } } });
  // 在 DOM ready 之前主题已生效。
  const initial = { ...dataset };
  if (ready) handlers.readystatechange();
  return { dataset, initial, storage,
    selected: () => inputs.filter(input => input.checked).map(input => input.value),
    choose: value => { parsed = true; const target = inputs.find(input => input.value === value); handlers.change({ target }); },
    ready: () => { parsed = true; handlers.readystatechange(); },
    os: value => { system.matches = value; handlers.system(); },
    sync: value => { if (value === null) storage.clear(); else storage.set('awesome-collection:theme', value); handlers.storage({ key: 'awesome-collection:theme' }); },
  };
}
test('首次访问默认跟随系统，并立即响应系统深浅色变化', () => {
  for (const dark of [false, true]) {
    const page = browser({ dark });
    assert.equal(page.initial.theme, 'system');
    assert.equal(page.initial.colorScheme, dark ? 'dark' : 'light');
    assert.equal(page.initial.themeReady, undefined);
    assert.equal(page.dataset.themeReady, 'true');
    assert.deepEqual(page.selected(), ['system']);
    page.os(!dark);
    assert.equal(page.dataset.colorScheme, dark ? 'light' : 'dark');
  }
});
test('目录模块未下载完成时即可选择主题，文档就绪后保持用户选择', () => {
  const page = browser({ ready: false });
  page.choose('dark');
  assert.equal(page.dataset.colorScheme, 'dark');
  assert.equal(page.storage.get('awesome-collection:theme'), 'dark');
  page.ready();
  assert.deepEqual(page.selected(), ['dark']);
  const saved = browser({ saved: 'dark', ready: false });
  saved.ready();
  assert.deepEqual(saved.selected(), ['dark']);
});
test('手动选择记住偏好并覆盖系统，刷新可恢复；回到系统模式后恢复自动切换', () => {
  const page = browser();
  page.choose('dark');
  assert.equal(page.dataset.colorScheme, 'dark');
  assert.equal(page.storage.get('awesome-collection:theme'), 'dark');
  assert.equal(browser({ saved: 'dark' }).dataset.colorScheme, 'dark');
  page.os(false);
  assert.equal(page.dataset.colorScheme, 'dark');
  page.choose('light');
  page.os(true);
  assert.equal(page.dataset.colorScheme, 'light');
  assert.equal(browser({ saved: 'light', dark: true }).dataset.colorScheme, 'light');
  page.choose('system');
  assert.equal(page.dataset.colorScheme, 'dark');
  assert.equal(page.storage.has('awesome-collection:theme'), false);
  page.os(false);
  assert.equal(page.dataset.colorScheme, 'light');
});
test('无效或被禁用的本地存储不会妨碍主题切换', () => {
  assert.equal(browser({ saved: 'invalid', dark: true }).dataset.theme, 'system');
  const page = browser({ blocked: true });
  page.choose('dark');
  assert.equal(page.dataset.colorScheme, 'dark');
  page.choose('system');
  assert.equal(page.dataset.colorScheme, 'light');
});
test('其他标签页更改或清除偏好后同步主题控件', () => {
  const page = browser();
  page.sync('dark');
  assert.equal(page.dataset.colorScheme, 'dark');
  assert.deepEqual(page.selected(), ['dark']);
  page.sync(null);
  assert.equal(page.dataset.theme, 'system');
  assert.deepEqual(page.selected(), ['system']);
});
