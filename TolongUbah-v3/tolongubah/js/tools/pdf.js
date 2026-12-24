async function openPdf(file, password) {
  await load('pdf');
  pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/3.11.174/pdf.worker.min.js';
  return pdfjsLib.getDocument({ data: await file.arrayBuffer(), password, isEvalSupported: false }).promise;
}
async function editable(file) {
  await load('edit');
  return PDFLib.PDFDocument.load(await file.arrayBuffer());
}
const saved = async (doc, name) => out(name, await doc.save());

async function renderPages(file, scale, password) {
  const src = await openPdf(file, password), pages = [];
  for (let n = 1; n <= src.numPages; n++) {
    const page = await src.getPage(n), view = page.getViewport({ scale }), size = page.getViewport({ scale: 1 });
    const c = el('canvas', { width: view.width, height: view.height });
    await page.render({ canvasContext: c.getContext('2d'), viewport: view }).promise;
    pages.push({ url: c.toDataURL('image/jpeg', .78), w: size.width, h: size.height });
    step(n / src.numPages);
  }
  return pages;
}
async function imagePdf(pages) {
  await load('edit');
  const doc = await PDFLib.PDFDocument.create();
  for (const p of pages) doc.addPage([p.w, p.h]).drawImage(await doc.embedJpg(p.url), { x: 0, y: 0, width: p.w, height: p.h });
  return doc;
}

function pageList(text, total) {
  const set = [];
  for (const part of (text.trim() || `1-${total}`).split(',')) {
    const m = part.trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!m || +m[1] < 1 || +(m[2] || m[1]) > total || +m[1] > +(m[2] || m[1])) throw new Error(`Halaman tidak valid. Dokumen punya ${total} halaman.`);
    for (let n = +m[1]; n <= +(m[2] || m[1]); n++) set.push(n - 1);
  }
  return set;
}
async function copyInto(target, source, indices) {
  (await target.copyPages(source, indices)).forEach(p => target.addPage(p));
}

// Operasi di tempat pada dokumen pdf-lib, dipakai alat tunggal dan alur kerja
const OPS = {
  rotate: (doc, o) => doc.getPages().forEach(p => p.setRotation(PDFLib.degrees((p.getRotation().angle + +o.angle) % 360))),
  watermark: (doc, o) => doc.getPages().forEach(p => {
    const { width, height } = p.getSize();
    p.drawText(o.text, { x: width * .15, y: height * .3, size: width / 12, rotate: PDFLib.degrees(40), opacity: .22 });
  }),
  numbers: doc => doc.getPages().forEach((p, i, all) => p.drawText(`${i + 1} / ${all.length}`, { x: p.getWidth() / 2 - 14, y: 24, size: 11 })),
  crop: (doc, o) => doc.getPages().forEach(p => {
    const b = p.getCropBox(), m = +o.margin;
    if (m < 0 || m * 2 >= Math.min(b.width, b.height)) throw new Error('Margin terlalu besar.');
    p.setCropBox(b.x + m, b.y + m, b.width - 2 * m, b.height - 2 * m);
  })
};

