/* ---------- puzzle generators (deterministic for a given rng) ---------- */
const patSize = lv => lv <= 3 ? 3 : lv <= 6 ? 4 : lv <= 10 ? 5 : 6;
function genPattern(r, lv) { const n = patSize(lv), c = Math.min(lv + 2, Math.floor(n * n * .55)); return { n, cells: r.shuffle([...Array(n * n).keys()]).slice(0, c) }; }

function genSpeed(r, tier) {
  const near = v => { const s = new Set([v]); const c = r.shuffle([1, -1, 2, -2, 3, 10, -10]); for (const d of c) if (s.size < 4 && v + d >= 0) s.add(v + d); let k = 4; while (s.size < 4) s.add(v + k++); return r.shuffle([...s]); };
  const pair = () => {
    const op = r.pick(tier < 2 ? ['+', '−'] : tier < 3 ? ['+', '−', '×'] : ['+', '−', '×', '÷']), hi = [0, 12, 40, 60, 90, 99][tier];
    if (op === '+') { const a = r.int(2, hi), b = r.int(2, hi); return [a, op, b, a + b]; }
    if (op === '−') { const a = r.int(5, hi + 8), b = r.int(1, a - 1); return [a, op, b, a - b]; }
    const m = [0, 5, 9, 12, 12, 15][tier], b = r.int(2, 9), c = r.int(2, m);
    return op === '×' ? [c, op, b, c * b] : [c * b, op, b, c];
  };
  const kind = r();
  if (kind < .5) {
    let [a, op, b, v] = pair(), txt = `${a} ${op} ${b}`;
    if (tier >= 4 && r() < .5) { const c = r.int(2, 9), plus = r() < .5 || v < c; v = plus ? v + c : v - c; txt += ` ${plus ? '+' : '−'} ${c}`; }
    const o = near(v); return { txt, opts: o, ans: o.indexOf(v), kind: 'sum' };
  }
  if (kind < .76) {
    const ops = ['+', '−', '×', '÷'], ev = (a, o, b) => o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : a / b;
    for (;;) { const [a, op, b, v] = pair(); if (ops.filter(o => ev(a, o, b) === v).length === 1) return { txt: `${a} ? ${b} = ${v}`, opts: ops, ans: ops.indexOf(op), kind: 'op' }; }
  }
  const [a, o, b, v] = pair(), w = Math.max(1, v + r.pick([0, 0, 1, -1, 2, -2, 5, -5])), side = r() < .5 ? [`${a} ${o} ${b}`, w] : [w, `${a} ${o} ${b}`], L = typeof side[0] === 'number' ? w : v, R = typeof side[0] === 'number' ? v : w;
  return { txt: `${side[0]}  ?  ${side[1]}`, opts: ['<', '=', '>'], ans: L < R ? 0 : L === R ? 1 : 2, kind: 'cmp' };
}

const COLS = ['blue', 'yellow', 'red', 'green'], SHAPES = ['circle', 'square', 'triangle', 'star'], RULES = ['Color', 'Meaning', 'Shape'];
function genShift(r, rule) {
  const cards = r.shuffle(COLS).map((c, i, a) => ({ c, s: null })), ss = r.shuffle(SHAPES); cards.forEach((c, i) => c.s = ss[i]);
  const [i, w, s] = r.shuffle([0, 1, 2, 3]); // ink, word and shape always point at three different cards
  return { ink: cards[i].c, word: cards[w].c, shape: cards[s].s, cards, ans: { Color: i, Meaning: w, Shape: s }[rule] };
}

/* ---------- runtime shared by all games ---------- */
let G = null;
function killGame() { if (G) { G.dead = true; cancelAnimationFrame(G.raf); G = null; } document.body.classList.remove('playing'); }

