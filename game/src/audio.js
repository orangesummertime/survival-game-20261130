// Emberfall: tiny synthesised sounds — no audio files, just a WebAudio oscillator
// and a noise burst. Everything is guarded: if the browser has no audio, the game
// simply plays silent.
let audioCtx = null;

function ctx() {
  if (audioCtx) return audioCtx;
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  } catch {
    return null;
  }
  return audioCtx;
}

/** Unlock audio on the first user gesture (browsers require it). */
export function unlockAudio() {
  const c = ctx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

/** A short tone: frequency slides from `from` to `to` over `dur` seconds. */
function tone(from, to, dur, type = 'sine', volume = 0.12) {
  const c = ctx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), c.currentTime + dur);
    gain.gain.setValueAtTime(volume, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  } catch {
    // Sound is garnish; never let it break the game.
  }
}

export const sfx = {
  chop() { tone(180, 90, 0.09, 'triangle', 0.14); },
  pickup() { tone(620, 940, 0.12, 'sine', 0.1); },
  swing() { tone(320, 140, 0.1, 'sawtooth', 0.05); },
  hit() { tone(220, 60, 0.14, 'square', 0.1); },
  hurt() { tone(160, 70, 0.25, 'sawtooth', 0.14); },
  craft() { tone(520, 780, 0.16, 'sine', 0.12); tone(780, 1040, 0.18, 'sine', 0.08); },
  eat() { tone(440, 660, 0.1, 'sine', 0.09); },
  cook() { tone(300, 500, 0.2, 'triangle', 0.1); },
  howl() { tone(420, 700, 0.7, 'sawtooth', 0.05); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.22, 'sine', 0.12), i * 140)); },
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, f * 0.9, 0.3, 'triangle', 0.1), i * 180)); },
};
