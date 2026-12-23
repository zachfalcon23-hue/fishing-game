// Living soundscape for North Pond. Everything is synthesised with Web Audio; nothing is downloaded.
//
// `ambienceMix(state)` is a pure function that decides how loud every bed should be and how often
// every creature calls, from where you are, the time, the weather and what you are doing. The
// `Soundscape` class turns that mix into sound: looping beds that crossfade smoothly, and one-shot
// calls (birds, frogs, loons, creaks, drips…) placed around you in stereo with distance and reverb.

const clamp01 = (n) => Math.max(0, Math.min(1, n || 0));
const lerp = (a, b, t) => a + (b - a) * t;

/** Spots in order along the shore, used to describe where the listener is. */
export const SOUND_SPOTS = ['sandbar', 'dock', 'lily', 'reeds', 'boulders', 'falls', 'cave', 'grotto', 'deep', 'wreck'];

/**
 * What the pond should sound like right now.
 * state: { place: 'pond'|'shack'|'aquarium', time: 'Dawn'|'Day'|'Dusk'|'Night',
 *          weather: 'clear'|'rain'|'fog'|'storm', near: { [spot]: 0..1 }, frenzy, fighting }
 * Returns bed levels (0..1, scaled later) and event rates (calls per second).
 */
export function ambienceMix(state = {}) {
  const place = state.place || 'pond';
  const time = state.time || 'Day';
  const weather = state.weather || 'clear';
  const near = state.near || {};
  const n = (id) => clamp01(near[id]);
  const night = time === 'Night';
  const dusk = time === 'Dusk';
  const dawn = time === 'Dawn';
  const wet = weather === 'rain' || weather === 'storm';
  const storm = weather === 'storm';
  const fog = weather === 'fog';
  const indoor = place !== 'pond';
  // A front on its way: wind rises and animals go quiet before the rain falls.
  const near2 = state.front && (state.front.weather === 'rain' || state.front.weather === 'storm') ? clamp01(state.front.amount) : 0;
  // Wildlife quietens while you fight so the fight sounds stay readable, and keeps its head down in a storm.
  const calm = (state.fighting ? 0.45 : 1) * (storm ? 0.25 : wet ? 0.6 : 1) * (1 - near2 * 0.6);
  const cave = Math.max(n('cave'), n('wreck') * 0.8, n('grotto') * 0.55);
  const reedy = Math.max(n('reeds'), n('lily') * 0.6, n('dock') * 0.35);

  const beds = {
    water: indoor ? 0.35 : lerp(1, 0.55, cave),
    surf: n('sandbar'),
    wind: Math.max(storm ? 1 : wet ? 0.55 : fog ? 0.4 : 0.22, near2 * (state.front?.weather === 'storm' ? 0.9 : 0.55)) * (night ? 1.15 : 1) * (1 - cave * 0.7),
    rain: weather === 'rain' ? 0.7 : storm ? 1 : 0,
    storm: storm ? 1 : 0,
    crickets: (night ? 1 : dusk ? 0.65 : 0) * (wet ? 0.25 : 1) * (1 - cave * 0.8),
    reeds: n('reeds') * (wet ? 1.3 : 1),
    falls: Math.max(n('falls'), n('cave') * 0.75),
    grotto: n('grotto'),
    deep: Math.max(n('deep'), n('wreck') * 0.6),
    reverb: indoor ? 0.08 : lerp(0.18, 0.95, cave),
    outdoor: place === 'shack' ? 0.32 : place === 'aquarium' ? 0.22 : state.fighting ? 0.65 : 1, // the pond steps back for a fight
    muffle: indoor ? 1 : fog ? 0.35 : 0,
    fire: place === 'shack' ? 1 : 0,
    clock: place === 'shack' ? 1 : 0,
    bubbler: place === 'aquarium' ? 1 : 0,
  };

  const birdTime = dawn ? 1 : time === 'Day' ? 0.45 : dusk ? 0.2 : 0;
  const rates = {
    // calls per second
    bird: indoor ? 0 : birdTime * 0.55 * calm * (fog ? 0.5 : 1) * (1 - cave),
    dove: indoor ? 0 : (dawn ? 0.06 : time === 'Day' ? 0.02 : 0) * calm,
    frog: indoor ? 0 : (night ? 0.5 : dusk ? 0.35 : 0.05) * (0.25 + reedy * 1.5) * (wet ? 1.4 : 1) * (storm ? 0.3 : 1) * (state.fighting ? 0.5 : 1),
    loon: indoor ? 0 : (night ? 0.022 : dusk || dawn ? 0.012 : 0) * (storm ? 0 : 1) * (1 - cave),
    owl: indoor ? 0 : (night ? 0.018 : 0) * (wet ? 0.3 : 1) * (1 - cave),
    plop: indoor ? 0 : (0.07 + (state.frenzy ? 0.5 : 0)) * (1 - cave * 0.5),
    dragonfly: indoor ? 0 : (time === 'Day' || dawn ? 0.09 : 0) * Math.max(n('lily'), n('reeds') * 0.6) * (wet ? 0 : 1),
    creak: indoor ? 0 : n('dock') * 0.08 + n('wreck') * 0.12,
    drip: indoor ? 0 : n('cave') * 0.9 + n('grotto') * 0.5 + n('wreck') * 0.25,
    clank: indoor ? 0 : n('wreck') * 0.03,
    sparkle: indoor ? 0 : n('grotto') * 0.12,
    groan: indoor ? 0 : n('deep') * 0.02,
  };
  return { beds, rates };
}

