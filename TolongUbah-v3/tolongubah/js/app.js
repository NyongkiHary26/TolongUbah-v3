let category = 'Dashboard', files = [], results = [], stopMic = () => {};

const reveal = new IntersectionObserver(list => list.forEach(x => {
  if (x.isIntersecting) { x.target.classList.remove('pre'); reveal.unobserve(x.target); }
}), { rootMargin: '0px 0px -40px' });

function card(t) {
  return el('button', { className: 'card', disabled: !t.run && t.id !== 'mic', onclick: () => location.hash = t.id },
    el('span', { className: 'ico', textContent: t.tag, style: `background:${COLORS[t.cat]}` }),
    el('strong', { textContent: t.name }), el('small', { textContent: t.desc }));
}
function catalog() {
  const q = $('search').value.trim().toLowerCase();
  const filtering = q || category !== 'Dashboard';
  $('hero').hidden = $('histBox').hidden = !!filtering;
  const section = (title, list) => list.length ? [el('h2', { textContent: title }), el('div', { className: 'grid' }, ...list.map(card))] : [];
  const match = TOOLS.filter(t => q ? `${t.name} ${t.desc} ${tr(t.name)} ${tr(t.desc)}`.toLowerCase().includes(q) : category === 'Dashboard' || t.cat === category);
  const quick = filtering ? [] : section('Akses cepat', ['pdf2word', 'word2pdf', 'transcribe', 'mic', 'doc2md'].map(id => TOOLS.find(t => t.id === id)));
  const groups = CATS.slice(1).flatMap(c => section(c, match.filter(t => t.cat === c)));
  $('catalog').replaceChildren(...quick, ...groups);
  $('catalog').querySelectorAll('.card').forEach(c => { c.classList.add('pre'); reveal.observe(c); });
  if (!match.length) $('catalog').append(el('p', { textContent: 'Tidak ada alat yang cocok. Coba kata lain.' }));
}

function field(o) {
  if (o.type === 'checkbox') return el('label', {}, el('input', { type: 'checkbox', checked: true, name: o.k }), ' ' + o.label);
  const input = o.choices ? el('select', { name: o.k }, ...o.choices.map(c => el('option', { value: c, textContent: c })))
    : el('input', { name: o.k, type: o.type || 'text', value: o.value || '', placeholder: o.hint || '' });
  return el('label', { className: 'opt' }, o.label, input);
}

function signaturePad() {
  const c = el('canvas', { className: 'pad', width: 320, height: 120, ariaLabel: 'Area gambar tanda tangan' }), g = c.getContext('2d');
  g.lineWidth = 2.5; g.lineCap = 'round';
  const at = e => [e.offsetX * c.width / c.clientWidth, e.offsetY * c.height / c.clientHeight];
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...at(e)); };
  c.onpointermove = e => { if (e.buttons) { g.lineTo(...at(e)); g.stroke(); c.dataset.used = 1; } };
  return el('div', { className: 'row' }, c, el('button', { textContent: 'Hapus gambar', onclick: () => { g.clearRect(0, 0, 320, 120); delete c.dataset.used; } }));
}

async function pick(tool, list) {
  const bad = list.find(f => !tool.accept.split(' ').includes(ext(f)));
  if (bad) return $('msg').textContent = `${bad.name} tidak didukung. Gunakan .${tool.accept.replace(/ /g, ', .')}.`;
  files = tool.multi ? list : list.slice(0, 1);
  $('picked').textContent = files.map(f => f.name).join(', ');
  if (files.length) sfx('done');
  $('run').disabled = !files.length; $('msg').textContent = '';
  if (tool.id !== 'forms' || !files.length) return;
  try {
    const inputs = (await editable(files[0])).getForm().getFields().flatMap(f => {
      const box = !!f.check;
      if (!box && !f.setText && !f.select) return [];
      const input = el('input', { type: box ? 'checkbox' : 'text' });
      input.dataset.field = f.getName();
      return [el('label', { className: 'opt' }, f.getName(), input)];
    });
    $('fields').replaceChildren(...inputs);
    if (!inputs.length) $('msg').textContent = 'PDF ini tidak punya kolom formulir.';
  } catch (e) { $('msg').textContent = e.message; }
}

