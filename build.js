// node build.js  ->  index.html (English default) and fa/index.html (Persian default)
const fs = require('fs'), path = require('path'), d = __dirname, rd = f => fs.readFileSync(path.join(d, 'src', f), 'utf8');
const css = rd('styles.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, '\n').trim();
const js = ['i18n.js', 'core.js', 'games.js', 'views.js'].map(rd).join('\n').replace(/<\/script/gi, '<\\/script');
const ico = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'%3E%3Crect width='34' height='34' rx='9' fill='%230F6A5E'/%3E%3Cg fill='%23fff'%3E%3Crect x='7' y='7' width='6' height='6' rx='1.6'/%3E%3Crect x='14' y='14' width='6' height='6' rx='1.6'/%3E%3Crect x='21' y='7' width='6' height='6' rx='1.6'/%3E%3Crect x='7' y='21' width='6' height='6' rx='1.6'/%3E%3Crect x='21' y='21' width='6' height='6' rx='1.6'/%3E%3Crect x='7' y='14' width='6' height='6' rx='1.6'/%3E%3C/g%3E%3Crect x='21' y='14' width='6' height='6' rx='1.6' fill='%23F2C76B'/%3E%3C/svg%3E";
const fontFace = fs.existsSync(path.join(d, 'src', 'vazir.woff2')) ? `@font-face{font-family:Vazirmatn;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(d, 'src', 'vazir.woff2')).toString('base64')}) format("woff2")}\n` : '';
const T = { en: ['MindGrid Arena | Brain games with a real rating', 'Play short memory, speed and focus games, take the daily challenge and compete in rated 1v1 matches with verified scores.'], fa: ['مایندگرید | بازی فکری آنلاین با امتیاز واقعی', 'بازی‌های کوتاه حافظه، سرعت و تمرکز، چالش روزانه و رقابت دونفره با امتیاز تاییدشده.'] };
const U = { en: 'https://adelehshafi.github.io/mindgrid-arena/', fa: 'https://adelehshafi.github.io/mindgrid-arena/fa/' }, LOC = { en: 'en_US', fa: 'fa_IR' };
const ld = l => JSON.stringify({ '@context': 'https://schema.org', '@type': ['VideoGame', 'SoftwareApplication'], name: l === 'fa' ? 'مایندگرید' : 'MindGrid Arena', alternateName: l === 'fa' ? 'MindGrid Arena' : 'مایندگرید', url: U[l], description: T[l][1], genre: ['Puzzle', 'Brain training'], applicationCategory: 'GameApplication', operatingSystem: 'Any', gamePlatform: 'Web browser', playMode: 'SinglePlayer', inLanguage: ['en', 'fa'], offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } });
const page = l => `<!doctype html>
<html lang="${l}" dir="${l === 'fa' ? 'rtl' : 'ltr'}" data-theme="light" data-default-lang="${l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src data:; base-uri 'none'; form-action 'none'">
<title>${T[l][0]}</title>
<meta name="description" content="${T[l][1]}">
<meta name="theme-color" content="#F7F5F0">
<link rel="canonical" href="${U[l]}">
<link rel="alternate" hreflang="en" href="${U.en}">
<link rel="alternate" hreflang="fa" href="${U.fa}">
<link rel="alternate" hreflang="x-default" href="${U.en}">
<meta property="og:url" content="${U[l]}">
<meta property="og:locale" content="${LOC[l]}">
<meta property="og:locale:alternate" content="${LOC[l === 'fa' ? 'en' : 'fa']}">
<meta property="og:type" content="website">
<meta property="og:title" content="${T[l][0]}">
<meta property="og:description" content="${T[l][1]}">
<meta property="og:image" content="https://adelehshafi.github.io/mindgrid-arena/og.jpg">
<meta name="twitter:image" content="https://adelehshafi.github.io/mindgrid-arena/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${T[l][0]}">
<meta name="twitter:description" content="${T[l][1]}">
<link rel="icon" href="${ico}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" media="print" onload="this.media='all'" href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400..800${fontFace ? '' : '&family=Vazirmatn:wght@400..900'}&display=swap">
<script type="application/ld+json">${ld(l)}</script>
<style>
${fontFace}${css}
</style>
</head>
<body>
<a class="skip" id="skip" href="#main"></a>
<header class="top" id="top"></header>
<main id="main" tabindex="-1"></main>
<footer class="foot" id="foot"></footer>
<nav class="tabs" id="tabs"></nav>
<button class="insp-btn" id="insp-btn" aria-haspopup="dialog"><b>&gt;_</b><span>Inspector</span></button>
<div class="sr" id="live" aria-live="polite"></div>
<div class="toasts" id="toasts" popover="manual"></div>
<dialog class="pal" id="pal"></dialog>
<dialog class="conf" id="conf"></dialog>
<dialog class="insp" id="insp"></dialog>
<dialog class="tour" id="tour"></dialog>
<noscript>MindGrid Arena needs JavaScript to run the games.</noscript>
<script>
'use strict';
${js}
</script>
</body>
</html>
`;
fs.mkdirSync(path.join(d, 'fa'), { recursive: true });
for (const [l, f] of [['en', 'index.html'], ['fa', 'fa/index.html']]) { fs.writeFileSync(path.join(d, f), page(l)); console.log(f, Math.round(fs.statSync(path.join(d, f)).size / 1024) + ' KB'); }