/** Buffers the soundscape loops over, built once per audio context. */
export function makeBuffers(ctx, rand = Math.random) {
  const sr = ctx.sampleRate;
  const buffer = (secs, ch = 1) => ctx.createBuffer(ch, Math.floor(sr * secs), sr);
  // White noise.
  const white = buffer(2);
  { const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; }
  // Brown noise: soft, deep, like water and wind.
  const brown = buffer(6, 2);
  for (let c = 0; c < 2; c++) {
    const d = brown.getChannelData(c); let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (rand() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  }
  // Rain patter: sparse, filtered droplet clicks, in stereo.
  const patter = buffer(3, 2);
  for (let c = 0; c < 2; c++) {
    const d = patter.getChannelData(c);
    const drops = Math.floor(3 * 70);
    for (let k = 0; k < drops; k++) {
      const at = Math.floor(rand() * (d.length - 400)); const amp = 0.15 + rand() * 0.5; const len = 60 + Math.floor(rand() * 200);
      const f = 0.2 + rand() * 0.5; let ph = 0;
      for (let i = 0; i < len; i++) { ph += f; d[at + i] += Math.sin(ph) * amp * Math.exp(-i / (len / 5)); }
    }
  }
  // Fire crackle for the shack: pops and a low roar.
  const crackle = buffer(4, 2);
  for (let c = 0; c < 2; c++) {
    const d = crackle.getChannelData(c); let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (rand() * 2 - 1)) / 1.02; d[i] = last * 0.9; }
    for (let k = 0; k < 4 * 9; k++) {
      const at = Math.floor(rand() * (d.length - 800)); const amp = 0.3 + rand() * 0.7; const len = 40 + Math.floor(rand() * 500);
      for (let i = 0; i < len; i++) d[at + i] += (rand() * 2 - 1) * amp * Math.exp(-i / (len / 6));
    }
  }
  // Aquarium bubbler: a stream of rising bubble blips.
  const bubbles = buffer(4, 2);
  for (let c = 0; c < 2; c++) {
    const d = bubbles.getChannelData(c);
    for (let k = 0; k < 4 * 14; k++) {
      const at = Math.floor(rand() * (d.length - 3000)); const f0 = 350 + rand() * 900; const len = Math.floor(sr * (0.015 + rand() * 0.03));
      let ph = 0; const amp = 0.1 + rand() * 0.25;
      for (let i = 0; i < len; i++) { const t = i / len; ph += (2 * Math.PI * f0 * (1 + t * 0.9)) / sr; d[at + i] += Math.sin(ph) * amp * Math.sin(Math.PI * t); }
    }
  }
  return { white, brown, patter, crackle, bubbles };
}

