function paint() {
  document.documentElement.lang = lang;
  $('langBtn').textContent = lang.toUpperCase();
  $('themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾';
  $('soundBtn').textContent = muted ? '🔇' : '🔊';
  $('soundBtn').setAttribute('aria-pressed', !muted);
}
$('langBtn').onclick = () => { lang = lang === 'id' ? 'en' : 'id'; store.set('tu-lang', lang); paint(); translateDom(document.body); };
$('themeBtn').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next; store.set('tu-theme', next); paint();
};
$('soundBtn').onclick = () => { muted = !muted; store.set('tu-mute', muted ? '1' : '0'); paint(); sfx('done'); };

if (CONFIG.photo) $('photo').replaceWith(el('img', {
  id: 'photo',
  className: 'photo',
  src: CONFIG.photo,
  alt: 'Foto pengembang',
  style: 'width:125px;height:150px;border-radius:16px;object-fit:cover;object-position:center 22%;border:none;'
}));


const ICONS = {
  WhatsApp: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.82 14.17c-.24.68-1.41 1.3-1.95 1.38-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.31.4-.45.53-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.65-.07.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.08.13.08.74-.16 1.42z"/></svg>',
  Email: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
  Instagram: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>',
  Facebook: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>',
  GitHub: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"/></svg>'
};

const LINKS = [
  ['WhatsApp', CONFIG.whatsapp && 'https://' + 'wa.me/' + CONFIG.whatsapp],
  ['Email', CONFIG.email && 'mailto:' + CONFIG.email],
  ['Instagram', CONFIG.instagram],
  ['Facebook', CONFIG.facebook],
  ['GitHub', CONFIG.github]
];

$('contacts').append(...LINKS.map(([name, href]) => {
  const iconStyle = 'display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;';
  return href
    ? el('a', { innerHTML: ICONS[name], href, target: '_blank', rel: 'noopener noreferrer', title: name, 'aria-label': name, style: iconStyle })
    : el('button', { innerHTML: ICONS[name], disabled: true, title: name + ' (belum diisi)', 'aria-label': name, style: iconStyle });
}));

paint();
translateDom(document.body);
