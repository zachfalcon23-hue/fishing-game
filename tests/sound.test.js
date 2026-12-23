import test from 'node:test';
import assert from 'node:assert/strict';
import { ambienceMix } from '../src/soundscape.js';
import { MOODS, moodFor, fightIntensity, makeMotif, phraseBar } from '../src/music.js';

test('the hour decides who is calling', () => {
  const dawn = ambienceMix({ time: 'Dawn' }), day = ambienceMix({ time: 'Day' }), night = ambienceMix({ time: 'Night' });
  assert.ok(dawn.rates.bird > day.rates.bird && day.rates.bird > 0, 'dawn chorus is busiest');
  assert.equal(night.rates.bird, 0);
  assert.equal(day.beds.crickets, 0);
  assert.ok(night.beds.crickets > 0 && night.rates.owl > 0 && night.rates.loon > 0);
});

test('weather changes the pond: rain falls, wildlife shelters, fog muffles', () => {
  const clear = ambienceMix({ time: 'Day' }), storm = ambienceMix({ time: 'Day', weather: 'storm' }), fog = ambienceMix({ time: 'Day', weather: 'fog' });
  assert.equal(clear.beds.rain, 0);
  assert.ok(storm.beds.rain > 0 && storm.beds.storm > 0 && storm.beds.wind > clear.beds.wind);
  assert.ok(storm.rates.bird < clear.rates.bird);
  assert.ok(fog.beds.muffle > clear.beds.muffle);
});

test('each spot has its own voice, and rooms shut the outdoors out', () => {
  const at = (id) => ambienceMix({ time: 'Day', near: { [id]: 1 } });
  assert.ok(at('dock').rates.creak > 0 && at('wreck').rates.clank > 0 && at('cave').rates.drip > 0);
  assert.ok(at('falls').beds.falls > 0 && at('grotto').beds.grotto > 0 && at('deep').beds.deep > 0 && at('sandbar').beds.surf > 0);
  assert.ok(at('cave').beds.reverb > at('dock').beds.reverb * 3, 'the cave echoes');
  for (const place of ['shack', 'aquarium']) {
    const m = ambienceMix({ place, time: 'Night', near: {} });
    assert.ok(Object.values(m.rates).every((r) => r === 0), `${place}: no animals indoors`);
    assert.ok(m.beds.outdoor < 0.5);
  }
});

test('mixes stay finite for missing or odd input', () => {
  for (const s of [undefined, {}, { near: { dock: NaN, reeds: 9 } }]) {
    const { beds, rates } = ambienceMix(s);
    assert.ok([...Object.values(beds), ...Object.values(rates)].every((v) => Number.isFinite(v) && v >= 0));
  }
});

test('themes follow place, hour and storm', () => {
  assert.equal(moodFor({ time: 'Night' }), 'night');
  assert.equal(moodFor({ time: 'Day', weather: 'storm' }), 'storm');
  assert.equal(moodFor({ place: 'shack', weather: 'storm' }), 'shack');
  for (const m of Object.values(MOODS)) assert.ok(m.chords.length === 4 && m.scale.length >= 6);
});

test('fight music pushes harder with tension, rarity and boss stage', () => {
  const calm = fightIntensity({ tension: 0.4, rank: 0, stage: 0 });
  assert.ok(fightIntensity({ tension: 0.9, rank: 0, stage: 0 }) > calm);
  assert.ok(fightIntensity({ tension: 0.4, rank: 4, stage: 2 }) > fightIntensity({ tension: 0.4, rank: 4, stage: 0 }));
  assert.ok(fightIntensity({ tension: 1, rank: 4, stage: 2 }) <= 1);
});

test('phrases develop one motif and never leave the scale', () => {
  for (let k = 0; k < 200; k++) {
    const motif = makeMotif(Math.random, 0.5);
    assert.ok(motif.length >= 1);
    assert.deepEqual(phraseBar(motif, 0), phraseBar(motif, 3), 'the opening idea returns');
    for (let bar = 0; bar < 4; bar++) for (const n of phraseBar(motif, bar)) assert.ok(n.degree >= 0 && n.degree <= 6 && n.at < 8);
  }
});
