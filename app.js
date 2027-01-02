/* Execution Terminal — live market data (Binance · Coinbase · Polymarket) · vanilla JS + Canvas */
window.addEventListener('error', e => {   // show script errors on the page for easier diagnosis
  let b = document.getElementById('errBar');
  if (!b) { b = document.createElement('div'); b.id = 'errBar'; b.style.cssText = 'position:fixed;left:8px;right:8px;bottom:40px;z-index:99;background:#3b0d14;color:#fecdd3;border:1px solid #7f1d1d;border-radius:6px;padding:8px 10px;font:11px monospace'; document.body.appendChild(b); }
  b.textContent = 'Script error: ' + e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')';
});
(() => {
'use strict';

/* ===================== CONFIG ===================== */
const CONFIG = {
  brand: 'HELIX',
  product: 'Execution Terminal',
  subtitle: 'Polymarket 5-minute crypto markets, priced against Binance and Coinbase',
  version: 'v4.3.2',
  assets: ['BTC', 'ETH', 'SOL', 'XRP'],
  focus: 'BTC',     // market shown in detail
  proxy: 'https://pm-proxy.1996manhcuong1996.workers.dev',   // Cloudflare Worker URL (see proxy/worker.js), required for Polymarket Gamma/Data API
  wallet: ''        // optional default wallet; can also be entered in the Account tab
};
// URL overrides: ?focus=ETH&proxy=https://...&wallet=0x...
const QS = new URLSearchParams(location.search);
['focus', 'proxy', 'wallet'].forEach(k => { if (QS.get(k)) CONFIG[k] = QS.get(k).trim(); });
CONFIG.focus = CONFIG.focus.toUpperCase();
if (!CONFIG.assets.includes(CONFIG.focus)) CONFIG.focus = 'BTC';

const EP = {
  bnWs: ['wss://stream.binance.com:9443/stream?streams=', 'wss://data-stream.binance.vision/stream?streams='],
  bnRest: ['https://api.binance.com', 'https://data-api.binance.vision'],
  cbWs: 'wss://ws-feed.exchange.coinbase.com',
  pmWs: 'wss://ws-subscriptions-clob.polymarket.com/ws/market',
  gamma: 'https://gamma-api.polymarket.com',
  data: 'https://data-api.polymarket.com'
};

/* ===================== HELPERS ===================== */
const $ = id => document.getElementById(id);
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const C = { grid: '#1a2335', grid2: '#232e45', tx: '#e4e9f2', tx2: '#a3aec2', dim: '#6b778d', g: '#2fb67c', r: '#e5484d',
  y: '#e8a33d', c: '#6ea8ff', b: '#6ea8ff', p: '#9b8afb', w: '#e4e9f2', o: '#d9822b' };
const FONT = "10px 'IBM Plex Mono', monospace";
const A = CONFIG.assets, AI = Object.fromEntries(A.map((a, i) => [a, i]));
let F = CONFIG.focus;
if (!QS.get('focus')) { try { const f = localStorage.getItem('helix.focus'); if (A.includes(f)) F = f; } catch { } }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (n, d = 2) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const usd = (n, d = 2) => (n < 0 ? '-$' : '$') + fmt(Math.abs(n), d);
const cents = p => p == null || isNaN(p) ? '—' : (p * 100).toFixed(1) + '¢';
const sgnC = e => e == null || isNaN(e) ? '—' : (e >= 0 ? '+' : '') + (e * 100).toFixed(1) + '¢';
const hhmmss = t => new Date(t).toISOString().substr(11, 8);
const hhmm = s => new Date(s * 1000).toISOString().substr(11, 5);
const push = (a, v, max) => { a.push(v); if (a.length > max) a.shift(); };
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const parseArr = v => Array.isArray(v) ? v : (() => { try { return JSON.parse(v || '[]'); } catch { return []; } })();
const pick = (o, ...k) => { for (const x of k) if (o && o[x] != null) return o[x]; return null; };
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function erf(x) { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + .3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x)); }
const Phi = z => .5 * (1 + erf(z / Math.SQRT2));
const logit = p => Math.log(p / (1 - p)), sigm = x => 1 / (1 + Math.exp(-x));

function ctx(c) {
  const r = c.getBoundingClientRect(), w = Math.max(10, r.width), h = Math.max(10, r.height);
  const W = Math.round(w * DPR), H = Math.round(h * DPR);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const x = c.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, w, h); x.font = FONT;
  return { x, w, h };
}
function gridLines(x, w, h, nx, ny, col = C.grid, ox = 0, oy = 0) {
  x.strokeStyle = col; x.lineWidth = 1; x.beginPath();
  for (let i = 0; i <= nx; i++) { const X = Math.round(ox + w * i / nx) + .5; x.moveTo(X, oy); x.lineTo(X, oy + h); }
  for (let j = 0; j <= ny; j++) { const Y = Math.round(oy + h * j / ny) + .5; x.moveTo(ox, Y); x.lineTo(ox + w, Y); }
  x.stroke();
}
function plot(x, arr, X0, Y0, w, h, mn, mx, col, lw = 1.2, n = arr.length) {
  const sx = w / Math.max(1, n - 1), rng = (mx - mn) || 1; let on = false;
  x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
  arr.forEach((v, i) => { if (v == null || isNaN(v)) { on = false; return; }
    const X = X0 + i * sx, Y = Y0 + h - (v - mn) / rng * h; on ? x.lineTo(X, Y) : x.moveTo(X, Y); on = true; });
  x.stroke();
}
function empty(x, w, h, msg) { x.fillStyle = C.dim; x.textAlign = 'center'; x.fillText(msg, w / 2, h / 2 + 3); x.textAlign = 'left'; }

async function getJSON(url, ms = 8000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
const direct = { gamma: true, data: true };
async function pmGet(kind, path) {   // Polymarket REST: try direct, fall back to the proxy if CORS blocks it
  if (direct[kind]) { try { return await getJSON(EP[kind] + path); } catch (e) { direct[kind] = false; } }
  if (!CONFIG.proxy) throw new Error('no-proxy');
  return getJSON(CONFIG.proxy.replace(/\/$/, '') + '/' + kind + path);
}
async function bnGet(path) { for (const b of EP.bnRest) { try { return await getJSON(b + path); } catch (e) { /* next */ } } throw new Error('binance'); }

/* ===================== STATE ===================== */
const ST = {
  t0: Date.now(), msgs: 0, rate: 0, lat: null, src: { bn: 0, cb: 0, pm: 0 },
  spot: {}, cb: {}, k1m: {}, win: { start: 0, end: 0 }, mk: {}, idmap: {},
  tape: [], trades5m: [], dirtyTape: false,
  heat: Array.from({ length: A.length * 2 }, () => new Array(30).fill(0)), heatCur: new Array(A.length * 2).fill(0),
  hist: {}, trail: {}, osc: { fair: [], mid: [], edge: [] }, flag: {}, bursts: [], acct: null
};
A.forEach(a => { ST.spot[a] = null; ST.cb[a] = null; ST.k1m[a] = []; ST.hist[a] = { fair: [], mid: [] }; ST.trail[a] = []; });

/* ===================== EVENT LOG ===================== */
function log(key, msg, cls = '') {
  const el = document.createElement('div'); el.className = `tr new ${cls}`;
  el.innerHTML = `<span class="t">${hhmmss(Date.now())}</span><span class="key">${esc(key)}</span><span class="msg">${esc(msg)}</span>`;
  const box = $('trace'); box.prepend(el); while (box.children.length > 40) box.lastChild.remove();
}

/* ===================== BINANCE ===================== */
function upsertK(a, k) {
  const arr = ST.k1m[a], last = arr[arr.length - 1];
  if (last && last.t === k.t) arr[arr.length - 1] = k; else if (!last || k.t > last.t) { arr.push(k); if (arr.length > 180) arr.shift(); }
  const m = ST.mk[a]; if (m && !m.s0 && k.t === ST.win.start * 1000) { m.s0 = k.o; m.s0src = 'Binance 1m open'; }
}
async function loadKlines() {
  await Promise.all(A.map(async a => {
    try {
      const d = await bnGet(`/api/v3/klines?symbol=${a}USDT&interval=1m&limit=180`);
      ST.k1m[a] = d.map(k => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }));
      ST.spot[a] = ST.k1m[a][ST.k1m[a].length - 1].c;
    } catch (e) { log('error', `Binance REST klines ${a} failed`, 'risk'); }
  }));
}
let bnTry = 0;
function connectBinance() {
  const streams = A.map(a => `${a.toLowerCase()}usdt@kline_1m`).concat(`${F.toLowerCase()}usdt@aggTrade`).join('/');
  const url = EP.bnWs[bnTry % EP.bnWs.length] + streams, ws = new WebSocket(url);
  ws.onopen = () => { ST.src.bn = 1; log('feed', `Binance connected (${new URL(url).host})`, 'flip'); };
  ws.onmessage = ev => {
    ST.msgs++; let m; try { m = JSON.parse(ev.data); } catch { return; } const d = m.data || m;
    if (d.e === 'kline') { const a = d.s.replace('USDT', ''), k = d.k; upsertK(a, { t: k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v }); ST.spot[a] = +k.c; }
    else if (d.e === 'aggTrade') { ST.spot[d.s.replace('USDT', '')] = +d.p; ST.lat = Math.max(0, Date.now() - d.E); }
  };
  ws.onclose = () => { if (ST.src.bn === 1) log('feed', 'Binance disconnected, retrying', 'risk'); ST.src.bn = -1; bnTry++; setTimeout(connectBinance, 3000); };
  ws.onerror = () => ws.close();
}

