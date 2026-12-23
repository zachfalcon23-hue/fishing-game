// The living sky: how the pond looks at any moment of the day and as weather builds. Pure functions, no DOM.

export const SKIES = {
  Dawn: { stops: ['#1f2350', '#5b3d78', '#c46c86', '#ffb27f'], sun: '#ffd9a0', sunY: 0.78, cloud: ['#ffc6b0', '#7c5a8c'], stars: 0.25, light: '#ffb98a' },
  Day: { stops: ['#2f78c8', '#4f9ddd', '#8fcdf0', '#d6f1ff'], sun: '#fff8dc', sunY: 0.18, cloud: ['#ffffff', '#9fb8d6'], stars: 0, light: '#fff3d0' },
  Dusk: { stops: ['#14123a', '#4a2560', '#b8456a', '#ff9150'], sun: '#ffb070', sunY: 0.86, cloud: ['#ff9f7a', '#4b2a5c'], stars: 0.35, light: '#ff8a50' },
  Night: { stops: ['#03081c', '#0a1940', '#173062', '#2c5288'], sun: '#eef6ff', sunY: 0.22, cloud: ['#8fb0d8', '#1a2c50'], stars: 1, light: '#a8c8ff' },
};
export const STORM_SKY = ['#151a26', '#232b3c', '#384457', '#56637a'];
const STORM_CLOUD = ['#6b7890', '#1a2030'];
const TIME_GRADE = {
  Dawn: [['screen', '#3a2e5c', 0.35], ['soft-light', '#ff9a78', 0.75], ['multiply', '#f0d0e0', 0.25]],
  Day: [['screen', '#4f7fa8', 0.32], ['soft-light', '#fff0c0', 0.7], ['overlay', '#7fa0b0', 0.25]],
  Dusk: [['soft-light', '#ff6a3a', 0.6], ['multiply', '#c080b8', 0.35], ['screen', '#2a1030', 0.15]],
  Night: [['multiply', '#d8e4ff', 0.12]],
};
const WEATHER_GRADE = {
  rain: [['multiply', '#7d8ea6', 0.35]],
  fog: [['screen', '#8c9eaa', 0.2], ['saturation', '#808080', 0.2]],
  storm: [['multiply', '#4f5a70', 0.6]],
};
const HAZE = { Dawn: ['#5b3d78', 0.55], Day: ['#8fb8d8', 0.6], Dusk: ['#4a2560', 0.55], Night: ['#2c5288', 0.55] };
const ORDER = ['Dawn', 'Day', 'Dusk', 'Night'];

const clamp01 = (n) => Math.max(0, Math.min(1, n || 0));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
export function mixHex(a, b, t) {
  const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(lerp((p >> s) & 255, (q >> s) & 255, clamp01(t)));
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

/** Each part of the day holds its own look, then melts into the next over its last 45%. */
const HOLD = 0.55;

/** How strongly each kind of weather shows, given the weather now and the front on its way. */
export function weatherTarget(weather = 'clear', front = null) {
  const w = { rain: 0, fog: 0, storm: 0, cloud: 0 };
  const a = front ? clamp01(front.amount) : 0;
  if (weather in w) w[weather] = 1 - a * 0.45;
  if (front && front.weather in w) w[front.weather] = a * 0.38; // the signs, not the thing itself
  const base = { clear: 0, rain: 0.75, fog: 0.5, storm: 1 };
  w.cloud = lerp(base[weather] ?? 0, base[front?.weather] ?? base[weather] ?? 0, a * 0.7);
  return w;
}

/** Everything the painter needs for a moment: pos is 0..4 through the day, wx is from weatherTarget (usually eased). */
export function skyAt(pos, wx = weatherTarget()) {
  const p = ((pos % 4) + 4) % 4;
  const i = Math.floor(p), k = smooth((p - i - HOLD) / (1 - HOLD));
  const from = ORDER[i], to = ORDER[(i + 1) % 4];
  const A = SKIES[from], B = SKIES[to];
  const storm = clamp01(wx.storm);
  // The sun and moon take turns: one sinks below the ridge before the other climbs.
  let moon = from === 'Night', y = lerp(A.sunY, B.sunY, k);
  if (from === 'Dusk' || from === 'Night') {
    moon = from === 'Dusk' ? k >= 0.5 : k < 0.5;
    y = k < 0.5 ? lerp(A.sunY, 1.2, k * 2) : lerp(1.2, B.sunY, k * 2 - 1);
  }
  const is = (name) => (from === name ? 1 - k : 0) + (to === name ? k : 0);
  return {
    from, to, k,
    day: is('Day'), night: is('Night'),
    stops: A.stops.map((c, n) => mixHex(mixHex(c, B.stops[n], k), STORM_SKY[n], storm)),
    cloudTint: A.cloud.map((c, n) => mixHex(mixHex(c, B.cloud[n], Math.round(k * 8) / 8), STORM_CLOUD[n], Math.round(storm * 6) / 6)),
    sun: moon ? SKIES.Night.sun : from === 'Night' ? B.sun : to === 'Night' ? A.sun : mixHex(A.sun, B.sun, k),
    moon, bodyY: y,
    stars: lerp(A.stars, B.stars, k), light: mixHex(A.light, B.light, k),
    cloudy: clamp01(wx.cloud), rain: clamp01(wx.rain), fog: clamp01(wx.fog), storm,
    // Falling rain only starts once the front has truly arrived.
    pour: clamp01((Math.max(wx.rain, wx.storm) - 0.42) / 0.45),
  };
}

/** Colour-grading steps for the painted layers. Rounded so each layer is repainted a few times per change, not every frame. */
export function gradeSteps(sky, haze = 0) {
  const k = Math.round(sky.k * 10) / 10;
  const q = (v) => Math.round(v * 6) / 6;
  const ops = [];
  const add = (list, amount) => { if (amount > 0) for (const [op, color, alpha] of list) ops.push([op, color, Math.round(alpha * amount * 1000) / 1000]); };
  add(TIME_GRADE[sky.from], 1 - k); add(TIME_GRADE[sky.to], k);
  for (const w of ['rain', 'fog', 'storm']) add(WEATHER_GRADE[w], q(sky[w]));
  if (haze > 0) {
    const [ca, ha] = HAZE[sky.from], [cb, hb] = HAZE[sky.to];
    ops.push(['screen', mixHex(mixHex(ca, cb, k), STORM_SKY[2], q(sky.storm)), Math.round(haze * lerp(ha, hb, k) * 1000) / 1000]);
  }
  ops.slot = haze;
  return ops;
}

/** Move the shown time of day towards the real one, always forwards, like a gentle time-lapse. */
export function chaseDay(shown, target, dt) {
  const ahead = (((target - shown) % 4) + 4) % 4;
  if (ahead > 3.9) return target % 4; // a hair behind: just settle
  return (shown + Math.min(ahead, dt * Math.min(0.45, 0.05 + ahead * 0.8))) % 4;
}
