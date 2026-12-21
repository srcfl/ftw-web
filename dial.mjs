// The plan dial on the home page: the example day in savings-model.mjs as the iPhone app
// draws its plan (PlanDial.swift and PlanDialFace.swift, HannesB's clock "G",
// 29 Nov 2026). One turn is twelve hours, 12 at the top and 6 at the foot. The face
// opens on the twelve hours from now. The battery's runs are one band, cyan where it
// charges and gold where it discharges, stronger with more power. The price is a grey
// ring in three inks by the thirds of the turn's prices. The sun is a thin arc inside the
// band with an orb where it is strongest, the car a dotted violet arc with its goal.
// This file holds the numbers and the words; home.js draws them.
import { hours, withPlan, battery } from './savings-model.mjs?v=svenska-1';

// The example's now: 23:00, so the turn holds the car's night, the battery's top-up at
// 03:00, its morning run and tomorrow's sun.
export const NOW = 23;
export const QUARTERS = 48;
const TURN = 2 * Math.PI;
const STEP = TURN / QUARTERS;
// The scale, the rim and the price ring leave this gap either side of the seam for the
// hand's knob (PlanDial.rimGapMs, 576 000 ms of twelve hours); the band and the sun 1°.
export const RIM_GAP = (576000 / 43200000) * TURN;
export const GAP = Math.PI / 180;
// The marks fade over the turn's last quarter, to a quarter of their strength.
export const FADE_SHARE = 0.25;
export const FADE_FLOOR = 0.25;
// The car's goal, as on Now: 80 % by 07:00.
export const CAR_GOAL = 80;

// The words in the page's language: on /sv/ the app's own Swedish (Dial.strings), with a
// decimal comma. Outside a browser, as in the tests, the words are English.
const sv = globalThis.document?.documentElement.lang === 'sv';
const W = sv
  ? { now: 'NU', next: 'NÄSTA', tomorrow: 'I MORGON', charges: 'LADDAR', discharges: 'LADDAR UR', waits: 'VILAR', car: 'BIL', to: 'TILL', sun: 'SOL' }
  : { now: 'NOW', next: 'NEXT', tomorrow: 'TOMORROW', charges: 'CHARGES', discharges: 'DISCHARGES', waits: 'WAITS', car: 'CAR', to: 'TO', sun: 'SUN' };
const decimal = text => (sv ? text.replace('.', ',') : text);

const pad = n => String(n).padStart(2, '0');
const clock = h => `${pad(Math.floor(h) % 24)}:${pad(Math.round((h % 1) * 60))}`;
const kw = w => `${decimal(w.toFixed(1))} KW`;
const percent = p => `${Math.round(p)} %`;

// Clockwise from twelve: an hour on a twelve-hour clock.
export const clockAngle = hour => ((hour % 12) / 12) * TURN;
export const seam = clockAngle(NOW);
// Quarter i's start, middle and end round the turn from the seam.
export const span = i => [i * STEP, (i + 1) * STEP];
export const angle = i => seam + (i + 0.5) * STEP;

const row = h => withPlan.rows[hours.indexOf(h)];

// Each quarter of the turn: the hour's plan, held across its four quarters. Positive
// battery kW charges it. The level runs from the hour's start to its end.
export const quarters = Array.from({ length: QUARTERS }, (_, i) => {
  const at = NOW + i / 4;
  const h = Math.floor(at) % 24;
  const r = row(h);
  const before = withPlan.rows[(hours.indexOf(h) + 23) % 24].stored;
  const level = (100 * (before + ((r.stored - before) * ((i % 4) + 1)) / 4)) / battery.capacity;
  const kind = r.battery > 0.05 ? 'stores' : r.battery < -0.05 ? 'gives' : 'waits';
  return { i, at, time: clock(at), hour: h, price: r.price, kind, w: Math.abs(r.battery), car: r.car > 0, sun: r.solar, level, tomorrow: at >= 24 };
});

// The car charges toward its goal; the goal sits on its last quarter.
const lastCar = quarters.findLastIndex(q => q.car);
quarters.forEach(q => { q.carGoal = q.i === lastCar ? CAR_GOAL : null; });

// A run of quarters that share a value.
function runs(value) {
  const out = [];
  for (const q of quarters) {
    const v = value(q);
    if (out.length && out.at(-1).value === v) out.at(-1).last = q.i;
    else out.push({ value: v, first: q.i, last: q.i });
  }
  return out.filter(run => run.value != null);
}

// The power a full band stands for: the most the battery moves, at least 1 kW.
export const fullW = Math.max(1, ...withPlan.rows.map(r => Math.abs(r.battery)));
// The sun at its fullest in all the forecast covers.
export const sunFull = Math.max(1, ...withPlan.rows.map(r => r.solar));
export const reach = q => Math.min(1, q.w / fullW);
export const sunReach = q => Math.min(1, q.sun / sunFull);