/* ===================== COINBASE ===================== */
function connectCoinbase() {
  const ws = new WebSocket(EP.cbWs);
  ws.onopen = () => { ws.send(JSON.stringify({ type: 'subscribe', product_ids: A.map(a => a + '-USD'), channels: ['ticker'] })); ST.src.cb = 1; log('feed', 'Coinbase connected', 'flip'); };
  ws.onmessage = ev => { ST.msgs++; let d; try { d = JSON.parse(ev.data); } catch { return; } if (d.type === 'ticker' && d.product_id) ST.cb[d.product_id.split('-')[0]] = +d.price; };
  ws.onclose = () => { ST.src.cb = -1; setTimeout(connectCoinbase, 4000); };
  ws.onerror = () => ws.close();
}

/* ===================== POLYMARKET ===================== */
const winStart = (t = Date.now()) => Math.floor(t / 1000 / 300) * 300;
const winPad = () => new Array(clamp(Math.floor(Date.now() / 1000) - winStart(), 0, 299)).fill(null);   // align the x-axis to window time
const newBook = () => ({ b: new Map(), a: new Map() });
let loadingWin = false;
async function loadWindow() {
  if (loadingWin) return; loadingWin = true;
  const s = winStart(); ST.win = { start: s, end: s + 300 };
  ST.idmap = {}; A.forEach(a => { ST.hist[a] = { fair: [], mid: [] }; ST.trail[a] = []; ST.flag[a] = 0; });
  const pad = winPad;
  A.forEach(a => { ST.hist[a] = { fair: pad(), mid: pad() }; });
  ST.osc = { fair: pad(), mid: pad(), edge: pad() }; kReset();
  let ok = 0, noProxy = false;
  await Promise.all(A.map(async a => {
    const slug = `${a.toLowerCase()}-updown-5m-${s}`;
    try {
      const ev = await pmGet('gamma', `/events/slug/${slug}`), m = (ev.markets || [])[0];
      if (!m) throw new Error('no market');
      const ids = parseArr(m.clobTokenIds), outs = parseArr(m.outcomes), iu = Math.max(0, outs.findIndex(o => /up/i.test(o)));
      const up = String(ids[iu]), dn = String(ids[1 - iu]);
      const k = ST.k1m[a].find(x => x.t === s * 1000);
      ST.mk[a] = { slug, title: ev.title || m.question, up, dn, books: { [up]: newBook(), [dn]: newBook() },
        best: { [up]: { bid: +m.bestBid || null, ask: +m.bestAsk || null }, [dn]: { bid: null, ask: null } },
        s0: k ? k.o : null, s0src: k ? 'Binance 1m open' : null };
      ST.idmap[up] = { a, o: 'UP' }; ST.idmap[dn] = { a, o: 'DOWN' }; ok++;
    } catch (e) { ST.mk[a] = null; if (e.message === 'no-proxy') noProxy = true; }
  }));
  loadingWin = false;
  if (ok) { log('window', `Window ${hhmm(s)}–${hhmm(s + 300)} UTC, ${ok} of ${A.length} markets`, 'flip'); connectPM(); }
  else {
    ST.src.pm = noProxy ? 2 : -1;
    log('error', noProxy ? 'Polymarket API blocked by CORS — set CONFIG.proxy' : 'Polymarket Gamma unreachable, retrying in 15 s', 'risk');
    if (!noProxy) setTimeout(() => { ST.win.start = 0; }, 15000);
  }
}
let pmWs = null, pmPing = null;
function connectPM() {
  const ids = Object.keys(ST.idmap); if (!ids.length) return;
  if (pmWs) { pmWs.onclose = null; try { pmWs.close(); } catch { } }
  const ws = pmWs = new WebSocket(EP.pmWs);
  ws.onopen = () => {
    ws.send(JSON.stringify({ assets_ids: ids, type: 'market', custom_feature_enabled: true }));
    clearInterval(pmPing); pmPing = setInterval(() => ws.readyState === 1 && ws.send('PING'), 10000);
    ST.src.pm = 1; log('feed', `Polymarket stream open, ${ids.length} tokens`, 'flip');
  };
  ws.onmessage = ev => { if (ev.data === 'PONG') return; ST.msgs++; let d; try { d = JSON.parse(ev.data); } catch { return; } (Array.isArray(d) ? d : [d]).forEach(onPM); };
  ws.onclose = () => { clearInterval(pmPing); if (pmWs !== ws) return; ST.src.pm = -1; setTimeout(() => { if (pmWs === ws) connectPM(); }, 3000); };
  ws.onerror = () => ws.close();
}
const bookOf = id => { const i = ST.idmap[id]; return i && ST.mk[i.a] ? ST.mk[i.a].books[id] : null; };
const pk = p => (+p).toFixed(3);
function setBest(id, bid, ask) { const i = ST.idmap[id]; if (!i || !ST.mk[i.a]) return; const b = ST.mk[i.a].best[id];
  if (bid != null && !isNaN(bid)) b.bid = bid; if (ask != null && !isNaN(ask)) b.ask = ask; }
function refreshBest(id) { const bk = bookOf(id); if (!bk) return;
  const bids = [...bk.b.keys()].map(Number), asks = [...bk.a.keys()].map(Number);
  setBest(id, bids.length ? Math.max(...bids) : null, asks.length ? Math.min(...asks) : null); }
function onPM(m) {
  switch (m.event_type) {
    case 'book': { const bk = bookOf(m.asset_id); if (!bk) return; bk.b.clear(); bk.a.clear();
      (m.bids || m.buys || []).forEach(l => +l.size > 0 && bk.b.set(pk(l.price), +l.size));
      (m.asks || m.sells || []).forEach(l => +l.size > 0 && bk.a.set(pk(l.price), +l.size));
      refreshBest(m.asset_id); break; }
    case 'price_change': {
      const list = m.price_changes || (m.changes || []).map(c => ({ ...c, asset_id: m.asset_id }));
      list.forEach(c => { const bk = bookOf(c.asset_id); if (!bk) return; const side = c.side === 'BUY' ? bk.b : bk.a;
        +c.size > 0 ? side.set(pk(c.price), +c.size) : side.delete(pk(c.price));
        if (c.best_bid != null || c.best_ask != null) setBest(c.asset_id, c.best_bid != null ? +c.best_bid : null, c.best_ask != null ? +c.best_ask : null);
        else refreshBest(c.asset_id); });
      break; }
    case 'best_bid_ask': setBest(m.asset_id, +m.best_bid, +m.best_ask); break;
    case 'last_trade_price': onTrade(m); break;
    case 'market_resolved': { const i = ST.idmap[m.winning_asset_id]; log('resolve', `${i ? i.a : ''} resolved ${m.winning_outcome || (i && i.o)}`, 'flip'); break; }
  }
}
function onTrade(m) {
  const i = ST.idmap[m.asset_id]; if (!i) return;
  const price = +m.price, size = +m.size; if (!(price > 0) || !(size > 0)) return;
  let t = +m.timestamp || Date.now(); if (t < 1e12) t *= 1000;
  const tr = { a: i.a, o: i.o, side: (m.side || '').toUpperCase(), price, size, usd: price * size, t, hash: m.transaction_hash || '', fair: fair(i.a) };
  ST.tape.unshift(tr); if (ST.tape.length > 400) ST.tape.pop();
  ST.trades5m.push(tr); ST.dirtyTape = true;
  ST.heatCur[AI[i.a] * 2 + (i.o === 'UP' ? 0 : 1)] += tr.usd;
  ST.bursts.push({ a: i.a, o: i.o, t: 0, s: clamp(Math.log10(tr.usd + 1), .5, 4) });
  if (tr.usd >= 1000) window.dispatchEvent(new CustomEvent('helix:block', { detail: { a: i.a, o: i.o, usd: tr.usd } }));
  if (tr.usd >= 1000) log('block', `${i.a} ${i.o} ${tr.side.toLowerCase()} ${price.toFixed(2)} × ${fmt(size, 0)} = ${usd(tr.usd, 0)}`, 'edge');
}

/* ===================== MODEL ===================== */
function sigS(a) {   // per-second realized volatility from the last 60 one-minute candles (Binance)
  const k = ST.k1m[a]; if (k.length < 30) return null;
  const c = k.slice(-61).map(x => x.c), r = [];
  for (let i = 1; i < c.length; i++) r.push(Math.log(c[i] / c[i - 1]));
  const mu = r.reduce((s, v) => s + v, 0) / r.length, sd = Math.sqrt(r.reduce((s, v) => s + (v - mu) ** 2, 0) / (r.length - 1));
  return sd > 0 ? sd / Math.sqrt(60) : null;
}
function fair(a) {   // P(Up) = Φ( ln(S/S0) / (σ·√τ) )
  const m = ST.mk[a], S = ST.spot[a]; if (!m || !m.s0 || !S) return null;
  const sig = sigS(a); if (!sig) return null;
  const tau = Math.max(1, ST.win.end - Date.now() / 1000);
  return clamp(Phi(Math.log(S / m.s0) / (sig * Math.sqrt(tau))), .001, .999);
}
const best = (a, o = 'up') => { const m = ST.mk[a]; return m ? m.best[m[o]] : null; };
function mid(a) { const b = best(a); return b && b.bid != null && b.ask != null ? (b.bid + b.ask) / 2 : (b && (b.ask ?? b.bid)) ?? null; }
function edges(a) {
  const f = fair(a), u = best(a, 'up'), d = best(a, 'dn');
  return { f, up: f != null && u && u.ask != null ? f - u.ask : null, dn: f != null && d && d.ask != null ? (1 - f) - d.ask : null };
}

