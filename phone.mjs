// The iPhone app's Now screen, drawn live on the home page with the app's ring (ring.mjs)
// and the simulated home (demo-home.mjs), and the same flow at page scale behind it.
import { drawRing, ringFill, ringStrength, ringEase, waveSpeed, spots, HALF, Follow } from './ring.mjs?v=app-1';
import { reading, nodes, figure, strip } from './demo-home.mjs?v=app-1';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const colors = { solar: '#ffe14d', gives: '#ffb000', stores: '#18d9ff', grid: '#ff5fa8', car: '#b69cff' };
// The app's Now in points on a 17 Pro (RingGeometry, app commit 8d31ca7): the ring's
// middle, its radius and stroke, the home's circle. The ring takes the room the strip and
// the pass leave it.
const RING = { cx: 201, cy: 293.3, r: 68.6, th: 7, hub: 42.5 };
// The ring's canvases cover this band of the screen, in points.
const BAND = { top: 158.3, height: 270 };
// Now's strip (PlanStripLayout): 370 points across, the price's scale in a 28-point gutter,
// two 6-point lanes, then the price from zero and the hours under it.
const STRIP = { width: 370, plot: 342, batteryY: 3, carY: 13, lane: 6, priceTop: 25, priceHeight: 104.5 };
STRIP.priceBottom = STRIP.priceTop + STRIP.priceHeight;
STRIP.hoursTop = STRIP.priceBottom + 3;
STRIP.height = STRIP.hoursTop + 13;
// The words in the page's language: on /sv/ the app's own Swedish (Localizable.strings,
// Plan.strings and the Swedish screens).
const sv = globalThis.document?.documentElement.lang === 'sv';
const W = sv
  ? { site: 'Demohem', state: 'DEMO · SIMULERAT HEM', usage: 'Förbrukning', goal: 'Model Y · 80 % till 07:00 på vardagar', next: 'NÄSTA 12 H · INKL. MOMS', now: 'ÖRE NU', tabs: ['Nu', 'Plan', 'Historik', 'Inställningar'] }
  : { site: 'Demo home', state: 'DEMO · SIMULATED HOME', usage: 'Usage', goal: 'Model Y · 80 % by 07:00 on weekdays', next: 'NEXT 12 H · TOTAL INCL. VAT', now: 'ÖRE NOW', tabs: ['Now', 'Plan', 'History', 'Settings'] };
const titles = sv ? { solar: 'Sol', battery: 'Batteri', grid: 'Elnät', car: 'Bil' } : { solar: 'Solar', battery: 'Battery', grid: 'Grid', car: 'Car' };

