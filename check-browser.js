// Browser checks: the things only a real browser can tell us.
//
//   node check-browser.js                  every group (npm run check-browser)
//   node check-browser.js agent-contract   just the named groups
//   node check-browser.js overflow milk.html
//                                          a group on the named pages only, for
//                                          the groups that go page by page
//                                          (overflow, first-screen, menu,
//                                          copy-email, contrast)
//
// Serves the checkout the way GitHub Pages does (404.html for any missing
// path), opens it in headless Chrome through Puppeteer (a devDependency, so
// run `npm install` first; set PUPPETEER_EXECUTABLE_PATH to use another
// Chrome), and checks only deterministic results:
//
//   - no horizontal overflow at 320, 390, 768, 1024, 1280x720, 1366x768, 1440
//     on every page that carries the chrome, in Night and Day, on the screens
//     a tool renders after load (a question, the results, the paper), and on
//     the back issues
//   - first-screen bounding boxes: every page's title at every size; on the
//     home page the cover story's headline, its deck and the way in; the
//     404's way home; Life Strategy's and Decision Assist's Begin, and Life
//     Strategy's Next on a question
//   - the menu sheet from the keyboard: Enter opens it, Escape closes it,
//     focus goes back to Menu; a sheet link to a section of the same page
//     leaves focus in that section, so the next Tab stays there
//   - the copy-email button: on every page with the colophon, one click puts
//     the address in the status line beside it
//   - the tools' own keys: on each tool with keys of its own, Enter and
//     Escape pressed in the menu sheet leave the tool where it was, also with
//     focus fallen to the page body while the sheet is open, and focus
//     returns to Menu
//   - forced colors: controls keep a real edge
//   - more contrast: quiet ink and hairlines at full strength, in both
//     editions and in every part of a page that keeps an edition of its own
//   - contrast: every line of text on every page meets AA against what is
//     really behind it, as rendered, in Night and Day: the ground it is set
//     on, or the pixels of the picture it sits over
//   - print page counts: each résumé version, the worksheet and the Life
//     Strategy plan on one page; the résumé and a tool print their paper
//     alone, without the chrome, in Day ink on white; the résumé's marks
//     still print with the dialog's Background graphics box off
//   - the résumé's ?version= and ?role= links: the title, the order of the
//     AppFolio lines and the PDF each version offers, in the tool bar and
//     under the sheet
//   - Writing: each piece's text starting on the first screen, the poems'
//     lines hanging where a phone wraps them, the index whole without
//     script, Serotiny's way back to its chapters on phones and tablets, and
//     each piece printing alone in Day ink with no stanza or machine block
//     split across pages, on the sheets it needs and no more, its end mark
//     and chapter rules still there with Background graphics off
//   - the agent contract (test/fixtures/agent-contract.json): every WebMCP
//     tool's schema and read-only output, the llms.txt example outputs, each
//     example link showing what the tool shows for the same input and the
//     answer the contract's summary names (Life Strategy's priority Health,
//     with its quadrants), and what each prefilled link loads (a draft) or
//     does (the print dialog)
//   - no script errors
//
// Every page opens in its own browser context, so nothing one page saves in
// localStorage reaches the next. It exits non-zero on any failure. In CI the
// agent contract is a required job and the other groups are advisory; the
// node test job stays dependency-free.

const fs = require('fs');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { isDeepStrictEqual } = require('util');
const { chromePages, regionsOf, loadSite } = require('./build-pages');
const { fills, extractText, DAY_INK } = require('./render-resume-pdf');

const ROOT = __dirname;
// An iPhone as Safari shows it, with its bars on screen, and the smaller one without.
const PHONES = [[390, 664], [375, 812]];
const SIZES = [[320, 640], [390, 844], [768, 1024], [1024, 768], [1280, 720], [1366, 768], [1440, 900]];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
      return;
    }
    res.writeHead(404, { 'content-type': TYPES['.html'] });
    fs.createReadStream(path.join(ROOT, '404.html')).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// The pages named on the command line, if any; every page when none is.
const named = process.argv.slice(2).filter((arg) => arg.endsWith('.html'));
const wanted = (file) => !named.length || named.includes(file);
const pages = () => chromePages().filter(wanted);
// Back issues keep their own chrome, which the press does not stamp, so chromePages() leaves them out.
const BACK_ISSUES = fs.readdirSync(ROOT).filter((f) => /^(winter|spring|summer|autumn)-\d{4}\.html$/.test(f)).filter(wanted);

const failures = [];
let passes = 0;
function check(ok, message) {
  if (ok) passes++;
  else failures.push(message);
}

// still: the page as it settles, with motion off.
async function open(browser, url, { width = 1280, height = 900, edition = 'night', modelContext = false, still = false } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Our own files must load; a third-party host (jsPDF's CDN) may be
  // unreachable from a sandbox, and that is not ours.
  const origin = new URL(url).origin;
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 404|Failed to load resource: net::/.test(m.text())) errors.push(m.text()); });
  page.on('requestfailed', (r) => { if (r.url().startsWith(origin)) errors.push(`${r.url()} failed to load`); });
  page.on('response', (r) => { if (r.url().startsWith(origin) && r.status() >= 400 && r.url() !== url && r.request().resourceType() !== 'document') errors.push(`${r.url()} returned ${r.status()}`); });
  await page.setViewport({ width, height });
  if (still) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument((ed, mc) => {
    try { localStorage.setItem('edition', ed); } catch (err) { /* storage blocked */ }
    if (mc) {
      window.__tools = [];
      window.__printed = 0;
      window.print = () => { window.__printed += 1; };
      Object.defineProperty(document, 'modelContext', { value: { registerTool(t) { window.__tools.push(t); } }, configurable: true });
    }
  }, edition, modelContext);
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  return { page, errors, close: () => context.close() };
}

// Several pages at a time, each in a context of its own. Only for checks that
// need no keyboard focus: one browser has one focused page.
async function each(jobs, run, atOnce = 4) {
  const queue = jobs.slice();
  await Promise.all(Array.from({ length: atOnce }, async () => { while (queue.length) await run(queue.shift()); }));
}
const urlOf = (base, file) => (file === '404.html' ? `${base}some/missing/path` : `${base}${file}`);

// The words a reader sees in <main>, once they stop changing.
async function shown(page) {
  let before = null;
  for (let i = 0; i < 20; i++) {
    await page.waitForNetworkIdle({ idleTime: 150, timeout: 5000 }).catch(() => {});
    const now = await page.evaluate(() => (document.querySelector('main') || document.body).innerText);
    if (now === before) return now;
    before = now;
    await new Promise((r) => setTimeout(r, 150));
  }
  return before;
}

const bottom = (page, selector) => page.evaluate((s) => {
  const el = [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).pop();
  return el ? el.getBoundingClientRect().bottom : null;
}, selector);

