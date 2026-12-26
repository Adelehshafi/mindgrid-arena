/* ---------- toast ---------- */
function toast(text, kind = 'ok', code) {
  const box = $('#toasts'), pill = { ok: 'p2', warn: 'p5', err: 'p4' }[kind];
  const n = h('div', { class: 'toast' }, h('span', { class: 'code-pill ' + pill }, code || (kind === 'ok' ? 'OK' : '!')), h('span', {}, text));
  while (box.children.length > 2) box.firstChild.remove();
  box.append(n); say(text);
  if (box.showPopover) { try { if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); } catch { /* stays inline */ } }
  setTimeout(() => { n.remove(); if (!box.children.length && box.hidePopover) try { box.hidePopover(); } catch { /* already closed */ } }, 4200);
}

/* ---------- routing ---------- */
let route = 'play';
const VIEWS = { play: viewHome, board: viewBoard, profile: viewProfile };
function nav(r, keepScroll) {
  matchmake.tag = null; killGame(); route = r; const y = scrollY;
  try { history.replaceState(null, '', location.pathname + location.search + (r === 'play' ? '' : '#' + r)); } catch { /* file preview */ }
  VIEWS[r](); chrome(); if (keepScroll) scrollTo(0, y);
}
function go(mode) { route = 'intro:' + mode; matchmake.tag = null; showIntro(mode); chrome(); }

/* ---------- header, tabs, footer ---------- */
function chrome() {
  const D = document.documentElement; D.lang = S.lang; D.dir = fa() ? 'rtl' : 'ltr'; D.dataset.theme = S.theme; document.title = t('title');
  $('meta[name=theme-color]').content = S.theme === 'dark' ? '#0D1117' : '#F7F5F0';
  const items = [['play', 'navPlay', 'play'], ['board', 'navBoard', 'board'], ['profile', 'navPro', 'user']], cur = r => route === r ? 'page' : null;
  $('#skip').textContent = t('skip');
  $('#top').replaceChildren(h('div', { class: 'top-in' },
    h('button', { class: 'brand', onclick: () => nav('play'), 'aria-label': t('brand') }, svg('<svg width="34" height="34" viewBox="0 0 34 34"><rect width="34" height="34" rx="9" fill="#0F6A5E"/><g fill="#fff"><rect x="7" y="7" width="6" height="6" rx="1.6"/><rect x="14" y="14" width="6" height="6" rx="1.6"/><rect x="21" y="7" width="6" height="6" rx="1.6"/><rect x="7" y="21" width="6" height="6" rx="1.6"/><rect x="21" y="21" width="6" height="6" rx="1.6"/><rect x="7" y="14" width="6" height="6" rx="1.6"/></g><rect x="21" y="14" width="6" height="6" rx="1.6" fill="#F2C76B"/></svg>'), h('span', {}, t('brand'))),
    h('nav', { class: 'nav', 'aria-label': t('navPlay') }, items.map(([r, k]) => h('button', { 'aria-current': cur(r), onclick: () => nav(r) }, t(k)))),
    h('div', { class: 'tools' },
      h('button', { class: 'kbtn', onclick: openPalette, 'aria-label': t('search') }, icon('search', 18), h('span', {}, t('search')), h('kbd', {}, 'Ctrl K')),
      h('div', { class: 'seg', role: 'group', 'aria-label': t('lang') }, [['en', 'EN', 'English'], ['fa', 'FA', 'فارسی']].map(([l, x, n]) => h('button', { 'aria-pressed': String(S.lang === l), 'aria-label': n, onclick: () => setLang(l) }, x))),
      h('button', { class: 'icon-btn', 'aria-label': t('sound'), 'aria-pressed': String(!S.muted), title: t('sound'), onclick: toggleSound }, icon(S.muted ? 'mute' : 'sound')),
      h('button', { class: 'icon-btn', 'aria-label': t('theme'), 'aria-pressed': String(S.theme === 'dark'), title: t('theme'), onclick: toggleTheme }, icon(S.theme === 'dark' ? 'sun' : 'moon')),
      h('button', { class: 'icon-btn tour-btn', 'aria-label': t('tour'), title: t('tour'), onclick: () => startTour() }, icon('help')))));
  $('#tabs').setAttribute('aria-label', t('navPlay') + ' / ' + t('navPro'));
  $('#tabs').replaceChildren(...items.map(([r, k, i]) => h('button', { 'aria-current': cur(r), onclick: () => nav(r) }, icon(i, 21), t(k === 'navBoard' ? 'navBoardS' : k))));
  $('#foot').replaceChildren(h('div', { class: 'wrap' }, h('p', {}, t('footer')), h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => startTour() }, t('tour')), h('button', { class: 'btn sm', onclick: () => openInspector(3) }, raw('inTabs')[3]))));
  $('#insp-btn').setAttribute('aria-label', t('inspector'));
}
const redraw = () => { if (G) return chrome(); if (route.startsWith('intro:')) { showIntro(route.slice(6)); return chrome(); } if (route === 'result' && lastResult) { showResult(lastResult); return chrome(); } nav(VIEWS[route] ? route : 'play', true); };
function setLang(l) { S.lang = l; guestName(); save(); if (Q.has('lang')) { Q.set('lang', l); try { history.replaceState(null, '', location.pathname + '?' + Q + location.hash); } catch { /* file preview */ } } redraw(); if ($('#insp').open) drawInspector(); }
function toggleTheme() { S.theme = S.theme === 'dark' ? 'light' : 'dark'; save(); chrome(); if (route === 'profile') nav('profile', true); }
function toggleSound() { S.muted = !S.muted; save(); chrome(); if (!S.muted) Snd.ok(2); if (route === 'profile') nav('profile', true); }

