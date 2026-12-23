import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOLLOW, FOG, FORAGE_PER_DAY, NET, isHollowWalkable, moveHollowPlayer, nearbyHollowDiscovery, sanitizeHollowSave, segmentDistance,
  routeTo, forageToday, clearMist, explored, makeNetting, netFish, swingNet,
} from '../src/exploration.js';
import { FishingGame, SaveStore } from '../src/game.js';

const start = HOLLOW.start;
/** Walk a route with real movement steps. */
function walk(to) {
  let p = { ...start }; const route = routeTo(p, to); assert.ok(route.length, `no route to ${to.x},${to.y}`);
  for (const w of route) for (let i = 0; i < 900 && Math.hypot(w.x - p.x, w.y - p.y) > 8; i++) p = moveHollowPlayer(p, { x: (w.x - p.x) / 20, y: (w.y - p.y) / 20 }, 1 / 60);
  return p;
}

test('you can walk to every discovery, keepsake, plant and pool from the gate', () => {
  for (const d of HOLLOW.discoveries) assert.equal(nearbyHollowDiscovery(walk(d))?.id, d.id, d.id);
  for (const k of HOLLOW.keepsakes) { const p = walk(k); assert.ok(Math.hypot(p.x - k.x, p.y - k.y) < 60, `${k.id} ends ${Math.round(Math.hypot(p.x - k.x, p.y - k.y))} away`); }
  HOLLOW.forage.forEach(([x, y], i) => { const p = walk({ x, y }); assert.ok(Math.hypot(p.x - x, p.y - y) < 55, `forage ${i}`); });
  for (const w of HOLLOW.pools) { const p = walk({ x: w.stand[0], y: w.stand[1] }); assert.ok(Math.hypot(p.x - w.stand[0], p.y - w.stand[1]) < 60, w.id); assert.equal(isHollowWalkable(w.x, w.y), false, 'pools are water'); }
});

test('movement is even in every direction, slides along edges and never leaves the boards', () => {
  const a = moveHollowPlayer(start, { x: 1, y: 0 }, 0.05), b = moveHollowPlayer(start, { x: 0.7, y: -0.72 }, 0.05);
  assert.ok(Math.abs(Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y)) < 0.5);
  assert.equal(moveHollowPlayer(start, { x: 0, y: 0 }, 0.05).moving, false);
  let p = { ...start }; for (let i = 0; i < 4000; i++) { const t = i / 37; p = moveHollowPlayer(p, { x: Math.cos(t * 0.31), y: Math.sin(t) }, 1 / 60); assert.ok(isHollowWalkable(p.x, p.y)); }
  assert.equal(segmentDistance(3, 4, [0, 0], [0, 0]), 5);
});

test('each day grows a different handful of plants', () => {
  assert.deepEqual(forageToday(4), forageToday(4)); assert.equal(new Set(forageToday(4)).size, FORAGE_PER_DAY);
  const seen = new Set(); for (let d = 1; d < 30; d++) forageToday(d).forEach((i) => seen.add(i));
  assert.equal(seen.size, HOLLOW.forage.length, 'every patch has its day');
});

test('mist clears where you walk, for good', () => {
  const seen = new Set(); assert.equal(clearMist(seen, start.x, start.y), true); assert.equal(clearMist(seen, start.x, start.y), false);
  assert.ok(explored(seen) > 0 && explored(seen) < 0.3);
  for (let k = 0; k < FOG.cols * FOG.rows; k++) seen.add(k); assert.equal(explored(seen), 1);
});

test('the net only catches what is under it, and gives two tries', () => {
  const picks = [{ id: 'a', rank: 0 }, { id: 'b', rank: 1 }, { id: 'c', rank: 2 }];
  const n = makeNetting({ id: 'mirror' }, picks, () => 0.5); let hits = 0;
  for (let t = 0; t < 40; t += 0.05) { const m = structuredClone(n); m.t = t; const r = swingNet(m); const near = m.fish.some((f) => { const p = netFish(f, t); return Math.hypot(p.x - NET.x, p.y - NET.y) <= NET.reach; }); assert.equal(!!r.hit, near); if (r.hit) hits += 1; }
  assert.ok(hits / 800 > 0.15 && hits / 800 < 0.7, `mashing works ${(hits / 8).toFixed(0)}% of the time`);
  const e = makeNetting({ id: 'mirror' }, [], () => 0.5); swingNet(e); assert.equal(e.done, false); swingNet(e); assert.equal(e.done, true); assert.equal(swingNet(e), null);
});

test('old and damaged saves are repaired', () => {
  const s = sanitizeHollowSave({ position: { x: 900, y: 200 }, discovered: ['trail-marker', 'bogus', 'trail-marker'], picked: [1, 99, 'x'], seen: [3, -1, 3], keepsakes: ['cup', 'zz'] });
  assert.deepEqual(s.position, start); assert.deepEqual(s.discovered, ['trail-marker']); assert.deepEqual(s.picked, [1]); assert.deepEqual(s.seen, [3]); assert.deepEqual(s.keepsakes, ['cup']);
  assert.deepEqual(sanitizeHollowSave(null).discovered, []);
});

const game = () => { const m = new Map(); return new FishingGame({ rng: () => 0.4, saveStore: new SaveStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }, 'h') }); };
test('foraging fills the bait box once per plant and regrows the next day', () => {
  const g = game(), i = g.hollowPlants()[0], bait = HOLLOW.forage[i][2], before = g.state.baits[bait] || 0;
  assert.equal(g.pickPlant(i), bait); assert.equal(g.state.baits[bait], before + 1); assert.equal(g.pickPlant(i), null);
  assert.ok(!g.hollowPlants().includes(i)); g.state.day += 1; assert.equal(g.hollowPlants().length, FORAGE_PER_DAY);
});
test('finding everything of Nell’s pays once and unlocks her paint', () => {
  const g = game(), e = g.state.essence; let last;
  for (const k of HOLLOW.keepsakes) last = g.findKeepsake(k.id);
  assert.equal(last.all, true); assert.ok(g.state.owned.skins.includes('gale')); assert.equal(g.state.essence, e + 8 * 25 + 400);
  assert.equal(g.findKeepsake('cup'), null); assert.ok(g.saveStore.load().hollow.rewarded);
});
test('a netted Goop is a real catch, once a day per pool', () => {
  const g = game(); assert.equal(g.canNet('mirror'), true); const n = g.startNetting('mirror'); assert.equal(n.fish.length, 3); assert.equal(g.canNet('mirror'), false);
  const caught = g.state.stats.caught, id = n.fish[0].goop; assert.equal(g.netCatch(id, 0.95), true);
  assert.equal(g.state.stats.caught, caught + 1); assert.ok(g.state.dex[id].count === 1); assert.equal(g.lastCatch.netted, true);
  g.state.day += 1; assert.equal(g.canNet('mirror'), true);
});