function runtime(mode, scoreMode, onQuit) {
  const g = { mode, events: [], st: Score.start(), jobs: [], ticks: [], t: 0, last: performance.now(), paused: false, dead: false, keys: null };
  const ui = {
    score: h('div', { class: 'score num' }, fmt(0)), k: h('div', { class: 'k' }, t('score')), streak: h('div', { class: 'streak num ltr' }, '×' + digits('1.0')),
    side: h('div', { class: 'num', style: 'min-width:52px;text-align:end;font-weight:700' }), bar: h('i'), stage: h('section', { class: 'stage', 'aria-label': t(mode) })
  };
  g.ui = ui; g.barBox = h('div', { class: 'bar', 'aria-hidden': 'true' }, ui.bar); g.top = h('div');
  g.el = h('div', { class: 'game' },
    h('div', { class: 'hud' }, h('button', { class: 'icon-btn', 'aria-label': t('leave'), title: t('leave'), onclick: onQuit }, icon('x')), h('div', {}, ui.score, ui.k), ui.streak, ui.side),
    g.top, g.barBox, ui.stage);
  g.after = (ms, f) => g.jobs.push({ at: g.t + ms, f });
  g.setBar = f => { ui.bar.style.transform = `scaleX(${clamp(f, 0, 1)})`; g.barBox.classList.toggle('low', f < .2); };
  g.hud = () => { ui.score.textContent = fmt(g.st.score); ui.streak.textContent = '×' + digits(Score.mult(g.st.streak).toFixed(1)); };
  g.record = e => { const d = Score.step(g.st, e); g.events.push(e); g.hud(); if (e.ok) { Snd.ok(g.st.streak); buzz(12); } else { Snd.bad(); buzz([30, 40, 30]); } if (g.onScore) g.onScore(); return d; };
  g.pause = () => {
    if (g.paused || g.dead || !g.live) return; g.paused = true;
    const b = h('button', { class: 'btn primary', onclick: () => { box.remove(); g.paused = false; g.last = performance.now(); } }, t('resume'));
    const box = h('div', { class: 'pause' }, h('h2', { class: 'd3' }, t('paused')), h('p', { class: 'muted' }, t('pausedP')), b);
    ui.stage.append(box); b.focus();
  };
  const loop = now => {
    if (g.dead) return;
    const dt = Math.min(now - g.last, 250); g.last = now;
    if (!g.paused) { g.t += dt; for (const j of g.jobs.filter(j => j.at <= g.t)) { g.jobs.splice(g.jobs.indexOf(j), 1); if (!g.dead) j.f(); } if (!g.dead) g.ticks.forEach(f => f(g.t)); }
    g.raf = requestAnimationFrame(loop);
  };
  g.raf = requestAnimationFrame(loop);
  document.body.classList.add('playing');
  return G = g;
}
document.addEventListener('visibilitychange', () => { if (document.hidden && G) G.pause(); });
addEventListener('keydown', e => { if (G && G.keys && !G.paused && !document.querySelector('dialog[open]') && !e.ctrlKey && !e.metaKey && !e.altKey) G.keys(e); });

