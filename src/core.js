/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Every dynamic string goes through text nodes here, never through innerHTML. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter(k => k != null && k !== false));
  return el;
}
/* Static, code-authored SVG only. */
function svg(markup, label) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  const n = t.content.firstElementChild;
  if (label) { n.setAttribute('role', 'img'); n.setAttribute('aria-label', label); } else n.setAttribute('aria-hidden', 'true');
  return n;
}
const ICON = {
  play: '<path d="M7 5l12 7-12 7z"/>', board: '<path d="M4 20V11h5v9M9.5 20V4h5v16M15 20v-6h5v6z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>', mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>', moon: '<path d="M20 14A8.5 8.5 0 0110 4a8.5 8.5 0 1010 10z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .8-1.5 1.2-1.5 2.5M12 17v.3"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l5 5L20 7"/>', flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>'
};
const icon = (n, s = 22) => svg(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`);

/* ---------- seeded randomness ---------- */
function hash32(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } x ^= x >>> 15; x = Math.imul(x, 2246822507); return (x ^ x >>> 13) >>> 0; }
function prng(seed) {
  let a = hash32(String(seed));
  const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.shuffle = arr => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  return r;
}
const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);
const dayShift = n => utcDay(new Date(Date.now() + n * 864e5));

/* ---------- state ---------- */
const KEY = 'mindgrid.v1', Q = new URLSearchParams(location.search);
const MODES = ['pattern', 'speed', 'shift'];
function sampleHistory() {
  const rows = [['pattern', 1240, 78, 690, null], ['duel', 1890, 86, 1720, 17, 'speed'], ['speed', 2480, 84, 1810, null], ['duel', 1610, 75, 1980, -13, 'shift'], ['shift', 2860, 81, 1290, null], ['duel', 2230, 89, 1640, 18, 'speed'], ['pattern', 1980, 85, 610, null], ['duel', 2410, 90, 1210, 15, 'shift']];
  let e = 1172;
  return rows.map(([mode, score, acc, rt, d, sub], i) => { if (d) e += d; return { id: 'sample-' + i, ts: Date.now() - (8 - i) * 9.4e6 - 3e6, mode, sub, score, acc, rt, d, elo: e, ver: 'sample' }; });
}
const fresh = sample => ({ lang: null, theme: 'light', muted: false, handle: 'Guest', elo: sample ? 1209 : 1200, hist: sample ? sampleHistory() : [], daily: { last: '', streak: 0, days: {} }, ach: {}, toured: false, ranks: {}, sims: {} });
let S;
try { S = Object.assign(fresh(true), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = fresh(true); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: play continues without saving */ } };
{ const q = Q.get('lang'); if (q === 'fa' || q === 'en') S.lang = q; else if (!S.lang) S.lang = document.documentElement.dataset.defaultLang || 'en'; }
const guestName = () => { if (['Guest', 'مهمان'].includes(S.handle)) S.handle = S.lang === 'fa' ? 'مهمان' : 'Guest'; };
guestName();
const today = () => S.daily.days[utcDay()];
const liveStreak = () => S.daily.last === utcDay() || S.daily.last === dayShift(-1) ? S.daily.streak : 0;

/* ---------- language ---------- */
const fa = () => S.lang === 'fa';
const raw = k => I18N[k][fa() ? 1 : 0];
const t = (k, v) => { let s = I18N[k] ? raw(k) : k; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
const digits = s => fa() ? String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]) : String(s);
const fmt = n => new Intl.NumberFormat(fa() ? 'fa-IR' : 'en-US').format(n);
const pct = n => fa() ? fmt(n) + '٪' : n + '%';
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));
const N = (s, c = '') => h('span', { class: 'num ltr ' + c }, String(s));
const msTxt = n => N(t('ms', { n: fmt(n) }));
const say = s => { const l = $('#live'); l.textContent = ''; setTimeout(() => l.textContent = s, 30); };

/* ---------- sound: synthesized marimba ---------- */
const Snd = (() => {
  let ac;
  const wake = () => { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.state === 'suspended') ac.resume(); };
  const note = (f, at = 0, vol = .2, len = .34) => {
    if (S.muted || !ac) return;
    const T = ac.currentTime + at;
    [[1, 1, len], [3.93, .28, len * .35], [9.2, .08, len * .14]].forEach(([m, a, l]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f * m; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(vol * a, T + .004); g.gain.exponentialRampToValueAtTime(.0001, T + l);
      o.connect(g).connect(ac.destination); o.start(T); o.stop(T + l + .02);
    });
  };
  const SC = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047];
  addEventListener('pointerdown', wake, { capture: true }); addEventListener('keydown', wake, { capture: true });
  return {
    tap: i => note(SC[(i || 0) % SC.length]), ok: st => { const i = Math.min(st, 8); note(SC[i], 0, .18); note(SC[i + 2], .06, .14); },
    bad: () => { note(175, 0, .16, .22); note(165, .07, .13, .26); }, tick: () => note(523, 0, .12, .12), go: () => note(784, 0, .2, .4),
    win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .09, .17, .5)), lose: () => [392, 330, 262].forEach((f, i) => note(f, i * .12, .14, .4))
  };
})();
const buzz = ms => { try { if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); } catch { /* unsupported */ } };

function celebrate() {
  if (reduced()) return;
  const col = ['var(--accent)', 'var(--gold)', 'var(--c-blue)', 'var(--c-red)'];
  for (let i = 0; i < 34; i++) {
    const p = h('i', { class: 'fly', style: `left:50vw;top:34vh;background:${col[i % 4]}` });
    document.body.append(p);
    const a = Math.random() * 6.28, d = 90 + Math.random() * 210;
    p.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 60}px) rotate(200deg)`, opacity: 1, offset: .55, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * d * 1.15}px,${Math.sin(a) * d + 240}px) rotate(420deg)`, opacity: 0 }], { duration: 1200 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => p.remove();
  }
}

/* ---------- artwork ---------- */
const TIERS = [
  { k: 'bronze', n: ['Bronze', 'برنز'], min: 0, c: ['#B06F3E', '#7C4A25'] }, { k: 'silver', n: ['Silver', 'نقره'], min: 1000, c: ['#A3ACB8', '#6C7684'] },
  { k: 'gold', n: ['Gold', 'طلا'], min: 1200, c: ['#DDA43A', '#A06B12'] }, { k: 'plat', n: ['Platinum', 'پلاتین'], min: 1400, c: ['#58AFA6', '#2B756D'] },
  { k: 'dia', n: ['Diamond', 'الماس'], min: 1600, c: ['#5A9FDB', '#2A6299'] }, { k: 'gm', n: ['Grandmaster', 'استاد بزرگ'], min: 1800, c: ['#C2503E', '#7E2517'] }];
const tierOf = e => TIERS.reduce((a, x) => e >= x.min ? x : a);
const tierName = x => x.n[fa() ? 1 : 0];
/* Emblem: a 3x3 tile board; each tier fills more tiles. */
function emblem(tr, s = 48) {
  const lv = TIERS.indexOf(tr), fill = [[4], [3, 5], [1, 3, 5, 7], [0, 2, 4, 6, 8], [0, 1, 2, 3, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8]][lv];
  let g = '';
  for (let i = 0; i < 9; i++) { const x = 12 + (i % 3) * 14, y = 11 + Math.floor(i / 3) * 14; g += `<rect x="${x}" y="${y}" width="12" height="12" rx="3" fill="${fill.includes(i) ? '#fff' : tr.c[1]}"/>`; }
  return svg(`<svg width="${s}" height="${s}" viewBox="0 0 64 68"><path d="M8 4h48a5 5 0 015 5v36c0 9-14 16-29 21C17 61 3 54 3 45V9a5 5 0 015-5z" fill="${tr.c[0]}" stroke="${tr.c[1]}" stroke-width="3"/>${g}</svg>`);
}
/* Avatar: a small mirrored tile pattern made from the player's name. */
function avatar(name, s = 40) {
  const r = prng('av' + name), P = ['#0F6A5E', '#B7791F', '#0067A8', '#A63A26', '#4B5A2A', '#6B4A78'], bg = r.pick(P);
  let g = '';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) if (r() > .42) g += `<rect x="${8 + x * 8}" y="${8 + y * 8}" width="7.4" height="7.4" rx="1.6"/><rect x="${32 - x * 8 - 8 + 8}" y="${8 + y * 8}" width="7.4" height="7.4" rx="1.6"/>`;
  return svg(`<svg width="${s}" height="${s}" viewBox="0 0 48 48"><rect width="48" height="48" rx="13" fill="${bg}"/><g fill="#fff" transform="translate(${0},0)">${g || '<rect x="16" y="16" width="16" height="16" rx="3"/>'}</g></svg>`);
}
const SHP = { circle: '<circle cx="50" cy="50" r="44"/>', square: '<rect x="8" y="8" width="84" height="84" rx="10"/>', triangle: '<path d="M50 6L95 90H5z" stroke-linejoin="round"/>', star: '<path d="M50 3l14 31 34 4-25 23 7 34-30-17-30 17 7-34L2 38l34-4z"/>' };
const shape = (n, col, s) => svg(`<svg width="${s}" height="${s}" viewBox="0 0 100 100" fill="var(--c-${col})">${SHP[n]}</svg>`);
function art(mode) {
  if (mode === 'pattern') { let g = ''; const on = [1, 6, 8, 11, 12]; for (let i = 0; i < 16; i++) g += `<rect x="${i % 4 * 27 + 2}" y="${Math.floor(i / 4) * 27 + 2}" width="23" height="23" rx="5" fill="${on.includes(i) ? 'var(--accent)' : 'var(--surface)'}" stroke="var(--line-strong)"/>`; return svg(`<svg width="108" height="108" viewBox="0 0 110 110">${g}</svg>`); }
  if (mode === 'speed') return svg(`<svg width="150" height="100" viewBox="0 0 150 100" fill="none" stroke-linecap="round" stroke-width="11"><path d="M10 50h34M27 33v34" stroke="var(--accent)"/><path d="M62 38l25 25M87 38L62 63" stroke="var(--gold)"/><path d="M106 40h34M106 60h34" stroke="var(--ink)"/></svg>`);
  if (mode === 'shift') return svg(`<svg width="150" height="100" viewBox="0 0 150 100"><circle cx="38" cy="50" r="26" fill="var(--c-blue)"/><rect x="58" y="26" width="48" height="48" rx="7" fill="var(--c-yellow)"/><path d="M118 22l27 52H91z" fill="var(--c-red)"/></svg>`);
  if (mode === 'duel') return svg(`<svg width="180" height="100" viewBox="0 0 180 100"><rect x="10" y="30" width="112" height="15" rx="7" fill="var(--accent)"/><rect x="10" y="56" width="86" height="15" rx="7" fill="var(--gold)"/><path d="M140 14v72" stroke="var(--ink)" stroke-width="4" stroke-dasharray="7 7"/></svg>`);
  return svg(`<svg width="150" height="100" viewBox="0 0 150 100"><rect x="42" y="14" width="66" height="72" rx="10" fill="var(--surface)" stroke="var(--ink)" stroke-width="4"/><path d="M42 34h66" stroke="var(--ink)" stroke-width="4"/><rect x="54" y="45" width="13" height="13" rx="3" fill="var(--accent)"/><rect x="71" y="45" width="13" height="13" rx="3" fill="var(--gold)"/><rect x="54" y="64" width="13" height="13" rx="3" fill="var(--gold)"/><rect x="71" y="64" width="13" height="13" rx="3" fill="var(--accent)"/></svg>`);
}

/* ---------- scoring: one pure function used by the game AND the server ---------- */
const Score = {
  mult: s => 1 + Math.min(s, 10) * .1,
  step(st, e) {
    const p = { base: 0, speed: 0, streak: 0, order: 0, sw: 0, penalty: 0 }, m = this.mult(st.streak);
    if (e.ok) {
      p.base = e.m === 'pattern' ? 40 * e.n : e.m === 'speed' ? 60 + 20 * e.tier : 80;
      if (e.m === 'shift' && e.sw) p.sw = 40;
      p.streak = Math.round((p.base + p.sw) * (m - 1));
      p.speed = e.m === 'pattern' ? Math.round(20 * e.n * e.left) : Math.round(50 * Math.max(0, 1 - e.rt / (e.m === 'speed' ? 3500 : 2500)));
      if (e.m === 'pattern' && e.order) p.order = 15 * e.n;
      st.streak++; st.best = Math.max(st.best, st.streak); st.ok++;
    } else { p.penalty = e.m === 'pattern' ? 0 : e.m === 'shift' ? (e.rt < 300 ? -60 : -20) : -10; st.streak = 0; }
    st.n++; const before = st.score;
    st.score = Math.max(0, st.score + p.base + p.speed + p.streak + p.order + p.sw + p.penalty);
    if (before + p.penalty < 0) p.penalty = -before;
    for (const k in p) st.parts[k] += p[k];
    return st.score - before;
  },
  start: () => ({ score: 0, streak: 0, best: 0, ok: 0, n: 0, parts: { base: 0, speed: 0, streak: 0, order: 0, sw: 0, penalty: 0, perfect: 0 } }),
  finish(st, mode) { const need = mode === 'pattern' ? 5 : 10; if (st.n >= need && st.ok === st.n) { st.parts.perfect = 500; st.score += 500; } return st; },
  replay(events, mode) { const st = this.start(); events.forEach(e => this.step(st, e)); return this.finish(st, mode); }
};
const eloCalc = (you, opp, s, k = 32) => { const E = 1 / (1 + 10 ** ((opp - you) / 400)); return { E, d: Math.round(k * (s - E)) }; };

/* ---------- the in-page demo server ---------- */
const Srv = (() => {
  const matches = new Map(), buckets = new Map(), log = [], secret = 'demo-only-key';
  let onLog = () => {};
  const id = p => p + '_' + Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  async function sign(msg) {
    if (globalThis.crypto && crypto.subtle) {
      const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(msg)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return [1, 2, 3, 4].map(i => hash32(i + secret + msg).toString(16).padStart(8, '0')).join('');
  }
  function write(method, path, status, req, res, ms, headers) { log.unshift({ t: new Date(), method, path, status, req, res, ms, headers }); if (log.length > 60) log.pop(); onLog(); return { status, body: res, headers: headers || {} }; }
  async function call(method, path, req, fn) {
    const ms = 24 + Math.floor(Math.random() * 96), t0 = performance.now(), [status, res, headers] = await fn();
    await sleep(Math.max(0, ms - (performance.now() - t0)));
    return write(method, path, status, req, res, ms, headers);
  }
  const brief = r => ({ ...r, events: Array.isArray(r.events) && r.events.length > 3 ? [...r.events.slice(0, 2), `… ${r.events.length - 2} more`] : r.events });
  const session = (off = 36e5) => ({ sub: 'demo-player', exp: Date.now() + off });
  return {
    log, set onLog(f) { onLog = f; }, session, clear() { log.length = 0; onLog(); }, write,
    start: (mode, seed) => call('POST', '/v1/matches/start', { mode }, async () => {
      const m = { matchId: id('m'), mode, seed: seed || id('s'), at: Date.now(), done: false };
      m.token = await sign([m.matchId, m.seed, mode].join('.')); matches.set(m.matchId, m);
      return [201, { matchId: m.matchId, seed: m.seed, token: m.token, expiresIn: 900 }];
    }),
    submit: (r, { sess = session(), bucket = 'play' } = {}) => call('POST', '/v1/scores/submit', brief(r), async () => {
      const now = Date.now(), hits = (buckets.get(bucket) || []).filter(x => now - x < 1e4);
      hits.push(now); buckets.set(bucket, hits);
      if (hits.length > 5) return [429, { error: 'rate_limited', limit: '5 per 10s', retryAfter: 30 }, { 'Retry-After': '30' }];
      if (sess.exp < now) return [401, { error: 'session_expired', expiredAt: new Date(sess.exp).toISOString() }, { 'WWW-Authenticate': 'Bearer error="invalid_token"' }];
      if (typeof r.score !== 'number' || !Number.isInteger(r.score) || !Array.isArray(r.events) || r.events.length > 400) return [400, { error: 'invalid_body' }];
      const m = matches.get(r.matchId);
      if (!m || r.token !== await sign([m.matchId, m.seed, m.mode].join('.'))) return [403, { error: 'bad_match_token' }];
      if (m.done) return [409, { error: 'match_already_closed', idempotencyKey: r.matchId, firstAcceptedScore: m.score }];
      const fast = r.events.filter(e => !(e.rt >= 80));
      if (fast.length) return [422, { error: 'inhuman_reaction_time', floorMs: 80, found: fast.slice(0, 3).map(e => e.rt), claimedScore: r.score }];
      const real = Score.replay(r.events, m.mode);
      if (real.score !== r.score) return [422, { error: 'score_mismatch', claimed: r.score, replayed: real.score }];
      m.done = true; m.score = real.score;
      return [200, { accepted: true, score: real.score, replayedAnswers: r.events.length, integrity: 'verified' }];
    }),
    board: (query, fail) => call('GET', '/v1/leaderboard' + (query ? '?' + query : ''), null, async () => fail
      ? [503, { error: 'store_unavailable', servedFrom: 'edge-cache', snapshotAt: new Date(Date.now() - 42e3).toISOString(), rows: 40 }, { 'Retry-After': '10', 'X-Cache': 'STALE' }]
      : [200, { rows: 40, order: ['score desc', 'accuracy desc', 'avg_ms asc', 'submitted_at asc'] }]),
    ws: (duel, frame) => write('WS', '/v1/duels/' + duel, 101, null, frame, 8 + Math.floor(Math.random() * 18)),
    async simulate(kind) {
      const mk = async (n = 3) => { const m = (await this.start('speed')).body, events = Array.from({ length: n }, (_, i) => ({ m: 'speed', ok: true, rt: 900 + i * 70, tier: 1 })); return { matchId: m.matchId, token: m.token, events, score: Score.replay(events, 'speed').score }; };
      const o = { bucket: 'test' + Math.random() };
      if (kind === 409) { const r = await mk(); await this.submit(r, o); return this.submit(r, o); }
      if (kind === 422) { const r = await mk(); return this.submit({ ...r, score: 99999 }, o); }
      if (kind === 401) return this.submit(await mk(), { ...o, sess: session(-6e5) });
      if (kind === 503) return this.board('mode=all', true);
      const r = await mk(); return (await Promise.all(Array.from({ length: 6 }, () => this.submit(r, o)))).pop();
    }
  };
})();

/* ---------- simulated player pool ---------- */
const POOL = [['Marta Lindqvist', 'EU'], ['Kenji.M', 'AP'], ['tobi_adeyemi', 'EU'], ['Sofía R', 'LA'], ['Arash K', 'ME'], ['ninefold', 'NA'], ['Priya N', 'AP'], ['Leila Haddad', 'ME'], ['Owen Birch', 'NA'], ['Mateus', 'LA'], ['Hana Sato', 'AP'], ['quietstorm', 'EU'], ['Yusuf Demir', 'ME'], ['Camille D', 'EU'], ['R. Okafor', 'NA'], ['Nilofar', 'ME'], ['jwpark', 'AP'], ['Ingrid', 'EU'], ['Diego F', 'LA'], ['softcircuit', 'NA'], ['Mina Azari', 'ME'], ['Tomasz W', 'EU'], ['Lucía', 'LA'], ['Aiko', 'AP'], ['Callum R', 'EU'], ['deltasix', 'NA'], ['Omid', 'ME'], ['Farah S', 'AP'], ['Bruno C', 'LA'], ['Eve Tran', 'NA'], ['Noor', 'ME'], ['Petra V', 'EU'], ['kaimana', 'AP'], ['Rui', 'EU'], ['Sam Whitlock', 'NA'], ['Valentina', 'LA'], ['Danial', 'ME'], ['Mei Lin', 'AP'], ['x_autoplay_x', 'NA'], ['Jonas', 'EU']];
