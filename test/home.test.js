'use strict';

// The home page is the current issue: the cover, the letter and contents, the
// cover story, the tools, the writing, the back issues and the colophon.
// These tests hold what every issue has to carry and the facts it states: the
// old section links, the Person node the tool pages point at, AppFolio in the
// past tense, the new job as the site words it, and figures that match the
// résumé. The autumn issue's own words and figures are held in
// test/autumn.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT, readPage } = require('./helpers');
const { parseHtml, findAll, hasClass, textContent } = require('../build-pages');

const html = readPage('index.html');
const doc = parseHtml(html);
const ids = new Set(findAll(doc, (el) => 'id' in el.attrs).map((el) => el.attrs.id));
const flat = (el) => textContent(el, (e) => e.tag === 'script' || e.tag === 'style').replace(/\s+/g, ' ').trim();
const body = flat(findAll(doc, (el) => el.tag === 'body')[0]);
const resume = flat(findAll(parseHtml(readPage('resume.html')), (el) => el.tag === 'body')[0]);

function graph(page) {
  const out = [];
  for (const m of readPage(page).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(m[1]);
    out.push(...(data['@graph'] || [data]));
  }
  return out;
}

test('the old home page links still land, and so do this issue\'s sections', () => {
  // Every id an earlier home page gave a heading or a section, plus this issue's own.
  for (const id of ['hero-heading', 'work-heading', 'tools-heading', 'skills-heading', 'elsewhere-heading', 'contact-heading', 'contents', 'work', 'method', 'oracle', 'workshop', 'writing', 'cover-story', 'tools', 'back-issues', 'email']) {
    assert.ok(ids.has(id), `index.html has id="${id}"`);
  }
  assert.ok(findAll(doc, (el) => el.tag === 'h1' && el.attrs.id === 'hero-heading').length === 1, 'the nameplate is the h1 and carries #hero-heading');
  // The autumn issue's Work and Method links land beside the issue that has them.
  const back = findAll(doc, (el) => el.attrs.id === 'back-issues')[0];
  for (const id of ['work', 'work-heading', 'method', 'skills-heading', 'oracle']) {
    assert.equal(findAll(back, (el) => el.attrs.id === id).length, 1, `#${id} is in Back issues`);
  }
});

test('JSON-LD keeps Person #ben, with the job he starts in January 2027, and the nodes beside it', () => {
  const nodes = graph('index.html');
  const person = nodes.find((n) => n['@id'] === 'https://bensiverly.com/#ben');
  assert.ok(person, 'Person https://bensiverly.com/#ben');
  assert.equal(person['@type'], 'Person');
  assert.equal(person.name, 'Ben Siverly');
  assert.equal(person.url, 'https://bensiverly.com/');
  assert.equal(typeof person.jobTitle, 'string');
  // The job has a start date, so a reader in December 2026 is not told it has begun.
  assert.deepEqual(person.worksFor, {
    '@type': 'EmployeeRole',
    roleName: 'Senior Product Manager',
    startDate: '2027-01',
    worksFor: { '@type': 'Organization', name: 'Buildertrend', url: 'https://buildertrend.com/' },
  });
  assert.deepEqual(person.sameAs, ['https://www.linkedin.com/in/be-ns/', 'https://github.com/be-ns']);

  const brava = nodes.find((n) => n['@id'] === 'https://bravamade.com/#org');
  assert.equal(brava && brava['@type'], 'Organization');
  assert.deepEqual(brava.founder, { '@id': 'https://bensiverly.com/#ben' });
  const claw = nodes.find((n) => n['@id'] === 'https://github.com/be-ns/AbiertoClaw#code');
  assert.equal(claw && claw['@type'], 'SoftwareSourceCode');
  assert.ok(nodes.some((n) => n['@id'] === 'https://bensiverly.com/#website' && n['@type'] === 'WebSite'));

  const tools = nodes.find((n) => n['@id'] === 'https://bensiverly.com/#tools');
  const listed = tools.itemListElement.map((i) => i.url.replace('https://bensiverly.com/', ''));
  assert.deepEqual(listed.slice().sort(), ['decision-assist.html', 'life-strategy.html', 'memorial-pamphlet.html', 'memorial-preferences.html', 'native-plant-finder.html', 'service-of-life.html']);
  // The Tools shelf shows the same six, in the same order, then AbiertoClaw.
  const shelf = findAll(doc, (el) => hasClass(el, 'tool')).map((li) => findAll(li, (el) => el.tag === 'a')[0].attrs.href);
  assert.deepEqual(shelf, [...listed, 'https://github.com/be-ns/AbiertoClaw']);
  // The words that count them.
  assert.equal(shelf.length, 7);
  assert.ok(body.includes('Seven tools you can use') && body.includes('Your AI agent can run six of them for you.'), 'the contents count the shelf');
  assert.ok(body.includes('Your AI agent can run the first six too'), 'the shelf counts the tools an agent can run');
  const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
  for (const page of listed) assert.ok(llms.includes(`https://bensiverly.com/${page}`), `llms.txt describes ${page}`);
});