/* ---------- 1. Pattern Matrix ---------- */
function playPattern(g, { rng, levels, lives = 3, timed }, done) {
  let lv = levels ? levels[0] : 1, idx = 0, left = lives;
  const st = g.ui.stage, msg = h('p', { class: 'msg', 'aria-live': 'polite' }), box = h('div', { class: 'grid', role: 'group', 'aria-label': t('pattern') });
  st.replaceChildren(msg, box);
  const drawLives = () => { if (timed || levels) return; g.ui.side.replaceChildren(h('span', { class: 'lives', role: 'img', 'aria-label': t('lives', { n: fmt(left) }) }, [0, 1, 2].map(i => h('i', { class: i < left ? '' : 'off' })))); };
  drawLives();
  const round = () => {
    const p = genPattern(rng, lv), want = new Set(p.cells), got = [];
    let open = false, t0 = 0, focus = 0, lastTap = -999; const win = 2600 + p.cells.length * 950;
    box.style.gridTemplateColumns = `repeat(${p.n},1fr)`;
    const tiles = [...Array(p.n * p.n).keys()].map(i => h('button', { class: 'tile', 'aria-label': t('tileN', { r: fmt(Math.floor(i / p.n) + 1), c: fmt(i % p.n + 1) }), tabindex: i ? -1 : 0, onclick: () => tap(i) }, p.n === 3 && matchMedia('(hover:hover)').matches ? h('i', {}, digits(i + 1)) : null));
    box.replaceChildren(...tiles);
    msg.textContent = levels ? t('watch') : t('level', { n: fmt(lv) }) + '، '.replace('،', fa() ? '،' : ',') + t('watch');
    const step = clamp(620 - lv * 26, 340, 600);
    p.cells.forEach((c, i) => { g.after(480 + i * step, () => { tiles[c].classList.add('on'); Snd.tap(i); }); g.after(480 + i * step + step * .74, () => tiles[c].classList.remove('on')); });
    g.after(480 + p.cells.length * step + 120, () => { open = true; t0 = g.t; msg.textContent = t('recall', { n: fmt(p.cells.length) }); if (document.activeElement === document.body || box.contains(document.activeElement)) tiles[0].focus({ preventScroll: true }); });
    const tick = () => { if (!open) { if (!timed && !levels) g.setBar(1); return; } const f = 1 - (g.t - t0) / win; if (!timed && !levels) g.setBar(f); if (f <= 0) end(false, t('timeUp')); };
    g.ticks.push(tick);
    function tap(i) {
      if (!open || g.paused || got.includes(i) || g.t - lastTap < 90) return; lastTap = g.t;
      if (want.has(i)) { got.push(i); tiles[i].classList.add('hit'); Snd.tap(got.length); if (got.length === p.cells.length) end(true); }
      else { tiles[i].classList.add('miss'); end(false, t('wrong')); }
    }
    function end(ok, why) {
      open = false; g.ticks.splice(g.ticks.indexOf(tick), 1);
      const el = g.t - t0, order = ok && got.every((c, i) => c === p.cells[i]);
      if (!ok) p.cells.forEach(c => { if (!got.includes(c)) tiles[c].classList.add('reveal'); });
      const d = g.record({ m: 'pattern', ok, n: p.cells.length, lv, order, left: Math.round(clamp(1 - el / win, 0, 1) * 100) / 100, rt: Math.max(80, Math.round(el / Math.max(1, ok ? p.cells.length : got.length + 1))) });
      msg.textContent = ok ? `${order ? t('goodOrder') : t('good')} ${signed(d)}` : why;
      idx++;
      if (levels) { if (idx >= levels.length) return g.after(1000, done); lv = levels[idx]; }
      else if (ok) lv++; else if (!timed) { left--; drawLives(); if (left <= 0) return g.after(1300, done); } else lv = Math.max(1, lv - 1);
      g.after(ok ? 750 : 1300, round);
    }
    g.keys = e => {
      if (/^[1-9]$/.test(e.key) && p.n === 3) { tap(+e.key - 1); return; }
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: p.n, ArrowUp: -p.n }[e.key]; if (!mv) return;
      e.preventDefault(); const nx = focus + mv; if (nx < 0 || nx >= tiles.length || (Math.abs(mv) === 1 && Math.floor(nx / p.n) !== Math.floor(focus / p.n))) return;
      tiles[focus].tabIndex = -1; focus = nx; tiles[focus].tabIndex = 0; tiles[focus].focus();
    };
  };
  round();
}

/* ---------- options shared by the two sprint games ---------- */
function choices(g, nodes, labels, ans, cls, onPick) {
  const at = g.t; let used = false;
  const refocus = [...g.ui.stage.querySelectorAll('.opt')].indexOf(document.activeElement);
  const btns = nodes.map((n, i) => h('button', { class: 'opt', 'aria-label': labels[i], onclick: () => pick(i) }, h('small', { class: 'hs', 'aria-hidden': 'true' }, digits(i + 1)), n));
  function pick(i) { const rt = Math.round(g.t - at); if (used || g.paused || rt < 130 || !btns[i]) return; used = true; const ok = i === ans; btns[i].classList.add(ok ? 'good' : 'bad'); if (!ok) btns[ans].classList.add('good'); onPick(ok, rt); }
  g.keys = e => { if (/^[1-4]$/.test(e.key)) { e.preventDefault(); pick(+e.key - 1); } };
  const box = h('div', { class: 'opts ' + cls }, btns);
  if (refocus >= 0) g.after(0, () => btns[refocus] && btns[refocus].focus());
  return box;
}

