const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
};
document.documentElement.dataset.theme = store.get('tu-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
