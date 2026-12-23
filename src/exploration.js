// Reedbed Hollow: the marsh behind the cattails. World layout, movement and rules. Pure functions; no DOM or save access.
//
// Boardwalks (paths) join mossy islands over dark water. You can stand on either.

const P = {
  gate: [170, 1360], post: [540, 1210], cross: [900, 1060], nook: [700, 1480], maze: [820, 690], mirror: [440, 480], loft: [500, 860],
  satchel: [1290, 1130], back: [1180, 1420], heart: [1660, 960], camp: [1260, 520], ridge: [1640, 380], lookout: [2080, 520], bend: [2130, 1060], well: [2050, 1370], far: [1620, 1400],
};
export const HOLLOW = Object.freeze({
  width: 2400, height: 1700, corridor: 50, speed: 270, start: { x: 170, y: 1360 },
  paths: [
    [P.gate, [350, 1330], P.post, [720, 1120], P.cross],
    [P.cross, [860, 880], P.maze, [640, 560], P.mirror],
    [P.maze, [640, 800], P.loft],
    [P.post, [600, 1360], P.nook],
    [P.cross, [1100, 1130], P.satchel, [1480, 1060], P.heart],
    [P.satchel, [1220, 1310], P.back],
    [P.maze, [1050, 620], P.camp, [1440, 430], P.ridge, [1870, 420], P.lookout],
    [P.heart, [1660, 680], P.ridge],
    [P.heart, [1900, 980], P.bend, [2120, 1270], P.well],
    [P.back, [1400, 1440], P.far, [1840, 1450], P.well],
  ],
  islands: [
    [...P.gate, 105], [...P.post, 100], [...P.cross, 130], [...P.nook, 95], [...P.maze, 115], [...P.mirror, 150], [...P.loft, 85],
    [...P.satchel, 105], [...P.back, 150], [...P.heart, 150], [...P.camp, 135], [...P.ridge, 95], [...P.lookout, 130], [...P.bend, 100], [...P.well, 155], [...P.far, 95],
  ],
  discoveries: [
    { id: 'trail-marker', x: 540, y: 1185, radius: 80, title: 'Old Trail Marker', icon: 'sign', note: 'A weathered marker points deeper into the reeds. Two sets of initials are carved in the back: W and N.' },
    { id: 'lost-satchel', x: 1300, y: 1100, radius: 82, title: 'Wiggs’ Lost Satchel', icon: 'satchel', note: 'A bait-stained satchel, dry as the day it was dropped. Someone has been coming by to hang it back up.' },
    { id: 'hidden-pool', x: 1125, y: 1360, radius: 80, title: 'Sheltered Backwater', icon: 'stone', note: 'A quiet pool beyond the main trail. The water is so still that the Goops come up to look at you.' },
    { id: 'old-camp', x: 1240, y: 480, radius: 85, title: 'A Camp, Not So Old', icon: 'camp', note: 'A ring of stones and a swept floor. The ashes are cold, but not very. There is one good chair.' },
    { id: 'lookout', x: 2090, y: 490, radius: 90, title: 'Reedbed Lookout', icon: 'lookout', note: 'From up here you can see all of North Pond, and the river that feeds it, winding away north.' },
  ],
  /** Quiet water where you can use the hand net, once a day each. `night` pools are livelier after dark. */
  pools: [
    { id: 'mirror', name: 'Mirror Pool', x: 440, y: 242, rx: 180, ry: 94, stand: [440, 425], spots: ['dock', 'lily'], top: 2 },
    { id: 'backwater', name: 'Sheltered Backwater', x: 1190, y: 1628, rx: 205, ry: 72, stand: [1190, 1478], spots: ['reeds'], top: 2 },
    { id: 'moonwell', name: 'The Moonwell', x: 2060, y: 1594, rx: 190, ry: 84, stand: [2060, 1430], spots: ['reeds', 'lily'], top: 3, night: true },
  ],
  /** Things Nell left behind. They glint only when you are close. */
  keepsakes: [
    { id: 'cup', x: 205, y: 1425, name: 'Dented Thermos Cup', note: 'Half of a pair. The other half hangs on a nail behind Old Wiggs’ counter.' },
    { id: 'button', x: 745, y: 1528, name: 'Yellow Coat Button', note: 'Yellow, four holes, one bite mark. You know a coat missing exactly this.' },
    { id: 'chart', x: 455, y: 905, name: 'Hand-drawn Star Chart', note: 'Most of these constellations are made up. The brightest star is labelled “Gerald”.' },
    { id: 'hook', x: 350, y: 545, name: 'Bent Lucky Hook', note: 'Tied with a neat little knot, much neater than any of Wiggs’.' },
    { id: 'tag', x: 1335, y: 585, name: 'Brass Oar Tag', note: 'GLOOPY GALE, No. 2 of 2. The N has been polished more than the rest.' },
    { id: 'pencil', x: 1705, y: 330, name: 'Stub of a Pencil', note: 'The same soft lead as the notes in the bottles. It’s been sharpened lately.' },
    { id: 'photo', x: 1580, y: 1455, name: 'Water-stained Photograph', note: 'Two young people on a terrible boat, both laughing. On the back: “nine good summers”.' },
    { id: 'whistle', x: 2195, y: 1120, name: 'Tin Whistle', note: 'It plays two notes. Something out in the reeds answers with the same two.' },
  ],
  /** Where bait plants can grow. A few of these sprout each day. */
  forage: [
    [330, 1290, 'mud'], [610, 1165, 'sugar'], [640, 1450, 'glow'], [965, 1130, 'mud'], [830, 1010, 'sugar'], [900, 745, 'frost'], [760, 620, 'glow'], [560, 800, 'sugar'], [540, 545, 'frost'],
    [1215, 1180, 'mud'], [1280, 1390, 'glow'], [1600, 1040, 'ember'], [1745, 900, 'sugar'], [1175, 575, 'ember'], [1590, 440, 'frost'], [2010, 600, 'ember'], [2150, 985, 'mud'], [1960, 1430, 'glow'], [1660, 1340, 'ember'], [2130, 1330, 'glow'],
  ],
});
export const FORAGE_PER_DAY = 7;
export const FOG = Object.freeze({ cell: 100, cols: 24, rows: 17, sight: 260 });
export const KEEPSAKE_ESSENCE = 25;
export const KEEPSAKES_REWARD = Object.freeze({ essence: 400, skin: 'gale' });

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export function segmentDistance(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = dx * dx + dy * dy;
  const t = d ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / d, 0, 1) : 0;
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
}
/** Can you stand here? `margin` is how far from the middle of a boardwalk still counts. */
export function isHollowWalkable(x, y, margin = HOLLOW.corridor) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > HOLLOW.width || y > HOLLOW.height) return false;
  const inset = HOLLOW.corridor - margin;
  // Islands are drawn as slightly flattened mounds, so they are walked that way too.
  return HOLLOW.islands.some(([ix, iy, r]) => Math.hypot(x - ix, (y - iy) / 0.78) <= r - inset)
    || HOLLOW.paths.some((path) => path.slice(1).some((point, i) => segmentDistance(x, y, path[i], point) <= margin));
}
const BODY = HOLLOW.corridor * 0.72;
export function moveHollowPlayer(position, direction, dt) {
  const x = Number.isFinite(position?.x) ? position.x : HOLLOW.start.x;
  const y = Number.isFinite(position?.y) ? position.y : HOLLOW.start.y;
  const dx = Number(direction?.x) || 0, dy = Number(direction?.y) || 0;
  const length = Math.max(1, Math.hypot(dx, dy)); // a half-pushed stick walks slowly
  const step = HOLLOW.speed * clamp(Number(dt) || 0, 0, 0.08);
  if (!dx && !dy) return { x, y, moving: false };
  const ux = dx / length * step, uy = dy / length * step;
  if (isHollowWalkable(x + ux, y + uy, BODY)) return { x: x + ux, y: y + uy, moving: true };
  // At an edge, follow it: try turning a little further each way before giving up.
  for (const a of [0.45, -0.45, 0.95, -0.95, 1.35, -1.35]) {
    const c = Math.cos(a), s = Math.sin(a), k = c * 0.95;
    const nx = x + (ux * c - uy * s) * k, ny = y + (ux * s + uy * c) * k;
    if (isHollowWalkable(nx, ny, BODY)) return { x: nx, y: ny, moving: true };
  }
  return { x, y, moving: false };
}