/* ---------- home ---------- */
function warmup() {
  const msg = h('p', { role: 'status' }, t('warm0')), btn = h('button', { class: 'btn sm primary', onclick: run }, t('warmGo'));
  let on = [], got = [], open = false;
  const tiles = [...Array(9).keys()].map(i => h('button', { class: 'tile', disabled: true, 'aria-label': t('tileN', { r: fmt(Math.floor(i / 3) + 1), c: fmt(i % 3 + 1) }), onclick: () => tap(i) }));
  [0, 4, 5, 7].forEach(i => tiles[i].classList.add('on'));
  async function run() {
    btn.hidden = true; got = []; open = false; on = prng(Math.random()).shuffle([...Array(9).keys()]).slice(0, 4); msg.textContent = t('warm1');
    tiles.forEach(x => { x.className = 'tile'; x.disabled = true; });
    await sleep(420);
    for (const [k, i] of on.entries()) { tiles[i].classList.add('on'); Snd.tap(k); await sleep(400); tiles[i].classList.remove('on'); await sleep(100); }
    open = true; msg.textContent = t('warm2'); tiles.forEach(x => x.disabled = false);
  }
  function tap(i) {
    if (!open || got.includes(i)) return;
    if (on.includes(i)) { got.push(i); tiles[i].classList.add('hit'); Snd.tap(got.length + 2); if (got.length === 4) stop('warmOk', true); }
    else { tiles[i].classList.add('miss'); on.forEach(x => got.includes(x) || tiles[x].classList.add('reveal')); Snd.bad(); stop('warmNo'); }
  }
  function stop(k, ok) { open = false; msg.textContent = t(k); btn.hidden = false; btn.textContent = ok ? t('playX', { t: t('pattern') }) : t('again'); btn.onclick = null; if (ok) { Snd.win(); const b = btn.cloneNode(true); b.addEventListener('click', () => go('pattern')); btn.replaceWith(b); } tiles.forEach(x => x.disabled = true); }
  return h('section', { class: 'warm', 'aria-label': t('pattern') }, h('div', { class: 'warm-head' }, msg, btn), h('div', { class: 'grid', style: 'grid-template-columns:repeat(3,1fr)' }, tiles));
}

function viewHome() {
  const d = today(), tr = tierOf(S.elo), now = new Date(), wk = [...Array(7).keys()].map(i => dayShift(i - (now.getUTCDay() + (fa() ? 1 : 0)) % 7)), DN = fa() ? 'ی د س چ پ ج ش'.split(' ') : 'S M T W T F S'.split(' ');
  const next = POOL[hash32(utcDay()) % 30][0];
  setView(h('div', { class: 'wrap' },
    h('section', { class: 'hero' }, h('div', {}, h('h1', { class: 'd1' }, t('heroT')), h('p', { class: 'lead' }, t('heroP')), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => go('daily') }, t('playDaily')), h('button', { class: 'btn', onclick: () => go('duel') }, t('findMatch')))), warmup()),
    h('section', { class: 'band', id: 'games' }, h('h2', { class: 'd2' }, t('chooseT')), h('div', { class: 'play-grid' },
      h('article', { class: 'card feature daily', id: 't-daily' }, h('h3', { class: 'd3' }, t('daily')), h('p', {}, t('dailyD')),
        h('div', { class: 'week', role: 'img', 'aria-label': t('streakDays', { n: fmt(liveStreak()) }) }, wk.map((x, i) => h('span', { class: (S.daily.days[x] ? 'done ' : '') + (x === utcDay() ? 'today' : '') }, DN[new Date(x + 'T00:00Z').getUTCDay()]))),
        h('p', { class: 'num' }, d ? t('dailyDone', { n: fmt(d.score) }) + ' ' : '', t('streakDays', { n: fmt(liveStreak()) })), h('button', { class: 'btn', onclick: () => go('daily') }, t(d ? 'practice' : 'playDaily'))),
      h('article', { class: 'card feature', id: 't-duel' }, h('h3', { class: 'd3' }, t('duel')), h('p', { class: 'muted' }, t('duelD')),
        h('div', { class: 'versus' }, avatar(S.handle, 54), h('div', {}, h('b', {}, S.handle), h('span', { class: 'muted num' }, `${tierName(tr)} `, N(fmt(S.elo)))), h('span', { class: 'vs' }, fa() ? 'با' : 'vs'), avatar(next, 54)), h('button', { class: 'btn primary', onclick: () => go('duel') }, t('findMatch'))),
      MODES.map(m => h('button', { class: 'card gamerow', onclick: () => go(m) }, h('span', { class: 'art' }, art(m)), h('b', { class: 'd3' }, t(m)), h('span', { class: 'muted' }, t(m + 'D')),
        h('span', { class: 'best' }, h('span', {}, t({ pattern: 'trainsM', speed: 'trainsS', shift: 'trainsF' }[m])), h('span', {}, bestOf(m) ? [t('best') + ' ', h('b', { class: 'num' }, fmt(bestOf(m)))] : t('notPlayed'))))))),
    h('section', { class: 'band' }, h('h2', { class: 'd2', style: 'margin-block-end:6px' }, t('ladderT')), h('p', { class: 'muted', style: 'margin-block-end:22px' }, t('ladderP')),
      h('ol', { class: 'ladder' }, TIERS.map(x => h('li', { class: x === tr ? 'me' : '' }, emblem(x, 46), h('b', {}, tierName(x)), h('span', { class: 'num' }, x === tr ? `${t('you')} ${fmt(S.elo)}` : fmt(x.min) + '+')))))));
}

