// Draws the equipment FTW works with, from the device catalog, into the site's pages.
//
//   node devices/make.mjs path/to/drivers.json   take a new snapshot and redraw
//   node devices/make.mjs                        redraw from devices/catalog.json
//
// The catalog is https://srcfl.github.io/device-drivers/drivers.json. The snapshot keeps
// only what the pages show, so a test can redraw it without the network and hold the
// pages to it. Each page has its part between <!-- devices:NAME --> and <!-- /devices:NAME -->.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const snapshotPath = join(root, 'devices', 'catalog.json');

// One maker under one name. The catalog spells a few two ways or names a group.
const makerNames = {
  'Ginlong Solis': 'Solis',
  Keba: 'KEBA',
  'MyUplink (NIBE, Bosch, Atlantic, Daikin, ...)': 'myUplink',
  'Various (DSMR)': 'Dutch smart meters (P1)',
  'Various (Belgian)': 'Belgian smart meters',
  'Various (Austrian)': 'Austrian smart meters',
  'Konja Power': 'Konja',
  'Home Assistant': 'Any car through Home Assistant',
  Sourceful: 'Sourceful Zap'
};
const makerNamesSv = {
  'Any car through Home Assistant': 'Valfri bil via Home Assistant',
  'Dutch smart meters (P1)': 'Nederländska elmätare (P1)',
  'Belgian smart meters': 'Belgiska elmätare',
  'Austrian smart meters': 'Österrikiska elmätare'
};

// A driver whose kind FTW reads differently from the catalog's list: Core uses the Zap
// as the site meter only (Core 0.x, "Sourceful Zap in FTW is now the P1/HAN site meter").
const kindOf = { zap: 'meters' };

// The kinds, in the order the pages show them. A driver goes in the first that fits.
export const kinds = [
  { key: 'energy', en: 'Inverters and batteries', sv: 'Växelriktare och batterier', fits: d => d.ders.some(x => x === 'pv' || x === 'battery') && !d.ders.includes('v2x_charger') },
  { key: 'chargers', en: 'EV chargers', sv: 'Laddboxar', fits: d => d.ders.some(x => x === 'ev' || x === 'v2x_charger') },
  { key: 'cars', en: 'Cars', sv: 'Bilar', fits: d => d.ders.includes('vehicle') },
  { key: 'heat', en: 'Heat pumps', sv: 'Värmepumpar', fits: d => d.ders.includes('heatpump') },
  { key: 'meters', en: 'Meters', sv: 'Elmätare', fits: () => true }
];

// What has to be done on the device's side before FTW can reach it.
const setupWords = {
  bridge: { en: 'needs a bridge device', sv: 'kräver en brygga' },
  device_ui: { en: 'switch it on in the device\'s web page', sv: 'slå på det i enhetens webbsida' },
  device_screen: { en: 'switch it on on the device\'s screen', sv: 'slå på det i enhetens skärm' },
  vendor_portal: { en: 'needs your account with the maker', sv: 'kräver ditt konto hos tillverkaren' },
  vendor_app: { en: 'switch it on in the maker\'s app', sv: 'slå på det i tillverkarens app' },
  installer: { en: 'your installer switches it on', sv: 'installatören slår på det' },
  vendor_approval: { en: 'the maker must switch it on', sv: 'tillverkaren måste slå på det' }
};

// Keep only what the pages show.
export function snapshot(catalog) {
  return {
    source: catalog.source,
    totals: catalog.totals,
    // A driver that names no maker is a test of the driver host, not equipment.
    drivers: catalog.drivers.filter(d => d.manufacturers.length).map(d => ({
      id: d.id,
      title: d.title,
      makers: [...new Set(d.manufacturers.map(m => makerNames[m] ?? m))],
      ders: d.ders,
      controls: d.control_state === 'controls',
      verified: Boolean(d.hardware_verified),
      cloud: d.connectivity === 'cloud',
      setup: (d.setup ?? []).filter(s => setupWords[s]),
      families: [...new Set((d.tested_devices ?? []).map(t => t.model_family).filter(Boolean))]
    }))
  };
}