/* ===================== KALMAN ===================== */
const NK = 300, K = {};
function kReset() { Object.assign(K, { x: null, P: 1, Q: .004, obs: [], filt: [], band: [], innov: [], gain: [], out: 0, R: null }); }
kReset();
function kStep(p, spread) {
  if (p == null) return;
  const z = logit(clamp(p, .01, .99)), q = clamp(p, .02, .98);
  const R = Math.pow((spread || .02) / (q * (1 - q)), 2) / 12 + 1e-4; K.R = R;
  if (K.x == null) { K.x = z; K.P = R; }
  const Pp = K.P + K.Q, S = Pp + R, nu = z - K.x, nis = nu * nu / S;
  const inf = nis > 9 ? 1 : 0; if (inf) K.out++;
  const P2 = Pp + inf, g = P2 / (P2 + R);
  K.x += g * nu; K.P = (1 - g) * P2;
  push(K.obs, z, NK); push(K.filt, K.x, NK); push(K.band, 2 * Math.sqrt(K.P), NK); push(K.innov, nu / Math.sqrt(S), NK); push(K.gain, g, NK);
}

/* ===================== WALLET / ACCOUNT ===================== */
const WKEY = 'helix.wallet', isAddr = v => /^0x[a-fA-F0-9]{40}$/.test(v || '');
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { } };
if (!CONFIG.wallet) CONFIG.wallet = lsGet(WKEY) || '';
let acctTimer = null;
const MKEY = 'helix.manual';
let MANUAL = (() => { try { return JSON.parse(lsGet(MKEY) || 'null'); } catch { return null; } })();
let acctMode = MANUAL ? 'manual' : 'wallet', editManual = false;
function saveManual(v) { MANUAL = v; lsSet(MKEY, v ? JSON.stringify(v) : ''); editManual = false; renderAccount(); }
function setWallet(addr) {
  CONFIG.wallet = addr || ''; lsSet(WKEY, CONFIG.wallet); ST.acct = null; clearInterval(acctTimer);
  renderAccount();
  if (CONFIG.wallet) { log('wallet', `Wallet ${CONFIG.wallet.slice(0, 6)}…${CONFIG.wallet.slice(-4)} connected`, 'flip'); loadAccount(); acctTimer = setInterval(loadAccount, 20000); }
}
const num = (o, ...k) => +pick(o, ...k) || 0;
const ago = t => { let ms = +t; if (!ms) return ''; if (ms < 1e12) ms *= 1000; const s = (Date.now() - ms) / 1000;
  return s < 60 ? Math.floor(s) + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; };
async function loadAccount() {
  if (!CONFIG.wallet) return;
  const u = encodeURIComponent(CONFIG.wallet), rows = r => (r && (r.data || r)) || [];
  try {
    const [val, open, closed, act] = await Promise.all([
      pmGet('data', `/v2/value?user=${u}`),
      pmGet('data', `/v2/positions?user=${u}&limit=100&sort_by=CURRENT_VALUE&sort_direction=DESC`),
      pmGet('data', `/v2/positions?user=${u}&status=CLOSED&limit=100`).catch(() => ({ data: [] })),
      pmGet('data', `/v2/activity?user=${u}&limit=8`)]);
    const vd = val.data || val, op = rows(open), cl = rows(closed), ac = rows(act);
    const sum = (arr, ...k) => arr.reduce((s, r) => s + num(r, ...k), 0);
    ST.acct = { ok: true, t: Date.now(), value: num(Array.isArray(vd) ? vd[0] : vd, 'value'),
      open: op, nOpen: op.length, cost: sum(op, 'entry_cost_usdc', 'total_cost_usdc'), cur: sum(op, 'current_value'),
      upnl: sum(op, 'unrealized_pnl'), rpnl: sum(op, 'realized_pnl') + sum(cl, 'realized_pnl'), nClosed: cl.length,
      redeem: op.filter(r => pick(r, 'redeemable')).length, acts: ac };
  } catch (e) { ST.acct = { ok: false, err: e.message === 'no-proxy' ? 'Data API needs CONFIG.proxy' : 'Data API unreachable — retrying' }; }
  renderAccount();
}
function renderAccount() {
  const body = $('acctBody'), st = $('acctState');
  if (!CONFIG.wallet && acctMode === 'manual') { renderManual(body, st); return; }
  if (!CONFIG.wallet) {
    st.innerHTML = '<i class="dot"></i>Not connected';
    body.innerHTML = `<div class="emptyb"><div class="tx">Connect a Polymarket wallet</div>
      <div class="dim small mt4">Paste your Polymarket address (polymarket.com → Profile → copy address). Read-only, stored only in this browser.</div>
      <div class="wform mt8"><input id="wIn" class="winput mono" placeholder="0x…" autocomplete="off" spellcheck="false"><button id="wBtn" class="wbtn">Connect</button></div>
      <div class="small r mt4" id="wErr"></div>
      <div class="mt12"><button class="wbtn ghost" id="wMan">Enter values manually</button></div></div>`;
    $('wMan').onclick = () => { acctMode = 'manual'; editManual = !MANUAL; renderAccount(); };
    const go = () => { const v = $('wIn').value.trim(); if (isAddr(v)) setWallet(v); else $('wErr').textContent = 'Invalid address (0x + 40 hex characters)'; };
    $('wBtn').onclick = go; $('wIn').onkeydown = e => { if (e.key === 'Enter') go(); };
    return;
  }
  const w = CONFIG.wallet, short = w.slice(0, 6) + '···' + w.slice(-4), a = ST.acct;
  const head = `<div class="row sb"><a class="dim mono small wlink" href="https://polygonscan.com/address/${esc(w)}" target="_blank" rel="noopener">${esc(short)} ↗</a><button class="wbtn ghost" id="wChg">Change</button></div>`;
  const bind = () => { const b = $('wChg'); if (b) b.onclick = () => setWallet(''); };
  if (!a) { st.innerHTML = '<i class="dot y"></i>Loading'; body.innerHTML = head + '<div class="emptyb dim">Loading wallet…</div>'; bind(); return; }
  if (!a.ok) { st.innerHTML = '<i class="dot r"></i>Error'; body.innerHTML = head + `<div class="emptyb r">${esc(a.err)}</div>`; bind(); return; }
  st.innerHTML = `<i class="dot g"></i>Live · ${ago(a.t)}`;
  const pc = v => `<span class="${v >= 0 ? 'g' : 'r'}">${(v >= 0 ? '+' : '') + usd(v)}</span>`;
  const pos = a.open.slice(0, 6).map(r => {
    const t = pick(r, 'title', 'event_title') || pick(r, 'slug') || '—', o = pick(r, 'outcome') || '', u = num(r, 'unrealized_pnl');
    return `<div class="prow"><div class="pt1"><span class="ptitle">${esc(t)}</span><span class="num">${usd(num(r, 'current_value'))}</span></div>
      <div class="pt2 mono"><span><b class="${/^(up|yes)$/i.test(o) ? 'g' : /^(down|no)$/i.test(o) ? 'r' : 'tx'}">${esc(o)}</b> ${fmt(num(r, 'current_size'), 1)} sh · ${cents(num(r, 'avg_price'))} → ${cents(num(r, 'current_price'))}</span>${pc(u)}</div></div>`;
  }).join('') || '<div class="dim small">No open positions</div>';
  const acts = a.acts.slice(0, 5).map(r => {
    const ty = (pick(r, 'type') || '').toUpperCase(), sd = (pick(r, 'side') || '').toUpperCase(), o = pick(r, 'outcome') || '';
    return `<div class="arow mono"><span class="dim">${ago(pick(r, 'timestamp'))}</span><span>${esc(ty === 'TRADE' ? sd : ty)} ${esc(o)}</span><span class="atitle dim">${esc(pick(r, 'title') || '')}</span><b class="num">${usd(num(r, 'usdc_size'))}</b></div>`;
  }).join('') || '<div class="dim small">No recent activity</div>';
  body.innerHTML = head + `
    <div class="k mt8">Portfolio value</div><div class="pnl num tx">${usd(a.value)}</div>
    <div class="kv3 mt4"><div><div class="k">Unrealized</div><div class="v num">${pc(a.upnl)}</div></div>
      <div><div class="k">Realized</div><div class="v num">${pc(a.rpnl)}</div></div>
      <div><div class="k">Open / Closed</div><div class="v num">${a.nOpen} / ${a.nClosed}</div></div></div>
    <div class="dim small mt4">Cost basis ${usd(a.cost)} · Mkt value ${usd(a.cur)}${a.redeem ? ` · <span class="y">${a.redeem} redeemable</span>` : ''}</div>
    <div class="k mt12">Open positions</div><div class="plist">${pos}</div>
    <div class="k mt12">Recent activity</div><div class="alist">${acts}</div>`;
  bind();
}

