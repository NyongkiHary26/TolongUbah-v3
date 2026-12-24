LIB.supa = NPM + '@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
Object.assign(EN, {
  'Masuk': 'Sign in', 'Keluar': 'Sign out', 'Masuk atau daftar': 'Sign in or sign up', 'Daftar': 'Sign up', 'Lanjut dengan Google': 'Continue with Google',
  'Email': 'Email', 'Nomor HP (opsional, saat daftar)': 'Phone (optional, on sign up)', 'Tutup': 'Close',
  'Backend belum dikonfigurasi. Isi js/config.js.': 'Backend not configured. Fill in js/config.js.',
  'Cek email Anda untuk verifikasi.': 'Check your email to verify.', 'Berhasil masuk.': 'Signed in.',
  'Selesaikan verifikasi CAPTCHA terlebih dahulu.': 'Please complete the CAPTCHA verification first.'
});
let db = null, user = null;
const ready = (async () => {
  if (!CONFIG.supabaseUrl || !CONFIG.supabaseKey) return;
  await load('supa');
  db = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, { auth: { flowType: 'pkce' } });
  user = (await db.auth.getSession()).data.session?.user || null;
})().catch(() => {});

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const host = 'challenges.' + 'cloudflare.com';
    const url = 'https://' + host + '/turnstile/v0/api.js?render=explicit';
    const existing = document.querySelector('script[src*="turnstile/v0/api.js"]');
    if (existing) {
      const check = setInterval(() => {
        if (window.turnstile) { clearInterval(check); resolve(); }
      }, 100);
      return;
    }
    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Gagal memuat Cloudflare Turnstile'));
    document.head.appendChild(s);
  });
}

async function track(action, tool = null, status = null) {
  await ready;
  if (db) await db.from('activity').insert({ action, tool, status });
}

function modal(title, ...kids) {
  const box = el('dialog', { className: 'modal' }, el('h2', { textContent: title }), ...kids,
    el('button', { textContent: 'Tutup', onclick: () => box.close() }));
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
  return box;
}
const labeled = (label, input) => el('label', { className: 'opt' }, label, input);
const offline = () => modal('Masuk atau daftar', el('p', { textContent: 'Backend belum dikonfigurasi. Isi js/config.js.' }));

async function openAuth() {
  await ready;
  if (!db) return offline();
  if (user) return modal(user.email, el('button', { textContent: 'Keluar', onclick: async () => { await db.auth.signOut(); location.reload(); } }));
  const email = el('input', { type: 'text', autocomplete: 'email', inputMode: 'email' });
  const password = el('input', { type: 'password', autocomplete: 'current-password' });
  const phone = el('input', { type: 'text', inputMode: 'tel', autocomplete: 'tel' });
  const note = el('p', { role: 'status' });
  const captchaBox = el('div', { style: 'margin: 10px 0; min-height: 65px;' });
  let captchaToken = '', widgetId = null;

  const submit = async signUp => {
    if (CONFIG.turnstileSiteKey && !captchaToken) {
      return note.textContent = 'Selesaikan verifikasi CAPTCHA terlebih dahulu.';
    }
    note.textContent = 'Memproses...';
    try {
      const cred = { email: email.value.trim(), password: password.value };
      const redirect = location.origin + location.pathname;
      const { data, error } = signUp
        ? await db.auth.signUp({ ...cred, options: { emailRedirectTo: redirect, captchaToken, data: { phone: phone.value.trim() } } })
        : await db.auth.signInWithPassword({ ...cred, options: { captchaToken } });
      if (error) {
        if (window.turnstile && widgetId !== null) {
          window.turnstile.reset(widgetId);
          captchaToken = '';
        }
        return note.textContent = error.message;
      }
      if (!data.session) return note.textContent = 'Cek email Anda untuk verifikasi.';
      user = data.user;
      track('login').catch(() => {});
      location.reload();
    } catch (err) {
      note.textContent = 'Terjadi kesalahan: ' + (err.message || err);
    }
  };

  const googleIcon = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  const googleBtn = el('button', {
    style: 'display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;',
    innerHTML: googleIcon + '<span>Lanjut dengan Google</span>',
    onclick: () => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
  });

  modal('Masuk atau daftar',
    googleBtn,
    labeled('Email', email), labeled('Kata sandi', password), labeled('Nomor HP (opsional, saat daftar)', phone),
    captchaBox, note,
    el('div', { className: 'row' }, el('button', { className: 'primary', textContent: 'Masuk', onclick: () => submit(false) }), el('button', { textContent: 'Daftar', onclick: () => submit(true) })));

  if (CONFIG.turnstileSiteKey) {
    try {
      await loadTurnstile();
      widgetId = window.turnstile.render(captchaBox, {
        sitekey: CONFIG.turnstileSiteKey,
        callback: token => { captchaToken = token; note.textContent = ''; },
        'expired-callback': () => { captchaToken = ''; }
      });
    } catch (e) {
      note.textContent = e.message;
    }
  }
}
