import test from 'node:test';
import assert from 'node:assert/strict';
import { skyAt, gradeSteps, weatherTarget, chaseDay, SKIES } from '../src/sky.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
test('the sky never jumps through a whole day', () => {
  let last = skyAt(0);
  for (let p = 0.01; p <= 4.001; p += 0.01) {
    const s = skyAt(p);
    s.stops.forEach((c, i) => rgb(c).forEach((v, k) => assert.ok(Math.abs(v - rgb(last.stops[i])[k]) < 14, `stop ${i} at ${p}`)));
    assert.ok(Math.abs(s.bodyY - last.bodyY) < 0.09, `sun or moon jumps at ${p}`);
    if (s.moon !== last.moon) assert.ok(s.bodyY > 1.05, 'they swap only while below the ridge');
    last = s;
  }
  assert.deepEqual(skyAt(1.2).stops, SKIES.Day.stops, 'each part of the day holds its look');
});

test('a coming storm darkens the sky but no rain falls until it arrives', () => {
  const calm = weatherTarget('clear'), near = weatherTarget('clear', { weather: 'storm', amount: 1 }), here = weatherTarget('storm');
  assert.ok(near.cloud > calm.cloud && near.storm > 0 && near.storm < here.storm);
  assert.equal(skyAt(1, near).pour, 0);
  assert.equal(skyAt(1, here).pour, 1);
  assert.ok(weatherTarget('rain', { weather: 'clear', amount: 1 }).rain < 1, 'rain thins before it clears');
});

test('layers are repainted a handful of times per change, not every frame', () => {
  const seen = new Set();
  for (let p = 1; p < 2; p += 0.001) seen.add(JSON.stringify(gradeSteps(skyAt(p), 0.2)));
  assert.ok(seen.size > 4 && seen.size <= 12, `${seen.size} repaints`);
});

test('shown time only moves forwards and catches up', () => {
  let shown = 3.9; for (let i = 0; i < 1200; i++) { const n = chaseDay(shown, 0.3, 1 / 60); const step = (n - shown + 4) % 4; assert.ok(step < 0.02 || step > 4 - 1e-9); shown = n; }
  assert.ok(Math.abs(shown - 0.3) < 0.02);
});