function renderManual(body, st) {
  const M = MANUAL || {};
  if (editManual || !MANUAL) {
    st.innerHTML = '<i class="dot y"></i>Manual entry';
    const f = (id, label, ph) => `<label class="mf"><span class="k">${label}</span><input id="${id}" class="winput mono" inputmode="decimal" placeholder="${ph}" value="${M[id] ?? ''}"></label>`;
    body.innerHTML = `<div class="dim small">Values are entered by hand and stored only in this browser.</div>
      <div class="mgrid mt8">${f('value', 'Portfolio value ($)', '0.00')}${f('capital', 'Capital / cost basis ($)', '0.00')}
      ${f('realized', 'Realized PnL ($)', '0.00')}${f('unrealized', 'Unrealized PnL ($)', '0.00')}${f('positions', 'Open positions', '0')}${f('label', 'Account label', 'Main')}</div>
      <div class="row mt8"><button class="wbtn" id="mSave">Save</button><button class="wbtn ghost" id="mCancel">${MANUAL ? 'Cancel' : 'Back'}</button></div>
      <div class="small r mt4" id="mErr"></div>`;
    $('mSave').onclick = () => {
      const v = {}; let bad = false;
      ['value', 'capital', 'realized', 'unrealized', 'positions'].forEach(k => { const t = $(k).value.replace(/[$,\s]/g, ''); if (t === '') return; const n = +t; if (isNaN(n)) bad = true; else v[k] = n; });
      if (bad) { $('mErr').textContent = 'Please enter numbers only'; return; }
      v.label = $('label').value.trim().slice(0, 24); v.t = Date.now(); saveManual(v);
    };
    $('mCancel').onclick = () => { if (MANUAL) { editManual = false; } else { acctMode = 'wallet'; } renderAccount(); };
    return;
  }
  st.innerHTML = '<i class="dot y"></i>Manual';
  const pc = v => v == null ? '—' : `<span class="${v >= 0 ? 'g' : 'r'}">${(v >= 0 ? '+' : '') + usd(v)}</span>`;
  const tot = (M.realized ?? 0) + (M.unrealized ?? 0), roi = M.capital ? tot / M.capital * 100 : null;
  body.innerHTML = `<div class="row sb"><span class="row"><span class="dim small">${esc(M.label || 'Account')}</span><span class="chip man">MANUAL</span></span>
      <span class="row"><button class="wbtn ghost" id="mEdit">Edit</button><button class="wbtn ghost" id="mClr">Clear</button></span></div>
    <div class="k mt12">Portfolio value</div><div class="pnl num tx">${M.value == null ? '—' : usd(M.value)}</div>
    <div class="kv3 mt4"><div><div class="k">Realized</div><div class="v num">${pc(M.realized)}</div></div>
      <div><div class="k">Unrealized</div><div class="v num">${pc(M.unrealized)}</div></div>
      <div><div class="k">Open pos.</div><div class="v num">${M.positions ?? '—'}</div></div></div>
    <div class="kvlist mt8"><div><span>Capital / cost basis</span><b class="num">${M.capital == null ? '—' : usd(M.capital)}</b></div>
      <div><span>Total PnL</span><b class="num">${pc(tot)}</b></div>
      <div><span>Return on capital</span><b class="num ${roi == null ? '' : roi >= 0 ? 'g' : 'r'}">${roi == null ? '—' : (roi >= 0 ? '+' : '') + roi.toFixed(2) + '%'}</b></div></div>
    <div class="dim small mt8">Entered manually, updated ${new Date(M.t).toISOString().slice(0, 16).replace('T', ' ')} UTC</div>
    <div class="mt8"><button class="wbtn ghost" id="mWal">Connect wallet instead</button></div>`;
  $('mEdit').onclick = () => { editManual = true; renderAccount(); };
  $('mClr').onclick = () => { saveManual(null); acctMode = 'wallet'; renderAccount(); };
  $('mWal').onclick = () => { acctMode = 'wallet'; renderAccount(); };
}

/* ===================== RENDER: HEADER / STATUS ===================== */
function srcDot(el, s) { if (el) el.className = 'dot ' + (s === 1 ? 'g' : s === 0 ? 'y' : 'r'); }
const setT = (id, v) => { const el = $(id); if (el) el.textContent = v; };
const setH = (id, v) => { const el = $(id); if (el) el.innerHTML = v; };
const vis = id => { const el = $(id); return !!el && el.getClientRects().length > 0; };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const firstVal = arr => { for (const v of arr) if (v != null) return v; return null; };
const colored = (v, txt) => v == null ? '' : `<span class="${v >= 0 ? 'g' : 'r'}">${txt}</span>`;
function header() {
  setT('hClock', hhmmss(Date.now()));
  const sp = ST.spot[F], cb = ST.cb[F], basis = sp && cb ? (cb - sp) / sp * 1e4 : null;
  const bt = basis == null ? '—' : (basis >= 0 ? '+' : '') + basis.toFixed(1) + ' bp';
  setT('hBasis', basis == null ? '' : 'Coinbase ' + bt); setT('hBasis2', bt);
  const live = ST.src.bn === 1 && ST.src.pm === 1, part = ST.src.bn === 1 || ST.src.pm === 1;
  const pill = $('modePill'); pill.textContent = live ? 'Live' : part ? 'Partial' : 'Connecting'; pill.className = 'pill ' + (live ? 'live' : 'demo');
  srcDot($('sBn'), ST.src.bn); srcDot($('sCb'), ST.src.cb); srcDot($('sPm'), ST.src.pm === 2 ? -1 : ST.src.pm);
  setT('sbLat', ST.lat == null ? '—' : ST.lat + ' ms'); setT('sbMsg', ST.rate);
  const up = Math.floor((Date.now() - ST.t0) / 1000);
  setT('sbUp', [up / 3600, up / 60 % 60, up % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':'));
  A.forEach(a => setT('sg-' + a, ST.mk[a] ? 'Up ' + cents(mid(a)) : '—'));
}
function renderMarketBar() {
  const m = ST.mk[F], u = best(F, 'up'), d = best(F, 'dn'), e = edges(F), sp = ST.spot[F], now = Date.now() / 1000;
  setT('mbWin', ST.win.start ? `${hhmm(ST.win.start)}–${hhmm(ST.win.end)} UTC` : 'Loading window…');
  const mu = mid(F), md = d && d.bid != null && d.ask != null ? (d.bid + d.ask) / 2 : null, u0 = firstVal(ST.hist[F].mid);
  setT('mbUp', cents(mu)); setT('mbDn', cents(md));
  const ch = mu != null && u0 != null ? mu - u0 : null;
  setH('mbUpChg', colored(ch, sgnC(ch))); setH('mbDnChg', colored(ch == null ? null : -ch, sgnC(ch == null ? null : -ch)));
  setT('mbSpread', u && u.bid != null && u.ask != null ? ((u.ask - u.bid) * 100).toFixed(1) + '¢' : '—');
  const dg = sp > 100 ? 2 : 4; setT('hSpot', sp ? '$' + fmt(sp, dg) : '—');
  const s0 = m && m.s0, mv = s0 && sp ? (sp / s0 - 1) * 100 : null;
  setT('mbOpen', s0 ? '$' + fmt(s0, dg) : '—'); setH('mbMove', colored(mv, mv == null ? '' : (mv >= 0 ? '+' : '') + mv.toFixed(3) + '%'));
  setT('mbFair', cents(e.f)); setH('mbEdge', e.up == null ? '' : colored(e.up, 'edge ' + sgnC(e.up)));
  const tw = ST.trades5m.filter(t => t.a === F && t.t >= ST.win.start * 1000), vol = tw.reduce((s, t) => s + t.usd, 0);
  setT('mbVol', usd(vol, 0)); setT('mbTr', `${tw.length} trades`);
  const left = Math.max(0, ST.win.end - now); setT('mbLeft', ST.win.start ? mmss(left) : '—');
  const pg = $('mbProg'); if (pg) pg.style.width = ST.win.start ? ((300 - left) / 300 * 100) + '%' : '0';
}

/* ===================== RENDER: OSCILLATOR ===================== */
function drawOsc() {
  const { x, w, h } = ctx($('cOsc')), topH = h * .4, botY = h * .46, botH = h - botY - 12, N = 300;
  gridLines(x, w, h - 12, 10, 8);
  const o = ST.osc;
  if (!o.mid.some(v => v != null)) { empty(x, w, h, ST.src.pm === 2 ? 'Polymarket needs proxy — see README' : 'Waiting for order book…'); return; }
  const vals = o.fair.concat(o.mid).filter(v => v != null), mn = Math.max(0, Math.min(...vals) - .03), mx = Math.min(1, Math.max(...vals) + .03);
  plot(x, o.mid, 0, 4, w, topH - 4, mn, mx, '#9fb1c7', 1, N);
  plot(x, o.fair, 0, 4, w, topH - 4, mn, mx, C.y, 1.5, N);
  const zero = botY + botH / 2, e = o.edge.filter(v => v != null), m = Math.max(.02, ...e.map(Math.abs)), sc = botH / 2 / m, sx = w / (N - 1);
  x.fillStyle = '#101a24'; x.fillRect(0, botY, w, botH);
  o.edge.forEach((v, i) => { if (v == null) return; const Y = zero - v * sc;
    x.fillStyle = v >= 0 ? 'rgba(52,211,153,.55)' : 'rgba(244,63,94,.55)'; x.fillRect(i * sx, Math.min(Y, zero), sx + .6, Math.abs(Y - zero)); });
  x.strokeStyle = '#2b3a4f'; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(0, zero + .5); x.lineTo(w, zero + .5); x.stroke(); x.setLineDash([]);
  x.fillStyle = C.g; x.fillText('Up cheap', 6, botY + 11); x.fillStyle = C.r; x.fillText('Up rich', 6, botY + botH - 3);
  x.fillStyle = C.dim; x.fillText(hhmm(ST.win.start), 2, h - 2); const t = hhmm(ST.win.end); x.fillText(t, w - x.measureText(t).width - 2, h - 2);
}

/* ===================== RENDER: HEATMAP ===================== */
function drawHeat() {
  const { x, w, h } = ctx($('cHeat')), lw = 52, cols = ST.heat[0].length, cw = (w - lw) / cols, ch = h / ST.heat.length;
  ST.heat.forEach((row, r) => {
    x.fillStyle = C.dim; x.fillText(`${A[r >> 1]} ${r % 2 ? 'DN' : 'UP'}`, 0, r * ch + ch / 2 + 3);
    row.forEach((v, c) => { x.fillStyle = v <= 0 ? '#172034' : v < 50 ? '#2a3a5c' : v < 500 ? '#4f6fa8' : C.y;
      x.fillRect(lw + c * cw + 1, r * ch + 2, cw - 2, ch - 4); });
  });
}

