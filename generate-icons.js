// Site icons, drawn from favicon.svg (npm run generate-icons).
//
// favicon.svg is the source and the icon most browsers use: "BS" in the
// headline face (assets/fonts/newsreader-display-roman.woff2, Newsreader at
// optical size 72, weight 600), outlined as paths with fontTools so no font
// loads, Enamel on a square of Red paper. This script rasterizes it for the
// places that want a PNG:
//
//   apple-touch-icon.png           180  iOS home screen (full bleed; iOS
//                                       rounds the corners itself)
//   images/icon-32.png              32  browsers that take no SVG icon
//   images/icon-192.png            192  the web app manifest
//   images/icon-512.png            512  the web app manifest
//   images/icon-maskable-512.png   512  the manifest's maskable icon: the
//                                       mark drawn smaller, inside the central
//                                       circle Android may crop the square to
//   favicon.ico             16/32/48  for crawlers and older browsers that
//                                       ask for /favicon.ico by name (PNGs
//                                       packed in an ICO, unlinked)
//
// Browsers, Safari above all, cache a site icon by its address for a long
// time, so every link to an icon carries ?v=VERSION. Bump VERSION whenever
// favicon.svg changes, then run this script and node build-pages.js. Version 2
// was the autumn 2026 mark; that issue carries its own copy in
// assets/autumn-2026/, so this script never redraws it.
//
// The mark is paths, so sharp (a devDependency, librsvg underneath) draws it
// the same everywhere. Run it after changing favicon.svg.

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SOURCE = path.join(ROOT, 'favicon.svg');
const FIELD = '#C02A10'; // Red paper, the square's color

const VERSION = '3';

const ICO = { file: 'favicon.ico', sizes: [16, 32, 48] };

const ICONS = [
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'images/icon-32.png', size: 32 },
  { file: 'images/icon-192.png', size: 192 },
  { file: 'images/icon-512.png', size: 512 },
  { file: 'images/icon-maskable-512.png', size: 512, maskable: true },
];

// A maskable icon keeps what matters inside a circle of 80% of its width,
// centred. The mark spans 78 of the 100 units across and 49 down; at 0.72 its
// corners sit 33 units from the centre, inside the circle's 40.
const MASKABLE_SCALE = 0.72;

function maskable(svg) {
  const out = svg.replace(/<g id="mark"([^>]*)>/, `<g id="mark"$1 transform="translate(50 50) scale(${MASKABLE_SCALE}) translate(-50 -50)">`);
  if (out === svg) throw new Error('favicon.svg has no <g id="mark"> to draw the maskable icon from');
  return out;
}

// An ICO holding PNG images: a 6-byte header, a 16-byte entry per image,
// then the PNGs. Every browser since IE 11 reads PNG entries.
function ico(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, at);
    header.writeUInt8(size >= 256 ? 0 : size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

async function main() {
  const sharp = require('sharp');
  const svg = fs.readFileSync(SOURCE, 'utf8');
  for (const icon of ICONS) {
    const src = Buffer.from(icon.maskable ? maskable(svg) : svg);
    const out = path.join(ROOT, icon.file);
    await sharp(src, { density: Math.ceil((72 * icon.size) / 100) * 2 })
      .resize(icon.size, icon.size)
      .flatten({ background: FIELD })
      .png({ compressionLevel: 9, palette: icon.size <= 192 })
      .toFile(out);
    console.log(`  ${icon.file}  ${icon.size}x${icon.size}  ${(fs.statSync(out).size / 1024).toFixed(1)} KB`);
  }
  const pngs = [];
  for (const size of ICO.sizes) {
    const data = await sharp(Buffer.from(svg), { density: Math.ceil((72 * size) / 100) * 2 })
      .resize(size, size)
      .flatten({ background: FIELD })
      .png({ compressionLevel: 9 })
      .toBuffer();
    pngs.push({ size, data });
  }
  fs.writeFileSync(path.join(ROOT, ICO.file), ico(pngs));
  console.log(`  ${ICO.file}  ${ICO.sizes.join('/')}  ${(fs.statSync(path.join(ROOT, ICO.file)).size / 1024).toFixed(1)} KB`);
}

module.exports = { ICONS, ICO, VERSION, MASKABLE_SCALE };

if (require.main === module) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
