let audioCtx, muted = store.get('tu-mute') === '1';
const SOUNDS = { drag: [520], drop: [392, 294], done: [523, 784], download: [784, 1047] };
addEventListener('pointerdown', () => { audioCtx ??= new AudioContext(); audioCtx.resume(); });
function sfx(name) {
  if (muted || audioCtx?.state !== 'running') return;
  SOUNDS[name].forEach((freq, i) => {
    const at = audioCtx.currentTime + i * .09, osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(.07, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + .14);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(at); osc.stop(at + .15);
  });
}
addEventListener('dragenter', e => { if (!e.relatedTarget) sfx('drag'); });
addEventListener('drop', () => sfx('drop'));
