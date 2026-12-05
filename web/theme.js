// 在样式表加载前应用偏好，避免已保存的深色主题先闪现浅色页面。
(() => {
  const key = 'awesome-collection:theme';
  const root = document.documentElement;
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const normalize = value => ['light', 'dark'].includes(value) ? value : 'system';
  const read = () => {
    try { return normalize(localStorage.getItem(key)); } catch { return 'system'; }
  };
  let preference = read();
  let select;
  const apply = () => {
    root.dataset.theme = preference;
    root.dataset.colorScheme = preference === 'system' ? (system.matches ? 'dark' : 'light') : preference;
    if (select) select.value = preference;
  };
  apply();
  system.addEventListener('change', () => { if (preference === 'system') apply(); });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) { preference = read(); apply(); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    select = document.getElementById('theme');
    if (!select) return;
    select.value = preference;
    select.addEventListener('change', () => {
      preference = normalize(select.value);
      try {
        if (preference === 'system') localStorage.removeItem(key);
        else localStorage.setItem(key, preference);
      } catch { /* 存储不可用时仍可在当前页面切换。 */ }
      apply();
    });
  });
})();
