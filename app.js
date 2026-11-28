/* Execution Terminal — vanilla JS + Canvas */
(() => {
'use strict';
/* ===== CONFIG — đổi tên / chế độ dữ liệu tại đây ===== */
const CONFIG = {
  brand: 'HELIX',
  product: 'Execution Terminal',
  subtitle: 'Crypto 5M · Up / Down · Directional + Dynamic Hedge · Buy-only',
  account: '0x7a3f···c91e',
  version: 'v2.4.1',
  dataMode: 'demo'   // 'demo' = số mô phỏng · 'live' = khi đã nối dữ liệu thật
};
const $ = id => document.getElementById(id);
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const C = { grid:'#111926', grid2:'#1a2434', tx:'#d7dfea', dim:'#5f6c7e', g:'#34d399', r:'#f43f5e',
  y:'#fbbf24', c:'#38bdf8', b:'#3b82f6', p:'#a78bfa', w:'#e2e8f0', o:'#fb923c' };
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const fmt = (n, d = 2) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const MKTS = ['BTC', 'ETH', 'SOL', 'XRP'];
const FONT = "9.5px 'JetBrains Mono', monospace";
document.title = `${CONFIG.brand} · ${CONFIG.product}`;
$('brandName').textContent = CONFIG.brand; $('brandProduct').textContent = CONFIG.product;
$('brandSub').textContent = CONFIG.subtitle; $('acct').textContent = CONFIG.account; $('sbVer').textContent = CONFIG.version;
const live = CONFIG.dataMode === 'live';
$('modePill').textContent = live ? 'LIVE' : 'DEMO FEED'; $('modePill').className = 'pill ' + (live ? 'live' : 'demo');
$('sbMode').textContent = live ? 'live' : 'simulated';
const T0 = Date.now();

function ctx(c) {
  const r = c.getBoundingClientRect();
  const w = Math.max(10, r.width), h = Math.max(10, r.height);
  const W = Math.round(w * DPR), H = Math.round(h * DPR);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const x = c.getContext('2d');
  x.setTransform(DPR, 0, 0, DPR, 0, 0);
  x.clearRect(0, 0, w, h);
  x.font = FONT;
  return { x, w, h };
}
function gridLines(x, w, h, nx, ny, col = C.grid, ox = 0, oy = 0) {
  x.strokeStyle = col; x.lineWidth = 1; x.beginPath();
  for (let i = 0; i <= nx; i++) { const X = Math.round(ox + w * i / nx) + .5; x.moveTo(X, oy); x.lineTo(X, oy + h); }
  for (let j = 0; j <= ny; j++) { const Y = Math.round(oy + h * j / ny) + .5; x.moveTo(ox, Y); x.lineTo(ox + w, Y); }
  x.stroke();
}
function plot(x, arr, X0, Y0, w, h, mn, mx, col, lw = 1.2) {
  const n = arr.length, sx = w / (n - 1), rng = (mx - mn) || 1;
  x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
  arr.forEach((v, i) => { const X = X0 + i * sx, Y = Y0 + h - (v - mn) / rng * h; i ? x.lineTo(X, Y) : x.moveTo(X, Y); });
  x.stroke();
}
const walk = (n, s, v0 = 0, k = 0) => { const a = [v0]; for (let i = 1; i < n; i++) a.push(a[i - 1] * (1 - k) + gauss() * s); return a; };
const push = (a, v, max) => { a.push(v); if (a.length > max) a.shift(); };

/* ---------------- STATE ---------------- */
const S = { btc: 58777, pnl: 284657.66, trades: 148.0, win: 42.6, vwap: 0.9442, matched: 59.99,
  imb: 39.97, fair: 0.35, edge: 3.17, id: 48257, up: 12, dn: 19, gap: 52.5, net: -538.32, btcPos: 391.98 };

/* ---------------- HEADER & TICKERS ---------------- */
function header() {
  const d = new Date();
  $('hClock').textContent = d.toISOString().substr(11, 8) + ' UTC';
  $('hBtc').textContent = '$' + fmt(S.btc, 0);
  $('hMatched').textContent = fmt(S.matched) + '%';
  $('hFair').textContent = Math.round(S.fair * 100) + '¢';
  $('hImb').textContent = fmt(S.imb) + '%';
  $('pnl').textContent = (S.pnl >= 0 ? '+$' : '-$') + fmt(Math.abs(S.pnl));
  $('wTrades').textContent = fmt(S.trades, 1);
  $('wWin').textContent = fmt(S.win, 1) + '%';
  $('wVwap').textContent = '$' + S.vwap.toFixed(4);
  $('wMinv').textContent = fmt(S.matched) + '%'; $('wBar').style.width = S.matched + '%';
  $('oEdge').textContent = (S.edge >= 0 ? '+' : '') + S.edge.toFixed(2) + '¢ ' + (S.edge >= 0 ? 'UP' : 'DN');
  $('oEdge').className = 'v num ' + (S.edge >= 0 ? 'g' : 'r');
  $('oMatch').textContent = fmt(S.matched) + '%';
  $('oImb').textContent = fmt(S.imb) + '%';
  $('oTr').textContent = fmt(S.trades, 1);
  $('fMin').textContent = (S.trades / 60).toFixed(2);
  $('fHr').textContent = fmt(S.trades, 1);
  $('fGap').textContent = '+' + S.gap.toFixed(1) + 's';
  $('fImb').textContent = fmt(S.imb) + '%';
  $('fVwap').textContent = '$' + S.vwap.toFixed(4);
  $('pNet').textContent = (S.net < 0 ? 'DOWN $' : 'UP $') + fmt(Math.abs(S.net));
  $('pNet').className = 'big num ' + (S.net < 0 ? 'r' : 'g');
  const up = Math.floor((Date.now() - T0) / 1000);
  $('sbUp').textContent = [up / 3600, up / 60 % 60, up % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
  $('sbLat').textContent = ri(14, 38) + ' ms'; $('sbMsg').textContent = ri(180, 420);
  $('pBtc').textContent = '$' + fmt(S.btcPos);
  $('pImb').textContent = fmt(S.imb) + '%';
  $('pM').textContent = fmt(S.matched) + '%';
  $('pV').textContent = '$' + S.vwap.toFixed(4);
}
(function tickers() {
  const items = ['ETH 5M · DOWN @ 0.750', 'UP + DOWN SHARES MATCHED', 'ADD ON EDGE', 'ETH 5M · DOWN 0.750 → 0.850',
    'SAME SIDE STILL CHEAP · HOLD', 'FLIP TO OPPOSITE SIDE', 'BTC 5M · UP @ 0.37', 'SOL 5M · EDGE +2.4¢',
    'XRP 5M · FAIR > ASK · BUY', '2ND SIDE MEDIAN +52.5s', 'BOTH-SIDED MARKETS 90%'];
  const html = items.join('<em>·</em>') + '<em>·</em>';
  $('tickerText').innerHTML = html + html;
})();

/* ---------------- OSCILLATOR ---------------- */
const N_OSC = 150;
const osA = walk(N_OSC, .6, 0, .02), osB = osA.map(v => v + gauss() * .8 - 1.2), osE = walk(N_OSC, 1.1, 0, .12);
function drawOsc() {
  const { x, w, h } = ctx($('cOsc'));
  const topH = h * .4, botY = h * .46, botH = h - botY - 12;
  gridLines(x, w, h - 12, 14, 8);
  const all = osA.concat(osB), mn = Math.min(...all) - 1, mx = Math.max(...all) + 1;
  plot(x, osB, 0, 4, w, topH - 4, mn, mx, '#9fb1c7', 1);
  plot(x, osA, 0, 4, w, topH - 4, mn, mx, C.y, 1.5);
  // edge area
  const zero = botY + botH / 2, m = Math.max(4, ...osE.map(Math.abs)), sc = botH / 2 / m, sx = w / (N_OSC - 1);
  x.fillStyle = '#0a1310'; x.fillRect(0, botY, w, botH);
  for (let i = 0; i < N_OSC; i++) {
    const v = osE[i], X = i * sx, Y = zero - v * sc;
    x.fillStyle = v >= 0 ? 'rgba(46,229,157,.55)' : 'rgba(240,67,75,.6)';
    x.fillRect(X, Math.min(Y, zero), sx + .6, Math.abs(Y - zero));
  }
  x.strokeStyle = '#2b3a4f'; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(0, zero + .5); x.lineTo(w, zero + .5); x.stroke(); x.setLineDash([]);
  for (let i = 3; i < N_OSC; i += 7) {
    const v = osE[i]; if (Math.abs(v) < m * .25) continue;
    x.beginPath(); x.arc(i * sx, zero - v * sc, 2.6, 0, 7); x.fillStyle = C.o; x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1; x.stroke();
  }
  x.fillStyle = C.g; x.fillText('UP CHEAP', 6, botY + 11);
  x.fillStyle = C.dim; x.fillText('−5m', 2, h - 2);
  const t = 'now'; x.fillText(t, w - x.measureText(t).width - 2, h - 2);
  x.fillStyle = C.dim; x.fillText('model', 6, 12); x.fillStyle = C.y; x.fillRect(42, 8, 10, 2);
}

/* ---------------- FILL HEATMAP ---------------- */
const HROWS = ['BTC UP', 'BTC DN', 'ETH UP', 'ETH DN', 'MATCH', 'RESID'], HCOLS = 26;
const heat = HROWS.map(() => Array.from({ length: HCOLS }, () => heatVal()));
function heatVal() { const r = Math.random(); return r < .38 ? 0 : r < .62 ? 1 : r < .8 ? 2 : 3; }
function drawHeat() {
  const { x, w, h } = ctx($('cHeat'));
  const lw = 46, cw = (w - lw) / HCOLS, ch = h / HROWS.length;
  const cols = ['#121a26', '#2c3a4f', '#6b7f99', C.y];
  HROWS.forEach((name, r) => {
    x.fillStyle = C.dim; x.fillText(name, 0, r * ch + ch / 2 + 3);
    heat[r].forEach((v, c) => {
      x.fillStyle = cols[v];
      x.globalAlpha = v === 3 ? .95 : 1;
      x.fillRect(lw + c * cw + 1, r * ch + 2, cw - 2, ch - 4);
    });
  });
  x.globalAlpha = 1;
}
function shiftHeat() { heat.forEach(row => { row.shift(); row.push(heatVal()); }); }

/* ---------------- BOWTIE ---------------- */
function drawBow() {
  const { x, w, h } = ctx($('cBow'));
  gridLines(x, w, h, 8, 4);
  const cx = w / 2, cy = h / 2, bw = w * .18, inv = S.matched / 100;
  // left wing (UP)
  x.fillStyle = 'rgba(244,63,94,.16)'; x.strokeStyle = 'rgba(244,63,94,.7)'; x.lineWidth = 1.2;
  x.beginPath(); x.moveTo(cx - bw, cy - h * .18); x.lineTo(w * .06, cy - h * .06); x.lineTo(w * .06, cy + h * .06); x.lineTo(cx - bw, cy + h * .18); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(cx + bw, cy - h * .18); x.lineTo(w * .94, cy - h * .06); x.lineTo(w * .94, cy + h * .06); x.lineTo(cx + bw, cy + h * .18); x.closePath(); x.fill(); x.stroke();
  // matched body
  const bh = h * .7 * inv + h * .1;
  const g = x.createLinearGradient(0, cy - bh / 2, 0, cy + bh / 2);
  g.addColorStop(0, '#1e40af'); g.addColorStop(1, '#0c1f4d');
  x.fillStyle = g; x.fillRect(cx - bw, cy - bh / 2, bw * 2, bh);
  x.strokeStyle = '#3b82f6'; x.strokeRect(cx - bw + .5, cy - bh / 2 + .5, bw * 2 - 1, bh - 1);
  x.fillStyle = C.dim; x.fillText('UP', 6, 12); x.fillText('DOWN', w - 30, 12);
}

/* ---------------- ASK CURVE ---------------- */
let askT = 0;
function drawAsk() {
  const { x, w, h } = ctx($('cAsk'));
  const L = 28, B = 14, pw = w - L - 4, ph = h - B - 4;
  gridLines(x, pw, ph, 8, 4, C.grid, L, 4);
  x.fillStyle = C.dim;
  ['75¢', '50¢', '25¢', '0'].forEach((t, i) => x.fillText(t, 2, 4 + ph * i / 3 + 4));
  ['$0', '$200K', '$400K', '$600K', '$800K'].forEach((t, i) => x.fillText(t, L + pw * i / 4 - (i ? 14 : 0), h - 2));
  x.fillStyle = 'rgba(148,163,184,.08)'; x.fillRect(L + pw * .86, 4, pw * .14, ph);
  const p = q => 0.04 + 0.78 * Math.pow(q, 1.9) + 0.02 * Math.sin(q * 40) * q;
  const gr = x.createLinearGradient(L, 0, L + pw, 0); gr.addColorStop(0, '#1e40af'); gr.addColorStop(1, '#60a5fa');
  x.strokeStyle = gr; x.lineWidth = 2; x.beginPath();
  for (let i = 0; i <= 200; i++) { const q = i / 200, X = L + q * pw, Y = 4 + ph - p(q) / .9 * ph; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }
  x.stroke();
  const q = .32 + .06 * Math.sin(askT), X = L + q * pw, Y = 4 + ph - p(q) / .9 * ph;
  x.fillStyle = 'rgba(125,211,252,.25)'; x.beginPath(); x.arc(X, Y, 8, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(X, Y, 3, 0, 7); x.fill();
  // inline mini table
  const tx = L + pw * .12, ty = 14;
  x.fillStyle = 'rgba(11,16,24,.94)'; x.fillRect(tx, ty, 176, 44); x.strokeStyle = C.grid2; x.strokeRect(tx + .5, ty + .5, 176, 44);
  x.fillStyle = C.dim; x.fillText('$0.72 ORDER · DEPTH', tx + 6, ty + 11);
  const rows = [['EARLY DEPTH', '31 SH', '+0.0%'], ['▸ NOW · $' + Math.round(200 + q * 300) + 'K', Math.round(4 + q * 6) + ' SH', '+' + (q * 2).toFixed(1) + '%'], ['LATE DEPTH', '1 SH', '+0.0%']];
  rows.forEach((r, i) => { x.fillStyle = i === 1 ? C.w : C.dim; x.fillText(r[0], tx + 5, ty + 22 + i * 9); x.fillText(r[1], tx + 98, ty + 22 + i * 9); x.fillStyle = C.r; x.fillText(r[2], tx + 135, ty + 22 + i * 9); });
  $('aPrice').textContent = (p(q) * 100 / 1.9 + 4).toFixed(1) + '¢';
  $('aFoot').textContent = `Buy now $0.72 AT $${Math.round(200 + q * 300)}.4K IN → ${Math.round(4 + q * 6)} SHARES · AVG ${(16 + q * 6).toFixed(1)}¢ · PRICE +${(q * 2).toFixed(1)}%`;
}

/* ---------------- TORUS ---------------- */
let torusImg = null, torusSz = 0, pulses = [];
function buildTorus(sz) {
  const oc = document.createElement('canvas'); oc.width = oc.height = Math.round(sz * DPR);
  const x = oc.getContext('2d'); x.scale(DPR, DPR); x.globalCompositeOperation = 'lighter';
  const cx = sz / 2, cy = sz / 2, R = sz * .39, hx = cx + R * .22, hy = cy + R * .14;
  const tints = ['170,215,250', '130,190,235', '215,230,250', '100,170,225'];
  const strands = sz < 420 ? 700 : 1200;
  pulses = [];
  for (let i = 0; i < strands; i++) {
    const a = Math.random() * Math.PI * 2, r1 = R * rnd(.94, 1.03);
    const p1 = [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * .97];
    let p2, cp;
    if (Math.random() < .68) {
      const b = a + Math.PI * rnd(.5, 1.5), r2 = R * rnd(.9, 1.02);
      p2 = [cx + Math.cos(b) * r2, cy + Math.sin(b) * r2 * .97];
      cp = [hx + gauss() * R * .07, hy + gauss() * R * .07];
    } else {
      const b = a + rnd(.3, 1.4) * (Math.random() < .5 ? 1 : -1), r2 = R * rnd(.9, 1.02), mid = (a + b) / 2, rr = R * rnd(.5, .85);
      p2 = [cx + Math.cos(b) * r2, cy + Math.sin(b) * r2 * .97];
      cp = [cx + Math.cos(mid) * rr, cy + Math.sin(mid) * rr];
    }
    x.strokeStyle = `rgba(${pick(tints)},${rnd(.04, .13).toFixed(3)})`; x.lineWidth = rnd(.35, .9);
    x.beginPath(); x.moveTo(...p1); x.quadraticCurveTo(...cp, ...p2); x.stroke();
    if (i % 25 === 0) pulses.push({ p1, cp, p2, t: Math.random(), s: rnd(.003, .009) });
  }
  // rim
  for (let i = 0; i < 6; i++) { x.strokeStyle = `rgba(170,215,245,${.05 + i * .01})`; x.lineWidth = .6; x.beginPath(); x.ellipse(cx, cy, R * (.97 + i * .01), R * (.94 + i * .01), 0, 0, 7); x.stroke(); }
  // spikes
  for (let i = 0; i < (sz < 420 ? 90 : 170); i++) {
    const a = Math.random() * Math.PI * 2, r1 = R * rnd(.98, 1.02), r2 = R * rnd(1.04, 1.2);
    x.strokeStyle = 'rgba(200,225,245,.25)'; x.lineWidth = .7;
    x.beginPath(); x.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); x.stroke();
    x.fillStyle = Math.random() < .12 ? 'rgba(245,197,66,.9)' : 'rgba(230,240,255,.8)';
    x.beginPath(); x.arc(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2, rnd(.8, 1.8), 0, 7); x.fill();
  }
  torusImg = oc; torusSz = sz;
}
function qb(p, t) { const u = 1 - t; return [u * u * p.p1[0] + 2 * u * t * p.cp[0] + t * t * p.p2[0], u * u * p.p1[1] + 2 * u * t * p.cp[1] + t * t * p.p2[1]]; }
function drawTorus(t) {
  const c = $('cTorus'), { x, w, h } = ctx(c), sz = Math.min(w, h);
  if (!torusImg || Math.abs(sz - torusSz) > 30) buildTorus(sz);
  const cx = w / 2, cy = h / 2, R = torusSz * .39;
  // axes
  x.strokeStyle = '#162131'; x.setLineDash([2, 4]); x.beginPath();
  x.moveTo(0, cy + .5); x.lineTo(w, cy + .5); x.moveTo(cx + .5, 0); x.lineTo(cx + .5, h); x.stroke(); x.setLineDash([]);
  const spin = t * .00025, sxs = .96 + .04 * Math.cos(spin * 3);
  $('tSpin').textContent = ((spin * 57.3) % 360).toFixed(1);
  x.save(); x.translate(cx, cy); x.scale(sxs, 1); x.rotate(Math.sin(spin) * .05);
  x.drawImage(torusImg, -torusSz / 2, -torusSz / 2, torusSz, torusSz);
  // pulses travelling along strands
  x.globalCompositeOperation = 'lighter';
  pulses.forEach(p => {
    p.t += p.s; if (p.t > 1) p.t = 0;
    const [px, py] = qb(p, p.t);
    const gx = px - torusSz / 2, gy = py - torusSz / 2;
    x.fillStyle = 'rgba(125,211,252,.18)'; x.beginPath(); x.arc(gx, gy, 4, 0, 7); x.fill();
    x.fillStyle = 'rgba(235,245,255,.9)'; x.beginPath(); x.arc(gx, gy, 1.2, 0, 7); x.fill();
  });
  x.restore();
}

/* ---------------- LIVE TRADES ---------------- */
const notes = {
  ADD: s => `edge holds +${rnd(1, 3).toFixed(1)}¢ · add to ${s} · no sell`,
  ENTRY: () => `fair ${rnd(.4, .6).toFixed(2)} > ask ${rnd(.35, .5).toFixed(2)} · first leg`,
  HEDGE: () => pick(['FLIP · 2nd side +' + ri(20, 70) + 's after 1st leg · pair < $1', 'RE-FLIP · turned again · keep both legs'])
};
function newTrade(schedule = true) {
  const m = pick(MKTS), up = Math.random() < .58, side = up ? 'UP' : 'DOWN';
  const price = rnd(.3, .62), sh = ri(3, 42), kind = pick(['ADD', 'ADD', 'ADD', 'ENTRY', 'HEDGE']);
  S.id += ri(0, 2);
  if (up) S.up += sh; else S.dn += sh;
  const vw = rnd(.9, 1.04).toFixed(3), now = new Date().toISOString().substr(11, 8);
  const el = document.createElement('div');
  el.className = `trade ${up ? 'up' : 'dn'} ${kind === 'HEDGE' ? 'hedge' : ''} new`;
  el.innerHTML = `<div class="l1"><span class="side-tag">BUY ${side}</span><span class="mk">${m} 5M · #${S.id}</span>
    <span class="px">${price.toFixed(2)} × ${sh} · $${(price * sh).toFixed(2)}</span><span class="kt">${kind}</span></div>
    <div class="l2"><span>${notes[kind](side)}</span><span>U ${ri(0, 160)} / D ${ri(0, 160)} · vwap ${vw}</span><span>${now}</span></div>`;
  const box = $('trades'); box.prepend(el);
  while (box.children.length > 7) box.lastChild.remove();
  // stats drift
  S.pnl += rnd(-4, 11); S.trades = clamp(S.trades + rnd(-.4, .5), 120, 180);
  S.win = clamp(S.win + rnd(-.15, .15), 38, 48); S.vwap = clamp(S.vwap + rnd(-.002, .002), .92, .97);
  S.matched = clamp(S.matched + rnd(-.3, .3), 55, 65); S.imb = 100 - S.matched;
  S.gap = clamp(S.gap + rnd(-1, 1), 40, 70); S.net += rnd(-20, 20); S.btcPos = clamp(S.btcPos + rnd(-8, 8), 200, 600);
  addTrace(kind === 'HEDGE' ? ['flip', `BUY ${up ? 'DN' : 'UP'} @ .${ri(40, 60)}; keep ${side}`, 'flip']
    : ['order', `BUY ${side} @ ${price.toFixed(2)} · ${m} 5M`, '']);
  $('tSig').innerHTML = `<span class="hl">SIGNAL #${S.id}</span> · ${m} 5M · ${side} cheap +${rnd(1, 4).toFixed(1)}¢ · T-${ri(30, 290)}s<br><span class="dim">inventory U ${S.up % 99} / D ${S.dn % 99} · matched ${Math.min(S.up, S.dn) % 99} · hold</span>`;
  const fu = rnd(.4, .7); $('tScan').innerHTML = `${m} 5M · fair ${fu.toFixed(2)} &gt; ask ${(fu - rnd(.01, .04)).toFixed(2)} <span class="g">+${rnd(1, 4).toFixed(1)}¢</span>`;
  if (schedule) setTimeout(newTrade, rnd(1200, 3200));
}

/* ---------------- DECISION TRACE ---------------- */
let traceSec = 17;
const traceTpl = [
  () => ['vwap', `VWAP up+dn $${S.vwap.toFixed(4)}`, ''],
  () => ['payout', `matched pays $1 / pair`, ''],
  () => ['matched', `matched inventory ${fmt(S.matched)}%`, ''],
  () => ['imbal', `imbalance ${fmt(S.imb)}%`, ''],
  () => ['rate', `${fmt(S.trades, 1)} trades / active hr`, ''],
  () => ['risk', `residual stays directional`, 'risk'],
  () => ['next', `no sell · re-flip if it turns`, 'risk'],
  () => ['feed', `BTC 5M spot vs ref moves`, ''],
  () => ['model', `fair P(UP) vs book ask`, ''],
  () => ['edge', `UP below fair → cheap`, 'edge'],
  () => ['size', `avg $23.63 med $7.28`, ''],
  () => ['add', `add while edge holds`, ''],
  () => ['move', `underlying turns`, ''],
  () => ['edge', `UP edge gone · DN cheap`, 'edge'],
  () => ['gap', `2nd side +${S.gap.toFixed(1)}s median`, ''],
  () => ['match', `matched UP + DN shares`, 'flip'],
];
let traceIdx = 0;
function addTrace(item) {
  const [key, msg, cls] = item || traceTpl[traceIdx++ % traceTpl.length]();
  traceSec++;
  const el = document.createElement('div');
  el.className = `tr new ${cls}`;
  const mm = String(Math.floor(traceSec / 60) % 60).padStart(2, '0'), ss = String(traceSec % 60).padStart(2, '0');
  el.innerHTML = `<span class="t">${mm}:${ss}</span><span class="key">${key}</span><span class="msg">${msg}</span>`;
  const box = $('trace'); box.append(el);
  while (box.children.length > 22) box.firstChild.remove();
}

/* ---------------- CANDLES ---------------- */
const candles = []; let tickN = 0;
(function initCandles() { let p = 58600; for (let i = 0; i < 60; i++) { const o = p; p += gauss() * 25; const hi = Math.max(o, p) + Math.abs(gauss()) * 12, lo = Math.min(o, p) - Math.abs(gauss()) * 12; candles.push({ o, c: p, h: hi, l: lo, v: rnd(.2, 1) }); } S.btc = p; })();
function ema(arr, n) { const k = 2 / (n + 1); let e = arr[0]; return arr.map(v => (e = v * k + e * (1 - k))); }
function drawCandles() {
  const { x, w, h } = ctx($('cCandle'));
  const R = 44, pw = w - R, ph = h * .62, vy = ph + 4, vh = h * .14, ry = vy + vh + 6, rh = h - ry - 2;
  gridLines(x, pw, ph, 8, 5);
  const closes = candles.map(c => c.c), mn = Math.min(...candles.map(c => c.l)) - 10, mx = Math.max(...candles.map(c => c.h)) + 10;
  const Y = v => ph - (v - mn) / (mx - mn) * ph, n = candles.length, cw = pw / n;
  // bollinger
  const up = [], lo = [];
  closes.forEach((_, i) => { const s = closes.slice(Math.max(0, i - 19), i + 1), m = s.reduce((a, b) => a + b) / s.length, sd = Math.sqrt(s.reduce((a, b) => a + (b - m) ** 2, 0) / s.length); up.push(m + 2 * sd); lo.push(m - 2 * sd); });
  x.fillStyle = 'rgba(59,130,246,.07)'; x.beginPath();
  up.forEach((v, i) => i ? x.lineTo(i * cw + cw / 2, Y(v)) : x.moveTo(cw / 2, Y(v)));
  for (let i = n - 1; i >= 0; i--) x.lineTo(i * cw + cw / 2, Y(lo[i]));
  x.fill();
  candles.forEach((c, i) => {
    const X = i * cw + cw / 2, col = c.c >= c.o ? C.g : C.r;
    x.strokeStyle = col; x.beginPath(); x.moveTo(X + .5, Y(c.h)); x.lineTo(X + .5, Y(c.l)); x.stroke();
    x.fillStyle = col; x.fillRect(X - cw * .32, Math.min(Y(c.o), Y(c.c)), cw * .64, Math.max(1, Math.abs(Y(c.o) - Y(c.c))));
    x.fillStyle = c.c >= c.o ? 'rgba(46,229,157,.35)' : 'rgba(240,67,75,.35)';
    x.fillRect(X - cw * .32, vy + vh - c.v * vh, cw * .64, c.v * vh);
  });
  [[ema(closes, 9), C.y], [ema(closes, 21), C.o]].forEach(([a, col]) => { x.strokeStyle = col; x.lineWidth = 1.1; x.beginPath(); a.forEach((v, i) => i ? x.lineTo(i * cw + cw / 2, Y(v)) : x.moveTo(cw / 2, Y(v))); x.stroke(); });
  // price axis
  x.fillStyle = C.dim;
  for (let i = 0; i <= 5; i++) { const v = mx - (mx - mn) * i / 5; x.fillText(fmt(v, 0), pw + 4, clamp(ph * i / 5 + 4, 9, ph)); }
  const last = closes[n - 1]; x.fillStyle = '#1d4ed8'; x.fillRect(pw + 1, Y(last) - 6, R - 1, 12); x.fillStyle = '#fff'; x.fillText(fmt(last, 0), pw + 4, Y(last) + 3);
  // RSI
  let gains = 0, loss = 0; for (let i = n - 14; i < n; i++) { const d = closes[i] - closes[i - 1]; d > 0 ? gains += d : loss -= d; }
  const rsiArr = closes.map((_, i) => { if (i < 14) return 50; let g = 0, l = 0; for (let j = i - 13; j <= i; j++) { const d = closes[j] - closes[j - 1]; d > 0 ? g += d : l -= d; } return 100 - 100 / (1 + g / (l || 1e-6)); });
  gridLines(x, pw, rh, 8, 2, C.grid, 0, ry);
  plot(x, rsiArr, 0, ry, pw, rh, 0, 100, C.p, 1);
  x.fillStyle = C.dim; x.fillText('RSI 14', 2, ry + 9); x.fillText(rsiArr[n - 1].toFixed(1), pw + 4, ry + rh / 2 + 3);
}
function tickCandle() {
  const c = candles[candles.length - 1];
  c.c += gauss() * 9; c.h = Math.max(c.h, c.c); c.l = Math.min(c.l, c.c); c.v = clamp(c.v + rnd(0, .05), 0, 1);
  S.btc = c.c;
  if (++tickN % 14 === 0) { candles.push({ o: c.c, c: c.c, h: c.c, l: c.c, v: rnd(.1, .3) }); if (candles.length > 60) candles.shift(); }
}

/* ---------------- INVENTORY BARS ---------------- */
const invRows = Array.from({ length: 9 }, (_, i) => ({ label: `${pick(MKTS)} ${ri(251, 262)}`, m: rnd(.15, .6), r: rnd(-.35, .35) }));
(function buildInv() {
  $('invBars').innerHTML = invRows.map((r, i) => `<div class="ib"><span class="dim">${r.label}</span><div class="bar"><div class="m" id="ibm${i}"></div><div class="res" id="ibr${i}"></div></div><span class="val" id="ibv${i}"></span></div>`).join('') +
    `<div class="dim small mt4">■ <span class="y">MATCHED</span> ■ <span class="g">RESIDUAL UP</span> ■ <span class="r">RESIDUAL DN</span></div>`;
})();
function drawInv() {
  invRows.forEach((r, i) => {
    r.m = clamp(r.m + rnd(-.03, .03), .05, .7); r.r = clamp(r.r + rnd(-.05, .05), -.3, .3);
    $('ibm' + i).style.width = (r.m * 100) + '%';
    const rr = $('ibr' + i); rr.style.width = (Math.abs(r.r) * 100) + '%'; rr.style.background = r.r >= 0 ? C.g : C.r;
    const v = Math.round(r.r * 900), vv = $('ibv' + i); vv.textContent = (v >= 0 ? '+' : '') + v; vv.style.color = v >= 0 ? C.g : C.r;
  });
}

/* ---------------- SIGMA (book vs model) ---------------- */
const N_SIG = 140;
const sig = MKTS.map(() => { const m = walk(N_SIG, .03, 0, .05), d = walk(N_SIG, .025, 0, .04); return { m, b: m.map((v, i) => v + d[i] * 2) }; });
function drawSigma() {
  const { x, w, h } = ctx($('cSigma'));
  const L = 30, Rr = 70, pw = w - L - Rr, rh = h / 4;
  MKTS.forEach((mk, k) => {
    const y0 = k * rh, s = sig[k], all = s.m.concat(s.b), mn = Math.min(...all) - .05, mx = Math.max(...all) + .05;
    const Y = v => y0 + 4 + (rh - 8) - (v - mn) / (mx - mn) * (rh - 8), sx = pw / (N_SIG - 1);
    x.strokeStyle = C.grid; x.beginPath(); x.moveTo(L, y0 + rh - .5); x.lineTo(L + pw, y0 + rh - .5); x.stroke();
    for (let i = 0; i < N_SIG; i++) {
      const d = s.b[i] - s.m[i]; x.strokeStyle = d >= 0 ? 'rgba(46,229,157,.45)' : 'rgba(240,67,75,.5)';
      x.lineWidth = sx + .3; x.beginPath(); x.moveTo(L + i * sx, Y(s.m[i])); x.lineTo(L + i * sx, Y(s.b[i])); x.stroke();
    }
    x.lineWidth = 1;
    plot(x, s.m, L, y0 + 4, pw, rh - 8, mn, mx, '#d6e1ee', 1);
    plot(x, s.b, L, y0 + 4, pw, rh - 8, mn, mx, [C.b, C.p, C.c, C.o][k], 1);
    x.fillStyle = C.dim; x.fillText(mk, 2, y0 + rh / 2 + 3);
    const d = s.b[N_SIG - 1] - s.m[N_SIG - 1];
    x.fillStyle = d >= 0 ? C.g : C.r; x.fillText((d >= 0 ? '+' : '') + (d * 10).toFixed(3), L + pw + 4, y0 + rh / 2 + 3);
    // IV-RV bar
    const bw = clamp(Math.abs(d) * 120, 3, 26); x.fillStyle = d >= 0 ? C.g : '#94a3b8';
    x.fillRect(w - 30, y0 + rh / 2 - 4, bw, 7);
  });
  x.fillStyle = C.dim; x.fillText('IV-RV', w - 32, 9);
}
function tickSigma() { sig.forEach(s => { const m = s.m[N_SIG - 1] * .95 + gauss() * .03; push(s.m, m, N_SIG); push(s.b, m + (s.b[N_SIG - 1] - s.m[N_SIG - 1]) * .97 + gauss() * .05, N_SIG); }); }

/* ---------------- KALMAN ---------------- */
const N_K = 150, K = { x: 0, P: .1, Q: .002, R: .012, truth: .3, obs: [], filt: [], band: [], innov: [], gain: [], out: 0 };
function kStep() {
  if (Math.random() < .008) K.truth += gauss() * .5;
  K.truth += gauss() * .02;
  const z = K.truth + gauss() * Math.sqrt(K.R);
  const Pp = K.P + K.Q, S_ = Pp + K.R, nu = z - K.x, nis = nu * nu / S_;
  const Qinf = nis > 9 ? .2 : 0; // inflate on outlier / regime shift
  if (nis > 9) K.out++;
  const Pp2 = Pp + Qinf, kg = Pp2 / (Pp2 + K.R);
  K.x += kg * nu; K.P = (1 - kg) * Pp2;
  push(K.obs, z, N_K); push(K.filt, K.x, N_K); push(K.band, Math.sqrt(K.P) * 2, N_K);
  push(K.innov, nu / Math.sqrt(S_), N_K); push(K.gain, kg, N_K);
}
for (let i = 0; i < N_K; i++) kStep();
function drawKalman() {
  // observations
  let { x, w, h } = ctx($('cKobs'));
  gridLines(x, w - 30, h, 10, 5);
  const all = K.obs.concat(K.filt.map((v, i) => v + K.band[i]), K.filt.map((v, i) => v - K.band[i])), mn = Math.min(...all), mx = Math.max(...all);
  const pw = w - 30, sx = pw / (N_K - 1), Y = v => h - 4 - (v - mn) / (mx - mn) * (h - 8);
  x.fillStyle = 'rgba(125,211,252,.12)'; x.beginPath();
  K.filt.forEach((v, i) => i ? x.lineTo(i * sx, Y(v + K.band[i])) : x.moveTo(0, Y(v + K.band[i])));
  for (let i = N_K - 1; i >= 0; i--) x.lineTo(i * sx, Y(K.filt[i] - K.band[i])); x.fill();
  K.obs.forEach((v, i) => { x.fillStyle = 'rgba(96,165,250,.6)'; x.fillRect(i * sx - 1, Y(v) - 1, 2, 2); });
  plot(x, K.filt, 0, 4, pw, h - 8, mn, mx, C.c, 1.6);
  const p = 1 / (1 + Math.exp(-K.x));
  x.fillStyle = '#0e7490'; x.fillRect(pw + 2, Y(K.x) - 6, 28, 12); x.fillStyle = '#fff'; x.fillText((p * 100).toFixed(1), pw + 4, Y(K.x) + 3);
  // innovations + ACF
  ({ x, w, h } = ctx($('cKinn')));
  const ih = h * .55; gridLines(x, w, ih, 10, 4);
  const isx = w / N_K;
  K.innov.forEach((v, i) => { const hh = clamp(v, -3, 3) / 3 * ih / 2; x.fillStyle = Math.abs(v) > 2 ? C.r : C.b; x.fillRect(i * isx, ih / 2 - Math.max(hh, 0), Math.max(1, isx - .5), Math.abs(hh)); });
  const m = K.innov.reduce((a, b) => a + b) / N_K, vr = K.innov.reduce((a, b) => a + (b - m) ** 2, 0) || 1;
  const ay = ih + 10, ah = h - ay - 2, bw = w / 14;
  x.fillStyle = C.dim; x.fillText('ACF · WHITE-NOISE CHECK', 2, ay - 1);
  for (let l = 1; l <= 14; l++) {
    let s = 0; for (let i = l; i < N_K; i++) s += (K.innov[i] - m) * (K.innov[i - l] - m);
    const ac = s / vr; x.fillStyle = Math.abs(ac) > .16 ? C.y : '#4b6a8a';
    x.fillRect((l - 1) * bw + 3, ay + ah / 2 - Math.max(ac, 0) * ah * 1.6, bw - 6, Math.max(1.5, Math.abs(ac) * ah * 1.6));
  }
  x.strokeStyle = '#2b3a4f'; x.beginPath(); x.moveTo(0, ay + ah / 2 + .5); x.lineTo(w, ay + ah / 2 + .5); x.stroke();
  // gain
  ({ x, w, h } = ctx($('cKgain')));
  gridLines(x, w, h, 10, 4);
  const gm = Math.max(...K.gain), gsx = w / (N_K - 1);
  const gg = x.createLinearGradient(0, 0, 0, h); gg.addColorStop(0, 'rgba(167,139,250,.5)'); gg.addColorStop(1, 'rgba(167,139,250,0)');
  x.fillStyle = gg; x.beginPath(); x.moveTo(0, h);
  K.gain.forEach((v, i) => x.lineTo(i * gsx, h - v / gm * (h - 6))); x.lineTo(w, h); x.fill();
  plot(x, K.gain, 0, 6, w, h - 6, 0, gm, C.p, 1.3);
  // histogram
  ({ x, w, h } = ctx($('cKhist')));
  const bins = new Array(20).fill(0); K.innov.forEach(v => { const b = Math.floor((clamp(v, -3.99, 3.99) + 4) / 8 * 20); bins[b]++; });
  const bm = Math.max(...bins), hb = w / 20;
  bins.forEach((b, i) => { x.fillStyle = '#2563eb'; x.fillRect(i * hb + 1, h - 10 - b / bm * (h - 16), hb - 2, b / bm * (h - 16)); });
  x.strokeStyle = C.y; x.lineWidth = 1.3; x.beginPath();
  for (let i = 0; i <= 80; i++) { const z = -4 + i / 10, pdf = Math.exp(-z * z / 2); const X = (z + 4) / 8 * w, Yv = h - 10 - pdf * (h - 16) * .95; i ? x.lineTo(X, Yv) : x.moveTo(X, Yv); }
  x.stroke(); x.fillStyle = C.dim; x.fillText('-4σ', 0, h - 1); x.fillText('+4σ', w - 22, h - 1);
  $('kP').textContent = (p * 100).toFixed(2) + '%';
  $('kNis').textContent = (K.innov.reduce((a, b) => a + b * b, 0) / N_K).toFixed(3);
  $('kOut').textContent = K.out;
}

/* ---------------- PHASE PORTRAIT ---------------- */
function drawPhase(t) {
  const { x, w, h } = ctx($('cPhase'));
  const cx = w / 2, cy = h / 2;
  x.strokeStyle = C.grid2;
  x.beginPath(); x.moveTo(0, cy + .5); x.lineTo(w, cy + .5); x.moveTo(cx + .5, 0); x.lineTo(cx + .5, h); x.stroke();
  const rot = Math.sin(t * .0004) * .08, L = Math.max(w, h);
  for (let i = -4; i <= 4; i++) {
    const a = rot + i * .07, dir = 1;
    x.strokeStyle = `rgba(251,191,36,${.6 - Math.abs(i) * .1})`; x.lineWidth = 1; x.setLineDash([5, 4]);
    x.lineDashOffset = -t * .02;
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * L * dir, cy + Math.sin(a) * L); x.stroke();
    x.strokeStyle = `rgba(200,210,225,${.35 - Math.abs(i) * .06})`;
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx - Math.cos(a) * L, cy - Math.sin(a) * L); x.stroke();
  }
  x.setLineDash([]);
  x.fillStyle = 'rgba(251,191,36,.05)'; x.beginPath(); x.moveTo(cx, cy);
  x.lineTo(w, cy + Math.tan(rot - .3) * cx); x.lineTo(w, cy + Math.tan(rot + .3) * cx); x.closePath(); x.fill();
  // assets
  const pts = [['BTC', -.55, -.08], ['ETH', -.25, .06], ['ETH', .3, .1], ['BTC', .82, .55]];
  pts.forEach(([n, px, py], i) => {
    const X = cx + (px + Math.sin(t * .0006 + i) * .03) * cx, Y = cy + (py + Math.cos(t * .0005 + i) * .03) * cy;
    x.fillStyle = i % 2 ? C.c : C.w; x.beginPath(); x.arc(X, Y, 2.4, 0, 7); x.fill();
    x.fillStyle = C.dim; x.fillText(n, X + 4, Y - 4);
  });
  x.fillStyle = C.dim; x.fillText('LONG UP', 6, 13); x.fillText('LONG DOWN', 6, h - 6);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, 2.5, 0, 7); x.fill();
}

