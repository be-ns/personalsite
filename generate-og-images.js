// Share cards: the 1200x630 picture a link to this site shows on LinkedIn,
// Slack, iMessage and the rest (npm run generate-og).
//
// One card system, drawn by headless Chromium from the template below with the
// site's own tokens.css, so the fonts, colors and grain are the real ones:
//
//   - the ground is the Night page's black, which is also every picture's
//     black, so the picture has no edge and the card is mostly dark
//   - one lit picture off the right side, the same one its page opens on
//     (Writings opens on many, so its card is a contact sheet of six)
//   - small type at the edges: the name top left, the address bottom left
//   - the words in the middle: a label at the top, and at the foot the title,
//     light and large, with one line a person scrolling on a phone can read
//     (a poem's lines hang, as on the poem's page, so a wrap never passes for
//     a line break)
//
// The words stay inside x 300 to 900, so a square crop of the middle (some
// apps show 630x630, x 285 to 915) keeps all of them, and the small type sits
// wholly outside it. The script fits each title to its column and refuses to
// write any card that breaks one of those rules, whose text overflows, or that
// is set in anything but Newsreader and Instrument Sans, or whose words do not
// read (4.5:1) on the picture behind them.
//
// The filenames are public URLs (og:image on every page), so they never
// change. Each card's alt text is ALT(card); build-pages.js writes it into the
// page's og:image:alt and twitter:image:alt, and test/og.test.js checks it.
//
// A back issue keeps the card it had. It is listed in FROZEN with its alt
// text, and this script never draws it again.
//
// Puppeteer and sharp are devDependencies (npm install). Set
// PUPPETEER_EXECUTABLE_PATH to use another Chrome. This file's top level
// needs neither, so build-pages.js and the tests can read CARDS.

const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = __dirname;
const W = 1200;
const H = 630;
// A square crop of the middle keeps x 285 to 915; the words keep 15px clear.
const SAFE = [300, 900];
const CROP = [(W - H) / 2, (W + H) / 2];

// What each picture shows, for the alt text. The files are
// images/winter-2026/NAME.jpg (art/winter-2026/ makes them); cover and rim are
// crops of the cover, and sheet is the card's own list of six.
const ART = {
  cover: 'a model neighborhood laid out like a chip, glowing dark red, with five homes lit white-gold on one lot',
  rim: 'the edge of a model neighborhood, a thin red arc in the dark',
  'lot-lit': 'a model neighborhood from above, glowing red, with five homes lit white-gold on one long lot',
  poppy: 'a California poppy lit from inside',
  matrix: 'a board in four squares with eight glass beads on it, one of them lit',
  balance: 'a balance where three small glowing weights outweigh a glass ball',
  leaflet: 'a folded pamphlet standing open in the dark',
  candle: 'a lit candle',
  pencil: 'a pencil drawing a glowing line on ruled paper',
  cone: 'a pine cone opening in the heat of a fire',
  rows: 'field rows running to a low sun',
  two: 'two small round lights on the floor by a door left ajar',
  cards: 'a house of cards, glowing red',
  drop: 'a drop falling into a bowl of milk',
  straw: 'a sheaf of straw lit from inside',
  room: 'a lit doorway in a dark room',
  stairs: 'red stairs in the dark, one small light at the bottom',
  sheet: 'six small scenes glowing red in the dark, among them a drop falling into milk, a flight of stairs and a pine cone',
};

