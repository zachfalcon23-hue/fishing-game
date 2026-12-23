// Adaptive score for Goop Fishing. Composed on the fly with Web Audio; nothing is downloaded.
//
// Exploring: slow phrases built from a short motif that repeats and varies over a chord progression
// for the time of day, with silence between phrases so long sessions stay restful.
// Fighting: the same harmony gains a driving pulse whose brightness follows line tension, a heartbeat
// for rarer Goops, and war drums for each boss stage. The shack and aquarium have their own themes.

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp01 = (n) => Math.max(0, Math.min(1, n || 0));

/** Chords are MIDI notes; `scale` is the pool melodies draw from. */
export const MOODS = {
  dawn: { bpm: 60, scale: [65, 67, 69, 72, 74, 77, 79], chords: [[41, 60, 64, 67, 69], [43, 59, 62, 65, 67], [40, 59, 62, 64, 67], [45, 60, 64, 67, 71]], bright: 1100, voice: 'kalimba', density: 0.55 },
  day: { bpm: 72, scale: [67, 69, 72, 74, 76, 79, 81], chords: [[36, 60, 62, 64, 67], [45, 60, 64, 67, 69], [41, 57, 60, 64, 67], [43, 59, 62, 64, 67]], bright: 1300, voice: 'kalimba', density: 0.6 },
  dusk: { bpm: 63, scale: [62, 65, 67, 69, 72, 74, 77], chords: [[38, 57, 60, 64, 65], [43, 59, 62, 65, 69], [36, 59, 60, 64, 67], [45, 57, 60, 64, 67]], bright: 950, voice: 'flute', density: 0.45 },
  night: { bpm: 54, scale: [57, 60, 62, 64, 67, 69, 72], chords: [[45, 57, 59, 60, 64], [41, 57, 60, 64, 65], [40, 55, 59, 60, 64], [43, 55, 59, 62, 66]], bright: 750, voice: 'bell', density: 0.38 },
  storm: { bpm: 58, scale: [57, 60, 62, 64, 65, 69], chords: [[45, 57, 60, 64], [41, 56, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64]], bright: 520, voice: 'bell', density: 0.22 },
  shack: { bpm: 92, scale: [67, 69, 72, 74, 76, 79], chords: [[48, 60, 64, 67], [41, 60, 65, 69], [48, 60, 64, 67], [43, 59, 62, 67]], bright: 1600, voice: 'pluck', density: 0.8, strum: true },
  aquarium: { bpm: 56, scale: [70, 72, 74, 77, 79, 82, 84], chords: [[39, 58, 62, 65, 69], [41, 57, 60, 65, 67], [36, 58, 60, 63, 67], [44, 58, 60, 63, 67]], bright: 1200, voice: 'bell', density: 0.5 },
};

/** Which theme suits the moment. */
export function moodFor({ place = 'pond', time = 'Day', weather = 'clear' } = {}) {
  if (place === 'shack') return 'shack';
  if (place === 'aquarium') return 'aquarium';
  if (weather === 'storm') return 'storm';
  return { Dawn: 'dawn', Day: 'day', Dusk: 'dusk', Night: 'night' }[time] || 'day';
}

/** How hard the fight music should push, 0..1. */
export function fightIntensity({ tension = 0, rank = 0, stage = 0 } = {}) {
  return clamp01(0.3 + rank * 0.08 + stage * 0.16 + clamp01((tension - 0.45) / 0.55) * 0.35);
}

/**
 * A one-bar tune idea: which eighth notes sound, and how the pitch steps between them.
 * Phrases play it as A A' B A, so the ear hears a melody instead of random notes.
 */
export function makeMotif(rand = Math.random, density = 0.5) {
  const steps = [];
  let degree = Math.floor(rand() * 4);
  for (let i = 0; i < 8; i++) {
    const strong = i % 4 === 0;
    if (rand() < (strong ? density + 0.3 : density * 0.7)) {
      steps.push({ at: i, degree, vel: strong ? 1 : 0.75 });
      degree += Math.round((rand() * 2 - 1) * 2);
      degree = Math.max(0, Math.min(6, degree));
    }
  }
  if (!steps.length) steps.push({ at: 0, degree, vel: 1 });
  return steps;
}

/** The bar of a phrase as a variation of its motif. */
export function phraseBar(motif, bar, rand = Math.random) {
  const role = ['A', 'A2', 'B', 'A'][bar % 4];
  if (role === 'A') return motif;
  if (role === 'A2') return motif.map((n, i) => (i === motif.length - 1 ? { ...n, degree: Math.max(0, Math.min(6, n.degree + (rand() < 0.5 ? 1 : -1))) } : n));
  return motif.map((n) => ({ ...n, degree: Math.max(0, Math.min(6, 6 - n.degree)) })).filter((_, i) => i % 2 === 0 || rand() < 0.6);
}