const icon = {
  solar: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7"/></g></svg>',
  battery: '<svg viewBox="0 0 28 24" aria-hidden="true"><rect x="1.5" y="6.5" width="22" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><rect class="soc" x="3.6" y="8.6" width="14" height="6.8" rx="1.4" fill="currentColor"/><path d="M25.5 10v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 1.5 4.5 13.6h6.6L9.8 22.5l9.7-12.3h-6.7z" fill="currentColor"/></svg>',
  car: '<svg viewBox="0 0 28 24" aria-hidden="true"><path d="M5.6 9.2 7.5 5.2A2.6 2.6 0 0 1 9.8 3.8h8.4a2.6 2.6 0 0 1 2.3 1.4l1.9 4 1.4.4a1.6 1.6 0 0 1 1.2 1.6v6.2a1.4 1.4 0 0 1-1.4 1.4h-.9v1.5a1.5 1.5 0 0 1-3 0v-1.5H8.3v1.5a1.5 1.5 0 0 1-3 0v-1.5h-.9A1.4 1.4 0 0 1 3 17.4v-6.2a1.6 1.6 0 0 1 1.2-1.6z" fill="currentColor"/><path d="m15.4 7.2-4 5.4h3l-.8 4.2 4-5.6h-3z" fill="#02060f"/></svg>',
  chevron: '<svg viewBox="0 0 12 20" aria-hidden="true"><path d="m2.5 2.5 7 7.5-7 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

const tabs = [
  ['Now', '<path d="M14 1.5 4.5 13.6h6.6L9.8 22.5l9.7-12.3h-6.7z" fill="currentColor"/>'],
  ['Plan', '<rect x="3" y="4.5" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 9.5h18" stroke="currentColor" stroke-width="2"/><g fill="currentColor"><circle cx="8" cy="13.2" r="1.2"/><circle cx="12" cy="13.2" r="1.2"/><circle cx="16" cy="13.2" r="1.2"/><circle cx="8" cy="17" r="1.2"/><circle cx="12" cy="17" r="1.2"/><circle cx="16" cy="17" r="1.2"/></g>'],
  ['History', '<g fill="currentColor"><rect x="3" y="11" width="5" height="10" rx="1.6"/><rect x="9.5" y="7" width="5" height="14" rx="1.6"/><rect x="16" y="3" width="5" height="18" rx="1.6"/></g>'],
  // Settings, a cog: named Home it read as the start page (xorath, 11 Nov 2026).
  ['Settings', '<path fill-rule="evenodd" d="M10.04 4.35 L10.40 1.93 L13.60 1.93 L13.96 4.35 L16.02 5.20 L18.00 3.75 L20.25 6.00 L18.80 7.98 L19.65 10.04 L22.07 10.40 L22.07 13.60 L19.65 13.96 L18.80 16.02 L20.25 18.00 L18.00 20.25 L16.02 18.80 L13.96 19.65 L13.60 22.07 L10.40 22.07 L10.04 19.65 L7.98 18.80 L6.00 20.25 L3.75 18.00 L5.20 16.02 L4.35 13.96 L1.93 13.60 L1.93 10.40 L4.35 10.04 L5.20 7.98 L3.75 6.00 L6.00 3.75 L7.98 5.20Z M15.3 12 A3.3 3.3 0 1 0 8.7 12 A3.3 3.3 0 1 0 15.3 12Z" fill="currentColor"/>']
];

const node = id => `
  <div class="now-node now-${id}" data-node="${id}">
    <p class="now-title">${id === 'battery' || id === 'car' ? `${titles[id]}${icon[id]}` : `${icon[id]}${titles[id]}`}</p>
    <p class="now-figure"><b>0</b><span>W</span></p>
    <p class="now-word"></p>
  </div>`;

const screen = `
  <div class="status" aria-hidden="true"><span class="clock">03:05</span>
    <svg class="bars" viewBox="0 0 18 12"><g fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></g></svg>
    <svg class="wifi" viewBox="0 0 17 12"><path d="M8.5 2.2c2.6 0 5 1 6.8 2.7l1.3-1.4A11.5 11.5 0 0 0 8.5.3 11.5 11.5 0 0 0 .4 3.5l1.3 1.4A9.6 9.6 0 0 1 8.5 2.2Zm0 3.8c1.6 0 3 .6 4.1 1.6l1.3-1.4a7.8 7.8 0 0 0-10.8 0l1.3 1.4C5.5 6.6 6.9 6 8.5 6Zm0 3.7c.6 0 1.1.2 1.5.6L8.5 12 7 10.3c.4-.4.9-.6 1.5-.6Z" fill="currentColor"/></svg>
    <svg class="cell" viewBox="0 0 28 13"><rect x="0.6" y="0.6" width="23.8" height="11.8" rx="3.6" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="1.2"/><rect x="2.4" y="2.4" width="20.2" height="8.2" rx="2.2" fill="currentColor"/><path d="M26 4.4v4.2a2.2 2.2 0 0 0 0-4.2Z" fill="currentColor" fill-opacity=".45"/></svg>
  </div>
  <div class="now-head"><p class="now-site">${W.site}</p><p class="now-state"><i></i>${W.state}</p></div>
  <canvas class="ring-halo"></canvas><canvas class="ring-near"></canvas><canvas class="ring-core"></canvas>
  ${['solar', 'battery', 'grid', 'car'].map(node).join('')}
  <div class="now-hub"><b>0</b><span>W</span><span>${W.usage}</span></div>
  <div class="now-plug">${icon.car}<p><b>${W.goal}</b><span class="now-plug-word"></span></p>${icon.chevron}</div>
  <div class="now-next">
    <p class="now-next-head"><span>${W.next}</span><span><b class="now-price">0</b> ${W.now} ${icon.chevron}</span></p>
  </div>
  <svg class="now-strip" viewBox="0 0 ${STRIP.width} ${STRIP.height}" aria-hidden="true"></svg>
  <div class="now-pass">${'<div><p class="now-pass-title"></p><p class="now-pass-value"></p><p class="now-pass-sub"></p></div>'.repeat(3)}</div>
  <nav class="tabbar" aria-hidden="true">${tabs.map(([, path], i) => `<span${i === 0 ? ' class="on"' : ''}><svg viewBox="0 0 24 24">${path}</svg>${W.tabs[i]}</span>`).join('')}</nav>
  <span class="home-bar"></span>`;

// One clock for every phone and every flow behind them, so they show the same reading.
const t0 = performance.now();
const clockNow = () => (performance.now() - t0) / 1000;
const second = t => (still ? 0 : Math.floor(t));
const live = new Set();
let frame = 0;
function loop() {
  frame = 0;
  if (document.hidden || !live.size) return;
  const t = clockNow();
  for (const draw of live) draw(t);
  frame = requestAnimationFrame(loop);
}
const wake = () => { if (!frame) frame = requestAnimationFrame(loop); };
document.addEventListener('visibilitychange', wake);

// Draw only while on screen. Under Reduce Motion, draw once and hold still.
function whileSeen(element, draw) {
  const io = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      if (still) draw(0); else { live.add(draw); wake(); }
    } else live.delete(draw);
  });
  io.observe(element);
}