/* ---------- 2. Speed Logic ---------- */
function playSpeed(g, { rng, tiers }, done) {
  let tier = 1, i = 0, up = 0;
  const next = () => {
    if (tiers) { if (i >= tiers.length) return done(); tier = tiers[i]; }
    i++;
    const q = genSpeed(rng, tier), say = { '<': '<', '=': '=', '>': '>' };
    const box = choices(g, q.opts.map(o => h('span', { class: 'ltr' }, digits(o))), q.opts.map(o => digits(o)), q.ans, q.opts.length === 3 ? 'three' : '', (ok, rt) => {
      g.record({ m: 'speed', ok, rt, tier });
      if (!tiers) { if (ok) { if (++up >= 3) { up = 0; tier = Math.min(5, tier + 1); } } else { up = 0; tier = Math.max(1, tier - 1); } }
      g.after(ok ? 170 : 620, next);
    });
    g.ui.stage.replaceChildren(h('div', { class: 'expr', role: 'status' }, digits(q.txt)), box);
  };
  next();
}

/* ---------- 3. Rule Shift ---------- */
function playShift(g, { rng, trials }, done) {
  let i = 0, rule = rng.pick(RULES), left = rng.int(3, 4), sw = false;
  const next = () => {
    if (trials && i >= trials) return done();
    if (left === 0) { rule = rng.pick(RULES.filter(x => x !== rule)); left = rng.int(2, 5); sw = true; } else sw = false;
    left--; i++;
    const q = genShift(rng, rule), isSw = sw;
    const box = choices(g, q.cards.map(c => shape(c.s, c.c, 46)), q.cards.map(c => `${t(c.c)}، ${t(c.s)}`.replace('،', fa() ? '،' : ',')), q.ans, '', (ok, rt) => { g.record({ m: 'shift', ok, rt, sw: isSw, rule }); g.after(ok ? 170 : 620, next); });
    const stim = h('div', { class: 'stim', role: 'img', 'aria-label': t('stimA', { c: t(q.ink), s: t(q.shape), w: t(q.word) }) }, shape(q.shape, q.ink, 148), h('span', { 'aria-hidden': 'true' }, t(q.word)));
    g.ui.stage.replaceChildren(h('div', { class: 'rule' + (isSw ? ' new' : ''), role: 'status' }, t('rule' + rule)), stim, box);
    if (isSw) Snd.tick();
  };
  next();
}
const PLAY = { pattern: playPattern, speed: playSpeed, shift: playShift };

/* ---------- flow: intro, countdown, play, submit, result ---------- */
const view = () => $('#main');
const setView = (...n) => { view().replaceChildren(...n); scrollTo(0, 0); };

function showIntro(mode) {
  killGame();
  const go = h('button', { class: 'btn primary', onclick: () => mode === 'duel' ? matchmake() : launch(mode) }, mode === 'duel' ? t('findMatch') : t('start'));
  setView(h('div', { class: 'wrap game' }, h('button', { class: 'btn sm', onclick: () => nav('play') }, t('home')),
    h('div', { class: 'intro' }, h('div', { class: 'art' }, art(mode)), h('h1', { class: 'd2', tabindex: -1 }, t(mode)),
      h('ul', {}, I18N['rules' + mode[0].toUpperCase() + mode.slice(1)][fa() ? 1 : 0].map(x => h('li', {}, icon('check', 18), x))),
      h('p', { class: 'hint hm' }, t(mode === 'pattern' ? 'keysPattern' : 'keysOpts')), go)));
  go.focus({ preventScroll: true });
}

function countdown(g, then) {
  g.setBar(1);
  [3, 2, 1].forEach((n, i) => g.after(i * 620, () => { g.ui.stage.replaceChildren(h('div', { class: 'count' }, fmt(n))); Snd.tick(); }));
  g.after(1860, () => { Snd.go(); g.live = true; then(); });
}