/* ---------------- LOOPS ---------------- */
function tickData() {
  for (let i = 0; i < 2; i++) {
    push(osA, osA[osA.length - 1] * .98 + gauss() * .6, N_OSC);
    push(osB, osA[osA.length - 1] + gauss() * .8 - 1.2, N_OSC);
    push(osE, osE[osE.length - 1] * .88 + gauss() * 1.1, N_OSC);
  }
  S.edge = osE[osE.length - 1];
  S.fair = clamp(S.fair + gauss() * .01, .1, .9);
  tickCandle(); tickSigma(); kStep();
  askT += .25;
  drawOsc(); drawAsk(); drawCandles(); drawSigma(); drawKalman();
}
function tickSlow() { shiftHeat(); drawHeat(); drawBow(); drawInv(); header();
  $('bUp').textContent = fmt(Math.max(0, S.up * .52 - S.dn * .1)); $('bDn').textContent = fmt(Math.max(0, S.dn * .48 - S.up * .1)); $('bM').textContent = fmt(Math.min(S.up, S.dn) * .056); }
function frame(t) { drawTorus(t); drawPhase(t); requestAnimationFrame(frame); }

function drawAll() { drawOsc(); drawAsk(); drawCandles(); drawSigma(); drawKalman(); drawHeat(); drawBow(); }
for (let i = 0; i < 12; i++) addTrace();
for (let i = 0; i < 5; i++) newTrade(false);
document.fonts && document.fonts.ready.then(drawAll);
tickSlow(); drawAll();
setInterval(tickData, 500);
setInterval(tickSlow, 1000);
setInterval(() => addTrace(), 1500);
setTimeout(newTrade, 1500);
requestAnimationFrame(frame);
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { torusImg = null; drawAll(); }, 120); });
})();
