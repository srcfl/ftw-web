import { hours, withoutPlan, withPlan } from '/savings-model.mjs?v=app-1';
import { mountNow, mountFlow } from '/phone.mjs?v=app-1';
import { nodes, figure } from '/demo-home.mjs?v=app-1';
import * as D from '/dial.mjs?v=app-1';

// The page's language: /sv/ is the same page in Swedish, with a decimal comma.
const sv = document.documentElement.lang === 'sv';
const decimal = text => (sv ? text.replace('.', ',') : text);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const el = (tag, className, style) => Object.assign(document.createElement(tag), className ? { className } : {}, style ? { style } : {});

// Run a callback once an element is on screen.
function whenSeen(element, callback, threshold = 0.35) {
  if (!element) return;
  if (!('IntersectionObserver' in window)) return callback();
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); callback(); }
  }, { threshold });
  observer.observe(element);
}

// The receipt and the example conversation play once they are on screen.
$$('.receipt, .transcript').forEach(element => whenSeen(element, () => element.classList.add('in'), 0.3));

// The app's Now, drawn live in the hero, with its flow running behind the phone and the
// four kinds of energy read out round it: the same reading, each second, in its colour.
const heroScreen = $('.hero [data-now]');
if (heroScreen) {
  const kinds = Object.fromEntries($$('.hero [data-kind]').map(box => [box.dataset.kind, box]));
  mountNow(heroScreen, r => {
    for (const item of nodes(r)) {
      const box = kinds[item.id];
      if (!box) continue;
      const [value, unit] = figure(item.kw);
      $('b', box).textContent = value;
      $('.kind-figure span', box).textContent = unit;
      $('.kind-word', box).textContent = item.word;
      box.style.setProperty('--tone', `var(--${item.tone})`);
    }
  });
  mountFlow($('.hero'), heroScreen);
}

// The menu marks the part of the page in view, as the app's tab bar marks its screen.
const menuLinks = $$('.nav-links a[href^="#"]');
const parts = menuLinks.map(link => $(link.getAttribute('href'))).filter(Boolean);
if ('IntersectionObserver' in window && parts.length) {
  const mark = id => menuLinks.forEach(link => link.toggleAttribute('aria-current', link.getAttribute('href') === id));
  const spy = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) mark(`#${entry.target.id}`);
  }, { rootMargin: '-45% 0px -54% 0px' });
  parts.forEach(part => spy.observe(part));
  spy.observe($('.hero'));
}

