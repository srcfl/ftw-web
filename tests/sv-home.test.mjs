import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { withoutPlan, withPlan } from '../savings-model.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const exists = path => existsSync(new URL(`../${path}`, import.meta.url));
const en = read('index.html');
const sv = read('sv/index.html');

// The page a site path serves on Cloudflare Pages, or null: "/" is index.html, "/x/" is
// x/index.html, and "/x" is x.html or the file x itself.
function served(path) {
  const clean = decodeURIComponent(path).replace(/^\//, '');
  if (clean === '' || clean.endsWith('/')) return exists(`${clean}index.html`) ? `${clean}index.html` : null;
  if (exists(`${clean}.html`)) return `${clean}.html`;
  return exists(clean) ? clean : null;
}
const redirects = read('_redirects').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split(/\s+/)[0]);
const ids = html => [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const comma = n => n.toFixed(2).replace('.', ',');

test('the two home pages name each other as the same page in English and Swedish', () => {
  assert.match(sv, /<html lang="sv"/);
  assert.match(sv, /<link rel="canonical" href="https:\/\/ftw\.energy\/sv\/">/);
  for (const html of [en, sv]) {
    assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/ftw\.energy\/">/);
    assert.match(html, /<link rel="alternate" hreflang="sv" href="https:\/\/ftw\.energy\/sv\/">/);
  }
  assert.equal(en.match(/<a href="\/sv\/" hreflang="sv" lang="sv">Svenska<\/a>/g)?.length, 2, 'both English menus offer Svenska');
  assert.equal(sv.match(/<a href="\/" hreflang="en" lang="en">English<\/a>/g)?.length, 2, 'both Swedish menus offer English');
});

test('the Swedish home page has every part of the English one, in the same order', () => {
  assert.deepEqual(ids(sv), ids(en));
});

test('every internal link and anchor on both home pages reaches a page', () => {
  const broken = [];
  for (const [page, html] of [['index.html', en], ['sv/index.html', sv]]) {
    for (const [, ref] of html.matchAll(/href="([^"]+)"/g)) {
      if (!ref.startsWith('/') && !ref.startsWith('#')) continue;
      const [path, hash] = ref.split('#');
      const clean = (path || '').split('?')[0];
      const target = clean === '' ? page : served(clean);
      if (!target) {
        if (!redirects.includes(clean)) broken.push(`${page}: ${ref}`);
        continue;
      }
      if (hash && target.endsWith('.html') && !ids(read(target)).includes(hash)) broken.push(`${page}: ${ref} (no #${hash})`);
    }
  }
  assert.deepEqual(broken, []);
});

test('the Swedish page keeps to Swedish pages where one exists', () => {
  for (const [, path] of sv.matchAll(/href="(\/[^"#?]*)/g)) {
    if (path === '/' || path.startsWith('/sv/')) continue;
    if (exists(`sv${path}.html`)) assert.fail(`sv/index.html links ${path}, which has a Swedish page`);
  }
  assert.doesNotMatch(sv, /href="https:\/\/apps\.apple\.com\/app\//, 'App Store links open the Swedish store');
});

test('the Swedish figures come from the model, with a decimal comma', () => {
  const saved = withoutPlan.cost - withPlan.cost;
  assert.match(sv, new RegExp(`<span id="cost">${comma(withoutPlan.cost)}</span>`));
  assert.match(sv, new RegExp(`<b id="avg">${comma(withoutPlan.cost / withoutPlan.bought)}</b>`));
  assert.match(sv, new RegExp(`Sparar <b>${comma(saved)} kr</b>, ${Math.round((saved / withoutPlan.cost) * 100)} %`));
  assert.match(sv, /Exempeldag · Simulerat hem/);
  assert.match(sv, /Det är inget uppmätt resultat/);
});

test('both home pages give the same MCP address, install line and sign-up lists', () => {
  const pick = (html, re) => html.match(re)?.[1];
  assert.equal(pick(sv, /<code id="mcp-url">([^<]+)<\/code>/), pick(en, /<code id="mcp-url">([^<]+)<\/code>/));
  assert.equal(pick(sv, /<code id="install-line">([\s\S]*?)<\/code>/), pick(en, /<code id="install-line">([\s\S]*?)<\/code>/));
  const lists = html => [...html.matchAll(/data-list="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(lists(sv), lists(en));
  const countries = html => [...html.matchAll(/<option value="([A-Z]*)"/g)].map(m => m[1]);
  assert.deepEqual(countries(sv), countries(en));
});

test('every Swedish page leads home to the Swedish home page', () => {
  for (const file of readdirSync(new URL('../sv', import.meta.url)).filter(f => f.endsWith('.html') && f !== 'index.html')) {
    const brand = read(`sv/${file}`).match(/<a class="brand" href="([^"]+)"/);
    assert.equal(brand?.[1], '/sv/', `sv/${file}`);
  }
});