async function launch(mode) {
  killGame();
  const day = utcDay(), g = runtime(mode, mode, () => { killGame(); nav('play'); });
  setView(h('div', { class: 'wrap' }, g.el));
  const ready = Srv.start(mode, mode === 'daily' ? 'daily-' + day : null);
  countdown(g, async () => {
    const m = (await ready).body; if (g.dead) return;
    let over = false; const end = () => { if (!over) { over = true; finish(g, m, mode); } };
    if (mode === 'daily') return playDaily(g, day, end);
    const rng = prng(m.seed);
    if (mode === 'pattern') return playPattern(g, { rng }, end);
    clockBar(g, 60, end); PLAY[mode](g, { rng }, end);
  });
}
function clockBar(g, secs, end) {
  const t0 = g.t; let last = -1;
  g.ticks.push(() => { const l = secs - (g.t - t0) / 1000, s = Math.max(0, Math.ceil(l)); g.setBar(l / secs); if (s !== last) { last = s; g.ui.side.textContent = t('sec', { n: fmt(s) }); if (s === 10) say(t('secLeft', { n: fmt(10) })); if (s <= 3 && s > 0) Snd.tick(); } if (l <= 0) end(); });
}
function playDaily(g, day, end) {
  const seq = [[playPattern, { levels: [2, 3, 4] }], [playSpeed, { tiers: [1, 1, 2, 2, 3, 3, 3, 4, 4, 5] }], [playShift, { trials: 10 }]];
  const run = i => { if (i > 2) return end(); g.keys = null; g.ui.side.textContent = digits(i + 1) + '/' + digits(3); say(t('stageOf', { n: fmt(i + 1) })); seq[i][0](g, { rng: prng(day + ':' + i), ...seq[i][1] }, () => run(i + 1)); };
  g.ticks.push(() => g.setBar(1 - g.events.length / 23));
  run(0);
}

function stats(events, st) {
  const ok = events.filter(e => e.ok), avg = a => a.length ? Math.round(a.reduce((s, e) => s + e.rt, 0) / a.length) : 0;
  const sh = ok.filter(e => e.m === 'shift'), a = sh.filter(e => e.sw), b = sh.filter(e => !e.sw);
  return { acc: events.length ? Math.round(ok.length / events.length * 100) : 0, rt: avg(ok), best: st.best, n: events.length, sw: a.length > 1 && b.length > 1 ? avg(a) - avg(b) : null };
}