/* The example day */
const runs = { without: withoutPlan, with: withPlan };
const stories = sv ? {
  without: 'Bilen laddar så fort den kopplas in, när priset är som högst. Batteriet tar slut tidigt på kvällen och väntar på solen.',
  with: 'Bilen laddar från 01:00 till 05:00, de billigaste timmarna. Batteriet driver huset hela kvällen, fyller på klockan 03 och tar morgonen.'
} : {
  without: 'The car charges as soon as it plugs in, at the day’s peak. The battery runs empty early in the evening and waits for the sun.',
  with: 'The car charges from 01:00 to 05:00, the cheapest hours. The battery covers the house all evening, tops up at 03:00 and covers the morning.'
};
const chart = $('#day-chart');
if (chart) {
  const maxPrice = Math.max(...withoutPlan.rows.map(row => row.price));
  const maxBuy = Math.max(...Object.values(runs).flatMap(run => run.rows.map(row => row.grid)));
  const plotWrap = el('div', 'plot-wrap');
  const plot = el('div', 'plot');
  plotWrap.append(el('span'), plot);
  const columns = hours.map((hour, i) => {
    const column = el('div', 'col');
    const price = el('span', 'price');
    price.style.setProperty('--h', `${(withoutPlan.rows[i].price / maxPrice) * 100}%`);
    const buy = el('span', 'buy');
    buy.style.setProperty('--d', `${i * 18}ms`);
    const tag = el('span', 'tag');
    column.append(price, buy, tag);
    plot.append(column);
    return { buy, tag };
  });
  const lanes = el('div', 'lanes');
  const lane = name => {
    const row = el('div', 'lane');
    row.append(Object.assign(el('span'), { textContent: name }));
    const cells = hours.map((hour, i) => { const cell = el('i'); cell.style.setProperty('--d', `${i * 18}ms`); row.append(cell); return cell; });
    lanes.append(row);
    return cells;
  };
  const carCells = lane(sv ? 'Bil' : 'Car');
  const batteryCells = lane(sv ? 'Batteri' : 'Battery');
  const sunCells = lane(sv ? 'Sol' : 'Sun');
  const axis = el('div', 'axis');
  axis.append(el('span'));
  hours.forEach((hour, i) => axis.append(Object.assign(el('span'), { textContent: i % 4 === 0 ? String(hour).padStart(2, '0') : '' })));
  chart.append(plotWrap, lanes, axis);

  sunCells.forEach((cell, i) => {
    const sun = withoutPlan.rows[i].solar;
    cell.style.setProperty('--c', 'var(--solar)');
    cell.style.setProperty('--o', sun ? 0.25 + 0.75 * (sun / 2.8) : 0);
    if (!sun) cell.classList.add('off');
  });

  const cost = $('#cost'), avg = $('#avg'), saved = $('#saved'), story = $('#story');
  const shown = { cost: withoutPlan.cost, avg: withoutPlan.cost / withoutPlan.bought };
  let tween = 0;
  function count(to) {
    const from = { ...shown };
    const start = performance.now();
    cancelAnimationFrame(tween);
    const step = now => {
      const t = still ? 1 : Math.min(1, (now - start) / 900);
      const e = 1 - Math.pow(1 - t, 3);
      shown.cost = from.cost + (to.cost - from.cost) * e;
      shown.avg = from.avg + (to.avg - from.avg) * e;
      cost.textContent = decimal(shown.cost.toFixed(2));
      avg.textContent = decimal(shown.avg.toFixed(2));
      if (t < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  }

  // A run of tall bars side by side carries one figure, on its highest bar, so no two
  // figures touch.
  const tagged = rows => rows.map((row, i) => {
    const tall = r => r && r.grid >= 3;
    if (!tall(row)) return false;
    let a = i, b = i;
    while (tall(rows[a - 1])) a--;
    while (tall(rows[b + 1])) b++;
    const top = rows.slice(a, b + 1).reduce((best, r, k) => (r.grid > rows[best].grid ? a + k : best), a);
    return top === i;
  });

  function show(mode) {
    const run = runs[mode];
    const tags = tagged(run.rows);
    run.rows.forEach((row, i) => {
      const bought = Math.max(0, row.grid);
      const height = `${(bought / maxBuy) * 100}%`;
      columns[i].buy.style.setProperty('--h', height);
      columns[i].tag.style.setProperty('--h', height);
      columns[i].tag.textContent = tags[i] ? `${bought.toFixed(0)} kWh` : '';
      carCells[i].style.setProperty('--c', 'var(--car)');
      carCells[i].style.setProperty('--o', row.car ? 0.35 + 0.65 * (row.car / 11) : 0);
      carCells[i].classList.toggle('off', !row.car);
      const flow = row.battery;
      batteryCells[i].style.setProperty('--c', flow > 0 ? 'var(--stores)' : 'var(--gives)');
      batteryCells[i].style.setProperty('--o', Math.abs(flow) > 0.05 ? 0.4 + 0.6 * Math.min(1, Math.abs(flow) / 3.6) : 0);
      batteryCells[i].classList.toggle('off', Math.abs(flow) <= 0.05);
    });
    count({ cost: run.cost, avg: run.cost / run.bought });
    saved.hidden = mode !== 'with';
    story.textContent = stories[mode];
    $$('.toggle button').forEach(button => button.setAttribute('aria-checked', String(button.dataset.mode === mode)));
  }

  let touched = false;
  $$('.toggle button').forEach(button => button.addEventListener('click', () => { touched = true; show(button.dataset.mode); }));
  $('.toggle').addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const next = $('.toggle button[aria-checked="false"]');
    touched = true;
    show(next.dataset.mode);
    next.focus();
  });
  show('without');
  // Once on screen, show the plan after a moment, unless the reader got there first.
  whenSeen(chart, () => setTimeout(() => { if (!touched) show('with'); }, still ? 0 : 1400), 0.5);
}