// The cards. page: the page that shows it. label, title, line: the words
// (line may carry <br> where a poem breaks). art: an ART key; at: the picture's
// box as [left, top, width], when the default (off the right edge, centered on
// x 925) does not suit it. poem: true hangs the line's own line breaks. corner:
// the small type top left, when the title is the name already. what: how the
// alt text names the page. sheet: the six pictures of a contact sheet, in rows
// of two. Say it once: no card repeats its title in its line.
const CARDS = [
  {
    file: 'og-home.png', page: 'index.html', art: 'cover',
    corner: 'Winter 2026, issue 02', label: '', title: 'Ben Siverly',
    line: 'The cover story: Housing as an API call. Also free tools and writing.',
    what: 'the cover of Ben Siverly’s site, Winter 2026, issue 02',
  },
  {
    file: 'og-housing-as-an-api-call.png', page: 'housing-as-an-api-call.html', art: 'lot-lit', at: [418, -4, 1022],
    label: 'Cover story, winter 2026', title: 'Housing<br>as an<br>API call',
    line: 'One address in. Out: what the law allows, and whether the money works.',
    what: 'a case study by Ben Siverly',
  },
  {
    file: 'og-resume.png', page: 'resume.html', art: 'rim',
    corner: 'Résumé', label: '', title: 'Ben Siverly',
    line: 'Senior product manager. Payments and money movement.',
    what: 'Ben Siverly’s résumé',
  },
  {
    file: 'og-native-plant-finder.png', page: 'native-plant-finder.html', art: 'poppy',
    label: 'Free tool, no account', title: 'Native Plant Finder',
    line: 'California native plants for your ZIP code and sun.',
    what: 'a free tool by Ben Siverly',
  },
  {
    file: 'og-life-strategy.png', page: 'life-strategy.html', art: 'matrix', at: [630, -30, 680],
    label: 'Free tool, no account', title: 'Life Strategy Matrix',
    line: 'See where your life is out of balance.',
    what: 'a free tool by Ben Siverly',
  },
  {
    file: 'og-decision-assist.png', page: 'decision-assist.html', art: 'balance',
    label: 'Free tool, no account', title: 'Decision Assist',
    line: 'Score your choices against what matters most.',
    what: 'a free tool by Ben Siverly',
  },
  {
    file: 'og-memorial-pamphlet.png', page: 'memorial-pamphlet.html', art: 'leaflet', at: [635, -25, 680],
    label: 'Free tool, no account', title: 'Memorial Pamphlet Creator',
    line: 'A simple, dignified handout for a memorial service.',
    what: 'a free tool by Ben Siverly',
  },
  {
    file: 'og-service-of-life.png', page: 'service-of-life.html', art: 'candle',
    label: 'Free tool, no account', title: 'Service of Life Builder',
    line: 'A liturgy for a memorial or a celebration of life.',
    what: 'a free tool by Ben Siverly',
  },
  {
    file: 'og-memorial-preferences.png', page: 'memorial-preferences.html', art: 'pencil', at: [700, -20, 760],
    label: 'Free tool, no account', title: 'Memorial Preferences Worksheet',
    line: 'One page to print and fill in by hand.',
    what: 'a free worksheet by Ben Siverly',
  },
  {
    file: 'og-writings.png', page: 'writings.html', art: 'sheet', at: [744, 0, 456],
    sheet: ['drop', 'stairs', 'room', 'cone', 'two', 'rows'],
    label: 'Poetry, prose, a story', title: 'Writings',
    line: 'Three essays, four poems and a story in draft.',
    what: 'Ben Siverly’s writing',
  },
  {
    file: 'og-where-im-from.png', page: 'where-im-from.html', art: 'rows', at: [610, -25, 700],
    label: 'Essay, October 2026', title: 'Where I’m from',
    line: 'Rural life, the Choctaw Nation of Oklahoma, and a job left over the data.',
    what: 'an essay by Ben Siverly',
  },
  {
    file: 'og-nobody-claps.png', page: 'nobody-claps.html', art: 'two',
    label: 'Essay, June 2026', title: 'Nobody Claps',
    line: 'The two most durable things I’ll ever make are asleep down the hall.',
    what: 'an essay by Ben Siverly',
  },
  {
    file: 'og-building-things-worth-losing.png', page: 'building-things-worth-losing.html', art: 'cards',
    label: 'Essay, June 2026', title: 'On Building<br>Things Worth<br>Losing',
    line: 'Build the bread with total seriousness. Don’t mistake it for the feast.',
    what: 'an essay by Ben Siverly',
  },
  {
    file: 'og-milk.png', page: 'milk.html', art: 'drop', poem: true,
    label: 'Poem, 2026', title: 'milk',
    line: 'The deal is three hours.<br>She sleeps. I take the kids.',
    what: 'a poem by Ben Siverly',
  },
  {
    file: 'og-hot-pig-summer.png', page: 'hot-pig-summer.html', art: 'straw', at: [630, -25, 680], poem: true,
    label: 'Poem, 2026', title: 'hot pig summer',
    line: 'Straw goes up fast.',
    what: 'a poem by Ben Siverly',
  },
  {
    file: 'og-the-room-love-needs-to-breathe.png', page: 'the-room-love-needs-to-breathe.html', art: 'room', poem: true,
    label: 'Poem, 2025', title: 'the room love needs to breathe',
    line: 'listen,<br>I am not naturally a person who leaves space.',
    what: 'a poem by Ben Siverly',
  },
  {
    file: 'og-come-down.png', page: 'come-down.html', art: 'stairs', poem: true,
    label: 'Poem, 2025', title: 'come down',
    line: 'I was high for years<br>High-performer. High-potential.',
    what: 'a poem by Ben Siverly',
  },
  {
    file: 'og-serotiny.png', page: 'serotiny.html', art: 'cone',
    label: 'Story in draft', title: 'Serotiny',
    line: 'A father loads a dying phone with everything he knows, for a daughter who is leaving.',
    what: 'a short story in draft by Ben Siverly',
  },
];