// The screens a tool renders after load, which the overflow and contrast
// checks visit too: from the tool's own page, or from the example link the
// agent contract holds for it, by the buttons a visitor would press. A button
// the window does not show is passed over (Service of Life's Build and
// Preview, which only a narrow window has).
const CONTRACT = require('./test/fixtures/agent-contract.json').pages;
const exampleOf = (file) => [...CONTRACT[file].examples, ...CONTRACT[file].prefilled][0].url;
const SCREENS = {
  'life-strategy.html': [
    { name: 'a question', press: ['#intro-begin'], wait: '#slider-input' },
    { name: 'the results', example: true, wait: '.results' },
    { name: 'the plan', example: true, press: ['#nav-print'], wait: '.plan' },
  ],
  'native-plant-finder.html': [
    { name: 'the plants, one open', example: true, press: ['.plant-toggle'], wait: '.plant-toggle[aria-expanded="true"]' },
  ],
  'decision-assist.html': [
    { name: 'the first step', press: ['#intro-begin'], wait: '#decision-title' },
    { name: 'the ranking', example: true, wait: '#results' },
  ],
  'memorial-pamphlet.html': [
    { name: 'the front, filled in', example: true, wait: '#spread-front' },
    { name: 'the back, filled in', example: true, press: ['#toggle-spread'], wait: '#spread-back' },
  ],
  'service-of-life.html': [
    { name: 'the paper, filled in', example: true, press: ['#mtab-preview'], wait: '#preview-content' },
    { name: 'the sections', example: true, press: ['#tab-structure'], wait: '#step-structure' },
    { name: 'the words', example: true, press: ['#tab-content'], wait: '#step-content' },
    { name: 'the export step', example: true, press: ['#tab-export'], wait: '#step-export' },
  ],
};
// One job for each deeper screen of the pages being checked.
const deeper = (base) => Object.entries(SCREENS).filter(([file]) => wanted(file)).flatMap(([file, screens]) =>
  screens.map((screen) => ({ what: `${file}, ${screen.name}`, url: `${base}${screen.example ? exampleOf(file) : file}`, screen })));
async function goDeeper(page, { press = [], wait }) {
  for (const selector of press) {
    await page.waitForSelector(selector);
    if (await page.$eval(selector, (el) => el.getClientRects().length > 0)) await page.click(selector);
  }
  await page.waitForSelector(wait, { visible: true });
}

async function overflow(browser, base) {
  const jobs = [];
  const add = (job) => { for (const [width, height] of SIZES) for (const edition of ['night', 'day']) jobs.push({ ...job, width, height, edition }); };
  deeper(base).forEach(add);
  for (const file of [...pages(), ...BACK_ISSUES]) add({ what: file, url: urlOf(base, file) });
  await each(jobs, async ({ what, url, screen, width, height, edition }) => {
    const { page, errors, close } = await open(browser, url, { width, height, edition });
    if (screen) {
      await goDeeper(page, screen);
      await new Promise((r) => setTimeout(r, 250));
    }
    const over = await page.evaluate(() => {
      // These clip their art, which would also hide a line of words that runs off the screen.
      for (const el of document.querySelectorAll('main.writing, .nf, .cover, .cs-open')) el.style.overflow = 'visible';
      return document.documentElement.scrollWidth - window.innerWidth;
    });
    check(over <= 0, `${what} overflows by ${over}px at ${width}x${height} (${edition})`);
    check(!errors.length, `${what} at ${width}x${height} (${edition}): ${errors.join('; ')}`);
    await close();
  });
}

async function firstScreen(browser, base) {
  // Every page opens on its title, at every size, also on a phone on its side.
  await each(pages().flatMap((file) => [...SIZES, ...PHONES, [844, 390]].map((size) => ({ file, size }))), async ({ file, size: [width, height] }) => {
    const { page, close } = await open(browser, urlOf(base, file), { width, height });
    const b = await bottom(page, 'h1');
    check(b !== null && b <= height, `${file}: the title ends at ${b} at ${width}x${height}`);
    await close();
  });
  // The home page, which most visitors open first: the cover story's
  // headline, its deck and the way in are on the first screen, with 24px of
  // air under them, in both editions. The smallest phone gets the headline.
  if (wanted('index.html')) for (const [width, height] of [[1440, 900], [1280, 900], [1366, 768], [1280, 720], [1024, 768], [390, 844], ...PHONES, [320, 640]]) {
    for (const edition of ['night', 'day']) {
      const { page, close } = await open(browser, `${base}index.html`, { width, height, edition });
      const parts = [['the headline', '.cover-story h2'], ['the deck', '.cover-story .t-deck'], ['the way in', '.cover-more .btn']];
      for (const [what, selector] of width > 320 ? parts : parts.slice(0, 1)) {
        const b = await bottom(page, selector);
        check(b !== null && b <= height - 24, `index.html: ${what} ends at ${b}, want 24px of air at ${width}x${height} (${edition})`);
      }
      await close();
    }
  }
  // The two tools that open on a Begin button show it on the first screen
  // everywhere. On a Life Strategy question the slider and Next are there too,
  // from a 390x844 phone up.
  if (wanted('decision-assist.html')) for (const [width, height] of SIZES.concat(PHONES)) {
    const { page, close } = await open(browser, `${base}decision-assist.html`, { width, height });
    const begin = await bottom(page, '#intro-begin');
    check(begin !== null && begin <= height, `decision-assist.html: Begin ends at ${begin} at ${width}x${height}`);
    await close();
  }
  if (wanted('life-strategy.html')) for (const [width, height] of SIZES.concat(PHONES)) {
    for (const edition of ['night', 'day']) {
      const { page, close } = await open(browser, `${base}life-strategy.html`, { width, height, edition });
      const begin = await bottom(page, '#intro-begin');
      check(begin !== null && begin <= height, `life-strategy.html: Begin ends at ${begin} at ${width}x${height} (${edition})`);
      if (width >= 390 && height >= 720) {
        await page.click('#intro-begin');
        await page.waitForSelector('#nav-next');
        const next = await bottom(page, '#nav-next');
        const slider = await bottom(page, '.slider-scale');
        check(next !== null && next <= height, `life-strategy.html: Next ends at ${next} at ${width}x${height} (${edition})`);
        check(slider !== null && slider <= height, `life-strategy.html: the slider ends at ${slider} at ${width}x${height} (${edition})`);
      }
      await close();
    }
  }
  if (wanted('404.html')) for (const [width, height] of SIZES.concat(PHONES)) {
    const { page, close } = await open(browser, `${base}some/missing/path`, { width, height });
    const home = await bottom(page, '.nf-ways .btn');
    check(home !== null && home <= height, `404: the ways on end at ${home} at ${width}x${height}`);
    await close();
  }
}