/* ===================== RENDER: ORDER BOOK ===================== */
let BOOK_SIDE = 'up', lastMid = null, midCls = '';
function renderBook() {
  const m = ST.mk[F], As = $('obAsks'), Bs = $('obBids'), N = 10;
  if (!m) { As.innerHTML = ''; Bs.innerHTML = '<div class="empty">Market unavailable</div>'; setT('obMid', '—'); return; }
  const bk = m.books[m[BOOK_SIDE]];
  const asks = [...bk.a.entries()].map(([p, s]) => [+p, s]).sort((a, b) => a[0] - b[0]).slice(0, N);
  const bids = [...bk.b.entries()].map(([p, s]) => [+p, s]).sort((a, b) => b[0] - a[0]).slice(0, N);
  let ca = 0, cbv = 0; const ar = asks.map(([p, s]) => [p, s, (ca += p * s)]), br = bids.map(([p, s]) => [p, s, (cbv += p * s)]);
  const mx = Math.max(ca, cbv, 1);
  const row = (k, [p, s, c]) => `<div class="ob-row ${k}"><span>${(p * 100).toFixed(1)}</span><span>${fmt(s, 0)}</span><span>${fmt(c, 0)}</span><i style="width:${(c / mx * 100).toFixed(1)}%"></i></div>`;
  const blank = '<div class="ob-row blank"><span>0</span><span></span><span></span></div>';
  As.innerHTML = blank.repeat(N - ar.length) + ar.slice().reverse().map(r => row('ask', r)).join('');
  Bs.innerHTML = br.map(r => row('bid', r)).join('') + blank.repeat(N - br.length);
  const b = m.best[m[BOOK_SIDE]], md = b.bid != null && b.ask != null ? (b.bid + b.ask) / 2 : null;
  if (md != null && lastMid != null && md !== lastMid) midCls = md > lastMid ? 'g' : 'r';
  if (md != null) lastMid = md;
  setH('obMid', md == null ? 'Waiting for book…' : `<b class="${midCls}">${cents(md)}</b><span>mid</span><span class="grow"></span><span>Spread ${((b.ask - b.bid) * 100).toFixed(1)}¢</span>`);
  const sb = bids.reduce((s, r) => s + r[1], 0), sa = asks.reduce((s, r) => s + r[1], 0), pb = sb + sa ? sb / (sb + sa) * 100 : 50;
  $('obrB').style.width = pb + '%'; setT('obrBv', `B ${pb.toFixed(0)}%`); setT('obrAv', `${(100 - pb).toFixed(0)}% A`);
}

/* ===================== RENDER: ASK CURVE ===================== */
function drawAsk() {
  const { x, w, h } = ctx($('cAsk')), m = ST.mk[F];
  if (!m) { empty(x, w, h, 'No market'); return; }
  const e = edges(F), side = (e.dn ?? -1) > (e.up ?? -1) ? 'dn' : 'up', id = m[side];
  const asks = [...m.books[id].a.entries()].map(([p, s]) => [+p, s]).sort((a, b) => a[0] - b[0]);
  $('aChip').textContent = `${F} ${side === 'up' ? 'UP' : 'DOWN'}`; $('aChip').className = 'chip ' + ((side === 'up' ? e.up : e.dn) > 0 ? 'ok' : '');
  if (!asks.length) { empty(x, w, h, 'Waiting for asks…'); $('aPrice').textContent = '—'; return; }
  let cum = 0; const pts = asks.map(([p, s]) => { cum += p * s; return [cum, p]; });
  const L = 34, B = 14, pw = w - L - 4, ph = h - B - 4, xmax = Math.min(cum, Math.max(2000, cum * .6)), pmin = asks[0][0], pmax = Math.min(1, asks[asks.length - 1][0]);
  const X = v => L + clamp(v / xmax, 0, 1) * pw, Y = p => 4 + ph - (p - pmin) / ((pmax - pmin) || .01) * ph;
  gridLines(x, pw, ph, 8, 4, C.grid, L, 4);
  x.fillStyle = C.dim; for (let i = 0; i <= 4; i++) { const p = pmax - (pmax - pmin) * i / 4; x.fillText(cents(p), 0, 4 + ph * i / 4 + 4); }
  for (let i = 0; i <= 4; i++) { const t = '$' + fmt(xmax * i / 4, 0); x.fillText(t, clamp(L + pw * i / 4 - x.measureText(t).width / 2, 0, w - x.measureText(t).width), h - 2); }
  x.strokeStyle = C.b; x.lineWidth = 2; x.beginPath(); x.moveTo(L, Y(asks[0][0]));
  let prev = 0; pts.forEach(([c, p]) => { x.lineTo(X(prev), Y(p)); x.lineTo(X(c), Y(p)); prev = c; }); x.stroke();
  const fill = amt => { let rem = amt, sh = 0, cost = 0; for (const [p, s] of asks) { const take = Math.min(rem, p * s); sh += take / p; cost += take; rem -= take; if (rem <= 1e-9) break; } return rem > 1e-6 ? null : { sh, avg: cost / sh }; };
  const r100 = fill(100), r1k = fill(1000);
  if (r100) { const px = X(100), py = Y(r100.avg); x.fillStyle = 'rgba(56,189,248,.25)'; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 2.8, 0, 7); x.fill(); }
  $('aPrice').textContent = cents(asks[0][0]);
  $('aFoot').textContent = (r100 ? `$100 buys ${fmt(r100.sh, 1)} sh at ${cents(r100.avg)} (+${((r100.avg - asks[0][0]) * 100).toFixed(2)}¢)` : '$100: not enough depth') +
    (r1k ? `     $1,000 at ${cents(r1k.avg)} (+${((r1k.avg - asks[0][0]) * 100).toFixed(2)}¢)` : '     $1,000: not enough depth') + `     Depth ${usd(cum, 0)}`;
}

/* ===================== RENDER: FIELD (torus) ===================== */
let torusImg = null, torusSz = 0, pulses = [];
const rndf = (a, b) => a + Math.random() * (b - a);
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
function buildTorus(sz) {
  const oc = document.createElement('canvas'); oc.width = oc.height = Math.round(sz * DPR);
  const x = oc.getContext('2d'); x.scale(DPR, DPR); x.globalCompositeOperation = 'lighter';
  const cx = sz / 2, cy = sz / 2, R = sz * .39, hx = cx + R * .22, hy = cy + R * .14;
  const tints = ['170,215,250', '130,190,235', '215,230,250', '100,170,225'], strands = sz < 420 ? 700 : 1200;
  pulses = [];
  for (let i = 0; i < strands; i++) {
    const a = Math.random() * Math.PI * 2, r1 = R * rndf(.94, 1.03), p1 = [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * .97];
    let p2, cp;
    if (Math.random() < .68) { const b = a + Math.PI * rndf(.5, 1.5), r2 = R * rndf(.9, 1.02); p2 = [cx + Math.cos(b) * r2, cy + Math.sin(b) * r2 * .97]; cp = [hx + gauss() * R * .07, hy + gauss() * R * .07]; }
    else { const b = a + rndf(.3, 1.4) * (Math.random() < .5 ? 1 : -1), r2 = R * rndf(.9, 1.02), mid = (a + b) / 2, rr = R * rndf(.5, .85); p2 = [cx + Math.cos(b) * r2, cy + Math.sin(b) * r2 * .97]; cp = [cx + Math.cos(mid) * rr, cy + Math.sin(mid) * rr]; }
    x.strokeStyle = `rgba(${tints[i % 4]},${rndf(.04, .13).toFixed(3)})`; x.lineWidth = rndf(.35, .9);
    x.beginPath(); x.moveTo(...p1); x.quadraticCurveTo(...cp, ...p2); x.stroke();
    if (i % 25 === 0) pulses.push({ p1, cp, p2, t: Math.random(), s: rndf(.003, .009) });
  }
  for (let i = 0; i < 6; i++) { x.strokeStyle = `rgba(170,215,245,${.05 + i * .01})`; x.lineWidth = .6; x.beginPath(); x.ellipse(cx, cy, R * (.97 + i * .01), R * (.94 + i * .01), 0, 0, 7); x.stroke(); }
  for (let i = 0; i < (sz < 420 ? 90 : 170); i++) {
    const a = Math.random() * Math.PI * 2, r1 = R * rndf(.98, 1.02), r2 = R * rndf(1.04, 1.2);
    x.strokeStyle = 'rgba(200,225,245,.25)'; x.lineWidth = .7; x.beginPath(); x.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); x.stroke();
    x.fillStyle = 'rgba(230,240,255,.8)'; x.beginPath(); x.arc(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2, rndf(.8, 1.8), 0, 7); x.fill();
  }
  torusImg = oc; torusSz = sz;
}
const qb = (p, t) => { const u = 1 - t; return [u * u * p.p1[0] + 2 * u * t * p.cp[0] + t * t * p.p2[0], u * u * p.p1[1] + 2 * u * t * p.cp[1] + t * t * p.p2[1]]; };
function drawTorus(t) {
  const { x, w, h } = ctx($('cTorus')), sz = Math.min(w, h);
  if (!torusImg || Math.abs(sz - torusSz) > 30) buildTorus(sz);
  const cx = w / 2, cy = h / 2, R = torusSz * .39, spin = t * .00025, sxs = .96 + .04 * Math.cos(spin * 3);
  x.strokeStyle = '#162131'; x.setLineDash([2, 4]); x.beginPath(); x.moveTo(0, cy + .5); x.lineTo(w, cy + .5); x.moveTo(cx + .5, 0); x.lineTo(cx + .5, h); x.stroke(); x.setLineDash([]);
    x.save(); x.translate(cx, cy); x.scale(sxs, 1); x.rotate(Math.sin(spin) * .05);
  x.drawImage(torusImg, -torusSz / 2, -torusSz / 2, torusSz, torusSz);
  x.globalCompositeOperation = 'lighter';
  const speed = 1 + Math.min(4, ST.rate / 40);
  pulses.forEach(p => { p.t += p.s * speed; if (p.t > 1) p.t = 0; const [px, py] = qb(p, p.t), gx = px - torusSz / 2, gy = py - torusSz / 2;
    x.fillStyle = 'rgba(56,189,248,.18)'; x.beginPath(); x.arc(gx, gy, 4, 0, 7); x.fill(); x.fillStyle = 'rgba(235,245,255,.9)'; x.beginPath(); x.arc(gx, gy, 1.2, 0, 7); x.fill(); });
  // each real fill draws a ripple at its market's position on the ring
  ST.bursts = ST.bursts.filter(b => b.t < 1);
  ST.bursts.forEach(b => { b.t += .012; const ang = AI[b.a] * Math.PI / 2 - Math.PI / 4 + (b.o === 'UP' ? -.18 : .18), bx = Math.cos(ang) * R, by = Math.sin(ang) * R;
    x.strokeStyle = b.o === 'UP' ? `rgba(52,211,153,${1 - b.t})` : `rgba(244,63,94,${1 - b.t})`; x.lineWidth = 1.4;
    x.beginPath(); x.arc(bx, by, 4 + b.t * 18 * b.s, 0, 7); x.stroke(); });
  x.globalCompositeOperation = 'source-over';
  A.forEach((a, i) => { const ang = i * Math.PI / 2 - Math.PI / 4, lx = Math.cos(ang) * R * 1.16, ly = Math.sin(ang) * R * 1.16;
    x.fillStyle = C.tx2; x.textAlign = 'center'; x.fillText(a, lx, ly + 3); x.textAlign = 'left'; });
  x.restore();
}