// Back issues keep the card they ran with.
const FROZEN = [
  {
    file: 'og-autumn-2026.png', page: 'autumn-2026.html',
    alt: 'The cover of Ben Siverly’s site, Issue 01, Autumn 2026: Ben Siverly. Product manager, data scientist first. Engraving of marigolds and hanging amaranth in a stoneware jar, with a seal reading 44% to 70% applications submitted.',
  },
];

const plain = (s) => s.replace(/<br>/g, ' ').replace(/\s+/g, ' ').trim();

// The alt text the page's og:image:alt carries: whose page it is, what the
// card says, then what the picture shows.
function ALT(card) {
  if (card.alt) return card.alt;
  const sentence = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
  const what = card.what[0].toUpperCase() + card.what.slice(1);
  return `${what}: ${sentence(plain(card.title))} ${sentence(plain(card.line.replace(/<br>/g, ' / ')))} Picture of ${ART[card.art]}.`;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Words may carry <br> (a poem's line break); everything else is escaped.
const nw = (l) => esc(l).replace(/(\S+-\S+)/g, '<span class="nw">$1</span>');
const words = (s) => s.split('<br>').map(nw).join('<br>');
// A poem's lines, each its own block with a hanging indent, as on the poem's
// page: a line too long for the card wraps indented, so a wrap never passes
// for one of Ben's line breaks.
const poemLines = (s) => s.split('<br>').map((l) => `<span class="ln">${nw(l)}</span>`).join('');

const CSS = `
* { box-sizing: border-box; margin: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: var(--ground); color: var(--ink); -webkit-font-smoothing: antialiased; }
.og { position: absolute; inset: 0; overflow: hidden; isolation: isolate; }
/* The film grain every page carries, over the picture and the dark alike. */
.og::after { content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none; background-image: var(--texture-grain); background-size: var(--texture-grain-tile); opacity: var(--grain-opacity); }

/* The picture, off the right edge. Its left side fades, so a picture that
   fills its frame (the ruled paper, the milk) has no hard edge either. As a
   light goes out it turns red before it turns black (site.css, .pic--fade). */
.og-art { position: absolute; z-index: 0; isolation: isolate; -webkit-mask-image: linear-gradient(to right, transparent, #000 26%); mask-image: linear-gradient(to right, transparent, #000 26%); }
.og-art::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to right, var(--spot-large), transparent 40%); mix-blend-mode: multiply; }
.og-art img { display: block; width: 100%; height: auto; }
.og-art--cover { aspect-ratio: 8 / 5; -webkit-mask-image: none; mask-image: none; }
.og-art--cover::after, .og-art--sheet::after { display: none; }
.og-art--sheet { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; height: ${H}px; -webkit-mask-image: none; mask-image: none; }
.og-art--sheet span { position: relative; isolation: isolate; height: 206px; background: var(--art-ground); }
.og-art--sheet img { width: 100%; height: 100%; object-fit: cover; }
.og-art--sheet span::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, #000, color-mix(in srgb, var(--palette-filament) 9%, #000) 4%, color-mix(in srgb, var(--palette-filament) 42%, #000) 10%, color-mix(in srgb, var(--palette-ember) 84%, #000) 17%, transparent 24%); mix-blend-mode: multiply; }
.og-art--sheet span::before { content: ""; position: absolute; inset: 0; z-index: 1; background: var(--art-ground); mix-blend-mode: lighten; }
.og-art--cover .lamp { position: absolute; left: 56%; top: 30%; width: 34%; height: 44%; mix-blend-mode: plus-lighter; }

.og-corner, .og-url { position: absolute; z-index: 3; left: 48px; white-space: nowrap; }
.og-corner { top: 40px; }
.og-corner--name { font: 380 32px / 1 var(--font-display); letter-spacing: -0.02em; }
.og-corner--label, .og-label { font: 500 20px / 32px var(--font-label); }
.og-url { bottom: 44px; font: 500 20px / 1.3 var(--font-label); color: var(--ink-quiet); }
.og-label { position: absolute; z-index: 3; left: ${SAFE[0]}px; top: 40px; white-space: nowrap; }

.og-words { position: absolute; z-index: 3; left: ${SAFE[0]}px; bottom: 44px; width: 452px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
.og-title { font: 320 116px / 0.94 var(--font-display); letter-spacing: -0.034em; overflow-wrap: normal; word-break: keep-all; hyphens: none; text-wrap: balance; }
.og-line { font: 400 30px / 1.26 var(--font-text); letter-spacing: -0.004em; text-wrap: pretty; }
.og-line .nw { white-space: nowrap; }
.og-line .ln { display: block; padding-left: 1em; text-indent: -1em; }
`;

function picture(card) {
  const box = ([left, top, width]) => `left: ${left}px; top: ${top}px; width: ${width}px`;
  if (card.art === 'cover' || card.art === 'rim') {
    const at = card.at || (card.art === 'cover' ? [372, -4, 1020] : [120, -560, 1560]);
    const lamp = card.art === 'cover' ? '<img class="lamp" src="/images/winter-2026/cover-wide-lamp.jpg" alt="">' : '';
    return `<div class="og-art og-art--cover" style="${box(at)}"><img src="/images/winter-2026/cover-wide.jpg" alt="">${lamp}</div>`;
  }
  if (card.art === 'sheet') {
    return `<div class="og-art og-art--sheet" style="${box(card.at)}">${card.sheet.map((n) => `<span><img src="/images/winter-2026/${n}.jpg" alt=""></span>`).join('')}</div>`;
  }
  const at = card.at || (card.art === 'lot-lit' ? [330, -8, 1060] : [585, -25, 680]);
  return `<div class="og-art" style="${box(at)}"><img src="/images/winter-2026/${card.art}.jpg" alt=""></div>`;
}

function cardHtml(card, name) {
  if (!ART[card.art]) throw new Error(`${card.file}: unknown picture ${card.art}`);
  const corner = card.corner ? `<p class="og-corner og-corner--label">${esc(card.corner)}</p>` : `<p class="og-corner og-corner--name">${esc(name)}</p>`;
  return `<!DOCTYPE html>
<html lang="en" data-edition="night">
<head>
<meta charset="UTF-8">
<title>${esc(card.file)}</title>
<link rel="stylesheet" href="/tokens.css">
<style>${CSS}</style>
</head>
<body>
<div class="og">
${picture(card)}
${corner}
${card.label ? `<p class="og-label" data-safe>${esc(card.label)}</p>` : ''}
<div class="og-words" data-safe><h1 class="og-title">${words(card.title)}</h1><p class="og-line">${card.poem ? poemLines(card.line) : words(card.line)}</p></div>
<p class="og-url">bensiverly.com</p>
</div>
</body>
</html>
`;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

function serve(pages) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (pages.has(url)) { res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end(pages.get(url)); return; }
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// In the page: fit the title to its column (largest size whose words all fit
// in four lines or fewer), then report anything out of bounds.
function fitAndCheck({ safe, crop }) {
  const problems = [];
  const words = document.querySelector('.og-words');
  const title = document.querySelector('.og-title');
  let size = parseFloat(getComputedStyle(title).fontSize);
  for (; size >= 52; size -= 2) {
    title.style.fontSize = `${size}px`;
    const lines = Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight));
    if (title.scrollWidth <= title.clientWidth + 0.5 && lines <= 4 && words.offsetHeight <= 440) break;
  }
  if (size < 52) problems.push('the title does not fit its column at 52px');
  // Measured by the ink's line boxes, not the column's.
  const ink = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  for (const el of document.querySelectorAll('[data-safe]')) {
    const r = ink(el);
    if (r.left < safe[0] - 0.5 || r.right > safe[1] + 0.5) problems.push(`.${el.className} runs from x ${Math.round(r.left)} to ${Math.round(r.right)}, outside the safe column ${safe[0]} to ${safe[1]}`);
  }
  for (const el of document.querySelectorAll('.og-corner, .og-url')) {
    const r = ink(el);
    if (r.right > crop[0]) problems.push(`.${el.className} ends at x ${Math.round(r.right)}, inside the square crop at ${crop[0]}`);
  }
  for (const img of document.images) if (!img.naturalWidth) problems.push(`${img.getAttribute('src')} did not load`);
  for (const el of document.querySelectorAll('.og > :not(.og-art)')) {
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) problems.push(`.${el.className} leaves the card`);
  }
  return { problems, size };
}

