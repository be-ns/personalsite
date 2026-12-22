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
const SHEETS = [
  ['site.css', css(fs.readFileSync(path.join(ROOT, 'site.css'), 'utf8'))],
  ...PAGES.map((page) => [page, css([...readPage(page).matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n'))]),
];

// The one picture that still fades live, at the head of its page.
const LIVE = { 'memorial-preferences.html': 'its band is as tall as the words leave it, so no file fits every phone' };

test('no page blends, masks or filters as it scrolls', () => {
  assert.ok(PAGES.length > 15, 'the pages that wear the issue');
  for (const [name, sheet] of SHEETS) {
    if (LIVE[name]) continue;
    for (const live of ['mix-blend-mode', 'background-blend-mode', 'backdrop-filter', 'mask-image', 'filter: url(']) {
      assert.ok(!sheet.includes(live), `${name} uses ${live}: put it in the picture (art/winter-2026/export.py)`);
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
  const room = /\.masthead-row \{[^}]*min-height: ([\d.]+rem)/.exec(site)[1];
  assert.ok(site.includes(`body { padding-top: ${room}; }`), 'a page starts under the bar');
  assert.ok(site.includes('body { padding-top: 0; }'), 'paper has no bar, so it leaves no room for one');
  assert.match(home, new RegExp(`\\.cover \\{[^}]*margin-top: -${room};`), 'the cover starts behind it');
});

// A window's height grows by about 80px on an iPhone as Safari's bars tuck
// away, so a height query that turns between the two moves the page under the
// reader's thumb. The large and the tiny are out of its reach.
test('no height query turns while a phone scrolls', () => {
  for (const [name, sheet] of SHEETS) {
    for (const [query] of sheet.matchAll(/@media[^{]+/g)) {
      if (/print/.test(query)) continue;
      for (const part of query.replace('@media', '').split(',')) {
        const height = /\((?:min|max)-height: *(\d+)px\)/.exec(part);
        if (!height || +height[1] <= 500) continue;
        const wide = /\(min-width: *(\d+)px\)/.exec(part);
        assert.ok(wide && +wide[1] >= 600, `${name}: ${query.trim()} turns as Safari's bars tuck away. Ask svh instead`);
      }
    }
  }
});
