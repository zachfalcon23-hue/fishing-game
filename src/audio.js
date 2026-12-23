// Tiny procedural sound kit (Web Audio). No files to download; everything is synthesised.
import { Soundscape, makeBuffers, makeImpulse, AMBIENCE_LEVEL } from './soundscape.js';
import { Music } from './music.js';

const MUSIC_LEVEL = 0.7;

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('goop-fishing-muted') === '1'; } catch { /* storage unavailable */ }
    this.musicOff = false;
    try { this.musicOff = localStorage.getItem('goop-fishing-music-off') === '1'; } catch { /* storage unavailable */ }
    this.world = null;
    this.music = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    // A gentle limiter keeps layered sounds from clipping on phone speakers.
    const limiter = this.ctx.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.ratio.value = 6; limiter.attack.value = 0.004; limiter.release.value = 0.2;
    this.master.connect(limiter).connect(this.ctx.destination);
    setTimeout(() => this.buildWorld(), 60);
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('goop-fishing-muted', m ? '1' : '0'); } catch { /* ignore */ }
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  get ready() { return this.ctx && this.ctx.state === 'running'; }

  noiseBurst({ dur = 0.4, type = 'lowpass', f0 = 1200, f1 = 300, q = 1, gain = 0.5, attack = 0.005 } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const filt = this.ctx.createBiquadFilter(); filt.type = type; filt.Q.value = q;
    filt.frequency.setValueAtTime(f0, t); filt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  tone({ f0 = 440, f1 = f0, dur = 0.2, type = 'sine', gain = 0.25, delay = 0 } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  cast() { this.noiseBurst({ dur: 0.55, type: 'bandpass', f0: 600, f1: 3200, q: 2, gain: 0.35, attack: 0.08 }); }
  splash(big = false) {
    this.noiseBurst({ dur: big ? 0.9 : 0.45, f0: big ? 2600 : 1800, f1: 200, gain: big ? 0.7 : 0.4 });
    this.tone({ f0: big ? 300 : 500, f1: 90, dur: 0.18, gain: 0.12 });
  }
  bite() { this.tone({ f0: 880, f1: 1320, dur: 0.12, type: 'triangle', gain: 0.3 }); this.tone({ f0: 1320, f1: 1760, dur: 0.14, type: 'triangle', gain: 0.25, delay: 0.1 }); }
  hook() { this.tone({ f0: 180, f1: 80, dur: 0.25, type: 'square', gain: 0.12 }); this.splash(); }
  click(tension = 0.5) { this.tone({ f0: 1800 + tension * 900, f1: 1200, dur: 0.025, type: 'square', gain: 0.05 }); }
  strain() { this.tone({ f0: 220, f1: 200, dur: 0.12, type: 'sawtooth', gain: 0.04 }); }
  snap() { this.noiseBurst({ dur: 0.25, type: 'highpass', f0: 4000, f1: 1500, gain: 0.6, attack: 0.001 }); this.tone({ f0: 600, f1: 70, dur: 0.4, type: 'sawtooth', gain: 0.15 }); }
  catch(rarity, shiny = false) {
    const notes = { Common: [523, 659, 784], Uncommon: [523, 659, 784, 1047], Rare: [587, 740, 880, 1175], Epic: [523, 659, 784, 1047, 1319, 1568], Legendary: [392, 523, 659, 784, 1047, 1319, 1568, 2093] }[rarity] || [523, 659, 784];
    notes.forEach((f, i) => { this.tone({ f0: f, dur: 0.35, type: 'triangle', gain: 0.2, delay: i * 0.09 }); this.tone({ f0: f * 2, dur: 0.25, type: 'sine', gain: 0.06, delay: i * 0.09 }); });
    if (shiny) [1568, 2093, 2637, 3136].forEach((f, i) => this.tone({ f0: f, dur: 0.3, type: 'sine', gain: 0.1, delay: 0.5 + i * 0.07 }));
  }
  step() { this.noiseBurst({ dur: 0.09, type: 'lowpass', f0: 900 + Math.random() * 500, f1: 200, gain: 0.08, attack: 0.004 }); }
  discover() { [659, 784, 988, 1319].forEach((f, i) => this.tone({ f0: f, dur: 0.4, type: 'triangle', gain: 0.16, delay: i * 0.12 })); }
  note() { this.tone({ f0: 1047, f1: 1568, dur: 0.18, type: 'sine', gain: 0.18 }); this.tone({ f0: 1568, f1: 2093, dur: 0.25, type: 'sine', gain: 0.12, delay: 0.12 }); this.noiseBurst({ dur: 0.3, type: 'highpass', f0: 3000, f1: 6000, gain: 0.06 }); }
  bump() { this.tone({ f0: 160, f1: 90, dur: 0.18, type: 'triangle', gain: 0.18 }); }
  coin() { this.tone({ f0: 988, dur: 0.08, type: 'square', gain: 0.08 }); this.tone({ f0: 1319, dur: 0.18, type: 'square', gain: 0.08, delay: 0.07 }); }
  /** A crack, then a long roll that swells and fades across the sky. */
  thunder(far = false) {
    if (!this.ready) return;
    if (!far) this.noiseBurst({ dur: 0.35, type: 'highpass', f0: 2500, f1: 500, gain: 0.3, attack: 0.004 });
    if (!this.world) { if (!far) this.noiseBurst({ dur: 2.2, f0: 500, f1: 40, gain: 0.8, attack: 0.02 }); return; }
    const c = this.ctx; const t = c.currentTime + 0.05; const dur = 4 + Math.random() * 2;
    const src = c.createBufferSource(); src.buffer = this.world.buf.brown; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(far ? 180 : 700, t); lp.frequency.exponentialRampToValueAtTime(70, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); const loud = far ? 0.45 : 1; g.gain.linearRampToValueAtTime(0.9 * loud, t + (far ? 0.9 : 0.06));
    for (let k = 1; k < 6; k++) g.gain.linearRampToValueAtTime((0.25 + Math.random() * 0.6) * (1 - k / 7) * loud, t + (far ? 0.9 : 0) + (k * dur) / 6.5);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(lp).connect(g); g.connect(this.world.outdoor); g.connect(this.world.wet);
    src.start(t, Math.random() * 4); src.stop(t + dur + 0.1);
  }
  perfect() { [1319, 1760, 2637].forEach((f, i) => this.tone({ f0: f, dur: 0.16, type: 'triangle', gain: 0.14, delay: 0.05 + i * 0.05 })); }
  dodge() { this.tone({ f0: 520, f1: 1040, dur: 0.18, type: 'triangle', gain: 0.16 }); this.noiseBurst({ dur: 0.2, type: 'bandpass', f0: 2000, f1: 4000, q: 3, gain: 0.08 }); }
  combo(level = 1.15) { const f = 660 * level; this.tone({ f0: f, dur: 0.1, type: 'sine', gain: 0.12 }); this.tone({ f0: f * 1.5, dur: 0.12, type: 'sine', gain: 0.08, delay: 0.05 }); }
  warn() { this.tone({ f0: 300, f1: 280, dur: 0.12, type: 'square', gain: 0.09 }); this.tone({ f0: 300, f1: 280, dur: 0.12, type: 'square', gain: 0.09, delay: 0.18 }); }
  secret() { [392, 494, 587, 784, 988, 1175, 1568].forEach((f, i) => { this.tone({ f0: f, dur: 0.5, type: 'triangle', gain: 0.13, delay: i * 0.08 }); this.tone({ f0: f * 2, dur: 0.4, type: 'sine', gain: 0.04, delay: i * 0.08 + 0.02 }); }); this.noiseBurst({ dur: 1.4, type: 'highpass', f0: 3000, f1: 8000, gain: 0.05, attack: 0.3 }); }
  fanfare() { [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.34]].forEach(([f, d]) => { this.tone({ f0: f, dur: 0.3, type: 'square', gain: 0.06, delay: d }); this.tone({ f0: f, dur: 0.4, type: 'triangle', gain: 0.12, delay: d }); }); }
  drip() { const f = 900 + Math.random() * 900; this.tone({ f0: f, f1: f * 1.8, dur: 0.08, type: 'sine', gain: 0.09 }); this.tone({ f0: f * 0.5, f1: f * 0.9, dur: 0.25, type: 'sine', gain: 0.03, delay: 0.09 }); }
  bird() {
    const f = 2400 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.tone({ f0: f, f1: f * (1.25 + Math.random() * 0.3), dur: 0.07, type: 'sine', gain: 0.035, delay: i * 0.11 });
  }
  moveStart(type) {
    const f = { swerve: [660, 990], tug: [220, 330], fakeout: [440, 300], rhythm: [523, 784], current: [392, 587], thrash: [330, 660] }[type] || [440, 660];
    this.tone({ f0: f[0], f1: f[1], dur: 0.16, type: 'triangle', gain: 0.18 }); this.tone({ f0: f[1], dur: 0.12, type: 'sine', gain: 0.1, delay: 0.12 });
  }
  moveWin() { [784, 988, 1319].forEach((f, i) => this.tone({ f0: f, dur: 0.18, type: 'triangle', gain: 0.15, delay: i * 0.06 })); }
  moveFail() { this.tone({ f0: 220, f1: 110, dur: 0.3, type: 'sawtooth', gain: 0.1 }); this.noiseBurst({ dur: 0.2, f0: 800, f1: 200, gain: 0.25 }); }
  beat() { this.tone({ f0: 1200, f1: 900, dur: 0.05, type: 'square', gain: 0.07 }); this.noiseBurst({ dur: 0.06, type: 'bandpass', f0: 2500, f1: 1800, q: 4, gain: 0.12 }); }
  beatHit() { this.tone({ f0: 1568, dur: 0.1, type: 'sine', gain: 0.14 }); }
  /** A soft plunge, then two warm notes: off it goes. */
  letGo() { this.splash(); [587, 880].forEach((f, i) => this.tone({ f0: f, f1: f * 1.005, dur: 0.6, type: 'sine', gain: 0.12, delay: 0.18 + i * 0.16 })); }
  gong() { this.tone({ f0: 110, f1: 98, dur: 1.4, type: 'sine', gain: 0.25 }); this.tone({ f0: 220, f1: 196, dur: 1, type: 'triangle', gain: 0.08 }); this.tone({ f0: 330, dur: 0.6, type: 'sine', gain: 0.05 }); }
  wave() { this.noiseBurst({ dur: 1.6, type: 'lowpass', f0: 600, f1: 1400, gain: 0.08, attack: 0.6 }); }

  /** Build the soundscape and score on this context. Takes a moment, so it runs just after the first tap. */
  buildWorld() {
    if (this.world || !this.ctx) return;
    const buffers = makeBuffers(this.ctx);
    const impulse = makeImpulse(this.ctx);
    this.ambienceBus = this.ctx.createGain(); this.ambienceBus.gain.value = AMBIENCE_LEVEL; this.ambienceBus.connect(this.master);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.musicOff ? 0 : MUSIC_LEVEL; this.musicBus.connect(this.master);
    this.world = new Soundscape(this.ctx, this.ambienceBus, buffers, impulse);
    this.music = new Music(this.ctx, this.musicBus, { impulse, white: buffers.white });
  }

  setMusicOff(off) {
    this.musicOff = off;
    try { localStorage.setItem('goop-fishing-music-off', off ? '1' : '0'); } catch { /* ignore */ }
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(off ? 0 : MUSIC_LEVEL, this.ctx.currentTime, 0.3);
  }

  /** Every frame: tell the soundscape and the score where you are and what is happening. */
  updateWorld(dt, state) {
    if (!this.ready || !this.world || this.muted) return;
    const now = this.ctx.currentTime;
    this.world.update(now, Math.min(dt, 0.1), state);
    if (!this.musicOff) this.music.update(now, state);
  }

  /** Phones keep audio running behind other apps, so pause it when the page is hidden. */
  setHidden(hidden) {
    if (!this.ctx) return;
    if (hidden) this.ctx.suspend?.(); else this.ctx.resume?.();
  }
}
