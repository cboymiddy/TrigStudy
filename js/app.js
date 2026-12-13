/* Trig Blast — game + study app. Plain JS, no build step, works offline on GitHub Pages. */
(() => {
  'use strict';
  const T = window.Trig;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rand = (n) => Math.floor(Math.random() * n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmtTime = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const secs = (ms) => (ms / 1000).toFixed(1) + 's';
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  const DEBUG = /[?&]debug\b/.test(location.search);
  let UID = 0;
  const withUid = (p) => Object.assign({}, p, { uid: ++UID });

  const CAT_COLORS = { sin: ['#4fd6ff', '#1898d6', '#bff1ff'], cos: ['#5ef09a', '#1fa95a', '#d4ffe5'], tan: ['#ffb54f', '#f0700f', '#fff0cc'], conv: ['#c58cff', '#8a3dff', '#f0deff'] };
  const CAT_LABEL = { sin: 'sin', cos: 'cos', tan: 'tan', conv: '° ↔ rad' };

  // =====================================================================
  // Storage
  // =====================================================================
  const KEY = 'trigblast.v1';
  const defaults = () => ({
    xp: 0, items: {},
    best: { arcade: 0, speed: 0, speedTimeline: null, topics: {} },
    speedHistory: [],
    streak: { count: 0, last: null },
    daily: { date: null, count: 0 },
    badges: {},
    catStreak: { tan: 0, q34: 0, conv: 0 },
    settings: { sound: true, theme: 'neon' },
    totals: { answered: 0, correct: 0, games: 0 },
  });
  function load() {
    const d = defaults();
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s) for (const k in d) if (k in s) {
        d[k] = d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) ? Object.assign(d[k], s[k]) : s[k];
      }
    } catch (e) { /* corrupt storage: start fresh */ }
    return d;
  }
  let DB = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* private mode */ } };

  const dayStr = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayStr(d); };
  function touchDay() {
    const t = dayStr();
    if (DB.daily.date !== t) DB.daily = { date: t, count: 0 };
    if (DB.streak.last !== t) {
      DB.streak.count = DB.streak.last === yesterday() ? DB.streak.count + 1 : 1;
      DB.streak.last = t;
      if (DB.streak.count >= 3) award('streak3');
      if (DB.streak.count >= 7) award('streak7');
    }
  }
  const currentStreak = () => (DB.streak.last === dayStr() || DB.streak.last === yesterday() ? DB.streak.count : 0);
  const DAILY_GOAL = 40;

  function levelInfo(xp) {
    let L = 1, need = 100;
    while (xp >= need) { xp -= need; L++; need = 100 + (L - 1) * 60; }
    return { L, into: xp, need };
  }

  // =====================================================================
  // Badges & themes
  // =====================================================================
  const BADGES = [
    { id: 'first', icon: '💥', name: 'First Blast', desc: 'Finish a Blast game' },
    { id: 'combo10', icon: '🔗', name: 'Chain 10', desc: '10-answer combo' },
    { id: 'combo25', icon: '⛓️', name: 'Chain 25', desc: '25-answer combo' },
    { id: 'fever', icon: '🌈', name: 'Fever!', desc: 'Trigger Fever mode' },
    { id: 'tan15', icon: '📐', name: 'Tan Tamer', desc: '15 tangents right in a row' },
    { id: 'conv15', icon: '🔄', name: 'Converter', desc: '15 conversions right in a row' },
    { id: 'q3420', icon: '🌗', name: 'Dark Side', desc: '20 Q III/IV right in a row' },
    { id: 'speed40', icon: '⏱️', name: 'Speedster', desc: '40+ on Speed Test' },
    { id: 'speed60', icon: '⚡', name: 'Lightning', desc: '60+ on Speed Test' },
    { id: 'speed80', icon: '🏆', name: 'Full Sheet', desc: '80+ on Speed Test' },
    { id: 'perfect', icon: '🎯', name: 'Bullseye', desc: 'Perfect Focus Drill' },
    { id: 'blast20k', icon: '🚀', name: 'Rocket', desc: '20,000 in Blast' },
    { id: 'streak3', icon: '🔥', name: 'On Fire', desc: '3-day streak' },
    { id: 'streak7', icon: '🌋', name: 'Unstoppable', desc: '7-day streak' },
    { id: 'lvl5', icon: '⭐', name: 'Rising Star', desc: 'Reach level 5' },
  ];
  const THEMES = [
    { id: 'neon', name: 'Neon', lvl: 1, sw: 'linear-gradient(135deg,#ff3df2,#3df2ff)' },
    { id: 'sunset', name: 'Sunset', lvl: 3, sw: 'linear-gradient(135deg,#ff8a3d,#7a1f3d)' },
    { id: 'ocean', name: 'Ocean', lvl: 5, sw: 'linear-gradient(135deg,#2ff3c9,#065a73)' },
    { id: 'candy', name: 'Candy', lvl: 7, sw: 'linear-gradient(135deg,#ffe14d,#d24b9b)' },
    { id: 'galaxy', name: 'Galaxy', lvl: 10, sw: 'linear-gradient(135deg,#9d6bff,#05030f)' },
    { id: 'gold', name: 'Gold Rush', lvl: 14, sw: 'linear-gradient(135deg,#ffcc33,#4a3708)' },
  ];
  function applyTheme() {
    document.body.className = document.body.className.replace(/theme-\w+/g, '').trim() + ' theme-' + DB.settings.theme;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--bg1').trim() || '#140d33';
  }
  let pendingBadges = [];
  function award(id) {
    if (DB.badges[id]) return;
    DB.badges[id] = Date.now();
    const b = BADGES.find((x) => x.id === id);
    if (b) { pendingBadges.push(b); toast(`${b.icon} Badge unlocked: <b>${b.name}</b>`); Sound.level(); }
  }
  function toast(html) {
    const el = document.createElement('div');
    el.className = 'toast'; el.innerHTML = html;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), 3100);
  }

  // =====================================================================
  // Sound (synthesized, no files) + haptics
  // =====================================================================
  const Sound = {
    ctx: null,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ }
    },
    tone(f, dur = 0.12, type = 'sine', vol = 0.15, slide = 0, delay = 0) {
      if (!DB.settings.sound || !this.ctx) return;
      const c = this.ctx, t = c.currentTime + delay;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + dur + 0.03);
    },
    click() { this.tone(820, 0.035, 'square', 0.025); },
    correct(combo) {
      const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
      const f = 392 * Math.pow(2, scale[Math.min(combo, scale.length - 1)] / 12);
      this.tone(f, 0.13, 'triangle', 0.2); this.tone(f * 2, 0.12, 'sine', 0.06, 0, 0.04);
    },
    wrong() { this.tone(200, 0.28, 'sawtooth', 0.1, 80); },
    blast() { this.tone(160, 0.2, 'square', 0.06, 50); },
    level() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.15, 0, i * 0.08)); },
    tick() { this.tone(1300, 0.04, 'sine', 0.06); },
    go() { this.tone(660, 0.1, 'triangle', 0.15); this.tone(990, 0.2, 'triangle', 0.15, 0, 0.1); },
    over() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, 0, i * 0.13)); },
    power() { this.tone(500, 0.3, 'sine', 0.15, 1500); },
  };
  const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* unsupported */ } };

  // =====================================================================
  // Particles + floaters
  // =====================================================================
  const FX = {
    cv: null, cx: null, parts: [], running: false, dpr: 1,
    init() { this.cv = $('#fx'); this.cx = this.cv.getContext('2d'); this.resize(); addEventListener('resize', () => this.resize()); },
    resize() { this.dpr = Math.min(2, devicePixelRatio || 1); this.cv.width = innerWidth * this.dpr; this.cv.height = innerHeight * this.dpr; },
    burst(x, y, colors, n = 26, power = 1) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = (2 + Math.random() * 6) * power;
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3 * power, life: 1, decay: 0.012 + Math.random() * 0.02, s: 5 + Math.random() * 8, c: colors[rand(colors.length)], r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4 });
      }
      if (!this.running) { this.running = true; requestAnimationFrame(() => this.loop()); }
    },
    burstEl(el, colors, n, power) { if (!el) return; const r = el.getBoundingClientRect(); this.burst(r.left + r.width / 2, r.top + r.height / 2, colors, n, power); },
    loop() {
      const { cx, dpr } = this;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, innerWidth, innerHeight);
      this.parts = this.parts.filter((p) => p.life > 0);
      for (const p of this.parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.vx *= 0.985; p.r += p.vr; p.life -= p.decay;
        cx.save(); cx.globalAlpha = Math.max(0, p.life); cx.translate(p.x, p.y); cx.rotate(p.r);
        cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s);
        cx.restore();
      }
      if (this.parts.length) requestAnimationFrame(() => this.loop());
      else { this.running = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
    },
  };
  function floater(x, y, html, cls = '') {
    const el = document.createElement('div');
    el.className = 'floater ' + cls; el.innerHTML = html;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }
  function floaterEl(el, html, cls) { if (!el) return; const r = el.getBoundingClientRect(); floater(r.left + r.width / 2, r.top + r.height / 2, html, cls); }
  function banner(html) {
    const b = $('#banner'); b.innerHTML = html;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  // =====================================================================
  // Problem selection (adaptive, weighted toward her focus areas)
  // =====================================================================
  const ALL = T.allProblems();
  function itemStats(id) { return DB.items[id]; }
  function weakness(p) {
    const s = itemStats(p.id);
    if (!s || !s.n) return null;
    const acc = (s.c + 1) / (s.n + 2);
    return 3 * (1 - acc) + clamp((s.t - 3000) / 2500, 0, 2) + (s.st === 0 ? 0.5 : 0);
  }
  function weight(p) {
    const tg = T.tags(p);
    let w = 1;
    if (tg.tan) w *= 2.2;
    if (tg.hardConv) w *= 2.4; else if (tg.conv) w *= 0.7;
    if (tg.q34) w *= 1.8;
    if (p.deg === 0 || p.deg === 360) w *= 0.6;
    const s = itemStats(p.id);
    if (!s) w *= 1.4;
    else {
      w *= 1 + weakness(p);
      if (s.st >= 4 && s.t < 2600) w *= 0.45;
    }
    return w;
  }
  function pickWeighted(pool, recent = []) {
    let tot = 0;
    const ws = pool.map((p) => { const w = recent.includes(p.id) ? 0 : weight(p); tot += w; return w; });
    if (tot <= 0) return pool[rand(pool.length)];
    let r = Math.random() * tot;
    for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }

  /** Realistic test deck: 80 cells, same mix as the real sheet. */
  function speedDeck() {
    const out = [];
    const angles = (count) => { const a = []; while (a.length < count) a.push(...shuffle(T.ANGLES.slice())); return a.slice(0, count); };
    const fmt = () => (Math.random() < 0.5 ? 'deg' : 'rad');
    for (const [fn, n] of [['sin', 20], ['cos', 20], ['tan', 15]]) angles(n).forEach((deg) => out.push(T.makeProblem('trig', deg, fn, fmt())));
    angles(25).forEach((deg) => out.push(T.makeProblem(Math.random() < 0.5 ? 'd2r' : 'r2d', deg)));
    shuffle(out);
    for (let i = 1; i < out.length; i++) if (out[i].id === out[i - 1].id) { const j = (i + 7) % out.length; [out[i], out[j]] = [out[j], out[i]]; }
    return out.map(withUid);
  }

  const FOCI = [
    { id: 'tan', icon: '📐', name: 'Tangent', desc: 'All tan values, incl. undefined', filter: (p) => p.fn === 'tan' },
    { id: 'conv', icon: '🔄', name: 'Conversions', desc: '° ↔ radians, tricky angles first', filter: (p) => p.kind !== 'trig' },
    { id: 'q34', icon: '🌗', name: 'Quadrants III & IV', desc: 'Angles between 180° and 360°', filter: (p) => p.deg > 180 && p.deg < 360 },
    { id: 'weak', icon: '🧠', name: 'My weak spots', desc: 'Auto-picked from your history', filter: null },
    { id: 'all', icon: '🎲', name: 'Everything', desc: 'Full test mix', filter: () => true },
  ];
  function focusPool(ids) {
    const set = new Map();
    for (const id of ids) {
      const f = FOCI.find((x) => x.id === id);
      if (!f) continue;
      let list;
      if (f.id === 'weak') {
        list = ALL.filter((p) => weakness(p) !== null).sort((a, b) => weakness(b) - weakness(a)).slice(0, 24);
        if (list.length < 6) list = ALL.filter((p) => T.tags(p).tan || T.tags(p).hardConv || T.tags(p).q34);
      } else list = ALL.filter(f.filter);
      list.forEach((p) => set.set(p.id, p));
    }
    return [...set.values()];
  }
  function drillDeck(pool, n = 20) {
    const out = [], recent = [];
    for (let i = 0; i < n; i++) {
      const p = pickWeighted(pool, recent.slice(-Math.min(6, Math.floor(pool.length / 2))));
      out.push(withUid(p)); recent.push(p.id);
    }
    return out;
  }

  // ---------- Topic sections: memorize one problem type at a time ----------
  const TOPICS = [
    { id: 'sin', label: 'sin', name: 'Sine', sub: 'exact values of sin', tile: 'values', grad: 'linear-gradient(160deg,#4fd6ff,#1898d6)', filter: (p) => p.fn === 'sin', ids: (d) => [`sin|${d}|deg`, `sin|${d}|rad`] },
    { id: 'cos', label: 'cos', name: 'Cosine', sub: 'exact values of cos', tile: 'values', grad: 'linear-gradient(160deg,#5ef09a,#1fa95a)', filter: (p) => p.fn === 'cos', ids: (d) => [`cos|${d}|deg`, `cos|${d}|rad`] },
    { id: 'tan', label: 'tan', name: 'Tangent', sub: 'exact values of tan', tile: 'values', grad: 'linear-gradient(160deg,#ffb54f,#f0700f)', filter: (p) => p.fn === 'tan', ids: (d) => [`tan|${d}|deg`, `tan|${d}|rad`] },
    { id: 'angles', label: 'Angles', name: 'Angles', sub: 'degrees → radians', tile: '° → rad', grad: 'linear-gradient(160deg,#c58cff,#8a3dff)', filter: (p) => p.kind === 'd2r', ids: (d) => [`d2r|${d}`] },
    { id: 'degrees', label: 'Degrees', name: 'Degrees', sub: 'radians → degrees', tile: 'rad → °', grad: 'linear-gradient(160deg,#ff8ad8,#c42d9e)', filter: (p) => p.kind === 'r2d', ids: (d) => [`r2d|${d}`] },
  ];
  const topicById = (id) => TOPICS.find((t) => t.id === id);
  const topicPool = (id) => ALL.filter(topicById(id).filter);
  /** All 17 angles in order around the circle (0° → 360°) for one topic */
  function orderedDeck(id) {
    return T.ANGLES.map((deg) => withUid(
      id === 'angles' ? T.makeProblem('d2r', deg)
        : id === 'degrees' ? T.makeProblem('r2d', deg)
          : T.makeProblem('trig', deg, id, Math.random() < 0.5 ? 'deg' : 'rad')));
  }
  function topicProgress(t) {
    let solid = 0, seen = 0;
    T.ANGLES.forEach((d) => { const m = masteryValue(agg(t.ids(d))); if (m !== null) { seen++; if (m >= 0.85) solid++; } });
    return { solid, seen, total: T.ANGLES.length };
  }

  // =====================================================================
  // Recording answers
  // =====================================================================
  function record(p, correct, ms) {
    touchDay();
    const s = DB.items[p.id] || (DB.items[p.id] = { n: 0, c: 0, t: 0, st: 0 });
    const capped = Math.min(ms, 15000);
    s.n++; if (correct) s.c++;
    s.t = s.n === 1 ? capped : Math.round(s.t * 0.6 + capped * 0.4);
    s.st = correct ? s.st + 1 : 0;
    s.last = Date.now();
    DB.totals.answered++;
    if (correct) { DB.totals.correct++; DB.daily.count++; }
    const tg = T.tags(p);
    const bump = (k, on, badge, need) => { if (!on) return; DB.catStreak[k] = correct ? DB.catStreak[k] + 1 : 0; if (DB.catStreak[k] >= need) award(badge); };
    bump('tan', tg.tan, 'tan15', 15);
    bump('conv', tg.conv, 'conv15', 15);
    bump('q34', tg.q34, 'q3420', 20);
  }
  function addXP(n) {
    const before = levelInfo(DB.xp).L;
    DB.xp += n;
    const after = levelInfo(DB.xp).L;
    if (after >= 5) award('lvl5');
    return after > before ? after : 0;
  }

  // =====================================================================
  // Screens
  // =====================================================================
  function show(id) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    if (id === 'home') renderHome();
    if (id === 'drillSetup') renderFoci();
    if (id === 'learn') renderLearn();
    if (id === 'progress') renderProgress();
    if (id === 'topic') renderTopic();
    const scr = $('#' + id); if (scr) scr.scrollTop = 0;
  }

  function renderHome() {
    const li = levelInfo(DB.xp);
    $('#hLevel').textContent = li.L;
    $('#hXp').style.width = pct(li.into, li.need) + '%';
    $('#hStreak').textContent = '🔥 ' + currentStreak();
    $('#soundBtn').textContent = DB.settings.sound ? '🔊' : '🔇';
    const today = DB.daily.date === dayStr() ? DB.daily.count : 0;
    $('#goalText').innerHTML = `${today} / ${DAILY_GOAL} correct ${today >= DAILY_GOAL ? '✅' : ''}`;
    $('#goalRing').style.strokeDashoffset = 113.1 * (1 - clamp(today / DAILY_GOAL, 0, 1));
    $('#bestArcade').textContent = DB.best.arcade ? 'BEST ' + DB.best.arcade.toLocaleString() : '';
    $('#bestSpeed').textContent = DB.best.speed ? 'BEST ' + DB.best.speed : '';
    $('#topicTiles').innerHTML = TOPICS.map((t) => {
      const pr = topicProgress(t);
      return `<button class="ttile" data-topic="${t.id}" style="background:${t.grad}"><b>${t.label}</b><small>${t.tile}</small>
        <span class="tbar"><i style="width:${pct(pr.solid, pr.total)}%"></i></span><em>${pr.solid}/${pr.total}</em></button>`;
    }).join('');
  }

  // =====================================================================
  // Unit circle SVG
  // =====================================================================
  function ucSVG(deg, opts = {}) {
    const q = T.quadrant(deg);
    const rad = (deg * Math.PI) / 180, x = Math.cos(rad), y = -Math.sin(rad);
    let wedge = '';
    if (q) {
      const a0 = (q - 1) * 90 * Math.PI / 180, a1 = q * 90 * Math.PI / 180;
      wedge = `<path class="wedge" d="M0 0 L${Math.cos(a0)} ${-Math.sin(a0)} A1 1 0 0 0 ${Math.cos(a1)} ${-Math.sin(a1)} Z"/>`;
    }
    const large = deg > 180 ? 1 : 0, ar = 0.22;
    const arc = deg > 0 && deg < 360 ? `<path class="arc" d="M${ar} 0 A${ar} ${ar} 0 ${large} 0 ${ar * Math.cos(rad)} ${-ar * Math.sin(rad)}"/>` : (deg === 360 ? `<circle class="arc" r="${ar}"/>` : '');
    // ASTC letters sit 14° off the x-axis so no standard-angle ray ever crosses them
    const L = [['A', 14, 1], ['S', 166, 2], ['T', 194, 3], ['C', 346, 4]]
      .map(([t, a, qq]) => { const r = a * Math.PI / 180; return `<text class="ql ${qq === q ? 'on' : ''}" x="${(0.7 * Math.cos(r)).toFixed(3)}" y="${(-0.7 * Math.sin(r)).toFixed(3)}">${t}</text>`; }).join('');
    return `<svg class="uc" viewBox="-1.3 -1.3 2.6 2.6">
      ${wedge}<line class="axis" x1="-1.25" y1="0" x2="1.25" y2="0"/><line class="axis" x1="0" y1="-1.25" x2="0" y2="1.25"/>
      <circle class="circ" r="1"/>${L}${arc}
      <line class="ray" x1="0" y1="0" x2="${x}" y2="${y}"/><circle class="dot" cx="${x}" cy="${y}" r="0.07"/>
      ${opts.extra || ''}</svg>`;
  }

  // =====================================================================
  // Explanation sheet
  // =====================================================================
  let sheetClose = null;
  function openExplain(p, given, onClose, note) {
    const e = T.explain(p);
    const yours = given !== undefined && given !== null
      ? `<div class="you">${given === 'skip' ? 'You skipped it' : 'You answered: ' + inputHTML(p, given)}</div>` : '';
    $('#sheet').innerHTML = `
      <h3>${T.promptHTML(p)} <span class="eq">= ${T.answerHTML(p)}</span></h3>
      ${yours}${note ? `<div class="note">${note}</div>` : ''}
      <div class="mini-uc">${ucSVG(p.deg)}</div>
      <ol>${e.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      <button class="cta" id="sheetOk">Got it</button>`;
    $('#sheetBg').classList.remove('hidden');
    sheetClose = onClose || null;
    $('#sheetOk').addEventListener('click', closeSheet);
  }
  function closeSheet() {
    $('#sheetBg').classList.add('hidden');
    const f = sheetClose; sheetClose = null;
    if (f) f();
  }
  function inputHTML(p, inp) {
    if (inp === 'skip') return 'skipped';
    if (p.kind === 'trig') return T.valueHTML(inp);
    if (p.kind === 'r2d') return inp + '°';
    const [n, d] = String(inp).split('/').map(Number);
    return T.radHTMLParts(n, d);
  }

  // =====================================================================
  // Answer pad
  // =====================================================================
  const MAGS = [['1/2', 'mag'], ['√2/2', 'mag'], ['√3/2', 'mag'], ['√3/3', 'mag'], ['1', 'mag'], ['√3', 'mag']];
  function padKind(p) { return p.kind === 'trig' ? 'value' : p.kind === 'd2r' ? 'rad' : 'deg'; }
  function renderPad(kind) {
    const pad = $('#pad');
    const skipLabel = G.mode === 'speed' ? 'Skip' : 'Show<br>me';
    pad.className = 'pad ' + kind;
    pad.dataset.kind = kind;
    let h = '';
    if (kind === 'value') {
      h += `<button class="key neg" data-k="neg">−<small>negative</small></button>`;
      MAGS.forEach(([m]) => { h += `<button class="key mag" data-k="${m}">${T.magHTML(m)}</button>`; });
      h += `<button class="key" data-k="0">0</button><button class="key small" data-k="undef">undef</button><button class="key util" data-k="skip">${skipLabel}</button>`;
    } else if (kind === 'rad') {
      for (const n of [1, 2, 3, 4, 5, 7, 11]) h += `<button class="key num" data-k="n${n}">${n === 1 ? '' : n}π</button>`;
      h += `<button class="key" data-k="n0">0</button>`;
      for (const d of [2, 3, 4, 6]) h += `<button class="key den" data-k="d${d}">/ ${d}</button>`;
      h += `<button class="key util" data-k="clr">⌫</button><button class="key ok span2" data-k="ok">✓</button><button class="key util" data-k="skip">${skipLabel}</button>`;
    } else {
      h += `<button class="key" data-k="7">7</button><button class="key" data-k="8">8</button><button class="key" data-k="9">9</button><button class="key util" data-k="del">⌫</button>
            <button class="key" data-k="4">4</button><button class="key" data-k="5">5</button><button class="key" data-k="6">6</button><button class="key util" data-k="skip">${skipLabel}</button>
            <button class="key" data-k="1">1</button><button class="key" data-k="2">2</button><button class="key" data-k="3">3</button><button class="key ok rspan2" data-k="ok">✓</button>
            <button class="key span3" data-k="0">0</button>`;
    }
    pad.innerHTML = h;
  }
  function syncPad() {
    const pad = $('#pad');
    const neg = pad.querySelector('.neg');
    if (neg) { neg.classList.toggle('armed', G.inp.neg); pad.classList.toggle('armed', G.inp.neg); }
    $$('.key.num', pad).forEach((k) => k.classList.toggle('sel', G.inp.num !== null && k.dataset.k === 'n' + G.inp.num));
    pad.classList.toggle('locked', !!G.locked);
  }
  function previewHTML() {
    const p = G.cur; if (!p) return '';
    const i = G.inp;
    if (p.kind === 'trig') return i.neg ? '= −?' : '';
    if (p.kind === 'd2r') return i.num === null ? '' : `= ${i.num === 1 ? '' : i.num}π / ?`;
    return i.digits ? `= ${i.digits}°` : '';
  }
  function resetInput() { G.inp = { neg: false, num: null, digits: '' }; }

  function onKey(k) {
    if (!G || G.over || G.paused || G.locked || !G.cur) return;
    Sound.click();
    const p = G.cur, i = G.inp;
    if (k === 'skip') return submit('skip');
    if (p.kind === 'trig') {
      if (k === 'neg') { i.neg = !i.neg; return refreshInput(); }
      if (k === '0' || k === 'undef') return submit(k);
      return submit((i.neg ? '-' : '') + k);
    }
    if (p.kind === 'd2r') {
      if (k === 'n0') return submit('0/1');
      if (k[0] === 'n') { i.num = +k.slice(1); return refreshInput(); }
      if (k === 'clr') { i.num = null; return refreshInput(); }
      if (k === 'ok') { if (i.num !== null) submit(i.num + '/1'); return; }
      if (k[0] === 'd') { if (i.num !== null) submit(i.num + '/' + k.slice(1)); return; }
      return;
    }
    // r2d (digits)
    if (k === 'del') { i.digits = i.digits.slice(0, -1); return refreshInput(); }
    if (k === 'ok') { if (i.digits) submit(i.digits); return; }
    if (/^\d$/.test(k)) {
      if (i.digits === '0') i.digits = '';
      i.digits += k;
      if (i.digits.length >= 3) return submit(i.digits);
      refreshInput();
    }
  }
  function refreshInput() {
    syncPad();
    const el = G.mode === 'arcade' ? G.els && G.cur && G.els.get(G.cur.uid) : $('#field .card');
    if (el) { const b = el.querySelector('.bin'); if (b) b.innerHTML = previewHTML(); }
  }

  // =====================================================================
  // Game core
  // =====================================================================
  let G = null;
  const BLOCK_H = 46, ACTIVE_H = 92, GAP = 6, PAD_BOTTOM = 8;

  function startGame(mode, opts = {}) {
    Sound.init();
    G = {
      mode, opts, over: false, paused: true, locked: false,
      clock: 0, last: 0, qStart: 0,
      score: 0, combo: 0, maxCombo: 0, correct: 0, wrong: 0, log: [],
      cur: null, inp: null, recent: [],
    };
    resetInput();
    document.body.classList.remove('fever');
    $('#field').className = 'field';
    $('#field').innerHTML = '';
    $('#fb').className = 'feedback'; $('#fb').innerHTML = '';
    $('#meterFill').style.width = '0%';
    $('.meter').classList.toggle('combo', mode === 'arcade');

    if (mode === 'arcade') {
      Object.assign(G, { stack: [], els: new Map(), level: 1, blasts: 0, spawnT: 0, interval: 6500, freezeUntil: 0, feverUntil: 0, power: { freeze: 1, bomb: 1 }, retry: [], spawns: 0, pool: opts.topic ? topicPool(opts.topic) : ALL });
      $('#fb').innerHTML = '<span class="muted">Answer the glowing block. Don\'t let the stack hit the dashed line!</span>';
    } else if (mode === 'speed') {
      Object.assign(G, { deck: speedDeck(), idx: 0, limit: 300000, timeline: [], ghost: DB.best.speedTimeline, sheet: [] });
      $('#fb').innerHTML = '<span class="muted">Same mix as the real test. Skipping is allowed — just like on paper.</span>';
    } else {
      const deck = opts.deck ? opts.deck.map(withUid) : opts.topic ? drillDeck(topicPool(opts.topic)) : drillDeck(focusPool(opts.foci || ['all']));
      Object.assign(G, { deck, idx: 0, streak: 0, firstTry: new Set(), retried: new Set() });
      $('#fb').innerHTML = '<span class="muted">No clock pressure — aim for under 3 seconds each.</span>';
    }
    show('play');
    if (mode === 'arcade') { for (let i = 0; i < 3; i++) spawn(true); layoutStack(); setCurrent(G.stack[0]); }
    else nextCard();
    renderHud();
    countdown(() => { G.paused = false; G.last = performance.now(); G.qStart = G.clock; requestAnimationFrame(tick); });
  }

  function countdown(done) {
    const ov = $('#overlay');
    ov.classList.remove('hidden');
    let n = 3;
    const step = () => {
      if (n > 0) { ov.innerHTML = `<div class="count">${n}</div>`; Sound.tick(); n--; setTimeout(step, 520); }
      else { ov.innerHTML = `<div class="count">GO!</div>`; Sound.go(); setTimeout(() => { ov.classList.add('hidden'); done(); }, 380); }
    };
    step();
  }

  function tick(t) {
    if (!G || G.over) return;
    const dt = Math.min(1000, t - G.last); G.last = t; // real time; tab-switches auto-pause
    if (!G.paused) {
      G.clock += dt;
      if (G.mode === 'arcade') arcadeTick(dt);
      else if (G.mode === 'speed') speedTick();
      else drillTick();
    }
    if (!G.over) requestAnimationFrame(tick);
  }

  function setCurrent(p) {
    G.cur = p || null;
    resetInput();
    if (p) {
      const kind = padKind(p);
      if ($('#pad').dataset.kind !== kind || $('#pad').dataset.mode !== G.mode) { renderPad(kind); $('#pad').dataset.mode = G.mode; }
      G.qStart = G.clock;
    }
    syncPad();
  }

  function submit(input) {
    const p = G.cur;
    const ms = G.clock - G.qStart;
    const skipped = input === 'skip';
    const res = skipped ? { correct: false } : T.check(p, input);
    G.log.push({ p, input, correct: res.correct, ms, note: res.note });
    if (!(G.mode === 'speed' && skipped)) record(p, res.correct, ms);
    if (res.correct) { G.correct++; G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); }
    else { if (!skipped || G.mode !== 'speed') G.wrong++; G.combo = 0; }
    if (G.combo === 10) award('combo10');
    if (G.combo === 25) award('combo25');
    if (G.mode === 'arcade') arcadeAnswer(p, input, res, ms);
    else if (G.mode === 'speed') speedAnswer(p, input, res, ms);
    else drillAnswer(p, input, res, ms);
    if (DB.daily.count === DAILY_GOAL && res.correct) toast('✅ Daily goal reached! Nice work.');
    save();
  }

  function feedback(p, input, res, ms, opts = {}) {
    const fb = $('#fb');
    if (res.correct) {
      fb.className = 'feedback good';
      fb.innerHTML = `<span class="fb-main">✓ ${opts.points ? '+' + opts.points + ' · ' : ''}${secs(ms)}${ms > 5000 ? ' <span class="fb-sub">Correct — now get it under 3s</span>' : ''}</span>`;
    } else {
      fb.className = 'feedback bad';
      const e = T.explain(p);
      fb.innerHTML = `<span class="fb-main">${T.promptHTML(p)} = <span class="ans">${T.answerHTML(p)}</span><span class="fb-sub">${res.note || e.short}</span></span>${opts.why === false ? '' : '<button class="why" id="whyBtn">Why?</button>'}`;
      const w = $('#whyBtn');
      if (w) w.addEventListener('click', () => { const wasPaused = G.paused; G.paused = true; openExplain(p, input, () => { if (G && !G.over && !wasPaused) { G.paused = false; G.last = performance.now(); } }, res.note); });
    }
  }

  // ---------------- Arcade: "Blast" ----------------
  function capacity() {
    const H = $('#field').clientHeight;
    const activeTop = H - PAD_BOTTOM - ACTIVE_H;
    return Math.max(2, Math.floor((activeTop - 4) / (BLOCK_H + GAP)) + 1);
  }
  function nextArcadeProblem() {
    const due = G.retry.findIndex((r) => r.due <= G.spawns);
    if (due >= 0) return withUid(G.retry.splice(due, 1)[0].p);
    const inStack = G.stack.map((b) => b.id);
    const p = pickWeighted(G.pool, G.recent.slice(-8).concat(inStack));
    G.recent.push(p.id);
    return withUid(p);
  }
  function spawn(silent) {
    if (G.stack.length >= capacity()) { if (!silent) gameOver('The stack hit the top!'); return; }
    G.spawns++;
    G.stack.push(nextArcadeProblem());
    if (!silent) layoutStack();
    if (G.stack.length === 1) setCurrent(G.stack[0]);
  }
  function layoutStack() {
    const field = $('#field');
    if (!field.querySelector('.dline')) field.insertAdjacentHTML('afterbegin', '<div class="dline"></div>');
    const H = field.clientHeight;
    const activeTop = H - PAD_BOTTOM - ACTIVE_H;
    G.stack.forEach((p, i) => {
      let el = G.els.get(p.uid);
      const top = i === 0 ? activeTop : activeTop - i * (BLOCK_H + GAP);
      if (!el) {
        el = document.createElement('div');
        el.className = 'block cat-' + T.category(p);
        el.innerHTML = `<span class="bp">${T.promptHTML(p)}</span><span class="bin"></span>`;
        el.style.transform = `translateY(-70px)`;
        field.appendChild(el);
        G.els.set(p.uid, el);
        void el.offsetWidth;
      }
      el.classList.toggle('active', i === 0);
      el.style.transform = `translateY(${top}px)`;
      el.style.setProperty('--t', `translateY(${top}px)`);
    });
    field.classList.toggle('danger', G.stack.length >= capacity() - 1);
  }
  function removeBlock(p, cls) {
    const el = G.els.get(p.uid);
    G.els.delete(p.uid);
    if (el) { el.classList.add(cls); setTimeout(() => el.remove(), 260); }
  }
  function arcadeTick(dt) {
    const frozen = G.clock < G.freezeUntil;
    $('#field').classList.toggle('frozen', frozen);
    if (G.feverUntil && G.clock > G.feverUntil) { G.feverUntil = 0; document.body.classList.remove('fever'); }
    if (!frozen && !G.locked) {
      G.spawnT += dt;
      if (G.spawnT >= G.interval) { G.spawnT = 0; spawn(); }
    }
    // meter = combo progress to fever (or fever time left)
    const m = G.feverUntil ? (G.feverUntil - G.clock) / 10000 : (G.combo % 12) / 12;
    $('#meterFill').style.width = clamp(m * 100, 0, 100) + '%';
    if ((G._hudT = (G._hudT || 0) + dt) > 200) { G._hudT = 0; renderHud(); }
  }
  function arcadeAnswer(p, input, res, ms) {
    const el = G.els.get(p.uid);
    if (res.correct) {
      const mult = Math.min(4, 1 + Math.floor(G.combo / 4) * 0.5) * (G.feverUntil ? 2 : 1);
      const speedBonus = Math.max(0, Math.round((4000 - ms) / 40));
      const pts = Math.round((100 + speedBonus) * mult);
      G.score += pts; G.blasts++;
      Sound.correct(G.combo); Sound.blast(); buzz(15);
      const col = CAT_COLORS[T.category(p)];
      FX.burstEl(el, col.concat(['#fff']), 22 + Math.min(30, G.combo * 2), 1 + Math.min(0.8, G.combo * 0.04));
      floaterEl(el, '+' + pts + (mult > 1 ? ` <small>×${mult}</small>` : ''), ms < 1500 ? 'big' : '');
      G.stack.shift(); removeBlock(p, 'blast');
      feedback(p, input, res, ms, { points: pts });
      if (G.combo > 0 && G.combo % 12 === 0) { G.feverUntil = G.clock + 10000; document.body.classList.add('fever'); banner('🌈 FEVER! <small>double points</small>'); Sound.power(); award('fever'); }
      if (G.combo > 0 && G.combo % 8 === 0) { const k = Math.random() < 0.5 ? 'freeze' : 'bomb'; if (G.power[k] < 3) { G.power[k]++; toast(k === 'freeze' ? '❄️ +1 Freeze' : '💣 +1 Bomb'); } }
      if (G.blasts % 8 === 0) {
        G.level++; G.interval = Math.max(2300, 6500 - (G.level - 1) * 480);
        banner(`LEVEL ${G.level}<small>blocks drop faster</small>`); Sound.level();
      }
      if (!G.stack.length) { G.score += 300; floater(innerWidth / 2, innerHeight * 0.35, 'CLEAR! +300', 'big'); spawn(); }
      layoutStack(); setCurrent(G.stack[0]);
    } else {
      G.locked = true;
      Sound.wrong(); buzz([30, 40, 30]);
      if (el) { el.classList.add('wrong'); el.querySelector('.bin').innerHTML = '= ' + T.answerHTML(p); }
      $('#field').classList.add('shake'); setTimeout(() => $('#field').classList.remove('shake'), 360);
      feedback(p, input, res, ms);
      G.retry.push({ p: T.fromId(p.id), due: G.spawns + 3 });
      syncPad();
      const g = G;
      const afterWrong = () => {
        if (G !== g || G.over) return;
        if (G.paused) return setTimeout(afterWrong, 250);
        G.stack.shift(); removeBlock(p, 'fizzle');
        G.locked = false;
        if (input !== 'skip') spawn(); // penalty block
        if (G.over) return;
        if (!G.stack.length) spawn();
        layoutStack(); setCurrent(G.stack[0]);
      };
      setTimeout(afterWrong, 1300);
    }
    renderHud();
  }
  function usePower(k) {
    if (!G || G.mode !== 'arcade' || G.paused || G.over || G.power[k] <= 0) return;
    G.power[k]--;
    Sound.power(); buzz(25);
    if (k === 'freeze') { G.freezeUntil = G.clock + 8000; banner('❄️ FREEZE<small>8 seconds</small>'); }
    else {
      // blast the 3 newest blocks (never the one you're answering)
      const victims = G.stack.length > 1 ? G.stack.splice(Math.max(1, G.stack.length - 3)) : [];
      victims.forEach((p) => { FX.burstEl(G.els.get(p.uid), ['#fff', '#ffd23f', '#ff4d6d'], 30, 1.3); removeBlock(p, 'blast'); G.score += 50; });
      banner('💣 BOOM!');
      layoutStack();
    }
    renderHud();
  }

  // ---------------- Speed test ----------------
  function nextCard() {
    let p;
    if (G.mode === 'speed') {
      if (G.idx >= G.deck.length) { G.deck = G.deck.concat(speedDeck()); }
      p = G.deck[G.idx];
    } else {
      if (G.idx >= G.deck.length) return finish();
      p = G.deck[G.idx];
    }
    setCurrent(p);
    renderCard(true);
  }
  function renderCard(enter) {
    const p = G.cur, field = $('#field');
    const cat = T.category(p);
    const tag = p.kind === 'd2r' ? '→ radians' : p.kind === 'r2d' ? '→ degrees' : 'exact value';
    let extra = '';
    if (G.mode === 'speed') {
      const nx = G.deck[G.idx + 1];
      const dots = Array.from({ length: 80 }, (_, i) => `<i class="${G.sheet[i] || ''}"></i>`).join('');
      extra = `${nx ? `<div class="nextup">next <span class="np">${T.promptHTML(nx)}</span></div>` : ''}<div class="sheetdots">${dots}</div>`;
    } else {
      extra = `<div class="nextup">question ${Math.min(G.idx + 1, G.deck.length)} of ${G.deck.length}${G.retried.has(p.uid) ? ' · <span style="color:var(--warn)">retry</span>' : ''}</div>`;
    }
    field.innerHTML = `<div class="cardwrap"><div class="card cat-${cat} ${enter ? 'enter' : ''}"><span class="ctag">${tag}</span>${G.mode === 'drill' ? '<span class="qtime" id="qtime">0.0s</span>' : ''}<div class="cp">${T.promptHTML(p)}</div><div class="bin">${previewHTML()}</div></div>${extra}</div>`;
  }
  function speedTick() {
    const left = G.limit - G.clock;
    const s = Math.floor(G.clock / 1000);
    if (G.timeline.length <= s) G.timeline.push(G.correct);
    if (left <= 0) return finish();
    if ((G._hudT = (G._hudT || 0) + 1) % 6 === 0) renderHud();
    $('#meterFill').style.width = (100 * G.clock / G.limit) + '%';
    if (left < 10000 && Math.ceil(left / 1000) !== G._lastBeep) { G._lastBeep = Math.ceil(left / 1000); Sound.tick(); }
  }
  function speedAnswer(p, input, res, ms) {
    const card = $('#field .card');
    const i = G.idx;
    if (i < 80) G.sheet[i] = res.correct ? 'g' : input === 'skip' ? 's' : 'r';
    if (res.correct) { Sound.correct(Math.min(G.combo, 6)); buzz(10); FX.burstEl(card, CAT_COLORS[T.category(p)], 14, 0.7); }
    else if (input !== 'skip') { Sound.wrong(); buzz([30, 40, 30]); }
    feedback(p, input, res, ms, { why: false });
    G.idx++;
    nextCard();
    renderHud();
  }

  // ---------------- Focus drill ----------------
  function drillTick() {
    const q = $('#qtime');
    if (q) {
      const ms = G.clock - G.qStart;
      q.textContent = secs(ms);
      q.style.color = ms < 3000 ? '' : ms < 5000 ? 'var(--warn)' : 'var(--bad)';
    }
    $('#meterFill').style.width = (100 * G.idx / G.deck.length) + '%';
  }
  function drillAnswer(p, input, res, ms) {
    const card = $('#field .card');
    if (res.correct) {
      G.streak++;
      Sound.correct(G.streak); buzz(12);
      FX.burstEl(card, CAT_COLORS[T.category(p)].concat(['#fff']), 20, 0.9);
      floaterEl(card, G.streak >= 3 ? `🔥 ${G.streak}` : '✓', G.streak >= 5 ? 'big' : '');
      feedback(p, input, res, ms);
      G.idx++;
      setTimeout(() => { if (G && !G.over) nextCard(); renderHud(); }, 260);
      G.locked = true; setTimeout(() => { if (G) { G.locked = false; syncPad(); } }, 260);
    } else {
      G.streak = 0;
      Sound.wrong(); buzz([30, 40, 30]);
      if (card) { card.classList.add('wrong'); card.querySelector('.bin').innerHTML = '= ' + T.answerHTML(p); }
      feedback(p, input, res, ms, { why: false });
      // bring it back 3 questions later (once per original)
      if (!G.retried.has(p.uid)) {
        const again = withUid(T.fromId(p.id));
        G.retried.add(again.uid);
        G.deck.splice(Math.min(G.deck.length, G.idx + 4), 0, again);
      }
      G.paused = true;
      setTimeout(() => openExplain(p, input, () => {
        if (!G || G.over) return;
        G.paused = false; G.last = performance.now(); G.idx++; nextCard(); renderHud();
      }, res.note), 450);
    }
    renderHud();
  }

  // ---------------- HUD ----------------
  const setHTML = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  function renderHud() {
    if (!G) return;
    const midEl = $('#hudMid'), rightEl = $('#hudRight');
    const mid = { set innerHTML(h) { setHTML(midEl, h); } }, right = { set innerHTML(h) { setHTML(rightEl, h); } };
    if (G.mode === 'arcade') {
      mid.innerHTML = `<span class="big">${G.score.toLocaleString()}</span><span class="sm">LEVEL ${G.level}${G.opts.topic ? ' · ' + topicById(G.opts.topic).label.toUpperCase() + ' ONLY' : ''}${G.feverUntil ? ' · 🌈 FEVER' : ''}</span>`;
      right.innerHTML = `<span class="pill ${G.combo >= 4 ? 'good' : ''}">×${G.combo}</span>
        <button class="pill pw" data-pw="freeze" ${G.power.freeze ? '' : 'disabled'}>❄️<sup>${G.power.freeze}</sup></button>
        <button class="pill pw" data-pw="bomb" ${G.power.bomb ? '' : 'disabled'}>💣<sup>${G.power.bomb}</sup></button>`;
    } else if (G.mode === 'speed') {
      const left = G.limit - G.clock;
      let ghost = '';
      if (G.ghost && G.ghost.length) {
        const g = G.ghost[Math.min(G.ghost.length - 1, Math.floor(G.clock / 1000))] || 0;
        const d = G.correct - g;
        ghost = `<span class="pill ${d >= 0 ? 'good' : 'bad'}" title="vs your best run">👻 ${d >= 0 ? '+' : ''}${d}</span>`;
      }
      mid.innerHTML = `<span class="big" style="${left < 30000 ? 'color:var(--bad)' : ''}">${fmtTime(left)}</span><span class="sm">${G.idx} ANSWERED</span>`;
      right.innerHTML = `${ghost}<span class="pill good">✓ ${G.correct}</span>`;
    } else {
      mid.innerHTML = `<span class="big">${Math.min(G.idx, G.deck.length)}/${G.deck.length}</span><span class="sm">${G.opts.topic ? topicById(G.opts.topic).name.toUpperCase() : 'FOCUS DRILL'}</span>`;
      right.innerHTML = `<span class="pill ${G.streak >= 3 ? 'good' : ''}">🔥 ${G.streak}</span>`;
    }
  }

  // ---------------- Pause / quit ----------------
  function pause() {
    if (!G || G.over || G.paused) return;
    G.paused = true;
    const ov = $('#overlay');
    ov.classList.remove('hidden');
    ov.innerHTML = `<h2>Paused</h2><p>${G.mode === 'speed' ? 'The clock is stopped. On the real test it won\'t be!' : 'Take a breath.'}</p>
      <button class="cta" id="resumeBtn">Resume</button><button class="cta ghost" id="restartBtn">Restart</button><button class="cta ghost" id="quitBtn">Quit to menu</button>`;
    $('#resumeBtn').onclick = () => { ov.classList.add('hidden'); G.paused = false; G.last = performance.now(); };
    $('#restartBtn').onclick = () => { ov.classList.add('hidden'); const { mode, opts } = G; G.over = true; startGame(mode, opts); };
    $('#quitBtn').onclick = () => { ov.classList.add('hidden'); G.over = true; document.body.classList.remove('fever'); save(); if (G.opts.topic) openTopic(G.opts.topic); else show('home'); };
  }

  function gameOver(reason) {
    if (G.over) return;
    Sound.over(); buzz([60, 60, 120]);
    $('#field').classList.add('shake');
    G.stack.forEach((p, i) => setTimeout(() => FX.burstEl(G.els.get(p.uid), ['#ff4d6d', '#fff', '#ffd23f'], 16, 1), i * 60));
    G.over = true;
    setTimeout(() => finish(reason, true), 900);
  }

  // =====================================================================
  // Results
  // =====================================================================
  function finish(reason, already) {
    if (!G) return;
    if (G.over && !already && G._finished) return;
    G.over = true; G._finished = true;
    document.body.classList.remove('fever');
    pendingBadges = [];
    const answered = G.log.filter((l) => l.input !== 'skip' || G.mode !== 'speed');
    const avgMs = G.log.length ? G.log.reduce((a, l) => a + l.ms, 0) / G.log.length : 0;
    const misses = G.log.filter((l) => !l.correct);
    DB.totals.games++;

    let xp = 0, head = '', newBest = false, extra = '', details = '';
    if (G.mode === 'arcade') {
      xp = G.correct * 10 + Math.round(G.score / 500);
      const tk = G.opts.topic;
      const prevBest = tk ? (DB.best.topics[tk] || 0) : DB.best.arcade;
      newBest = G.score > prevBest && G.score > 0;
      if (newBest) { if (tk) DB.best.topics[tk] = G.score; else DB.best.arcade = G.score; }
      const bestNow = Math.max(prevBest, G.score);
      award('first'); if (G.score >= 20000) award('blast20k');
      head = `<div class="title">${reason || 'Game over'}</div><div class="score">${G.score.toLocaleString()}</div><div class="unit">points</div>${newBest ? '<div class="newbest">★ NEW BEST ★</div>' : `<div class="unit">best ${bestNow.toLocaleString()}${tk ? ' · ' + topicById(tk).label + ' only' : ''}</div>`}`;
      extra = statGrid([[G.blasts, 'blasts'], [pct(G.correct, answered.length) + '%', 'accuracy'], ['×' + G.maxCombo, 'max combo'], [G.level, 'level'], [secs(avgMs), 'avg time'], [G.wrong, 'misses']]);
    } else if (G.mode === 'speed') {
      xp = G.correct * 10;
      const score = G.correct;
      newBest = score > DB.best.speed;
      if (newBest) { DB.best.speed = score; DB.best.speedTimeline = G.timeline.slice(); }
      DB.speedHistory.push({ d: Date.now(), score, answered: answered.length });
      DB.speedHistory = DB.speedHistory.slice(-30);
      if (score >= 40) award('speed40'); if (score >= 60) award('speed60'); if (score >= 80) award('speed80');
      const ans = answered.length;
      head = `<div class="title">Time!</div><div class="score">${score}</div><div class="unit">correct in 5:00</div>${newBest ? '<div class="newbest">★ NEW BEST ★</div>' : `<div class="unit">best ${DB.best.speed}</div>`}`;
      extra = statGrid([[ans, 'answered'], [pct(score, ans) + '%', 'accuracy'], [ans ? secs(G.clock / Math.max(1, G.log.length)) : '–', 'per problem'], [G.log.filter((l) => l.input === 'skip').length, 'skipped'], ['×' + G.maxCombo, 'best streak'], [Math.max(0, 80 - G.idx), 'cells left']]);
      details = `<div class="section-t">By category</div>${catBreakdown(G.log)}` + slowest(G.log);
    } else {
      const firsts = G.log.filter((l) => !G.retried.has(l.p.uid));
      const fc = firsts.filter((l) => l.correct).length;
      const acc = firsts.length ? fc / firsts.length : 0;
      const fastAvg = firsts.length ? firsts.reduce((a, l) => a + l.ms, 0) / firsts.length : 0;
      const stars = acc >= 0.9 && fastAvg < 3500 ? 3 : acc >= 0.75 ? 2 : 1;
      if (acc === 1 && firsts.length >= 10) award('perfect');
      xp = G.correct * 8 + stars * 20;
      head = `<div class="title">Drill complete</div><div class="stars">${[1, 2, 3].map((s) => `<span class="${s <= stars ? '' : 'off'}">⭐</span>`).join('')}</div><div class="score">${pct(fc, firsts.length)}%</div><div class="unit">first-try accuracy</div>`;
      extra = statGrid([[`${fc}/${firsts.length}`, 'first try'], [secs(fastAvg), 'avg time'], ['🔥' + G.maxCombo, 'best streak']])
        + `<p class="hint" style="text-align:center">${stars === 3 ? 'Test-ready on this set! 🎉' : fastAvg >= 3500 ? 'Accuracy is there — now push the speed (target &lt; 3s).' : 'Review the misses below, then run it again.'}</p>`;
    }
    const before = levelInfo(DB.xp);
    const lvlUp = addXP(xp);
    const after = levelInfo(DB.xp);
    save();

    const uniqMiss = [];
    const seen = new Set();
    for (const l of misses) if (!seen.has(l.p.id)) { seen.add(l.p.id); uniqMiss.push(l); }

    $('#resultsBody').innerHTML = `
      <div class="res-head">${head}</div>
      ${extra}
      <div class="xpgain">+${xp} XP ${lvlUp ? `· <span style="color:var(--warn)">LEVEL UP → ${lvlUp}!</span>` : ''}
        <div class="xpbar"><i id="resXp" style="width:${lvlUp ? 0 : pct(before.into, before.need)}%"></i></div></div>
      <div class="btnrow">
        <button class="cta" id="againBtn">Play again</button>
        <button class="cta ghost" id="homeBtn">${G.opts.topic ? '‹ ' + topicById(G.opts.topic).label : 'Menu'}</button>
      </div>
      ${uniqMiss.length ? `<button class="cta ghost" id="drillMissBtn" style="margin-top:0">🎯 Drill my ${uniqMiss.length} miss${uniqMiss.length > 1 ? 'es' : ''}</button>` : ''}
      ${details}
      ${uniqMiss.length ? `<div class="section-t">Review — tap to see why</div>${uniqMiss.map(missHTML).join('')}` : (G.log.length ? '<p class="hint" style="text-align:center">No misses. Flawless! ✨</p>' : '<p class="hint" style="text-align:center">No answers this round — tap the pad to blast blocks!</p>')}
      <div style="height:20px"></div>`;
    show('results');
    requestAnimationFrame(() => setTimeout(() => { const x = $('#resXp'); if (x) x.style.width = pct(after.into, after.need) + '%'; }, 120));
    if (newBest || lvlUp) { Sound.level(); setTimeout(() => FX.burst(innerWidth / 2, innerHeight * 0.2, ['#ff3df2', '#3df2ff', '#ffd23f', '#3ee07f', '#fff'], 80, 1.4), 200); }
    if (lvlUp) { const t = THEMES.find((x) => x.lvl === lvlUp); if (t) toast(`🎨 New theme unlocked: <b>${t.name}</b> (Progress → Themes)`); }

    const { mode, opts } = G;
    $('#againBtn').onclick = () => startGame(mode, opts);
    $('#homeBtn').onclick = () => (opts.topic ? openTopic(opts.topic) : show('home'));
    const dm = $('#drillMissBtn');
    if (dm) dm.onclick = () => {
      const base = uniqMiss.map((l) => T.fromId(l.p.id));
      let deck = shuffle(base.concat(base));
      for (let i = 1; i < deck.length; i++) if (deck[i].id === deck[i - 1].id) { const j = (i + 2) % deck.length; [deck[i], deck[j]] = [deck[j], deck[i]]; }
      deck = deck.map(withUid);
      startGame('drill', { deck });
    };
  }
  function statGrid(items) { return `<div class="statgrid">${items.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('')}</div>`; }
  function catBreakdown(log) {
    const groups = [['sin', (p) => p.fn === 'sin', 'var(--sin)'], ['cos', (p) => p.fn === 'cos', 'var(--cos)'], ['tan', (p) => p.fn === 'tan', 'var(--tan)'], ['° ↔ rad', (p) => p.kind !== 'trig', 'var(--conv)'], ['Q III/IV', (p) => p.deg > 180 && p.deg < 360, 'var(--accent)']];
    return `<div class="catbars">${groups.map(([name, f, col]) => {
      const L = log.filter((l) => f(l.p));
      if (!L.length) return '';
      const c = L.filter((l) => l.correct).length, avg = L.reduce((a, l) => a + l.ms, 0) / L.length;
      return `<div class="catbar"><span>${name}</span><span class="bar"><i style="width:${pct(c, L.length)}%;background:${col}"></i></span><span class="num">${c}/${L.length} · ${secs(avg)}</span></div>`;
    }).join('')}</div>`;
  }
  function slowest(log) {
    const L = log.filter((l) => l.correct).sort((a, b) => b.ms - a.ms).slice(0, 5);
    if (!L.length) return '';
    return `<div class="section-t">Slowest correct answers</div><div class="catbars">${L.map((l) => `<div class="catbar"><span>${secs(l.ms)}</span><span style="grid-column:span 2;font-size:18px">${T.promptHTML(l.p)} = ${T.answerHTML(l.p)}</span></div>`).join('')}</div>`;
  }
  function missHTML(l) {
    const e = T.explain(l.p);
    return `<details class="miss"><summary>${T.promptHTML(l.p)} = <span class="ans">${T.answerHTML(l.p)}</span><span class="yours">${l.input === 'skip' ? 'skipped' : 'you: ' + inputHTML(l.p, l.input)}</span></summary>
      <ol>${e.steps.map((s) => `<li>${s}</li>`).join('')}</ol></details>`;
  }

  // =====================================================================
  // Drill setup screen
  // =====================================================================
  let selectedFoci = new Set(['tan']);
  function focusMastery(f) {
    const pool = f.id === 'weak' ? null : ALL.filter(f.filter);
    if (!pool) return '';
    let n = 0, c = 0;
    pool.forEach((p) => { const s = DB.items[p.id]; if (s) { n += s.n; c += s.c; } });
    return n ? `${pct(c, n)}%<br>accuracy` : 'new';
  }
  function renderFoci() {
    $('#foci').innerHTML = FOCI.map((f) => `<button class="focus ${selectedFoci.has(f.id) ? 'on' : ''}" data-f="${f.id}">
      <span class="check">${selectedFoci.has(f.id) ? '✓' : ''}</span><span class="f-ico">${f.icon}</span>
      <span><b>${f.name}</b><small>${f.desc}</small></span><span class="f-m">${focusMastery(f)}</span></button>`).join('');
    $('#drillGo').disabled = !selectedFoci.size;
  }

  // =====================================================================
  // Learn screen
  // =====================================================================
  let ucSel = 225, ucLabels = 'deg', quiz = null;
  function renderLearn() {
    const pts = T.ANGLES.filter((d) => d !== 360);
    const labs = pts.map((d) => {
      const r = d * Math.PI / 180, x = Math.cos(r), y = -Math.sin(r);
      const lx = 1.17 * x, ly = 1.17 * y;
      let txt = '';
      if (ucLabels === 'deg') txt = `<text class="lab" x="${lx}" y="${ly}">${d}°</text>`;
      else if (ucLabels === 'rad') txt = `<text class="lab" x="${lx}" y="${ly}">${T.radText(d)}</text>`;
      return `${txt}<circle class="pt ${d === ucSel ? 'on' : ''}" cx="${x}" cy="${y}" r="0.06"/><circle class="hit" data-a="${d}" cx="${x}" cy="${y}" r="0.14"/>`;
    }).join('');
    $('#ucWrap').innerHTML = ucSVG(ucSel, { extra: labs });
    $$('#labelSeg button').forEach((b) => b.classList.toggle('on', b.dataset.l === ucLabels));
    renderUcInfo();
    if (!$('#tips').innerHTML) $('#tips').innerHTML = tipsHTML();
  }
  function renderUcInfo() {
    const d = ucSel;
    if (ucLabels === 'none') {
      if (!quiz || quiz.deg !== d) quiz = { deg: d, shown: false };
      $('#ucInfo').innerHTML = quiz.shown ? infoHTML(d)
        : `<div class="row"><span class="v">Quiz:</span> name this angle in degrees <b>and</b> radians, then its sin, cos, tan. <button class="why" id="revealBtn" style="margin-left:auto">Reveal</button></div>`;
      const rb = $('#revealBtn'); if (rb) rb.onclick = () => { quiz.shown = true; renderUcInfo(); };
      return;
    }
    $('#ucInfo').innerHTML = infoHTML(d);
  }
  function infoHTML(d) {
    const q = T.quadrant(d);
    const tv = (fn) => T.valueHTML(T.value(fn, d));
    return `<div class="row"><span class="v">${d}° = ${T.radHTML(d)}</span><span class="k">${q ? 'Quadrant ' + T.QNAME[q] + ' · ref ' + T.refAngle(d) + '°' : 'on an axis'}</span></div>
      <div class="row"><span class="k">sin</span><span class="v">${tv('sin')}</span><span class="k">cos</span><span class="v">${tv('cos')}</span><span class="k">tan</span><span class="v" style="color:var(--tan)">${tv('tan')}</span></div>`;
  }
  function tipsHTML() {
    const F = T.frac, R = T.radHTML, M = T.magHTML;
    const rows = T.ANGLES.map((d) => `<tr class="${d > 180 && d < 360 ? 'q34' : ''}"><td>${d}°</td><td>${R(d)}</td><td>${T.valueHTML(T.value('sin', d))}</td><td>${T.valueHTML(T.value('cos', d))}</td><td class="t">${T.valueHTML(T.value('tan', d)).replace('undefined', 'und.')}</td></tr>`).join('');
    return `
    <div class="tip"><h4>🧭 Signs: All Students Take Calculus</h4>Which functions are <b>positive</b> in each quadrant:
      <div class="astc"><div>Q II: <b>S</b>in</div><div>Q I: <b>A</b>ll</div><div class="hl">Q III: <b>T</b>an</div><div class="hl">Q IV: <b>C</b>os</div></div>
      Q III: sin −, cos −, so tan = (−)/(−) = <b>+</b>. &nbsp;Q IV: only cos is +.</div>
    <div class="tip"><h4>📏 Reference angles</h4>Q II: 180° − θ &nbsp;·&nbsp; Q III: θ − 180° &nbsp;·&nbsp; Q IV: 360° − θ<br>Find the value for the reference angle, then attach the ASTC sign.<br>e.g. cos 240° → ref 60° → cos 60° = ${F(1, 2)} → Q III cos is − → <b>−${F(1, 2)}</b></div>
    <div class="tip"><h4>📐 Tangent = sin ÷ cos = y ÷ x</h4>The ladder: tan 30° = ${M('√3/3')} &nbsp;&lt;&nbsp; tan 45° = 1 &nbsp;&lt;&nbsp; tan 60° = ${M('√3')}<br>
      ${M('√3/3')} is the same as ${F(1, T.rt(3))}.<br>tan is <b>0</b> at 0°, 180°, 360° (y = 0) and <b>undefined</b> at 90°, 270° (x = 0).<br>
      Angles with ref 45° → tan is ±1. Ref 30° → ±${M('√3/3')}. Ref 60° → ±${M('√3')}.</div>
    <div class="tip"><h4>🔄 Degrees ↔ Radians decoder</h4>The <b>denominator</b> tells you the slice: /6 = 30° · /4 = 45° · /3 = 60° · /2 = 90°<br>
      ${R(330)} → 11 × 30° = <b>330°</b> &nbsp;·&nbsp; ${R(240)} → 4 × 60° = <b>240°</b><br>
      Going the other way: 315° = 7 × 45° → <b>${R(315)}</b> &nbsp;·&nbsp; 210° = 7 × 30° → <b>${R(210)}</b><br>
      Formula: degrees × ${F('π', 180)} → radians; radians × ${F(180, 'π')} → degrees.</div>
    <div class="tip"><h4>🌗 Q III &amp; IV angle families</h4>
      Q III (180° + ref): 210° = ${R(210)} · 225° = ${R(225)} · 240° = ${R(240)}<br>
      Q IV (360° − ref): 300° = ${R(300)} · 315° = ${R(315)} · 330° = ${R(330)}<br>
      Pattern: Q III numerators go 7, 5, 4 (over 6, 4, 3). Q IV numerators go 5, 7, 11 (over 3, 4, 6).</div>
    <div class="tip"><h4>📋 Full reference table</h4><table class="ref"><tr><th>deg</th><th>rad</th><th>sin</th><th>cos</th><th>tan</th></tr>${rows}</table></div>
    <div style="height:16px"></div>`;
  }

  // =====================================================================
  // Topic section screen
  // =====================================================================
  let curTopic = 'sin', coverOn = false;
  function openTopic(id) { curTopic = id; coverOn = false; show('topic'); }
  function topicTrick(id) {
    const F = T.frac, M = T.magHTML, R = T.radHTML;
    switch (id) {
      case 'sin': return `Count up from √0 to √4, all over 2:<br>sin 0°, 30°, 45°, 60°, 90° = ${F(T.rt(0), 2)}, ${F(T.rt(1), 2)}, ${F(T.rt(2), 2)}, ${F(T.rt(3), 2)}, ${F(T.rt(4), 2)}<br>= 0, ${M('1/2')}, ${M('√2/2')}, ${M('√3/2')}, 1<br>sin is the <b>y</b>-coordinate: <b>+</b> above the x-axis (Q I, II), <b>−</b> below it (Q III, IV).`;
      case 'cos': return `Same ladder, backwards:<br>cos 0°, 30°, 45°, 60°, 90° = 1, ${M('√3/2')}, ${M('√2/2')}, ${M('1/2')}, 0<br>cos is the <b>x</b>-coordinate: <b>+</b> on the right (Q I, IV), <b>−</b> on the left (Q II, III).`;
      case 'tan': return `tan = sin ÷ cos. The ladder for 0°, 30°, 45°, 60°, 90°:<br>0, ${M('√3/3')}, 1, ${M('√3')}, undefined<br><b>+</b> in Q I and Q III (sin and cos have the same sign), <b>−</b> in Q II and Q IV.<br>Undefined at 90° and 270° (cos = 0). Zero at 0°, 180°, 360°.`;
      case 'angles': return `Find the slice: 30° = ${R(30)}, 45° = ${R(45)}, 60° = ${R(60)}, 90° = ${R(90)}, 180° = π.<br>Then count slices: 210° = 7 × 30° → ${R(210)} &nbsp;·&nbsp; 315° = 7 × 45° → ${R(315)}<br>Multiples of 30° only → /6 · of 45° → /4 · of 60° → /3. Always simplify!`;
      default: return `The denominator names the slice: /6 = 30° · /4 = 45° · /3 = 60° · /2 = 90° · π alone = 180°.<br>Multiply by the numerator: ${R(330)} = 11 × 30° = 330° &nbsp;·&nbsp; ${R(225)} = 5 × 45° = 225°<br>Formula: replace π with 180° and simplify.`;
    }
  }
  function renderTopic() {
    const t = topicById(curTopic);
    const pr = topicProgress(t);
    const best = DB.best.topics[t.id] || 0;
    $('#topicTitle').textContent = t.name;
    const strip = T.ANGLES.map((d) => { const col = masteryColor(agg(t.ids(d))); return `<span class="c" title="${d}°" ${col ? `style="background:${col}"` : ''}></span>`; }).join('');
    const conv = t.id === 'angles' || t.id === 'degrees';
    const head = t.id === 'degrees' ? '<th>Q</th><th>radians</th><th>degrees</th>'
      : t.id === 'angles' ? '<th>Q</th><th>degrees</th><th>radians</th>'
        : `<th>Q</th><th>deg</th><th>rad</th><th>${t.label}</th>`;
    const rows = T.ANGLES.map((d) => {
      const q = T.quadrant(d);
      const qc = `<td class="qt">${q ? T.QNAME[q] : '—'}</td>`;
      let cells, ans;
      if (t.id === 'angles') { cells = `<td>${d}°</td>`; ans = T.radHTML(d); }
      else if (t.id === 'degrees') { cells = `<td>${T.radHTML(d)}</td>`; ans = d + '°'; }
      else { cells = `<td>${d}°</td><td>${T.radHTML(d)}</td>`; ans = T.valueHTML(T.value(t.id, d)).replace('undefined', 'undef.'); }
      return `<tr class="${d > 180 && d < 360 ? 'q34' : ''}">${qc}${cells}<td class="ans ${coverOn ? 'cov' : ''}"><span>${ans}</span></td></tr>`;
    }).join('');
    $('#topicBody').innerHTML = `
      <div class="thead" style="background:${t.grad}">
        <div class="tbig">${conv ? (t.id === 'angles' ? '° → rad' : 'rad → °') : `<span class="fn">${t.label}</span>θ`}</div>
        <div class="tsub">${t.sub}</div>
        <div class="tprog"><b>${pr.solid}/${pr.total}</b> angles memorized${best ? ` · Blast best ${best.toLocaleString()}` : ''}</div>
        <div class="tstrip">${strip}</div><div class="tstrip-l"><span>0°</span><span>180°</span><span>360°</span></div>
      </div>
      <button class="cta tbtn" data-tstart="drill">🎯 Practice<small>20 questions · your weakest angles come up most</small></button>
      <button class="cta ghost tbtn" data-tstart="order">🔁 Around the circle<small>all 17 angles in order, 0° → 360°</small></button>
      <button class="cta ghost tbtn" data-tstart="arcade">💥 Blast · ${t.label} only<small>the arcade game with just this topic</small></button>
      <div class="tip"><h4>💡 Memory trick</h4>${topicTrick(t.id)}</div>
      <div class="tip"><div class="memhead"><h4>📋 Cheat sheet</h4><button class="coverbtn ${coverOn ? 'on' : ''}" id="coverBtn">${coverOn ? 'Show all' : 'Cover answers'}</button></div>
        <p class="hint" style="margin:4px 0 0">${coverOn ? 'Say each answer out loud, then tap the box to check.' : 'Study the table, then cover the answers to test yourself.'}</p>
        <table class="ref mem"><tr>${head}</tr>${rows}</table></div>
      <div style="height:16px"></div>`;
  }

  // =====================================================================
  // Progress screen
  // =====================================================================
  function masteryValue(cell) {
    if (!cell) return null;
    const { n, c, t } = cell;
    return (c / (n + 0.5)) * (t <= 3000 ? 1 : t <= 5000 ? 0.85 : 0.65);
  }
  function masteryColor(cell) {
    const m = masteryValue(cell);
    if (m === null) return '';
    return m >= 0.85 ? '#3ee07f' : m >= 0.65 ? '#c6e94a' : m >= 0.4 ? '#ffb238' : '#ff4d6d';
  }
  function agg(ids) {
    let n = 0, c = 0, tw = 0;
    ids.forEach((id) => { const s = DB.items[id]; if (s && s.n) { n += s.n; c += s.c; tw += s.t * s.n; } });
    return n ? { n, c, t: tw / n } : null;
  }
  function renderProgress() {
    const li = levelInfo(DB.xp);
    const rows = [['sin', (d) => [`sin|${d}|deg`, `sin|${d}|rad`]], ['cos', (d) => [`cos|${d}|deg`, `cos|${d}|rad`]], ['tan', (d) => [`tan|${d}|deg`, `tan|${d}|rad`]], ['° → rad', (d) => [`d2r|${d}`]], ['rad → °', (d) => [`r2d|${d}`]]];
    let grid = '<span></span>' + T.ANGLES.map((d) => `<span class="h">${d}°</span>`).join('');
    rows.forEach(([name, ids]) => {
      grid += `<span class="rl">${name}</span>` + T.ANGLES.map((d) => { const col = masteryColor(agg(ids(d))); return `<span class="c" ${col ? `style="background:${col}"` : ''}></span>`; }).join('');
    });
    const hist = DB.speedHistory.slice(-12);
    const maxS = Math.max(80, ...hist.map((h) => h.score));
    $('#progressBody').innerHTML = `
      <div class="pcard"><h4>Level ${li.L}</h4><div class="xpbar" style="width:100%;height:12px"><i style="width:${pct(li.into, li.need)}%"></i></div>
        <div class="hint">${li.into} / ${li.need} XP to level ${li.L + 1}</div>
        <div class="kv">${statCells([[DB.totals.correct.toLocaleString(), 'correct'], [pct(DB.totals.correct, DB.totals.answered) + '%', 'accuracy'], ['🔥 ' + currentStreak(), 'day streak'], [DB.best.speed || '–', 'best test'], [DB.best.arcade ? DB.best.arcade.toLocaleString() : '–', 'best blast'], [DB.totals.games, 'games']])}</div></div>
      <div class="pcard"><h4>Mastery map</h4><div class="mastery">${grid}</div>
        <div class="legend"><span><i style="background:#ff4d6d"></i>shaky</span><span><i style="background:#ffb238"></i>learning</span><span><i style="background:#c6e94a"></i>good</span><span><i style="background:#3ee07f"></i>fast &amp; solid</span><span><i style="background:#ffffff14"></i>not seen</span></div></div>
      <div class="pcard"><h4>Speed Test history</h4>${hist.length ? `<div class="hist">${hist.map((h) => `<div style="height:${Math.max(4, 100 * h.score / maxS)}%"><span>${h.score}</span></div>`).join('')}</div>` : '<div class="hint">Take a Speed Test to start your chart.</div>'}</div>
      <div class="pcard"><h4>Badges · ${Object.keys(DB.badges).length}/${BADGES.length}</h4><div class="badges">${BADGES.map((b) => `<div class="badge ${DB.badges[b.id] ? '' : 'locked'}"><div class="bi">${b.icon}</div><b>${b.name}</b><small>${b.desc}</small></div>`).join('')}</div></div>
      <div class="pcard"><h4>Themes</h4><div class="themes">${THEMES.map((t) => `<button class="themebtn ${DB.settings.theme === t.id ? 'on' : ''} ${li.L < t.lvl ? 'locked' : ''}" data-theme="${t.id}" style="background:${t.sw}">${t.name}<small>${li.L < t.lvl ? '🔒 Lv ' + t.lvl : DB.settings.theme === t.id ? 'active' : 'tap to use'}</small></button>`).join('')}</div></div>
      <button class="danger-btn" id="resetBtn">Reset all progress</button>`;
  }
  function statCells(items) { return items.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join(''); }

  // =====================================================================
  // Wiring
  // =====================================================================
  function init() {
    applyTheme();
    FX.init();
    renderHome();

    document.addEventListener('pointerdown', () => Sound.init(), { capture: true });

    document.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go) { Sound.init(); Sound.click(); show(go.dataset.go); return; }
      const st = e.target.closest('[data-start]');
      if (st) { startGame(st.dataset.start); return; }
      const tp = e.target.closest('[data-topic]');
      if (tp) { Sound.init(); Sound.click(); openTopic(tp.dataset.topic); return; }
      const ts = e.target.closest('[data-tstart]');
      if (ts) {
        const k = ts.dataset.tstart;
        if (k === 'arcade') startGame('arcade', { topic: curTopic });
        else if (k === 'order') startGame('drill', { topic: curTopic, deck: orderedDeck(curTopic) });
        else startGame('drill', { topic: curTopic });
        return;
      }
      if (e.target.closest('#coverBtn')) { coverOn = !coverOn; Sound.click(); renderTopic(); return; }
      const cov = e.target.closest('td.cov');
      if (cov) { cov.classList.toggle('rev'); Sound.click(); return; }
      const f = e.target.closest('[data-f]');
      if (f) { const id = f.dataset.f; selectedFoci.has(id) ? selectedFoci.delete(id) : selectedFoci.add(id); Sound.click(); renderFoci(); return; }
      const th = e.target.closest('[data-theme]');
      if (th) {
        const t = THEMES.find((x) => x.id === th.dataset.theme);
        if (levelInfo(DB.xp).L < t.lvl) { toast(`🔒 Reach level ${t.lvl} to unlock ${t.name}`); return; }
        DB.settings.theme = t.id; save(); applyTheme(); renderProgress(); return;
      }
      const pw = e.target.closest('[data-pw]');
      if (pw) { usePower(pw.dataset.pw); return; }
      const hit = e.target.closest('[data-a]');
      if (hit) { ucSel = +hit.dataset.a; Sound.click(); renderLearn(); return; }
      const seg = e.target.closest('[data-l]');
      if (seg) { ucLabels = seg.dataset.l; quiz = null; if (ucLabels === 'none') ucSel = T.ANGLES[1 + rand(15)]; renderLearn(); }
    });

    // Pad: respond on pointerdown for snappy, game-like input
    $('#pad').addEventListener('pointerdown', (e) => {
      const k = e.target.closest('.key');
      if (!k) return;
      e.preventDefault();
      k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 90);
      onKey(k.dataset.k);
    });
    // Physical keyboard (handy on laptops)
    document.addEventListener('keydown', (e) => {
      if (!G || G.over || !$('#play').classList.contains('active')) return;
      if (e.key === 'Escape') return pause();
      if (G.cur && G.cur.kind === 'r2d') {
        if (/^\d$/.test(e.key)) onKey(e.key);
        else if (e.key === 'Backspace') onKey('del');
        else if (e.key === 'Enter') onKey('ok');
      }
    });

    $('#pauseBtn').addEventListener('click', pause);
    $('#soundBtn').addEventListener('click', () => { DB.settings.sound = !DB.settings.sound; save(); renderHome(); Sound.init(); Sound.click(); });
    $('#drillGo').addEventListener('click', () => { if (selectedFoci.size) startGame('drill', { foci: [...selectedFoci] }); });
    $('#sheetBg').addEventListener('click', (e) => { if (e.target.id === 'sheetBg') closeSheet(); });
    document.addEventListener('click', (e) => {
      if (e.target.id === 'resetBtn' && confirm('Reset ALL progress, scores and badges? This cannot be undone.')) {
        localStorage.removeItem(KEY); DB = load(); applyTheme(); renderProgress(); toast('Progress reset');
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!DEBUG) pause(); save(); } });
    addEventListener('resize', () => { if (G && G.mode === 'arcade' && !G.over) layoutStack(); });

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').catch(() => {});
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !(G && !G.over)) location.reload();
      });
    }
  }
  init();
  if (DEBUG) window.__game = () => G;
})();