/* ===================== RENDER: TRADES ===================== */
let tradesFor = null;
function renderTrades() {
  if (!ST.dirtyTape && tradesFor === F) return; ST.dirtyTape = false; tradesFor = F;
  const rows = ST.tape.filter(t => t.a === F).slice(0, 26), now = Date.now();
  $('trades').innerHTML = rows.map(t => `<div class="trw ${t.usd >= 1000 ? 'big' : ''} ${now - t.t < 1500 ? 'new' : ''}">
    <span class="${t.o === 'UP' ? 'o-up' : 'o-dn'}">${t.o === 'UP' ? 'Up' : 'Down'} <span class="dim">${t.side === 'BUY' ? 'buy' : t.side === 'SELL' ? 'sell' : ''}</span></span>
    <span>${(t.price * 100).toFixed(1)}</span><span>${fmt(t.size, 1)}</span><span>${hhmmss(t.t)}</span></div>`).join('')
    || '<div class="empty">No trades yet in this window</div>';
  const last = ST.tape[0];
  if (last) setH('tSig', `<span class="hl">Last fill</span>&ensp;${last.a} ${last.o === 'UP' ? 'Up' : 'Down'}, ${last.side.toLowerCase() || 'trade'} ${last.price.toFixed(2)} × ${fmt(last.size, 1)} = ${usd(last.usd)}<br><span class="dim">${hhmmss(last.t)} UTC, ${ST.trades5m.length} trades across all markets in the last 5 minutes</span>`);
}

/* ===================== RENDER: ORDER ESTIMATE ===================== */
const TK = { side: 'up', amt: 100 };
function fillCost(asks, amt) {
  let rem = amt, sh = 0, cost = 0;
  for (const [p, s] of asks) { const take = Math.min(rem, p * s); if (take <= 0) break; sh += take / p; cost += take; rem -= take; if (rem <= 1e-9) break; }
  return { partial: rem > 1e-6, sh, cost, avg: sh ? cost / sh : null };
}
function renderTicket() {
  const m = ST.mk[F], u = best(F, 'up'), d = best(F, 'dn');
  setT('tkUpPx', u && u.ask != null ? cents(u.ask) : '—'); setT('tkDnPx', d && d.ask != null ? cents(d.ask) : '—');
  if (m) $('tkGo').href = 'https://polymarket.com/event/' + encodeURIComponent(m.slug);
  const ids = ['tkAvg', 'tkSh', 'tkImp', 'tkPay', 'tkProf', 'tkP', 'tkEV'];
  const asks = m ? [...m.books[m[TK.side]].a.entries()].map(([p, s]) => [+p, s]).sort((x, y) => x[0] - y[0]) : [];
  if (!m || !(TK.amt > 0) || !asks.length) { ids.forEach(id => setT(id, '—')); return; }
  const r = fillCost(asks, TK.amt);
  setT('tkAvg', cents(r.avg)); setT('tkSh', fmt(r.sh, 2));
  setH('tkImp', r.partial ? `<span class="r">Book only fills ${usd(r.cost)}</span>` : `+${((r.avg - asks[0][0]) * 100).toFixed(2)}¢`);
  const prof = r.sh - r.cost;
  setT('tkPay', usd(r.sh)); setH('tkProf', colored(prof, `${prof >= 0 ? '+' : ''}${usd(prof)} (${(prof / r.cost * 100).toFixed(1)}%)`));
  const f = fair(F), pw = f == null ? null : (TK.side === 'up' ? f : 1 - f);
  setT('tkP', pw == null ? '—' : (pw * 100).toFixed(1) + '%');
  const ev = pw == null ? null : pw * r.sh - r.cost; setH('tkEV', ev == null ? '—' : colored(ev, `${ev >= 0 ? '+' : ''}${usd(ev)}`));
}
function bindTicket() {
  $('tkSide').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; TK.side = b.dataset.s;
    $('tkSide').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderTicket(); };
  const inp = $('tkAmt'); inp.oninput = () => { TK.amt = +inp.value.replace(/[$,\s]/g, '') || 0; renderTicket(); };
  $('tkChips').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; inp.value = b.dataset.v; TK.amt = +b.dataset.v; renderTicket(); };
  $('bookTog').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; BOOK_SIDE = b.dataset.s; lastMid = null; midCls = '';
    $('bookTog').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBook(); };
}

/* ===================== RENDER: MARKETS TABLE ===================== */
const ba = b => b && b.bid != null && b.ask != null ? `${cents(b.bid)} / ${cents(b.ask)}` : '—';
function renderMarkets() {
  const tb = $('mkTable').tBodies[0], left = Math.max(0, ST.win.end - Date.now() / 1000);
  tb.innerHTML = A.map(a => {
    const m = ST.mk[a], u = best(a, 'up'), d = best(a, 'dn'), e = edges(a);
    const tr = ST.trades5m.filter(t => t.a === a), vol = tr.reduce((s, t) => s + t.usd, 0);
    const pc = u && d && u.ask != null && d.ask != null ? u.ask + d.ask : null;
    const be = Math.max(e.up ?? -9, e.dn ?? -9), bs = (e.up ?? -9) >= (e.dn ?? -9) ? 'Up' : 'Down';
    return `<tr data-a="${a}" class="${a === F ? 'on' : ''}"><td>${a} Up or Down</td><td>${ba(u)}</td><td>${ba(d)}</td>
      <td class="${pc != null && pc < 1 ? 'g' : ''}">${pc == null ? '—' : '$' + pc.toFixed(3)}</td><td class="y">${cents(e.f)}</td>
      <td class="${be > 0 ? 'g' : be > -9 ? 'r' : ''}">${be > -9 ? bs + ' ' + sgnC(be) : '—'}</td><td>${tr.length}</td><td>${usd(vol, 0)}</td><td>${m ? mmss(left) : '—'}</td></tr>`;
  }).join('');
}

/* ===================== TABS ===================== */
function bindTabs() {
  document.querySelectorAll('[data-tabs]').forEach(g => g.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-tab]'); if (!b) return;
    g.querySelectorAll('button[data-tab]').forEach(x => { const on = x === b; x.setAttribute('aria-selected', on); $(x.dataset.tab).hidden = !on; });
    redraw();
  }));
  $('mkTable').tBodies[0].onclick = ev => { const r = ev.target.closest('tr[data-a]'); if (r) setFocus(r.dataset.a); };
}