/* The plan dial: the example day, drawn the way the app draws it (dial.mjs) */
const dial = $('#dial');
if (dial) {
  const ns = 'http://www.w3.org/2000/svg';
  // Colours and faces go through style, so the panel's custom properties apply in every browser.
  const styled = new Set(['stroke', 'fill', 'font-family', 'stop-color']);
  const svg = (tag, attrs = {}, parent) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) styled.has(k) ? node.style.setProperty(k, v) : node.setAttribute(k, v);
    if (parent) parent.append(node);
    return node;
  };
  // Hannes's drawing, 420 units across, as in the app.
  const C = 210;
  const R = { label: 190, rim: 168, price: 160, band: 138, bandWidth: 16, car: 120, sun: 108, sunWidth: 3, face: 96, faceInner: 88, handFrom: 100, handTo: 160 };
  const point = (a, r) => [C + r * Math.sin(a), C - r * Math.cos(a)];
  const arc = (a, b, r) => {
    const [x1, y1] = point(a, r), [x2, y2] = point(b, r);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  // An annular sector, for a quarter's colour under a run's rounded stroke.
  const sector = (a, b, r0, r1) => {
    const [x1, y1] = point(a, r1), [x2, y2] = point(b, r1), [x3, y3] = point(b, r0), [x4, y4] = point(a, r0);
    return `M ${x1} ${y1} A ${r1} ${r1} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${r0} ${r0} 0 0 0 ${x4} ${y4} Z`;
  };
  const along = i => D.span(i);
  const css = getComputedStyle(dial);
  const hex = name => css.getPropertyValue(name).trim();
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  // A colour laid over another at a strength, as one solid colour, so quarters that touch
  // show no seam.
  const over = (top, under, a) => `rgb(${rgb(top).map((c, k) => Math.round(under[k] + (c - under[k]) * a)).join(',')})`;
  const ground = rgb(hex('--ground'));
  const lay = (base, a) => rgb(hex('--ink3')).map((c, k) => Math.round(base[k] + (c - base[k]) * a));
  const plan = 0.75, sunPlan = 0.9;

  const defs = svg('defs', {}, dial);
  // A run's stroke, its round ends inside its time, as a mask over its quarters' colours.
  let masks = 0;
  const shaded = (runs, radius, width, colour, track) => {
    const g = svg('g', {}, dial);
    for (const run of runs) {
      const [a0] = along(run.first), [, a1] = along(run.last);
      const from = Math.max(a0, D.GAP), to = Math.min(a1, 2 * Math.PI - D.GAP);
      const cap = width / 2 / radius, mid = (from + to) / 2;
      const id = `dial-run-${masks++}`;
      const mask = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 420, height: 420 }, defs);
      svg('path', { d: arc(D.seam + Math.min(from + cap, mid), D.seam + Math.max(to - cap, mid + 0.0001), radius), fill: 'none', stroke: '#fff', 'stroke-width': width, 'stroke-linecap': 'round' }, mask);
      const fill = svg('g', { mask: `url(#${id})` }, g);
      // As the app's shade: each quarter's strength at its middle, running smoothly
      // between them, in thin slices.
      const top = hex(colour(D.quarters[run.first], run));
      const quarter = D.span(0)[1];
      const at = t => {
        const k = Math.min(run.last, Math.max(run.first, t / quarter - 0.5));
        const i = Math.floor(k), f = k - i;
        const s0 = strength(D.quarters[i]), s1 = strength(D.quarters[Math.min(run.last, i + 1)]);
        return (s0 + (s1 - s0) * f) * D.fade(t);
      };
      const slices = 6;
      for (let n = run.first * slices; n < (run.last + 1) * slices; n++) {
        const a = (n / slices) * quarter, b = ((n + 1) / slices) * quarter;
        svg('path', { d: sector(D.seam + a - 0.003, D.seam + b + 0.003, radius - width, radius + width), fill: over(top, track, at((a + b) / 2)) }, fill);
      }
    }
    return g;
  };
  let strength;

  // The rim and the scale outside it, stopping either side of the seam.
  svg('path', { d: arc(D.seam + D.RIM_GAP, D.seam + 2 * Math.PI - D.RIM_GAP, R.rim), fill: 'none', stroke: 'var(--ink)', 'stroke-opacity': 0.14, 'stroke-width': 1 }, dial);
  for (const m of D.scale) {
    const [x1, y1] = point(D.seam + m.along, m.hour ? 170 : 172), [x2, y2] = point(D.seam + m.along, m.hour ? 177 : 175);
    svg('line', { x1, y1, x2, y2, stroke: 'var(--ink3)', 'stroke-opacity': m.hour ? 1 : 0.5, 'stroke-width': m.hour ? 2 : 1.2, 'stroke-linecap': 'round' }, dial);
  }
  // The hours where a clock has them, and the words at the seam.
  const word = (text, a, r, size, fill, weight = 500) => {
    const [x, y] = point(a, r);
    return svg('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': size, 'font-weight': weight, 'font-family': 'var(--mono)', fill }, dial);
  };
  for (const f of D.figures) word(f.text, f.angle, R.label, 16, 'var(--ink2)').textContent = f.text;
  word(D.startWord.text, D.startWord.angle, R.label + 2, 15, 'var(--ink)', 700).textContent = D.startWord.text;
  word(D.endWord.text, D.endWord.angle, R.label - 2, 13, 'var(--ink3)').textContent = D.endWord.text;
  // "TOMORROW" round the rim beside tomorrow's sun, turned so it never stands on its head.
  if (D.tomorrowWord) {
    const letters = [...D.tomorrowWord.text], size = 12, a0 = D.tomorrowWord.angle;
    const lower = a0 > Math.PI / 2 && a0 < 1.5 * Math.PI;
    const pitch = ((size * 0.68) / R.label) * (lower ? -1 : 1);
    letters.forEach((letter, k) => {
      const a = a0 + (k - (letters.length - 1) / 2) * pitch;
      const [x, y] = point(a, R.label);
      const t = word(letter, a, R.label, size, 'var(--solar)', 500);
      t.setAttribute('transform', `rotate(${((lower ? a + Math.PI : a) * 180) / Math.PI} ${x} ${y})`);
      t.style.setProperty('fill-opacity', sunPlan);
      t.textContent = letter;
    });
  }

  // The tracks the band and the sun run along, whole round the turn.
  const bandTrack = lay(ground, 0.16), sunTrack = lay(ground, 0.2);
  svg('path', { d: arc(D.seam + D.GAP, D.seam + 2 * Math.PI - D.GAP, R.band), fill: 'none', stroke: `rgb(${bandTrack})`, 'stroke-width': R.bandWidth }, dial);
  svg('path', { d: arc(D.seam + D.GAP, D.seam + 2 * Math.PI - D.GAP, R.sun), fill: 'none', stroke: `rgb(${sunTrack})`, 'stroke-width': 1.5 }, dial);

  // The price: a thin ring in three inks, a little short of each step so the steps read.
  for (const run of D.priceRuns) {
    const trim = (1.2 * Math.PI) / 180;
    const a = Math.max(along(run.first)[0], D.RIM_GAP) + trim, b = Math.min(along(run.last)[1], 2 * Math.PI - D.RIM_GAP) - trim;
    const mid = (a + b) / 2;
    svg('path', { d: arc(D.seam + a, D.seam + Math.max(a + 0.0001, b), R.price), fill: 'none', stroke: 'var(--ink)', 'stroke-opacity': (D.priceInk[run.value] * D.fade(mid)).toFixed(3), 'stroke-width': 4, 'stroke-linecap': 'round' }, dial);
  }
  // The sun, brighter where the forecast expects more.
  strength = q => sunPlan * (0.15 + 0.85 * D.sunReach(q));
  shaded(D.sunRuns, R.sun, R.sunWidth, () => '--solar', sunTrack);
  // The battery's runs: cyan where it charges, gold where it discharges, stronger with power.
  strength = q => plan * (0.4 + 0.6 * D.reach(q));
  shaded(D.batteryRuns, R.band, R.bandWidth, (q, run) => (run.value === 'stores' ? '--stores' : '--gives'), bandTrack);
  // The car: a dot every other quarter while it charges, and its goal past the end.
  for (const q of D.quarters) {
    if (!q.car || q.i % 2) continue;
    const [x, y] = point(D.angle(q.i), R.car);
    svg('circle', { cx: x, cy: y, r: 2.6, fill: 'var(--car)', 'fill-opacity': plan * D.fade(D.span(q.i)[0]) }, dial);
  }
  for (const q of D.quarters.filter(q => q.carGoal)) {
    const text = `${q.carGoal} %`;
    const past = (text.length * 13 * 0.31 + 4) / R.car;
    word(text, D.angle(q.i) + past, R.car, 13, 'var(--car)').textContent = text;
  }

  // What moves: the orb, the disc that hides its inner half, the finger's arc and the hand.
  const halo = svg('radialGradient', { id: 'dial-orb' }, defs);
  [[0, 0.95], [0.35, 0.5], [1, 0]].forEach(([offset, a]) => svg('stop', { offset, 'stop-color': 'var(--solar)', 'stop-opacity': a }, halo));
  const orb = svg('g', {}, dial);
  svg('circle', { r: 17, fill: 'url(#dial-orb)' }, orb);
  svg('circle', { r: 4.6, fill: over(hex('--ink'), rgb(hex('--solar')), 0.55) }, orb);
  const disc = svg('radialGradient', { id: 'dial-disc', cx: 0.5, cy: 0.45, r: 0.6 }, defs);
  svg('stop', { offset: 0, 'stop-color': 'var(--raised)' }, disc);
  svg('stop', { offset: 1, 'stop-color': 'var(--ground)' }, disc);
  svg('circle', { cx: C, cy: C, r: R.face, fill: 'url(#dial-disc)', stroke: 'var(--hairline)', 'stroke-width': 1.5 }, dial);
  svg('circle', { cx: C, cy: C, r: R.faceInner, fill: 'none', stroke: 'var(--hairline)', 'stroke-opacity': 0.6, 'stroke-width': 1 }, dial);
  const finger = svg('path', { fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, dial);
  const hand = svg('line', { stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-linecap': 'round' }, dial);
  const knob = svg('circle', { r: 7, fill: 'var(--ink)', stroke: 'var(--ground)', 'stroke-width': 2.5 }, dial);
  // The middle: the price in mono over the time, and two lines under it.
  const line = (y, size, fill, weight = 500, family = 'var(--mono)') => svg('text', { x: C, y, 'text-anchor': 'middle', 'font-size': size, 'font-weight': weight, 'font-family': family, fill }, dial);
  // 15 units stand at 11 px or more wherever the dial is drawn.
  const price = line(C - 34, 15, 'var(--ink2)');
  const time = line(C + 8, 46, 'var(--ink)', 700, 'var(--sans)');
  const rows = [C + 31, C + 51].map(y => {
    const text = line(y, 15, 'var(--ink)');
    text.setAttribute('letter-spacing', '-0.3');
    const label = svg('tspan', {}, text), value = svg('tspan', {}, text);
    label.style.setProperty('fill', 'var(--ink3)');
    return { label, value };
  });
  const tints = { stores: 'var(--stores)', gives: 'var(--gives)', car: 'var(--car)', solar: 'var(--solar)', ink: 'var(--ink)', faint: 'var(--ink3)' };

  const show = selected => {
    const q = D.quarters[selected ?? 0];
    const a = selected == null ? D.seam : D.angle(selected);
    const [x1, y1] = point(a, R.handFrom), [x2, y2] = point(a, R.handTo), [kx, ky] = point(a, R.rim);
    Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => hand.setAttribute(k, v));
    knob.setAttribute('cx', kx); knob.setAttribute('cy', ky);
    if (selected == null) finger.setAttribute('d', '');
    else {
      const [s, e] = D.span(selected), pad = (0.6 * Math.PI) / 180;
      finger.setAttribute('d', arc(D.seam + s + pad, D.seam + Math.max(s + 2 * pad, e - pad), R.band + R.bandWidth / 2 + 5));
    }
    const o = D.orb(selected);
    orb.style.display = o == null ? 'none' : '';
    if (o != null) {
      const [ox, oy] = point(D.angle(o), R.sun), k = 0.55 + 0.55 * D.sunReach(D.quarters[o]);
      orb.setAttribute('transform', `translate(${ox} ${oy}) scale(${k})`);
    }
    price.textContent = D.priceText(q);
    time.textContent = selected == null ? `${String(D.NOW).padStart(2, '0')}:00` : q.time;
    (selected == null ? D.rest : D.under(q)).forEach((r, k) => {
      rows[k].label.textContent = r.label ? `${r.label} ` : '';
      rows[k].value.textContent = r.text;
      rows[k].value.style.setProperty('fill', tints[r.tint]);
    });
  };

  // A finger runs round the turn a quarter every 250 ms, then lifts for a moment, when the
  // middle says what the battery does now and next. Under Reduce Motion it rests at 03:00,
  // the quarter the example conversation asks about.
  const at3 = D.quarters.findIndex(q => q.hour === 3);
  show(at3);
  if (!still) whenSeen(dial, () => {
    let step = at3;
    setInterval(() => {
      step = (step + 1) % (D.QUARTERS + 16);
      show(step < D.QUARTERS ? step : null);
    }, 250);
  }, 0.3);
}
/* Assistant tabs */
const tabs = $$('.tabs [role="tab"]');
function select(tab, focus) {
  tabs.forEach(other => {
    const on = other === tab;
    other.setAttribute('aria-selected', String(on));
    other.tabIndex = on ? 0 : -1;
    $(`#${other.getAttribute('aria-controls')}`).hidden = !on;
  });
  if (focus) tab.focus();
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', event => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step) { event.preventDefault(); select(tabs[(i + step + tabs.length) % tabs.length], true); }
  });
});
$$('[data-assistant]').forEach(link => link.addEventListener('click', () => {
  const tab = $(`#tab-${link.dataset.assistant}`);
  if (tab) select(tab);
}));