export class Music {
  constructor(ctx, out, { impulse, white }) {
    this.ctx = ctx; this.white = white; this.rand = Math.random;
    this.bus = ctx.createGain(); this.bus.gain.value = 1; this.bus.connect(out);
    this.explore = ctx.createGain(); this.explore.connect(this.bus);
    this.fight = ctx.createGain(); this.fight.gain.value = 0; this.fight.connect(this.bus);
    // A soft tape-style echo and a long hall for the melodic voices.
    const delay = ctx.createDelay(1.5); delay.delayTime.value = 0.46;
    const fb = ctx.createGain(); fb.gain.value = 0.36; const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2200;
    delay.connect(dlp).connect(fb).connect(delay); dlp.connect(this.explore);
    this.echo = ctx.createGain(); this.echo.gain.value = 0.4; this.echo.connect(delay);
    const verb = ctx.createConvolver(); verb.buffer = impulse; const vg = ctx.createGain(); vg.gain.value = 0.5; verb.connect(vg).connect(this.explore);
    this.hall = verb;
    this.mood = null; this.playing = false; this.nextBar = 0; this.bar = 0; this.phraseLen = 8; this.motif = null; this.chordIdx = 0; this.lastFight = null; this.fightBeat = 0; this.nextBeat = 0;
  }

  env(param, t, pts) { param.setValueAtTime(0, t); for (const [dt, v] of pts) param.linearRampToValueAtTime(v, t + dt); }

  pad(notes, t, dur, bright, gain = 0.045, dest = this.explore) {
    const c = this.ctx;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.6;
    lp.frequency.setValueAtTime(bright * 0.5, t); lp.frequency.linearRampToValueAtTime(bright, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(bright * 0.6, t + dur + 1.8);
    const g = c.createGain(); this.env(g.gain, t, [[Math.min(1.6, dur * 0.4), gain], [dur, gain * 0.8], [dur + 1.8, 0]]);
    lp.connect(g).connect(dest); g.connect(this.hall);
    for (const m of notes) for (const d of [-5, 5]) {
      const o = c.createOscillator(); o.type = m < 50 ? 'triangle' : 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d;
      const og = c.createGain(); og.gain.value = m < 50 ? 1.2 : 0.4; o.connect(og).connect(lp); o.start(t); o.stop(t + dur + 2);
    }
  }

  note(voice, midi, t, vel = 1) {
    const c = this.ctx; const f = mtof(midi);
    const g = c.createGain(); g.connect(this.explore); g.connect(this.echo); g.connect(this.hall);
    const partial = (type, mult, amp, attack, decay) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f * mult; const og = c.createGain();
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(amp * vel, t + attack); og.gain.exponentialRampToValueAtTime(0.0003, t + attack + decay);
      o.connect(og).connect(g); o.start(t); o.stop(t + attack + decay + 0.05); return o;
    };
    if (voice === 'kalimba') { partial('sine', 1, 0.09, 0.004, 1.3); partial('sine', 2.76, 0.018, 0.002, 0.3); partial('triangle', 1, 0.02, 0.003, 0.4); }
    else if (voice === 'bell') { partial('sine', 1, 0.06, 0.006, 2.6); partial('sine', 2.01, 0.022, 0.004, 1.6); partial('sine', 3.9, 0.008, 0.003, 0.7); }
    else if (voice === 'pluck') { partial('triangle', 1, 0.08, 0.003, 0.5); partial('sawtooth', 1, 0.012, 0.002, 0.14); }
    else { // flute: soft attack, breath and vibrato
      const o = partial('triangle', 1, 0.05, 0.09, 1.1); partial('sine', 2, 0.008, 0.08, 0.8);
      const v = c.createOscillator(); v.frequency.value = 5; const vg = c.createGain(); vg.gain.value = f * 0.006; v.connect(vg).connect(o.frequency); v.start(t + 0.2); v.stop(t + 1.3);
    }
  }

