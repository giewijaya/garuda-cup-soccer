// Garuda Cup — synthesised sound only (WebAudio, no audio files): boot kick,
// whistle, crowd cheer, goal jingle and a soft trap thud. Everything is a
// no-op until the first user gesture creates the audio context, and M mutes.
export function createAudio() {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem('garuda-cup-muted') === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo, delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(dur, gain, filterFreq, delay = 0) {
    const c = ensure();
    if (!c || muted || !noiseBuf) return;
    try {
      const t0 = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter).connect(g).connect(c.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    ensure,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem('garuda-cup-muted', muted ? '1' : '0');
      } catch {
        // Storage can be off: the mute then lasts this visit only.
      }
      return muted;
    },
    // A struck ball: low thump with a click of noise.
    kick(power = 0.7) {
      tone(150, 0.1, 'sine', 0.5 * power + 0.15, 55);
      noise(0.05, 0.25 * power + 0.1, 900);
    },
    // A trapped ball or a tackle: a soft thud.
    thud() {
      tone(110, 0.08, 'sine', 0.3, 60);
    },
    // A save: glove smack.
    save() {
      noise(0.09, 0.35, 1400);
      tone(200, 0.07, 'triangle', 0.25, 90);
    },
    whistle(kind = 'short') {
      if (kind === 'long') {
        tone(2350, 0.9, 'square', 0.12);
        tone(2350, 0.9, 'square', 0.12, undefined, 0);
      } else if (kind === 'double') {
        tone(2350, 0.16, 'square', 0.14);
        tone(2350, 0.22, 'square', 0.14, undefined, 0.22);
      } else {
        tone(2350, 0.28, 'square', 0.14);
      }
    },
    // Crowd noise: a swell of filtered noise.
    cheer() {
      noise(1.5, 0.5, 750);
      noise(1.1, 0.3, 1400, 0.08);
    },
    // Goal jingle: a rising four-note arpeggio.
    jingle() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => tone(freq, 0.16, 'triangle', 0.28, undefined, i * 0.09));
    },
  };
}
