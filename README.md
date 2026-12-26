# bensiverly.com

[![CI](https://github.com/be-ns/personalsite/actions/workflows/ci.yml/badge.svg)](https://github.com/be-ns/personalsite/actions/workflows/ci.yml)

My personal website, set as a magazine: a new cover story and a new look each season,
with a small shelf of free browser tools and some writing in every issue. Live at
[bensiverly.com](https://bensiverly.com).

The issue now up is Winter 2026: [Housing as an API call](https://bensiverly.com/housing-as-an-api-call.html).

## How it's built

Everything is hand-written HTML, CSS, and vanilla JavaScript. There is no framework, no
bundler, and no build step: clone the repo, open `index.html`, and you are running exactly
what production runs.

I keep it this way on purpose. Plain files outlive any toolchain, pages are interactive the
moment they load, and the source stays readable: what you read is what runs. The tools work
entirely in the browser: no accounts, no servers, no tracking. Inputs can arrive in the URL,
saved state lives in `localStorage`, and PDFs are generated client-side with [jsPDF](https://github.com/parallax/jsPDF),
loaded only on the pages that need it.

The dev dependencies that touch pixels, headless Chrome through
[Puppeteer](https://pptr.dev/) and [sharp](https://sharp.pixelplumbing.com/), power offline
scripts that draw the share cards, the site icons and the résumé PDFs. They never ship to the
browser.

One asterisk. The parts every page shares (the head links, the masthead and menu, the
colophon and the chrome script) are stamped into each page by
[`build-pages.js`](build-pages.js), between `<!-- chrome:NAME -->` markers, from
[`site.json`](site.json). The output is committed, so a plain checkout is still exactly what
production serves, and view-source still shows everything. To change the chrome, edit
`site.json` or `build-pages.js` and run `npm run pages`; never edit between the markers by
hand. CI fails when a page is stale. The chrome is frozen: a change to it also updates the
fingerprints in `test/fixtures/chrome-freeze.json`, in the same commit, on purpose.

## The tools

Each tool is one self-contained HTML file.

| Tool | What it does |
| --- | --- |
| [Life Strategy Matrix](https://bensiverly.com/life-strategy.html) | Score eight life areas on importance vs. satisfaction and see where to invest next. Prints a one-page plan. |
| [Native Plant Finder](https://bensiverly.com/native-plant-finder.html) | Find California native plants for your ZIP code and sun conditions, with local nursery suggestions. |
| [Memorial Pamphlet Creator](https://bensiverly.com/memorial-pamphlet.html) | Lay out a simple, dignified memorial-service pamphlet and export a printable PDF. |
| [Service of Life Builder](https://bensiverly.com/service-of-life.html) | Assemble an order of service for a memorial or celebration of life. |
| [Memorial Preferences Worksheet](https://bensiverly.com/memorial-preferences.html) | A one-page form to print and fill out by hand: record service wishes on paper, no screen required. |
| [Decision Assist](https://bensiverly.com/decision-assist.html) | A weighted-criteria decision matrix: score your options against what matters most. |
| [Writings](https://bensiverly.com/writings.html) | Poetry and prose. |

## For AI agents

Every tool is built to be found, read, and run by someone's agent, not just clicked by a
person:

- **[`llms.txt`](llms.txt)** at the site root lists each tool, what it does, its URL
  parameters, and its WebMCP tools, in plain Markdown.
- **URL parameters** prefill a tool, so an agent can hand its person a link that opens on
  the answer (for example `native-plant-finder.html?zip=94110&sun=full_sun`).
- **WebMCP**: in browsers that expose `document.modelContext` (or the older
  `navigator.modelContext`), each tool registers callable tools that run the page's own
  logic and return JSON. Elsewhere the code is a no-op.
- **JSON-LD**: each tool page describes itself as a schema.org `WebApplication` with a
  `potentialAction` URL template.

Nothing is hidden from people: there is no invisible text aimed at models.

## Repository layout

```
index.html                 The current issue: cover, letter, contents, cover story, tools, writing, back issues
autumn-2026.html           A back issue, frozen, with its own styles in assets/autumn-2026/
housing-as-an-api-call.html The Winter 2026 cover story: one parcel from zoning to a capital stack, the model running in the page
llms.txt                   Agent-readable guide to the tools
theme.json                 Theme source of truth: color, type, space, texture, motion, components
tokens.css                 Generated from theme.json by build-tokens.js (npm run tokens)
site.css                   The current issue's shared styles
site.json                  Facts the shared chrome carries: issue, departments, résumé PDF, contact, home colophon
build-pages.js             Stamps the shared chrome into each page between markers (npm run pages)
kit.html                   Design kit: every token and part rendered, in Night and Day (noindex)
brand.md                   Brand brief: the reasoning behind the look
art/                       Where each issue's pictures come from: Blender scripts for winter, a seeded SVG generator for autumn
life-strategy.html         Self-contained tools, each one file
native-plant-finder.html   (HTML + scoped CSS + JS)
memorial-pamphlet.html
service-of-life.html
memorial-preferences.html
decision-assist.html
writings.html              Poetry and prose
consulting*.html           Old addresses kept so links to them still work: a closed notice and three redirects (noindex)
notes/build-business/      The Business Behind the Build: five articles on home building, plain pages for an e-reader (noindex)
resume.html                One-page resume on proof stock, with its four PDFs
render-resume-pdf.js       Prints the four resume PDFs and checks them: one Letter page, the site's fonts, reading order
assets/native-plants/      Static JSON datasets: plants, regions, nurseries, ZIP index
images/                    Each issue's pictures, the share cards (og-*.png, 1200x630) and the manifest's icons
generate-og-images.js      Draws the share cards in headless Chrome with the site's own CSS and fonts (npm run generate-og)
generate-icons.js          Draws apple-touch-icon.png and the manifest's icons from favicon.svg (npm run generate-icons)
check-browser.js           Headless-Chrome checks: overflow, first screen, contrast, menu, copy email, tool keys, print, Writing, agent contract
test/                      Test suite (node:test, no dependencies)
test/page-sandbox.js       Runs a page's scripts in node:vm to read its WebMCP tools and URL parameters
test/fixtures/             The agent contract, captured before any tool was restyled, the chrome freeze, and the resume's and Writing's words
```

`sitemap.xml`, `robots.txt`, `site.webmanifest`, and `CNAME` handle discoverability and
GitHub Pages hosting.

## Design

The reasoning is in [`brand.md`](brand.md) and every part is rendered on
[`kit.html`](kit.html). Pages read `tokens.css`, compiled from `theme.json`, and the shared
`site.css`, with self-hosted Newsreader and Instrument Sans, in a Night and a Day edition.
Motion respects `prefers-reduced-motion`, and the pages use semantic landmarks, a skip link,
visible focus states, and live regions for async feedback.

## Turning an issue over

The home page is always the current issue. The tools and the writing are in every issue and
wear the current look. To start a new one:

1. **Close the old issue.** Copy `index.html` to `SEASON-YEAR.html`, `images/og-home.png` to
   `images/og-SEASON-YEAR.png`, and `tokens.css`, `site.css`, `favicon.svg`,
   `images/icon-32.png` and `apple-touch-icon.png` to `assets/SEASON-YEAR/`. In the copied
   `tokens.css` change `assets/fonts/` to `../fonts/`; to the copied `site.css` add the
   `.back-strip` rules from the end of `assets/autumn-2026/site.css`. Point the page at its
   copies, take its chrome markers out, give it its own title, canonical URL and share card,
   and put the "A back issue" strip on top. List it in `EXEMPT` (`test/chrome.test.js`),
   `BACK_ISSUES` (`test/icons.test.js`) and `FROZEN` (`generate-og-images.js`).
   `autumn-2026.html` and `test/autumn.test.js` are the pattern.
2. **Name the new one.** Change `issue` in `site.json`.
3. **Set its look.** Edit `theme.json`, run `npm run tokens`, then adjust `site.css`. Raise
   `STYLE_VERSION` in `build-pages.js`, so no browser pairs the new pages with the old styles.
   The grain and the portrait are printed from `texture` by
   `python art/winter-2026/export.py grain portrait`: run it again after changing them.
   Rewrite the season's half of `brand.md` and move the old one to `art/SEASON-YEAR/`.
4. **Write the cover.** Rewrite the cover, the letter, the contents and the cover story in
   `index.html`. The tools and the writing stay. Add the closed issue to Back issues.
5. **Draw the pictures.** Keep the scripts in `art/SEASON-YEAR/` and the files in
   `images/SEASON-YEAR/`.
6. **Redraw what wears the look, in this order:** `favicon.svg`; `VERSION` in
   `generate-icons.js`, one higher so browsers drop the old icon, and the same `?v=` in
   `site.webmanifest` and `orale.html`; `npm run generate-icons`; `npm run pages`;
   `npm run generate-og`; `npm run generate-resume-pdf`.
7. **Tell the readers that aren't people:** `llms.txt` and `sitemap.xml`.
8. **Run the checks** below, `npm run check-browser` included. The tests name what they
   expect of the new issue; update them on purpose, in the same commit.

## Working on the site

No install needed to run it:

```bash
git clone https://github.com/be-ns/personalsite.git
cd personalsite
python3 -m http.server 8000    # or: npm run serve
```

The checks that CI runs:

```bash
npm test            # test suite (node:test, zero dependencies)
npm run check       # tokens.css and the stamped chrome are current
npm run validate    # HTML lint (htmlhint)
npm run links       # offline link check (lychee)
```

After editing `theme.json`, run `npm run tokens`; after editing `site.json` or
`build-pages.js`, run `npm run pages`. `npm run check-browser` (after `npm install`, Node 22.12 or
later) opens every page and every tool in headless Chrome; name groups to run fewer,
e.g. `node check-browser.js agent-contract`, and a page after a group keeps to that page:
`node check-browser.js overflow milk.html`. In CI the agent contract is a required job and the
other groups are advisory.

Some names stay off the site. To guard that locally, list them in
`.client-names` at the repo root (one a line; `.gitignore` keeps it out of the repo) and
`npm test` checks every page, every Markdown file, `llms.txt`, `sitemap.xml` and the latest
commit message against it. Without the file the check skips.

The test suite covers page invariants (titles, descriptions, canonical URLs, heading
structure), internal links and `#fragments`, sitemap coverage, inline-script syntax, the
agent contract (each tool page's scripts run in `node:vm`, so the WebMCP tools it registers,
the URL parameters it reads and the storage keys it touches must match the fixture, as must
the labels `llms.txt` quotes),
the shared chrome (which pages carry it, which are exempt and why), the chrome freeze (every page's masthead, menu, head links, colophon and
chrome script come from the same partials, pinned by `test/fixtures/chrome-freeze.json`), the
contrast pairs the theme promises, the characters each vendored font carries, every figure on
the home page against the case study's model, the back issue (its words, styles and links),
the old consulting addresses (a notice and three redirects, linked from no other
page and left out of `sitemap.xml` and `llms.txt`), the notes (one plain article a page that a
reader app can take whole, links that land, unlisted), and the integrity of the native-plant
datasets: every plant, ZIP code, and nursery has to reference vocabulary and regions that
actually exist.

To redraw the share cards and the icons:

```bash
npm install             # installs Puppeteer and sharp (build-time only)
npm run generate-og     # writes images/og-*.png, one card a page; refuses any card whose words leave the middle
npm run generate-icons  # writes apple-touch-icon.png and images/icon-*.png from favicon.svg
```

## Deployment

GitHub Pages serves the `main` branch behind the custom domain in [`CNAME`](CNAME); every
push to `main` publishes automatically. [`ci.yml`](.github/workflows/ci.yml) runs the test
suite, htmlhint, and a lychee link check on every push and pull request.

## License

Source code is released under the [MIT License](LICENSE). Written content (essays, poetry,
prose, and the contents of `writings.html`) is © Ben Siverly, all rights reserved, and is
not covered by the MIT grant.