$$('.copy').forEach(button => button.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($(button.dataset.copy).textContent);
    button.textContent = sv ? 'Kopierat' : 'Copied';
    button.classList.add('done');
  } catch {
    button.textContent = sv ? 'Markera den' : 'Select it';
  }
  setTimeout(() => { button.textContent = sv ? 'Kopiera' : 'Copy'; button.classList.remove('done'); }, 1800);
}));

/* The app tour: Now drawn live, then the app's own screens, one at a time */
const tour = $('#tour');
if (tour) {
  const slides = $$('.slide', tour);
  const steps = $$('.tour-steps button');
  const seconds = 5;
  let current = 0, timer = 0, seen = false;
  steps[0].parentElement.parentElement.style.setProperty('--slide', `${seconds}s`);
  mountNow($('[data-now]', tour));
  mountFlow($('#app'), $('.screen', tour));
  function go(n) {
    current = n;
    slides.forEach(slide => slide.classList.toggle('is-on', Number(slide.dataset.slide) === n));
    steps.forEach(step => step.setAttribute('aria-pressed', String(Number(step.dataset.slide) === n)));
    clearTimeout(timer);
    if (seen && !still) timer = setTimeout(() => go((current + 1) % slides.length), seconds * 1000);
  }
  steps.forEach(step => step.addEventListener('click', () => go(Number(step.dataset.slide))));
  whenSeen(tour, () => { seen = true; go(0); }, 0.4);
}