const blobOf = r => r.data instanceof Blob ? r.data : new Blob([r.data]);
function download(name, blob) {
  const url = URL.createObjectURL(blob);
  el('a', { href: url, download: name }).click();
  sfx('download');
  track('download', location.hash.slice(1).slice(0, 40) || null);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function textBox(name, value) {
  const area = el('textarea', { value, ariaLabel: 'Hasil ' + name });
  const copy = el('button', { textContent: 'Salin', onclick: async () => {
    try { await navigator.clipboard.writeText(area.value); copy.textContent = 'Tersalin'; }
    catch { area.select(); copy.textContent = 'Tekan Ctrl+C'; }
  } });
  return el('div', {}, area, el('div', { className: 'row' }, copy, el('button', { className: 'primary', textContent: 'Unduh ' + name, onclick: () => download(name, new Blob([area.value], { type: 'text/plain;charset=utf-8' })) })));
}
function show() {
  const nodes = results.map(r => typeof r.data === 'string' ? textBox(r.name, r.data)
    : el('div', { className: 'row' }, el('button', { className: 'primary', textContent: 'Unduh ' + r.name, onclick: () => download(r.name, blobOf(r)) })));
  if (results.length > 1) nodes.unshift(el('button', { textContent: 'Unduh semua (.zip)', onclick: async () => {
    try {
      await load('zip');
      const zip = new JSZip();
      results.forEach((r, i) => zip.file(`${i + 1}-${r.name}`, r.data));
      download('hasil.zip', await zip.generateAsync({ type: 'blob' }));
    } catch (e) { $('msg').textContent = e.message; }
  } }));
  $('out').replaceChildren(...nodes);
}

const history_ = () => { try { return JSON.parse(localStorage.getItem('tu-log')) || []; } catch { return []; } };
function log(row) {
  const list = row ? [row, ...history_()].slice(0, 8) : [];
  try { localStorage.setItem('tu-log', JSON.stringify(list)); } catch {}
  renderLog(list);
}
function renderLog(list = history_()) {
  $('hist').replaceChildren(...(list.length ? list.map(r => el('tr', {}, ...r.map(textContent => el('td', { textContent }))))
    : [el('tr', {}, el('td', { colSpan: 3, textContent: 'Belum ada konversi. Pilih alat di atas untuk memulai.' }))]));
  $('wipe').hidden = !list.length;
}

async function run(tool, button) {
  const o = {};
  $('form').querySelectorAll('[name]').forEach(n => o[n.name] = n.type === 'checkbox' ? n.checked : n.value);
  const names = files.map(f => f.name).join(', ');
  step = v => { if (v == null) $('bar').removeAttribute('value'); else $('bar').value = v; };
  $('out').replaceChildren(); $('msg').textContent = 'Memproses'; step(null);
  $('bar').hidden = false; button.disabled = $('back').disabled = true;
  $('nav').inert = document.querySelector('.right').inert = true;

  const cancelBtn = el('button', {
    type: 'button',
    textContent: 'Batal',
    style: 'background:#e11d48;color:#fff;',
    onclick: () => {
      cancelBtn.disabled = true;
      cancelBtn.textContent = 'Membatalkan...';
      if (typeof cancelAudio === 'function') cancelAudio();
    }
  });
  button.parentElement.append(cancelBtn);

  let status = 'Selesai';
  try {
    results = await tool.run(files, o);
    if ($('msg').textContent === 'Memproses' || tool.id !== 'compress') $('msg').textContent = 'Selesai.';
    show();
  } catch (e) {
    status = e.message === 'Proses dibatalkan.' ? 'Dibatalkan' : 'Gagal';
    $('msg').textContent = /password/i.test(e.name + e.message) ? 'Kata sandi salah, atau PDF terkunci. Gunakan alat Buka PDF terkunci.'
      : /WinAnsi/.test(e.message) ? 'Font PDF bawaan hanya mendukung huruf Latin.' : e.message;
  } finally {
    cancelBtn.remove();
  }
  if (status === 'Selesai') sfx('done');
  log([names, tool.name, status]);
  track('run', tool.id, status);
  $('bar').hidden = true; button.disabled = $('back').disabled = false;
  $('nav').inert = document.querySelector('.right').inert = false;
}

function micView() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return $('form').append(el('p', { textContent: 'Browser ini tidak mendukung Web Speech API. Gunakan Chrome atau Edge.' }));
  const lang = el('select', { ariaLabel: 'Bahasa dikte' }, el('option', { value: 'id-ID', textContent: 'Indonesia' }), el('option', { value: 'en-US', textContent: 'Inggris' }));
  const box = textBox('rekaman.txt', ''), area = box.querySelector('textarea'), live = el('p');
  let rec, on = false;
  const button = el('button', { className: 'primary', textContent: 'Mulai rekam' });
  const stop = stopMic = () => { on = false; rec?.stop(); button.textContent = 'Mulai rekam'; lang.disabled = false; };
  button.onclick = () => {
    if (on) return stop();
    rec = new SR(); Object.assign(rec, { lang: lang.value, continuous: true, interimResults: true });
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) area.value += t.trim() + ' '; else interim += t;
      }
      live.textContent = interim;
    };
    rec.onerror = e => { if (e.error !== 'no-speech') { $('msg').textContent = 'Mikrofon gagal: ' + e.error + '. Periksa izin dan internet.'; stop(); } };
    rec.onend = () => { if (on) rec.start(); };
    on = true; rec.start(); button.textContent = 'Berhenti'; lang.disabled = true;
  };
  $('form').append(el('div', { className: 'row' }, lang, button), el('p', { textContent: 'Catatan: Chrome mengirim suara ke server Google untuk mengenalinya.' }), live, box);
}