/* ---------- leaderboard ---------- */
const boardF = { mode: 'all', time: 'week', region: 'all', q: '' };
const RANGE = { pattern: [700, 5200, 480, 1100], speed: [1100, 9400, 1050, 2900], shift: [1300, 10800, 790, 1900], daily: [800, 4300, 900, 2100] };
function boardRows(mode, time) {
  if (mode === 'all') {
    const by = new Map();
    MODES.forEach(m => boardRows(m, time).forEach(r => { const o = by.get(r.name) || { ...r, score: 0, acc: 0, rt: 0, k: 0, ts: 0 }; o.score += r.score; o.acc += r.acc; o.rt += r.rt; o.k++; o.ts = Math.max(o.ts, r.ts); by.set(r.name, o); }));
    return [...by.values()].map(o => ({ ...o, acc: Math.round(o.acc / o.k), rt: Math.round(o.rt / o.k) }));
  }
  const [lo, hi, f, s] = RANGE[mode], span = { day: 1, week: 7, ever: 60 }[time] * 864e5, cap = { day: .78, week: .9, ever: 1 }[time];
  const rows = POOL.map(([name, reg], i) => { const r = prng([name, mode, time, time === 'ever' ? '' : utcDay()].join()), sk = clamp(prng('sk' + name)() * .75 + r() * .25, 0, 1); if (name === 'x_autoplay_x') return { name, reg, score: 48200, acc: 100, rt: 41, ts: Date.now() - 4e6, flag: true }; return { name, reg, score: Math.round((lo + (hi - lo) * sk ** 1.35) * cap / 10) * 10, acc: Math.round(71 + sk * 24 + r() * 4), rt: Math.round(s - (s - f) * sk + r() * 90), ts: Date.now() - Math.floor(r() * Math.min(span, Date.now() % 864e5 + (time === 'day' ? 0 : span))) }; });
  const mine = S.hist.filter(x => x.mode === mode && x.ver !== 'flag' && (time === 'ever' || (time === 'day' ? utcDay(x.ts) === utcDay() : x.ts > Date.now() - 6048e5))).sort((a, b) => b.score - a.score)[0];
  if (mine) rows.push({ name: S.handle, reg: 'you', score: mine.score, acc: mine.acc, rt: mine.rt, ts: mine.ts, me: true, sample: mine.ver === 'sample' });
  return rows;
}
const rankRows = rows => { rows.sort((a, b) => (a.flag ? 1 : 0) - (b.flag ? 1 : 0) || b.score - a.score || b.acc - a.acc || a.rt - b.rt || a.ts - b.ts); let n = 0; rows.forEach(r => r.rank = r.flag ? null : ++n); return rows; };
const ago = ts => { const x = Math.floor((Date.now() - ts) / 36e5); return x < 1 ? t('now') : x < 24 ? t('ago', { n: fmt(x) }) : t('agoD', { n: fmt(Math.floor(x / 24)) }); };

function viewBoard() {
  const body = h('div'), F = boardF, sel = (k, lab, opts) => h('label', { class: 'field' }, t(lab), h('select', { onchange: e => { F[k] = e.target.value; draw(true); } }, opts.map(([v, x]) => h('option', { value: v, selected: F[k] === v }, x))));
  const inp = h('input', { type: 'search', value: F.q, placeholder: t('searchPh'), maxlength: 30, oninput: e => { F.q = e.target.value; draw(); } });
  function draw(fetchIt) {
    if (fetchIt) Srv.board(new URLSearchParams({ mode: F.mode, period: F.time, region: F.region }).toString());
    const all = rankRows(boardRows(F.mode, F.time)), me = all.find(r => r.me), key = F.mode + F.time;
    let delta = 0; if (me) { const p = S.ranks[key] || {}; if (p.now !== me.rank) { S.ranks[key] = { now: me.rank, prev: p.now || me.rank }; save(); } delta = S.ranks[key].prev - me.rank; }
    const q = F.q.trim().toLocaleLowerCase(), rows = all.filter(r => (F.region === 'all' || r.reg === F.region || r.me) && r.name.toLocaleLowerCase().includes(q));
    const tr = r => h('tr', { class: (r.me ? 'me' : '') + (r.flag ? ' flag' : '') }, h('td', { class: 'num' }, r.rank ? fmt(r.rank) : '–', r.me && delta ? h('span', { class: delta > 0 ? 'up' : 'down', style: 'margin-inline-start:6px' }, (delta > 0 ? '↑' : '↓') + fmt(Math.abs(delta))) : null),
      h('td', {}, h('div', { class: 'pl' }, avatar(r.name, 32), h('span', {}, h('bdi', {}, r.name), r.me ? h('span', { class: 'muted' }, ` (${t('you')})`) : null))), h('td', { class: 'n num' }, h('b', {}, fmt(r.score))), h('td', { class: 'n num hs' }, pct(r.acc)), h('td', { class: 'n hm' }, msTxt(r.rt)), h('td', { class: 'hm muted' }, ago(r.ts)),
      h('td', {}, h('span', { class: 'badge ' + (r.flag ? 'err' : r.sample ? 'plain' : 'ok'), title: t(r.flag ? 'flagged' : 'verified') }, icon(r.flag ? 'flag' : 'check', 14), h('span', { class: r.flag || r.sample ? '' : 'hm' }, t(r.flag ? 'held' : r.sample ? 'sample' : 'verified')))));
    body.replaceChildren(...[
      !me ? h('div', { class: 'card row', style: 'justify-content:space-between;margin-block-end:14px' }, h('span', {}, t('noMine', { g: F.mode === 'all' ? t('anyGame') : t(F.mode) })), h('button', { class: 'btn sm primary', onclick: () => go(F.mode === 'all' ? 'pattern' : F.mode) }, t('start'))) : null,
      rows.length ? h('table', { class: 'tbl' }, h('caption', { class: 'sr' }, t('boardT')), h('thead', {}, h('tr', {}, [['thRank', ''], ['thPlayer', ''], ['score', 'n'], ['accuracy', 'n hs'], ['avgRt', 'n hm'], ['thWhen', 'hm'], ['thStatus', '']].map(([k, c]) => h('th', { class: c, scope: 'col' }, t(k))))), h('tbody', {}, rows.map(tr)))
        : h('div', { class: 'empty' }, h('p', {}, t('noRows')), h('button', { class: 'btn sm', onclick: () => { F.q = ''; F.region = 'all'; viewBoard(); } }, t('clear')))].filter(Boolean));
  }
  draw(true);
  setView(h('div', { class: 'wrap' }, h('div', { class: 'page-head' }, h('div', {}, h('h1', { class: 'd2' }, t('boardT')), h('p', { class: 'muted' }, t('boardP')))),
    h('div', { class: 'filters' }, sel('mode', 'fMode', [['all', t('all')], ...[...MODES, 'daily'].map(m => [m, t(m)])]), sel('time', 'fTime', [['day', t('tDay')], ['week', t('tWeek')], ['ever', t('tAll')]]), sel('region', 'fRegion', [['all', t('all')], ...['EU', 'NA', 'ME', 'AP', 'LA'].map(r => [r, t(r)])]), h('label', { class: 'field' }, t('fSearch'), inp)),
    h('p', { class: 'rulebar' }, t('tie') + ':', raw('tieOrder').map((x, i) => [i ? h('span', { 'aria-hidden': 'true' }, fa() ? '←' : '→') : null, h('b', {}, x)])), body));
}