async function htmlToPdf(html, name) {
  await load('canvas');
  const frame = el('iframe', { sandbox: 'allow-same-origin', style: 'position:fixed;left:-9999px;width:794px;height:1123px' });
  const ready = new Promise(ok => frame.onload = ok);
  frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><style>body{font:14px/1.5 sans-serif;margin:48px;background:#fff;color:#000}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}img{max-width:100%}</style>${html}`;
  document.body.append(frame);
  try {
    await ready;
    const full = await html2canvas(frame.contentDocument.body, { scale: 1.5, windowWidth: 794 });
    const slice = Math.floor(full.width * 1.4142), pages = [];
    for (let y = 0; y < full.height; y += slice) {
      const c = el('canvas', { width: full.width, height: slice }), g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(full, 0, -y);
      pages.push({ url: c.toDataURL('image/jpeg', .85), w: 595, h: 842 });
    }
    return saved(await imagePdf(pages), name);
  } finally { frame.remove(); }
}

async function textLines(file) {
  const src = await openPdf(file), pages = [];
  for (let n = 1; n <= src.numPages; n++) {
    const { items } = await (await src.getPage(n)).getTextContent(), rows = new Map();
    for (const i of items.filter(i => i.str.trim())) {
      const y = Math.round(i.transform[5] / 4);
      rows.set(y, [...(rows.get(y) || []), i]);
    }
    pages.push([...rows].sort((a, b) => b[0] - a[0]).map(([, r]) => r.sort((a, b) => a.transform[4] - b.transform[4])));
    step(n / src.numPages);
  }
  if (!pages.flat().length) throw new Error('Tidak ada teks. PDF hasil pindaian membutuhkan OCR.');
  return pages;
}

async function toWord([f]) {
  const pages = await textLines(f);
  await load('zip');
  const body = pages.map(p => p.map(r => `<w:p><w:r><w:t xml:space="preserve">${esc(r.map(i => i.str).join(' '))}</w:t></w:r></w:p>`).join('')).join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  const zip = new JSZip(), pkg = 'http://schemas.openxmlformats.org/';
  zip.file('[Content_Types].xml', `<Types xmlns="${pkg}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file('_rels/.rels', `<Relationships xmlns="${pkg}package/2006/relationships"><Relationship Id="r1" Type="${pkg}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file('word/document.xml', `<w:document xmlns:w="${pkg}wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`);
  return [out(base(f) + '.docx', await zip.generateAsync({ type: 'blob' }))];
}

async function transcribe([f], o) {
  const code = { Indonesia: 'indonesian', Inggris: 'english' }[o.lang];
  const text = await fromAudio(f, { lang: code, model: 'Xenova/whisper-' + o.model, stamp: o.stamp }, (v, label) => {
    $('msg').textContent = label; step(v);
  });
  return [out(base(f) + '.txt', text)];
}

const toMd = async f => {
  if (!CONVERT[ext(f)]) throw new Error(`Format .${ext(f)} belum didukung.`);
  return CONVERT[ext(f)](f, { range: '' }, step);
};

function sentences(text) { return text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g)?.map(s => s.trim()).filter(Boolean) || []; }
async function summarize([f], o) {
  const list = sentences((await toMd(f)).replace(/[#*|]|---/g, ' ')), freq = {};
  const words = s => s.toLowerCase().match(/\p{L}{4,}/gu) || [];
  list.forEach(s => words(s).forEach(w => freq[w] = (freq[w] || 0) + 1));
  const score = s => words(s).reduce((t, w) => t + freq[w], 0) / Math.sqrt(words(s).length || 1);
  const keep = new Set([...list].sort((a, b) => score(b) - score(a)).slice(0, +o.count));
  return [out(base(f) + '-ringkasan.txt', list.filter(s => keep.has(s)).map(s => '- ' + s).join('\n'))];
}
async function translate([f], o) {
  const text = await toMd(f);
  $('msg').textContent = 'Memuat model terjemahan';
  const { pipeline, env } = await import(NPM + '@xenova/transformers@2.17.2');
  env.allowLocalModels = false;
  const run = await pipeline('translation', 'Xenova/opus-mt-' + (o.dir === 'Indonesia ke Inggris' ? 'id-en' : 'en-id'));
  const chunks = [''];
  for (const s of sentences(text)) {
    if ((chunks.at(-1) + s).length > 350) chunks.push('');
    chunks[chunks.length - 1] += s + ' ';
  }
  const result = [];
  for (const [i, c] of chunks.entries()) {
    result.push((await run(c))[0].translation_text);
    $('msg').textContent = 'Menerjemahkan'; step((i + 1) / chunks.length);
  }
  return [out(base(f) + '-terjemahan.txt', result.join('\n'))];
}

