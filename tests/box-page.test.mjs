import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const at = path => new URL(`../${path}`, import.meta.url);
const read = path => readFileSync(at(path), 'utf8');
const pages = ['box.html', 'sv/box.html'];

test('the box pages show the setup as eight numbered steps in order', () => {
  for (const page of pages) {
    const html = read(page);
    const steps = [...html.matchAll(/<li id="(\w+)"[^>]*>.*?<h2><span>(\d)<\/span>/g)].map(([, id, n]) => n + id);
    assert.deepEqual(steps, ['1app', '2cable', '3connect', '4pair', '5wifi', '6devices', '7setup', '8home'], page);
    assert.ok(html.indexOf('<section id="help">') > html.indexOf('</ol>'), `${page} has the help after the steps`);
    assert.match(html, /apps\.apple\.com\/(se\/)?app\/ftw-energy\/id6822024949/, page);
    assert.match(html, /play\.google\.com\/store\/apps\/details\?id=energy\.ftw\.app/, page);
  }
});

// The words are the app's own (NodeWords in srcfl/ftw-app) and, from step 6, those of the guide on the
// box's page (web/setup in srcfl/ftw), so an owner finds them on the screen.
test('the box pages name the buttons as the app shows them', () => {
  const words = {
    'box.html': ['Discover FTW box', 'Set Up', 'Automatically Share', "Open the box's page", 'Scan network', 'Use', 'Add and test', 'Find your device', 'Start FTW'],
    'sv/box.html': ['Hitta FTW-box', 'Öppna boxens sida', 'Scan network', 'Use', 'Add and test', 'Find your device', 'Start FTW']
  };
  for (const [page, labels] of Object.entries(words)) {
    const html = read(page);
    for (const label of labels) assert.ok(html.includes(`<strong>${label}</strong>`), `${page} names ${label}`);
  }
});

// The setup ends when the home opens. From app 1.2.5 the app adds no device: the home asks for them and
// opens the box's own page. Step 6 shows that home, and the page says which version the steps are of.
test('the box pages show the home asking for its devices, after the setup', () => {
  for (const [page, picture, done] of [
    ['box.html', '/assets/ftw-box-ask.webp', 'Setup is done and your home opens.'],
    ['sv/box.html', '/assets/ftw-box-ask-sv.webp', 'Uppsättningen är klar och ditt hem öppnas.']
  ]) {
    const html = read(page);
    const step = html.match(/<li id="devices">.*?<\/li>/s)[0];
    assert.ok(step.includes(`<img src="${picture}"`), `${page}: step 6 shows the home that asks`);
    assert.ok(step.includes(done), `${page}: step 6 says the setup is done`);
    assert.ok(!html.includes('ftw-box-devices'), `${page}: the old devices step is gone`);
    assert.match(html, /1\.2\.5/, `${page} says which version the steps are of`);
  }
  assert.ok(!existsSync(at('assets/ftw-box-devices.webp')) && !existsSync(at('assets/ftw-box-devices-sv.webp')));
});

// A box is on the air for 90 seconds after it starts (Awake in FTW's go/internal/nearby), and controls
// nothing until its owner starts FTW.
test('the box pages say how long a box can be found, and that it measures before it controls', () => {
  assert.match(read('box.html'), /a minute and a half after it starts/);
  assert.match(read('sv/box.html'), /en och en halv minut efter att den har startat/);
  assert.match(read('box.html'), /Until you tap Start FTW, the box only measures/);
  assert.match(read('sv/box.html'), /Tills du trycker på Start FTW mäter boxen bara/);
});

test('the pictures on the box pages are there, whole screens at their stated size', () => {
  for (const page of pages) {
    const shots = [...read(page).matchAll(/<img src="(\/assets\/[^"]+)" alt="([^"]+)" width="600" height="1304"/g)];
    assert.equal(shots.length, 6, page);
    for (const [, src] of shots) assert.ok(existsSync(at(src.slice(1))), `${page}: ${src}`);
  }
});

test('the two box pages point at each other, and the other pages point at them', () => {
  assert.match(read('box.html'), /<link rel="alternate" hreflang="sv" href="https:\/\/ftw\.energy\/sv\/box">/);
  assert.match(read('sv/box.html'), /<link rel="alternate" hreflang="en" href="https:\/\/ftw\.energy\/box">/);
  for (const page of ['index.html', 'start.html', 'devices.html', 'support.html']) assert.match(read(page), /href="\/box(#\w+)?"/, page);
  for (const page of ['sv/start.html', 'sv/devices.html', 'sv/support.html']) assert.match(read(page), /href="\/sv\/box(#\w+)?"/, page);
});

// A cable is steadier than Wi-Fi, so the page asks for one before it speaks of Wi-Fi.
test('the box pages put the network cable first, then Wi-Fi', () => {
  for (const [page, cable] of [['box.html', 'Best: a network cable'], ['sv/box.html', 'Bäst: en nätverkskabel']]) {
    const html = read(page);
    assert.ok(html.includes(`<strong>${cable}</strong>`), page);
    assert.ok(html.indexOf('id="cable"') < html.indexOf('id="wifi"'), page);
  }
});
