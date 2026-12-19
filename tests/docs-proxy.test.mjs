import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../_worker.js';

test('GET /docs redirects permanently to /docs/', async () => {
  const res = await worker.fetch(new Request('https://ftw.energy/docs'), {});
  assert.equal(res.status, 308);
  assert.equal(res.headers.get('Location'), 'https://ftw.energy/docs/');
});

test('POST /docs/ returns 405 Method Not Allowed', async () => {
  const res = await worker.fetch(new Request('https://ftw.energy/docs/', { method: 'POST' }), {});
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('Allow'), 'GET, HEAD');
});

test('GET /docs/* proxies to ftw-docs.sourceful-labs.workers.dev with /docs stripped and preserves Markdown/llms Content-Type', async () => {
  const origFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    if (String(url).endsWith('/devices/pixii.md')) {
      return new Response('# Pixii', { status: 200, headers: { 'Content-Type': 'application/octet-stream' } });
    }
    if (String(url).endsWith('/llms.txt')) {
      return new Response('# FTW Documentation', { status: 200, headers: {} });
    }
    if (String(url).endsWith('/sv/devices/pixii')) {
      return new Response(null, { status: 308, headers: { Location: '/sv/devices/pixii/' } });
    }
    return new Response('<html>ok</html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  };
  try {
    const mdRes = await worker.fetch(new Request('https://ftw.energy/docs/devices/pixii.md'), {});
    assert.equal(mdRes.status, 200);
    assert.equal(mdRes.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
    assert.equal(await mdRes.text(), '# Pixii');

    const llmsRes = await worker.fetch(new Request('https://ftw.energy/docs/llms.txt'), {});
    assert.equal(llmsRes.status, 200);
    assert.match(llmsRes.headers.get('Content-Type'), /^text\/plain;/i);

    const redirRes = await worker.fetch(new Request('https://ftw.energy/docs/sv/devices/pixii'), {});
    assert.equal(redirRes.status, 308);
    assert.equal(redirRes.headers.get('Location'), '/docs/sv/devices/pixii/');

    assert.deepEqual(seen, [
      'https://ftw-docs.sourceful-labs.workers.dev/devices/pixii.md',
      'https://ftw-docs.sourceful-labs.workers.dev/llms.txt',
      'https://ftw-docs.sourceful-labs.workers.dev/sv/devices/pixii',
    ]);
  } finally {
    globalThis.fetch = origFetch;
  }
});