/** Walking route to a tapped point, as a list of waypoints (breadth-first over a coarse grid). */
const GRID = 25;
export function routeTo(from, to) {
  const cols = Math.ceil(HOLLOW.width / GRID), rows = Math.ceil(HOLLOW.height / GRID);
  const open = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && isHollowWalkable((c + 0.5) * GRID, (r + 0.5) * GRID, BODY);
  const nearest = (p, reach) => {
    let best = null, bd = Infinity; const c0 = Math.floor(p.x / GRID), r0 = Math.floor(p.y / GRID);
    for (let r = r0 - reach; r <= r0 + reach; r++) for (let c = c0 - reach; c <= c0 + reach; c++) {
      const d = Math.hypot((c + 0.5) * GRID - p.x, (r + 0.5) * GRID - p.y); if (d < bd && open(c, r)) { bd = d; best = [c, r]; }
    }
    return best;
  };
  const a = nearest(from, 3), b = nearest(to, 7);
  if (!a || !b) return [];
  const id = ([c, r]) => r * cols + c, prev = new Map([[id(a), null]]), queue = [a];
  for (let i = 0; i < queue.length; i++) {
    const [c, r] = queue[i]; if (c === b[0] && r === b[1]) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = [c + dc, r + dr]; if (prev.has(id(n)) || !open(...n) || (dc && dr && (!open(c + dc, r) || !open(c, r + dr)))) continue;
      prev.set(id(n), [c, r]); queue.push(n);
    }
  }
  if (!prev.has(id(b))) return [];
  const cells = []; for (let at = b; at; at = prev.get(id(at))) cells.unshift({ x: (at[0] + 0.5) * GRID, y: (at[1] + 0.5) * GRID });
  // Cut corners wherever you could walk straight there.
  const clear = (p, q) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 4); for (let i = 1; i <= n; i++) if (!isHollowWalkable(p.x + (q.x - p.x) * i / n, p.y + (q.y - p.y) * i / n, BODY - 3)) return false; return true; };
  const out = []; let at = { x: from.x, y: from.y }, i = 0;
  while (i < cells.length) { let j = cells.length - 1; while (j > i && !clear(at, cells[j])) j -= 1; out.push(cells[j]); at = cells[j]; i = j + 1; }
  return out;
}

