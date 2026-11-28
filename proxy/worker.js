/**
 * Cloudflare Worker — read-only CORS proxy for Polymarket public APIs.
 * Routes:  /gamma/*  -> https://gamma-api.polymarket.com/*
 *          /data/*   -> https://data-api.polymarket.com/*
 * Only GET is allowed. No keys, no cookies are forwarded.
 */
const ROUTES = {
  '/gamma/': 'https://gamma-api.polymarket.com/',
  '/data/': 'https://data-api.polymarket.com/'
};
// Giới hạn trang được phép dùng proxy (để trống = cho phép tất cả)
const ALLOWED_ORIGINS = ['https://jameshamers.github.io'];

function cors(origin) {
  const ok = !ALLOWED_ORIGINS.length || ALLOWED_ORIGINS.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? (origin || '*') : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
}

export default {
  async fetch(req) {
    const origin = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (req.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors(origin) });
    const url = new URL(req.url);
    for (const [prefix, base] of Object.entries(ROUTES)) {
      if (url.pathname.startsWith(prefix)) {
        const target = base + url.pathname.slice(prefix.length) + url.search;
        const r = await fetch(target, { headers: { Accept: 'application/json' }, cf: { cacheTtl: 2 } });
        const h = new Headers(r.headers);
        Object.entries(cors(origin)).forEach(([k, v]) => h.set(k, v));
        h.delete('set-cookie');
        return new Response(r.body, { status: r.status, headers: h });
      }
    }
    return new Response('Not found', { status: 404, headers: cors(origin) });
  }
};
