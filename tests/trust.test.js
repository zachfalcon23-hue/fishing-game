import test from 'node:test';
import assert from 'node:assert/strict';
import { TRUST_LEVELS, trustLevel, trustMods, trustFor, worthMounting, grownSize, friendFor, PLAQUES } from '../src/trust.js';
import { FishingGame, SaveStore, PHASES, GOOPS } from '../src/game.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const newGame = (rng = () => 0.5) => new FishingGame({ rng, saveStore: new SaveStore(mem(), 't') });
/** Land a given Goop straight away. */
function land(g, id, { size = 30 } = {}) {
  g.phase = PHASES.IDLE; g.cast(); g.goop = GOOPS.find((x) => x.id === id);
  g.phase = PHASES.BITE; g.timer = 0.9; g.prevReel = false; g.update(0.01, { reel: true });
  g.fight.size = size; g.finishCatch();
}

test('trust rises through every level and perks only ever add up', () => {
  assert.equal(trustLevel(0).lv, 0); assert.equal(trustLevel(15).lv, 1); assert.equal(trustLevel(1e5).next, null);
  let last = trustMods(0);
  for (const l of TRUST_LEVELS) { const m = trustMods(l.at); assert.ok(m.bite <= last.bite && m.force <= last.force && m.shiny >= last.shiny && m.legend >= last.legend); last = m; }
  assert.ok(trustFor({ rarity: 'Epic', grade: 'Flawless' }) > trustFor({ rarity: 'Common', grade: 'Rough' }));
});

test('the first of its kind moves into the tank; after that you choose', () => {
  const g = newGame();
  land(g, 'gloop'); assert.equal(g.choice, null);
  land(g, 'gloop'); assert.ok(g.choice); const c = g.choice, e = g.state.essence;
  assert.equal(g.keepCatch(), true); assert.equal(g.state.essence, e + c.keep); assert.equal(g.state.trust, 0);
  assert.equal(g.phase, PHASES.IDLE); assert.equal(g.keepCatch(), false, 'only once'); assert.equal(g.letGo(), false);
  land(g, 'gloop'); g.letGo(); assert.equal(g.state.trust, 1);
});

test('casting on lets the last one go without a word', () => {
  const g = newGame(); land(g, 'gloop'); land(g, 'gloop'); g.phase = PHASES.CAUGHT;
  assert.equal(g.cast(), true); assert.equal(g.state.trust, 1); assert.equal(g.choice, null); assert.equal(g.phase, PHASES.CAST);
});

test('a friend you let go comes back bigger, and is counted once', () => {
  const g = newGame(); land(g, 'puddlit'); land(g, 'puddlit', { size: 20 }); g.letGo();
  const id = 'puddlit', f = g.state.friends[0]; assert.equal(f.goop, id); assert.equal(f.times, 1);
  g.friend = f; g.goop = GOOPS.find((x) => x.id === id); g.phase = PHASES.BITE; g.timer = 0.9; g.prevReel = false; g.events.length = 0;
  g.update(0.01, { reel: true });
  assert.ok(g.fight.size > 20); assert.ok(g.events.some((e) => e.type === 'friend'));
  g.finishCatch(); assert.deepEqual(g.lastCatch.friend, { from: 20, times: 1 });
  g.letGo(); assert.equal(g.state.friends.length, 1); assert.equal(g.state.friends[0].times, 2); assert.ok(g.state.friends[0].size > 20);
});

test('friends visit now and then, never at once, and only where their kind lives', () => {
  const friends = [{ goop: 'a', size: 9, times: 1, cast: 10 }]; const pool = new Set(['a']); const m = { friends: 1 };
  assert.equal(friendFor(friends, pool, 11, m, () => 0), null); assert.equal(friendFor(friends, new Set(['b']), 50, m, () => 0), null);
  assert.ok(friendFor(friends, pool, 50, m, () => 0)); assert.equal(friendFor(friends, pool, 50, m, () => 0.5), null);
  assert.ok(grownSize(100, 100, () => 0.9) <= 120 && grownSize(20, 100, () => 0) > 20);
});

test('three plaques; a fourth takes the place of the humblest, and each pays a little', () => {
  const g = newGame(); assert.equal(worthMounting({ rarity: 'Common', shiny: true }), false);
  const base = g.mods().essence;
  for (const [goop, rarity] of [['puddlit', 'Uncommon'], ['mistfin', 'Rare'], ['kinggloop', 'Legendary'], ['lunaray', 'Epic']]) {
    g.choice = { goop, rarity, grade: 'Prized', size: 40, spot: 'dock', day: 1, mount: true, keep: 1, trust: 1 }; assert.ok(g.mountCatch());
  }
  assert.equal(g.state.plaques.length, PLAQUES); assert.ok(!g.state.plaques.some((p) => p.goop === 'puddlit'));
  assert.ok(Math.abs(g.mods().essence / base - 1.06) < 1e-9);
  const s = g.saveStore.load(); assert.equal(s.plaques.length, 3);
});

test('damaged trust data is repaired', () => {
  const g = newGame(); Object.assign(g.state, { trust: -4, friends: [{ goop: 'fake', size: 3 }, null, { goop: 'gloop', size: 12 }], plaques: 'x' });
  g.saveStore.save(g.state); const s = g.saveStore.load();
  assert.equal(s.trust, 0); assert.equal(s.friends.length, 1); assert.deepEqual(s.plaques, []);
});
