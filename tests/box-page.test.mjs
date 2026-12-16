import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const at = path => new URL(`../${path}`, import.meta.url);
const read = path => readFileSync(at(path), 'utf8');
const pages = ['box.html', 'sv/box.html'];

test('the box pages follow the setup in order: the app, the box, the devices, the plan', () => {
  for (const page of pages) {
    const html = read(page);
    const steps = ['app', 'connect', 'devices', 'setup', 'help'].map(id => html.indexOf(`<h2 id="${id}">`));
    assert.ok(steps.every(i => i > 0), `${page} has every step`);
    assert.deepEqual(steps, [...steps].sort((a, b) => a - b), `${page} keeps the order`);
    assert.match(html, /apps\.apple\.com\/(se\/)?app\/ftw-energy\/id6822024949/, page);
    assert.match(html, /play\.google\.com\/store\/apps\/details\?id=energy\.ftw\.app/, page);
  }
});

// The words are the app's own (NodeWords in srcfl/ftw-app), so an owner finds them on the screen.
test('the box pages name the buttons as the app shows them', () => {
  const words = {
    'box.html': ['Discover FTW box', 'Add', 'Measures the whole home', 'Go to my home'],
    'sv/box.html': ['Hitta FTW-box', 'Lägg till', 'Mäter hela hemmet', 'Till mitt hem']
  };
  for (const [page, labels] of Object.entries(words)) {
    const html = read(page);
    for (const label of labels) assert.ok(html.includes(`<strong>${label}</strong>`), `${page} names ${label}`);
  }
});

// A box is on the air for 90 seconds after it starts (Awake in FTW's go/internal/nearby), and a home
// set up from the app measures only until its price area and main fuse are known.
test('the box pages say how long a box can be found, and that it measures before it controls', () => {
  assert.match(read('box.html'), /a minute and a half after it starts/);
  assert.match(read('sv/box.html'), /en och en halv minut efter att den har startat/);
  assert.match(read('box.html'), /At first the box only measures/);
  assert.match(read('sv/box.html'), /Först mäter boxen bara/);
});

test('the pictures on the box pages are there, whole screens at their stated size', () => {
  for (const page of pages) {
    const shots = [...read(page).matchAll(/<img src="(\/assets\/[^"]+)" alt="([^"]+)" width="600" height="(\d+)"/g)];
    assert.equal(shots.length, 2, page);
    for (const [, src] of shots) assert.ok(existsSync(at(src.slice(1))), `${page}: ${src}`);
  }
});

test('the two box pages point at each other, and the other pages point at them', () => {
  assert.match(read('box.html'), /<link rel="alternate" hreflang="sv" href="https:\/\/ftw\.energy\/sv\/box">/);
  assert.match(read('sv/box.html'), /<link rel="alternate" hreflang="en" href="https:\/\/ftw\.energy\/box">/);
  for (const page of ['index.html', 'start.html', 'devices.html', 'support.html']) assert.match(read(page), /href="\/box(#\w+)?"/, page);
  for (const page of ['sv/start.html', 'sv/devices.html', 'sv/support.html']) assert.match(read(page), /href="\/sv\/box(#\w+)?"/, page);
});
