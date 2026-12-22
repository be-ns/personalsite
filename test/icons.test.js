'use strict';

// The site icon (favicon.svg, generate-icons.js) and the web app manifest:
// a mark drawn as paths in the palette, its PNGs at the sizes they claim,
// and every page linking them.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, htmlPages, readPage, MOVED } = require('./helpers');
const { ICONS, ICO, VERSION } = require('../generate-icons');

const tokens = fs.readFileSync(path.join(ROOT, 'tokens.css'), 'utf8');
const palette = (name) => new RegExp(`--palette-${name}: (#[0-9A-F]{6});`, 'i').exec(tokens)[1].toUpperCase();
function pngSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString('latin1', 1, 4), 'PNG', `${file} is a PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

test('favicon.svg is the mark: paths, no live font, Enamel on Red paper', () => {
  const svg = fs.readFileSync(path.join(ROOT, 'favicon.svg'), 'utf8');
  assert.match(svg, /viewBox="0 0 100 100"/, 'a square');
  assert.doesNotMatch(svg, /<text|font-family|@font-face|<image/, 'drawn as paths, so it never waits on a font');
  assert.match(svg, /<g id="mark"/, 'the mark is one group generate-icons.js can scale');
  const colours = [...new Set([...svg.matchAll(/(?:fill|stroke)="(#[0-9A-Fa-f]{6})"/g)].map((m) => m[1].toUpperCase()))].sort();
  assert.deepEqual(colours, [palette('enamel'), palette('red-paper')].sort(), 'Enamel on Red paper, nothing else');
  assert.doesNotMatch(svg, /#0047AB|#FFD200|Georgia/i, 'none of the old mark');
});

test('every PNG icon exists at the size it claims', () => {
  assert.ok(ICONS.some((i) => i.file === 'apple-touch-icon.png' && i.size === 180), 'the Apple touch icon, 180');
  for (const icon of ICONS) assert.deepEqual(pngSize(path.join(ROOT, icon.file)), [icon.size, icon.size], icon.file);
});

test('the manifest names the site in the palette and lists real icons', () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.webmanifest'), 'utf8'));
  assert.equal(m.name, 'Ben Siverly');
  assert.equal(m.theme_color.toUpperCase(), palette('coal'), 'the theme color is Coal, the Night page');
  assert.equal(m.background_color.toUpperCase(), palette('coal'), 'the splash is the Night page too');
  assert.doesNotMatch(m.description, /—/, 'no em dashes (my-voice.md)');
  for (const icon of m.icons) {
    assert.ok(icon.src.endsWith(`?v=${VERSION}`), `${icon.src} carries the icon version, so a cached old mark is dropped`);
    const file = path.join(ROOT, icon.src.replace(/^\//, '').split('?')[0]);
    assert.ok(fs.existsSync(file), `${icon.src} exists`);
    if (icon.type === 'image/png') assert.equal(pngSize(file).join('x'), icon.sizes, `${icon.src} is ${icon.sizes}`);
  }
  assert.ok(m.icons.some((i) => i.src === `/favicon.svg?v=${VERSION}`), 'the SVG mark');
  assert.ok(m.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'), 'a 192 icon');
  assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'), 'a 512 icon');
  assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'), 'a maskable icon of its own');
});

// A back issue wears the icon it ran with.
const BACK_ISSUES = { 'autumn-2026.html': 'assets/autumn-2026/' };

test('every page links the icons and the manifest (the frozen case study and the redirects aside)', () => {
  for (const page of htmlPages()) {
    if (page === 'cmp-case-study.html' || page in MOVED) continue;
    const html = readPage(page);
    const back = BACK_ISSUES[page];
    if (back) {
      for (const file of ['favicon.svg', 'icon-32.png', 'apple-touch-icon.png']) assert.ok(html.includes(`href="${back}${file}"`) && fs.existsSync(path.join(ROOT, back, file)), `${page} links its own ${file}`);
      assert.ok(!html.includes(`?v=${VERSION}`), `${page} does not take the current icon`);
      continue;
    }
    const root = /href="\/favicon\.svg/.test(html) ? '/' : '';
    for (const link of [
      `<link rel="icon" type="image/svg+xml" href="${root}favicon.svg?v=${VERSION}">`,
      `<link rel="icon" type="image/png" sizes="32x32" href="${root}images/icon-32.png?v=${VERSION}">`,
      `<link rel="apple-touch-icon" href="${root}apple-touch-icon.png?v=${VERSION}">`,
      `<link rel="manifest" href="${root}site.webmanifest">`,
    ]) assert.ok(html.includes(link), `${page}: ${link}`);
    if (html.includes('<!-- chrome:head')) assert.ok(html.includes(`<meta name="theme-color" content="${palette('coal')}">`), `${page}: theme-color is Coal`);
  }
});

test('favicon.ico holds the mark at 16, 32 and 48 for anything that asks for it by name', () => {
  const b = fs.readFileSync(path.join(ROOT, ICO.file));
  assert.equal(b.readUInt16LE(0), 0, 'reserved');
  assert.equal(b.readUInt16LE(2), 1, 'an icon, not a cursor');
  const count = b.readUInt16LE(4);
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const at = 6 + 16 * i;
    const size = b.readUInt8(at) || 256;
    const length = b.readUInt32LE(at + 8);
    const offset = b.readUInt32LE(at + 12);
    assert.equal(b.toString('latin1', offset + 1, offset + 4), 'PNG', `entry ${size} is a PNG`);
    assert.deepEqual([b.readUInt32BE(offset + 16), b.readUInt32BE(offset + 20)], [size, size], `entry ${size} is ${size}px`);
    assert.ok(offset + length <= b.length, `entry ${size} fits in the file`);
    sizes.push(size);
  }
  assert.deepEqual(sizes, ICO.sizes);
});