/* ---------- profile ---------- */
function skills() {
  const H = S.hist.filter(x => x.ver !== 'flag'), of = m => H.filter(x => (x.sub || x.mode) === m).slice(-6), av = (a, f) => a.reduce((s, x) => s + f(x), 0) / a.length;
  const p = of('pattern'), s = of('speed'), f = of('shift'), last = H.slice(-8);
  const sd = last.length > 2 ? Math.sqrt(av(last, x => (x.acc - av(last, y => y.acc)) ** 2)) : null, c = v => Math.round(clamp(v, 4, 100));
  return [['trainsM', p.length ? c(av(p, x => x.score) / 38) : 0], ['trainsS', s.length ? c(118 - av(s, x => x.rt) / 28) : 0], ['trainsF', f.length ? c(av(f, x => x.acc) * 1.15 - av(f, x => x.rt) / 90) : 0], ['trainsC', sd == null ? 0 : c(100 - sd * 4 + Math.min(liveStreak(), 5) * 2)]];
}
function radar() {
  const K = skills(), P = [[0, -1], [1, 0], [0, 1], [-1, 0]], R = 92, pt = (i, v) => `${(P[i][0] * R * v / 100).toFixed(1)},${(P[i][1] * R * v / 100).toFixed(1)}`;
  const el = svg(`<svg viewBox="-196 -132 392 264" style="width:100%;max-width:430px;margin:auto"><g fill="none" stroke="var(--line)" stroke-width="1.5">${[25, 50, 75, 100].map(v => `<polygon points="${[0, 1, 2, 3].map(i => pt(i, v)).join(' ')}"/>`).join('')}<path d="M0-92V92M-92 0H92"/></g><polygon points="${K.map((k, i) => pt(i, k[1])).join(' ')}" fill="var(--accent)" fill-opacity=".22" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round"/>${K.map((k, i) => { const [x, y] = pt(i, k[1]).split(','); return `<circle cx="${x}" cy="${y}" r="5" fill="var(--accent)"/>`; }).join('')}</svg>`, K.map(k => `${t(k[0])}: ${fmt(k[1])}`).join(', '));
  K.forEach(([k, v], i) => { const T = document.createElementNS('http://www.w3.org/2000/svg', 'text'), pos = [[0, -108], [146, -4], [0, 120], [-146, -4]][i]; T.setAttribute('x', pos[0]); T.setAttribute('y', pos[1]); T.setAttribute('text-anchor', 'middle'); T.setAttribute('fill', 'var(--ink)'); T.setAttribute('font-size', '15'); T.setAttribute('font-weight', '650'); if (i % 2) [t(k), fmt(v)].forEach((s, n) => { const L = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'); L.setAttribute('x', pos[0]); if (n) L.setAttribute('dy', 20); L.textContent = s; T.append(L); });
    else T.textContent = `${t(k)} ${fmt(v)}`;
    el.append(T); });
  return el;
}
let sparkBy = 'elo';
function spark(H) {
  const df = new Intl.DateTimeFormat(fa() ? 'fa-IR' : 'en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const W = 640, Ht = 210, a = H.slice(-10), v = a.map(x => sparkBy === 'elo' ? x.elo : x.score), lo = Math.min(...v), hi = Math.max(...v), pad = Math.max((hi - lo) * .18, 8);
  const X = i => a.length < 2 ? W / 2 : 24 + i * (W - 48) / (a.length - 1), Y = n => 20 + (1 - (n - lo + pad) / (hi - lo + 2 * pad)) * (Ht - 40);
  const tip = h('p', { class: 'tip', 'aria-live': 'polite' }, t('sparkTip'));
  const el = svg(`<svg viewBox="0 0 ${W} ${Ht}" style="width:100%;direction:ltr"><path d="M0 ${Y(lo)}H${W}M0 ${Y(hi)}H${W}" stroke="var(--line)" stroke-dasharray="4 6"/><polyline points="${v.map((n, i) => X(i) + ',' + Y(n)).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
  el.removeAttribute('aria-hidden'); el.setAttribute('role', 'group');
  a.forEach((x, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'g'), show = () => { tip.textContent = `${t(x.mode)}، ${t(sparkBy === 'elo' ? 'rating' : 'score')} ${fmt(v[i])}، ${df.format(x.ts)}`.replace(/،/g, fa() ? '،' : ','); el.querySelectorAll('.dot').forEach(d => d.setAttribute('r', d.parentNode === c ? 9 : 5.5)); };
    c.append(...svg(`<svg><circle cx="${X(i)}" cy="${Y(v[i])}" r="24" fill="transparent"/><circle class="dot" cx="${X(i)}" cy="${Y(v[i])}" r="5.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="3"/></svg>`).childNodes);
    c.setAttribute('tabindex', 0); c.setAttribute('role', 'button'); c.setAttribute('aria-label', `${t(x.mode)} ${fmt(v[i])}, ${df.format(x.ts)}`);
    ['mouseenter', 'focus', 'click'].forEach(e => c.addEventListener(e, show)); el.append(c);
  });
  const mark = (n, k) => h('span', { class: 'num', style: `top:${(Y(n) / Ht * 100).toFixed(1)}%`, title: t(k, { n: fmt(n) }) }, fmt(n));
  return h('div', {}, h('div', { class: 'chart' }, h('div', { class: 'axis' }, mark(hi, 'axisMax'), hi > lo ? mark(lo, 'axisMin') : null), el), tip);
}
const badgeArt = { win: 'M14 12h20v8a10 10 0 01-20 0zM24 30v6M17 37h14', streak: 'M13 33l7-9 5 5 10-15', reflex: 'M26 9L14 27h9l-2 12 13-19h-9z', daily: 'M12 14h24v22H12zM12 21h24M18 10v6M30 10v6', matrix: 'M12 12h10v10H12zM26 12h10v10H26zM12 26h10v10H12zM26 26h10v10H26z', tester: 'M24 9l13 5v9c0 8-6 13-13 16-7-3-13-8-13-16v-9zM18 24l5 5 8-10' };

function csvCell(v) { let s = v == null ? '' : String(v); if (!/^-?\d+(\.\d+)?$/.test(s) && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }
function exportData(type) {
  const F = ['id', 'date', 'player', 'mode', 'score', 'accuracy_pct', 'avg_ms', 'elo_change', 'elo_after', 'integrity'], R = S.hist.map(x => [x.id, new Date(x.ts).toISOString(), S.handle, x.sub ? 'duel:' + x.sub : x.mode, x.score, x.acc, x.rt, x.d, x.elo, { ok: 'verified', flag: 'flagged', sample: 'sample' }[x.ver]]);
  const out = type === 'csv' ? '\ufeff' + [F, ...R].map(r => r.map(csvCell).join(',')).join('\r\n') : JSON.stringify(R.map(r => Object.fromEntries(r.map((v, i) => [F[i], v]))), null, 2);
  const f = `mindgrid-history.${type}`, u = URL.createObjectURL(new Blob([out], { type: type === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' })), a = h('a', { href: u, download: f });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); toast(t('exported', { f }), 'ok');
}

function viewProfile() {
  const tr = tierOf(S.elo), nx = TIERS[TIERS.indexOf(tr) + 1], H = S.hist, df = new Intl.DateTimeFormat(fa() ? 'fa-IR' : 'en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const name = h('input', { value: S.handle, maxlength: 18, 'aria-label': t('handle'), autocomplete: 'off' });
  const saveName = e => { e.preventDefault(); const v = name.value.normalize('NFC').trim().replace(/\s+/g, ' '); if (!/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._\-\u200c]{1,17}$/u.test(v)) return toast(t('badName'), 'warn'); S.handle = v; save(); toast(t('saved'), 'ok'); nav('profile', true); };
  const line = (l, c, sub) => h('div', { class: 'line' }, h('span', {}, l, sub ? h('span', { class: 'small muted', style: 'display:block' }, sub) : null), c), sw = (v, f, l) => h('button', { class: 'btn sm', role: 'switch', 'aria-checked': String(v), 'aria-label': l, onclick: f }, t(v ? 'on' : 'off'));
  const sk = skills(), sample = H.some(x => x.ver === 'sample');
  setView(h('div', { class: 'wrap' }, h('div', { class: 'page-head' }, h('h1', { class: 'd2' }, t('proT'))), h('div', { class: 'pro' },
    h('section', { class: 'card id' }, avatar(S.handle, 84), h('div', {}, h('b', { style: 'font-size:22px' }, h('bdi', {}, S.handle)), h('div', { class: 'elo num' }, fmt(S.elo)), h('span', { class: 'muted' }, t('rating'))), emblem(tr, 72),
      h('div', { class: 'next' }, h('b', {}, tierName(tr)), h('div', { class: 'bar' }, h('i', { style: `transform:scaleX(${nx ? clamp((S.elo - (tr.min || 800)) / (nx.min - (tr.min || 800)), .02, 1) : 1})` })), h('span', { class: 'small muted' }, nx ? t('toNext', { n: fmt(nx.min - S.elo), t: tierName(nx) }) : t('topTier')))),
    h('section', { class: 'card c5' }, h('h2', { class: 'd3' }, t('radarT')), radar(), sk.some(x => !x[1]) ? h('p', { class: 'small muted' }, t('radarEmpty')) : null),
    h('section', { class: 'card c7' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-block-end:14px' }, h('h2', { class: 'd3', style: 'margin:0' }, t('sparkT')), h('div', { class: 'seg' }, [['elo', 'rating'], ['score', 'score']].map(([k, l]) => h('button', { 'aria-pressed': String(sparkBy === k), onclick: () => { sparkBy = k; nav('profile', true); } }, t(l))))), H.length ? spark(H) : h('div', { class: 'empty' }, t('histEmpty'))),
    h('section', { class: 'card' }, h('h2', { class: 'd3' }, t('achT')), h('ul', { class: 'ach' }, Object.keys(badgeArt).map(k => h('li', { class: S.ach[k] ? '' : 'off' }, svg(`<svg width="54" height="54" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="var(--gold-soft)"/><path d="${badgeArt[k]}" fill="none" stroke="var(--gold-ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`), h('span', {}, h('b', {}, t('a_' + k)), h('span', { class: 'small' }, t('a_' + k + 'D'))))))),
    h('section', { class: 'card' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-block-end:8px' }, h('h2', { class: 'd3', style: 'margin:0' }, t('histT')), h('div', { class: 'row' }, h('button', { class: 'btn sm', disabled: !H.length, onclick: () => exportData('csv') }, t('expCsv')), h('button', { class: 'btn sm', disabled: !H.length, onclick: () => exportData('json') }, t('expJson')))),
      H.length ? [sample ? h('p', { class: 'small muted' }, t('sampleNote')) : null, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, [['fMode', ''], ['score', 'n'], ['accuracy', 'n hs'], ['avgRt', 'n hm'], ['thElo', 'n'], ['thDate', 'hm'], ['thStatus', '']].map(([k, c]) => h('th', { class: c, scope: 'col' }, t(k))))), h('tbody', {}, H.slice(-15).reverse().map(x => h('tr', {}, h('td', {}, t(x.mode), x.sub ? h('span', { class: 'small muted', style: 'display:block' }, t(x.sub)) : null), h('td', { class: 'n num' }, h('b', {}, fmt(x.score))), h('td', { class: 'n num hs' }, pct(x.acc)), h('td', { class: 'n hm' }, msTxt(x.rt)), h('td', { class: 'n' }, x.d == null ? '–' : N(signed(x.d), x.d >= 0 ? 'up' : 'down')), h('td', { class: 'hm muted num' }, df.format(x.ts)), h('td', {}, h('span', { class: 'badge ' + { ok: 'ok', flag: 'err', sample: 'plain' }[x.ver] }, t({ ok: 'verified', flag: 'flagged', sample: 'sample' }[x.ver])))))))]
        : h('div', { class: 'empty' }, h('p', {}, t('histEmpty')), h('button', { class: 'btn primary', onclick: () => nav('play') }, t('chooseT')))),
    h('section', { class: 'card' }, h('h2', { class: 'd3' }, t('setT')), h('div', { class: 'sets' },
      line(t('handle'), h('form', { class: 'row', onsubmit: saveName }, name, h('button', { class: 'btn sm' }, t('save')))),
      line(t('lang'), h('div', { class: 'seg' }, [['en', 'English'], ['fa', 'فارسی']].map(([l, x]) => h('button', { 'aria-pressed': String(S.lang === l), onclick: () => setLang(l) }, x)))),
      line(t('sound'), sw(!S.muted, toggleSound, t('sound'))), line(t('theme'), sw(S.theme === 'dark', toggleTheme, t('theme'))),
      line(t('motion'), h('span', { class: 'badge plain' }, t(reduced() ? 'on' : 'off')), t('motionP')), line(t('tour'), h('button', { class: 'btn sm', onclick: () => startTour() }, t('replay')))),
      h('div', { style: 'margin-block-start:22px' }, h('button', { class: 'btn danger', onclick: confirmReset }, t('reset')))))));
}
function confirmReset() {
  const d = $('#conf'); d.setAttribute('aria-label', t('resetQ'));
  d.replaceChildren(h('h2', { class: 'd3' }, t('resetQ')), h('p', {}, t('resetP')), h('div', { class: 'row' }, h('button', { class: 'btn', autofocus: true, onclick: () => d.close() }, t('cancel')), h('button', { class: 'btn danger', onclick: () => { const { lang, theme, muted } = S; S = Object.assign(fresh(false), { lang, theme, muted, toured: true }); guestName(); save(); d.close(); nav('profile'); toast(t('resetDone'), 'ok'); } }, t('reset'))));
  d.showModal();
}

/* ---------- command palette ---------- */
function openPalette() {
  const d = $('#pal'); if (d.open) return; if (G) G.pause();
  const cmds = [...['daily', 'duel', ...MODES].map(m => [t('playX', { t: t(m) }), () => go(m)]), [t('goTo', { t: t('navBoard') }), () => nav('board')], [t('goTo', { t: t('navPro') }), () => nav('profile')], [t('openInsp'), () => openInspector(0)], [t('openArch'), () => openInspector(3)], [t('toggleTheme'), toggleTheme], [t('toggleSound'), toggleSound], [t('toggleLang'), () => setLang(fa() ? 'en' : 'fa')], [t('tour'), () => startTour()]];
  let hit = cmds, at = 0; const ul = h('ul', { role: 'listbox', id: 'pal-l', 'aria-label': t('search') });
  const inp = h('input', { type: 'text', placeholder: t('palPh'), 'aria-label': t('search'), role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'pal-l', autocomplete: 'off', oninput: () => { const q = inp.value.trim().toLocaleLowerCase(); hit = cmds.filter(c => c[0].toLocaleLowerCase().includes(q)); at = 0; draw(); }, onkeydown: e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hit.length) % (hit.length || 1); draw(); } else if (e.key === 'Enter' && hit[at]) { e.preventDefault(); run(hit[at]); } } });
  const run = c => { d.close(); c[1](); };
  const draw = () => { ul.replaceChildren(...(hit.length ? hit.map((c, i) => h('li', { role: 'option', id: 'pal-' + i, 'aria-selected': String(i === at), onclick: () => run(c) }, c[0], i === at ? h('kbd', {}, 'Enter') : null)) : [h('li', { class: 'muted' }, t('palNone'))])); inp.setAttribute('aria-activedescendant', 'pal-' + at); const x = ul.children[at]; if (x && d.open) x.scrollIntoView({ block: 'nearest' }); };
  draw(); d.replaceChildren(inp, ul); d.showModal(); inp.focus();
}

/* ---------- inspector ---------- */
let inTab = 0;
function openInspector(tab) { if (G) G.pause(); if (tab != null) inTab = tab; const d = $('#insp'); drawInspector(); if (!d.open) d.showModal(); }
const pill = s => h('span', { class: 'code-pill ' + (s < 400 ? 'p2' : s === 429 || s >= 500 ? 'p5' : 'p4') }, String(s));
function drawInspector() {
  const d = $('#insp'); d.setAttribute('aria-label', t('inT'));
  const names = raw('inTabs'), body = h('div', { class: 'insp-body', role: 'tabpanel', id: 'insp-p', tabindex: 0, 'aria-label': names[inTab] }, [tabApi, tabDiff, tabCheck, tabArch][inTab]());
  d.replaceChildren(h('div', { class: 'insp-head' }, h('h2', { class: 'd3' }, t('inT')), h('button', { class: 'icon-btn', 'aria-label': t('close'), onclick: () => d.close() }, icon('x'))),
    h('div', { class: 'insp-tabs', role: 'tablist', onkeydown: e => { const k = { ArrowRight: fa() ? -1 : 1, ArrowLeft: fa() ? 1 : -1 }[e.key]; if (k) { inTab = (inTab + k + 4) % 4; drawInspector(); d.querySelector('[aria-selected=true]').focus(); } } }, names.map((n, i) => h('button', { role: 'tab', 'aria-selected': String(i === inTab), 'aria-controls': 'insp-p', tabindex: i === inTab ? 0 : -1, onclick: () => { inTab = i; drawInspector(); d.querySelector('[aria-selected=true]').focus(); } }, n))), body);
  setTimeout(() => d.open && d.querySelector('[aria-selected=true]').scrollIntoView({ inline: 'center', block: 'nearest' }));
}
function drawLog() {
  const box = $('#log'); if (!box) return;
  const open = new Set([...box.querySelectorAll('details[open]')].map(x => x.dataset.k));
  box.replaceChildren(...(Srv.log.length ? Srv.log.map(l => { const k = +l.t + l.path + l.status; return h('details', { 'data-k': k, open: open.has(k) }, h('summary', {}, pill(l.status), h('span', { class: 'path' }, `${l.method} ${l.path}`), h('span', { class: 'ms' }, l.ms + ' ms'), h('time', {}, l.t.toISOString().slice(11, 19))), h('pre', { class: 'code', tabindex: 0 }, JSON.stringify({ ...(l.req ? { request: l.req } : {}), ...(l.headers ? { headers: l.headers } : {}), response: l.res }, null, 2))); }) : [h('p', { class: 'muted small' }, t('logEmpty'))]));
}
Srv.onLog = drawLog;
function tabApi() {
  setTimeout(drawLog);
  return [h('p', { class: 'muted' }, t('inP')), h('div', { class: 'sims' }, [409, 422, 429, 401, 503].map(c => h('button', { onclick: async e => { const b = e.currentTarget; b.disabled = true; const r = await Srv.simulate(c); b.disabled = false; toast(t('m' + c), c === 429 || c === 503 ? 'warn' : 'err', String(r.status)); S.sims[c] = 1; save(); if ([409, 422, 429, 401, 503].every(x => S.sims[x])) unlock('tester'); } }, t('s' + c), pill(c)))),
    h('div', { class: 'row', style: 'justify-content:space-between' }, h('h3', { style: 'margin:0' }, t('logT')), h('button', { class: 'btn sm', onclick: () => Srv.clear() }, t('clearLog'))), h('div', { class: 'log', id: 'log' })];
}
const CODE = {
  a1: `// The client decides the score
app.post('/score', async (req, res) => {
  const { user, points } = req.body;
  await db.query(
    "INSERT INTO scores VALUES ('"
      + user + "'," + points + ")"
  );
  res.send('ok');
});

// curl -d '{"user":"me",
//          "points":99999}' /score`,
  a2: `// The server rebuilds the score
app.post('/v1/scores/submit', auth, limit(5, '10s'),
  async (req, res) => {
  const b = SubmitSchema.parse(req.body);
  const m = await matches.get(b.matchId);

  if (!hmacEqual(b.token, sign(m)))
    return res.sendStatus(403);
  if (b.events.some(e => e.rt < 80))
    return res.sendStatus(422);
  const real = replay(m.seed, b.events);
  if (real.score !== b.score)
    return res.sendStatus(422);

  await db.tx(async q => {
    const closed = await q.one(CLOSE_MATCH_ONCE,
      [m.id, req.user.id, real.score]);
    if (!closed) throw new Conflict(409);
    await q.none(UPDATE_ELO, [m.id]);
  });
  res.json({ accepted: true });
});`,
  b1: `rows.forEach(r => {
  table.innerHTML +=
    '<td>' + r.name + '</td>';
});

// name = "<img src=x
//   onerror=steal()>"
// runs in every visitor's browser`,
  b2: `rows.forEach(r => {
  const td = document.createElement('td');
  td.textContent = r.name;
  row.append(td);
});

// The same name is shown
// as harmless text`
};
const pre = c => h('pre', { class: 'code', tabindex: 0 }, c);
function tabDiff() { const pair = (x, y) => h('div', { class: 'diff' }, h('div', { class: 'was' }, h('p', { class: 'cap b' }, t('before')), pre(x)), h('div', {}, h('p', { class: 'cap a' }, t('after')), pre(y))); return [h('h3', {}, t('diffA')), h('p', { class: 'muted', style: 'margin-block-end:14px' }, t('diffAP')), pair(CODE.a1, CODE.a2), h('h3', {}, t('diffB')), h('p', { class: 'muted', style: 'margin-block-end:14px' }, t('diffBP')), pair(CODE.b1, CODE.b2)]; }
function tabCheck() { return CHECKS[S.lang].map(([n, it]) => [h('h3', {}, n), h('ul', { class: 'check' }, it.map(([x, d]) => h('li', {}, icon('check', 18), h('span', {}, x), h('span', { class: 'badge ' + (d ? 'ok' : 'plain') }, t(d ? 'inDemo' : 'inProd')))))]); }
function tabArch() {
  const F = FIT[S.lang], box = (x, y, w, a, b, c) => `<g><rect x="${x}" y="${y}" width="${w}" height="58" rx="10" fill="var(${c || '--bg'})" stroke="var(--line-strong)" stroke-width="1.5"/><text x="${x + w / 2}" y="${y + 25}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${a}</text><text x="${x + w / 2}" y="${y + 43}" text-anchor="middle" font-size="11" fill="var(--muted)">${b}</text></g>`, ar = d => `<path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.5" marker-end="url(#ah)"/>`;
  return [h('h3', {}, t('archT')), h('p', { class: 'muted', style: 'margin-block-end:14px' }, t('archP')),
    h('div', { class: 'scroll', tabindex: 0, role: 'group', 'aria-label': t('archT') }, h('table', { class: 'fit' }, h('thead', {}, h('tr', {}, F.cols.map((c, i) => h(i ? 'th' : 'td', { class: i === 2 ? 'pick' : '', scope: i ? 'col' : null }, c)))), h('tbody', {}, F.rows.map(r => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', { class: i === 2 ? 'pick' : '', scope: i ? null : 'row' }, c))))))),
    h('h3', {}, t('stackT')), h('div', { class: 'scroll ltr', tabindex: 0, role: 'group', 'aria-label': t('stackT') }, svg(`<svg class="arch" viewBox="0 0 700 240"><defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0l8 4-8 4z" fill="var(--accent)"/></marker></defs>${box(4, 91, 124, 'Client', 'Flutter app')}${box(188, 34, 140, 'API Gateway', 'JWT, rate limit')}${box(188, 148, 140, 'WebSocket', 'live 1v1')}${box(388, 91, 134, 'Game Engine', 'Node.js, replay', '--accent-soft')}${box(570, 34, 126, 'PostgreSQL', 'matches, Elo')}${box(570, 148, 126, 'Redis', 'ranks, limits')}${ar('M128 112C158 112 156 63 184 63')}${ar('M128 128C158 128 156 177 184 177')}${ar('M328 63C358 63 356 112 384 112')}${ar('M328 177C358 177 356 128 384 128')}${ar('M522 112C548 112 544 63 566 63')}${ar('M522 128C548 128 544 177 566 177')}</svg>`, t('stackA'))),
    h('h3', {}, t('roadT')), h('ol', { class: 'road' }, ROAD[S.lang].map(([w, n, p]) => h('li', {}, h('span', { class: 'when' }, w), h('div', {}, h('b', {}, n), h('p', { class: 'muted' }, p))))), h('p', { class: 'road-note' }, t('roadNote'))];
}

/* ---------- guided tour ---------- */
function startTour() {
  if (route !== 'play' || G) nav('play');
  const d = $('#tour'); if (d.open) d.close();
  const vis = (...s) => s.map(x => $(x)).find(x => x && x.getClientRects().length), steps = [() => $('#t-daily'), () => $('#t-duel'), () => vis('.nav button:nth-child(3)', '#tabs button:nth-child(3)'), () => $('#insp-btn')];
  let i = 0; const hole = h('div', { class: 'hole' }), card = h('div', { class: 'tcard' });
  const done = () => d.close();
  function place() {
    const el = steps[i](), b = el.getBoundingClientRect(), W = innerWidth, H = innerHeight, c = card.getBoundingClientRect(), p = 7;
    hole.style.cssText = `left:${b.left - p}px;top:${b.top - p}px;width:${b.width + 2 * p}px;height:${b.height + 2 * p}px`;
    let y = b.bottom + 22; if (y + c.height > H - 12) y = b.top - c.height - 22; if (y < 12) y = H - c.height - 16;
    card.style.top = clamp(y, 12, Math.max(12, H - c.height - 12)) + 'px'; card.style.left = clamp(b.left + b.width / 2 - c.width / 2, 16, W - c.width - 16) + 'px';
  }
  function show() {
    const n = i + 1, last = i === 3;
    card.replaceChildren(h('h2', { class: 'd3' }, t(`tour${n}T`)), h('p', {}, t('tour' + n)), h('div', { class: 'row' }, h('span', { class: 'small muted' }, t('tourN', { n: fmt(n) })), h('div', { class: 'row' }, last ? null : h('button', { class: 'btn sm', onclick: done }, t('tourSkip')), h('button', { class: 'btn sm primary', onclick: () => { if (last) return done(); i++; show(); } }, t(last ? 'tourEnd' : 'next')))));
    const el = steps[i](); if (i < 2) el.scrollIntoView({ block: innerWidth < 860 ? 'start' : 'center' }); if (i < 2 && innerWidth < 860) scrollBy(0, -80);
    place(); $('.primary', card).focus({ preventScroll: true }); say(t('tour' + n));
  }
  d.setAttribute('aria-label', t('tour')); d.replaceChildren(hole, card); d.showModal(); show();
  d.onclick = e => { if (e.target === d) done(); };
  d.onclose = () => { S.toured = true; save(); removeEventListener('resize', place); scrollTo(0, 0); d.replaceChildren(); };
  addEventListener('resize', place);
  const follow = () => { if (!d.open) return; place(); requestAnimationFrame(follow); }; follow();
}

/* ---------- boot ---------- */
['pal', 'insp', 'conf'].forEach(id => $('#' + id).addEventListener('click', e => { if (e.target.id === id) { const b = e.target.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) e.target.close(); } }));
$('#insp-btn').addEventListener('click', () => openInspector());
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const p = $('#pal'); p.open ? p.close() : openPalette(); } });
{ const w = location.hash.slice(1); nav(VIEWS[w] ? w : 'play'); } // the tour is opt-in: header, footer, profile or Ctrl+K
