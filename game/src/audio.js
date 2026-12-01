// Every sound is synthesized live with the Web Audio API: no audio files,
// no network, nothing to license. A tiny helper builds each effect from
// oscillators and filtered noise.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  }

  function noise(seconds, volume, filterFreq, type) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + seconds);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }

  /** A soft crackle loop while a campfire is lit nearby; call every frame. */
  function fireAmbience(lit, dt) {
    if (muted || !lit) return;
    if (crackleTimer === null) crackleTimer = 0;
    crackleTimer -= dt;
    if (crackleTimer <= 0) {
      crackleTimer = 0.12 + Math.random() * 0.3;
      noise(0.05, 0.05, 2400 + Math.random() * 1800, 'bandpass');
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    chop() {
      noise(0.08, 0.22, 900);
      tone(140, 0.08, 'triangle', 0.16, 70);
    },
    mine() {
      tone(1180, 0.05, 'square', 0.08, 700);
      noise(0.05, 0.14, 3200, 'highpass');
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.14, 990);
    },
    eat() {
      tone(300, 0.07, 'sine', 0.14, 210);
      tone(240, 0.09, 'sine', 0.12, 170);
    },
    craft() {
      tone(520, 0.07, 'triangle', 0.14);
      tone(780, 0.1, 'triangle', 0.14);
    },
    build() {
      noise(0.12, 0.2, 700);
      tone(180, 0.12, 'triangle', 0.16, 120);
    },
    hurt() {
      tone(110, 0.22, 'sawtooth', 0.2, 55);
      noise(0.15, 0.16, 500);
    },
    wolfDie() {
      tone(320, 0.3, 'sawtooth', 0.14, 70);
    },
    growl() {
      tone(85, 0.5, 'sawtooth', 0.1, 60);
    },
    dawn() {
      tone(392, 0.25, 'sine', 0.12);
      tone(523, 0.3, 'sine', 0.12);
      tone(659, 0.4, 'sine', 0.1);
    },
    dusk() {
      tone(330, 0.3, 'sine', 0.1, 220);
      tone(220, 0.45, 'sine', 0.1, 165);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.14), i * 140));
    },
    fireAmbience,
  };
}
