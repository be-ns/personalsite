'use strict';

// Issue 01, Autumn 2026, the first back issue: autumn-2026.html is the home
// page as it ran from October to December 2026, with the consulting
// department taken out when Ben stopped (December 2026). It keeps its own
// styles, icon and engravings, so a later issue can change site.css,
// theme.json or the press and leave it as it was. These tests hold its words
// and figures, and hold it apart from the current issue.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT, readPage } = require('./helpers');
const { parseHtml, findAll, hasClass, textContent } = require('../build-pages');

const PAGE = 'autumn-2026.html';
const html = readPage(PAGE);
const doc = parseHtml(html);
const ids = new Set(findAll(doc, (el) => 'id' in el.attrs).map((el) => el.attrs.id));
const flat = (el) => textContent(el, (e) => e.tag === 'script' || e.tag === 'style').replace(/\s+/g, ' ').trim();
const body = flat(findAll(doc, (el) => el.tag === 'body')[0]);
const resume = flat(findAll(parseHtml(readPage('resume.html')), (el) => el.tag === 'body')[0]);

test('it says it is a back issue, before anything else, and links the current one', () => {
  const [first] = findAll(doc, (el) => el.tag === 'body')[0].children.filter((c) => c.type === 'element' && c.tag !== 'svg');
  assert.ok(first, 'the page opens with something');
  const strip = findAll(doc, (el) => hasClass(el, 'back-strip'))[0];
  assert.ok(strip, 'the strip over the masthead');
  assert.match(flat(strip), /^A back issue\b/);
  assert.equal(findAll(strip, (el) => el.tag === 'a')[0].attrs.href, 'index.html');
  assert.ok(html.indexOf('back-strip t-folio') < html.indexOf('<header class="masthead"'), 'the strip comes before the masthead');
  assert.match(body, /Autumn 2026/);
});

