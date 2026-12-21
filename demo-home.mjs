// The simulated home on the home page's iPhone: the example day in savings-model.mjs, at
// four moments, one reading a second. Positive kW comes into the home, negative leaves it.
// The grid covers whatever the rest leave, so every reading balances; while the plan holds
// the grid at zero, the battery follows the house instead, as FTW's control does.
import { hours, spot, fees, load, withPlan, battery as pack } from './savings-model.mjs?v=svenska-1';

// The words in the page's language: on /sv/ the app's own Swedish (Localizable.strings and
// Plan.strings), with a decimal comma. Outside a browser, as in the tests, they are English.
const sv = globalThis.document?.documentElement.lang === 'sv';
const W = sv
  ? {
    cheapHours: 'laddar under billiga timmar', ready: 'klar', waitsCheap: 'väntar på billiga timmar',
    producing: 'Producerar', resting: 'Vilar', discharging: 'Laddar ur', charging: 'Laddar',
    buying: 'Köper', selling: 'Säljer', balanced: 'I balans',
    topPrice: 'TOPPRIS', duringPass: 'under passet', source: 'KÄLLA', theSun: 'Solen', nothingBought: 'inget köpt',
    avgPrice: 'SNITTPRIS', fromGrid: 'från nätet', battery: 'BATTERI', discharges: 'Laddar ur', charges: 'Laddar',
    until: 'till', level: 'NIVÅ', inAll: kwh => `totalt ${kwh} kWh`
  }
  : {
    cheapHours: 'charging in the cheap hours', ready: 'ready', waitsCheap: 'waits for cheap hours',
    producing: 'Producing', resting: 'Resting', discharging: 'Discharging', charging: 'Charging',
    buying: 'Buying', selling: 'Selling', balanced: 'Balanced',
    topPrice: 'TOP PRICE', duringPass: 'during the pass', source: 'SOURCE', theSun: 'The sun', nothingBought: 'nothing bought',
    avgPrice: 'AVG PRICE', fromGrid: 'from the grid', battery: 'BATTERY', discharges: 'Discharges', charges: 'Charges',
    until: 'until', level: 'LEVEL', inAll: kwh => `${kwh} kWh in all`
  };
const decimal = text => (sv ? text.replace('.', ',') : text);

const at = (h, key) => withPlan.rows[hours.indexOf(h)][key];

// The plan's own hours: its sun, battery, car and grid at 03, 07, 12 and 18.
const moment = (hour, clock, extra) => ({
  hour, clock,
  use: load[hours.indexOf(hour)],
  solar: at(hour, 'solar'),
  battery: -at(hour, 'battery'),
  grid: at(hour, 'grid'),
  car: -at(hour, 'car'),
  ...extra
});

export const moments = [
  moment(3, '03:05', { soc: 11, carSoc: 66, carWord: W.cheapHours }),
  moment(7, '07:30', { soc: 17, carSoc: 80, carWord: W.ready }),
  moment(12, '12:40', { soc: 42, carSoc: 80, carWord: W.ready }),
  moment(18, '18:20', { soc: 34, carSoc: 51, carWord: W.waitsCheap })
];

// Each moment holds for `hold` seconds, then the readings move to the next over `ramp`.
export const hold = 7;
export const ramp = 3;
const period = hold + ramp;

const idleKw = 0.042;
const quiet = kw => (Math.abs(kw) > idleKw ? kw : 0);

// A small, repeatable wobble per reading, so the figures live without random numbers.
const wobble = (n, k) => 1 + Math.sin(n * 12.9898 + k * 78.233) * 0.012;

// The reading at second n.
export function reading(n) {
  const i = Math.floor(n / period) % moments.length;
  const into = n % period;
  const a = moments[i], b = moments[(i + 1) % moments.length];
  const k = into < hold ? 0 : (into - hold) / ramp;
  const mix = key => a[key] + (b[key] - a[key]) * k;
  const use = mix('use') * wobble(n, 0);
  const solar = quiet(mix('solar') * wobble(n, 1));
  const car = quiet(mix('car') * wobble(n, 3));
  const held = Math.abs(mix('grid')) <= idleKw;
  const battery = quiet(held ? use - solar - car : mix('battery') * wobble(n, 2));
  const now = k < 0.5 ? a : b;
  return {
    n, use, solar, battery, car,
    grid: quiet(use - solar - battery - car),
    soc: Math.round(mix('soc')),
    carSoc: Math.round(mix('carSoc')),
    clock: now.clock,
    hour: now.hour,
    carWord: now.carWord,
    // The moment's own level, for the pass, which holds still while the figures move.
    held: now.soc
  };
}

// A figure as the app shows it: 10 W steps under 1 kW, 0.1 kW to 10 kW, whole kW past that.
export function figure(kw) {
  const w = Math.abs(kw) * 1000;
  if (w <= idleKw * 1000) return ['0', 'W'];
  if (w < 995) return [String(Math.round(w / 10) * 10), 'W'];
  if (w < 9950) return [decimal((w / 1000).toFixed(1)), 'kW'];
  return [String(Math.round(w / 1000)), 'kW'];
}

