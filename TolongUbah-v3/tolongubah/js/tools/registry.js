const single = (suffix, op) => async ([f], o) => { const d = await editable(f); op(d, o); return [await saved(d, `${base(f)}-${suffix}.pdf`)]; };
const range = { k: 'pages', label: 'Halaman', value: '', hint: 'Semua, atau 1-3,5' };
const angle = { k: 'angle', label: 'Sudut', choices: ['90', '180', '270'] };
const mark = { k: 'text', label: 'Teks tanda air', value: 'RAHASIA' };
const margin = { k: 'margin', label: 'Potong tiap sisi (pt)', value: '36', type: 'number' };
const secret = { k: 'password', label: 'Kata sandi', type: 'password' };
const place = [{ k: 'page', label: 'Halaman ke', value: '1', type: 'number' }, { k: 'x', label: 'Jarak dari kiri (pt)', value: '72', type: 'number' }, { k: 'y', label: 'Jarak dari bawah (pt)', value: '72', type: 'number' }];
const onPage = (doc, o) => { const p = doc.getPages()[o.page - 1]; if (!p) throw new Error('Nomor halaman tidak ada.'); return p; };

const TOOLS = [];
const add = (id, cat, tag, name, desc, accept, run, opts = [], multi = false) => TOOLS.push({ id, cat, tag, name, desc, accept, run, opts, multi });

add('pdf2word', 'Konversi', 'DOC', 'PDF ke Word', 'Teks per baris ke .docx. Gambar dan tata letak tidak ikut.', 'pdf', toWord);
add('word2pdf', 'Konversi', 'PDF', 'Word ke PDF', 'Isi .docx dirender ulang ke A4. Tata letak bisa berbeda.', 'docx', async ([f]) => {
  await load('mammoth');
  return [await htmlToPdf((await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() })).value, base(f) + '.pdf')];
});
add('transcribe', 'Audio', 'TXT', 'Transkrip audio/video', 'Whisper di browser. Berkas panjang butuh waktu dan memori.', AUDIO, transcribe, [{ k: 'lang', label: 'Bahasa', choices: ['Indonesia', 'Inggris'] }, { k: 'model', label: 'Model', choices: ['tiny', 'base'] }, { k: 'stamp', label: 'Sertakan waktu', type: 'checkbox' }]);
add('mic', 'Audio', 'MIC', 'Rekam langsung', 'Dikte lewat mikrofon.', '', null);
add('doc2md', 'AI & Teks', 'MD', 'Dokumen ke .md', 'PDF, Word, Excel, CSV, PPT, HTML, atau TXT.', 'pdf docx xlsx xls csv pptx html txt', async files => {
  const results = [];
  for (const f of files) results.push(out(base(f) + '.md', await toMd(f)));
  return results;
}, [], true);

add('merge', 'Atur', 'JOIN', 'Gabungkan PDF', 'Urutan mengikuti urutan berkas dipilih.', 'pdf', async files => {
  await load('edit');
  const all = await PDFLib.PDFDocument.create();
  for (const f of files) { const d = await editable(f); await copyInto(all, d, d.getPageIndices()); }
  return [await saved(all, 'gabungan.pdf')];
}, [], true);
add('split', 'Atur', 'CUT', 'Pisahkan PDF', 'Isi halaman untuk diambil, kosongkan untuk memecah semua.', 'pdf', async ([f], o) => {
  const src = await editable(f), list = pageList(o.pages, src.getPageCount()), results = [];
  for (const group of o.pages.trim() ? [list] : list.map(i => [i])) {
    const d = await PDFLib.PDFDocument.create();
    await copyInto(d, src, group);
    results.push(await saved(d, `${base(f)}-${o.pages.trim() ? 'pilihan' : 'hal-' + (group[0] + 1)}.pdf`));
  }
  return results;
}, [range]);

add('compress', 'Optimalkan', 'ZIP', 'Kompres PDF', 'Halaman menjadi gambar, teks tidak bisa diseleksi lagi.', 'pdf', async ([f]) => {
  const bytes = await (await imagePdf(await renderPages(f, 1.3))).save();
  if (bytes.length >= f.size) throw new Error('Hasil tidak lebih kecil. Berkas asli sudah efisien.');
  $('msg').textContent = `Ukuran turun ${Math.round((1 - bytes.length / f.size) * 100)}%.`;
  return [out(base(f) + '-kecil.pdf', bytes)];
});
add('repair', 'Optimalkan', 'FIX', 'Perbaiki PDF', 'Susun ulang berkas yang rusak ringan.', 'pdf', async ([f]) => {
  try { const d = await editable(f); return [await saved(d, base(f) + '-perbaikan.pdf')]; }
  catch { return [await saved(await imagePdf(await renderPages(f, 1.5)), base(f) + '-perbaikan.pdf')]; }
});

