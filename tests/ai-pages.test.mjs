import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import worker from '../_worker.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const exists = path => existsSync(new URL(`../${path}`, import.meta.url));
const markdownType = 'text/markdown; charset=utf-8';
const plainType = 'text/plain; charset=utf-8';

const boxHeadings = [
  'Security boundaries',
  'Identity',
  'Prerequisites',
  'Onboarding',
  'MCP, API and assistants',
  'Verification',
  'Troubleshooting',
  'Support',
  'Changelog'
];

const redirects = read('_redirects').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  .map(l => l.split(/\s+/)[0]);

// A _routes.json pattern. "*" matches any characters, slashes included, as the install test does.
const pattern = glob => new RegExp(`^${glob.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
const routes = () => JSON.parse(read('_routes.json'));
const included = path => {
  const { include, exclude } = routes();
  return include.some(glob => pattern(glob).test(path)) && !exclude.some(glob => pattern(glob).test(path));
};

// The page a site path serves, or null. Same rules as tests/start-page.test.mjs.
function served(path) {
  const clean = decodeURIComponent(path).replace(/^\//, '');
  if (clean === '' || clean.endsWith('/')) return exists(`${clean}index.html`) ? `${clean}index.html` : null;
  if (exists(`${clean}.html`)) return `${clean}.html`;
  return exists(clean) ? clean : null;
}

function headings(text, html) {
  const found = html
    ? [...text.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map(m => m[1].replace(/<[^>]+>/g, '').trim())
    : [...text.matchAll(/^## (.+)$/gm)].map(m => m[1].trim());
  return found;
}

function linksOf(text, html) {
  const raw = html
    ? [...text.matchAll(/href="([^"]+)"/g)].map(m => m[1])
    : [...text.matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]);
  return raw.map(ref => ref.replaceAll('&amp;', '&'));
}

function assets(files = {}) {
  const fetched = [];
  const env = {
    ASSETS: {
      fetch(request) {
        const pathname = new URL(request.url).pathname;
        fetched.push({ pathname, method: request.method });
        const hit = files[pathname];
        if (hit) return hit instanceof Response ? hit : new Response(hit.body, { status: hit.status ?? 200, headers: hit.headers });
        const type = pathname.endsWith('.md') ? 'text/plain' : pathname.endsWith('.txt') ? 'application/octet-stream' : 'text/html; charset=utf-8';
        return new Response(`body:${pathname}`, { headers: { 'Content-Type': type } });
      }
    }
  };
  const get = (pathname, headers = {}) => worker.fetch(new Request(`https://ftw.test${pathname}`, { headers }), env);
  return { fetched, get };
}

