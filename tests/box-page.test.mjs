import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pages = ['box.html', 'sv/box.html'];

// The label on every FTW box sends its owner here (FTW's deploy/box/provision.py).
test('the box pages open the box at ftw.local and name its own Wi-Fi', () => {
  for (const page of pages) {
    const html = read(page);
    assert.match(html, /class="btn btn-primary" href="http:\/\/ftw\.local"/, page);
    assert.match(html, /<code>http:\/\/10\.42\.0\.1<\/code>/, page);
    assert.match(html, /<code>FTW-<\/code>/, page);
    for (const id of ['connect', 'cable', 'wifi', 'setup', 'phone', 'help']) {
      assert.match(html, new RegExp(`id="${id}"`), `${page} has #${id}`);
    }
  }
});

test('the box pages name the buttons as the box shows them', () => {
  for (const page of pages) {
    const html = read(page);
    for (const label of ['Set up with ChatGPT or Claude', 'Start assistant setup', 'Set up step by step']) {
      assert.ok(html.includes(label), `${page} names ${label}`);
    }
  }
});

test('the two box pages point at each other, and the start pages point at them', () => {
  assert.match(read('box.html'), /<link rel="alternate" hreflang="sv" href="https:\/\/ftw\.energy\/sv\/box">/);
  assert.match(read('sv/box.html'), /<link rel="alternate" hreflang="en" href="https:\/\/ftw\.energy\/box">/);
  assert.match(read('start.html'), /href="\/box"/);
  assert.match(read('sv/start.html'), /href="\/sv\/box"/);
});
