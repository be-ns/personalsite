'use strict';

// Share cards (generate-og-images.js, npm run generate-og): every indexed
// page shows one, at its public filename, with the card's own alt text; a
// back issue keeps the card it ran with. The cards show the current issue's
// pictures in the site's own fonts and colors, never an older design's.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, htmlPages, readPage } = require('./helpers');
const { CARDS, FROZEN, ALT, SAFE, CROP, W, H, ART } = require('../generate-og-images');

const ALL = [...CARDS, ...FROZEN];

const SITE = 'https://bensiverly.com/';
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const meta = (html, key) => {
  const m = new RegExp(`<meta (?:property|name)="${key.replace(/:/g, '\\:')}" content="([^"]*)"`).exec(html);
  return m ? decode(m[1]) : null;
};
// A PNG's size, from its IHDR chunk.
function pngSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString('latin1', 1, 4), 'PNG', `${file} is a PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

test('every card is a 1200x630 PNG at its public filename', () => {
  assert.deepEqual([W, H], [1200, 630]);
  const files = ALL.map((c) => c.file);
  assert.equal(new Set(files).size, files.length, 'one card a file');
  for (const card of ALL) {
    const file = path.join(ROOT, 'images', card.file);
    assert.ok(fs.existsSync(file), `${card.file} exists (npm run generate-og)`);
    assert.deepEqual(pngSize(file), [W, H], `${card.file} is ${W}x${H}`);
  }
  // No card left behind: every og-*.png in images/ is one of the cards.
  const onDisk = fs.readdirSync(path.join(ROOT, 'images')).filter((f) => /^og-.*\.png$/.test(f)).sort();
  assert.deepEqual(onDisk, [...files].sort());
});

test('the sixteen filenames other sites already link to are all still cards', () => {
  const kept = ['home', 'decision-assist', 'life-strategy', 'memorial-pamphlet', 'native-plant-finder', 'service-of-life', 'memorial-preferences', 'resume', 'writings', 'building-things-worth-losing', 'serotiny', 'nobody-claps', 'come-down', 'hot-pig-summer', 'the-room-love-needs-to-breathe', 'milk'];
  for (const name of kept) assert.ok(CARDS.some((c) => c.file === `og-${name}.png`), `og-${name}.png`);
});

test('every indexed page carries its card, with the card\'s alt text', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const indexed = [...sitemap.matchAll(/<loc>https:\/\/bensiverly\.com\/([^<]*)<\/loc>/g)].map((m) => m[1] || 'index.html');
  for (const page of indexed) assert.ok(ALL.some((c) => c.page === page), `${page} has a share card`);
  for (const card of ALL) {
    const html = readPage(card.page);
    const url = `${SITE}images/${card.file}`;
    assert.equal(meta(html, 'og:image'), url, `${card.page} og:image`);
    assert.equal(meta(html, 'twitter:image'), url, `${card.page} twitter:image`);
    assert.equal(meta(html, 'twitter:card'), 'summary_large_image', `${card.page} twitter:card`);
    assert.equal(meta(html, 'og:image:width'), String(W), `${card.page} og:image:width`);
    assert.equal(meta(html, 'og:image:height'), String(H), `${card.page} og:image:height`);
    assert.equal(meta(html, 'og:image:alt'), ALT(card), `${card.page} og:image:alt`);
    // X reads only its own alt text.
    assert.equal(meta(html, 'twitter:image:alt'), ALT(card), `${card.page} twitter:image:alt`);
  }
  // No page points at an image that is not a card.
  for (const page of htmlPages()) {
    const img = meta(readPage(page), 'og:image');
    if (img) assert.ok(ALL.some((c) => c.page === page && `${SITE}images/${c.file}` === img), `${page}: ${img} is its card`);
  }
});

test('each card has words and a picture from the issue, and the words stay where every crop keeps them', () => {
  const sheet = CARDS.find((c) => c.art === 'sheet').sheet;
  for (const [name, shows] of Object.entries(ART)) {
    const files = { cover: ['cover-wide'], rim: ['cover-wide'], sheet }[name] || [name];
    for (const file of files) assert.ok(fs.existsSync(path.join(ROOT, 'images', 'winter-2026', `${file}.jpg`)), `images/winter-2026/${file}.jpg`);
    assert.ok(/^[a-z]/.test(shows) && !/[—.]/.test(shows), `${name}: the picture in words, to follow "Picture of"`);
  }
  for (const card of CARDS) {
    assert.ok(ART[card.art], `${card.file}: picture ${card.art}`);
    if (card.at) assert.ok(card.at.length === 3 && card.at.every(Number.isInteger), `${card.file}: at is [left, top, width]`);
    for (const text of [card.title, card.line, card.what]) {
      assert.doesNotMatch(text, /—|&mdash;/, `${card.file}: no em dashes (my-voice.md)`);
      assert.ok(text.trim().length, `${card.file}: no empty words`);
    }
    assert.ok(card.label || card.corner, `${card.file}: a label, or the page's name in the corner`);
  }
  assert.deepEqual(SAFE, [300, 900], 'the words stay in the middle a square crop keeps');
  assert.deepEqual(CROP, [285, 915], 'a square crop of the middle');
});

test('a card shows the picture its page opens on', () => {
  for (const card of CARDS) {
    if (['cover', 'rim'].includes(card.art)) continue;   // the cover's own crops
    for (const art of card.sheet || [card.art]) assert.ok(readPage(card.page).includes(`images/winter-2026/${art}`), `${card.page} shows ${art}`);
  }
});

test('each card says it once (brand.md)', () => {
  const said = (s) => plain(s).toLowerCase().replace(/[^\p{L}\p{N}%$ ]/gu, '').replace(/\s+/g, ' ').trim();
  const plain = (s) => s.replace(/<br>/g, ' ');
  for (const card of CARDS) {
    assert.ok(!said(card.line).includes(said(card.title)), `${card.file}: the line repeats the title`);
    if (card.label) assert.ok(!said(card.line).includes(said(card.label)), `${card.file}: the line repeats the label`);
  }
});

test('the cards leave the older designs behind: no old palette, no old fonts', () => {
  const src = fs.readFileSync(path.join(ROOT, 'generate-og-images.js'), 'utf8');
  for (const old of [/Zilla/i, /\bInter\b/, /JetBrains/i, /#0047AB/i, /#FFE227/i, /#0D7377/i, /#FAF9F7/i, /cobalt/i, /styles\.css/, /Fraunces/i, /toxic/i, /kit-art/]) {
    assert.doesNotMatch(src, old, `generate-og-images.js mentions ${old}`);
  }
  assert.match(src, /tokens\.css/, 'set with the site\'s own tokens');
});
