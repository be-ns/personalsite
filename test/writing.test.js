'use strict';

// Writing: writings.html as the index, the three essays as features, the four
// poems, and Serotiny as the long read. Two redesigns have retypeset them
// (autumn and winter 2026) and changed none of their words:
// test/fixtures/writing-content.json holds every paragraph, chapter and
// machine line, every poem's lines and stanza breaks, every index entry and
// every head tag as they were at 561e4c4, and lists the only text a redesign
// was allowed to change. The third essay, Where I'm from, joined in December
// 2026 from an older page, and its entry in the fixture says which. This file
// holds the pages to it, and to the way through them: each piece links back
// to the index and to its neighbors in the index's order, and opens on the
// picture its index entry and its share card show.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT, readPage } = require('./helpers');
const press = require('../build-pages');
const { CARDS } = require('../generate-og-images');

const { parseHtml, findAll, hasClass, textContent } = press;
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'writing-content.json'), 'utf8'));

const INDEX = 'writings.html';
const PIECES = Object.keys(fixture.pieces);
const PAGES = [INDEX, ...PIECES];
const ESSAYS = PIECES.filter((p) => fixture.pieces[p].blocks && !fixture.pieces[p].feedback);
const POEMS = PIECES.filter((p) => fixture.pieces[p].stanzas);
const LONG_READ = 'serotiny.html';
const WHERE = 'where-im-from.html';

// The reading order is the index's: group by group, entry by entry.
const ORDER = fixture.index.groups.flatMap((g) => g.items.filter((i) => i.href).map((i) => ({ href: i.href, title: i.title })));

// The allowed changes, applied to the old text: the title separator,
// Serotiny's date labels, the two named lines of its feedback box, the
// kicker over each piece and the names of the three shelves.
const change = (where) => fixture.allowedChanges.find((c) => c.where.includes(where));
const TITLE = change('<title>');
const DATE = change('date label');
const BYLINE = change('date in the byline');
const KICKER = change('kicker');
const SHELF = change('shelves');
const NOTE = change('feedback note');
const LINK = change('feedback link');
const sep = (s) => s.split(TITLE.from).join(TITLE.to);
const date = (s) => s.split(DATE.from).join(DATE.to);
const bylineDate = (s) => s.split(BYLINE.from).join(BYLINE.to);
const kicker = (s) => KICKER.map[s];
const shelfName = (s) => SHELF.map[s];

const flat = (el) => textContent(el, (e) => e.tag === 'script' || e.tag === 'style').replace(/\s+/g, ' ').trim();
const straight = (t) => t.replace(/\u2019/g, "'");
const docs = new Map();
const doc = (page) => {
  if (!docs.has(page)) docs.set(page, parseHtml(readPage(page)));
  return docs.get(page);
};
const all = (page, testEl) => findAll(doc(page), testEl);
function one(page, testEl, what) {
  const found = all(page, testEl);
  assert.equal(found.length, 1, `${page} has one ${what}`);
  return found[0];
}
const byId = (page, id) => one(page, (el) => el.attrs.id === id, `#${id}`);
const kids = (el) => el.children.filter((c) => c.type === 'element');

