'use strict';

// What makes a page stutter under a thumb, kept off the current issue.
//
// The winter issue first shipped with its fades, lamp and grain blended live.
// In Safari's engine a quick flick down the home page then outran the painter,
// and up to 96% of the screen went blank for a moment. So the light, the fades
// and the grain are in the files now (art/winter-2026/export.py), and these
// hold them there.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT, htmlPages, readPage } = require('./helpers');

const css = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '');
const PAGES = htmlPages().filter((page) => /href="\/?site\.css[?"]/.test(readPage(page)));
// A page's own styles, its style attributes among them.
const own = (page) => [
  ...[...readPage(page).matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]),
  ...[...readPage(page).matchAll(/ style="([^"]*)"/g)].map((m) => `[style] { ${m[1]} }`),
].join('\n');
const SHEETS = [
  ['site.css', css(fs.readFileSync(path.join(ROOT, 'site.css'), 'utf8'))],
  ...PAGES.map((page) => [page, css(own(page))]),
];
const rulesOf = (sheet) => [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, rules]) => [sel.trim(), rules]);

// The one picture that still fades live, at the head of its page.
const LIVE = { 'memorial-preferences.html': 'its band is as tall as the words leave it, so no file fits every phone' };

const BLENDS = [
  /\b(?:mix|background)-blend-mode\s*:/,
  /\bbackdrop-filter\s*:/,
  /(?<![\w])(?:-webkit-)?mask(?:-[a-z]+)*\s*:/,
  /\bfilter\s*:[^;}]*url\(/,
  /\bbackground(?:-attachment)?\s*:[^;}]*\bfixed\b/,
];

test('no page blends, masks or filters as it scrolls', () => {
  assert.ok(PAGES.length > 15, 'the pages that wear the issue');
  for (const [name, sheet] of SHEETS) {
    if (LIVE[name]) continue;
    for (const live of BLENDS) {
      const found = live.exec(sheet);
      assert.ok(!found, `${name} uses ${found && found[0]}: put it in the picture (art/winter-2026/export.py)`);
    }
  }
});

test('the grain is printed with the page, not laid over the window', () => {
  for (const [name, sheet] of SHEETS) {
    assert.ok(!sheet.includes('var(--texture-grain)'), `${name} prints the ready-made tile, var(--grain): the inline one is a filter the browser runs again for every strip it paints`);
    const fixed = [...sheet.matchAll(/([^{}]+)\{([^{}]*position: *fixed[^{}]*)\}/g)].filter(([, , rules]) => /inset: *0 *(;|$)/.test(rules));
    assert.deepEqual(fixed.map(([, sel]) => sel.trim()), [], `${name} fixes nothing over the whole window`);
  }
  for (const edition of ['night', 'day']) assert.ok(fs.existsSync(path.join(ROOT, `images/winter-2026/grain-${edition}.png`)), `the ${edition} tile is there`);
});

test('nothing keeps a layer after it has moved: the lamp comes on once and lets go', () => {
  const home = SHEETS.find(([name]) => name === 'index.html')[1];
  const lamp = /animation: lamp-on [^;]*/.exec(home);
  assert.ok(lamp, 'the lamp comes on');
  assert.match(lamp[0], / backwards$/, 'a fill of both or forwards holds the lamp in a layer of its own for the whole visit');
});