// Every "@id" value anywhere in a structured-data block, with its path.
function idRefs(value, at = '', out = []) {
  if (Array.isArray(value)) value.forEach((v, i) => idRefs(v, `${at}[${i}]`, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === '@id' && typeof v === 'string') out.push({ id: v, at: at || '(root)' });
      else idRefs(v, `${at}.${k}`, out);
    }
  }
  return out;
}

test('every home-page @id another page points at is a node on the home page', () => {
  const home = new Set(graph('index.html').map((n) => n['@id']).filter(Boolean));
  const refs = [];
  for (const page of fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && f !== 'index.html')) {
    for (const ref of idRefs(graph(page))) {
      if (ref.id.startsWith('https://bensiverly.com/#')) refs.push({ page, ...ref });
    }
  }
  assert.ok(refs.length, 'some page points at a node on the home page');
  for (const { page, id, at } of refs) assert.ok(home.has(id), `${page} ${at} points at ${id}, which index.html does not define`);
});

test('each tool page names Person #ben as its author', () => {
  const tools = graph('index.html').find((n) => n['@id'] === 'https://bensiverly.com/#tools').itemListElement;
  assert.equal(tools.length, 6);
  for (const item of tools) {
    const page = item.url.replace('https://bensiverly.com/', '');
    const apps = graph(page).filter((n) => n['@type'] === 'WebApplication');
    assert.equal(apps.length, 1, `${page} describes itself as one WebApplication`);
    assert.equal(apps[0].author && apps[0].author['@id'], 'https://bensiverly.com/#ben', `${page}'s author is https://bensiverly.com/#ben`);
  }
});

test('the home colophon keeps Ben\'s note, the way to write to him and the way into his writing', () => {
  const colophon = findAll(doc, (el) => el.tag === 'footer' && hasClass(el, 'colophon'))[0];
  const words = flat(colophon);
  for (const line of [
    'I thrive in the unglamorous middle: the customer calls, the half-clean data, the code that has to actually run, the half-dug-up yard.',
    'That’s where the real work happens, long before the demo.',
    'As a recovering data scientist, I still revel in the data, hunting for what customers want but can’t name yet.',
    'an apparel company back when, and a string of side projects I cared about enough to finish.',
    'I’m always happy to talk about product, tools, or gardening.',
    'Proud future ancestor of the Choctaw Nation of Oklahoma.',
  ]) assert.ok(words.includes(line), `the colophon says: ${line}`);
  const writing = findAll(doc, (el) => el.tag === 'a' && el.attrs.href === 'writings.html' && flat(el) === 'Writing poetry and prose');
  assert.equal(writing.length, 1, 'Writing poetry and prose links to writings.html, as it did');
});

