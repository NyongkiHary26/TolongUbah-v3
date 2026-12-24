const table = rows => {
  if (!rows.length) return '';
  const width = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const line = r => '| ' + Array.from({ length: width }, (_, i) =>
    String(r[i] ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ')).join(' | ') + ' |';
  return [line(rows[0]), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n');
};

function htmlToMd(node) {
  if (node.nodeType === 3) return node.textContent;
  const tag = node.nodeName;
  if (tag === 'TABLE') return '\n\n' + table([...node.rows].map(r => [...r.cells].map(c => c.textContent.trim()))) + '\n\n';
  const inner = [...node.childNodes].map(htmlToMd).join('');
  if (/^H[1-6]$/.test(tag)) return `\n\n${'#'.repeat(+tag[1])} ${inner}\n\n`;
  if (tag === 'LI') return `\n${node.parentNode.nodeName === 'OL' ? '1.' : '-'} ${inner.trim().replace(/\n/g, '\n  ')}`;
  if (tag === 'P') return `\n\n${inner}\n\n`;
  if (tag === 'BR') return '\n';
  if (tag === 'STRONG' && inner.trim()) return `**${inner}**`;
  if (tag === 'EM' && inner.trim()) return `*${inner}*`;
  if (tag === 'A' && node.getAttribute('href')) return `[${inner}](${node.getAttribute('href')})`;
  return tag === 'UL' || tag === 'OL' ? `\n${inner}\n` : inner;
}

async function fromPdf(file, opt, progress) {
  await load('pdf');
  pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/3.11.174/pdf.worker.min.js';
  // isEvalSupported:false menutup celah eksekusi skrip pada pdf.js 3.x (CVE-2024-4367)
  const doc = await pdfjsLib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const m = opt.range.match(/^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/);
  if (opt.range.trim() && !m) throw new Error('Rentang halaman tidak valid. Contoh: 1-5.');
  const first = m ? +m[1] : 1, last = m ? Math.min(+(m[2] || m[1]), doc.numPages) : doc.numPages;
  if (first < 1 || first > last) throw new Error(`Rentang di luar dokumen (${doc.numPages} halaman).`);
  const pages = [];
  for (let n = first; n <= last; n++) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    const sizes = items.filter(i => i.str.trim()).map(i => i.height).sort((a, b) => a - b);
    const body = sizes[sizes.length >> 1] || 0;
    let text = '', line = '', size = 0;
    const flush = () => {
      if (line.trim()) text += (size > body * 1.25 ? '## ' : '') + line.trim() + '\n';
      line = ''; size = 0;
    };
    for (const i of items) {
      line += i.str; size = Math.max(size, i.height);
      if (i.hasEOL) flush();
    }
    flush();
    if (text) pages.push(text);
    progress((n - first + 1) / (last - first + 1));
  }
  if (!pages.length) throw new Error('Tidak ada teks. PDF ini kemungkinan hasil pindaian dan butuh OCR.');
  return pages.join('\n---\n\n');
}

async function fromWord(file) {
  await load('mammoth');
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() },
    { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) });
  return htmlToMd(new DOMParser().parseFromString(value, 'text/html').body).replace(/\n{3,}/g, '\n\n').trim();
}

async function fromSheet(file) {
  await load('xlsx');
  const csv = /\.csv$/i.test(file.name);
  const wb = XLSX.read(csv ? await file.text() : await file.arrayBuffer(), { type: csv ? 'string' : 'array', raw: csv });
  return wb.SheetNames.map(name => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '', blankrows: false });
    return (csv ? '' : `## ${name}\n\n`) + table(rows);
  }).join('\n\n');
}

async function fromSlides(file) {
  await load('zip');
  const zip = await JSZip.loadAsync(file);
  const num = p => +p.match(/(\d+)\.xml$/)[1];
  const slides = Object.keys(zip.files).filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a, b) => num(a) - num(b));
  if (!slides.length) throw new Error('Slide tidak ditemukan. Pastikan berkas berformat .pptx.');
  const out = await Promise.all(slides.map(async (path, i) => {
    const xml = new DOMParser().parseFromString(await zip.file(path).async('string'), 'application/xml');
    const paras = [...xml.getElementsByTagName('a:p')]
      .map(p => [...p.getElementsByTagName('a:t')].map(t => t.textContent).join('')).filter(Boolean);
    return `## Slide ${i + 1}\n\n${paras.map(p => '- ' + p).join('\n')}`;
  }));
  return out.join('\n\n');
}