function jsonLd(page) {
  return [...readPage(page).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
}

test('the fixture names the nine Writing pages and the changes it allows', () => {
  assert.deepEqual(PAGES.slice().sort(), ['building-things-worth-losing.html', 'come-down.html', 'hot-pig-summer.html', 'milk.html', 'nobody-claps.html', 'serotiny.html', 'the-room-love-needs-to-breathe.html', 'where-im-from.html', 'writings.html']);
  assert.deepEqual(ESSAYS, ['where-im-from.html', 'nobody-claps.html', 'building-things-worth-losing.html']);
  assert.equal(POEMS.length, 4);
  assert.equal(fixture.allowedChanges.length, 7, 'seven allowed changes, each with its reason');
  for (const c of fixture.allowedChanges) assert.ok(c.where && ((c.from && typeof c.to === 'string') || c.map) && c.why, JSON.stringify(c));
});

for (const page of PAGES) {
  test(`${page} is a Writing page: the plain ground, and the masthead marks Writing`, () => {
    const main = one(page, (el) => el.tag === 'main', '<main>');
    assert.ok(hasClass(main, 'writing'), 'main is .writing');
    assert.ok(!('data-insert' in main.attrs) && !('data-edition' in main.attrs), 'the page follows the edition the reader picked');
    const { found } = press.regionsOf(page, readPage(page));
    assert.equal(found.top.params.dept, 'writing', 'the masthead marks Writing as current');
  });

  test(`${page}: head tags as they were, titles with " · " and agreeing with the JSON-LD`, () => {
    const was = page === INDEX ? fixture.index : fixture.pieces[page];
    const html = readPage(page);
    assert.equal(flat(one(page, (el) => el.tag === 'title', '<title>')), sep(was.title));
    for (const [key, content] of Object.entries(was.meta)) {
      // The share card was redrawn in step 6; its alt text is the card's own
      // now, and test/og.test.js holds it to generate-og-images.js.
      if (key === 'og:image:alt') continue;
      const tag = one(page, (el) => el.tag === 'meta' && (el.attrs.property === key || el.attrs.name === key), `meta ${key}`);
      const want = ['og:title', 'twitter:title'].includes(key) ? sep(content) : content;
      assert.equal(tag.attrs.content, want, `${key}`);
    }
    assert.ok(html.includes(`<link rel="canonical" href="${was.canonical}">`), 'the canonical URL');
    const ld = jsonLd(page);
    assert.equal(ld.length, 1, 'one JSON-LD block');
    const want = JSON.parse(sep(JSON.stringify(was.jsonld)));
    assert.deepEqual(ld[0], want, 'the JSON-LD, with only the title separator changed');
    // The title, og:title and the JSON-LD name the piece by the same words.
    const name = ld[0].headline || ld[0].name;
    assert.ok(sep(was.title).startsWith(name.split(' · ')[0]), `the title starts with the JSON-LD name ${name}`);
    assert.doesNotMatch(html, /—|&mdash;/, 'no em dashes');
  });
}

// A deck is the page's own Open Graph description, unless the piece has one.
const deckOf = (was) => was.deck || was.meta['og:description'];
// An essay is paragraphs. Where I'm from sets them under section titles and
// ends on a list of work: a name, what was done and where to read more.
function essayBlock(page, el) {
  if (el.tag === 'p') return { p: flat(el) };
  assert.equal(page, WHERE, `${page} is paragraphs only, not ${el.tag}`);
  if (el.tag === 'h2') return { h: flat(el) };
  assert.equal(el.tag, 'dl', `a block is a section title, a paragraph or the list of work, not ${el.tag}`);
  return { dl: kids(el).map((row) => {
    assert.deepEqual(kids(row).map((c) => c.tag), ['dt', 'dd'], 'a row is a name and what was done');
    const [a, ...more] = findAll(row, (c) => c.tag === 'a');
    assert.equal(more.length, 0, 'one link a row');
    return { dt: flat(kids(row)[0]), dd: flat(kids(row)[1]), href: a.attrs.href };
  }) };
}

for (const page of ESSAYS) {
  test(`${page}: the essay's words did not change`, () => {
    const was = fixture.pieces[page];
    const body = byId(page, 'piece-body');
    assert.ok(hasClass(body, 'prose'));
    assert.deepEqual(kids(body).map((el) => essayBlock(page, el)), was.blocks);
    assert.equal(flat(one(page, (el) => el.tag === 'h1', 'h1')), was.h1);
    assert.equal(flat(one(page, (el) => hasClass(el, 'piece-form'), 'kicker')), kicker(was.eyebrow));
    assert.equal(flat(one(page, (el) => hasClass(el, 'piece-date'), 'date')), was.date);
    assert.equal(flat(one(page, (el) => hasClass(el, 'piece-deck'), 'deck')), deckOf(was));
    assert.ok(hasClass(kids(body).find((el) => el.tag === 'p'), 'dropcap'), 'the first paragraph takes the drop cap');
  });
}

test(`${WHERE}: its figures are the résumé's, and Oracle and the Choctaw Nation read as in the autumn issue`, () => {
  const text = flat(byId(WHERE, 'piece-body'));
  const resume = flat(one('resume.html', (el) => el.tag === 'main', '<main>'));
  const autumn = flat(one('autumn-2026.html', (el) => el.tag === 'body', '<body>'));
  for (const figure of ['44% to 70%', '99.1%', '$50M+', '15–30 minutes']) {
    assert.ok(text.includes(figure), figure);
    assert.ok(resume.includes(figure), `${figure} is on the résumé`);
  }
  for (const line of ['Proud future ancestor of the Choctaw Nation of Oklahoma.', 'hundreds of evaluations']) {
    assert.ok(text.includes(line), line);
    assert.ok(autumn.includes(line), `the autumn issue says: ${line}`);
  }
  // Its two stories are told there, so its links go there.
  const stories = findAll(byId(WHERE, 'piece-body'), (el) => el.tag === 'a' && /^autumn-2026\.html#/.test(el.attrs.href)).map((a) => a.attrs.href.split('#')[1]);
  assert.deepEqual(stories, ['work', 'oracle']);
  for (const id of stories) byId('autumn-2026.html', id);
});

test(`${LONG_READ}: the story's words did not change, eleven chapters and the machine's lines included`, () => {
  const was = fixture.pieces[LONG_READ];
  const body = byId(LONG_READ, 'piece-body');
  const blocks = kids(body).map((el) => {
    if (el.tag === 'h2') return { chapter: flat(el), label: el.attrs['aria-label'] };
    if (el.tag === 'p') return { p: flat(el) };
    assert.ok(hasClass(el, 'machine'), `a block is a chapter, a paragraph or the machine, not ${el.tag}.${el.attrs.class}`);
    return { machine: kids(el).map((p) => ({ [hasClass(p, 'prompt') ? 'prompt' : 'response']: flat(p) })) };
  });
  assert.deepEqual(blocks, was.blocks);
  const chapters = blocks.filter((b) => b.chapter);
  assert.deepEqual(chapters.map((c) => c.chapter), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']);
  assert.equal(flat(one(LONG_READ, (el) => el.tag === 'h1', 'h1')), was.h1);
  assert.equal(flat(one(LONG_READ, (el) => hasClass(el, 'piece-form'), 'kicker')), kicker(was.eyebrow));
  assert.equal(flat(one(LONG_READ, (el) => hasClass(el, 'piece-date'), 'date')), bylineDate(was.date));
  // Each chapter can be reached from the list of chapters.
  const links = findAll(one(LONG_READ, (el) => hasClass(el, 'chapters'), 'chapter list'), (el) => el.tag === 'a');
  assert.deepEqual(links.map((a) => a.attrs.href), chapters.map((c) => `#chapter-${c.chapter}`));
  assert.deepEqual(kids(body).filter((el) => el.tag === 'h2').map((h) => h.attrs.id), chapters.map((c) => `chapter-${c.chapter}`));
});

test(`${LONG_READ}: the feedback box is kept, with only the allowed changes`, () => {
  const was = fixture.pieces[LONG_READ].feedback;
  const box = one(LONG_READ, (el) => hasClass(el, 'feedback'), 'feedback box');
  const [note] = findAll(box, (el) => el.tag === 'p');
  const [link] = findAll(box, (el) => el.tag === 'a');
  assert.ok(was.note.includes(NOTE.from), 'the fixture still has the old note');
  assert.equal(flat(note), was.note.replace(NOTE.from, NOTE.to));
  assert.equal(link.attrs.href, was.href, 'the same address and subject');
  assert.equal(flat(link), was.label.replace(LINK.from, LINK.to));
});

for (const page of POEMS) {
  test(`${page}: every line and stanza break as written`, () => {
    const was = fixture.pieces[page];
    const verse = byId(page, 'piece-body');
    assert.ok(hasClass(verse, 'verse'));
    const stanzas = kids(verse);
    for (const s of stanzas) {
      assert.ok(s.tag === 'p' && hasClass(s, 'stanza'), 'the verse is stanzas only');
      const lines = kids(s);
      // <span class="ln">line</span><br><span class="ln">line</span>: nothing else.
      lines.forEach((el, i) => assert.equal(el.tag, i % 2 ? 'br' : 'span', `${page}: lines and breaks alternate`));
      assert.ok(s.children.every((c) => c.type === 'element' || !c.value.trim()), `${page}: no loose text in a stanza`);
    }
    const got = stanzas.map((s) => kids(s).filter((el) => hasClass(el, 'ln')).map((el) => textContent(el)));
    assert.deepEqual(got, was.stanzas, 'lines verbatim, stanza by stanza');
    assert.equal(flat(one(page, (el) => el.tag === 'h1', 'h1')), was.h1, 'the title as written, lowercase');
    assert.equal(flat(one(page, (el) => hasClass(el, 'piece-form'), 'kicker')), kicker(was.eyebrow));
    assert.equal(flat(one(page, (el) => hasClass(el, 'piece-date'), 'date')), was.date);
    assert.equal(all(page, (el) => hasClass(el, 'dropcap')).length, 0, 'no drop cap on a poem');
  });
}

test('poems take no transforms, drop caps, hyphens or justification (site.css)', () => {
  const css = fs.readFileSync(path.join(ROOT, 'site.css'), 'utf8');
  const rules = [...css.matchAll(/([^{}]*\.(?:poem|verse|stanza|ln)\b[^{}]*)\{([^}]*)\}/g)];
  assert.ok(rules.length >= 5, 'site.css sets the poem');
  for (const [, selector, body] of rules) {
    assert.doesNotMatch(body, /text-transform|initial-letter|text-align:\s*justify|hyphens:\s*auto|text-wrap:\s*(pretty|balance)/, `${selector.trim()}`);
  }
});

test('writings.html lists every piece in its three groups, with the words it had', () => {
  const was = fixture.index;
  assert.equal(flat(one(INDEX, (el) => el.tag === 'h1', 'h1')), was.h1);
  // The same words; an apostrophe may be set as a typographer's one.
  assert.equal(straight(flat(one(INDEX, (el) => hasClass(el, 't-deck'), 'intro'))), straight(was.intro));
  const shelves = all(INDEX, (el) => hasClass(el, 'shelf'));
  const got = shelves.map((shelf) => ({
    name: flat(findAll(shelf, (el) => el.tag === 'h2')[0]),
    items: findAll(shelf, (el) => hasClass(el, 'entry')).map((li) => {
      const h = findAll(li, (el) => el.tag === 'h3')[0];
      const a = findAll(h, (el) => el.tag === 'a')[0];
      const item = { title: flat(h), href: a ? a.attrs.href : null, date: flat(findAll(li, (el) => hasClass(el, 'entry-date'))[0]) };
      const lines = findAll(li, (el) => hasClass(el, 'ln'));
      if (lines.length) item.lines = lines.map((el) => textContent(el));
      else item.excerpt = flat(findAll(li, (el) => hasClass(el, 'entry-excerpt'))[0]);
      return item;
    }),
  }));
  const want = was.groups.map((g) => ({ ...g, name: shelfName(g.name), items: g.items.map((i) => ({ ...i, date: date(i.date) })) }));
  assert.deepEqual(got, want);
  // Every link on an entry is its title: one link a piece, nothing hidden behind script.
  for (const li of all(INDEX, (el) => hasClass(el, 'entry'))) assert.ok(findAll(li, (el) => el.tag === 'a').length <= 1);
  const html = readPage(INDEX);
  const authored = press.blankRegions(html, press.regionsOf(INDEX, html).order);
  assert.doesNotMatch(authored, /<script(?! type="application\/ld\+json")/, 'the index needs no script of its own');
});

// Every word in <main>, around the piece's own body as well as in it. The
// tests above hold each body, title, kicker, date and deck; this one holds
// the rest, so no sentence can be added anywhere on the page (in the feature
// column, after a poem, by the feedback box, in an index entry) without a
// test failing. Each text node in <main> outside #piece-body is listed in
// order and must be one of the strings below: the fixture's own words, the
// neighbors' titles, the reading times the press writes, and the labels the
// template sets around them. FRAME is that whole list of labels.
const FRAME = {
  rights: '© 2026 Ben Siverly',
  byline: 'By Ben Siverly',
  prev: 'Previous', next: 'Next', dept: 'Writing', all: 'All writing',
  chapters: 'Chapters', min: 'min', minRead: 'min read',
};
function leaves(node, skip, out = []) {
  for (const c of node.children || []) {
    if (c.type === 'text') {
      const t = press.decodeEntities(c.value).replace(/\s+/g, ' ').trim();
      if (t) out.push(t);
    } else if (c.type === 'element' && c.tag !== 'script' && c.tag !== 'style' && !skip(c)) {
      leaves(c, skip, out);
    }
  }
  return out;
}
const minutes = (page) => String(press.readingMinutes(byId(page, 'piece-body')));
function wayOn(page) {
  const i = ORDER.findIndex((o) => o.href === page);
  return [
    ...(i > 0 ? [FRAME.prev, ORDER[i - 1].title] : []),
    FRAME.dept, FRAME.all,
    ...(ORDER[i + 1] ? [FRAME.next, ORDER[i + 1].title] : []),
  ];
}
function frameOf(page) {
  const was = fixture.pieces[page];
  const byline = (when) => [`${FRAME.byline},`, when, ',', minutes(page), FRAME.minRead];
  if (page === LONG_READ) {
    return [
      kicker(was.eyebrow), was.h1, was.meta['og:description'], ...byline(bylineDate(was.date)),
      FRAME.chapters, ...was.blocks.filter((b) => b.chapter).map((b) => b.chapter),
      FRAME.chapters,
      was.feedback.note.replace(NOTE.from, NOTE.to), was.feedback.label.replace(LINK.from, LINK.to),
      ...wayOn(page), FRAME.rights,
    ];
  }
  if (POEMS.includes(page)) {
    return [kicker(was.eyebrow), was.h1, FRAME.byline, was.date, ...wayOn(page), FRAME.rights];
  }
  return [kicker(was.eyebrow), was.h1, deckOf(was), ...byline(was.date), ...wayOn(page), FRAME.rights];
}

for (const page of PIECES) {
  test(`${page}: no words around the piece but its own and the template's labels`, () => {
    const main = one(page, (el) => el.tag === 'main', '<main>');
    assert.deepEqual(leaves(main, (el) => el.attrs.id === 'piece-body'), frameOf(page));
  });
}

test('writings.html: no words on the index but its entries and the template\'s labels', () => {
  const was = fixture.index;
  const want = [was.h1, was.intro];
  for (const g of was.groups) {
    want.push(shelfName(g.name));
    for (const item of g.items) {
      want.push(item.title, date(item.date));
      if (item.href && !item.lines) want.push(',', minutes(item.href), FRAME.min);
      want.push(...(item.lines || [item.excerpt]));
    }
  }
  want.push(FRAME.rights);
  assert.deepEqual(leaves(one(INDEX, (el) => el.tag === 'main', '<main>'), () => false).map(straight), want.map(straight));
});

test('each piece links back to the index and to its neighbors, in the index\'s order', () => {
  assert.deepEqual(ORDER.map((o) => o.href).sort(), PIECES.slice().sort(), 'the index orders every piece');
  ORDER.forEach(({ href }, i) => {
    const nav = one(href, (el) => el.tag === 'nav' && hasClass(el, 'piece-nav'), 'piece nav');
    const links = findAll(nav, (el) => el.tag === 'a');
    const index = links.find((a) => hasClass(a, 'pn--index'));
    assert.equal(index && index.attrs.href, INDEX, `${href} links back to the index`);
    const prev = links.find((a) => a.attrs.rel === 'prev');
    const next = links.find((a) => a.attrs.rel === 'next');
    assert.equal(prev ? prev.attrs.href : null, i ? ORDER[i - 1].href : null, `${href}: the previous piece`);
    assert.equal(next ? next.attrs.href : null, ORDER[i + 1] ? ORDER[i + 1].href : null, `${href}: the next piece`);
    if (prev) assert.equal(flat(findAll(prev, (el) => hasClass(el, 'pn-title'))[0]), ORDER[i - 1].title);
    if (next) assert.equal(flat(findAll(next, (el) => hasClass(el, 'pn-title'))[0]), ORDER[i + 1].title);
  });
});

test('reading times agree: the index and the home page count each piece\'s own text, as its byline does', () => {
  const counts = [INDEX, 'index.html'].flatMap((from) => all(from, (e) => 'data-read' in e.attrs))
    .filter((el) => PIECES.includes(el.attrs['data-read'].split('#')[0]));
  assert.ok(counts.length >= ESSAYS.length + 1);
  for (const el of counts) {
    const [page, id] = el.attrs['data-read'].split('#');
    assert.equal(id, 'piece-body', `${page}: the count is the piece's, not its page's`);
    const own = all(page, (e) => e.attrs['data-read'] === 'piece-body');
    assert.equal(own.length, 1, `${page} shows its reading time`);
    assert.equal(flat(el), flat(own[0]), `${page}: the count and the byline agree`);
  }
});

// One picture a piece: the one at its head is the one beside its entry on
// the index, on the home page's shelf and on its share card.
const plate = (el) => (/^images\/winter-2026\/([a-z-]+?)(?:-fade)?\.jpg$/.exec(findAll(el, (e) => e.tag === 'img').map((e) => e.attrs.src)[0]) || [])[1];

test('each piece opens on its own picture, the one its index entry and its share card show', () => {
  const seen = new Map();
  for (const page of PIECES) {
    const name = plate(one(page, (el) => el.tag === 'main', '<main>'));
    assert.ok(name, `${page} opens on a picture from images/winter-2026/`);
    assert.ok(!seen.has(name), `${page} and ${seen.get(name)} share a picture`);
    seen.set(name, page);
    const entry = all(INDEX, (el) => hasClass(el, 'entry')).find((li) => findAll(li, (a) => a.tag === 'a' && a.attrs.href === page).length);
    assert.equal(plate(entry), name, `${page}: the index entry shows ${name}`);
    assert.equal(CARDS.find((c) => c.page === page).art, name, `${page}: the share card shows ${name}`);
  }
});

test('the sitemap still lists every Writing page', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  for (const page of PAGES) assert.match(sitemap, new RegExp(`<loc>https://bensiverly\\.com/${page.replace('.', '\\.')}</loc>`));
});
