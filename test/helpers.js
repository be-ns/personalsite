'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function htmlPages() {
  return fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();
}

function readPage(name) {
  return fs.readFileSync(path.join(ROOT, name), 'utf8');
}

// Inline script bodies, excluding external scripts and JSON data blocks
// (JSON-LD and application/json carry data, not executable JavaScript).
function inlineScripts(html) {
  const blocks = [];
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const attrs = m[1];
    if (/src=/.test(attrs) || /application\/(ld\+)?json/.test(attrs)) continue;
    if (m[2].trim()) blocks.push(m[2]);
  }
  return blocks;
}

// Old addresses that redirect, and where each one goes. Ben stopped consulting
// in December 2026, and links to these pages must still land. Each is a bare
// stub: one heading, one link, no chrome, no scripts, no icon links (a browser
// asks for favicon.ico by name). test/links.test.js holds what is in them.
const MOVED = {
  'consulting-rates.html': 'consulting.html',
  'consulting-problems.html': 'consulting.html',
  'consulting-perspective.html': 'where-im-from.html',
};

module.exports = { ROOT, htmlPages, readPage, inlineScripts, MOVED };