add('pdf2ppt', 'Konversi', 'PPT', 'PDF ke PowerPoint', 'Satu halaman menjadi satu slide gambar.', 'pdf', async ([f]) => {
  const pages = await renderPages(f, 1.6);
  await load('pptx');
  const deck = new PptxGenJS(), W = pages[0].w / 72, H = pages[0].h / 72;
  deck.defineLayout({ name: 'P', width: W, height: H }); deck.layout = 'P';
  pages.forEach(p => deck.addSlide().addImage({ data: p.url, x: 0, y: 0, w: W, h: H }));
  return [out(base(f) + '.pptx', await deck.write({ outputType: 'blob' }))];
});
add('pdf2excel', 'Konversi', 'XLS', 'PDF ke Excel', 'Kolom ditebak dari jarak teks, periksa hasilnya.', 'pdf', async ([f]) => {
  const pages = await textLines(f);
  await load('xlsx');
  const wb = XLSX.utils.book_new();
  pages.forEach((p, n) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(p.map(row => {
    const cells = []; let end = -99;
    for (const i of row) {
      if (i.transform[4] - end > 12) cells.push(i.str); else cells[cells.length - 1] += ' ' + i.str;
      end = i.transform[4] + i.width;
    }
    return cells;
  })), 'Hal ' + (n + 1)));
  return [out(base(f) + '.xlsx', new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })]))];
});
add('excel2pdf', 'Konversi', 'PDF', 'Excel ke PDF', 'Tabel tiap sheet dirender ke A4.', 'xlsx xls csv', async ([f]) => {
  await load('xlsx');
  const wb = XLSX.read(await f.arrayBuffer());
  return [await htmlToPdf(wb.SheetNames.map(n => `<h2>${esc(n)}</h2>` + XLSX.utils.sheet_to_html(wb.Sheets[n])).join(''), base(f) + '.pdf')];
});
add('ppt2pdf', 'Konversi', 'PDF', 'PowerPoint ke PDF', 'Hanya teks slide, tanpa desain dan gambar.', 'pptx', async ([f]) => [await htmlToPdf(`<pre style="white-space:pre-wrap;font-family:sans-serif">${esc(await fromSlides(f))}</pre>`, base(f) + '.pdf')]);
add('pdf2jpg', 'Konversi', 'JPG', 'PDF ke JPG', 'Tiap halaman menjadi gambar.', 'pdf', async ([f]) => (await renderPages(f, 2)).map((p, i) => out(`${base(f)}-${i + 1}.jpg`, Uint8Array.from(atob(p.url.split(',')[1]), c => c.charCodeAt(0)))));
add('jpg2pdf', 'Konversi', 'PDF', 'JPG ke PDF', 'Satu gambar per halaman, menerima JPG dan PNG.', 'jpg jpeg png', async files => {
  await load('edit');
  const doc = await PDFLib.PDFDocument.create();
  for (const f of files) {
    const img = await doc[ext(f) === 'png' ? 'embedPng' : 'embedJpg'](await f.arrayBuffer());
    doc.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0 });
  }
  return [await saved(doc, 'gambar.pdf')];
}, [], true);
add('html2pdf', 'Konversi', 'PDF', 'HTML ke PDF', 'Berkas .html tanpa skrip dan aset luar.', 'html htm', async ([f]) => [await htmlToPdf(await f.text(), base(f) + '.pdf')]);
add('pdfa', 'Konversi', 'PDF/A', 'PDF ke PDF/A', 'Belum tersedia: butuh mesin validasi di server.', '', null);

add('edit', 'Edit', 'ABC', 'Edit PDF', 'Tambahkan teks baru di halaman. Teks lama tidak diubah.', 'pdf', single('edit', (d, o) => onPage(d, o).drawText(o.text, { x: +o.x, y: +o.y, size: 13 })), [{ k: 'text', label: 'Teks', value: '' }, ...place]);
add('watermark', 'Edit', 'WM', 'Tanda air', 'Teks miring di semua halaman.', 'pdf', single('tanda-air', OPS.watermark), [mark]);
add('rotate', 'Edit', 'ROT', 'Putar PDF', 'Putar semua halaman.', 'pdf', single('putar', OPS.rotate), [angle]);
add('numbers', 'Edit', '123', 'Nomor halaman', 'Nomor di bagian bawah.', 'pdf', single('nomor', OPS.numbers));
add('crop', 'Edit', 'CROP', 'Potong PDF', 'Pangkas margin semua halaman.', 'pdf', single('potong', OPS.crop), [margin]);
add('forms', 'Edit', 'FORM', 'Formulir PDF', 'Isi kolom formulir yang ada.', 'pdf', async ([f]) => {
  const d = await editable(f), form = d.getForm();
  document.querySelectorAll('[data-field]').forEach(n => {
    const field = form.getField(n.dataset.field);
    if (n.type === 'checkbox') field[n.checked ? 'check' : 'uncheck']();
    else if (n.value) field[field.setText ? 'setText' : 'select'](n.value);
  });
  return [await saved(d, base(f) + '-terisi.pdf')];
});

