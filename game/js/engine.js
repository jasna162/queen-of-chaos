let audioContext;
let muted = false;
export function setMuted(value) { muted = Boolean(value); }
export function isMuted() { return muted; }
export function playCue(kind = 'hit') {
  if (muted) return;
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    const now = audioContext.currentTime;
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const settings = { attack: [150, 0.10, 'sawtooth'], magic: [440, 0.20, 'sine'], hurt: [85, 0.16, 'triangle'], victory: [620, 0.28, 'sine'] }[kind] || [150, 0.10, 'sawtooth'];
    osc.type = settings[2]; osc.frequency.setValueAtTime(settings[0], now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(45, settings[0] * 0.55), now + settings[1]);
    gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(0.10, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + settings[1]);
    osc.connect(gain); gain.connect(audioContext.destination); osc.start(now); osc.stop(now + settings[1] + 0.02);
  } catch (error) { /* Audio is an enhancement; gameplay remains available without it. */ }
}
export function hitFeedback(host, kind = 'hurt') {
  host?.classList.remove('hit-shake'); void host?.offsetWidth; host?.classList.add('hit-shake');
  document.body.classList.remove('hit-flash'); void document.body.offsetWidth; document.body.classList.add('hit-flash');
  window.setTimeout(() => document.body.classList.remove('hit-flash'), 180);
  playCue(kind);
}