test('what a screen reader hears: arrows as pictures, figure captions apart from their text', () => {
  const heard = textContent(findAll(doc, (el) => el.tag === 'main')[0], (e) => e.tag === 'script' || e.tag === 'style' || e.tag === 'svg' || e.attrs['aria-hidden'] === 'true').replace(/\s+/g, ' ');
  assert.doesNotMatch(heard, /→/, 'every arrow is an icon hidden from a screen reader, with words beside it');
  for (const cap of findAll(doc, (el) => hasClass(el, 'fig-cap'))) assert.match(flat(cap), /^Fig\. \d+ \S/, 'a figure caption keeps a space after its number');
  // The cover's headline is set in three lines; it reads as one title.
  assert.match(heard, /Housing as an API call/);
});

test('AppFolio is in the past tense, for as long as the résumé says, and Buildertrend is what comes next', () => {
  const metas = [...html.matchAll(/<meta (?:name|property)="(?:description|og:description|twitter:description)" content="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(metas.length, 3);
  for (const text of [body, ...metas]) {
    assert.doesNotMatch(text, /\b(currently|now)\b[^.]{0,60}\bAppFolio\b/i, 'nothing says Ben is at AppFolio now');
    assert.doesNotMatch(text, /\bAppFolio\b[^.]{0,60}\b(currently|now)\b/i, 'nothing says Ben is at AppFolio now');
  }
  // The résumé's AppFolio dates: January 2023 to October 2026 is "almost four years".
  const m = /AppFolio · [^·]*?(\w{3}) (\d{4}) – (\w{3}) (\d{4})/.exec(resume);
  assert.ok(m, 'resume.html dates the AppFolio role');
  const month = (name, year) => new Date(`${name} 1, ${year} 00:00:00 UTC`).getTime();
  const years = (month(m[3], m[4]) - month(m[1], m[2])) / (365.25 * 24 * 3600 * 1000);
  assert.ok(years > 3.5 && years < 4, `the résumé gives AppFolio ${years.toFixed(1)} years`);
  assert.ok(body.includes('For almost four years I worked on how people rent homes, as a product manager at AppFolio.'), 'the letter says how long');
  assert.ok(body.includes('In January I start on how they get built, as a senior product manager at Buildertrend.'), 'the letter says what is next');
  const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
  assert.ok(llms.split('\n')[2].includes(`AppFolio from ${m[2]} to ${m[4]}`), 'llms.txt\'s summary dates AppFolio');
  assert.ok(llms.split('\n')[2].includes('senior product manager at Buildertrend from January 2027'), 'and says where he starts next, and when');
});

test('the contents list what the issue has, and every line leads there', () => {
  const lines = findAll(findAll(doc, (el) => el.attrs.id === 'contents')[0], (el) => el.tag === 'a');
  assert.deepEqual(lines.map((a) => a.attrs.href), ['housing-as-an-api-call.html', '#tools', 'serotiny.html', 'where-im-from.html', '#back-issues']);
  for (const a of lines) {
    const to = a.attrs.href;
    if (to.startsWith('#')) assert.ok(ids.has(to.slice(1)), `index.html has ${to}`);
    else assert.ok(fs.existsSync(path.join(ROOT, to)), `${to} exists`);
  }
});

test('Back issues has the autumn issue, under its own headline, with the résumé\'s figures', () => {
  const back = findAll(doc, (el) => el.attrs.id === 'back-issues')[0];
  const link = findAll(back, (el) => el.tag === 'a' && el.attrs.href === 'autumn-2026.html')[0];
  assert.ok(link, 'Back issues links autumn-2026.html');
  const headline = flat(findAll(link, (el) => el.tag === 'h3')[0]);
  const autumn = findAll(parseHtml(readPage('autumn-2026.html')), (el) => /^h[1-3]$/.test(el.tag)).map(flat);
  assert.ok(autumn.includes(headline), `"${headline}" is a headline in the autumn issue`);
  for (const figure of ['44% to 70%', '3.4 days']) assert.ok(flat(link).includes(figure) && resume.includes(figure), figure);
});

test('the old motion is gone: no scroll reveal, cursor glow or progress bar', () => {
  assert.doesNotMatch(html, /scroll-progress|animate-on-scroll|tool-featured|--mx|styles\.css/);
});