async function finish(g, m, mode, duel) {
  const { events } = g; let st = g.st;
  killGame();
  if (!events.length && !duel) { setView(h('div', { class: 'wrap res' }, h('div', { class: 'empty' }, h('h1', { class: 'd2' }, t('resDone')), h('p', {}, t('noAnswers')), h('button', { class: 'btn primary', onclick: () => showIntro(mode) }, t('playAgain'))))); return; }
  const real = duel ? duel.sub : mode;
  Score.finish(st, real);
  setView(h('div', { class: 'wrap res' }, h('div', { class: 'empty', role: 'status' }, t('checking'))));
  const res = await Srv.submit({ matchId: m.matchId, token: m.token, score: st.score, events });
  const ok = res.status === 200, s = stats(events, st);
  const prevBest = bestOf(mode), e = { id: m.matchId, ts: Date.now(), mode, sub: duel && duel.sub, score: st.score, acc: s.acc, rt: s.rt, d: null, elo: S.elo, ver: ok ? 'ok' : 'flag' };
  const extra = { won: null };
  if (duel) {
    const W = st.score > duel.score ? 1 : st.score === duel.score ? .5 : 0, c = eloCalc(S.elo, duel.elo, W), was = S.elo;
    S.elo = Math.max(100, S.elo + c.d); e.d = S.elo - was; e.elo = S.elo;
    Object.assign(extra, { W, E: c.E, d: e.d, was, now: S.elo, up: tierOf(S.elo).min > tierOf(was).min });
    Srv.ws(m.matchId, { type: 'match_end', you: st.score, opponent: duel.score, eloDelta: e.d });
  }
  let first = false;
  if (mode === 'daily' && ok) {
    const d = utcDay(m.at); first = !today();
    if (first) { S.daily.streak = S.daily.last === dayShift(-1) ? S.daily.streak + 1 : 1; S.daily.last = utcDay(); S.daily.days[utcDay()] = { score: st.score, marks: events.map(x => [x.m[0] === 'p' ? 'p' : x.m === 'speed' ? 's' : 'r', x.ok ? 1 : 0]) }; }
  }
  if (mode !== 'daily' || first) { S.hist.push(e); if (S.hist.length > 100) S.hist.shift(); }
  save();
  const got = [];
  if (duel && extra.W === 1) got.push('win'); if (st.best >= 5) got.push('streak');
  if (['speed', 'shift'].includes(real) && s.acc >= 80 && s.n >= 10 && s.rt < 600) got.push('reflex');
  if (S.daily.streak >= 3) got.push('daily');
  { let run = 0, mx = 0; events.forEach(x => { run = x.m === 'pattern' && x.ok ? run + 1 : 0; mx = Math.max(mx, run); }); if (mx >= 5) got.push('matrix'); }
  showResult({ mode, real, st, s, ok, res, duel, extra, best: !duel && ok && st.score > prevBest && prevBest > 0, events });
  got.forEach(unlock);
}
function unlock(k) { if (S.ach[k]) return; S.ach[k] = Date.now(); save(); toast(t('unlocked', { t: t('a_' + k) }), 'ok'); }
const bestOf = mode => Math.max(0, ...S.hist.filter(x => x.mode === mode && x.ver !== 'flag').map(x => x.score));

function shareText() {
  const d = today(); if (!d) return '';
  const row = k => d.marks.filter(m => m[0] === k).map(m => m[1] ? '🟩' : '🟥').join('');
  return `${t('brand')} ${utcDay()}\n${t('score')}: ${fmt(d.score)}\n🧠 ${row('p')}\n⚡ ${row('s')}\n🎯 ${row('r')}\n🔥 ${fmt(S.daily.streak)}`;
}
async function copyShare() { try { await navigator.clipboard.writeText(shareText()); toast(t('copied'), 'ok'); } catch { toast(t('copyFail'), 'warn'); } }