function sizeCanvas(canvas, width, height, scale) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * scale * dpr);
  canvas.height = Math.round(height * scale * dpr);
  return dpr * scale;
}

// Now's strip as one SVG in points: the chosen pass's column behind, the lanes, the
// price's scale, a bar per quarter from zero, now and the price now, and the hours.
// The bars take the ink of their third, the pass's colour under it, and a faint colour
// under the battery's other runs; the lanes stand whole for the pass, a ghost elsewhere.
const ink = { cheap: 0.32, middle: 0.5, dear: 0.8 };
const ghost = 0.75;
function drawStrip(st) {
  const S = STRIP, px = 1 / 3;
  const x = i => (S.plot * i) / 48;
  const y = price => S.priceTop + S.priceHeight * (1 - price / st.top);
  const out = [];
  const box = (x0, y0, w, h, fill, extra = '') => out.push(`<rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${Math.max(0, w).toFixed(2)}" height="${Math.max(0, h).toFixed(2)}" fill="${fill}" ${extra}/>`);
  const pass = st.pass;
  const inPass = i => pass && i >= pass.first && i <= pass.last;
  if (pass) {
    out.push(`<defs><linearGradient id="pass-col" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colors[pass.kind]}" stop-opacity="0.16"/><stop offset="1" stop-color="${colors[pass.kind]}" stop-opacity="0.03"/></linearGradient></defs>`);
    box(x(pass.first), 0, x(pass.last + 1) - x(pass.first) - px, S.priceBottom, 'url(#pass-col)', 'rx="4"');
  }
  // The lanes' tracks, then the runs.
  for (const ly of [S.batteryY, S.carY]) box(0, ly + S.lane / 2 - px / 2, S.plot, px, '#eef3ff', 'fill-opacity="0.08"');
  const lane = (first, last, ly, fill, opacity) => box(x(first), ly, x(last + 1) - x(first) - 1, S.lane, fill, `rx="${S.lane / 2}" fill-opacity="${opacity}"`);
  for (const run of st.battery) lane(run.first, run.last, S.batteryY, colors[run.value], inPass(run.first) ? 1 : ghost);
  for (const run of st.car) {
    lane(run.first, run.last, S.carY, colors.car, ghost);
    box(x(run.last + 1) - 2, S.carY - 2, 1.5, S.lane + 4, colors.car, `fill-opacity="${ghost}"`);
  }
  // The scale: a hairline at half the top and at the top, with its figure in the gutter.
  for (const v of [st.top / 2, st.top]) {
    box(0, y(v), S.plot, px, '#eef3ff', 'fill-opacity="0.1"');
    out.push(`<text x="${S.plot + 4}" y="${y(v)}" dominant-baseline="central" class="strip-figure">${v}</text>`);
  }
  // A bar per quarter, from zero.
  for (const q of st.quarters) {
    let fill = '#eef3ff', opacity = ink[q.third];
    if (inPass(q.i) && q.kind) { fill = colors[pass.kind]; opacity = q.third === 'dear' ? 0.9 : 0.7; }
    else if (q.kind && pass) { fill = colors[q.kind]; opacity = q.third === 'dear' ? 0.5 : 0.36; }
    box(x(q.i), y(q.price), x(q.i + 1) - x(q.i) - px, S.priceBottom - y(q.price), fill, `fill-opacity="${opacity}"`);
  }
  // Now, one pixel across the lanes and the bars, and the price now carried on dashed.
  const nowX = (S.plot * (st.now - st.start)) / 12;
  out.push(`<line x1="${nowX}" x2="${S.plot}" y1="${y(st.priceNow)}" y2="${y(st.priceNow)}" stroke="#9aa5b8" stroke-width="1" stroke-dasharray="2 2"/>`);
  box(nowX, S.batteryY, px, S.priceBottom - S.batteryY, '#eef3ff');
  // The hours, every three, never cut at either edge.
  for (const q of st.quarters) {
    if (q.at % 1 !== 0 || q.hour % 3 !== 0 || x(q.i) < 8 || x(q.i) > S.plot - 8) continue;
    out.push(`<text x="${x(q.i)}" y="${S.hoursTop}" text-anchor="middle" dominant-baseline="hanging" class="strip-hour">${String(q.hour).padStart(2, '0')}</text>`);
  }
  return out.join('');
}