export const batteryRuns = runs(q => (q.kind === 'waits' ? null : q.kind));
export const sunRuns = runs(q => (q.sun >= 0.05 ? 'sun' : null));

// The price ring's thirds, by the turn's own range, and their ink: the strip's, quieter.
const prices = quarters.map(q => q.price);
const lo = Math.min(...prices), hi = Math.max(...prices);
export const third = q => {
  const k = (q.price - lo) / (hi - lo || 1);
  return k < 1 / 3 ? 'cheap' : k < 2 / 3 ? 'middle' : 'dear';
};
export const priceInk = { cheap: 0.32 * 0.6, middle: 0.5 * 0.6, dear: 0.8 * 0.6 };
export const priceRuns = runs(third);

// A mark's strength round the turn: whole, then down to FADE_FLOOR over the last quarter.
export function fade(along) {
  const k = along / TURN;
  if (k <= 1 - FADE_SHARE) return 1;
  return 1 - ((k - (1 - FADE_SHARE)) / FADE_SHARE) * (1 - FADE_FLOOR);
}

// The scale: a mark at each quarter's edge, longer at the hour, none in the seam's gap.
export const scale = Array.from({ length: QUARTERS + 1 }, (_, i) => ({ along: i * STEP, hour: i % 4 === 0 }))
  .filter(m => m.along >= RIM_GAP && m.along <= TURN - RIM_GAP);

// "NOW" just past the seam and "+12 H" an hour short of its end, as the app sets them.
export const startWord = { text: W.now, angle: clockAngle(NOW + 12 / 60) };
export const endWord = { text: '+12 H', angle: clockAngle(NOW + 12 - 54 / 60) };

// The hours where a clock has figures, at the top, the right, the foot and the left,
// except one too close to the words at the seam or within half an hour behind the hand.
export const figures = [0, 3, 6, 9].map(k => {
  const along = (((clockAngle(k) - seam) % TURN) + TURN) % TURN;
  const at = NOW + (along / TURN) * 12;
  return { text: pad(Math.round(at) % 24), angle: clockAngle(k), at };
}).filter(f => Math.abs(f.at - (NOW + 12 / 60)) * 60 >= 14 && Math.abs(f.at - (NOW + 12 - 54 / 60)) * 60 >= 20 && NOW + 12 - f.at >= 0.5);

// "TOMORROW" on the rim, at the half hour nearest the middle of tomorrow's first sun, so
// the word sits between two hours and the sun cannot read as one that has just set. On a
// tie the earlier half hour, further from "+12 H".
const tomorrowSun = sunRuns.find(run => quarters[run.first].tomorrow);
export const tomorrowWord = tomorrowSun && (() => {
  const mid = (quarters[tomorrowSun.first].at + quarters[tomorrowSun.last].at + 0.25) / 2;
  const half = mid % 1 === 0 ? mid - 0.5 : Math.floor(mid) + 0.5;
  return { text: W.tomorrow, angle: clockAngle(half) };
})();

// What the battery does, in the app's one pair of words.
export const act = q => ({ stores: W.charges, gives: W.discharges, waits: W.waits })[q.kind];
export const tint = q => ({ stores: 'stores', gives: 'gives', waits: 'ink' })[q.kind];

// The middle with no finger down: what the battery does now, and next and from when.
const next = quarters.find(q => q.kind !== quarters[0].kind);
export const rest = [
  { label: W.now, text: act(quarters[0]), tint: tint(quarters[0]) },
  next ? { label: W.next, text: `${act(next)} ${next.time}`, tint: tint(next) } : { label: W.next, text: '–', tint: 'faint' }
];

// The middle under a finger: what the plan does then with the battery's level, and the
// car's charging or the sun the forecast expects.
export function under(q) {
  const first = { label: '', text: `${act(q)} · ${percent(q.level)}`, tint: tint(q) };
  let second;
  if (q.car) second = { label: W.car, text: q.carGoal ? `${W.to} ${percent(q.carGoal)}` : W.charges, tint: 'car' };
  else if (q.sun >= 0.05) second = { label: W.sun, text: `~${kw(q.sun)}`, tint: 'solar' };
  else second = { label: W.sun, text: '–', tint: 'faint' };
  return [first, second];
}

// The quarter the orb sits on: the one a finger chose while it has sun, else the one the
// forecast expects the most from.
export function orb(selected) {
  if (selected != null && quarters[selected].sun >= 0.05) return selected;
  let best = null;
  for (const q of quarters) if (q.sun >= 0.05 && (best == null || q.sun > quarters[best].sun)) best = q.i;
  return best;
}

export const priceText = q => `${q.price} ÖRE/KWH`;
