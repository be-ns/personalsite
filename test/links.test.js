'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT, htmlPages, readPage, MOVED } = require('./helpers');
const { parseHtml, findAll, textContent } = require('../build-pages');

// Every internal URL in the static markup (scripts aside): href, src and srcset.
function urls(html) {
  const doc = parseHtml(html);
  const out = [];
  for (const el of findAll(doc, (e) => e.tag !== 'script')) {
    for (const attr of ['href', 'src']) if (attr in el.attrs) out.push(el.attrs[attr]);
    if ('srcset' in el.attrs) out.push(...el.attrs.srcset.split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean));
  }
  return out.filter((u) => !/^(https?:|mailto:|data:|tel:|javascript:)/.test(u));
}

// The page a URL points at, relative to the site root ('' means this page).
function targetFile(url, page) {
  const file = url.split('#')[0].split('?')[0];
  if (file === '') return page;
  if (file === '/') return 'index.html';
  return file.replace(/^\//, '');
}

const idCache = new Map();
function idsOf(file) {
  if (!idCache.has(file)) {
    const doc = parseHtml(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    idCache.set(file, new Set(findAll(doc, (el) => 'id' in el.attrs).map((el) => el.attrs.id)));
  }
  return idCache.get(file);
}

for (const page of htmlPages()) {
  test(`${page} internal links resolve to real files`, () => {
    for (const url of urls(readPage(page))) {
      const file = targetFile(url, page);
      assert.ok(fs.existsSync(path.join(ROOT, file)), `${url} should exist`);
    }
  });

  test(`${page} #fragments point at real ids`, () => {
    for (const url of urls(readPage(page))) {
      const hash = url.indexOf('#');
      if (hash < 0) continue;
      const frag = decodeURIComponent(url.slice(hash + 1));
      if (frag === '' || frag === 'top') continue;
      const file = targetFile(url, page);
      if (!file.endsWith('.html')) continue;
      assert.ok(idsOf(file).has(frag), `${url} on ${page}: ${file} has no id="${frag}"`);
    }
  });
}

test('sitemap.xml lists every page and nothing else', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const listed = [...sitemap.matchAll(/<loc>https:\/\/bensiverly\.com\/([^<]*)<\/loc>/g)]
    .map((m) => m[1] || 'index.html')
    .sort();
  // Pages marked noindex (the 404 error page, private tools) stay out of the sitemap.
  const indexable = htmlPages().filter((p) => !/<meta name="robots" content="noindex/.test(readPage(p)));
  assert.deepEqual(listed, indexable);
});

test('robots.txt points at the sitemap', () => {
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert.match(robots, /Sitemap: https:\/\/bensiverly\.com\/sitemap\.xml/);
});

// ------------------------------------------------ the retired department ----
// Ben stopped consulting in December 2026. The four pages were live, so their
// addresses stay: consulting.html says it is closed, the other three redirect.
// Nothing else on the site offers consulting or links to them.
const CLOSED = 'consulting.html';
const OLD = [CLOSED, ...Object.keys(MOVED)];
const flat = (el) => textContent(el).replace(/\s+/g, ' ').trim();
const links = (el) => findAll(el, (e) => e.tag === 'a').map((a) => [flat(a), a.attrs.href]);
const refreshes = (doc) => findAll(doc, (el) => el.tag === 'meta' && el.attrs['http-equiv'] === 'refresh').map((el) => el.attrs.content);

for (const page of OLD) {
  test(`${page} is still there, noindex, with its canonical where it points`, () => {
    const html = readPage(page);
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.ok(html.includes(`<link rel="canonical" href="https://bensiverly.com/${MOVED[page] || page}">`));
  });
}

test(`${CLOSED} says consulting is closed and gives the ways on`, () => {
  const doc = parseHtml(readPage(CLOSED));
  assert.deepEqual(refreshes(doc), [], 'a page to read, not a redirect');
  assert.deepEqual(findAll(doc, (el) => el.tag === 'h1').map(flat), ['Consulting is closed.']);
  const [main] = findAll(doc, (el) => el.tag === 'main');
  assert.deepEqual(links(main), [['The free tools', 'index.html#tools'], ['Writing', 'writings.html'], ['Home', 'index.html']]);
});

for (const [page, target] of Object.entries(MOVED)) {
  test(`${page} redirects to ${target} in one step`, () => {
    const doc = parseHtml(readPage(page));
    assert.deepEqual(refreshes(doc), [`0; url=${target}`]);
    assert.deepEqual(refreshes(parseHtml(readPage(target))), [], `${target} is a page, not another redirect`);
    assert.equal(findAll(doc, (el) => el.tag === 'h1').length, 1);
    const [body] = findAll(doc, (el) => el.tag === 'body');
    assert.deepEqual(links(body).map(([, href]) => href), [target], 'one plain link, for a browser that does not follow the refresh');
    assert.equal(findAll(doc, (el) => el.tag === 'script').length, 0, 'no scripts');
  });
}

test('the essay outlived the department: where-im-from.html is in the sitemap and llms.txt', () => {
  assert.ok(readPage('sitemap.xml').includes('<loc>https://bensiverly.com/where-im-from.html</loc>'));
  assert.ok(readPage('llms.txt').includes('](https://bensiverly.com/where-im-from.html)'));
});

// What an offer looks like, each with a sample it must catch. A piece that
// needs one of these words for something else narrows the line on purpose.
const OFFERS = [
  { what: 'a rate', re: /\$\s?\d[\d,.]*\s*(?:an?|per|\/)\s*(?:hour|hr|day|week)\b|\b(?:by the hour|hourly)\b[^$]{0,40}\$\s?\d/i, catches: ['$100 an hour', '$2,000/day', '$100 per hr', 'By the hour ......... $100', 'Hourly: $100'] },
  { what: 'clients', re: /\bclients\b/i, catches: ['I take a few clients at a time'] },
  { what: 'the pitch', re: /\bfirst conversation\b|\brate card\b|\bhelping small companies\b/i, catches: ['Ask for a first conversation', 'The rate card', 'Now helping small companies'] },
  { what: 'an old address', re: new RegExp(OLD.map((page) => page.replace('.', '\\.')).join('|')), catches: OLD.map((page) => `https://bensiverly.com/${page}`) },
  { what: 'consulting', re: /\bconsult/i, catches: ['05 Consulting', 'a consultant'] },
];

test('no page offers consulting, and nothing links to the old addresses', () => {
  for (const { what, re, catches } of OFFERS) for (const sample of catches) assert.match(sample, re, `${what}: the check catches "${sample}"`);
  const files = [...htmlPages().filter((page) => !OLD.includes(page)), 'llms.txt', 'sitemap.xml', 'site.webmanifest'];
  for (const file of files) {
    // The whole file, head tags, structured data and scripts included, and a
    // page's words on their own: a price can be split across tags.
    const source = readPage(file);
    for (const text of file.endsWith('.html') ? [source, flat(parseHtml(source))] : [source]) {
      for (const { what, re } of OFFERS) {
        const m = re.exec(text);
        assert.ok(!m, m && `${file} has ${what}: "…${text.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ')}…"`);
      }
    }
  }
});
