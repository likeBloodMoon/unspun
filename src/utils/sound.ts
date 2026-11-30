// Subtle Web Audio API synthesizer for optional tactile story chimes (muted by default)

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

const SLIDE_CHORDS: number[][] = [
  [261.63, 329.63, 392.0], // C major
  [293.66, 349.23, 440.0], // D minor
  [329.63, 392.0, 493.88], // E minor
  [349.23, 440.0, 523.25], // F major
  [246.94, 329.63, 392.0], // Em/B
  [220.0, 261.63, 329.63], // A minor
  [293.66, 369.99, 440.0], // D major
  [261.63, 329.63, 493.88], // Cmaj7
];

export function playSlideChime(slideIndex: number, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const chord = SLIDE_CHORDS[slideIndex % SLIDE_CHORDS.length];
  const now = ctx.currentTime;

  chord.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.04);

    gain.gain.setValueAtTime(0.0001, now + idx * 0.04);
    gain.gain.exponentialRampToValueAtTime(0.028 / (idx + 1), now + idx * 0.04 + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.04 + 0.55);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.04);
    osc.stop(now + idx * 0.04 + 0.6);
  });
}

export function playClickPop(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(180, now + 0.07);

  gain.gain.setValueAtTime(0.04, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}