function route() {
  stopMic();
  const tool = TOOLS.find(t => t.id === location.hash.slice(1) && (t.run || t.id === 'mic'));
  const about = location.hash === '#tentang';
  $('home').hidden = !!tool || about; $('work').hidden = !tool; $('about').hidden = !about; $('search').hidden = !!tool || about;
  closeMenu(); document.querySelector('main').scrollTo({ top: 0 }); scrollTo({ top: 0 });
  $('form').replaceChildren(); $('out').replaceChildren(); $('msg').textContent = ''; files = [];
  $('aboutNav').toggleAttribute('aria-current', about);
  if (about) return $('about').querySelector('h2').focus();
  if (!tool) return catalog();
  track('open', tool.id);
  $('title').textContent = tool.name; $('desc').textContent = tool.desc;
  $('title').textContent = tool.name; $('desc').textContent = tool.desc; $('title').focus();
if (tool.id === 'mic') return micView();
const input = el('input', { type: 'file', multiple: tool.multi, accept: '.' + tool.accept.replace(/ /g, ',.') });
const drop = el('label', { className: 'drop' }, el('strong', { textContent: 'Seret berkas ke sini atau klik untuk memilih' }), el('p', { textContent: '.' + tool.accept.replace(/ /g, ' .') }), input, el('p', { id: 'picked' }));
input.onchange = () => pick(tool, [...input.files]);
drop.ondragover = () => drop.classList.add('over');
drop.ondragleave = e => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('over'); };
drop.ondrop = e => { drop.classList.remove('over'); if (!$('bar').hidden) return; pick(tool, [...e.dataTransfer.files]); };
const button = el('button', { id: 'run', className: 'primary', disabled: true, textContent: tool.name });
button.onclick = () => run(tool, button);
$('form').append(drop, el('div', { className: 'row' }, ...tool.opts.map(field)), el('div', { id: 'fields', className: 'row' }));
if (tool.id === 'sign') $('form').append(signaturePad());
if (tool.id === 'flow') STEPS.forEach(([id, label, opt]) => {
const value = opt && field(opt).querySelector('input,select');
if (value) { value.id = 'val-' + id; value.ariaLabel = opt.label; }
$('form').append(el('div', { className: 'row' }, el('label', {}, el('input', { type: 'checkbox', id: 'use-' + id }), ' ' + label), ...(value ? [value] : [])));
});
$('form').append(el('div', { className: 'row' }, button));
}
$('nav').append(...CATS.map(c => el('button', { textContent: c, onclick: () => {
category = c; $('search').value = '';
document.querySelectorAll('nav button').forEach(b => b.toggleAttribute('aria-current', false));
[...$('nav').children][CATS.indexOf(c)].setAttribute('aria-current', 'page');
closeMenu(); location.hash ? location.hash = '' : catalog();
} })));
$('nav').firstChild.setAttribute('aria-current', 'page');
$('nav').append(el('button', { id: 'aboutNav', textContent: 'Tentang / About', onclick: () => {
document.querySelectorAll('nav button').forEach(b => b.removeAttribute('aria-current'));
location.hash = 'tentang'; closeMenu();
} }));
function closeMenu() { $('side').classList.remove('open'); $('menu').setAttribute('aria-expanded', 'false'); }
$('menu').onclick = () => $('menu').setAttribute('aria-expanded', $('side').classList.toggle('open'));
const compact = () => {
const y = Math.max(scrollY, document.querySelector('main').scrollTop);
if (y > 220) document.body.classList.add('compact');
else if (y < 40) document.body.classList.remove('compact');
};
[window, document.querySelector('main')].forEach(n => n.addEventListener('scroll', compact, { passive: true }));
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => location.hash = b.dataset.go);
$('search').oninput = catalog;
$('back').onclick = () => location.hash = '';
$('wipe').onclick = () => log(null);
['dragover', 'drop'].forEach(t => addEventListener(t, e => e.preventDefault()));
addEventListener('hashchange', route);
renderLog(); route();