test('it stands apart from the current issue: its own styles, icon and engravings', () => {
  assert.deepEqual([...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]), ['assets/autumn-2026/tokens.css', 'assets/autumn-2026/site.css']);
  assert.doesNotMatch(html, /<!-- \/?chrome:/, 'the press has no regions to stamp here');
  // Its stylesheets reach nothing outside their own folder but the shared fonts.
  for (const css of ['tokens.css', 'site.css']) {
    const text = fs.readFileSync(path.join(ROOT, 'assets', 'autumn-2026', css), 'utf8').replace(/url\("data:[^"]*"\)|url\('data:[^']*'\)/g, '');
    for (const [, url] of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      if (url.startsWith('#')) { assert.ok(ids.has(url.slice(1)), `${css} uses ${url}, which the page draws`); continue; }
      const file = path.join(ROOT, 'assets', 'autumn-2026', url);
      assert.ok(fs.existsSync(file), `${css} loads ${url}, which exists`);
      assert.match(path.relative(ROOT, file), /^assets\/(fonts|autumn-2026)\//, `${css} loads ${url}`);
    }
  }
  // Every custom property the page and its styles read is defined there.
  const css = ['tokens.css', 'site.css'].map((f) => fs.readFileSync(path.join(ROOT, 'assets', 'autumn-2026', f), 'utf8')).join('\n') + html;
  const defined = new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const missing = [...new Set([...css.matchAll(/var\(\s*(--[a-z0-9-]+)\s*\)/g)].map((m) => m[1]))].filter((v) => !defined.has(v));
  assert.deepEqual(missing, [], 'no property from the current tokens.css is needed');
});

test('its engravings are the ones art/autumn-2026/generate-kit-art.js draws', () => {
  const { symbols, NAMES } = require('../art/autumn-2026/generate-kit-art');
  const used = NAMES.filter((n) => html.includes(`id="art-${n}"`));
  assert.ok(used.includes('still-life'), 'the cover still life');
  for (const name of used) {
    const drawn = /<symbol[\s\S]*<\/symbol>/.exec(symbols([name]).svg)[0];
    assert.ok(html.includes(drawn), `#art-${name} is as the generator draws it`);
  }
});

test('its own words are as they ran', () => {
  for (const line of [
    'Think like a scientist. Grow things that last.',
    'I thrive in the unglamorous middle: the customer calls, the half-clean data, the code that has to actually run, the half-dug-up yard.',
    'That’s where the real work happens, long before the demo.',
    'As a recovering data scientist, I still revel in the data, hunting for what customers want but can’t name yet.',
    'an apparel company back when, and a string of side projects I cared about enough to finish.',
    'The software isn’t improvising how to help. It’s working inside a real model of the customer’s world.',
    'I’m always happy to talk about product, tools, or gardening.',
    'Proud future ancestor of the Choctaw Nation of Oklahoma.',
  ]) assert.ok(body.includes(line), `the autumn issue says: ${line}`);
  assert.ok(findAll(doc, (el) => /^h[1-3]$/.test(el.tag)).map(flat).includes('The application nobody could finish'), 'its cover story keeps its headline');
});

test('its AppFolio story keeps the résumé\'s dates and figures', () => {
  const m = /AppFolio · [^·]*?(\w{3}) (\d{4}) – (\w{3}) (\d{4})/.exec(resume);
  assert.ok(m, 'resume.html dates the AppFolio role');
  const [, fromMonth, fromYear, toMonth, toYear] = m;
  assert.ok(body.includes(`AppFolio, ${fromMonth} ${fromYear} to ${toMonth} ${toYear}`), 'At a glance gives the résumé\'s months');
  assert.ok(body.includes(`AppFolio · ${fromYear} to ${toYear}`), 'the Work kicker gives the résumé\'s years');
  for (const figure of ['44% to 70%', '3.4 days']) assert.ok(body.includes(figure) && resume.includes(figure), figure);
  // In brief: five figures, four of them on the résumé, the last the count of tools.
  const figs = findAll(doc, (el) => hasClass(el, 'brief')).map((b) => flat(findAll(b, (el) => hasClass(el, 'fig'))[0]));
  assert.deepEqual(figs, ['44 to 70%', '3.4days', '99.1%', '$50M+', '6tools']);
  for (const figure of ['44% to 70%', '3.4 days', '99.1%', '$50M+']) assert.ok(resume.includes(figure), `resume.html says ${figure}`);
});

test('its four departments keep their contents lines and phone cover rows, and its links land on it', () => {
  const four = ['#work', '#method', '#workshop', '#writing'];
  assert.deepEqual(findAll(doc, (el) => hasClass(el, 'dept')).map((el) => `#${el.attrs.id}`), four, 'the departments, in order');
  for (const list of ['toc', 'cover-lines']) {
    const rows = findAll(doc, (el) => hasClass(el, list))[0].children.filter((c) => c.type === 'element');
    assert.deepEqual(rows.map((row) => findAll(row, (el) => el.tag === 'a').map((a) => a.attrs.href)), four.map((href) => [href]), `.${list}`);
  }
  for (const a of findAll(doc, (el) => el.tag === 'a' && /^#./.test(el.attrs.href || ''))) assert.ok(ids.has(a.attrs.href.slice(1)), `${a.attrs.href} is on the page`);
  // What a screen reader hears.
  const heard = textContent(findAll(doc, (el) => el.tag === 'main')[0], (e) => e.tag === 'script' || e.tag === 'style' || e.tag === 'svg' || e.attrs['aria-hidden'] === 'true').replace(/\s+/g, ' ');
  assert.doesNotMatch(heard, /→/, 'every arrow glyph is aria-hidden, with words beside it');
  assert.match(heard, /44% to 70%/, 'the seal reads 44% to 70%');
  for (const src of findAll(doc, (el) => hasClass(el, 'src'))) assert.match(flat(src), /^Source \S/, `"${flat(src).slice(0, 24)}" keeps a space after its label`);
  for (const cap of findAll(doc, (el) => hasClass(el, 'fig-cap'))) assert.match(flat(cap), /^Fig\. \d+ \S/, 'a figure caption keeps a space after its number');
});

test('it makes no claim about what Ben does now, and sells nothing', () => {
  assert.doesNotMatch(body, /consult/i);
  assert.doesNotMatch(body, /open to|available for|looking for (?:my next|a new)|hire me/i);
  const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.ok(data.length, 'it describes itself');
  assert.doesNotMatch(JSON.stringify(data), /"worksFor"/);
});