add('sign', 'Keamanan', 'TTD', 'Tanda tangani PDF', 'Gambar tanda tangan. Ini bukan sertifikat digital.', 'pdf', async ([f], o) => {
  const d = await editable(f), pad = document.querySelector('.pad');
  if (!pad.dataset.used) throw new Error('Gambar tanda tangan dulu di kotak.');
  onPage(d, o).drawImage(await d.embedPng(pad.toDataURL()), { x: +o.x, y: +o.y, width: 160, height: 60 });
  return [await saved(d, base(f) + '-ttd.pdf')];
}, place);
add('unlock', 'Keamanan', 'OPEN', 'Buka PDF terkunci', 'Perlu sandi yang Anda ketahui. Hasil berupa gambar.', 'pdf', async ([f], o) => [await saved(await imagePdf(await renderPages(f, 1.8, o.password)), base(f) + '-terbuka.pdf')], [secret]);
const lock = (d, o) => { if (!o.password) throw new Error('Isi kata sandi.'); d.encrypt({ userPassword: o.password, ownerPassword: o.password }); };
add('protect', 'Keamanan', 'LOCK', 'Proteksi PDF', 'Kunci dengan kata sandi.', 'pdf', single('terkunci', lock), [secret]);
add('compare', 'Keamanan', 'A|B', 'Bandingkan PDF', 'Pilih dua PDF. Membandingkan baris teks.', 'pdf', async files => {
  if (files.length !== 2) throw new Error('Pilih tepat dua PDF.');
  const [a, b] = await Promise.all(files.map(async f => (await textLines(f)).flat().map(r => r.map(i => i.str).join(' '))));
  const only = (x, y) => x.filter(l => !y.includes(l)).join('\n') || '(tidak ada)';
  return [out('perbandingan.txt', `Hanya di ${files[0].name}:\n${only(a, b)}\n\nHanya di ${files[1].name}:\n${only(b, a)}`)];
}, [], true);

add('summary', 'AI & Teks', 'SUM', 'Perangkum dokumen', 'Memilih kalimat terpenting (ekstraktif, bukan AI generatif).', 'pdf docx txt md', summarize, [{ k: 'count', label: 'Jumlah kalimat', value: '7', type: 'number' }]);
add('translate', 'AI & Teks', 'A文', 'Terjemahkan PDF', 'Model Opus-MT di browser, hasil teks.', 'pdf docx txt md', translate, [{ k: 'dir', label: 'Arah', choices: ['Inggris ke Indonesia', 'Indonesia ke Inggris'] }]);

const STEPS = [['rotate', 'Putar', angle], ['crop', 'Potong', margin], ['watermark', 'Tanda air', mark], ['numbers', 'Nomor halaman'], ['lock', 'Proteksi', secret]];
add('flow', 'Alur Kerja', 'FLOW', 'Alur kerja kustom', 'Jalankan beberapa langkah sekaligus, berurutan dari atas.', 'pdf', async ([f]) => {
  const d = await editable(f), chosen = STEPS.filter(([id]) => $('use-' + id).checked);
  if (!chosen.length) throw new Error('Pilih minimal satu langkah.');
  for (const [id, , opt] of chosen) (id === 'lock' ? lock : OPS[id])(d, opt ? { [opt.k]: $('val-' + id).value } : {});
  return [await saved(d, base(f) + '-alur.pdf')];
});

const COLORS = { Atur: '#C2410C', Optimalkan: '#15803D', Konversi: '#1D4ED8', Edit: '#7E22CE', Keamanan: '#BE123C', 'AI & Teks': '#0F766E', Audio: '#4A5FE0', 'Alur Kerja': '#475569' };
const CATS = ['Dashboard', 'Audio', 'Konversi', 'Atur', 'Optimalkan', 'Edit', 'Keamanan', 'AI & Teks', 'Alur Kerja'];
