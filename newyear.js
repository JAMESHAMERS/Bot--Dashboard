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
  function seedGlitter() {
    glitter.length = 0; const n = mobile() ? 26 : 60;
    for (let i = 0; i < n; i++) glitter.push({ x: Math.random() * W, y: Math.random() * H, vy: rnd(.25, .8), vx: rnd(-.15, .15), s: rnd(1.2, 3), ph: Math.random() * 6, c: pick(GOLD) });
  }
  function star(px, py, s, a) {   // 4-point twinkle
    x.globalAlpha = a; x.beginPath();
    x.moveTo(px, py - s * 2); x.lineTo(px + s * .45, py - s * .45); x.lineTo(px + s * 2, py); x.lineTo(px + s * .45, py + s * .45);
    x.lineTo(px, py + s * 2); x.lineTo(px - s * .45, py + s * .45); x.lineTo(px - s * 2, py); x.lineTo(px - s * .45, py - s * .45); x.closePath(); x.fill();
  }

  let last = 0, raf = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 14) return; last = t;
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
      glitter.forEach(g => {
        g.y += g.vy; g.x += g.vx + Math.sin(t / 1400 + g.ph) * .15;
        if (g.y > H + 6) { g.y = -6; g.x = Math.random() * W; }
        x.fillStyle = g.c; star(g.x, g.y, g.s, .25 + .55 * Math.abs(Math.sin(t / 500 + g.ph)));
      });
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }

  /* ---------- intro moment (once per browser session) ---------- */
  function intro() {
    let seen = false; try { seen = sessionStorage.getItem('helix.ny.intro') === '1'; sessionStorage.setItem('helix.ny.intro', '1'); } catch { }
    if (seen) return;
    const el = document.createElement('div'); el.className = 'ny-intro'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="ny-i1">Happy New Year</div><div class="ny-i2">${YEAR}</div><div class="ny-i3">Chúc mừng năm mới</div>`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 5200);
    [0, 450, 900, 1500, 2100, 2700, 3400].forEach((d, i) => setTimeout(() => launch(i % 3 === 0 ? 2 : 1), d));
  }
  let ambient = 0;
  function scheduleAmbient() { clearTimeout(ambient); if (!on || reduce) return; ambient = setTimeout(() => { if (!document.hidden) launch(Math.random() < .3 ? 2 : 1); scheduleAmbient(); }, rnd(9000, 15000)); }

  // pháo hoa thêm khi có lệnh khớp lớn thật (≥ $1,000)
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
    if (on) { seedGlitter(); if (!reduce) { if (first) intro(); else launch(2); } }
    scheduleAmbient();
  }
  if (btn) btn.onclick = () => { on = !on; if (on) store('helix.ny.banner', '1'); apply(false); };
  const bx = document.getElementById('nyClose'); if (bx) bx.onclick = () => { store('helix.ny.banner', '0'); banner.hidden = true; };
  addEventListener('resize', () => on && seedGlitter());
  apply(true);
  if (!reduce) raf = requestAnimationFrame(frame);
  else { seedGlitter(); last = -99; frame(0); cancelAnimationFrame(raf); }   // chuyển động tối giản: chỉ vẽ kim tuyến tĩnh
})();