/* Waitlist and news sign-up */
const words = sv ? {
  gateway: 'Kolla inkorgen och bekräfta, om du inte redan står på listan. Sedan mejlar vi när det går att beställa.',
  news: 'Kolla inkorgen och bekräfta, om du inte redan står på listan. Sedan kommer nästa nyhet om FTW via mejl.',
  check: 'Kolla e-postadressen.',
  sending: 'Skickar',
  closed: 'Anmälan är stängd just nu. Gå med i Discord, eller mejla support@sourceful.energy.',
  offline: 'Kunde inte nå FTW. Kolla din anslutning och försök igen.'
} : {
  gateway: 'Check your inbox and confirm, unless you’re already on the list. Then we’ll email you when orders open.',
  news: 'Check your inbox and confirm, unless you’re already on the list. Then the next FTW news will reach you by email.',
  check: 'Check the email address.',
  sending: 'Sending',
  closed: 'Sign-up is closed right now. Join the Discord, or email support@sourceful.energy.',
  offline: 'Could not reach FTW. Check your connection and try again.'
};
$$('form.signup').forEach(form => form.addEventListener('submit', async event => {
  event.preventDefault();
  const status = $('.form-status', form);
  const email = form.elements.email;
  status.className = 'form-status';
  if (!email.value.trim() || !email.checkValidity()) {
    status.textContent = words.check;
    status.classList.add('err');
    email.focus();
    return;
  }
  const button = $('button[type="submit"]', form);
  button.disabled = true;
  // Sourceful's braille indicator while the request runs; it holds still under Reduce Motion.
  const frames = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
  let frame = 0;
  status.textContent = `${frames[0]} ${words.sending}`;
  const spin = still ? 0 : setInterval(() => { status.textContent = `${frames[++frame % frames.length]} ${words.sending}`; }, 80);
  try {
    const response = await fetch('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ list: form.dataset.list, email: email.value, country: form.elements.country?.value || '', website: form.elements.website.value })
    });
    if (response.ok) {
      status.textContent = words[form.dataset.list];
      status.classList.add('ok');
      form.classList.add('done');
      return;
    }
    const { error } = await response.json().catch(() => ({}));
    status.textContent = error === 'invalid_email' ? words.check : words.closed;
    status.classList.add('err');
  } catch {
    status.textContent = words.offline;
    status.classList.add('err');
  } finally {
    clearInterval(spin);
    button.disabled = false;
  }
}));
