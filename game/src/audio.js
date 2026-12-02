// Ember Drift — tiny synthesized sound effects. No audio files: every blip
// is an oscillator through the Web Audio API, created on the first user
// gesture so browsers allow it. M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return context;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    return context;
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      blip(720, 0.07, 'square', 0.05, 340);
    },
    explosion() {
      blip(160, 0.25, 'sawtooth', 0.12, 40);
    },
    shard() {
      blip(880, 0.09, 'sine', 0.08, 1320);
    },
    hurt() {
      blip(220, 0.35, 'sawtooth', 0.14, 55);
    },
    powerup() {
      blip(520, 0.16, 'triangle', 0.1, 1040);
    },
    waveClear() {
      blip(392, 0.12, 'triangle', 0.1, 392);
      setTimeout(() => blip(587, 0.18, 'triangle', 0.1, 587), 110);
    },
    start() {
      blip(330, 0.1, 'triangle', 0.09, 330);
      setTimeout(() => blip(494, 0.14, 'triangle', 0.09, 494), 90);
    },
    gameOver() {
      blip(392, 0.22, 'sawtooth', 0.1, 196);
      setTimeout(() => blip(262, 0.3, 'sawtooth', 0.1, 131), 200);
    },
  };
}