let lastResult = null;
function showResult(r) {
  lastResult = r;
  const { mode, real, st, s, ok, duel, extra, best } = r, P = st.parts;
  const head = duel ? t(extra.W === 1 ? 'win' : extra.W ? 'draw' : 'loss') : t('resDone');
  const parts = [['bBase', P.base], ['bSpeed', P.speed], ['bStreak', P.streak], ['bOrder', P.order], ['bSwitch', P.sw], ['bPerfect', P.perfect], ['bPenalty', P.penalty]].filter(x => x[1]);
  const box = h('div', { class: 'wrap res' },
    h('div', { class: 'res-top' }, h('h1', { class: 'd2', tabindex: -1 }, head), h('div', { class: 'big num' }, fmt(st.score)), h('p', { class: 'muted' }, duel ? `${t('duel')} (${t(duel.sub)})` : t(mode)),
      h('div', { class: 'row' }, best ? h('span', { class: 'badge warn' }, t('newBest')) : null, h('span', { class: 'badge ' + (ok ? 'ok' : 'err') }, icon(ok ? 'check' : 'flag', 14), t(ok ? 'verified' : 'flagged'))),
      ok ? h('p', { class: 'small muted' }, t('verifiedP', { n: fmt(s.n) })) : null),
    duel ? duelBox(r) : null,
    h('dl', { class: 'stats' }, [['accuracy', pct(s.acc)], ['avgRt', msTxt(s.rt)], ['bestStreak', fmt(s.best)], ['answers', fmt(s.n)]].map(([k, v]) => h('div', {}, h('dt', {}, t(k)), h('dd', { class: 'num' }, v)))),
    s.sw != null ? h('p', { class: 'small muted', style: 'text-align:center;margin-block-end:18px' }, s.sw > 0 ? t('switchCost', { n: fmt(s.sw) }) : t('switchNone')) : null,
    h('div', { class: 'break' }, parts.map(([k, v]) => h('div', {}, h('span', {}, t(k)), N(signed(v)))), h('div', {}, h('span', {}, t('bTotal')), N(fmt(st.score)))),
    mode === 'daily' && today() ? h('div', { class: 'share-card' }, shareText()) : null,
    h('div', { class: 'row' },
      mode === 'daily' ? h('button', { class: 'btn primary', onclick: copyShare }, t('share')) : h('button', { class: 'btn primary', onclick: () => duel ? matchmake(duel) : launch(mode) }, t(duel ? 'rematch' : 'playAgain')),
      h('button', { class: 'btn', onclick: () => { boardF.mode = duel ? 'all' : mode; nav('board'); } }, t('seeRank')), h('button', { class: 'btn', onclick: () => nav('play') }, t('home'))));
  route = 'result'; setView(box); $('h1', box).focus({ preventScroll: true });
  if (r.seen) return; r.seen = true;
  say(`${head}. ${t('score')} ${fmt(st.score)}`);
  if (duel ? extra.W === 1 : best || P.perfect) { celebrate(); Snd.win(); } else if (duel && !extra.W) Snd.lose(); else Snd.go();
  if (extra.up) toast(t('rankUp', { t: tierName(tierOf(S.elo)) }), 'ok');
}
function duelBox({ st, duel, extra: x }) {
  return h('div', { class: 'elo-box' },
    h('div', { class: 'duel', style: 'margin:0' }, h('div', { class: 'side' }, avatar(S.handle, 44), h('div', {}, h('b', {}, S.handle), N(fmt(st.score)))), h('b', {}, digits('–')), h('div', { class: 'side' }, avatar(duel.name, 44), h('div', {}, h('b', {}, duel.name), N(fmt(duel.score))))),
    h('div', { class: 'row', style: 'justify-content:space-between' }, h('div', {}, h('div', {}, t('thElo')), h('div', { class: 'big2' }, N(signed(x.d)))), h('div', { class: 'row' }, emblem(tierOf(x.now), 44), h('div', {}, h('div', {}, t('eloNew', { n: fmt(x.now) })), h('b', {}, tierName(tierOf(x.now)))))),
    h('code', {}, `E  = 1 / (1 + 10^((${duel.elo} − ${x.was}) / 400)) = ${x.E.toFixed(3)}\nΔR = round(32 × (${x.W} − ${x.E.toFixed(3)})) = ${x.d >= 0 ? '+' : ''}${x.d}`),
    h('p', { class: 'small' }, t('eloWhy')));
}

