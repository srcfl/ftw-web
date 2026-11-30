import test from 'node:test';
import assert from 'node:assert/strict';
import { hours, withPlan } from '../savings-model.mjs';
import * as D from '../dial.mjs';

const row = h => withPlan.rows[hours.indexOf(h)];

test('one turn is twelve hours from now, with 12 at the top and 6 at the foot', () => {
  assert.equal(D.quarters.length, 48);
  assert.equal(D.quarters[0].time, '23:00');
  assert.equal(D.quarters.at(-1).time, '10:45');
  assert.equal(D.clockAngle(0), 0);
  assert.equal(D.clockAngle(18), Math.PI);
  assert.equal(D.seam, D.clockAngle(D.NOW));
});

test('the figures stand where a clock has them, clear of the words at the seam', () => {
  assert.deepEqual(D.figures.map(f => f.text), ['00', '03', '06', '09']);
  assert.equal(D.startWord.text, 'NOW');
  assert.equal(D.endWord.text, '+12 H');
  // "+12 H" an hour short of the end, "NOW" just past the start.
  assert.ok(D.endWord.angle < D.seam && D.startWord.angle > D.seam);
  // Tomorrow's sun says so on the rim, between two hours.
  assert.equal(D.tomorrowWord.text, 'TOMORROW');
  assert.equal(D.tomorrowWord.angle, D.clockAngle(8.5));
});

test('the band follows the example plan: cyan where the battery charges, gold where it discharges', () => {
  for (const q of D.quarters) {
    const b = row(q.hour).battery;
    assert.equal(q.kind, b > 0.05 ? 'stores' : b < -0.05 ? 'gives' : 'waits', q.time);
  }
  assert.deepEqual(D.batteryRuns.map(r => `${r.value} ${D.quarters[r.first].time}`), ['gives 23:00', 'stores 03:00', 'gives 06:00', 'stores 09:00']);
  // Stronger with more power: the 3.6 kW top-up stands at full strength.
  assert.equal(D.reach(D.quarters.find(q => q.hour === 3)), 1);
});

test('the car charges in the cheap night hours, with its goal at the end', () => {
  const car = D.quarters.filter(q => q.car).map(q => q.hour);
  assert.deepEqual([...new Set(car)], [1, 2, 3, 4]);
  assert.equal(D.quarters.filter(q => q.carGoal).length, 1);
  assert.equal(D.quarters.find(q => q.carGoal).time, '04:45');
});

test('the price ring reads the thirds of the turn\'s prices, darker when dearer', () => {
  const dear = D.quarters.filter(q => D.third(q) === 'dear').map(q => q.hour);
  assert.deepEqual([...new Set(dear)], [7, 8, 9]);
  assert.ok(D.priceInk.cheap < D.priceInk.middle && D.priceInk.middle < D.priceInk.dear);
});

test('the middle speaks the app\'s one pair of words for the battery', () => {
  assert.deepEqual(D.rest.map(r => `${r.label} ${r.text}`), ['NOW DISCHARGES', 'NEXT WAITS 00:00']);
  const words = D.quarters.flatMap(q => D.under(q).map(r => r.text)).join(' ');
  assert.doesNotMatch(words, /STORES|GIVES/);
  assert.deepEqual(D.under(D.quarters.find(q => q.time === '03:00')).map(r => r.text), ['CHARGES · 14 %', 'CHARGES']);
  assert.deepEqual(D.under(D.quarters.find(q => q.time === '09:00')).map(r => `${r.label} ${r.text}`), [' CHARGES · 11 %', 'SUN ~1.3 KW']);
});

test('the sun\'s orb sits where the forecast expects the most, or on a finger with sun', () => {
  assert.equal(D.quarters[D.orb(null)].hour, 10);
  const nine = D.quarters.find(q => q.time === '09:15').i;
  assert.equal(D.orb(nine), nine);
  const night = D.quarters.find(q => q.time === '02:00').i;
  assert.equal(D.quarters[D.orb(night)].hour, 10);
});

test('the marks fade over the turn\'s last three hours, sharp at the hand', () => {
  assert.equal(D.fade(0), 1);
  assert.equal(D.fade(Math.PI), 1);
  assert.ok(Math.abs(D.fade(2 * Math.PI) - D.FADE_FLOOR) < 1e-9);
  assert.equal(D.scale.length, 47);
});