/** A natural-sounding stereo reverb tail with a few early reflections. */
export function makeImpulse(ctx, secs = 3, decay = 3.2, rand = Math.random) {
  const sr = ctx.sampleRate; const len = Math.floor(sr * secs);
  const ir = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (rand() * 2 - 1) * Math.pow(1 - i / len, decay);
    for (const ms of [11, 23, 37, 53, 71]) { const at = Math.floor(sr * (ms + c * 3) / 1000); if (at < len) d[at] += 0.6 * (1 - ms / 90); }
  }
  return ir;
}

/** Overall ambience level: loud enough for phone speakers, measured against the music and effects. */
export const AMBIENCE_LEVEL = 2.5;

// Bed loudness at full level (the mix scales these). Tuned to sit under the sound effects.
const BED_GAIN = {
  water: 0.05, surf: 0.07, wind: 0.035, rain: 0.09, storm: 0.12, crickets: 0.016, reeds: 0.009,
  falls: 0.2, grotto: 0.02, deep: 0.02, fire: 0.05, clock: 1, bubbler: 0.06,
};

export class Soundscape {
  constructor(ctx, out, buffers, impulse) {
    this.ctx = ctx;
    this.buf = buffers;
    this.rand = Math.random;
    // Outdoor sounds pass through a filter that muffles them indoors and in fog.
    this.outdoor = ctx.createGain();
    this.muffle = ctx.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 18000; this.muffle.Q.value = 0.5;
    this.outdoor.connect(this.muffle).connect(out);
    this.indoor = ctx.createGain(); this.indoor.gain.value = 3; this.indoor.connect(out);
    // Shared reverb for space: a lake by default, a cathedral in the cave.
    this.wet = ctx.createGain(); this.wet.gain.value = 0.18;
    this.verb = ctx.createConvolver(); this.verb.buffer = impulse;
    this.wet.connect(this.verb).connect(this.outdoor);
    this.beds = {};
    this.levels = {};
    this.timers = {};
    this.mix = null;
    this.cricketVoices = null;
    this.nextTick = 0;
  }

  // ---------- beds ----------
  loop(buffer, chain, dest = this.outdoor) {
    const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const g = this.ctx.createGain(); g.gain.value = 0;
    let node = src; for (const c of chain) { node.connect(c); node = c; }
    node.connect(g).connect(dest);
    src.start(this.ctx.currentTime, this.rand() * buffer.duration);
    return { gain: g, nodes: [src] };
  }

  lfo(param, rate, depth, now) {
    const o = this.ctx.createOscillator(); o.frequency.value = rate;
    const g = this.ctx.createGain(); g.gain.value = depth;
    o.connect(g).connect(param); o.start(now);
    return o;
  }

