import test from 'node:test';
import assert from 'node:assert/strict';
import { inCidr, onCampus, median, buildingIds } from '../lib/campus.js';
import { tier } from '../js/tier.js';
import { memoryRedis } from '../lib/redis.js';
import map from '../api/map.js';
import measure from '../api/measure.js';

const call = async (h, req) => { let out; const res = { setHeader() {}, status(c) { out = { code: c }; return this; }, json(o) { out.body = o; return this; } }; await h({ headers: {}, ...req }, res); return out; };

test('campus gate', () => {
  assert.ok(onCampus('130.74.200.9'));
  assert.ok(!onCampus('130.75.0.1') && !onCampus('73.1.2.3') && !onCampus('::1') && !onCampus('junk'));
  assert.ok(inCidr('10.0.0.255', '10.0.0.0/24') && !inCidr('10.0.1.0', '10.0.0.0/24'));
});
test('median', () => { assert.equal(median([3, 1, 2]), 2); assert.equal(median([1, 2, 3, 4]), 2.5); assert.equal(median([]), null); });
test('tiers', () => { assert.equal(tier(400), 'g-dark'); assert.equal(tier(75), 'g-light'); assert.equal(tier(20), 'y-dark'); assert.equal(tier(5), 'r-med'); assert.equal(tier(0.5), 'r-dark'); });
test('api: gate, validation, round trip', async () => {
  const b = [...buildingIds][0], good = { b, d: 120, u: 40, l: 15, j: 2 };
  assert.equal((await call(map, { headers: { 'x-real-ip': '8.8.8.8' } })).code, 403);
  const campus = { headers: { 'x-real-ip': '130.74.5.5' } };
  assert.equal((await call(measure, { ...campus, method: 'POST', body: { ...good, b: 'nope' } })).code, 400);
  assert.equal((await call(measure, { ...campus, method: 'POST', body: { ...good, d: 99999 } })).code, 400);
  assert.equal((await call(measure, { ...campus, method: 'POST', body: good })).code, 200);
  const m = await call(map, campus);
  assert.equal(m.body.buildings[b].down, 120);
});
test('heat hue runs red -> green', async () => {
  const { heatHue } = await import('../js/tier.js');
  assert.equal(heatHue(1), 0); assert.equal(heatHue(300), 125);
  assert.ok(heatHue(20) > heatHue(10) && heatHue(10) > heatHue(5));
});
