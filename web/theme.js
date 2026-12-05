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
  const syncControls = () => {
    for (const input of document.querySelectorAll('input[name="theme"]')) input.checked = input.value === preference;
  };
  const apply = () => {
    root.dataset.theme = preference;
    root.dataset.colorScheme = preference === 'system' ? (system.matches ? 'dark' : 'light') : preference;
    syncControls();
  };
  apply();
  system.addEventListener('change', () => { if (preference === 'system') apply(); });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) { preference = read(); apply(); }
  });
  // interactive 阶段已解析控件，不必等待目录模块下载完成。
  document.addEventListener('readystatechange', () => {
    syncControls();
    // 首次应用偏好直接显示，页面就绪后的切换才播放过渡。
    root.dataset.themeReady = 'true';
  });
  // 提前委托事件，使控件在其余脚本仍加载时也能操作。
  document.addEventListener('change', event => {
    if (event.target?.name !== 'theme' || event.target.type !== 'radio') return;
    preference = normalize(event.target.value);
    try {
      if (preference === 'system') localStorage.removeItem(key);
      else localStorage.setItem(key, preference);
    } catch { /* 存储不可用时仍可在当前页面切换。 */ }
    apply();
  });
})();
