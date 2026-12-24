'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/', NPM = 'https://cdn.jsdelivr.net/npm/';
const LIB = {
  pdf: CDN + 'pdf.js/3.11.174/pdf.min.js',
  mammoth: CDN + 'mammoth/1.8.0/mammoth.browser.min.js',
  xlsx: 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
  zip: CDN + 'jszip/3.10.1/jszip.min.js',
  edit: NPM + '@cantoo/pdf-lib@2.11.1/dist/pdf-lib.min.js',
  canvas: CDN + 'html2canvas/1.4.1/html2canvas.min.js',
  pptx: NPM + 'pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
};
const loaded = {};
const load = key => loaded[key] ??= new Promise((ok, fail) => {
  const s = el('script', { src: LIB[key], onload: ok });
  s.onerror = () => { delete loaded[key]; s.remove(); fail(new Error('Pustaka gagal dimuat. Periksa internet lalu coba lagi.')); };
  document.head.append(s);
});