  drum(kind, t, vel = 1) {
    const c = this.ctx; const g = c.createGain(); g.connect(this.fight);
    if (kind === 'hat') {
      const s = c.createBufferSource(); s.buffer = this.white; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
      g.gain.setValueAtTime(0.035 * vel, t); g.gain.exponentialRampToValueAtTime(0.0003, t + 0.06); s.connect(hp).connect(g); s.start(t, this.rand()); s.stop(t + 0.08); return;
    }
    const [f0, f1, d, a] = { heart: [95, 42, 0.22, 0.22], tom: [170, 70, 0.32, 0.26], boom: [70, 30, 0.7, 0.4] }[kind];
    const o = c.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * vel, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0003, t + d);
    o.connect(g); o.start(t); o.stop(t + d + 0.05);
  }

  /** A noise swell that rises into a signature move. */
  riser(t, dur = 0.7) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.white; s.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(4500, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.09, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    s.connect(bp).connect(g).connect(this.fight); s.start(t, this.rand()); s.stop(t + dur + 0.1);
  }

  // ---------- exploring ----------
  startPhrase(t, moodName) {
    const m = MOODS[moodName];
    this.mood = moodName; this.playing = true; this.bar = 0; this.nextBar = t;
    this.phraseLen = m.strum ? 16 : 8;
    this.motif = makeMotif(this.rand, m.density);
  }

  playBar(t) {
    const m = MOODS[this.mood]; const beat = 60 / m.bpm; const barDur = beat * 4;
    const chord = m.chords[Math.floor(this.bar / 2) % m.chords.length];
    if (this.bar % 2 === 0) this.pad(chord, t, barDur * 2 - 0.2, m.bright, m.strum ? 0.022 : 0.045);
    if (m.strum) [0, 1.5, 2, 3.5].forEach((b, i) => chord.slice(1).forEach((n, k) => this.note('pluck', n, t + b * beat + k * 0.018, i % 2 ? 0.35 : 0.5)));
    if (this.bar < this.phraseLen - 1 || m.strum) {
      for (const n of phraseBar(this.motif, this.bar, this.rand)) {
        let midi = m.scale[Math.min(n.degree, m.scale.length - 1)];
        // Downbeats lean on the chord so the tune always sits in the harmony.
        if (n.at === 0) midi = [...chord.slice(1), ...chord.slice(1).map((c) => c + 12)].reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
        this.note(m.voice, midi, t + n.at * beat * 0.5 + this.rand() * 0.018, n.vel);
      }
    }
    this.bar += 1;
    this.nextBar = t + barDur;
    if (this.bar >= this.phraseLen) { // rest, so the pond itself can be heard
      this.playing = false;
      this.nextBar += barDur * (m.strum ? 1 : 2 + this.rand() * 5);
    }
  }

  // ---------- fighting ----------
  playFightStep(t, f) {
    const chords = MOODS[this.mood || 'day'].chords; const level = fightIntensity(f);
    const step = this.fightBeat % 16; const chord = chords[Math.floor(this.fightBeat / 32) % chords.length]; const root = 33 + ((chord[0] - 33) % 12 + 12) % 12;
    const c = this.ctx; const beat = 60 / this.fightBpm(f) / 2;
    // Driving bass: root, root, octave, fifth… brighter as the line tightens.
    const pattern = [0, 0, 12, 0, 7, 0, 12, 7]; const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(root + pattern[step % 8]);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4; lp.frequency.setValueAtTime(180 + level * 1400, t); lp.frequency.exponentialRampToValueAtTime(150, t + beat * 0.9);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + beat * 0.95);
    o.connect(lp).connect(g).connect(this.fight); o.start(t); o.stop(t + beat);
    if (step % 2 === 1 || level > 0.75) this.drum('hat', t, 0.5 + level * 0.6);
    if (f.rank >= 2 && (step === 0 || step === 3)) this.drum('heart', t, 0.7 + level * 0.4);
    if (f.stage >= 1 && [0, 6, 10, 12, 14].includes(step)) this.drum('tom', t, 0.6 + f.stage * 0.2);
    if (f.stage >= 2 && step === 0) this.drum('boom', t);
    if (this.fightBeat % 32 === 0) this.pad(chord.slice(1), t, beat * 30, 500 + level * 1200, 0.03, this.fight);
    this.fightBeat += 1; this.nextBeat = t + beat;
  }

  fightBpm(f) { return 100 + (f.rank || 0) * 5 + (f.stage || 0) * 6; }

  /** Call every frame. `state.fight` is null, or { tension, rank, stage, move } while fighting. */
  update(now, state) {
    const f = state.fight || null;
    if (f && !this.lastFight) { // hooked: the tune drops out and the pulse kicks in
      this.fightBeat = 0; this.nextBeat = now + 0.05;
      this.explore.gain.setTargetAtTime(0, now, 0.3); this.fight.gain.cancelScheduledValues(now); this.fight.gain.setTargetAtTime(1.8, now, 0.15);
    } else if (!f && this.lastFight) {
      this.fight.gain.cancelScheduledValues(now); this.fight.gain.setTargetAtTime(0, now, 0.5);
      this.explore.gain.setTargetAtTime(1, now + 1.5, 1.5); this.playing = false; this.nextBar = now + 6 + this.rand() * 6;
    }
    if (f && this.lastFight && f.move && f.move !== this.lastFight.move) this.riser(now);
    this.lastFight = f ? { ...f } : null;
    if (f) { while (this.nextBeat < now + 0.25) this.playFightStep(Math.max(now, this.nextBeat), f); return; }
    const mood = moodFor(state);
    if (!this.mood) { this.mood = mood; this.nextBar = now + 2; }
    if (mood !== this.mood && !this.playing) { this.mood = mood; this.nextBar = Math.min(this.nextBar, now + 3); }
    if ((mood === 'shack' || this.mood === 'shack' || mood === 'aquarium' || this.mood === 'aquarium') && mood !== this.mood) { // walking through a door cuts to the room's own tune
      this.playing = false; this.mood = mood; this.nextBar = now + 0.8;
      this.explore.gain.cancelScheduledValues(now); this.explore.gain.setTargetAtTime(0, now, 0.12); this.explore.gain.setTargetAtTime(1, now + 0.7, 0.3);
    }
    while (this.nextBar < now + 0.3) {
      if (!this.playing) this.startPhrase(Math.max(now, this.nextBar), mood);
      this.playBar(Math.max(now, this.nextBar));
    }
  }
}