// Fill a `.now` slide with the Now screen and keep it live. `heard`, if given, gets each
// new reading, so the page can show the same figures beside the phone.
export function mountNow(slot, heard) {
  slot.innerHTML = screen;
  slot.classList.add('now');
  const $ = s => slot.querySelector(s);
  const $$ = s => [...slot.querySelectorAll(s)];
  const layers = { halo: $('.ring-halo'), near: $('.ring-near'), core: $('.ring-core') };
  const ctx = Object.fromEntries(Object.entries(layers).map(([k, c]) => [k, c.getContext('2d')]));
  const motions = new Map();
  let scale = 0, shown = -1, moment = '';

  const fit = () => {
    const pt = slot.clientWidth / 402;
    if (!pt) return;
    for (const [k, canvas] of Object.entries(layers)) {
      const s = sizeCanvas(canvas, 402, BAND.height, pt);
      ctx[k].setTransform(s, 0, 0, s, 0, -BAND.top * s);
    }
    scale = pt;
    paint(clockNow(), true);
  };

  const text = (n, r) => {
    for (const item of nodes(r)) {
      const box = slot.querySelector(`[data-node="${item.id}"]`);
      const [value, unit] = figure(item.kw);
      box.querySelector('b').textContent = value;
      box.querySelector('.now-figure span').textContent = unit;
      box.querySelector('.now-word').textContent = item.word;
      box.style.setProperty('--tone', colors[item.tone]);
      if (item.id === 'battery') box.querySelector('.soc').setAttribute('width', (14 * r.soc) / 100);
    }
    const [value, unit] = figure(r.use);
    $('.now-hub b').textContent = value;
    $('.now-hub span').textContent = unit;
    $('.now-plug-word').textContent = `${r.carSoc} % · ${r.carWord}`;
    heard?.(r);
    if (r.clock === moment) return;
    moment = r.clock;
    $('.clock').textContent = r.clock;
    const st = strip(r);
    $('.now-strip').innerHTML = drawStrip(st);
    $('.now-price').textContent = st.priceNow;
    $$('.now-pass > div').forEach((box, k) => {
      const f = st.pass?.figures[k];
      const title = box.querySelector('.now-pass-title');
      title.textContent = f?.title ?? '';
      title.style.color = f?.tint ? colors[f.tint] : '';
      box.querySelector('.now-pass-value').textContent = f?.value ?? '';
      box.querySelector('.now-pass-sub').textContent = f?.sub ?? '';
    });
  };

  const paint = (t, force) => {
    if (!scale) return;
    const n = second(t);
    const r = reading(n);
    if (n !== shown || force) { text(n, r); shown = n; }
    for (const c of Object.values(ctx)) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); }
    const ring = nodes(r).map(item => ({ id: item.id, kw: item.kw, towardHome: item.towardHome, color: colors[item.tone], reading: n * 1000 }));
    drawRing(ctx, RING, ring, motions, t, { still });
  };

  new ResizeObserver(fit).observe(slot);
  whileSeen(slot, paint);
  return slot;
}