/* ===================== RENDER: CANDLES ===================== */
const ema = (arr, n) => { const k = 2 / (n + 1); let e = arr[0]; return arr.map(v => (e = v * k + e * (1 - k))); };
function drawCandles() {
  const { x, w, h } = ctx($('cCandle')), cs = ST.k1m[F].slice(-clamp(Math.floor((w - 56) / 8), 30, 160));
  if (cs.length < 5) { empty(x, w, h, 'Waiting for Binance…'); return; }
  const R = 50, pw = w - R, ph = h * .62, vy = ph + 4, vh = h * .14, ry = vy + vh + 6, rh = h - ry - 2;
  gridLines(x, pw, ph, 8, 5);
  const closes = cs.map(c => c.c), s0 = ST.mk[F] && ST.mk[F].s0;
  let mn = Math.min(...cs.map(c => c.l)), mx = Math.max(...cs.map(c => c.h)); if (s0) { mn = Math.min(mn, s0); mx = Math.max(mx, s0); }
  const pad = (mx - mn) * .05 || 1; mn -= pad; mx += pad;
  const Y = v => ph - (v - mn) / (mx - mn) * ph, n = cs.length, cw = pw / n, vmax = Math.max(...cs.map(c => c.v)) || 1;
  const up = [], lo = [];
  closes.forEach((_, i) => { const s = closes.slice(Math.max(0, i - 19), i + 1), m = s.reduce((a, b) => a + b) / s.length, sd = Math.sqrt(s.reduce((a, b) => a + (b - m) ** 2, 0) / s.length); up.push(m + 2 * sd); lo.push(m - 2 * sd); });
  x.fillStyle = 'rgba(59,130,246,.07)'; x.beginPath(); up.forEach((v, i) => i ? x.lineTo(i * cw + cw / 2, Y(v)) : x.moveTo(cw / 2, Y(v))); for (let i = n - 1; i >= 0; i--) x.lineTo(i * cw + cw / 2, Y(lo[i])); x.fill();
  cs.forEach((c, i) => { const X = i * cw + cw / 2, col = c.c >= c.o ? C.g : C.r;
    x.strokeStyle = col; x.beginPath(); x.moveTo(X + .5, Y(c.h)); x.lineTo(X + .5, Y(c.l)); x.stroke();
    x.fillStyle = col; x.fillRect(X - cw * .32, Math.min(Y(c.o), Y(c.c)), cw * .64, Math.max(1, Math.abs(Y(c.o) - Y(c.c))));
    x.fillStyle = c.c >= c.o ? 'rgba(52,211,153,.35)' : 'rgba(244,63,94,.35)'; x.fillRect(X - cw * .32, vy + vh - c.v / vmax * vh, cw * .64, c.v / vmax * vh); });
  [[ema(closes, 9), C.y], [ema(closes, 21), C.o]].forEach(([a, col]) => { x.strokeStyle = col; x.lineWidth = 1.1; x.beginPath(); a.forEach((v, i) => i ? x.lineTo(i * cw + cw / 2, Y(v)) : x.moveTo(cw / 2, Y(v))); x.stroke(); });
  if (s0) { x.strokeStyle = '#94a3b8'; x.setLineDash([4, 3]); x.beginPath(); x.moveTo(0, Y(s0) + .5); x.lineTo(pw, Y(s0) + .5); x.stroke(); x.setLineDash([]); }
  const d = mx > 1000 ? 0 : mx > 10 ? 2 : 4;
  x.fillStyle = C.dim; for (let i = 0; i <= 5; i++) { const v = mx - (mx - mn) * i / 5; x.fillText(fmt(v, d), pw + 4, clamp(ph * i / 5 + 4, 9, ph)); }
  const last = closes[n - 1]; x.fillStyle = '#1d4ed8'; x.fillRect(pw + 1, Y(last) - 6, R - 1, 12); x.fillStyle = '#fff'; x.fillText(fmt(last, d), pw + 4, Y(last) + 3);
  const rsi = closes.map((_, i) => { if (i < 14) return null; let g = 0, l = 0; for (let j = i - 13; j <= i; j++) { const dd = closes[j] - closes[j - 1]; dd > 0 ? g += dd : l -= dd; } return 100 - 100 / (1 + g / (l || 1e-9)); });
  gridLines(x, pw, rh, 8, 2, C.grid, 0, ry); plot(x, rsi, 0, ry, pw, rh, 0, 100, C.p, 1);
  x.fillStyle = C.dim; x.fillText('RSI 14', 2, ry + 9); if (rsi[n - 1] != null) x.fillText(rsi[n - 1].toFixed(1), pw + 4, ry + rh / 2 + 3);
}

/* ===================== RENDER: SIGMA ===================== */
function drawSigma() {
  const { x, w, h } = ctx($('cSigma')), L = 30, Rr = 60, pw = w - L - Rr, rh = h / A.length, N = 300, sx = pw / (N - 1);
  A.forEach((a, k) => {
    const y0 = k * rh, s = ST.hist[a], Y = v => y0 + 3 + (rh - 6) * (1 - v);
    x.strokeStyle = C.grid; x.beginPath(); x.moveTo(L, y0 + rh - .5); x.lineTo(L + pw, y0 + rh - .5); x.moveTo(L, Y(.5) + .5); x.lineTo(L + pw, Y(.5) + .5); x.stroke();
    s.mid.forEach((m, i) => { const f = s.fair[i]; if (m == null || f == null) return;
      x.strokeStyle = f >= m ? 'rgba(52,211,153,.4)' : 'rgba(244,63,94,.45)'; x.lineWidth = sx + .3; x.beginPath(); x.moveTo(L + i * sx, Y(m)); x.lineTo(L + i * sx, Y(f)); x.stroke(); });
    x.lineWidth = 1;
    plot(x, s.mid, L, y0 + 3, pw, rh - 6, 0, 1, '#9fb1c7', 1, N); plot(x, s.fair, L, y0 + 3, pw, rh - 6, 0, 1, C.y, 1, N);
    x.fillStyle = C.dim; x.fillText(a, 2, y0 + rh / 2 + 3);
    const f = s.fair[s.fair.length - 1], m = s.mid[s.mid.length - 1];
    if (f != null && m != null) { const dd = f - m; x.fillStyle = dd >= 0 ? C.g : C.r; x.fillText(sgnC(dd), L + pw + 6, y0 + rh / 2 + 3); }
    else { x.fillStyle = C.dim; x.fillText('—', L + pw + 6, y0 + rh / 2 + 3); }
  });
}

/* ===================== RENDER: KALMAN ===================== */
function drawKalman() {
  let { x, w, h } = ctx($('cKobs'));
  if (K.obs.length < 3) { empty(x, w, h, 'Collecting observations…'); ['cKinn', 'cKgain', 'cKhist'].forEach(id => { const c = ctx($(id)); empty(c.x, c.w, c.h, '—'); }); return; }
  const pw = w - 34; gridLines(x, pw, h, 10, 5);
  const up = K.filt.map((v, i) => sigm(v + K.band[i])), lo = K.filt.map((v, i) => sigm(v - K.band[i])), ob = K.obs.map(sigm), fl = K.filt.map(sigm);
  const all = ob.concat(up, lo), mn = Math.max(0, Math.min(...all) - .02), mx = Math.min(1, Math.max(...all) + .02), N = NK, sx = pw / (N - 1);
  const Y = v => h - 4 - (v - mn) / ((mx - mn) || 1) * (h - 8);
  x.fillStyle = 'rgba(56,189,248,.12)'; x.beginPath(); up.forEach((v, i) => i ? x.lineTo(i * sx, Y(v)) : x.moveTo(0, Y(v))); for (let i = lo.length - 1; i >= 0; i--) x.lineTo(i * sx, Y(lo[i])); x.fill();
  ob.forEach((v, i) => { x.fillStyle = 'rgba(96,165,250,.6)'; x.fillRect(i * sx - 1, Y(v) - 1, 2, 2); });
  plot(x, fl, 0, 4, pw, h - 8, mn, mx, C.c, 1.6, N);
  const p = fl[fl.length - 1]; x.fillStyle = '#0e7490'; x.fillRect(pw + 2, Y(p) - 6, 32, 12); x.fillStyle = '#fff'; x.fillText((p * 100).toFixed(1), pw + 4, Y(p) + 3);
  ({ x, w, h } = ctx($('cKinn')));
  const ih = h * .55; gridLines(x, w, ih, 10, 4); const isx = w / N;
  K.innov.forEach((v, i) => { const hh = clamp(v, -3, 3) / 3 * ih / 2; x.fillStyle = Math.abs(v) > 2 ? C.r : C.b; x.fillRect(i * isx, ih / 2 - Math.max(hh, 0), Math.max(1, isx - .3), Math.abs(hh)); });
  const n = K.innov.length, mu = K.innov.reduce((a, b) => a + b, 0) / n, vr = K.innov.reduce((a, b) => a + (b - mu) ** 2, 0) || 1;
  const ay = ih + 10, ah = h - ay - 2, bw = w / 14;
  x.fillStyle = C.dim; x.fillText('ACF, white-noise check', 2, ay - 1);
  const band = 1.96 / Math.sqrt(n);
  for (let l = 1; l <= 14; l++) { let s = 0; for (let i = l; i < n; i++) s += (K.innov[i] - mu) * (K.innov[i - l] - mu);
    const ac = s / vr; x.fillStyle = Math.abs(ac) > band ? C.y : '#4b6a8a';
    x.fillRect((l - 1) * bw + 3, ay + ah / 2 - Math.max(ac, 0) * ah / 2, bw - 6, Math.max(1.5, Math.abs(ac) * ah / 2)); }
  x.strokeStyle = '#2b3a4f'; x.beginPath(); x.moveTo(0, ay + ah / 2 + .5); x.lineTo(w, ay + ah / 2 + .5); x.stroke();
  ({ x, w, h } = ctx($('cKgain')));
  gridLines(x, w, h, 10, 4);
  const gm = Math.max(...K.gain, .01), gsx = w / (N - 1);
  const gg = x.createLinearGradient(0, 0, 0, h); gg.addColorStop(0, 'rgba(167,139,250,.5)'); gg.addColorStop(1, 'rgba(167,139,250,0)');
  x.fillStyle = gg; x.beginPath(); x.moveTo(0, h); K.gain.forEach((v, i) => x.lineTo(i * gsx, h - v / gm * (h - 6))); x.lineTo((K.gain.length - 1) * gsx, h); x.fill();
  plot(x, K.gain, 0, 6, w, h - 6, 0, gm, C.p, 1.3, N);
  ({ x, w, h } = ctx($('cKhist')));
  const bins = new Array(20).fill(0); K.innov.forEach(v => { bins[Math.floor((clamp(v, -3.99, 3.99) + 4) / 8 * 20)]++; });
  const bm = Math.max(...bins, 1), hb = w / 20;
  bins.forEach((b, i) => { x.fillStyle = '#2563eb'; x.fillRect(i * hb + 1, h - 10 - b / bm * (h - 16), hb - 2, b / bm * (h - 16)); });
  x.strokeStyle = C.y; x.lineWidth = 1.3; x.beginPath();
  for (let i = 0; i <= 80; i++) { const z = -4 + i / 10, pdf = Math.exp(-z * z / 2), X = (z + 4) / 8 * w, Yv = h - 10 - pdf * (h - 16) * .95; i ? x.lineTo(X, Yv) : x.moveTo(X, Yv); }
  x.stroke(); x.fillStyle = C.dim; x.fillText('-4σ', 0, h - 1); x.fillText('+4σ', w - 22, h - 1);
  $('kObs').textContent = n; $('kR').textContent = K.R == null ? '—' : K.R.toFixed(4); $('kP').textContent = (p * 100).toFixed(2) + '%';
  $('kNis').textContent = (K.innov.reduce((a, b) => a + b * b, 0) / n).toFixed(3); $('kOut').textContent = K.out;
  $('kMeta').textContent = `${F} Up, gain ${K.gain[K.gain.length - 1].toFixed(3)}`;
}

