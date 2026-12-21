import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { draw, rows, kinds, makerCount } from '../devices/make.mjs';

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const snap = JSON.parse(read('devices/catalog.json'));

test('the pages are what the catalog snapshot draws', () => {
  for (const [page, html] of Object.entries(draw(snap))) {
    assert.equal(read(page), html, `${page} differs from the snapshot; run node devices/make.mjs`);
  }
});

test('the drivers count on every page is the snapshot\'s', () => {
  const { drivers, hardware_verified: verified } = snap.totals;
  for (const page of ['index.html', 'sv/index.html', 'devices.html', 'sv/devices.html', 'start.html', 'sv/start.html']) {
    const found = [...read(page).matchAll(/<span data-catalog>(\d+) (?:of|av) (\d+)<\/span>/g)].map(m => `${m[1]}/${m[2]}`);
    assert.ok(found.length, `${page} states the count`);
    for (const f of found) assert.equal(f, `${verified}/${drivers}`, page);
  }
});

test('every make shows once per kind, with what FTW does with it', () => {
  const r = rows(snap);
  const all = Object.values(r).flat();
  assert.equal(makerCount(snap), new Set(all.map(x => x.maker)).size);
  for (const k of kinds) assert.ok(r[k.key].length > 0, k.key);
  // A driver that names no maker is a test of the host, not equipment.
  assert.ok(!all.some(x => /hello-world/i.test(x.maker)));
  // FTW uses the Zap as the site meter only.
  assert.ok(r.meters.some(x => x.maker === 'Sourceful Zap'));
  assert.ok(!r.energy.some(x => x.maker === 'Sourceful Zap'));
  // Confirmed on hardware: exactly the makes with a hardware-verified driver.
  const verified = new Set(snap.drivers.filter(d => d.verified).flatMap(d => d.makers));
  assert.deepEqual(new Set(all.filter(x => x.verified).map(x => x.maker)), verified);
  for (const page of ['devices.html', 'sv/devices.html']) {
    const html = read(page);
    for (const x of all) assert.ok(html.includes(`#driver-${encodeURIComponent(x.drivers[0])}`), `${page} links ${x.maker}`);
  }
});

test('the home page says how to start in three steps and links every make', () => {
  const html = read('index.html');
  assert.match(html, /id="equipment"/);
  assert.match(html, /<ol class="easy"/);
  assert.match(html, /href="\/devices"/);
  assert.match(html, /OCPP 1\.6J or 2\.0\.1/);
});
