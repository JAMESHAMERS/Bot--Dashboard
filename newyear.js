/* New Year 2027 effects — fireworks, glitter, shimmer banner. Toggle: nav button ✦ 2027 */
(() => {
  'use strict';
  const KEY = 'helix.ny', YEAR = 2027;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (k, v) => { try { v == null ? localStorage.getItem(k) : localStorage.setItem(k, v); return localStorage.getItem(k); } catch { return null; } };
  let on = store(KEY) !== '0';
  const root = document.documentElement, btn = document.getElementById('nyBtn'), banner = document.getElementById('nyBanner');

  /* ---------- canvas ---------- */
  const cv = document.createElement('canvas'); cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  const x = cv.getContext('2d'), DPR = Math.min(window.devicePixelRatio || 1, 2);
  let W = 0, H = 0;
  function size() { W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; x.setTransform(DPR, 0, 0, DPR, 0, 0); }
  size(); addEventListener('resize', size);

  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const GOLD = ['#ffd873', '#ffe9a8', '#f5b73b', '#fff6d6', '#ffffff'];
  const PALETTES = [GOLD, ['#ffd873', '#ff9fb8', '#ffffff'], ['#ffd873', '#9fd3ff', '#ffffff'], ['#ffe9a8', '#c9a2ff', '#ffffff']];
  const rockets = [], sparks = [], glitter = [];
  const mobile = () => W < 760;

  function launch(n = 1, pal) {
    for (let i = 0; i < n; i++) rockets.push({ x: rnd(.15, .85) * W, y: H + 8, vx: rnd(-.8, .8), vy: -rnd(mobile() ? 7.5 : 9, mobile() ? 10 : 12.5), pal: pal || pick(PALETTES), trail: [] });
  }
  function burst(cx, cy, pal) {
    const n = mobile() ? 70 : 120, ring = Math.random() < .35;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-.05, .05), sp = ring ? 4.2 + rnd(-.3, .3) : rnd(1.2, 5.6);
      sparks.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, decay: rnd(.009, .017), c: pick(pal), r: rnd(1, 2.2), tw: Math.random() * 6 });
    }
    for (let i = 0; i < 18; i++) sparks.push({ x: cx, y: cy, vx: rnd(-1, 1), vy: rnd(-1, 1), life: 1, decay: .03, c: '#fff6d6', r: 2.6, tw: 0 });
  }
  function seedGlitter() {   // tiny, faint, slow-drifting glitter dust
    glitter.length = 0; const n = mobile() ? 14 : 34;
    for (let i = 0; i < n; i++) glitter.push({ x: Math.random() * W, y: Math.random() * H, vy: rnd(.08, .28), vx: rnd(-.06, .06), s: rnd(.5, 1.1), ph: Math.random() * 6, c: pick(GOLD) });
  }

  /* ---------- glitter that follows the interface frame ---------- */
  let edges = [], edgesAt = 0;
  function readEdges() {   // edges of panels currently in the viewport
    edges = [];
    document.querySelectorAll('.card, .nav, .mbar, .nyb').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 20 || r.bottom < 0 || r.top > H) return;
      edges.push({ x1: r.left, y1: r.top, x2: r.right, y2: r.top, len: r.width });
      edges.push({ x1: r.left, y1: r.bottom, x2: r.right, y2: r.bottom, len: r.width });
      edges.push({ x1: r.left, y1: r.top, x2: r.left, y2: r.bottom, len: r.height });
      edges.push({ x1: r.right, y1: r.top, x2: r.right, y2: r.bottom, len: r.height });
    });
    edgesAt = performance.now();
  }
  const pickEdge = () => { let tot = 0; edges.forEach(e => tot += e.len); let r = Math.random() * tot; for (const e of edges) { if ((r -= e.len) <= 0) return e; } return edges[0]; };
  const runners = [], glints = [];
  function spawnRunner() {
    if (!edges.length) return; const e = pickEdge(), dir = Math.random() < .5 ? 1 : -1;
    runners.push({ e, p: dir > 0 ? 0 : 1, dir, v: rnd(.18, .34) / Math.max(e.len, 1), tail: rnd(50, 110), c: pick(['255,216,115', '255,233,168', '255,246,214']) });
  }
  function spawnGlint() {
    if (!edges.length) return; const e = pickEdge(), t = Math.random() < .35 ? (Math.random() < .5 ? 0 : 1) : Math.random();
    glints.push({ x: e.x1 + (e.x2 - e.x1) * t, y: e.y1 + (e.y2 - e.y1) * t, age: 0, life: rnd(700, 1200), s: rnd(2.8, 5), rot: Math.random() < .5 ? 0 : Math.PI / 4 });
  }
  function drawGlint(g) {   // lens-flare glint: soft halo + 4 thin rays
    const k = g.age / g.life, a = Math.sin(Math.PI * k), s = g.s * (.6 + .6 * a);
    const grd = x.createRadialGradient(g.x, g.y, 0, g.x, g.y, s * 4);
    grd.addColorStop(0, `rgba(255,240,200,${.55 * a})`); grd.addColorStop(1, 'rgba(255,216,115,0)');
    x.globalAlpha = 1; x.fillStyle = grd; x.beginPath(); x.arc(g.x, g.y, s * 4, 0, 7); x.fill();
    x.save(); x.translate(g.x, g.y); x.rotate(g.rot); x.strokeStyle = `rgba(255,246,214,${.9 * a})`; x.lineWidth = .9;
    x.beginPath(); x.moveTo(-s * 3.2, 0); x.lineTo(s * 3.2, 0); x.moveTo(0, -s * 3.2); x.lineTo(0, s * 3.2); x.stroke();
    x.restore(); x.fillStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.arc(g.x, g.y, .9 + a * .6, 0, 7); x.fill();
  }
  function drawRunner(r, dt) {
    r.p += r.v * dt * r.dir; if (r.p < 0 || r.p > 1) return false;
    const e = r.e, px = e.x1 + (e.x2 - e.x1) * r.p, py = e.y1 + (e.y2 - e.y1) * r.p;
    const ux = (e.x2 - e.x1) / e.len, uy = (e.y2 - e.y1) / e.len, tx = px - ux * r.tail * r.dir, ty = py - uy * r.tail * r.dir;
    const fade = Math.min(1, Math.min(r.p, 1 - r.p) * 8);
    const grd = x.createLinearGradient(tx, ty, px, py); grd.addColorStop(0, `rgba(${r.c},0)`); grd.addColorStop(1, `rgba(${r.c},${.85 * fade})`);
    x.globalAlpha = 1; x.strokeStyle = grd; x.lineWidth = 1.4; x.beginPath(); x.moveTo(tx, ty); x.lineTo(px, py); x.stroke();
    x.fillStyle = `rgba(255,250,235,${fade})`; x.beginPath(); x.arc(px, py, 1.5, 0, 7); x.fill();
    return true;
  }
  let nextRunner = 0, nextGlint = 0;
  function star(px, py, s, a) {   // 4-point twinkle
    x.globalAlpha = a; x.beginPath();
    x.moveTo(px, py - s * 2); x.lineTo(px + s * .45, py - s * .45); x.lineTo(px + s * 2, py); x.lineTo(px + s * .45, py + s * .45);
    x.lineTo(px, py + s * 2); x.lineTo(px - s * .45, py + s * .45); x.lineTo(px - s * 2, py); x.lineTo(px - s * .45, py - s * .45); x.closePath(); x.fill();
  }

  let last = 0, raf = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 14) return; const dt = Math.min(50, t - last); last = t;
    x.clearRect(0, 0, W, H);
    if (!on && !rockets.length && !sparks.length) return;
    x.globalCompositeOperation = 'lighter';
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.trail.push([r.x, r.y]); if (r.trail.length > 10) r.trail.shift();
      r.x += r.vx; r.y += r.vy; r.vy += .14;
      x.strokeStyle = 'rgba(255,225,150,.55)'; x.lineWidth = 1.6; x.beginPath();
      r.trail.forEach(([a, b], j) => j ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke();
      if (r.vy > -1.2) { burst(r.x, r.y, r.pal); rockets.splice(i, 1); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p.x += p.vx; p.y += p.vy; p.vy += .045; p.vx *= .984; p.vy *= .984; p.life -= p.decay;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      const tw = .65 + .35 * Math.sin(t / 60 + p.tw);
      x.globalAlpha = Math.max(0, p.life) * tw; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
    }
    if (on) {
      if (t - edgesAt > 1500) readEdges();
      const busy = document.hidden ? 0 : 1, dense = mobile() ? .5 : 1;
      if (busy && t > nextRunner) { spawnRunner(); nextRunner = t + rnd(380, 900) / dense; }
      if (busy && t > nextGlint) { spawnGlint(); nextGlint = t + rnd(160, 420) / dense; }
      for (let i = runners.length - 1; i >= 0; i--) if (!drawRunner(runners[i], dt)) runners.splice(i, 1);
      for (let i = glints.length - 1; i >= 0; i--) { const g = glints[i]; g.age += dt; if (g.age >= g.life) { glints.splice(i, 1); continue; } drawGlint(g); }
      glitter.forEach(g => {
        g.y += g.vy; g.x += g.vx + Math.sin(t / 2200 + g.ph) * .08;
        if (g.y > H + 4) { g.y = -4; g.x = Math.random() * W; }
        x.fillStyle = g.c; star(g.x, g.y, g.s, .15 + .45 * Math.abs(Math.sin(t / 700 + g.ph)));
      });
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }

  /* ---------- intro moment (once per browser session) ---------- */
  function intro() {
    let seen = false; try { seen = sessionStorage.getItem('helix.ny.intro') === '1'; sessionStorage.setItem('helix.ny.intro', '1'); } catch { }
    if (seen) return;
    const el = document.createElement('div'); el.className = 'ny-intro'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="ny-i1">Happy New Year</div><div class="ny-i2">${YEAR}</div><div class="ny-i3">Wishing you a prosperous year</div>`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 5200);
    [0, 450, 900, 1500, 2100, 2700, 3400].forEach((d, i) => setTimeout(() => launch(i % 3 === 0 ? 2 : 1), d));
  }
  let ambient = 0;
  function scheduleAmbient() { clearTimeout(ambient); if (!on || reduce) return; ambient = setTimeout(() => { if (!document.hidden) launch(Math.random() < .3 ? 2 : 1); scheduleAmbient(); }, rnd(9000, 15000)); }

  // extra firework on large real fills (≥ $1,000)
  let lastBlock = 0;
  addEventListener('helix:block', ev => {
    if (!on || reduce || Date.now() - lastBlock < 2500) return; lastBlock = Date.now();
    const up = ev.detail && ev.detail.o === 'UP';
    launch(1, up ? ['#ffd873', '#16c784', '#ffffff'] : ['#ffd873', '#ea3943', '#ffffff']);
  });

  function apply(first) {
    root.classList.toggle('ny', on); if (btn) btn.setAttribute('aria-pressed', String(on));
    if (banner) banner.hidden = !on || store('helix.ny.banner') === '0';
    store(KEY, on ? '1' : '0');
    if (on) { seedGlitter(); readEdges(); if (!reduce) { if (first) intro(); else launch(2); } }
    scheduleAmbient();
  }
  if (btn) btn.onclick = () => { on = !on; if (on) store('helix.ny.banner', '1'); apply(false); };
  const bx = document.getElementById('nyClose'); if (bx) bx.onclick = () => { store('helix.ny.banner', '0'); banner.hidden = true; };
  addEventListener('resize', () => { if (on) { seedGlitter(); readEdges(); } });
  addEventListener('scroll', () => { if (on) readEdges(); }, { passive: true });
  apply(true);
  if (!reduce) raf = requestAnimationFrame(frame);
  else { seedGlitter(); last = -99; frame(0); cancelAnimationFrame(raf); }   // reduced motion: draw static glitter only
})();
