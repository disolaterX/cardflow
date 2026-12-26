import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = 'https://card.disolaterx.com';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const now = new Date();
const inIndia = o => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o }).format(now);
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
const NICE = inIndia({ day: 'numeric', month: 'long', year: 'numeric' });

const GUIDES = [
  { place: 'rent', slug: 'best-credit-card-for-rent', amount: 30000, pill: 'Rent', h1: 'Best credit card for rent payment in India', what: 'rent payment', tips: ['Rent apps add their own fee, often on top of the bank fee. Take it off before you compare. If the two fees are more than the points, pay by bank transfer.'] },
  { place: 'insurance', slug: 'best-credit-card-for-insurance', amount: 25000, pill: 'Insurance', h1: 'Best credit card for insurance premium payment in India', what: 'insurance premium', tips: ['Large premiums can cross a monthly limit. Check the limit on each card below before you pay a full year at once.'] },
  { place: 'tax', slug: 'best-credit-card-for-income-tax', amount: 50000, pill: 'Income tax', h1: 'Best credit card for income tax payment in India', what: 'tax payment', tips: ['Tax portals add a card fee at checkout. If it is more than the money back shown here, use net banking or UPI.'] },
  { place: 'bills', slug: 'best-credit-card-for-electricity-bills', amount: 5000, pill: 'Electricity and bills', h1: 'Best credit card for electricity and utility bills in India', what: 'bill', tips: ['Most cards give points on bills only up to a monthly limit. After that the same bill earns nothing.'] },
  { place: 'school', slug: 'best-credit-card-for-school-fees', amount: 50000, pill: 'School fees', h1: 'Best credit card for school and college fees in India', what: 'school fee', tips: ['Pay the school directly. Several banks give nothing when the fee goes through an app.'] },
  { place: 'gold', slug: 'best-credit-card-for-gold-jewellery', amount: 100000, pill: 'Gold and jewellery', h1: 'Best credit card for gold and jewellery in India', what: 'jewellery bill', tips: ['Ask the shop if it adds a fee for cards. A 2% fee takes away most of the reward.'] },
  { place: 'car', slug: 'best-credit-card-for-car-booking', amount: 100000, pill: 'Car or bike dealer', h1: 'Best credit card to pay a car or bike dealer in India', what: 'dealer payment', tips: ['These numbers already take off a 1.5% dealer fee. Many dealers ask for about 2%, so bargain first.', 'Do not turn this payment into an EMI. Most banks cancel the reward when you do.'] },
  { place: 'dining', slug: 'best-credit-card-for-restaurants', amount: 3000, pill: 'Restaurants', h1: 'Best credit card for restaurants and dining in India', what: 'restaurant bill', tips: ['A restaurant inside a hotel or a mall food court can be coded as something else, and then the higher rate does not apply.'] },
  { place: 'grocery', slug: 'best-credit-card-for-groceries', amount: 5000, pill: 'Groceries', h1: 'Best credit card for groceries in India', what: 'grocery bill', tips: ['The reward depends on the shop code. A small shop may be coded as a general store, not a supermarket.'] },
  { place: 'swiggy', slug: 'best-credit-card-for-swiggy', amount: 1000, pill: 'Swiggy', h1: 'Best credit card for Swiggy in India', what: 'Swiggy order', tips: ['A Swiggy voucher can pay more than a card, but bank offers do not work together with it.'] },
  { place: 'amazon', slug: 'best-credit-card-for-amazon', amount: 10000, pill: 'Amazon', h1: 'Best credit card for Amazon in India', what: 'Amazon order', tips: ['Sale-day bank discounts are not counted here. When one is running, compare it with the numbers below.'] },
  { place: 'flipkart', slug: 'best-credit-card-for-flipkart', amount: 10000, pill: 'Flipkart', h1: 'Best credit card for Flipkart in India', what: 'Flipkart order', tips: ['Sale-day bank discounts are not counted here. When one is running, compare it with the numbers below.'] }
];
const MCC_PAGE = { slug: 'mcc-codes', pill: 'MCC code list' };