// Makers by kind: one row per maker and kind, holding what all its drivers there can do.
export function rows(snap) {
  const out = Object.fromEntries(kinds.map(k => [k.key, new Map()]));
  for (const d of snap.drivers) {
    const kind = kindOf[d.id] ?? kinds.find(k => k.fits(d)).key;
    for (const maker of d.makers) {
      const row = out[kind].get(maker) ?? { maker, drivers: [], controls: false, verified: false, cloud: true, setup: new Set(), families: [] };
      row.drivers.push(d.id);
      row.controls ||= d.controls;
      row.verified ||= d.verified;
      row.cloud &&= d.cloud;
      d.setup.forEach(s => row.setup.add(s));
      for (const f of d.families) if (!row.families.includes(f)) row.families.push(f);
      out[kind].set(maker, row);
    }
  }
  const byName = (a, b) => a.maker.localeCompare(b.maker, 'en', { sensitivity: 'base' });
  return Object.fromEntries(Object.entries(out).map(([k, m]) => [k, [...m.values()].sort(byName)]));
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const catalogLink = id => `https://srcfl.github.io/device-drivers/#driver-${encodeURIComponent(id)}`;
const words = {
  en: { controls: 'Controls', reads: 'Reads', confirmed: 'Confirmed on hardware', cloud: 'Through the maker\'s cloud', more: n => `and ${n} more`, details: 'Details', makers: n => `${n} makers` },
  sv: { controls: 'Styr', reads: 'Läser', confirmed: 'Bekräftad på hårdvara', cloud: 'Via tillverkarens moln', more: n => `och ${n} till`, details: 'Detaljer', makers: n => `${n} tillverkare` }
};
const extra = {
  chargers: {
    en: 'Any charger that speaks OCPP 1.6J or 2.0.1 also connects straight to FTW, with no driver.',
    sv: 'Alla laddboxar som talar OCPP 1.6J eller 2.0.1 ansluter också direkt till FTW, utan drivrutin.'
  },
  cars: {
    en: 'A car with no connection works too: FTW assumes its level when it plugs in, and you can set it in the app.',
    sv: 'En bil utan uppkoppling fungerar också: FTW antar dess nivå när den kopplas in, och du kan ställa den i appen.'
  },
  heat: {
    en: 'FTW uses the heat pump\'s readings to plan the home. Comfort stays with the heat pump.',
    sv: 'FTW använder värmepumpens värden för att planera hemmet. Komforten sköter värmepumpen själv.'
  },
  meters: {
    en: 'FTW needs one meter where the home meets the grid. A P1 or HAN reader on the utility meter works, and so does an inverter\'s own meter.',
    sv: 'FTW behöver en mätare där hemmet möter elnätet. En P1- eller HAN-läsare på elbolagets mätare fungerar, och så gör växelriktarens egen mätare.'
  }
};

// The full list for /devices and /sv/devices.
export function list(snap, lang) {
  const w = words[lang];
  const groups = rows(snap);
  const name = m => (lang === 'sv' ? makerNamesSv[m] ?? m : m);
  return kinds.map(k => {
    const items = groups[k.key].map(r => {
      const shown = r.families.slice(0, 6);
      const families = shown.length ? `<span class="families">${esc(shown.join(', '))}${r.families.length > 6 ? ` ${w.more(r.families.length - 6)}` : ''}</span>` : '';
      const notes = [r.cloud ? w.cloud : '', ...[...r.setup].map(s => setupWords[s][lang])].filter(Boolean);
      const note = notes.length ? `<span class="setup">${esc(notes.join(' · ').replace(/^./, c => c.toUpperCase()))}</span>` : '';
      return `<li data-find="${esc(`${name(r.maker)} ${r.families.join(' ')}`.toLowerCase())}"><a class="maker" href="${catalogLink(r.drivers[0])}">${esc(name(r.maker))}</a><span class="state ${r.controls ? 'controls' : 'reads'}">${r.controls ? w.controls : w.reads}</span>${r.verified ? `<span class="state verified">✓ ${w.confirmed}</span>` : ''}${families}${note}</li>`;
    }).join('\n        ');
    return `<section class="kind" id="${k.key}">
      <h2>${k[lang]} <span class="count">${w.makers(groups[k.key].length)}</span></h2>
      ${extra[k.key] ? `<p class="note">${extra[k.key][lang]}</p>` : ''}
      <ul class="makers">
        ${items}
      </ul>
    </section>`;
  }).join('\n    ');
}

// The home page's wall: makers by kind, the ones FTW controls first.
export function wall(snap, lang = 'en') {
  const groups = rows(snap);
  const name = m => (lang === 'sv' ? makerNamesSv[m] ?? m : m);
  const confirmed = { en: 'Confirmed on real hardware', sv: 'Bekräftad på riktig hårdvara' }[lang];
  return kinds.map(k => {
    const makers = groups[k.key];
    const names = makers.map(r => `<li class="${r.controls ? 'controls' : 'reads'}">${esc(name(r.maker))}${r.verified ? `<b title="${confirmed}">✓</b>` : ''}</li>`).join('');
    return `<div class="wall-kind"><p class="meta">${k[lang]} · ${makers.length}</p><ul>${names}</ul></div>`;
  }).join('\n            ');
}

// Put each part between its markers.
export function fill(html, name, part) {
  const start = `<!-- devices:${name} -->`, end = `<!-- /devices:${name} -->`;
  const a = html.indexOf(start), b = html.indexOf(end);
  if (a < 0 || b < a) throw new Error(`no ${start} … ${end}`);
  return html.slice(0, a + start.length) + '\n    ' + part + '\n    ' + html.slice(b);
}

// How many makers the pages name, each once.
export const makerCount = snap => new Set(snap.drivers.flatMap(d => d.makers)).size;

export const pages = {
  'devices.html': snap => [['list', list(snap, 'en')]],
  'sv/devices.html': snap => [['list', list(snap, 'sv')]],
  'index.html': snap => [['wall', wall(snap)], ['counts', `${makerCount(snap)} makers · ${snap.totals.drivers} drivers`]],
  'sv/index.html': snap => [['wall', wall(snap, 'sv')], ['counts', `${makerCount(snap)} tillverkare · ${snap.totals.drivers} drivrutiner`]]
};

// Each page as the snapshot draws it.
export function draw(snap, read = p => readFileSync(join(root, p), 'utf8')) {
  return Object.fromEntries(Object.entries(pages).map(([page, parts]) => [page, parts(snap).reduce((html, [n, p]) => fill(html, n, p), read(page))]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const from = process.argv[2];
  const snap = from ? snapshot(JSON.parse(readFileSync(from, 'utf8'))) : JSON.parse(readFileSync(snapshotPath, 'utf8'));
  if (from) writeFileSync(snapshotPath, JSON.stringify(snap, null, 1) + '\n');
  for (const [page, html] of Object.entries(draw(snap))) writeFileSync(join(root, page), html);
  console.log(`drew ${Object.keys(pages).join(', ')} from ${snap.source.commit_short} (${snap.totals.drivers} drivers)`);
}
