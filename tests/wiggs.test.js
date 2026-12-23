import test from 'node:test';
import assert from 'node:assert/strict';
import { TALES, CHAT, TALE_REWARD, chatLine, helloLine, newsLine, openTales } from '../src/wiggs.js';
import { FishingGame, SaveStore } from '../src/game.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const game = (rng = () => 0.4) => { const store = new SaveStore(mem(), 'w'); return new FishingGame({ rng, saveStore: store }); };

test('he does not repeat himself until he has run out, and speaks to the moment first', () => {
  const g = game(); const seen = new Set();
  for (let i = 0; i < 15; i++) { const t = g.chatWiggs(); assert.ok(t && !/undefined|null|NaN/.test(t), t); assert.ok(!seen.has(t), `repeated: ${t}`); seen.add(t); }
  const s = game(); s.state.weather = 'clear'; s.state.nextWeather = 'storm'; s.state.clock = 0.8;
  assert.match(s.chatWiggs(), /Storm coming/);
});

test('every line of small talk reads cleanly in every situation that allows it', () => {
  const base = game().wiggsContext();
  for (const time of ['Dawn', 'Day', 'Dusk', 'Night']) for (const weather of ['clear', 'rain', 'fog', 'storm']) for (const front of [null, 'clear', 'rain', 'fog', 'storm']) {
    const c = { ...base, time, weather, front, frenzy: 'Lily Cove', visitor: { goop: 'Emberkoi', spot: 'Lily Cove' }, buddy: 'Gloop', residents: 9, dex: 50, caught: 120, lost: 'Mistfin', told: TALES.map((t) => t.id) };
    for (const l of CHAT) if (!l.if || l.if(c)) assert.ok(!/undefined|null|NaN|\$\{/.test(l.t(c)), l.id);
    assert.ok(helloLine(c).length > 5);
  }
  assert.equal(new Set(CHAT.map((l) => l.id)).size, CHAT.length);
});

test('he leads with your biggest news since the last visit, once', () => {
  const g = game(); g.visitWiggs(); g.state.wiggs.visit = 1000;
  g.state.catchLog = [{ goop: 'gloop', rarity: 'Common', at: 2000, size: 10 }, { goop: 'kinggloop', rarity: 'Legendary', at: 1500, size: 90, qualityGrade: 'Sound' }];
  assert.match(newsLine(g.wiggsContext()), /King Gloop/i);
  assert.match(g.visitWiggs(), /King Gloop/i);
  assert.equal(g.wiggsContext().news, null, 'told once');
});

test('tales open as you play, pay once, and stay in the book', () => {
  const g = game(); assert.equal(g.openTales.length, 0);
  g.state.quest.i = 1; assert.equal(g.openTales[0].id, 't1');
  const e = g.state.essence;
  assert.equal(g.finishTale('t1'), true); assert.equal(g.state.essence, e + TALE_REWARD);
  assert.equal(g.finishTale('t1'), false); assert.equal(g.finishTale('t7'), false, 'cannot skip ahead');
  assert.deepEqual(g.saveStore.load().wiggs.told, ['t1']);
  for (const t of TALES) assert.ok(t.pages.length >= 3 && t.ask.a.length === 2 && t.end && t.hint);
  const all = { quest: 13, dex: 86, notes: 17, caught: 500, secrets: ['sandbar', 'cave', 'wreck'], told: [] };
  assert.equal(openTales(all).length, TALES.length, 'every tale can be reached');
});

test('damaged Wiggs data is repaired and never blocks a save', () => {
  const g = game(); g.state.wiggs = { told: ['t1', 'nope', 4], heard: 'x', visit: 'soon', lost: 'fake' };
  g.saveStore.save(g.state); const w = g.saveStore.load().wiggs;
  assert.deepEqual(w.told, ['t1']); assert.deepEqual(w.heard, []); assert.equal(w.visit, 0); assert.equal(w.lost, null);
});

test('he hears about the rare ones that got away', () => {
  const g = game(); g.state.wiggs.lost = 'mistfin';
  const said = []; for (let i = 0; i < 6; i++) said.push(g.chatWiggs());
  assert.equal(said.filter((t) => /Mistfin/.test(t)).length, 1); assert.equal(g.state.wiggs.lost, null);
});