// The families every glyph on the card was drawn in, as Chromium reports them.
async function usedFonts(page) {
  const cdp = await page.createCDPSession();
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.og *' });
  const fams = new Set();
  for (const nodeId of nodeIds) {
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    for (const f of fonts) fams.add(f.familyName);
  }
  await cdp.detach();
  return [...fams];
}

const ALLOWED = /^(Newsreader|Instrument Sans)\b/;

// The words read on whatever is behind them: with the words hidden, the
// brightest twentieth of the pixels under each line still gives them 4.5:1.
const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
async function contrast(page, sharp) {
  const lines = await page.evaluate(() => [...document.querySelectorAll('.og-corner, .og-url, .og-label, .og-title, .og-line')].flatMap((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const ink = getComputedStyle(el).color.match(/\d+/g).slice(0, 3).map(Number);
    return [...range.getClientRects()].map((r) => ({ what: `.${el.className.split(' ')[0]}`, ink, box: [r.left, r.top, r.width, r.height].map(Math.round) }));
  }));
  await page.addStyleTag({ content: '.og > :not(.og-art) { visibility: hidden; }' });
  const { data, info } = await sharp(await page.screenshot({ type: 'png' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const problems = [];
  for (const { what, ink, box: [x, y, w, h] } of lines) {
    const under = [];
    for (let j = Math.max(0, y); j < Math.min(info.height, y + h); j += 2) {
      for (let i = Math.max(0, x); i < Math.min(info.width, x + w); i += 2) {
        const k = (j * info.width + i) * 3;
        under.push(lum(data[k], data[k + 1], data[k + 2]));
      }
    }
    if (!under.length) continue;
    under.sort((a, b) => a - b);
    const ratio = (lum(...ink) + 0.05) / (under[Math.floor(under.length * 0.95)] + 0.05);
    if (ratio < 4.5) problems.push(`${what} at x ${x}, y ${y} has ${ratio.toFixed(1)}:1 on the picture, want 4.5`);
  }
  return problems;
}

async function main() {
  const puppeteer = require('puppeteer');
  const sharp = require('sharp');
  const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const outDir = (process.argv.find((a) => a.startsWith('--out=')) || '').slice(6) || path.join(ROOT, 'images');
  const cards = only.length ? CARDS.filter((c) => only.some((o) => c.file.includes(o))) : CARDS;
  const { name } = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
  const pages = new Map(cards.map((c) => [`/__og/${c.file.replace('.png', '.html')}`, cardHtml(c, name)]));
  const server = await serve(pages);
  const base = `http://127.0.0.1:${server.address().port}`;
  // Root (a container, CI) cannot use Chrome's sandbox.
  const root = typeof process.getuid === 'function' && process.getuid() === 0;
  const browser = await puppeteer.launch({ args: ['--font-render-hinting=none', ...(process.env.CI || root ? ['--no-sandbox'] : [])] });
  const failures = [];
  const rendered = [];
  try {
    for (const card of cards) {
      const page = await browser.newPage();
      await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
      await page.goto(`${base}/__og/${card.file.replace('.png', '.html')}`, { waitUntil: 'networkidle0' });
      await page.evaluate(() => document.fonts.ready);
      const { problems, size } = await page.evaluate(fitAndCheck, { safe: SAFE, crop: CROP });
      const fonts = await usedFonts(page);
      for (const f of fonts) if (!ALLOWED.test(f)) problems.push(`set in ${f}`);
      const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: W, height: H } });
      problems.push(...await contrast(page, sharp));
      if (problems.length) failures.push(`${card.file}:\n  ${problems.join('\n  ')}`);
      rendered.push({ card, png, size });
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failures.length) {
    console.error(`\n  No share card written. Fix these first:\n\n${failures.join('\n')}\n`);
    process.exit(1);
  }
  fs.mkdirSync(outDir, { recursive: true });
  for (const { card, png, size } of rendered) {
    const out = path.join(outDir, card.file);
    await sharp(png).png({ compressionLevel: 9, palette: true, quality: 92, dither: 0.8 }).toFile(out);
    console.log(`  ${card.file}  title ${size}px  ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
  }
}

module.exports = { CARDS, FROZEN, ALT, SAFE, CROP, W, H, ART };

if (require.main === module) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