async function menu(browser, base) {
  for (const file of pages()) {
    const { page, close } = await open(browser, urlOf(base, file), { width: 390, height: 844 });
    if (!(await page.$('[data-menu-open]'))) { await close(); continue; }
    await page.focus('[data-menu-open]');
    await page.keyboard.press('Enter');
    const opened = await page.evaluate(() => ({ open: document.getElementById('menu').open, expanded: document.querySelector('[data-menu-open]').getAttribute('aria-expanded'), inside: document.getElementById('menu').contains(document.activeElement) }));
    check(opened.open && opened.expanded === 'true' && opened.inside, `${file}: Enter on Menu opens the sheet and moves focus into it (${JSON.stringify(opened)})`);
    await page.keyboard.press('Escape');
    // The dialog's close event is queued, so give it a moment.
    await page.waitForFunction(() => !document.getElementById('menu').open && document.querySelector('[data-menu-open]').getAttribute('aria-expanded') === 'false', { timeout: 2000 }).catch(() => {});
    const closed = await page.evaluate(() => ({ open: document.getElementById('menu').open, expanded: document.querySelector('[data-menu-open]').getAttribute('aria-expanded'), back: document.activeElement === document.querySelector('[data-menu-open]') }));
    check(!closed.open && closed.expanded === 'false' && closed.back, `${file}: Escape closes the sheet and focus returns to Menu (${JSON.stringify(closed)})`);
    // Following a sheet link to a section of the same page (Email everywhere,
    // the departments on the home page) from the keyboard leaves focus in that
    // section, so the next Tab reaches its first control, not the page's top.
    const inPage = await page.evaluate(() => [...document.querySelectorAll('#menu .sheet-list a')].map((a) => a.getAttribute('href')).filter((h) => h.startsWith('#')));
    check(inPage.includes('#email'), `${file}: Email in the sheet goes to the foot of the same page (${inPage.join(', ')})`);
    for (const href of inPage.filter((h) => ['#tools', '#email'].includes(h))) {
      await page.focus('[data-menu-open]');
      await page.keyboard.press('Enter');
      for (let i = 0; i < 12 && !(await page.evaluate((h) => document.activeElement.matches(`#menu a[href="${h}"]`), href)); i++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => !document.getElementById('menu').open && document.querySelector('[data-menu-open]').getAttribute('aria-expanded') === 'false', { timeout: 2000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 100));
      const landed = await page.evaluate((h) => ({ hash: location.hash, inside: document.querySelector(h).contains(document.activeElement) }), href);
      check(landed.hash === href && landed.inside, `${file}: a sheet link to ${href} closes the sheet and leaves focus in that section (${JSON.stringify(landed)})`);
      await page.keyboard.press('Tab');
      const next = await page.evaluate((h) => ({ inside: document.querySelector(h).contains(document.activeElement), active: document.activeElement.textContent.trim().slice(0, 40) }), href);
      check(next.inside, `${file}: after the sheet link to ${href}, Tab lands inside that section, not on ${JSON.stringify(next.active)}`);
    }
    // A department link closes the sheet too (navigation held back, since on
    // most pages it leaves for the home page).
    await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('#menu a')) e.preventDefault(); }, true));
    await page.click('[data-menu-open]');
    await page.click('#menu .sheet-list a');
    check(!(await page.evaluate(() => document.getElementById('menu').open)), `${file}: a link in the sheet closes it`);
    await close();
  }
}

// The colophon's copy-email button, on every page that carries the colophon
// (a page may take the chrome's head alone). One click, and the status line
// beside it gives the address in site.json, whether or not the browser let
// the page write to the clipboard. The failure message leaves the address
// out, because CI keeps its logs.
async function copyEmail(browser, base) {
  const email = Buffer.from(loadSite().contact.email, 'base64').toString('utf8');
  const files = [...pages().filter((file) => regionsOf(file, fs.readFileSync(path.join(ROOT, file), 'utf8')).found.colophon), ...BACK_ISSUES];
  for (const file of files) {
    const { page, errors, close } = await open(browser, urlOf(base, file));
    await page.click('.colophon [data-copy-email]');
    await new Promise((r) => setTimeout(r, 150));
    const status = await page.$eval('.colophon .copy-status', (el) => el.textContent);
    check(status.includes(email), `${file}: a click on Copy my email leaves the status line beside it without the address`);
    check(!errors.length, `${file}: ${errors.join('; ')}`);
    await close();
  }
}

// The tools' own document-level keys must not fight the menu sheet. For each
// tool on the chrome: bring it to a state, open the sheet from the keyboard,
// press Enter (on whatever the sheet focused first) and Escape, and check the
// tool is where it was and focus is back on Menu. Then once more with focus
// fallen to the page body inside the open sheet, as a tap on the sheet's text
// leaves it in Safari: the tool's own Enter takes the body for itself, so only
// its guard for an open dialog keeps that Enter from the tool.
const TOOL_KEYS = {
  'life-strategy.html': [
    {
      // A question, the slider moved: Enter would advance to the next one.
      name: 'a question',
      url: 'life-strategy.html',
      async setup(page) {
        await page.click('#intro-begin');
        await page.waitForSelector('#slider-input');
        await page.focus('#slider-input');
        await page.keyboard.press('ArrowRight');
      },
      state: () => JSON.stringify({
        heading: (document.querySelector('#tool h1') || {}).textContent,
        progress: (document.querySelector('.progress-head') || {}).textContent,
        value: (document.getElementById('slider-input') || {}).value,
        next: !!document.getElementById('nav-next'),
      }),
    },
  ],
};

async function toolKeys(browser, base) {
  const presses = [
    { what: 'Enter', keys: ['Enter'] },
    { what: 'Escape', keys: ['Escape'] },
    { what: 'Enter with focus on the page body, then Escape', blur: true, keys: ['Enter', 'Escape'] },
  ];
  for (const [file, screens] of Object.entries(TOOL_KEYS)) {
    if (!chromePages().includes(file)) continue;
    for (const tool of screens) {
      // The Menu button shows under 900px; wider windows have the links themselves.
      for (const [width, height] of [[390, 844], [768, 1024]]) {
        const { page, errors, close } = await open(browser, `${base}${tool.url}`, { width, height });
        await tool.setup(page);
        await new Promise((r) => setTimeout(r, 300));
        const before = await page.evaluate(tool.state);
        for (const press of presses) {
          await page.focus('[data-menu-open]');
          await page.keyboard.press('Enter');
          await page.waitForFunction(() => document.getElementById('menu').open, { timeout: 2000 }).catch(() => {});
          if (press.blur) {
            const body = await page.evaluate(() => { document.activeElement.blur(); return document.activeElement === document.body && document.getElementById('menu').open; });
            check(body, `${file}, ${tool.name}, at ${width}x${height}: could not leave focus on the body with the sheet open`);
          }
          for (const key of press.keys) {
            await page.keyboard.press(key);
            await new Promise((r) => setTimeout(r, 200));
          }
          await page.waitForFunction(() => !document.getElementById('menu').open, { timeout: 2000 }).catch(() => {});
          await new Promise((r) => setTimeout(r, 400));
          const after = await page.evaluate(tool.state);
          const where = await page.evaluate(() => ({ open: document.getElementById('menu').open, back: document.activeElement === document.querySelector('[data-menu-open]') }));
          check(after === before, `${file}, ${tool.name}, at ${width}x${height}: ${press.what} in the menu sheet changed the tool (${before} became ${after})`);
          check(!where.open && where.back, `${file}, ${tool.name}, at ${width}x${height}: after ${press.what} in the sheet, the sheet is closed and focus is on Menu (${JSON.stringify(where)})`);
        }
        check(!errors.length, `${file}, ${tool.name}: ${errors.join('; ')}`);
        await close();
      }
    }
  }
}

async function forcedColors(browser, base) {
  const { page, close } = await open(browser, `${base}kit.html`, { width: 1280, height: 900 });
  // Puppeteer's emulateMediaFeatures has no forced-colors; the protocol does.
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
  const edges = await page.evaluate(() => ['.btn--outlined', '.chip', '.segmented', '.field-box'].map((s) => {
    const cs = getComputedStyle(document.querySelector(s));
    return [s, cs.outlineStyle !== 'none' || cs.borderBottomStyle !== 'none'];
  }));
  for (const [s, ok] of edges) check(ok, `kit.html: ${s} keeps an edge in forced colors`);
  // The slider draws its own track and handle in system colors; each step keeps its bar.
  const tools = await page.evaluate(() => ({
    slider: getComputedStyle(document.querySelector('.slider input')).forcedColorAdjust,
    bars: [...document.querySelectorAll('.steps .step')].every((b) => getComputedStyle(b, '::before').backgroundColor !== 'rgba(0, 0, 0, 0)'),
  }));
  check(tools.slider === 'none', `kit.html: the slider keeps its own drawing in forced colors (${tools.slider})`);
  check(tools.bars, 'kit.html: every progress step keeps its bar in forced colors');
  await close();
}