/* ---------- ranked 1v1 ---------- */
async function matchmake(again) {
  killGame(); const tag = {}; matchmake.tag = tag;
  const alive = () => matchmake.tag === tag;
  const sub = again ? again.sub : MODES[Math.floor(Math.random() * 3)];
  const side = (n, e) => h('div', { style: 'text-align:center;display:grid;justify-items:center;gap:8px;min-width:0' }, avatar(n, 84), h('b', { style: 'font-size:19px;line-height:1.4' }, n), h('span', { class: 'badge warn' }, `${tierName(tierOf(e))} `, N(fmt(e))));
  const status = h('p', { class: 'd3', role: 'status', style: 'text-align:center' }, again ? t('found') : t('searching', { n: fmt(S.elo) })), oppBox = h('div', { style: 'text-align:center' }, h('div', { style: 'width:84px;height:84px;border:3px dashed var(--line-strong);border-radius:22px;margin:auto' }));
  setView(h('div', { class: 'wrap game', style: 'display:grid;gap:36px;padding-block-start:56px' }, status, h('div', { style: 'display:grid;grid-template-columns:1fr auto 1fr;align-items:start;gap:14px' }, side(S.handle, S.elo), h('span', { class: 'd2', style: 'color:var(--gold-ink);margin-block-start:14px' }, fa() ? 'با' : 'vs'), oppBox), h('p', { class: 'muted', style: 'text-align:center' }, t(sub)), h('button', { class: 'btn', style: 'justify-self:center', onclick: () => { matchmake.tag = null; nav('play'); } }, t('cancel'))));
  const m = (await Srv.start(sub)).body, r = prng(m.seed + 'opp');
  if (!again) await sleep(1300 + Math.random() * 900);
  if (!alive()) return;
  const [name] = r.pick(POOL.filter(p => p[0] !== 'x_autoplay_x')), o = again ? { name: again.name, elo: again.elo, sub } : { name, elo: S.elo + r.int(-70, 70), sub };
  oppBox.replaceChildren(side(o.name, o.elo), h('div', { class: 'small muted', style: 'margin-block-start:6px' }, t('sim')));
  status.textContent = t('found'); Snd.go();
  Srv.ws(m.matchId, { type: 'match_found', opponent: { name: o.name, elo: o.elo }, game: sub });
  await sleep(1500); if (!alive()) return;
  playDuel(m, o, r);
}
/* Opponent answers land at human-like intervals; the total follows from rating plus luck. */
function oppPlan(r, sub, elo) {
  const base = { pattern: 2300, speed: 2300, shift: 3100 }[sub], total = base * (.3 + .7 * (elo / 1200) ** 1.7) * (.78 + r() * .46), gap = { pattern: 5.2, speed: 2.1, shift: 1.55 }[sub], w = [];
  let at = gap * .9; while (at < 44.4) { w.push([at, r() < .16 ? 0 : .5 + r() * .5 + at / 45]); at += gap * (.65 + r() * .75); }
  const sum = w.reduce((a, x) => a + x[1], 0) || 1; let acc = 0;
  return w.map(([a, x]) => { acc += total * x / sum; return [a, Math.round(acc / 5) * 5]; });
}
function playDuel(m, o, r) {
  const g = runtime('duel', o.sub, () => { killGame(); nav('play'); }), plan = oppPlan(r, o.sub, o.elo);
  const you = h('i'), opp = h('i'), oS = h('span', { class: 'num ltr' }, fmt(0)), yS = h('span', { class: 'num ltr' }, fmt(0)); o.score = 0;
  g.top.append(h('div', { class: 'duel' }, h('div', { class: 'side' }, avatar(S.handle, 38), h('div', {}, h('b', {}, S.handle), yS)), h('span', { class: 'badge plain' }, t(o.sub)), h('div', { class: 'side' }, avatar(o.name, 38), h('div', {}, h('b', {}, o.name), oS)),
    h('div', { class: 'track' }, h('div', { class: 'bar' }, you), h('div', { class: 'bar opp' }, opp))));
  const draw = () => { const top = Math.max(1600, g.st.score, o.score) * 1.08; you.style.transform = `scaleX(${g.st.score / top})`; opp.style.transform = `scaleX(${o.score / top})`; yS.textContent = fmt(g.st.score); oS.textContent = fmt(o.score); };
  you.style.transition = opp.style.transition = 'transform .3s'; draw(); g.onScore = draw;
  setView(h('div', { class: 'wrap' }, g.el));
  countdown(g, () => {
    const t0 = g.t; let over = false, sent = 0;
    const end = () => { if (over) return; over = true; o.score = plan.length ? plan[plan.length - 1][1] : 0; finish(g, m, 'duel', o); };
    clockBar(g, 45, end);
    g.ticks.push(() => { const s = (g.t - t0) / 1000; while (plan[0] && plan.length > 1 && plan[0][0] <= s) { o.score = plan.shift()[1]; draw(); } if (plan.length === 1 && plan[0][0] <= s && o.score !== plan[0][1]) { o.score = plan[0][1]; draw(); } if (s - sent >= 5) { sent += 5; Srv.ws(m.matchId, { type: 'tick', t: sent, you: g.st.score, opponent: o.score }); } });
    PLAY[o.sub](g, { rng: prng(m.seed), timed: true }, end);
  });
}