const within = (p, o, r) => Math.hypot(p.x - o.x, p.y - o.y) <= r;
export function nearbyHollowDiscovery(position, discoveries = HOLLOW.discoveries) {
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return null;
  return discoveries.find((item) => within(position, item, item.radius)) || null;
}

/** What today's marsh is growing: indexes into HOLLOW.forage, the same all day and different tomorrow. */
export function forageToday(day) {
  let s = (Math.imul(day | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  const rand = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
  const all = HOLLOW.forage.map((_, i) => i), out = [];
  while (out.length < FORAGE_PER_DAY) out.push(all.splice(Math.floor(rand() * all.length), 1)[0]);
  return out.sort((a, b) => a - b);
}

// ----- mist -----
const fogSize = FOG.cols * FOG.rows;
/** Clear the mist around a point. `seen` is a Set of cell numbers; returns true when something new was uncovered. */
export function clearMist(seen, x, y, sight = FOG.sight) {
  let fresh = false; const n = Math.ceil(sight / FOG.cell), c0 = Math.floor(x / FOG.cell), r0 = Math.floor(y / FOG.cell);
  for (let r = r0 - n; r <= r0 + n; r++) for (let c = c0 - n; c <= c0 + n; c++) {
    if (c < 0 || r < 0 || c >= FOG.cols || r >= FOG.rows || Math.hypot((c + 0.5) * FOG.cell - x, (r + 0.5) * FOG.cell - y) > sight) continue;
    const k = r * FOG.cols + c; if (!seen.has(k)) { seen.add(k); fresh = true; }
  }
  return fresh;
}
/** Share of the parts you can reach that have been uncovered, 0..1. */
export function explored(seen) {
  let all = 0, got = 0;
  for (let k = 0; k < fogSize; k++) {
    const x = (k % FOG.cols + 0.5) * FOG.cell, y = (Math.floor(k / FOG.cols) + 0.5) * FOG.cell;
    if (!HOLLOW.islands.some(([ix, iy]) => Math.hypot(ix - x, iy - y) < 150)) continue;
    all += 1; if (seen.has(k)) got += 1;
  }
  return got / all;
}

// ----- the hand net -----
/** Three shadows circle the pool. Bigger ones are rarer and quicker. */
export function makeNetting(pool, picks, rng = Math.random) {
  return {
    pool: pool.id, tries: 2, t: 0, done: false, caught: null,
    fish: picks.map((goop, i) => ({ goop: goop.id, rank: goop.rank, a: (i / picks.length) * Math.PI * 2 + rng(), dir: i % 2 ? -1 : 1, speed: 0.75 + goop.rank * 0.32 + rng() * 0.25, wobble: rng() * 6, size: 0.8 + goop.rank * 0.18 })),
  };
}
/** Where a shadow is, in pool units (-1..1 each way). The net waits at the near edge: x 0, y 0.55. */
export function netFish(f, t) {
  const a = f.a + f.dir * f.speed * (t + Math.sin(t * 1.3 + f.wobble) * 0.35), r = 0.62 + Math.sin(t * 0.7 + f.wobble) * 0.12;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, heading: a + f.dir * Math.PI / 2 };
}
export const NET = Object.freeze({ x: 0, y: 0.55, reach: 0.3 });
/** Swing the net. Returns { hit, score } where score (0..1) is how well it was centred. */
export function swingNet(n) {
  if (n.done) return null;
  let best = null;
  for (const f of n.fish) { const p = netFish(f, n.t), d = Math.hypot(p.x - NET.x, p.y - NET.y); if (d <= NET.reach && (!best || d < best.d)) best = { f, d }; }
  n.tries -= 1;
  if (best) { n.done = true; n.caught = best.f.goop; return { hit: best.f.goop, score: 1 - best.d / NET.reach }; }
  if (n.tries <= 0) n.done = true;
  return { hit: null, score: 0 };
}

// ----- saves -----
/** The older side-save held only a position and discoveries; both shapes are accepted. */
export function sanitizeHollowSave(value) {
  const ids = (list, known) => (Array.isArray(list) ? [...new Set(list.filter((id) => known.some((k) => k.id === id)))] : []);
  const v = value && typeof value === 'object' ? value : {};
  const at = { x: Number(v.position?.x), y: Number(v.position?.y) };
  return {
    position: isHollowWalkable(at.x, at.y, BODY) ? at : { ...HOLLOW.start },
    discovered: ids(v.discovered, HOLLOW.discoveries), keepsakes: ids(v.keepsakes, HOLLOW.keepsakes),
    day: Number.isInteger(v.day) && v.day > 0 ? v.day : 0,
    picked: Array.isArray(v.picked) ? [...new Set(v.picked.filter((i) => Number.isInteger(i) && i >= 0 && i < HOLLOW.forage.length))] : [],
    netted: ids(v.netted, HOLLOW.pools), rewarded: v.rewarded === true,
    seen: Array.isArray(v.seen) ? [...new Set(v.seen.filter((k) => Number.isInteger(k) && k >= 0 && k < fogSize))] : [],
  };
}
