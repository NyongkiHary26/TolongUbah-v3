const workerCode = `
import { pipeline, env } from 'https://jsdelivr.net';
env.allowLocalModels = false;
if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.numThreads = Math.min(4, navigator.hardwareConcurrency || 2);
}
let run, current;
onmessage = async ({ data }) => {
  try {
    if (current !== data.model) {
      run = await pipeline('automatic-speech-recognition', data.model, {
        quantized: true,
        progress_callback: p => p.status === 'progress' && postMessage({ load: p.progress / 100 })
      });
      current = data.model;
    }
    postMessage({ working: true });
    let partial = '';
    const res = await run(data.audio, {
      language: data.lang,
      task: 'transcribe',
      return_timestamps: true,
      chunk_length_s: 20,
      stride_length_s: 3,
      chunk_callback: chunk => {
        if (chunk?.text) {
          partial += chunk.text;
          postMessage({ partial: partial.trim() });
        }
      }
    });
    postMessage({ result: res });
  } catch (e) { postMessage({ error: e.message }); }
};`;

let worker, rejectActive = null;

function cancelAudio() {
  if (worker) { worker.terminate(); worker = null; }
  if (rejectActive) {
    const fail = rejectActive;
    rejectActive = null;
    fail(new Error('Proses dibatalkan.'));
  }
}

async function fromAudio(file, opt, progress) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  let buf;
  try { buf = await ctx.decodeAudioData(await file.arrayBuffer()); }
  catch { throw new Error('Browser tidak bisa membaca audio ini. Coba Chrome atau Edge, atau ubah ke .wav.'); }
  finally { ctx.close(); }
  const audio = buf.getChannelData(0).slice();
  if (buf.numberOfChannels > 1) {
    const right = buf.getChannelData(1);
    for (let i = 0; i < audio.length; i++) audio[i] = (audio[i] + right[i]) / 2;
  }
  worker ??= new Worker(URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' })), { type: 'module' });
  const result = await new Promise((ok, fail) => {
    rejectActive = fail;
    const stop = msg => {
      rejectActive = null;
      if (worker) { worker.terminate(); worker = null; }
      fail(new Error(msg));
    };
    worker.onerror = () => stop('Mesin transkripsi gagal dimuat. Periksa internet.');
    worker.onmessage = ({ data }) => {
      if (data.load != null) progress(data.load, 'Mengunduh model');
      if (data.working) progress(null, 'Mentranskripsi');
      if (data.partial) progress(null, 'Mentranskripsi: ' + data.partial.slice(-60) + '...');
      if (data.result) { rejectActive = null; ok(data.result); }
      if (data.error) stop(data.error);
    };
    worker.postMessage({ audio, model: opt.model, lang: opt.lang }, [audio.buffer]);
  });
  const clock = s => new Date((s || 0) * 1000).toISOString().slice(11, 19);
  if (!result.text.trim()) throw new Error('Tidak ada ucapan yang terdeteksi.');
  return opt.stamp
    ? result.chunks.map(c => `[${clock(c.timestamp[0])}] ${c.text.trim()}`).join('\n\n')
    : result.text.trim();
}

const CONVERT = { pdf: fromPdf, docx: fromWord, xlsx: fromSheet, xls: fromSheet, csv: fromSheet, pptx: fromSlides, txt: f => f.text(), md: f => f.text(), html: async f => htmlToMd(new DOMParser().parseFromString(await f.text(), "text/html").body) };

const AUDIO = 'mp3 opus ogg wav m4a flac webm mp4 aac';
AUDIO.split(' ').forEach(e => CONVERT[e] = fromAudio);
const ext = f => f.name.split('.').pop().toLowerCase();
const base = f => f.name.replace(/\.[^.]+$/, '');
const out = (name, data) => ({ name, data });
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
let step = () => {};
