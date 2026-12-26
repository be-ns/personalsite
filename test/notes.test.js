'use strict';

// The notes (notes/): plain articles, each at its own address, for an e-reader.
// They leave out the shared chrome on purpose, so the other pages' checks do not
// fit them. What matters here: a reader app can take each page as it is, every
// link inside works, and the pages stay unlisted.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT, notePages, readPage } = require('./helpers');
const { parseHtml, findAll, textContent } = require('../build-pages');

const flat = (el) => textContent(el).replace(/\s+/g, ' ').trim();
const byTag = (doc, tag) => findAll(doc, (el) => el.tag === tag);

test('there are notes to check', () => {
  assert.ok(notePages().length > 0);
});

for (const page of notePages()) {
  test(`${page} is one plain article with nothing else to load`, () => {
    const html = readPage(page);
    const doc = parseHtml(html);
    assert.match(html, /^<!DOCTYPE html>\n<html lang="en">/, 'starts with a doctype and a language');
    for (const name of ['viewport', 'description', 'author']) {
      assert.match(html, new RegExp(`<meta name="${name}" content="[^"]+">`), `has a ${name}`);
    }
    const articles = byTag(doc, 'article');
    assert.equal(articles.length, 1, 'one <article>, which is what a reader app looks for');
    const h1 = byTag(articles[0], 'h1');
    assert.equal(h1.length, 1, 'one h1, inside the article');
    assert.equal(flat(h1[0]), flat(byTag(doc, 'title')[0]), 'the title a reader app files it under is the heading');
    for (const tag of ['script', 'link', 'img', 'iframe', 'video', 'audio', 'object', 'embed', 'form']) {
      assert.equal(byTag(doc, tag).length, 0, `no <${tag}>`);
    }
    assert.doesNotMatch(html, /@import|url\(/, 'the styles fetch nothing');
  });

  test(`${page} links land`, () => {
    const doc = parseHtml(readPage(page));
    const ids = findAll(doc, (el) => 'id' in el.attrs).map((el) => el.attrs.id);
    assert.equal(new Set(ids).size, ids.length, 'every id is used once');
    for (const { attrs: { href } } of byTag(doc, 'a')) {
      assert.ok(href, 'every link goes somewhere');
      if (href.startsWith('https://')) continue;
      if (href.startsWith('#')) {
        assert.ok(ids.includes(href.slice(1)), `${href} is on the page`);
        continue;
      }
      // A folder address with its slash: GitHub Pages answers it without a redirect.
      assert.match(href, /^(?:\.\.\/)*(?:[a-z0-9-]+\/)*$/, `${href} is https, a #fragment or a folder`);
      const file = path.join(ROOT, path.dirname(page), href, 'index.html');
      assert.ok(fs.existsSync(file), `${href} leads to a page`);
    }
  });

  test(`${page} is unlisted`, () => {
    assert.match(readPage(page), /<meta name="robots" content="noindex">/, 'search engines are asked to skip it');
    const address = `bensiverly.com/${page.replace(/index\.html$/, '')}`;
    for (const list of ['sitemap.xml', 'llms.txt']) assert.ok(!readPage(list).includes(address), `not in ${list}`);
  });
}