async function moreContrast(browser, base) {
  // prefers-contrast: more lifts quiet ink and hairlines to full strength, in
  // both editions, and in the parts of a page that keep an edition of their
  // own (the kit shows both side by side).
  for (const edition of ['night', 'day']) {
    const { page, close } = await open(browser, `${base}kit.html`, { width: 1280, height: 900, edition });
    const cdp = await page.createCDPSession();
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-contrast', value: 'more' }] });
    const quiet = await page.evaluate(() => [document.body, ...document.querySelectorAll('main [data-edition]')].map((el) => {
      const cs = getComputedStyle(el);
      const v = (n) => cs.getPropertyValue(n).trim();
      return [el.id || el.className || el.tagName.toLowerCase(), v('--ink-quiet') === v('--ink') && v('--rule') === v('--outline')];
    }));
    check(quiet.length > 1, 'kit.html has a part in each edition');
    for (const [where, ok] of quiet) check(ok, `kit.html (${edition}): ${where} keeps quiet ink or faint rules with more contrast`);
    await close();
  }
}

async function printCounts(browser, base) {
  const pages = (pdf) => (Buffer.from(pdf).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  // The résumé: each version on one Letter page from either edition, the
  // sheet alone, Day ink on white paper (render-resume-pdf.js checks the
  // committed PDFs the same way, and their fonts and reading order). The
  // print dialog opens with Background graphics off, and the line markers
  // and end mark are drawn as backgrounds: printed with the box off, the
  // page must paint the same colors as with it on, marks included.
  for (const version of Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'resume-content.json'), 'utf8')).versions)) {
    for (const edition of ['night', 'day']) {
      const { page, close } = await open(browser, `${base}resume.html?version=${version}`, { edition });
      const plain = Buffer.from(await page.pdf({ printBackground: false, preferCSSPageSize: true }));
      const full = Buffer.from(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
      for (const [pdf, how] of [[plain, 'Background graphics off'], [full, 'Background graphics on']]) {
        const n = pages(pdf);
        check(n === 1, `resume.html?version=${version} prints on ${n} pages (${edition}, ${how}), want 1`);
      }
      const off = fills(plain);
      const on = fills(full);
      check(isDeepStrictEqual(off, on), `resume.html?version=${version}: printed with Background graphics off it paints ${JSON.stringify(off)}, with them on ${JSON.stringify(on)} (${edition}); a mark drawn as a background needs print-color-adjust: exact`);
      await page.emulateMediaType('print');
      const marks = await page.evaluate(() => {
        const rgb = (css) => `#${(css.match(/\d+/g) || []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
        return [...document.querySelectorAll('.resume-sheet .bullets li')].map((li) => getComputedStyle(li, '::before').backgroundColor)
          .concat(getComputedStyle(document.querySelector('.resume-end')).backgroundColor).map(rgb);
      });
      const missed = [...new Set(marks)].filter((c) => !off[c]);
      check(!missed.length, `resume.html?version=${version}: the marks in ${missed.join(', ')} are missing with Background graphics off (${edition})`);
      const shown = await page.evaluate(() => {
        const hidden = ['.masthead', '.menu-sheet', '.colophon', '.toolbar', '.versions'].filter((sel) => {
          const el = document.querySelector(sel);
          return el && getComputedStyle(el).display !== 'none';
        });
        const sheet = document.querySelector('.resume-sheet');
        const grounds = [document.documentElement, document.body, sheet].map((el) => getComputedStyle(el).backgroundColor).filter((c) => c !== 'rgba(0, 0, 0, 0)');
        return { hidden, grounds, ink: getComputedStyle(sheet).color, grain: [document.body, sheet].map((el) => getComputedStyle(el).backgroundImage).join() };
      });
      check(!shown.hidden.length, `resume.html?version=${version}: ${shown.hidden.join(', ')} still print (${edition})`);
      check(!shown.grounds.length, `resume.html?version=${version}: print paints a ground, ${shown.grounds.join(', ')} (${edition})`);
      check(shown.ink === DAY_INK, `resume.html?version=${version}: the sheet prints in ${shown.ink}, not the Day ink, ${DAY_INK} (${edition})`);
      check(!shown.grain.includes('grain'), `resume.html?version=${version}: the page prints its grain (${edition})`);
      await close();
    }
  }
  for (const [file, formats] of [['memorial-preferences.html', ['Letter', 'A4']]]) {
    const { page, close } = await open(browser, `${base}${file}`);
    for (const format of formats) {
      const n = pages(await page.pdf({ format, printBackground: true, preferCSSPageSize: true }));
      check(n === 1, `${file} prints on ${n} ${format} pages, want 1`);
    }
    await close();
  }
  // The Life Strategy plan: the llms.txt example, Print plan, one Letter page,
  // in either edition, with the date filled in. Only the proof prints.
  for (const edition of ['night', 'day']) {
    const { page, close } = await open(browser, `${base}${exampleOf('life-strategy.html')}`, { edition });
    await page.click('#nav-print');
    await page.waitForSelector('.plan');
    await page.type('#print-date', 'October 28, 2026');
    const n = pages(await page.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true }));
    check(n === 1, `life-strategy.html: the plan prints on ${n} Letter pages (${edition}), want 1`);
    await page.emulateMediaType('print');
    const shown = await page.evaluate(() => {
      const hidden = ['.masthead', '.colophon', '.toolbar', '.tool-nav', '.tool-note', '.print-date-input'].filter((s) => {
        const el = document.querySelector(s);
        return el && getComputedStyle(el).display !== 'none';
      });
      const paper = getComputedStyle(document.querySelector('.plan')).backgroundImage === 'none' && getComputedStyle(document.querySelector('.plan')).backgroundColor === 'rgba(0, 0, 0, 0)';
      const ink = getComputedStyle(document.querySelector('.print-title')).color;
      return { hidden, paper, ink, date: document.getElementById('print-date-output').textContent };
    });
    check(!shown.hidden.length, `life-strategy.html: ${shown.hidden.join(', ')} still print (${edition})`);
    check(shown.paper, `life-strategy.html: the plan paints a background in print (${edition})`);
    check(shown.ink === DAY_INK, `life-strategy.html: the plan prints in ${shown.ink}, not the Day ink, ${DAY_INK} (${edition})`);
    check(shown.date === 'October 28, 2026', `life-strategy.html: the plan prints the date typed in (${JSON.stringify(shown.date)})`);
    await close();
  }
}

// Writing: the index and the eight pieces.
//   - on wide screens the essay's first lines and the poem's first stanza are
//     on the first screen, under the title
//   - a poem's lines hang: a line a phone wraps carries over indented, and
//     no two lines share a row
//   - with script off, the index still shows every piece and its words
//   - Serotiny: after a jump to a chapter, the way back to the list is on
//     screen (the sticky list from 1024px, a Chapters link below)
//   - print: see the comment above the print loop
const WRITING = ['writings.html', 'where-im-from.html', 'nobody-claps.html', 'building-things-worth-losing.html', 'milk.html', 'hot-pig-summer.html', 'the-room-love-needs-to-breathe.html', 'come-down.html', 'serotiny.html'];
const POEMS = ['milk.html', 'hot-pig-summer.html', 'the-room-love-needs-to-breathe.html', 'come-down.html'];

async function writing(browser, base) {
  await each(WRITING.flatMap((file) => SIZES.concat([[375, 812]]).map((size) => ({ file, size }))), async ({ file, size: [width, height] }) => {
    const { page, errors, close } = await open(browser, `${base}${file}`, { width, height });
    if (width >= 1024 && file !== 'writings.html' && file !== 'serotiny.html') {
      const first = await page.evaluate(() => {
        const el = document.querySelector('#piece-body p, #piece-body .ln');
        return el ? el.getBoundingClientRect().top + 40 : null;
      });
      check(first !== null && first <= height, `${file}: the text starts at ${first}, below the first screen at ${width}x${height}`);
    }
    check(!errors.length, `${file} at ${width}x${height}: ${errors.join('; ')}`);
    await close();
  });
  for (const file of POEMS) {
    for (const [width, height] of [[320, 640], [390, 844], [1280, 900]]) {
      const { page, close } = await open(browser, `${base}${file}`, { width, height });
      const lines = await page.evaluate(() => [...document.querySelectorAll('.verse .ln')].map((ln) => {
        const rects = [...ln.getClientRects()];
        const range = document.createRange();
        range.selectNodeContents(ln);
        const rows = [...new Set([...range.getClientRects()].map((r) => Math.round(r.top)))].sort((a, b) => a - b);
        const first = range.getClientRects()[0];
        const last = [...range.getClientRects()].pop();
        return { text: ln.textContent, top: rects[0].top, bottom: rects[0].bottom, rows: rows.length, start: Math.round(first.left), wrapStart: Math.round(last.left) };
      }));
      const overlap = lines.some((l, i) => i && l.top < lines[i - 1].bottom - 1);
      check(!overlap, `${file}: two lines share a row at ${width}x${height}`);
      for (const l of lines.filter((x) => x.rows > 1)) {
        check(l.wrapStart > l.start, `${file}: "${l.text}" wraps at ${width}x${height} without a hanging indent`);
      }
      await close();
    }
  }
  // With script off the index is the whole index.
  {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setViewport({ width: 390, height: 844 });
    await page.goto(`${base}writings.html`, { waitUntil: 'networkidle0' });
    const seen = await page.evaluate(() => [...document.querySelectorAll('.entry')].map((e) => ({ title: e.querySelector('h3').textContent.trim(), shown: e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' })));
    check(seen.length === 9 && seen.every((e) => e.shown), `writings.html without script shows ${seen.filter((e) => e.shown).length} of 9 entries`);
    await context.close();
  }
  // Serotiny on phones and tablets: the list of chapters sits once, above
  // chapter 1, and a Chapters link waits at the foot of the screen once it
  // has scrolled away. Wide screens keep the list itself in view instead.
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1280, 720]]) {
    const { page, close } = await open(browser, `${base}serotiny.html`, { width, height });
    const state = () => page.evaluate(() => {
      const link = document.querySelector('.to-chapters');
      const r = link.getBoundingClientRect();
      const cs = getComputedStyle(link);
      const list = document.getElementById('chapters').getBoundingClientRect();
      return { shown: cs.display !== 'none' && cs.visibility === 'visible' && r.top >= 0 && r.bottom <= innerHeight, listTop: Math.round(list.top), listBottom: Math.round(list.bottom) };
    });
    const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 300)))));
    await page.click('#chapters a[href="#chapter-6"]');
    await settle();
    const after = await state();
    if (width < 1024) {
      check(after.shown, `serotiny.html at ${width}x${height}: after a jump to chapter 6 there is no Chapters link on screen`);
      await page.click('.to-chapters');
      await settle();
      const back = await state();
      check(back.listTop >= 0 && back.listTop < height, `serotiny.html at ${width}x${height}: the Chapters link leaves the list at ${back.listTop}px, not on screen`);
    } else {
      check(after.listTop >= 0 && after.listBottom <= height, `serotiny.html at ${width}x${height}: after a jump the list of chapters is at ${after.listTop} to ${after.listBottom}px, off screen`);
      check(!after.shown, `serotiny.html at ${width}x${height}: the Chapters link shows beside the sticky list`);
    }
    await close();
  }
  // At the top of the story the list is on screen, so the link waits.
  {
    const { page, close } = await open(browser, `${base}serotiny.html`, { width: 390, height: 844 });
    const shown = await page.evaluate(() => getComputedStyle(document.querySelector('.to-chapters')).visibility === 'visible');
    check(!shown, 'serotiny.html at 390x844: the Chapters link shows before the list has scrolled away');
    await close();
  }

  // Print, from the dialog's defaults: Letter, its default margins, and
  // Background graphics off. The piece alone, in Day ink on white, no chrome,
  // no way-on links; a stanza and a machine block never split; Serotiny's
  // band prints as plain type. The marks (the end mark, the chapter rules)
  // print with Background graphics off: the page paints the same colors
  // with the box off as with it on. A short piece takes the sheets SHEETS
  // allows, and no sheet holds only the end matter (the year, the ©).
  const DIALOG = { top: '0.4in', right: '0.4in', bottom: '0.4in', left: '0.4in' };
  const SHEETS = { 'writings.html': 2, 'where-im-from.html': 2, 'nobody-claps.html': 1, 'building-things-worth-losing.html': 2, 'milk.html': 2, 'hot-pig-summer.html': 2, 'the-room-love-needs-to-breathe.html': 2, 'come-down.html': 1, 'serotiny.html': 13 };
  const pdfPages = (pdf) => (Buffer.from(pdf).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  // Words as pdftotext gives them: a word Chrome hyphenated at a line end is joined again.
  const words = (s) => s.replace(/[\u00ad\u2010]\s*/g, '').replace(/[\s\u00a0]+/g, ' ').trim();
  await each(WRITING.flatMap((file) => ['night', 'day'].map((edition) => ({ file, edition }))), async ({ file, edition }) => {
    {
      const { page, close } = await open(browser, `${base}${file}`, { edition });
      const plain = Buffer.from(await page.pdf({ format: 'Letter', margin: DIALOG, printBackground: false }));
      const full = Buffer.from(await page.pdf({ format: 'Letter', margin: DIALOG, printBackground: true }));
      const n = pdfPages(plain);
      check(n === pdfPages(full), `${file}: prints on ${n} pages with Background graphics off, ${pdfPages(full)} with them on (${edition})`);
      check(n >= 1 && n <= SHEETS[file], `${file} prints on ${n} Letter pages, want ${SHEETS[file]} at most (${edition})`);
      const off = fills(plain);
      const on = fills(full);
      check(isDeepStrictEqual(off, on), `${file}: printed with Background graphics off it paints ${JSON.stringify(off)}, with them on ${JSON.stringify(on)} (${edition}); a mark drawn as a background is lost`);
      await page.emulateMediaType('print');
      const shown = await page.evaluate(() => {
        const visible = (sel) => [...document.querySelectorAll(sel)].filter((el) => el.checkVisibility()).length;
        const hidden = ['.masthead', '.menu-sheet', '.colophon', '.piece-nav', '.chapters', '.to-chapters', '.feedback', '.lr-art', '.piece-art', 'main .pic'].filter((sel) => visible(sel));
        const main = document.querySelector('main');
        const grounds = [document.documentElement, document.body, main, document.querySelector('.lr-band'), ...document.querySelectorAll('.machine')].filter(Boolean).map((el) => getComputedStyle(el).backgroundColor).filter((c) => c !== 'rgba(0, 0, 0, 0)');
        const keep = [...document.querySelectorAll('.stanza, .machine')].filter((el) => getComputedStyle(el).breakInside !== 'avoid').length;
        // A mark survives Background graphics off when it is drawn as a
        // border (or asks for exact color); a background alone is dropped.
        const drawn = (cs) => (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') || cs.printColorAdjust === 'exact';
        const marks = [...document.querySelectorAll('.end-mark')].map((el) => getComputedStyle(el))
          .concat([...document.querySelectorAll('.chapter')].flatMap((el) => [getComputedStyle(el, '::before'), getComputedStyle(el, '::after')]).filter((cs) => cs.content !== 'none'));
        const end = document.querySelector('.piece-end');
        const body = document.getElementById('piece-body');
        const blocks = body ? body.querySelectorAll('p, .ln, dd') : document.querySelectorAll('.entry-excerpt');
        return {
          hidden, grounds, keep,
          ink: getComputedStyle(main).color,
          title: getComputedStyle(document.querySelector('h1')).color,
          grain: [...document.querySelectorAll('body, body *')].some((el) => [null, '::before', '::after'].some((p) => getComputedStyle(el, p).backgroundImage.includes('grain'))),
          marks: marks.length,
          lost: marks.filter((cs) => !drawn(cs)).length,
          endKept: !end || getComputedStyle(end).breakBefore === 'avoid',
          last: blocks.length ? blocks[blocks.length - 1].textContent : '',
        };
      });
      check(!shown.hidden.length, `${file}: ${shown.hidden.join(', ')} still print (${edition})`);
      check(!shown.grounds.length, `${file}: print paints a ground, ${shown.grounds.join(', ')} (${edition})`);
      check(shown.ink === DAY_INK && shown.title === DAY_INK, `${file}: prints in ${shown.ink} and ${shown.title}, not the Day ink, ${DAY_INK} (${edition})`);
      check(!shown.keep, `${file}: ${shown.keep} stanzas or machine blocks may split across pages (${edition})`);
      check(!shown.grain, `${file}: the page prints its grain (${edition})`);
      check(shown.endKept, `${file}: the year and end mark may print on a page of their own (${edition})`);
      if (file !== 'writings.html') check(shown.marks > 0 && !shown.lost, `${file}: ${shown.lost} of ${shown.marks} marks (end mark, chapter rules) are drawn as backgrounds and drop out with Background graphics off (${edition})`);
      // The last sheet carries the piece, not only its year and the ©:
      // without the © the page count is the same, and (with pdftotext) the
      // last page holds the end of the last line.
      await page.addStyleTag({ content: '@media print { .rights { display: none !important; } }' });
      const bare = pdfPages(await page.pdf({ format: 'Letter', margin: DIALOG, printBackground: false }));
      check(bare === n, `${file}: the © prints alone on page ${n} (${edition})`);
      const text = extractText(plain);
      if (text !== null) {
        const sheets = text.split('\f').filter((t) => t.trim());
        const tail = words(shown.last).split(' ').slice(-3).join(' ');
        check(words(sheets[sheets.length - 1] || '').includes(tail), `${file}: the last printed page does not end the piece ("${tail}") (${edition})`);
      }
      await close();
    }
  });
}

// The answer an llms.txt example link puts on the screen, read the way a
// person reads it. Comparing the link with the tool alone would pass a
// regression both share (they render through the same code), so each example
// with a summary in the contract is read here against fixed values:
//   - answer(out): the tool's output, whose hash the contract pins, in the
//     summary's shape; it must equal the summary (what llms.txt promises,
//     e.g. "(priority: Health)")
//   - shown(): run in the page, what the link shows
//   - want(summary, out): what it must show
// Every example with a summary needs an entry.
const ANSWERS = {
  'life-strategy.html': {
    answer: (out) => ({ priority: out.priority.area }),
    shown: () => {
      const t = (el) => (el ? el.textContent.trim() : null);
      const quadrants = {};
      for (const block of document.querySelectorAll('#results .quadrant-block')) {
        quadrants[t(block.querySelector('.quadrant-block-title')).toLowerCase()] = [...block.querySelectorAll('.quadrant-block-list li:not(.is-empty)')].map(t);
      }
      return { priority: t(document.querySelector('#results .focus-category')), quadrants };
    },
    want: (summary, out) => ({ priority: summary.priority, quadrants: out.quadrants }),
  },
  'decision-assist.html': {
    answer: (out) => ({ top_choice: out.top_choice, ranking: out.ranking.map((r) => [r.option, r.percentage]) }),
    shown: () => {
      const t = (el) => (el ? el.textContent.trim() : null);
      return {
        top_choice: t(document.querySelector('#results .winner-name')),
        ranking: [...document.querySelectorAll('#results .ranked-item')].map((item) => [t(item.querySelector('.ranked-name')), parseInt(t(item.querySelector('.ranked-score')), 10)]),
      };
    },
    want: (summary) => ({ top_choice: summary.top_choice, ranking: summary.ranking }),
  },
  'native-plant-finder.html': {
    // The page groups plants by layer, so it shows the tool's plants in another order.
    answer: (out) => ({ plants: out.plant_count, nurseries: out.nurseries.length, first: out.plants[0].common_name }),
    shown: () => {
      const t = (el) => el.textContent.trim();
      return {
        plants: [...document.querySelectorAll('.plant-card .plant-name')].map(t).sort(),
        nurseries: [...document.querySelectorAll('.nursery-item .nursery-name')].map(t).sort(),
      };
    },
    want: (summary, out) => ({ plants: out.plants.map((p) => p.common_name).sort(), nurseries: out.nurseries.map((n) => n.name).sort() }),
  },
};

async function agentContract(browser, base) {
  const contract = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'agent-contract.json'), 'utf8'));
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const run = (page, tool, input) => page.evaluate(async (t, i) => (await window.__tools.find((x) => x.name === t).execute(i)).content[0].text, tool, input);
  for (const [file, spec] of Object.entries(contract.pages)) {
    const { page, errors, close } = await open(browser, `${base}${file}`, { modelContext: true });
    const tools = await page.evaluate(() => window.__tools.map((t) => ({ name: t.name, description: t.description, inputSchema: JSON.parse(JSON.stringify(t.inputSchema)), annotations: t.annotations ? JSON.parse(JSON.stringify(t.annotations)) : null })));
    check(JSON.stringify(tools) === JSON.stringify(spec.webmcp), `${file}: WebMCP tools differ from the contract`);
    for (const [name, want] of Object.entries(spec.readOnlyOutputs)) {
      const got = JSON.parse(await run(page, name, {}));
      check(JSON.stringify(got) === JSON.stringify(want), `${file}: ${name} returns something new`);
    }
    check(await page.evaluate(() => window.__printed) === 0, `${file}: the bare page opens the print dialog`);
    check(!errors.length, `${file}: ${errors.join('; ')}`);
    await close();

    // Each llms.txt example twice: the tool on a fresh page (its output must
    // hash the same), and the prefilled link (it must show what the tool
    // showed, and the answer the summary names).
    for (const ex of spec.examples) {
      const byTool = await open(browser, `${base}${file}`, { modelContext: true });
      const bare = await shown(byTool.page);
      const out = await run(byTool.page, ex.tool, ex.input);
      check(sha(out) === ex.sha256, `${file}: ${ex.tool} on the llms.txt example returns something new`);
      const afterTool = await shown(byTool.page);
      await byTool.close();
      const byLink = await open(browser, `${base}${ex.url}`, { modelContext: true });
      const afterLink = await shown(byLink.page);
      check(afterLink !== bare, `${file}: the prefilled link ${ex.url} leaves the page as it was`);
      check(afterLink === afterTool, `${file}: the prefilled link ${ex.url} shows something other than ${ex.tool} on the same input`);
      if (ex.summary) {
        const answers = ANSWERS[file];
        check(!!answers, `${file}: the llms.txt example has a summary but check-browser.js has no reader for the page's answer`);
        if (answers) {
          const output = JSON.parse(out);
          const said = answers.answer(output);
          check(isDeepStrictEqual(said, ex.summary), `${file}: ${ex.tool} answers ${JSON.stringify(said)}, but the contract's summary (what llms.txt promises) is ${JSON.stringify(ex.summary)}`);
          const got = await byLink.page.evaluate(answers.shown);
          const want = answers.want(ex.summary, output);
          check(isDeepStrictEqual(got, want), `${file}: the prefilled link ${ex.url} shows ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
        }
      }
      check(!byLink.errors.length, `${ex.url}: ${byLink.errors.join('; ')}`);
      await byLink.close();
    }

    // Links whose result is a draft the page reports, or an action.
    for (const link of spec.prefilled) {
      const { page: p, errors: errs, close: done } = await open(browser, `${base}${link.url}`, { modelContext: true });
      await shown(p);
      for (const [name, want] of Object.entries(link.readOnly || {})) {
        const got = JSON.parse(await run(p, name, {}));
        check(JSON.stringify(got) === JSON.stringify(want), `${link.url}: ${name} reports a different draft`);
      }
      if ('prints' in link) {
        const printed = await p.evaluate(() => window.__printed);
        check(printed === (link.prints ? 1 : 0), `${link.url}: opened the print dialog ${printed} times`);
      }
      check(!errs.length, `${link.url}: ${errs.join('; ')}`);
      await done();
    }
  }

  // The résumé's links: ?version= and its alias ?role= pick the title, the
  // sheet, the AppFolio lines that show and their order, and the PDF on offer
  // (test/fixtures/resume-content.json); no value, or one it does not know,
  // gives the default.
  const resume = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'resume-content.json'), 'utf8'));
  const links = [['resume.html', resume.default], ['resume.html?version=nope', resume.default], ['resume.html?role=', resume.default]];
  for (const version of Object.keys(resume.versions)) links.push([`resume.html?version=${version}`, version], [`resume.html?role=${version}`, version]);
  links.push(['resume.html?version=general&role=ai-native', 'general'], ['resume.html?version=nope&role=ai-native', resume.default], ['resume.html?version=toString', resume.default]);
  for (const [url, version] of links) {
    const { page, errors, close } = await open(browser, `${base}${url}`);
    const got = await page.evaluate(() => ({
      title: document.getElementById('roleTitle').textContent,
      // The sheet whose lines are on screen: one, and only one, of the two.
      sheet: [...new Set([...document.querySelectorAll('.resume-sheet [data-sheet]')].filter((el) => el.getClientRects().length).map((el) => el.dataset.sheet))].join(' + '),
      bulletOrder: [...document.querySelectorAll('#appfolioBullets [data-bullet]')].filter((li) => li.getClientRects().length).map((li) => li.dataset.bullet),
      pdf: document.getElementById('dlLink').getAttribute('href'),
    }));
    const foot = await page.evaluate(() => document.getElementById('versionLink').getAttribute('href'));
    check(isDeepStrictEqual(got, resume.versions[version]), `${url}: shows ${JSON.stringify(got)}, want the ${version} version ${JSON.stringify(resume.versions[version])}`);
    check(isDeepStrictEqual(got.pdf, contract.resume.versions[version]), `${url}: offers ${got.pdf}, the contract says ${contract.resume.versions[version]}`);
    check(foot === got.pdf, `${url}: the download line under the sheet offers ${foot}, the tool bar ${got.pdf}`);
    check(!errors.length, `${url}: ${errors.join('; ')}`);
    await close();
  }
}

// Every line of text, against what is really behind it. For each element with
// text of its own, on every page, in Night and Day, on a phone and a desktop:
// its color, with every opacity above it, over the first solid ground above it
// must reach WCAG AA, 4.5:1, or 3:1 from 24px (18.66px bold). Text that sits
// over a picture, or on a ground that is not one flat color, is read from the
// screen instead: the window is photographed with its words made clear, and the
// ratio must hold in every patch of picture behind the words. The tokens'
// pairs are tested in test/theme.test.js; this catches a rule that sets a
// role on a ground it was not meant for, and a picture too bright to set on.
const PATCH = 12;   // px: smaller than a word, larger than the grain
// The pages that set words over a full-width picture, which falls differently again on a tablet.
const OVER_A_PICTURE = ['index.html', 'housing-as-an-api-call.html', '404.html', 'consulting.html'];

function readText() {
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (m) { const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; }
    const k = /color\(srgb ([^)]+)\)/.exec(c);   // what color-mix() computes to
    if (k) { const [r, g, b, a = 1] = k[1].split(/[\s/]+/).filter(Boolean).map(Number); return { r: r * 255, g: g * 255, b: b * 255, a }; }
    return null;
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (p, q) => { const [hi, lo] = [lum(p), lum(q)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  // The grain is part of the ground it is printed on. Anything else painted there is a picture.
  const grainOnly = (image) => !image.includes('gradient') && (image.match(/url\([^)]*\)/g) || ['']).every((url) => url.includes('/grain-'));
  const pictures = [...document.querySelectorAll('img, canvas, video')].filter((el) => el.getClientRects().length).map((el) => ({ el, r: el.getBoundingClientRect() }));
  const out = { solid: [], onPicture: [] };
  window.__overPicture = [];   // the text nodes to read from the screen
  const seen = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement;
    const words = walk.currentNode.textContent.trim();
    if (!words || seen.has(el)) continue;
    seen.add(el);
    if (el.closest('svg, script, style, noscript, template, option, .visually-hidden, .skip-link, dialog:not([open]), [hidden], :disabled, [aria-disabled="true"]')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible' || !el.checkVisibility({ opacityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(walk.currentNode);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    const fg = parse(cs.color);
    if (!fg) { out.solid.push({ words, got: 0, need: 4.5, why: `unread color ${cs.color}` }); continue; }
    // The ground: the first solid color above, unless something is painted over it.
    let bg = null, painted = false;
    for (let a = el; a; a = a.parentElement) {
      const s = getComputedStyle(a);
      fg.a *= Number(s.opacity);
      if (bg) continue;
      if (s.backgroundImage !== 'none' && !grainOnly(s.backgroundImage)) painted = true;
      const c = parse(s.backgroundColor);
      if (c && c.a === 1) bg = c;
      else if (c && c.a > 0) painted = true;
    }
    bg = bg || { r: 255, g: 255, b: 255, a: 1 };
    const size = parseFloat(cs.fontSize);
    const need = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5;
    const box = rects.reduce((b, r) => ({ l: Math.min(b.l, r.left), t: Math.min(b.t, r.top), r: Math.max(b.r, r.right), b: Math.max(b.b, r.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 });
    // A picture above the text's own solid ground is behind it; one below that ground is covered.
    const lit = pictures.some(({ el: pic, r }) => r.left < box.r && r.right > box.l && r.top < box.b && r.bottom > box.t && !pic.contains(el));
    const note = { words: words.slice(0, 40), size, need, fg };
    if (lit || painted) { window.__overPicture.push(walk.currentNode); out.onPicture.push({ ...note, lines: rects.length }); }
    else { const got = ratio(over(fg, bg), bg); if (got < need) out.solid.push({ ...note, got }); }
  }
  return out;
}

// Where line j of a text sits in the window now, scrolled to if it is out of sight or under the masthead.
function lineAt(i, j) {
  const range = document.createRange();
  range.selectNodeContents(window.__overPicture[i]);
  const rect = () => [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1)[j];
  const inside = (r) => r.bottom <= innerHeight && (r.top >= 64 || scrollY === 0);
  let r = rect();
  const from = scrollY;
  if (!inside(r)) { scrollTo({ top: scrollY + r.top - 120, behavior: 'instant' }); r = rect(); }
  return { moved: scrollY !== from, x: r.left, y: r.top, w: r.width, h: r.height };
}

// The lowest ratio in any patch of the window behind one line, from a photograph of it without the words.
async function worstPatch(png, at, fg, patch) {
  const lum = (r, g, b) => {
    const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
  const [x1, y1] = [Math.max(0, Math.floor(at.x)), Math.max(0, Math.floor(at.y))];
  const [w, h] = [Math.min(bitmap.width, Math.ceil(at.x + at.w)) - x1, Math.min(bitmap.height, Math.ceil(at.y + at.h)) - y1];
  if (w < 1 || h < 1) return Infinity;
  const canvas = new OffscreenCanvas(w, h);
  const g = canvas.getContext('2d');
  g.drawImage(bitmap, x1, y1, w, h, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, w, h);
  let worst = Infinity;
  for (let y0 = 0; y0 < h; y0 += patch) {
    for (let x0 = 0; x0 < w; x0 += patch) {
      let r = 0, gr = 0, b = 0, n = 0;
      for (let y = y0; y < Math.min(y0 + patch, h); y++) for (let x = x0; x < Math.min(x0 + patch, w); x++) { const i = 4 * (y * w + x); r += data[i]; gr += data[i + 1]; b += data[i + 2]; n++; }
      r /= n; gr /= n; b /= n;
      const back = lum(r, gr, b);
      const front = lum(fg.r * fg.a + r * (1 - fg.a), fg.g * fg.a + gr * (1 - fg.a), fg.b * fg.a + b * (1 - fg.a));
      worst = Math.min(worst, (Math.max(back, front) + 0.05) / (Math.min(back, front) + 0.05));
    }
  }
  return worst;
}

async function contrast(browser, base) {
  const jobs = [];
  const add = (job) => {
    const sizes = [[390, 844], ...(OVER_A_PICTURE.includes(job.what) ? [[744, 1133]] : []), [1280, 900]];
    for (const edition of ['night', 'day']) for (const size of sizes) jobs.push({ ...job, edition, size });
  };
  for (const file of pages()) add({ what: file, url: urlOf(base, file) });
  deeper(base).forEach(add);
  await each(jobs, async ({ what, url, screen, edition, size: [width, height] }) => {
    const { page, close } = await open(browser, url, { width, height, edition, still: true });
    if (screen) await goDeeper(page, screen);
    // Every picture in place, whether or not it has been scrolled to.
    await page.evaluate(async () => {
      for (const img of document.images) img.loading = 'eager';
      await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
    });
    const { solid, onPicture } = await page.evaluate(readText);
    const bad = solid.map((t) => `"${t.words}" ${t.why || `${t.got.toFixed(2)}:1 at ${Math.round(t.size)}px`}`);
    if (onPicture.length) {
      await page.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; caret-color: transparent !important; }' });
      let shot = null;
      for (const [i, t] of onPicture.entries()) {
        let worst = Infinity;
        for (let j = 0; j < t.lines; j++) {
          const at = await page.evaluate(lineAt, i, j);
          if (at.moved || !shot) shot = await page.screenshot({ captureBeyondViewport: false, encoding: 'base64' });
          worst = Math.min(worst, await page.evaluate(worstPatch, shot, at, t.fg, PATCH));
        }
        if (worst < t.need) bad.push(`"${t.words}" ${worst.toFixed(2)}:1 at ${Math.round(t.size)}px, over a picture`);
      }
    }
    check(!bad.length, `${what} (${edition}, ${width}): text under AA: ${bad.join('; ')}`);
    await close();
  });
}

const GROUPS = { overflow, 'first-screen': firstScreen, menu, 'copy-email': copyEmail, 'tool-keys': toolKeys, 'forced-colors': forcedColors, 'more-contrast': moreContrast, contrast, print: printCounts, writing, 'agent-contract': agentContract };

async function main(argv = process.argv.slice(2)) {
  const groups = argv.filter((name) => !name.endsWith('.html'));
  const unknown = [...groups.filter((name) => !GROUPS[name]), ...named.filter((file) => ![...chromePages(), ...BACK_ISSUES].includes(file))];
  if (unknown.length) {
    process.stderr.write(`check-browser.js: no group or page ${unknown.join(', ')}. Groups: ${Object.keys(GROUPS).join(', ')}.\n`);
    process.exit(2);
  }
  let puppeteer;
  try { puppeteer = require('puppeteer'); } catch (err) {
    // Puppeteer is an ES module: on a Node that cannot require one it fails
    // with ERR_REQUIRE_ESM, which is not a missing install.
    let wants = '';
    try { wants = ` Puppeteer asks for Node ${JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', 'puppeteer', 'package.json'), 'utf8')).engines.node}; this is ${process.version}.`; } catch (e) { /* not installed */ }
    process.stderr.write(`check-browser.js could not load Puppeteer: ${err && err.code ? `${err.code} ` : ''}${err && err.message}\n`);
    process.stderr.write(err && err.code === 'MODULE_NOT_FOUND' ? 'Run `npm install` first.\n' : `${wants.trim()}\n`);
    process.exit(2);
  }
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  // Chrome refuses its sandbox as root (CI containers); the pages are our own.
  const root = process.getuid && process.getuid() === 0;
  const browser = await puppeteer.launch({ args: process.env.CI || root ? ['--no-sandbox'] : [] });
  try {
    for (const [name, run] of Object.entries(GROUPS).filter(([n]) => !groups.length || groups.includes(n))) {
      const before = failures.length;
      await run(browser, base);
      process.stdout.write(`${failures.length === before ? 'ok  ' : 'FAIL'} ${name}\n`);
    }
  } finally {
    await browser.close();
    server.close();
  }
  for (const f of failures) process.stdout.write(`  - ${f}\n`);
  process.stdout.write(`${passes} passed, ${failures.length} failed\n`);
  process.exitCode = failures.length ? 1 : 0;
}

if (require.main === module) main();
