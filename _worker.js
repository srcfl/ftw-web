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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.replace(/\/$/, '') === '/api/signup') return signup(request, env, url);
    return env.ASSETS.fetch(request);
  }
};