/* ===================== RENDER: EDGE MAP ===================== */
function drawPhase() {
  const { x, w, h } = ctx($('cPhase')), cx = w / 2, cy = h / 2, S = .15, X = v => cx + clamp(v / S, -1, 1) * (w / 2 - 8), Y = v => cy - clamp(v / S, -1, 1) * (h / 2 - 8);
  x.fillStyle = 'rgba(47,182,124,.07)'; x.fillRect(cx, 0, w / 2, h / 2);
  x.strokeStyle = C.grid2; x.beginPath(); x.moveTo(0, cy + .5); x.lineTo(w, cy + .5); x.moveTo(cx + .5, 0); x.lineTo(cx + .5, h); x.stroke();
  x.strokeStyle = '#2b3a4f'; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(X(-S), Y(S)); x.lineTo(X(S), Y(-S)); x.stroke(); x.setLineDash([]);
  x.fillStyle = C.dim; x.fillText('Up edge →', w - 64, cy - 4); x.fillText('↑ Down edge', cx + 4, 11); x.fillText('Both cheap', w - 62, 11);
  const cols = ['#6ea8ff', '#9b8afb', '#2fb67c', '#d9822b'];
  A.forEach((a, i) => {
    const tr = ST.trail[a]; if (!tr.length) return;
    x.strokeStyle = cols[i] + '55'; x.lineWidth = 1; x.beginPath(); tr.forEach(([u, d], j) => j ? x.lineTo(X(u), Y(d)) : x.moveTo(X(u), Y(d))); x.stroke();
    const [u, d] = tr[tr.length - 1]; x.fillStyle = cols[i]; x.beginPath(); x.arc(X(u), Y(d), 3.5, 0, 7); x.fill();
    x.fillStyle = C.tx; x.fillText(a, X(u) + 6, Y(d) - 4);
  });
  if (!A.some(a => ST.trail[a].length)) empty(x, w, h, 'Waiting for model + book…');
  let bestA = null; A.forEach(a => { const e = edges(a); [['UP', e.up], ['DOWN', e.dn]].forEach(([o, v]) => { if (v != null && (!bestA || v > bestA.v)) bestA = { a, o, v }; }); });
  const pb = $('pBest'); pb.textContent = bestA ? `${bestA.a} ${bestA.o} ${sgnC(bestA.v)}` : '—'; pb.className = 'big num ' + (bestA ? (bestA.v > 0 ? 'g' : 'r') : '');
  $('pBestSub').textContent = bestA ? `fair − ask, ${hhmm(ST.win.start)} window` : '';
  $('pPairs').innerHTML = A.map(a => { const u = best(a), d = best(a, 'dn'), pc = u && d && u.ask != null && d.ask != null ? u.ask + d.ask : null;
    return `<div><span>${a} pair cost (up+dn ask)</span><b class="num ${pc != null && pc < 1 ? 'g' : ''}">${pc == null ? '—' : '$' + pc.toFixed(3)}</b></div>`; }).join('');
  if (bestA && $('tScan')) $('tScan').innerHTML = `Best edge: ${bestA.a} ${bestA.o} <span class="${bestA.v > 0 ? 'g' : 'r'}">${sgnC(bestA.v)}</span>`;
}

/* ===================== RENDER: FILL STATS ===================== */
function fillStats() {
  const cut = Date.now() - 300000; ST.trades5m = ST.trades5m.filter(t => t.t >= cut);
  const tr = ST.trades5m, mins = clamp((Date.now() - ST.t0) / 60000, 1 / 6, 5), n = tr.length, vol = tr.reduce((s, t) => s + t.usd, 0);
  $('fMin').textContent = n ? fmt(n / mins, 1) : '0'; $('fVol').textContent = usd(vol / mins, 0);
  $('fAvg').textContent = n ? usd(vol / n) : '—'; $('fMed').textContent = n ? usd(median(tr.map(t => t.usd))) : '—';
  $('fMax').textContent = n ? usd(Math.max(...tr.map(t => t.usd))) : '—';
  $('fBuy').textContent = n ? (tr.filter(t => t.side === 'BUY').length / n * 100).toFixed(1) + '%' : '—';
  $('fUp').textContent = n ? (tr.filter(t => t.o === 'UP').length / n * 100).toFixed(1) + '%' : '—';
  const live = A.filter(a => { const u = best(a); return u && u.ask != null; }).length;
  $('fMk').textContent = `${live} / ${A.length}`;
  $('tMeta').textContent = `${n} trades in 5 min, ${live} of ${A.length} markets`;
}

/* ===================== MARKET TABS / FOCUS ===================== */
function buildSeg() {
  $('mkSeg').innerHTML = A.map(a => `<button type="button" data-a="${a}" aria-pressed="${a === F}"><b>${a} 5m</b><span id="sg-${a}">—</span></button>`).join('');
  $('mkSeg').onclick = ev => { const b = ev.target.closest('button'); if (b) setFocus(b.dataset.a); };
}
function setFocus(a) {
  if (a === F || !A.includes(a)) return;
  F = a; try { localStorage.setItem('helix.focus', F); } catch { }
  document.querySelectorAll('.fa').forEach(el => el.textContent = F);
  document.querySelectorAll('#mkSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === F));
  ST.osc = { fair: winPad(), mid: winPad(), edge: winPad() }; kReset(); lastMid = null; midCls = '';
  log('focus', `Switched to ${F}`);
  paint();
}
function ohlc() {
  const k = ST.k1m[F][ST.k1m[F].length - 1]; if (!k) return;
  const d = k.c > 100 ? 2 : 4, ch = (k.c / k.o - 1) * 100;
  setH('ohlc', `O<b>${fmt(k.o, d)}</b>H<b>${fmt(k.h, d)}</b>L<b>${fmt(k.l, d)}</b>C<b>${fmt(k.c, d)}</b>${colored(ch, (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%')}`);
}
function redraw() {
  if (vis('cCandle')) drawCandles(); if (vis('cOsc')) drawOsc(); if (vis('cAsk')) drawAsk();
  drawHeat(); drawPhase(); drawSigma(); drawKalman();
}
function paint() {
  header(); renderMarketBar(); ohlc(); renderBook(); renderTicket(); renderTrades(); renderMarkets(); fillStats(); redraw();
}

/* ===================== 1-SECOND LOOP ===================== */
function sec() {
  if (winStart() !== ST.win.start) loadWindow();
  A.forEach(a => {
    const e = edges(a), md = mid(a);
    push(ST.hist[a].fair, e.f, 300); push(ST.hist[a].mid, md, 300);
    if (e.up != null && e.dn != null) push(ST.trail[a], [e.up, e.dn], 40);
    const be = Math.max(e.up ?? -9, e.dn ?? -9), side = (e.up ?? -9) >= (e.dn ?? -9) ? 'UP' : 'DOWN';
    if (be > .03 && !ST.flag[a]) { ST.flag[a] = 1; const b = best(a, side === 'UP' ? 'up' : 'dn');
      log('edge', `${a} ${side} cheap: fair ${cents(side === 'UP' ? e.f : 1 - e.f)} vs ask ${cents(b.ask)} (${sgnC(be)})`, 'edge'); }
    else if (be < .01 && ST.flag[a]) { ST.flag[a] = 0; log('edge', `${a} edge closed`, ''); }
  });
  const e = edges(F), u = best(F);
  push(ST.osc.fair, e.f, 300); push(ST.osc.mid, mid(F), 300); push(ST.osc.edge, e.up, 300);
  ST.heat.forEach((row, i) => { row.shift(); row.push(ST.heatCur[i]); ST.heatCur[i] = 0; });
  if (u && u.bid != null && u.ask != null) kStep((u.bid + u.ask) / 2, u.ask - u.bid);
  ST.rate = ST.msgs; ST.msgs = 0;
  setH('oEdge', e.up == null ? '—' : colored(e.up, sgnC(e.up)));
  $('oMid').textContent = cents(mid(F)); $('oFair').textContent = cents(e.f); $('oSpread').textContent = u && u.bid != null && u.ask != null ? ((u.ask - u.bid) * 100).toFixed(1) + '¢' : '—';
  if (ST.acct && ST.acct.ok) $('acctState').innerHTML = `<i class="dot g"></i>Wallet live, updated ${ago(ST.acct.t)} ago`;
  paint();
}

/* ===================== BOOT ===================== */
document.title = `${CONFIG.brand} · ${CONFIG.product}`;
$('brandName').textContent = CONFIG.brand; $('brandProduct').textContent = CONFIG.product;
$('sbVer').textContent = CONFIG.version;
document.querySelectorAll('.fa').forEach(el => el.textContent = F);
buildSeg(); bindTabs(); bindTicket(); renderAccount();
log('boot', `Starting with ${F}, proxy ${CONFIG.proxy ? 'on' : 'off'}`);
(async () => {
  await loadKlines();
  connectBinance(); connectCoinbase();
  await loadWindow();
  if (CONFIG.wallet) setWallet(CONFIG.wallet);
})();
setInterval(sec, 1000);
// auto-update: reload when a newer version is published (checks version.json, bypassing the cache)
async function checkVersion() {
  try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); const v = (await r.json()).version;
    if (v && v !== CONFIG.version) location.replace(location.pathname + '?v=' + encodeURIComponent(v) + location.hash); } catch { }
}
setTimeout(checkVersion, 3000); setInterval(checkVersion, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
if (RM) setInterval(() => drawTorus(Date.now()), 1000); else (function frame(t) { drawTorus(t); requestAnimationFrame(frame); })(0);
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { torusImg = null; redraw(); }, 150); });
})();