  filter(type, freq, q = 0.7) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; }

  makeBed(name, now) {
    const c = this.ctx;
    switch (name) {
      case 'water': {
        // Lapping water: deep noise whose level rolls with two slow, out-of-step swells.
        const lp = this.filter('lowpass', 420);
        const swell = c.createGain(); swell.gain.value = 0.7;
        const bed = this.loop(this.buf.brown, [lp, swell]);
        bed.nodes.push(this.lfo(swell.gain, 0.11, 0.35, now), this.lfo(swell.gain, 0.173, 0.2, now), this.lfo(lp.frequency, 0.09, 140, now));
        return bed;
      }
      case 'surf': {
        const lp = this.filter('lowpass', 900); const hp = this.filter('highpass', 120);
        const swell = c.createGain(); swell.gain.value = 0.5;
        const bed = this.loop(this.buf.brown, [hp, lp, swell]);
        bed.nodes.push(this.lfo(swell.gain, 0.075, 0.48, now), this.lfo(lp.frequency, 0.075, 500, now));
        return bed;
      }
      case 'wind': {
        const bp = this.filter('bandpass', 500, 0.8);
        const gust = c.createGain(); gust.gain.value = 0.7;
        const bed = this.loop(this.buf.white, [bp, gust]);
        bed.nodes.push(this.lfo(bp.frequency, 0.047, 260, now), this.lfo(gust.gain, 0.031, 0.3, now), this.lfo(gust.gain, 0.13, 0.12, now));
        return bed;
      }
      case 'rain': {
        const hiss = this.loop(this.buf.white, [this.filter('highpass', 900), this.filter('lowpass', 7000)]);
        const pat = this.loop(this.buf.patter, [this.filter('highpass', 1500)]);
        pat.gain.gain.value = 1; pat.gain.disconnect(); pat.gain.connect(hiss.gain);
        hiss.nodes.push(...pat.nodes);
        return hiss;
      }
      case 'storm': {
        const lp = this.filter('lowpass', 110);
        const swell = c.createGain(); swell.gain.value = 0.6;
        const bed = this.loop(this.buf.brown, [lp, swell]);
        bed.nodes.push(this.lfo(swell.gain, 0.05, 0.4, now));
        return bed;
      }
      case 'reeds': {
        const bp = this.filter('bandpass', 4200, 1.1);
        const sway = c.createGain(); sway.gain.value = 0.6;
        const bed = this.loop(this.buf.white, [bp, sway]);
        bed.nodes.push(this.lfo(sway.gain, 0.19, 0.4, now), this.lfo(bp.frequency, 0.07, 900, now));
        return bed;
      }
      case 'falls': {
        // A deep roar plus the bright hiss of spray.
        const roar = this.loop(this.buf.brown, [this.filter('lowpass', 700)]);
        const spray = this.loop(this.buf.white, [this.filter('bandpass', 2600, 0.5)]);
        spray.gain.gain.value = 0.35; spray.gain.disconnect(); spray.gain.connect(roar.gain);
        roar.nodes.push(...spray.nodes);
        return roar;
      }
      case 'grotto': {
        // The glowshrooms hum: an open chord of detuned sines that breathes.
        const g = c.createGain(); g.gain.value = 0;
        const trem = c.createGain(); trem.gain.value = 0.7; trem.connect(g); g.connect(this.outdoor); g.connect(this.wet);
        const nodes = [];
        for (const [f, d] of [[220, 0.9], [329.6, -1.3], [554.4, 0.7], [659.3, -0.5]]) {
          const o = c.createOscillator(); o.frequency.value = f + d; const og = c.createGain(); og.gain.value = f > 500 ? 0.35 : 0.6;
          o.connect(og).connect(trem); o.start(now); nodes.push(o);
        }
        nodes.push(this.lfo(trem.gain, 0.21, 0.3, now));
        return { gain: g, nodes };
      }
      case 'deep': {
        const g = c.createGain(); g.gain.value = 0; g.connect(this.outdoor);
        const swell = c.createGain(); swell.gain.value = 0.6; swell.connect(g);
        const nodes = [];
        for (const [f, a] of [[55, 1], [82.4, 0.5], [110, 0.35]]) { const o = c.createOscillator(); o.frequency.value = f; const og = c.createGain(); og.gain.value = a; o.connect(og).connect(swell); o.start(now); nodes.push(o); }
        nodes.push(this.lfo(swell.gain, 0.045, 0.4, now));
        return { gain: g, nodes };
      }
      case 'fire': return this.loop(this.buf.crackle, [this.filter('lowpass', 3200)], this.indoor);
      case 'bubbler': {
        const bed = this.loop(this.buf.bubbles, [this.filter('highpass', 200)], this.indoor);
        const hum = c.createOscillator(); hum.frequency.value = 60; const hg = c.createGain(); hg.gain.value = 0.05; hum.connect(hg).connect(bed.gain); hum.start(now);
        bed.nodes.push(hum);
        return bed;
      }
      default: return null;
    }
  }

  /** Ease a parameter towards a target, but only when the target has really moved. */
  glide(key, param, target, now, tc) {
    const old = this.levels[key];
    if (old !== undefined && Math.abs(old - target) <= Math.max(0.0004, Math.abs(target) * 0.02)) return;
    this.levels[key] = target;
    param.setTargetAtTime(target, now, tc);
  }

  setBed(name, level, now) {
    const target = level * (BED_GAIN[name] ?? 0.05);
    if (!this.beds[name]) {
      if (target <= 0.0004) return;
      this.beds[name] = this.makeBed(name, now);
      if (!this.beds[name]) return;
    }
    this.glide(`bed:${name}`, this.beds[name].gain.gain, target, now, 1.2);
  }

  // ---------- one-shots ----------
  /** A short-lived output with stereo position, distance and a reverb send. Returns the input node. */
  voice(now, dur, { pan = (this.rand() * 2 - 1) * 0.8, dist = this.rand(), reverb = 0.4, dest = this.outdoor } = {}) {
    const c = this.ctx;
    const g = c.createGain(); g.gain.value = 1 - dist * 0.7;
    const lp = this.filter('lowpass', lerp(9000, 2200, dist));
    let tail = g.connect(lp);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; tail = tail.connect(p); }
    tail.connect(dest);
    const send = c.createGain(); send.gain.value = reverb * (0.5 + dist); tail.connect(send).connect(this.wet);
    return g;
  }

  osc(type, now, dest, freqs, gains, end) {
    const o = this.ctx.createOscillator(); o.type = type;
    const g = this.ctx.createGain(); g.gain.value = 0;
    for (const [t, f] of freqs) o.frequency.linearRampToValueAtTime(f, now + t);
    o.frequency.setValueAtTime(freqs[0][1], now);
    for (const [t, v] of gains) g.gain.linearRampToValueAtTime(v, now + t);
    g.gain.setValueAtTime(0, now);
    o.connect(g).connect(dest); o.start(now); o.stop(now + end + 0.05);
    return o;
  }

  // Each call is shaped from real recordings' contours: pitch, rhythm and envelope.
  bird(now) {
    const r = this.rand; const kind = Math.floor(r() * 3);
    const v = this.voice(now, 3, { reverb: 0.35 });
    if (kind === 0) { // warbler: a run of quick rising and falling notes
      const notes = 4 + Math.floor(r() * 5); let t = 0; const base = 2200 + r() * 1400;
      for (let i = 0; i < notes; i++) {
        const f = base * (0.8 + r() * 0.5); const d = 0.06 + r() * 0.07;
        this.osc('sine', now + t, v, [[0, f], [d * 0.5, f * (1.2 + r() * 0.3)], [d, f * 0.9]], [[0.008, 0.09], [d * 0.7, 0.07], [d, 0]], d);
        t += d + 0.02 + r() * 0.05;
      }
    } else if (kind === 1) { // chickadee "fee-bee"
      const f = 3600 + r() * 500;
      this.osc('sine', now, v, [[0, f], [0.3, f * 0.99]], [[0.03, 0.08], [0.26, 0.07], [0.32, 0]], 0.32);
      this.osc('sine', now + 0.38, v, [[0, f * 0.84], [0.3, f * 0.83]], [[0.03, 0.07], [0.26, 0.06], [0.32, 0]], 0.32);
    } else { // trill
      const f = 3800 + r() * 1200; const n = 9 + Math.floor(r() * 8);
      for (let i = 0; i < n; i++) this.osc('sine', now + i * 0.055, v, [[0, f], [0.04, f * 1.08]], [[0.006, 0.06], [0.04, 0]], 0.04);
    }
  }

  dove(now) { // mourning dove: hoo-OO-hoo-hoo
    const v = this.voice(now, 4, { reverb: 0.4, dist: 0.4 + this.rand() * 0.5 });
    const f = 480 + this.rand() * 60;
    [[0, 0.45, 1.06, 0.06], [0.55, 0.6, 1.18, 0.08], [1.4, 0.45, 1, 0.06], [2.05, 0.45, 1, 0.055]].forEach(([t, d, m, a]) =>
      this.osc('sine', now + t, v, [[0, f * m * 0.94], [d * 0.3, f * m], [d, f * m * 0.9]], [[0.08, a], [d * 0.7, a * 0.8], [d, 0]], d));
  }

  frog(now) {
    const r = this.rand; const v = this.voice(now, 2, { reverb: 0.3, dist: 0.2 + r() * 0.7 });
    const c = this.ctx;
    const bull = r() < 0.3;
    const croaks = bull ? 1 : 2;
    for (let k = 0; k < croaks; k++) {
      const t = now + k * (0.16 + r() * 0.06);
      const d = bull ? 0.55 : 0.12 + r() * 0.05;
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(bull ? 75 : 140 + r() * 60, t); o.frequency.linearRampToValueAtTime(bull ? 62 : 120, t + d);
      const bp = this.filter('bandpass', bull ? 260 : 700 + r() * 300, bull ? 3 : 5);
      const am = c.createGain(); am.gain.value = 0;
      const pulse = c.createOscillator(); pulse.type = 'square'; pulse.frequency.value = bull ? 18 : 34 + r() * 10;
      const pg = c.createGain(); pg.gain.value = 0.5; pulse.connect(pg).connect(am.gain);
      const env = c.createGain(); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(bull ? 0.5 : 0.35, t + 0.02); env.gain.setValueAtTime(bull ? 0.5 : 0.35, t + d * 0.7); env.gain.linearRampToValueAtTime(0, t + d);
      o.connect(bp).connect(am).connect(env).connect(v);
      o.start(t); pulse.start(t); o.stop(t + d + 0.05); pulse.stop(t + d + 0.05);
    }
  }

  loon(now) { // the haunting wail that carries across a lake at night
    const v = this.voice(now, 8, { reverb: 1.4, dist: 0.55 + this.rand() * 0.4 });
    const f = 520 + this.rand() * 60;
    const o = this.osc('sine', now, v, [[0, f], [0.5, f * 1.5], [1.6, f * 1.48], [2.1, f * 1.33], [3.2, f * 1.32]], [[0.25, 0.1], [3, 0.08], [3.4, 0]], 3.4);
    const vib = this.ctx.createOscillator(); vib.frequency.value = 5.5; const vg = this.ctx.createGain(); vg.gain.value = 6;
    vib.connect(vg).connect(o.frequency); vib.start(now + 0.6); vib.stop(now + 3.45);
    this.osc('sine', now, v, [[0, f * 2], [0.5, f * 3], [3.2, f * 2.64]], [[0.3, 0.015], [3, 0.012], [3.4, 0]], 3.4);
  }

  owl(now) {
    const v = this.voice(now, 4, { reverb: 0.9, dist: 0.5 + this.rand() * 0.4 });
    const f = 360 + this.rand() * 40;
    [[0, 0.35], [0.7, 0.18], [0.95, 0.45]].forEach(([t, d]) => this.osc('sine', now + t, v, [[0, f * 1.04], [d * 0.4, f], [d, f * 0.95]], [[0.06, 0.09], [d * 0.6, 0.07], [d, 0]], d));
  }

  plop(now) { // a fish rising somewhere on the pond
    const v = this.voice(now, 2, { reverb: 0.5 });
    const f = 500 + this.rand() * 500;
    this.osc('sine', now, v, [[0, f], [0.09, f * 0.35]], [[0.004, 0.16], [0.09, 0]], 0.09);
    const s = this.ctx.createBufferSource(); s.buffer = this.buf.white;
    const bp = this.filter('bandpass', 1800, 1); const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, now + 0.02); g.gain.linearRampToValueAtTime(0.05, now + 0.03); g.gain.exponentialRampToValueAtTime(0.0005, now + 0.3);
    s.connect(bp).connect(g).connect(v); s.start(now + 0.02, this.rand()); s.stop(now + 0.35);
  }

  dragonfly(now) {
    const c = this.ctx; const d = 1.2 + this.rand() * 1;
    const s = c.createBufferSource(); s.buffer = this.buf.white;
    const bp = this.filter('bandpass', 1600 + this.rand() * 800, 2);
    const am = c.createGain(); am.gain.value = 0;
    const wing = c.createOscillator(); wing.type = 'square'; wing.frequency.value = 150 + this.rand() * 60;
    const wg = c.createGain(); wg.gain.value = 0.5; wing.connect(wg).connect(am.gain);
    const env = c.createGain(); env.gain.setValueAtTime(0, now); env.gain.linearRampToValueAtTime(0.12, now + d * 0.4); env.gain.linearRampToValueAtTime(0, now + d);
    let tail = s.connect(bp).connect(am).connect(env);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); const from = this.rand() < 0.5 ? -0.9 : 0.9; p.pan.setValueAtTime(from, now); p.pan.linearRampToValueAtTime(-from, now + d); tail = tail.connect(p); }
    tail.connect(this.outdoor);
    s.start(now, this.rand()); wing.start(now); s.stop(now + d + 0.05); wing.stop(now + d + 0.05);
  }

  creak(now, deep = false) { // wood flexing: a slow stick-slip pulse train
    const v = this.voice(now, 3, { reverb: deep ? 1 : 0.3, dist: 0.2 + this.rand() * 0.5 });
    const d = 0.4 + this.rand() * (deep ? 1 : 0.5);
    const f = deep ? 22 + this.rand() * 10 : 35 + this.rand() * 25;
    const o = this.osc('sawtooth', now, this.filterTo(v, 'bandpass', deep ? 500 : 900, 6), [[0, f], [d * 0.5, f * (1.3 + this.rand() * 0.4)], [d, f * 0.9]], [[0.05, deep ? 0.25 : 0.18], [d * 0.8, 0.15], [d, 0]], d);
    return o;
  }

  filterTo(dest, type, freq, q) { const f = this.filter(type, freq, q); f.connect(dest); return f; }

  drip(now) {
    const v = this.voice(now, 4, { reverb: 1.6, dist: this.rand() * 0.6 });
    const f = 900 + this.rand() * 1100;
    this.osc('sine', now, v, [[0, f], [0.05, f * 1.9]], [[0.003, 0.12], [0.06, 0]], 0.06);
  }

  clank(now) { // something metal shifting in the wreck: inharmonic, far and echoing
    const v = this.voice(now, 6, { reverb: 1.6, dist: 0.6 + this.rand() * 0.3 });
    const f = 140 + this.rand() * 80;
    [[1, 0.05], [2.76, 0.03], [5.4, 0.018], [8.93, 0.01]].forEach(([m, a]) => this.osc('sine', now, v, [[0, f * m], [2.5, f * m * 0.995]], [[0.004, a], [2.5, 0]], 2.5));
  }

  sparkle(now) {
    const v = this.voice(now, 4, { reverb: 1.3, dist: this.rand() * 0.5 });
    const f = [1760, 2093, 2637, 3136][Math.floor(this.rand() * 4)];
    this.osc('sine', now, v, [[0, f], [1.2, f]], [[0.005, 0.03], [1.2, 0]], 1.2);
    this.osc('sine', now + 0.12, v, [[0, f * 1.5], [1, f * 1.5]], [[0.005, 0.015], [1, 0]], 1);
  }

  groan(now) { // the Deep Drop shifting far below
    const v = this.voice(now, 8, { reverb: 1.5, dist: 0.7 });
    const f = 60 + this.rand() * 25;
    this.osc('triangle', now, this.filterTo(v, 'lowpass', 300, 1), [[0, f], [1.5, f * 1.3], [3.5, f * 0.85]], [[0.8, 0.2], [3, 0.12], [3.6, 0]], 3.6);
  }

  // ---------- crickets: a small chorus, each voice chirping on its own clock ----------
  crickets(now, level, time) {
    if (level <= 0 && !this.cricketVoices) return;
    if (!this.cricketVoices) {
      const c = this.ctx;
      this.cricketBus = c.createGain(); this.cricketBus.gain.value = 0; this.cricketBus.connect(this.outdoor);
      this.cricketVoices = [0, 1, 2, 3].map((i) => {
        const o = c.createOscillator(); o.frequency.value = 4300 + i * 260 + this.rand() * 150;
        const g = c.createGain(); g.gain.value = 0;
        let tail = o.connect(g);
        if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = [-0.7, 0.6, -0.2, 0.3][i]; tail = tail.connect(p); }
        tail.connect(this.cricketBus); o.start(now);
        return { g, next: now + this.rand(), period: 0.55 + this.rand() * 0.35, pulses: 3 + (i % 2), amp: 0.6 + this.rand() * 0.4 };
      });
    }
    this.glide('crickets', this.cricketBus.gain, level * BED_GAIN.crickets, now, 1.5);
    if (level <= 0) return;
    const pace = time === 'Dusk' ? 0.85 : 1; // warmer evenings, quicker chirps
    for (const v of this.cricketVoices) {
      while (v.next < now + 0.4) {
        for (let k = 0; k < v.pulses; k++) {
          const t = Math.max(now, v.next + k * 0.032);
          v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(v.amp, t + 0.006); v.g.gain.linearRampToValueAtTime(0, t + 0.022);
        }
        v.next += v.period * pace * (0.92 + this.rand() * 0.16);
        if (v.next < now) v.next = now + this.rand() * 0.3;
      }
    }
  }

  clockTick(now, on) {
    if (!on) { this.nextTick = 0; return; }
    if (!this.nextTick || this.nextTick < now) this.nextTick = now + 0.1;
    while (this.nextTick < now + 0.4) {
      const t = this.nextTick; const tock = Math.round(t) % 2 === 0;
      const s = this.ctx.createBufferSource(); s.buffer = this.buf.white;
      const bp = this.filter('bandpass', tock ? 2300 : 3100, 8); const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
      s.connect(bp).connect(g).connect(this.indoor); s.start(t, this.rand()); s.stop(t + 0.07);
      this.nextTick += 1;
    }
  }

  /** Call every frame with the current audio time, the frame time and the listener's situation. */
  update(now, dt, state) {
    const { beds, rates } = ambienceMix(state);
    this.mix = { beds, rates };
    for (const name of ['water', 'surf', 'wind', 'rain', 'storm', 'reeds', 'falls', 'grotto', 'deep', 'fire', 'bubbler']) this.setBed(name, beds[name], now);
    this.crickets(now, beds.crickets, state.time);
    this.clockTick(now, beds.clock > 0);
    this.glide('wet', this.wet.gain, beds.reverb, now, 1);
    this.glide('outdoor', this.outdoor.gain, beds.outdoor, now, 0.6);
    this.glide('muffle', this.muffle.frequency, 18000 * Math.pow(520 / 18000, beds.muffle), now, 0.6); // log scale: how ears hear pitch
    // Calls arrive at random, at their own average rates (a Poisson process per creature).
    for (const [name, rate] of Object.entries(rates)) {
      if (!(rate > 0)) { this.timers[name] = undefined; continue; }
      if (this.timers[name] === undefined) this.timers[name] = -Math.log(1 - this.rand()) / rate;
      this.timers[name] -= dt;
      if (this.timers[name] <= 0) {
        this.timers[name] = -Math.log(1 - this.rand()) / rate;
        const at = now + 0.05;
        if (name === 'creak') this.creak(at, clamp01(state.near?.wreck) > clamp01(state.near?.dock));
        else this[name](at);
      }
    }
  }
}
