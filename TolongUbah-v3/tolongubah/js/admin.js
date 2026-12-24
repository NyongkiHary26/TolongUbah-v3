Object.assign(EN, { 'Log Aktivitas': 'Activity log', 'Ekspor PDF': 'Export PDF', 'Waktu': 'Time', 'Aksi': 'Action', 'Pengguna': 'User', 'Saran masuk': 'Feedback received' });

async function openAdmin() {
  const count = action => db.from('activity').select('*', { count: 'exact', head: true }).eq('action', action);
  const [visits, runs, downloads, logs, notes] = await Promise.all([
    count('visit'), count('run'), count('download'),
    db.from('activity').select('*').order('id', { ascending: false }).limit(500),
    db.from('feedback').select('*').order('id', { ascending: false }).limit(100)
  ]);
  const failed = [visits, runs, downloads, logs, notes].find(r => r.error);
  if (failed) return modal('Log Aktivitas', el('p', { textContent: failed.error.message }));
  const summary = `Kunjungan: ${visits.count}   Proses: ${runs.count}   Unduhan: ${downloads.count}`;
  const when = r => new Date(r.at).toLocaleString('id-ID');
  const rows = logs.data.map(r => [when(r), r.action, r.tool || '-', r.status || '-', r.user_id ? r.user_id.slice(0, 8) : 'tamu']);
  const head = ['Waktu', 'Aksi', 'Alat', 'Status', 'Pengguna'];
  const tr_ = (cells, tag) => el('tr', {}, ...cells.map(textContent => el(tag, { textContent })));
  const feedback = notes.data.map(n => `${when(n)} · ${n.kind} · ${n.contact || 'tanpa kontak'}\n${n.message}`);
  modal('Log Aktivitas', el('p', { textContent: summary }),
    el('button', { className: 'primary', textContent: 'Ekspor PDF', onclick: () => exportLog(summary, head, rows) }),
    el('div', { className: 'scroll' }, el('table', {}, tr_(head, 'th'), ...rows.map(r => tr_(r, 'td')))),
    el('h3', { textContent: 'Saran masuk' }), ...feedback.map(textContent => el('p', { textContent, style: 'white-space:pre-wrap' })));
}

async function exportLog(summary, head, rows) {
  await load('edit');
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont('Helvetica'), bold = await doc.embedFont('Helvetica-Bold');
  const cols = [40, 170, 245, 365, 455];
  let page, y = 0;
  const line = (cells, f = font, size = 9) => cells.forEach((c, i) => page.drawText(String(c).replace(/[^\x20-\x7E]/g, '?').slice(0, 24), { x: cols[i], y, size, font: f }));
  const newPage = () => {
    page = doc.addPage([595, 842]);
    page.drawText('TolongUbah: Laporan Log Aktivitas', { x: 40, y: 800, size: 15, font: bold });
    page.drawText(`Dibuat ${new Date().toLocaleString('id-ID').replace(/[^\x20-\x7E]/g, ' ')}`, { x: 40, y: 784, size: 9, font });
    page.drawText(summary, { x: 40, y: 768, size: 10, font });
    y = 742; line(head, bold); y -= 18;
  };
  newPage();
  for (const r of rows) { if (y < 50) newPage(); line(r); y -= 15; }
  doc.getPages().forEach((p, i, all) => p.drawText(`Halaman ${i + 1} / ${all.length}`, { x: 500, y: 28, size: 8, font }));
  await download('log-aktivitas.pdf', new Blob([await doc.save()], { type: 'application/pdf' }));
}

// Menu dan pencatatan kunjungan
const openBtn = el('button', { textContent: 'Masuk', onclick: openAuth });
$('langBtn').before(openBtn);
$('nav').append(el('button', { textContent: 'Saran / Masukan', onclick: () => { closeMenu(); openFeedback(); } }));
ready.then(async () => {
  if (!db) return;
  if (!sessionStorage.getItem('tu-visit')) { sessionStorage.setItem('tu-visit', '1'); track('visit'); }
  if (!user) return;
  openBtn.textContent = 'Keluar';
  // Tombol hanya kemudahan tampilan, hak baca tetap ditentukan RLS di database
  if ((await db.rpc('is_admin')).data) $('nav').append(el('button', { textContent: 'Log Aktivitas', onclick: () => { closeMenu(); openAdmin(); } }));
});
