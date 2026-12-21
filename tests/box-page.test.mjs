import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const at = path => new URL(`../${path}`, import.meta.url);
const read = path => readFileSync(at(path), 'utf8');
const pages = ['box.html', 'sv/box.html'];

// The setup is five steps and ends when the home opens. Adding devices and turning on the plan are done in
// the home afterwards and are no steps here, so nobody reads "Add a device" as the step after Wi-Fi.
test('the box pages show the setup as five steps that end when the home opens', () => {
  for (const page of pages) {
    const html = read(page);
    const steps = [...html.matchAll(/<li id="(\w+)"[^>]*>.*?<h2><span[^>]*>([^<]+)<\/span>/g)].map(([, id, n]) => n + id);
    assert.deepEqual(steps, ['1app', '2cable', '3connect', '4pair', '5wifi', '✓home'], page);
    assert.ok(html.indexOf('<section id="help">') > html.indexOf('</ol>'), `${page} has the help after the steps`);
    assert.match(html, /apps\.apple\.com\/(se\/)?app\/ftw-energy\/id6822024949/, page);
    assert.match(html, /play\.google\.com\/store\/apps\/details\?id=energy\.ftw\.app/, page);
  }
});

// The words are the app's own (NodeWords in srcfl/ftw-app), so an owner finds them on the screen.
test('the box pages name the buttons as the app shows them', () => {
  const words = {
    'box.html': ['Discover FTW box', 'Set Up', 'Automatically Share', 'Add a device', 'Add', 'Add a device by hand', 'Measures the whole home', 'Turn on the plan', 'Later'],
    'sv/box.html': ['Hitta FTW-box', 'Lägg till en enhet', 'Lägg till', 'Lägg till en enhet för hand', 'Mäter hela hemmet', 'Slå på planen', 'Senare']
  };
  for (const [page, labels] of Object.entries(words)) {
    const html = read(page);
    for (const label of labels) assert.ok(html.includes(`<strong>${label}</strong>`), `${page} names ${label}`);
  }
});

// From app 1.2.4 the setup ends when the home opens. The last picture is that home, asking for its devices;
// how to add them, and the plan, stand under Good to know, outside the steps.
test('the box pages end at the home that asks, and say the rest under Good to know', () => {
  for (const [page, tail, done] of [
    ['box.html', '', 'Setup is done.'],
    ['sv/box.html', '-sv', 'Uppsättningen är klar.']
  ]) {
    const html = read(page);
    const last = html.match(/<li id="home".*?<\/li>/s)[0];
    const steps = html.match(/<ol class="box-steps">.*?<\/ol>/s)[0];
    const good = html.match(/<section id="safe">.*?<\/section>/s)[0];
    assert.ok(last.includes(`<img src="/assets/ftw-box-ask${tail}.webp"`), `${page}: the last picture is the home that asks`);
    assert.ok(last.includes(done), `${page}: says the setup is done`);
    for (const id of ['devices', 'setup']) {
      assert.ok(!steps.includes(`id="${id}"`), `${page}: ${id} is no step of the setup`);
      assert.ok(good.includes(`<li id="${id}">`), `${page}: ${id} stands under Good to know`);
    }
    assert.match(html, /1\.2\.4/, `${page} says which version the steps are of`);
  }
});

// A box is on the air for 90 seconds after it starts (Awake in FTW's go/internal/nearby), and controls
// nothing until its owner turns on the plan.
test('the box pages say how long a box can be found, and that it measures before it controls', () => {
  assert.match(read('box.html'), /a minute and a half after it starts/);
  assert.match(read('sv/box.html'), /en och en halv minut efter att den har startat/);
  assert.match(read('box.html'), /Until you turn on the plan, the box only measures/);
  assert.match(read('sv/box.html'), /Tills du slår på planen mäter boxen bara/);
});

test('the pictures on the box pages are there, whole screens at their stated size', () => {
  for (const page of pages) {
    const shots = [...read(page).matchAll(/<img src="(\/assets\/[^"]+)" alt="([^"]+)" width="600" height="1304"/g)];
    assert.equal(shots.length, 4, page);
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