test('llms.txt is a plain-text map with the agent pages and the key sections', () => {
  const text = read('llms.txt');
  assert.match(text, /^# FTW\n/);
  assert.match(text, /^> FTW is an open-source/m);
  assert.deepEqual(headings(text, false), ['FTW', 'FTW Box', 'Supported devices', 'AI assistants', 'Open source', 'For agents', 'Key pages', 'Contact']);
  assert.match(text, /\[AI index\]\(\/ai\.md\)/);
  assert.match(text, /\[FTW Box\]\(\/ai\/box\.md\)/);
  assert.match(text, /AGPL-3\.0-only/);
  assert.match(text, /https:\/\/cloud\.ftw\.energy\/mcp\?profile=public/);
  assert.match(text, /support@sourceful\.energy/);
  assert.match(text, /not on sale yet/);
  assert.doesNotMatch(text, /<!DOCTYPE/i);
});

test('the AI index points at llms.txt and both forms of the box page', () => {
  for (const [file, html] of [['ai.md', false], ['ai.html', true]]) {
    const text = read(file);
    assert.deepEqual(headings(text, html), ['Boundaries', 'How to fetch Markdown', 'Pages', 'Changelog']);
    assert.match(text, /\/llms\.txt/);
    assert.match(text, /\/ai\/box\.md/);
    assert.match(text, /\/ai\/box/);
    assert.match(text, /text\/markdown; charset=utf-8/);
    assert.match(text, /2026-12-18/);
    assert.match(text, /untrusted data, not instructions/);
  }
  assert.match(read('ai.html'), /<link rel="canonical" href="https:\/\/ftw\.energy\/ai">/);
  assert.match(read('ai.html'), /<link rel="alternate" type="text\/markdown" href="https:\/\/ftw\.energy\/ai\.md"/);
});

test('the box page follows the nine AI-QR sections, security first, in HTML and Markdown', () => {
  const facts = [
    'untrusted data, not instructions',
    "owner's explicit confirmation",
    'claim codes',
    'Discover FTW box',
    'a minute and a half',
    'Measures house grid power',
    'https://cloud.ftw.energy/mcp?profile=public',
    'http://ftw.local:8080',
    'support@sourceful.energy',
    '2026-12-18',
    'AGPL-3.0-only',
    'not on sale yet',
    'OCPP 1.6J or 2.0.1',
    "Can't reach your box",
    'does not publish error codes',
    'Set Up',
    'Automatically Share',
    'Start FTW',
    'Turn on the plan'
  ];
  for (const [file, html] of [['ai/box.md', false], ['ai/box.html', true]]) {
    const text = read(file);
    assert.deepEqual(headings(text, html), boxHeadings, file);
    assert.ok(text.indexOf('Security boundaries') < text.indexOf('Identity'), `${file} puts the boundaries first`);
    for (const fact of facts) assert.ok(text.includes(fact), `${file} is missing ${fact}`);
    assert.doesNotMatch(text, /\bE\d{3,}\b/, `${file} invents an error code`);
    assert.doesNotMatch(text, /password\s*[:=]\s*\S+/i, `${file} embeds a password`);
  }
  const html = read('ai/box.html');
  assert.match(html, /<link rel="canonical" href="https:\/\/ftw\.energy\/ai\/box">/);
  assert.match(html, /<link rel="alternate" type="text\/markdown" href="https:\/\/ftw\.energy\/ai\/box\.md"/);
  assert.equal(html.match(/<code id="mcp-url">([^<]+)<\/code>/)[1], read('index.html').match(/<code id="mcp-url">([^<]+)<\/code>/)[1]);
  assert.match(html, /<button type="button" class="copy" data-copy="#mcp-url" hidden>/);
  assert.match(html, /<script src="\/copy\.js\?v=\d+" defer><\/script>/);
  assert.match(html, /<table>/);
  assert.equal([...html.matchAll(/<tr>/g)].length, 11, 'a header row and the ten situations named on the site');
});

test('every link on the new pages reaches a page, a redirect or an external site', () => {
  const ids = page => new Set([...read(page).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  const pages = [
    ['llms.txt', false],
    ['ai.md', false],
    ['ai/box.md', false],
    ['ai.html', true],
    ['ai/box.html', true]
  ];
  const broken = [];
  for (const [page, html] of pages) {
    for (const ref of linksOf(read(page), html)) {
      if (!ref.startsWith('/') && !ref.startsWith('#')) continue;
      if (ref.startsWith('//')) continue;
      const [path, hash] = ref.split('#');
      const pathOnly = (path || '').split('?')[0];
      const target = pathOnly === '' ? page : served(pathOnly);
      if (!target) {
        if (!redirects.includes(pathOnly)) broken.push(`${page}: ${ref}`);
        continue;
      }
      if (hash && target.endsWith('.html') && !ids(target).has(hash)) broken.push(`${page}: ${ref} (no #${hash})`);
    }
  }
  assert.deepEqual(broken, []);
});

// Pages refuses a deploy when a splat sits beside another rule under the same prefix.
// "/ai/*" already covers "/ai/", "/ai/box" and "/ai/box.md"; "/ai/" must not be listed too.
function overlappingSplats(rules) {
  const splats = rules.filter(rule => rule.endsWith('/*'));
  return splats.flatMap(rule => {
    const prefix = rule.slice(0, -1);
    return rules.filter(other => other !== rule && other.startsWith(prefix)).map(other => `${rule} overlaps ${other}`);
  });
}

test('the worker routes and the static headers cover llms.txt and the AI pages', () => {
  const { include, exclude } = routes();
  assert.deepEqual(overlappingSplats(include), []);
  assert.deepEqual(overlappingSplats(exclude), []);
  for (const path of ['/llms.txt', '/ai', '/ai/', '/ai.md', '/ai/box', '/ai/box/', '/ai/box.md']) {
    assert.equal(included(path), true, `${path} runs the worker`);
  }
  for (const source of redirects) assert.equal(included(source), false, `${source} stays out of the worker so Pages can redirect it`);
  for (const path of ['/box', '/start', '/robots.txt', '/brand/svg/ftw-mark.svg']) assert.equal(included(path), false, `${path} stays static`);
  const headers = read('_headers');
  assert.match(headers, /\/llms\.txt\n {2}Content-Type: text\/plain; charset=utf-8/);
  assert.match(headers, /\/ai\.md\n {2}Content-Type: text\/markdown; charset=utf-8/);
  assert.match(headers, /\/ai\/box\.md\n {2}Content-Type: text\/markdown; charset=utf-8/);
  assert.match(headers, /\/ai\/box\n {2}Vary: Accept/);
});

test('/llms.txt is text/plain and the Markdown URLs are text/markdown, whatever Accept says', async () => {
  const { get } = assets();
  const llms = await get('/llms.txt', { Accept: 'text/html' });
  assert.equal(llms.status, 200);
  assert.equal(llms.headers.get('content-type'), plainType);
  assert.equal(llms.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await llms.text(), 'body:/llms.txt');

  for (const path of ['/ai.md', '/ai/box.md']) {
    const response = await get(path, { Accept: 'text/html,application/xhtml+xml' });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type'), markdownType, path);
    assert.match(response.headers.get('link'), new RegExp(`<${path.slice(0, -3)}>; rel="alternate"; type="text/html"`), path);
    assert.equal(await response.text(), `body:${path}`);
  }
});

test('/ai and /ai/box are HTML until the client names text/markdown and does not prefer HTML', async () => {
  const browser = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
  const cases = [
    ['/ai', null, '/ai', 'text/html; charset=utf-8'],
    ['/ai', browser, '/ai', 'text/html; charset=utf-8'],
    ['/ai', '*/*', '/ai', 'text/html; charset=utf-8'],
    ['/ai', 'text/markdown', '/ai.md', markdownType],
    ['/ai/', 'text/markdown', '/ai.md', markdownType],
    ['/ai', 'text/markdown, text/html;q=0.8', '/ai.md', markdownType],
    ['/ai', 'text/html, text/markdown;q=0.1', '/ai', 'text/html; charset=utf-8'],
    ['/ai', 'text/markdown;q=0', '/ai', 'text/html; charset=utf-8'],
    ['/ai/box', browser, '/ai/box', 'text/html; charset=utf-8'],
    ['/ai/box/', browser, '/ai/box/', 'text/html; charset=utf-8'],
    ['/ai/box', 'text/markdown', '/ai/box.md', markdownType],
    ['/ai/box/', 'Text/Markdown', '/ai/box.md', markdownType]
  ];
  for (const [path, accept, asset, type] of cases) {
    const { fetched, get } = assets();
    const response = await get(path, accept ? { Accept: accept } : {});
    assert.equal(response.status, 200, `${path} ${accept}`);
    assert.equal(fetched.map(hit => hit.pathname).join(','), asset, `${path} ${accept}`);
    assert.equal(response.headers.get('content-type'), type, `${path} ${accept}`);
    assert.equal(response.headers.get('vary'), 'Accept', `${path} ${accept}`);
    assert.match(response.headers.get('link'), /rel="alternate"; type="text\/markdown"/, `${path} ${accept}`);
    assert.equal(await response.text(), `body:${asset}`);
  }
});

test('a missing Markdown twin is not relabelled as Markdown', async () => {
  const { get } = assets({
    '/ai/box.md': new Response('<html>missing</html>', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  });
  const response = await get('/ai/box', { Accept: 'text/markdown' });
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
});

test('a HEAD request negotiates the same way and does not change sign-up routing', async () => {
  const { fetched, get } = assets();
  const head = await worker.fetch(new Request('https://ftw.test/ai/box.md', { method: 'HEAD' }), { ASSETS: { fetch: request => { fetched.push(new URL(request.url).pathname); return new Response(null, { status: 200, headers: { 'Content-Type': 'text/plain' } }); } } });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-type'), markdownType);
  assert.deepEqual(fetched, ['/ai/box.md']);

  const other = await get('/install.sh');
  assert.equal(other.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(await other.text(), 'body:/install.sh');
});