const flows = kw => Math.abs(kw) > idleKw;

// What each node says, and which way its light runs.
export function nodes(r) {
  return [
    { id: 'solar', kw: r.solar, towardHome: true, tone: 'solar', word: flows(r.solar) ? W.producing : W.resting },
    { id: 'battery', kw: r.battery, towardHome: r.battery > 0, tone: r.battery > idleKw ? 'gives' : 'stores',
      word: `${flows(r.battery) ? (r.battery > 0 ? W.discharging : W.charging) : W.resting} · ${r.soc} %` },
    { id: 'grid', kw: r.grid, towardHome: r.grid > 0, tone: 'grid', word: flows(r.grid) ? (r.grid > 0 ? W.buying : W.selling) : W.balanced },
    { id: 'car', kw: r.car, towardHome: false, tone: 'car', word: `${flows(r.car) ? W.charging : W.resting} · ${r.carSoc} %` }
  ];
}

// Now's strip, as the app draws it (PlanStripDrawing.swift and PlanPass.swift):
// the next twelve hours a quarter at a time from the moment's quarter, the battery's run
// under way or next as the pass the strip opens on, and the three figures under it.
const pad = n => String(n).padStart(2, '0');
const label = at => `${pad(Math.floor(at) % 24)}:${pad(Math.round((at % 1) * 60) % 60)}`;
const kindOf = b => (b > 0.05 ? 'stores' : b < -0.05 ? 'gives' : null);

export function strip(r) {
  const [hh, mm] = r.clock.split(':').map(Number);
  const now = hh + mm / 60;
  const start = hh + Math.floor(mm / 15) / 4;
  const quarters = Array.from({ length: 48 }, (_, i) => {
    const at = start + i / 4;
    const row = withPlan.rows[hours.indexOf(Math.floor(at) % 24)];
    return { i, at, hour: Math.floor(at) % 24, price: row.price, kind: kindOf(row.battery), car: row.car > 0 };
  });
  // Each quarter's third of the twelve hours' prices: the bars' ink.
  const prices = quarters.map(q => q.price), lo = Math.min(...prices), hi = Math.max(...prices);
  for (const q of quarters) {
    const k = (q.price - lo) / (hi - lo || 1);
    q.third = k < 1 / 3 ? 'cheap' : k < 2 / 3 ? 'middle' : 'dear';
  }
  // The price stands on zero, under a round top just over the dearest.
  let top = 1;
  for (let p = 1; top < hi; p *= 10) top = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8].map(m => m * p).find(v => v >= hi) ?? top;
  // Runs of the battery and of the car, as the lanes draw them.
  const runs = key => {
    const out = [];
    for (const q of quarters) {
      const v = q[key] || null;
      if (v && out.length && out.at(-1).value === v && out.at(-1).last === q.i - 1) out.at(-1).last = q.i;
      else if (v) out.push({ value: v, first: q.i, last: q.i });
    }
    return out;
  };
  const battery = runs('kind'), car = runs('car');
  // The pass: the battery's run under way or next.
  const run = battery[0];
  let pass = null;
  if (run) {
    const from = quarters[run.first].at, to = quarters[run.last].at + 0.25;
    const underWay = run.first === 0;
    const gives = run.value === 'gives';
    const rows = quarters.slice(run.first, run.last + 1);
    const hourRows = [...new Set(rows.map(q => q.hour))].map(h => withPlan.rows[hours.indexOf(h)]);
    // The energy it moves from now on.
    let kwh = 0;
    for (const q of rows) {
      const a = Math.max(q.at, now), b = q.at + 0.25;
      if (b > a) kwh += Math.abs(withPlan.rows[hours.indexOf(q.hour)].battery) * (b - a);
    }
    const before = withPlan.rows[(hours.indexOf(Math.floor(from) % 24) + 23) % 24].stored;
    const after = withPlan.rows[hours.indexOf(Math.floor(to - 0.01) % 24)].stored;
    const pct = x => Math.round((100 * x) / pack.capacity);
    const level = `${underWay ? r.held ?? r.soc : pct(before)} → ${pct(after)} %`;
    const most = Math.max(...rows.map(q => q.price));
    const mean = Math.round(rows.reduce((sum, q) => sum + q.price, 0) / rows.length);
    const sunny = hourRows.every(h => h.grid <= 0.05);
    const third = gives
      ? { title: W.topPrice, value: `${most} öre`, sub: W.duringPass }
      : sunny
        ? { title: W.source, value: W.theSun, sub: W.nothingBought }
        : { title: W.avgPrice, value: `${mean} öre`, sub: W.fromGrid };
    pass = {
      kind: run.value, first: run.first, last: run.last,
      figures: [
        { title: W.battery, tint: run.value, value: gives ? W.discharges : W.charges, sub: underWay ? `${W.until} ${label(to)}` : `${label(from)}–${label(to)}` },
        { title: W.level, value: level, sub: W.inAll(decimal(kwh.toFixed(1))) },
        third
      ]
    };
  }
  return { now, start, quarters, top, battery, car, pass, priceNow: spot[hours.indexOf(hh)] + fees };
}
