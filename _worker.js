function json(data, status = 200, extra = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } });
}

async function boundedJSON(request, limit) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('invalid_body');
  const chunks = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) { await reader.cancel(); throw new Error('body_too_large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

// The consent each list records. privacy.html describes both.
const lists = { news: 'news-2026-10-30', gateway: 'gateway-2026-10-30' };
// The same lists by their names in Utskick.
const utskickLists = { news: 'ftw-news', gateway: 'ftw-box' };
const countries = new Set(['SE', 'NO', 'DK', 'FI', 'DE', 'NL', 'EU', 'XX']);
const emailPattern = /^[^\s@<>()\[\],;:"]+@[^\s@<>()\[\],;:"]+\.[^\s@<>()\[\],;:"]{2,}$/;

async function signup(request, env, url) {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' });
  if (request.headers.get('Origin') !== url.origin) return json({ error: 'origin_not_allowed' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'invalid_content_type' }, 415);
  let body;
  try { body = await boundedJSON(request, 1024); }
  catch { return json({ error: 'invalid_body' }, 400); }
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const country = typeof body?.country === 'string' && body.country ? body.country : null;
  if (!Object.hasOwn(lists, body?.list ?? '')) return json({ error: 'invalid_list' }, 400);
  if (email.length > 254 || !emailPattern.test(email)) return json({ error: 'invalid_email' }, 400);
  if (country !== null && !countries.has(country)) return json({ error: 'invalid_country' }, 400);
  // A filled hidden field means a form-filling bot. Answer as if it worked and store nothing.
  if (body.website) return json({ ok: true });
  if (!env.UTSKICK) return json({ error: 'signup_unavailable' }, 503);
  try {
    // Utskick (srcfl/utskick) keeps the lists and sends the email. The call goes over a service
    // binding and never leaves Cloudflare. With the visitor's IP address, Utskick limits sign-ups
    // per visitor instead of for the whole site; it does not store the address.
    await env.UTSKICK.subscribe({ email, list: utskickLists[body.list], country, consent: lists[body.list], source: 'ftw-web',
      ip: request.headers.get('CF-Connecting-IP') });
  } catch (error) {
    console.error(JSON.stringify({ event: 'signup_failed', name: error.name }));
    return json({ error: 'signup_unavailable' }, 503);
  }
  // The same answer for a new and a known address, so the form does not reveal who signed up.
  return json({ ok: true });
}

const defaultDocsOrigin = 'https://ftw-docs.sourceful-labs.workers.dev';

async function proxyDocs(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET, HEAD' });
  }
  if (url.pathname === '/docs') {
    return Response.redirect(`${url.origin}/docs/${url.search}`, 308);
  }
  const docsOrigin = (env?.FTW_DOCS_ORIGIN || defaultDocsOrigin).replace(/\/$/, '');
  const upstreamPath = url.pathname.slice('/docs'.length) || '/';
  const upstreamUrl = `${docsOrigin}${upstreamPath}${url.search}`;
  const upstream = await fetch(upstreamUrl, {
    method: request.method,
    headers: {
      Accept: request.headers.get('Accept') || '*/*',
      'Accept-Encoding': request.headers.get('Accept-Encoding') || '',
    },
    redirect: 'manual',
  });

  const headers = new Headers(upstream.headers);
  const location = headers.get('Location');
  if (location) {
    if (location.startsWith(docsOrigin)) {
      const rest = location.slice(docsOrigin.length) || '/';
      headers.set('Location', rest.startsWith('/docs') ? rest : `/docs${rest.startsWith('/') ? rest : '/' + rest}`);
    } else if (location.startsWith('/') && !location.startsWith('//') && !location.startsWith('/docs')) {
      headers.set('Location', `/docs${location}`);
    }
  }

  const lower = upstreamPath.toLowerCase();
  const currentType = (headers.get('Content-Type') || '').toLowerCase();
  if (lower.endsWith('.md') && (!currentType || currentType.startsWith('application/octet-stream'))) {
    headers.set('Content-Type', 'text/markdown; charset=utf-8');
  } else if (/\/llms(?:-[a-z-]+)?\.txt$/.test(lower) && (!currentType || currentType.startsWith('application/octet-stream'))) {
    headers.set('Content-Type', 'text/plain; charset=utf-8');
  }

  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}

// HTML pages that have a Markdown twin. A client that names text/markdown, and does not
// prefer text/html, receives the twin. The .md URL is the canonical Markdown source.
const twins = { '/ai': '/ai.md', '/ai/box': '/ai/box.md' };
const markdownPaths = new Set(Object.values(twins));
const plainPaths = new Set(['/llms.txt']);

// The q of an explicitly named type, or null when the header never names it.
// */* does not count: curl and browsers send it, and that must stay HTML.
function explicitQuality(accept, type) {
  let best = null;
  for (const part of accept.split(',')) {
    const [name, ...params] = part.split(';');
    if (name.trim().toLowerCase() !== type) continue;
    let quality = 1;
    for (const param of params) {
      const [key, value] = param.split('=');
      if (key.trim().toLowerCase() === 'q') quality = Number(value);
    }
    if (!Number.isFinite(quality)) quality = 0;
    quality = Math.min(1, Math.max(0, quality));
    best = best === null ? quality : Math.max(best, quality);
  }
  return best;
}

function wantsMarkdown(request) {
  const accept = request.headers.get('Accept');
  if (!accept) return false;
  const markdown = explicitQuality(accept, 'text/markdown');
  if (markdown === null || markdown === 0) return false;
  const html = explicitQuality(accept, 'text/html') ?? 0;
  return markdown >= html;
}

function decorate(response, { type, link, vary = false } = {}) {
  const headers = new Headers(response.headers);
  if (type && (response.status === 200 || response.status === 304)) headers.set('Content-Type', type);
  if (link) headers.set('Link', link);
  if (vary) {
    const current = headers.get('Vary');
    const names = current ? current.split(',').map(part => part.trim().toLowerCase()) : [];
    if (!names.includes('accept')) headers.set('Vary', current ? `${current}, Accept` : 'Accept');
  }
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function fetchAsset(request, env, url, pathname) {
  if (pathname === url.pathname) return env.ASSETS.fetch(request);
  const headers = new Headers(request.headers);
  headers.delete('If-None-Match');
  headers.delete('If-Modified-Since');
  return env.ASSETS.fetch(new Request(new URL(pathname, url.origin), { method: request.method, headers }));
}

// /llms.txt, /ai, /ai.md, /ai/box and /ai/box.md. Other paths return null and stay on ASSETS.
async function agentPage(request, env, url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const twin = twins[path];
  if (twin) {
    if (wantsMarkdown(request)) {
      const response = await fetchAsset(request, env, url, twin);
      return decorate(response, {
        type: 'text/markdown; charset=utf-8',
        link: `<${twin}>; rel="alternate"; type="text/markdown"`,
        vary: true
      });
    }
    const response = await fetchAsset(request, env, url, url.pathname);
    return decorate(response, {
      link: `<${twin}>; rel="alternate"; type="text/markdown"`,
      vary: true
    });
  }
  if (markdownPaths.has(path)) {
    const response = await fetchAsset(request, env, url, path);
    const htmlPath = path.slice(0, -3);
    return decorate(response, {
      type: 'text/markdown; charset=utf-8',
      link: `<${htmlPath}>; rel="alternate"; type="text/html"`
    });
  }
  if (plainPaths.has(path)) {
    const response = await fetchAsset(request, env, url, path);
    return decorate(response, { type: 'text/plain; charset=utf-8' });
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.replace(/\/$/, '') === '/api/signup') return signup(request, env, url);
    if (url.pathname === '/docs' || url.pathname.startsWith('/docs/')) return proxyDocs(request, env, url);
    if (request.method === 'GET' || request.method === 'HEAD') {
      const page = await agentPage(request, env, url);
      if (page) return page;
    }
    return env.ASSETS.fetch(request);
  }
};
