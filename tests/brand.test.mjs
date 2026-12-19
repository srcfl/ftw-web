import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const url = path => new URL(`../${path}`, import.meta.url);
const read = path => readFileSync(url(path), 'utf8');
const pages = [...readdirSync(url('')).filter(f => f.endsWith('.html')),
  ...readdirSync(url('sv')).filter(f => f.endsWith('.html')).map(f => `sv/${f}`),
  ...readdirSync(url('ai')).filter(f => f.endsWith('.html')).map(f => `ai/${f}`)];
// Every header is dark, so every page takes the mark for dark ground.
const mark = '<img src="/brand/svg/ftw-mark.svg" alt="FTW" class="brand-mark" width="56" height="30">';

test('the favicon is the kit\'s 16 px icon, byte for byte', () => {
  assert.deepEqual(readFileSync(url('favicon.svg')), readFileSync(url('brand/svg/ftw-icon-tiny.svg')));
});

test('every page shows the mark from brand/ in its header, and nothing of the old brand', () => {
  for (const page of pages) {
    const html = read(page);
    const link = html.match(/<a class="brand"([^>]*)>([\s\S]*?)<\/a>/);
    assert.ok(link, `${page} has a brand link`);
    assert.match(link[1], /aria-label="[^"]+"/, `${page}: the brand link keeps its name`);
    assert.equal(link[2].trim(), mark, page);
    assert.doesNotMatch(html, /brand-name|logo\.jpg/, page);
  }
  assert.ok(read('index.html').includes(`<div class="footer-brand">${mark}`), 'the home page footer shows the mark');
});

test('the mark is a static file, kept with the script that draws it', () => {
  const { include } = JSON.parse(read('_routes.json'));
  for (const path of ['/brand/svg/ftw-mark.svg', '/favicon.svg']) {
    assert.ok(!include.some(glob => new RegExp(`^${glob.replaceAll('*', '.*')}$`).test(path)), `${path} skips the worker`);
  }
  for (const file of ['brand/make.py', 'brand/README.md', 'brand/svg/ftw-mark.svg', 'brand/svg/ftw-mark-paper.svg']) {
    assert.ok(existsSync(url(file)), file);
  }
});