test('the bar is fixed, and the body keeps its room', () => {
  const site = SHEETS[0][1], home = SHEETS.find(([name]) => name === 'index.html')[1];
  assert.match(site, /\.masthead \{ position: fixed; inset: 0 0 auto;/, 'Safari lays out and paints a sticky bar again on every step of a scroll');
  for (const [name, sheet] of SHEETS) {
    const back = rulesOf(sheet).filter(([sel, rules]) => /\.masthead(?![\w-])[^\s:]*(?::(?!:)[^\s:]*)*$/.test(sel) && /position\s*:(?!\s*fixed)/.test(rules));
    assert.deepEqual(back.map(([sel]) => sel), [], `${name} leaves the bar fixed`);
  }
  const room = /\.masthead-row \{[^}]*min-height: ([\d.]+rem)/.exec(site)[1];
  assert.ok(site.includes(`body { padding-top: ${room}; }`), 'a page starts under the bar');
  assert.ok(site.includes('body { padding-top: 0; }'), 'paper has no bar, so it leaves no room for one');
  assert.match(home, new RegExp(`\\.cover \\{[^}]*margin-top: -${room};`), 'the cover starts behind it');
});

// A window's height grows by about 80px on an iPhone as Safari's bars tuck
// away, so a height query that turns between the two moves the page under the
// reader's thumb. The large and the tiny are out of its reach. A size in dvh
// moves with the bars too, so only a dialog has one.
test('no height query or height turns while a phone scrolls', () => {
  for (const [name, sheet] of SHEETS) {
    for (const [query] of sheet.matchAll(/@media[^{]+/g)) {
      if (/print/.test(query)) continue;
      for (const part of query.replace('@media', '').split(',')) {
        const height = /height\s*[:<>=]+\s*([\d.]+)(px|r?em)/.exec(part);
        if (!height || height[1] * (height[2] === 'px' ? 1 : 16) <= 500) continue;
        const wide = /\(min-width: *(\d+)px\)/.exec(part);
        assert.ok(wide && +wide[1] >= 600, `${name}: ${query.trim()} turns as Safari's bars tuck away. Ask svh instead`);
      }
    }
    const moving = rulesOf(sheet).filter(([, rules]) => /\ddvh\b/.test(rules) && !/position: *fixed/.test(rules));
    assert.deepEqual(moving.map(([sel]) => sel), [], `${name} sizes nothing in dvh`);
  }
});

// The dark is in the file, so a frame that crops the file's edge crops the
// dark off with it and the picture ends in a hard line. Where that happens
// site.css lays plain shade over the edge.
test('a picture that goes dark at its side or its top keeps that edge when a frame crops it', () => {
  const plates = fs.readFileSync(path.join(ROOT, 'art/winter-2026/export.py'), 'utf8');
  const side = [...plates.matchAll(/'([\w-]+)': *\([^\n]*dict\(left=/g)].map((m) => m[1]);
  assert.ok(side.length >= 5, 'the plates that go dark at the left');
  assert.match(SHEETS[0][1], /\.pic--side::after \{[^}]*linear-gradient\(to right, var\(--art-ground\) \d+%, transparent/);
  assert.match(SHEETS[0][1], /\.pic--top::after \{[^}]*linear-gradient\(to bottom, var\(--art-ground\)/);
  let seen = 0;
  for (const page of PAGES) {
    for (const [, wears, inside] of readPage(page).matchAll(/<picture class="([^"]*)">([\s\S]*?)<\/picture>/g)) {
      if (side.some((plate) => inside.includes(`/${plate}-`))) { seen += 1; assert.match(wears, /\bpic--side\b/, `${page}: its left edge shows where the frame crops it`); }
      if (inside.includes('/two-fade-phone-')) { seen += 1; assert.match(wears, /\bpic--top\b/, `${page}: its top edge shows on a phone turned sideways`); }
    }
  }
  assert.equal(seen, 4, 'the case study, the two notices and Nobody Claps');
});

// With Background graphics off, as the print dialog opens, a browser prints
// any background picture or gradient as a white sheet. Laid over a picture,
// it hides it: the winter issue's pictures first printed as white boxes.
test('shade laid over a picture stays off paper', () => {
  assert.match(SHEETS[0][1], /@media print \{\s*:root \{ --grain: none !important; \}/, 'the grain stays on screen');
  for (const [name, sheet] of SHEETS) {
    if (LIVE[name]) continue;
    const paper = sheet.replace(/@media screen[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
    const over = rulesOf(paper).filter(([sel, rules]) => /\.pic\b[^,]*::?(?:before|after)/.test(sel) && /gradient\(/.test(rules));
    assert.deepEqual(over.map(([sel]) => sel), [], `${name} keeps it in @media screen`);
  }
});