const esc = s => String(s).replace(/–/g, ' to ').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inr = n => `₹${Math.round(Math.abs(n)).toLocaleString('en-IN')}`;
const signed = n => (Math.round(n) < 0 ? '-' : '') + inr(n);
const range = (a, b) => Math.round(b) > Math.round(a) ? `${signed(a)} to ${signed(b)}` : signed(b);
const pct = (r, amt) => { const f = n => String(Math.round(n / amt * 1000) / 10); return Math.round(r.high) > Math.round(r.low) ? `${f(r.low)} to ${f(r.high)}%` : `${f(r.high)}%`; };

async function readEngine() {
  const port = 9000 + process.pid % 900;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cardflow-guides-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', `file://${ROOT}/index.html`], { stdio: 'ignore' });
  try {
    let page;
    for (let i = 0; i < 75 && !page; i++) {
      await new Promise(r => setTimeout(r, 200));
      page = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(t => t.type === 'page' && t.url.startsWith('file:'))).catch(() => null);
    }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    const run = expression => new Promise((ok, no) => {
      ws.onmessage = e => { const m = JSON.parse(e.data).result; m.exceptionDetails ? no(new Error(m.exceptionDetails.exception.description)) : ok(m.result.value); };
      ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }));
    });
    return await run(`(async () => {
      while (!window.CardFlow) await new Promise(r => setTimeout(r, 50));
      const C = CardFlow, ids = C.CARD_CATALOG.map(c => c.id), out = {};
      const slim = r => ({ id: r.cardId, name: r.card ? r.card.name.replace(/ Credit Card$/, '') : '', low: r.netValueInr, high: r.netHigh, route: r.route, fee: r.feeInr, feeLabel: r.feeLabel, reasons: r.reasons, warnings: r.warnings, redeem: r.redeem, none: r.excluded || r.netHigh <= 0, unknown: !!r.unknown, app: r.voucher && r.voucher.app, face: r.voucher && r.voucher.face });
      for (const g of ${JSON.stringify(GUIDES)}) {
        C.openPlace(g.place);
        const s = C.getState(), tx = { ...s.tx, amount: g.amount, isWeekend: false };
        out[g.place] = { cards: C.routeTransaction(ids, tx, s.trackers).results.map(slim), vouchers: C.voucherWays(C.PLACES.find(p => p.id === g.place), ids, tx, s.trackers).map(slim) };
      }
      return { out, mcc: C.MCC_LIST, names: Object.fromEntries(C.PLACES.map(p => [p.id, p.name])) };
    })()`);
  } finally {
    chrome.kill();
    await new Promise(r => chrome.once('exit', r));
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

const home = fs.readFileSync(`${ROOT}/index.html`, 'utf8');
const css = home.slice(home.indexOf('<style>') + 7, home.indexOf('</style>'));
const tokens = css.slice(css.indexOf(':root'), css.indexOf('*, *::before'));
const rules = css.split('\n').filter(l => /^(\*, |\[hidden\]|html |body |h1, |ul, |a |svg |:focus-visible|\.brand|\.top |\.h1 |\.h2 |\.list|\.mini |\.btn |\.btn:active|button:active|\.guides|\.pill |\.foot )/.test(l)).join('\n');
const logo = home.match(/<symbol id="i-logo" viewBox="0 0 64 64">(.*?)<\/symbol>/)[1];
const themeScript = home.match(/<script>\n  function paintTheme[\s\S]*?<\/script>/)[0];
const themeMeta = home.match(/<meta name="theme-color".*>/g).join('\n');
const fonts = home.match(/<link rel="preconnect"[\s\S]*?rel="stylesheet">/)[0];

const guideLinks = skip => `<nav class="guides" aria-labelledby="guides-title"><h2 class="h2" id="guides-title">Best card for each payment</h2><ul>${[...GUIDES, MCC_PAGE].filter(g => g.slug !== skip).map(g => `<li><a class="pill" href="/${g.slug}/">${esc(g.pill)}</a></li>`).join('')}</ul></nav>`;

const page = ({ slug, title, desc, h1, main }) => `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/${slug}/">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="article">
<meta property="og:site_name" content="CardFlow">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="${SITE}/${slug}/">
<meta property="og:title" content="${esc(h1)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'CardFlow', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: h1, item: `${SITE}/${slug}/` }] })}</script>
${themeMeta}
${themeScript}
${fonts}
<style>
${tokens}${rules}
.guide { max-width: 660px; margin: 0 auto; padding: 12px 20px 32px; }
.lead { font-size: 18px; line-height: 1.45; margin-top: 14px; text-wrap: pretty; }
.guide .btn { margin-top: 20px; text-decoration: none; }
.item { padding: 16px 18px; }
.item__top { display: flex; align-items: center; gap: 14px; }
.item__name { flex: 1; min-width: 0; font-size: 16px; font-weight: 600; line-height: 1.3; }
.item__val { text-align: right; font-weight: 600; white-space: nowrap; }
.item__val small { display: block; font-size: 13px; font-weight: 400; color: var(--ink-3); }
.item ul { margin-top: 10px; display: grid; gap: 4px; font-size: 14px; color: var(--ink-2); }
.text { color: var(--ink-2); max-width: 65ch; }
.text + .text { margin-top: 10px; }
.codes { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 8px 24px; }
.codes li { display: flex; gap: 14px; font-size: 15px; }
.codes b { font-weight: 600; min-width: 40px; }
@media (max-width: 420px) { .item__top { flex-wrap: wrap; } .item__name { flex-basis: calc(100% - 60px); } .item__val { width: 100%; text-align: left; } .item__val small { display: inline; margin-left: 8px; } }
</style>
</head>
<body>
<header class="top"><a class="brand" href="/"><span class="brand__mark" aria-hidden="true"><svg viewBox="0 0 64 64">${logo}</svg></span><span class="brand__name">CardFlow</span></a></header>
<main class="guide">
<h1 class="h1">${esc(h1)}</h1>
${main}
</main>
${guideLinks(slug)}
<footer class="foot">Worked out by CardFlow on ${NICE}. Banks change rules often, so check big payments with your bank first.</footer>
</body>
</html>
`;

const facts = r => [r.route.replace(/^Pay by card\.? ?/, ''), ...r.reasons, ...(r.fee > 0 && r.feeLabel ? [`Fee already taken off: ${inr(r.fee)} (${r.feeLabel}).`] : []), ...(r.redeem && Math.round(r.high) > Math.round(r.low) ? [`${signed(r.high)}: ${r.redeem[1]}.`, `${signed(r.low)}: ${r.redeem[0]}.`] : []), ...r.warnings.filter(w => !/^Spend above ₹1.5L/.test(w))]
  .filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
const item = (r, amt) => `<div class="item"><div class="item__top"><span class="mini" data-card="${r.id}" aria-hidden="true"></span><h3 class="item__name">${esc(r.app ? `${r.app} voucher${r.name ? `, bought with ${r.name}` : ''}` : r.name)}</h3><p class="item__val">${range(r.low, r.high)}<small>${pct(r, amt)}</small></p></div><ul>${facts(r)}</ul></div>`;
const names = l => l.map(r => esc(r.name)).join(', ');

const { out, mcc, names: placeNames } = await readEngine();
const write = (slug, html) => { fs.mkdirSync(`${ROOT}/${slug}`, { recursive: true }); fs.writeFileSync(`${ROOT}/${slug}/index.html`, html); };

for (const g of GUIDES) {
  const { cards, vouchers } = out[g.place];
  const unsure = r => r.unknown || r.warnings.some(w => /^Not confirmed/.test(w));
  const good = cards.filter(r => !r.none && !unsure(r)).sort((a, b) => (a.low < 0) - (b.low < 0) || b.high - a.high || b.low - a.low);
  const maybe = cards.filter(unsure), zero = cards.filter(r => r.none && !unsure(r));
  const [a, ...others] = good, b = others.find(r => r.low > a.low && Math.round(r.high) === Math.round(r.low)) || others[0];
  const amt = inr(g.amount), ways = vouchers.filter((v, i) => vouchers.findIndex(x => x.app === v.app) === i).slice(0, 3);
  const spread = r => Math.round(r.high) > Math.round(r.low);
  const same = b && !spread(a) && Math.round(b.high) === Math.round(a.high) && !spread(b);
  const second = !b ? '' : same ? ` ${b.name} gives the same.` : b.low > a.low ? ` ${b.name} gives a fixed ${signed(b.high)}.` : ` Next is ${b.name} with ${range(b.low, b.high)}.`;
  const lead = `${a.name} ${spread(a) ? 'can give' : 'gives'} the most back on a ${amt} ${g.what}: ${spread(a) ? `up to ${signed(a.high)}, and at least ${signed(a.low)}` : signed(a.high)}.${second}`;
  const codes = mcc[g.place] || '';
  write(g.slug, page({
    slug: g.slug, h1: g.h1, title: `${g.h1} | CardFlow`,
    desc: `${lead.split(/(?<=\d)\. /)[0].replace(/\.$/, '')}. ${cards.length} cards ranked after fees and limits.`,
    main: `<p class="lead">${esc(lead)}</p>
<a class="btn" href="/#${g.place}">Check my cards and amount</a>
<h2 class="h2">Cards that earn, on ${amt}</h2>
<div class="list">${good.map(r => item(r, g.amount)).join('')}</div>
${ways.length ? `<h2 class="h2">Or buy a voucher first</h2>\n<div class="list">${ways.map(r => item(r, g.amount)).join('')}</div>` : ''}
${zero.length ? `<h2 class="h2">Cards that earn nothing here</h2>\n<p class="text">${names(zero)}.</p>` : ''}
${maybe.length ? `<h2 class="h2">Not confirmed</h2>\n<p class="text">We could not confirm the reward on ${names(maybe)}. Ask the bank before you use ${maybe.length > 1 ? 'one of these' : 'it'}.</p>` : ''}
<h2 class="h2">Before you pay</h2>
${g.tips.map(t => `<p class="text">${esc(t)}</p>`).join('\n')}
<p class="text">CardFlow compares ${cards.length} cards. A card that is not named here is not covered yet.</p>
${codes ? `<h2 class="h2">Shop codes for this payment</h2>\n<ul class="codes">${codes.split('|').map(c => `<li><b>${c.slice(0, 4)}</b><span>${esc(c.slice(5))}</span></li>`).join('')}</ul>` : ''}`
  }));
}

const count = Object.values(mcc).join('|').split('|').length;
write(MCC_PAGE.slug, page({
  slug: MCC_PAGE.slug, h1: 'MCC code list for credit cards in India', title: 'MCC code list India: check a shop code from its UPI QR | CardFlow',
  desc: `${count} merchant category codes (MCC) used in India, by type of shop. Scan a shop's UPI QR to see its code and which credit card earns the most there.`,
  main: `<p class="lead">An MCC is a four digit code that tells your bank what kind of shop you paid. Banks use it to decide if you earn points.</p>
<a class="btn" href="/">Scan a UPI QR</a>
<h2 class="h2">How to find the code before you pay</h2>
<p class="text">Open CardFlow, press the QR button in the search box, and point the camera at the shop's UPI QR. If the QR carries a code, you see it with the best card for it.</p>
<p class="text">The card machine can use a different code from the QR. For a big payment, pay a small amount first and ask your bank which code it shows.</p>
${Object.entries(mcc).map(([t, l]) => `<h2 class="h2">${esc(placeNames[t])}</h2>\n<ul class="codes">${l.split('|').map(c => `<li><b>${c.slice(0, 4)}</b><span>${esc(c.slice(5))}</span></li>`).join('')}</ul>`).join('\n')}`
}));

fs.writeFileSync(`${ROOT}/index.html`, home.replace(/<!--guides-->[\s\S]*?<!--\/guides-->/, () => `<!--guides-->${guideLinks()}<!--/guides-->`));
fs.writeFileSync(`${ROOT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...[...GUIDES, MCC_PAGE].map(g => `${g.slug}/`)].map(p => `<url><loc>${SITE}/${p}</loc><lastmod>${DAY}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log(`${GUIDES.length + 1} pages built, ${DAY}`);