// The ring's flow at page scale: thin arcs of light round the phone, one quarter per
// node, running in toward it for power coming into the home and out for power leaving,
// in the node's colour and with the same reading as the phone. Like the ring's own lines
// they keep their angle and span what the arc lights. Nothing runs under Reduce Motion.
export function mountFlow(section, phoneScreen) {
  if (still) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'page-flow';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const gap = 120;
  const state = new Map();
  let box = null, last = 0;

  const fit = () => {
    const w = section.clientWidth, h = section.clientHeight;
    const s = sizeCanvas(canvas, w, h, 1);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    const a = section.getBoundingClientRect(), b = phoneScreen.getBoundingClientRect();
    const pt = b.width / 402;
    const cx = b.left - a.left + RING.cx * pt, cy = b.top - a.top + RING.cy * pt;
    const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
    box = { w, h, cx, cy, from: b.width * 0.62, to: far };
  };

  const paint = t => {
    if (!box) return;
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    const { w, h, cx, cy, from, to } = box;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (const item of nodes(reading(second(t)))) {
      const flowing = Math.abs(item.kw) > 0.042;
      const s = state.get(item.id) ?? state.set(item.id, { on: new Follow(0), fill: new Follow(ringFill(item.kw)), phase: 0 }).get(item.id);
      s.on.step(flowing ? ringStrength(item.kw) : 0, dt, 0.6);
      s.fill.step(ringFill(item.kw), dt, 0.4);
      s.phase = (s.phase + (waveSpeed(item.kw) * 1.4 * dt) / gap) % 1000;
      if (s.on.value < 0.01) continue;
      const mid = (spots[item.id] * Math.PI) / 180, spread = (Math.max(9.5, HALF * s.fill.value) * Math.PI) / 180;
      const color = colors[item.tone];
      for (let d = (s.phase - Math.floor(s.phase)) * gap; d <= to - from; d += gap) {
        const rr = item.towardHome ? to - d : from + d;
        // Brightest near the phone, fading in by it and out toward the page's edges.
        const k = (rr - from) / (to - from);
        const a = 0.34 * s.on.value * Math.min(1, (rr - from) / 160) * (1 - 0.75 * k);
        if (a <= 0.004) continue;
        const g = ctx.createConicGradient(mid - spread, cx, cy);
        const share = (2 * spread) / (2 * Math.PI);
        for (let i = 0; i <= 12; i++) g.addColorStop((i / 12) * share, rgba(color, a * ringEase((i / 12) * 2 - 1, 0)));
        g.addColorStop(Math.min(1, share + 0.001), rgba(color, 0));
        ctx.strokeStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, mid - spread, mid + spread);
        ctx.stroke();
      }
    }
  };

  new ResizeObserver(fit).observe(section);
  whileSeen(section, paint);
}

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(4)})`;
};
