# Ben Siverly - brand

Winter 2026, issue 02. The reasoning behind the look. The values live in
[`theme.json`](theme.json), compile to `tokens.css` (`npm run tokens`), and render on
[`kit.html`](kit.html). Copy rules live in [`my-voice.md`](my-voice.md). How an issue
turns over is in the [README](README.md#turning-an-issue-over). Autumn's brief is kept
with its issue, in [`art/autumn-2026/brand.md`](art/autumn-2026/brand.md).

## What every issue keeps

- **It is a periodical.** A cover story, a letter, the tools, the writing, the back
  issues. Each season brings a new cover story and a new look. The tools and the
  writing are in every issue, so they always wear the current one. A closed issue
  keeps its own styles and pictures and never changes.
- **The name is the title.** Ben Siverly. No separate publication name.
- **It points people somewhere useful:** the cover story, the tools, LinkedIn, and
  email if they want it. Nothing is for sale.
- **Pages read roles, never colours.** `--ground`, `--ink`, `--spot`, `--leaf` and the
  rest mean the same thing in every issue; an issue only changes what they are set to.
- **Three jobs for type:** a display cut for headlines, Newsreader for text, Instrument
  Sans for labels. An issue may change the display cut.
- **Two editions.** Night is the default on every device. Day is a quiet switch in the
  masthead, remembered. Print is always Day.
- **Controls people already know:** Material 3's anatomy and behaviour, dressed quiet.
- **Say it once.** The cover, the contents and the story each add something. Every
  figure matches the case study or the résumé, and the tests hold it to them.
- **The words are set, never restyled.** Poems keep their lines and their lowercase.
- **The accessibility floor** at the end of this file.

Never: a SaaS template, a sales page, costume vintage (sepia filters, fake film borders,
typewriter fonts), or a prospective client's name.

## Winter: the idea

**An annual report read after dark.** The references are four company covers from 1962
to 1979 (Xerox, IBM, Commodore, Norex). What they share: near-black or deep red, one
object photographed so close it turns into a landscape, ember light, a little grain, very
small type at the edges, and a lot of dark left alone. We take the light and the
composition. The covers themselves are never copied or published.

The cover story is one address, so the cover is a neighborhood laid out like a chip,
with one lot switched on. The picture is the argument.

## Color

Mostly dark. Red is light in the pictures, small type and one button. Lamplight is rare:
it marks the thing that is on (the lot, a chosen answer, the focus ring).

### Night

| Role | Name | Hex | Use | Contrast |
| --- | --- | --- | --- | --- |
| Ground | Coal | `#0D0908` | The page, and the black every picture is graded to | |
| Sunk | Soot | `#080504` | Colophon, inset panels, code plates | |
| Surface | Cinder | `#1A1210` | Field containers | |
| Raised | Clay | `#261B18` | The menu sheet | |
| Ink | Bone | `#F1EAE1` | Text | 16.6 on ground |
| Quiet ink | Ash | `#AB9D94` | Captions, bylines, folios | 7.5 on ground |
| Spot | Ember | `#FF7A4D` | Small red text, arrows, note markers | 7.7 on ground |
| Spot, large | Filament | `#F4431A` | Red type 24px and up, chart ink, link underlines | 5.3 on ground |
| Spot fill | Red Paper | `#C02A10` | The red field and the one filled button, with Enamel type | 5.2 under Enamel |
| Leaf | Lamplight | `#FFC98A` | Selected and answered states, focus | 13.2 on ground |
| Outline | Clinker | `#85766E` | Edges of controls | 4.5 on ground |

### Day

| Role | Name | Hex | Use | Contrast |
| --- | --- | --- | --- | --- |
| Ground | Frost | `#F4F4F2` | The page: cold white, no cream | |
| Ink | Iron | `#1C1412` | Text | 16.5 on ground |
| Quiet ink | Slate | `#5F5652` | Captions, bylines | 6.5 on ground |
| Spot | Oxblood | `#A8230C` | Small red text | 6.6 on ground |
| Spot, large and fill | Brick | `#B3260E` | Large red type, the filled button | 6.0 on ground, 5.8 under Enamel |
| Leaf | Tallow | `#7A4406` | Selected and answered states | 7.2 on ground |
| Outline | Flint | `#78706B` | Edges of controls | 4.4 on ground |

The cover and the cover story's chart stay Night in both editions
(`data-edition="night"`): a picture of the dark needs the dark. **Never** pure black or
pure white.

## Type

All free (SIL Open Font License) and self-hosted.

| Job | Family | Settings |
| --- | --- | --- |
| The name | **Newsreader Display** | 400, small on purpose: the picture is the cover |
| Headlines | Newsreader Display | 320 at the largest size to 420 at the smallest, tight tracking, sentence case |
| Figures, chapter numerals | Newsreader Display | 300 to 320, lining figures |
| Text | **Newsreader** | 17px, 370 in Night and 400 in Day, one column at 34em |
| Labels, captions, controls | **Instrument Sans** | 13 to 16px, 400 to 500, sentence case |

No capitals and no letterspacing. Size and weight carry the hierarchy, and the smallest
type is 12px.

## Pictures

- **Each one is a 3D scene built for this issue** in Blender, by script, and kept in
  [`art/winter-2026`](art/winter-2026). Same light every time: red from the side, one warm
  lamp when something is on. Ben's portrait is the one photograph, graded to match.
- **One object, close up, and it means something.** No scenery for its own sake, and no
  picture stands for two things.
- **The black is the page's black.** Every picture is graded so its darkest tone is Coal.
  In Night it has no edge; in Day it sits on the page as a dark plate.
- **A picture goes out like a coal.** Where one fades, its light cools from yellow through
  orange and red to black. A plain fade takes the yellow through gray. The fade is in the
  file (`SHOWN` in `art/winter-2026/export.py`), not laid over it by the browser.
- **No picture ends in a hard edge.** One that runs past its frame, such as the field or the
  milk, is lit as a single pool of light that dies before it gets there (`POOLS` in
  `art/winter-2026/export.py`). One with a reflection fades at its foot, and a full-width
  one fades into the page below it. Where a frame can crop a dark side or top off the file,
  the picture wears `pic--side` or `pic--top`, which lays plain shade over that edge.
- **No words inside a picture.** Labels are HTML, so they stay sharp and can be read out.
- **A chart can be a picture** when it is drawn from the model: the pins on the home page
  and the beads in the case study are placed by numbers the tests check.

| Picture | Where | Why |
| --- | --- | --- |
| A neighborhood laid out like a chip, one lot lit | The cover | One address in |
| The lit lot, close | The case study | Its five homes, to size |
| The same lot, empty | 404, the consulting notice | Nothing here |
| Pins on a bar, one a price | The home page's chart | Profit at each purchase price |
| Strings of beads | The case study, Fig. 7 | What moves the profit |
| The edge of the neighborhood | The résumé's share card | |
| A California poppy | Native Plant Finder | |
| A board in four squares, eight beads, one lit | Life Strategy Matrix | Eight areas of a life, one to invest in |
| Three small weights outweighing a glass ball | Decision Assist | What matters most |
| A folded pamphlet, a candle, a pencil on ruled paper | The three memorial tools | What each one makes |
| A claw holding a light | AbiertoClaw | |
| A pine cone opening in a fire | Serotiny | What the word means |
| Field rows to a low sun | Where I'm from | The Central Valley |
| Two small lights by a door left ajar, a house of cards | The other two essays | |
| A drop in a bowl of milk, a sheaf of straw, a lit doorway, red stairs | The four poems | |

## Layout

- **The home page, in order:** the cover (the whole first screen: the name, the story's
  title, one line, one link), the letter with Ben's photo, what is in this issue, the cover
  story's chart, the tools, the writing, the back issues.
- **Grid:** 12 columns from 900px (1024px where a page has a side column), one column with
  16px gutters on phones. Small labels sit in the left margin, where a cover prints its
  small type.
- **Openers:** a small label, a light headline, a deck, and the picture. On phones the
  picture runs edge to edge above the words.
- **Rules are hairlines.** No boxes, cards, seals, ribbons or numbered departments.
- **Tools:** a calm work surface on the plain ground. The opener, then the controls. One
  filled button a screen. What a tool prints is shown first as a paper proof, on Day stock
  in either edition.
- **The case study:** set as an API response, one field a section, its JSON beside the
  prose. The model runs in the page.
- **Writing:** essays hold their picture on the left while the text runs down the right.
  Poems are one column as wide as their longest line, with a hanging indent so a wrapped
  line reads as carried over. Every piece ends with the way on. On paper a piece prints
  alone at 12pt.
- **Résumé:** one Letter sheet of Day stock at its printed size, so the screen breaks each
  line where the PDF does. On phones it reflows at 16px. Red for the title, the line
  markers and the end mark, which print with Background graphics off.

## Components

- **Buttons:** 3px corners. Filled red (one a screen), outlined, or words with a drawn
  arrow. The state layers are Material 3's: hover 8%, focus 10%, press 12%.
- **Text fields, selects and long text:** a quiet container, a small label, a 1px rule that
  turns into 2px of ink in use. Red there means an error, and the words under it say which.
- **Chips, segmented buttons, ticks:** Lamplight when chosen, with a dot or a tick as well.
- **Tabs and the edition switch:** words, the open one underlined in red.
- **Slider:** a native range input: a hairline track, a bar handle, numbered stops, and the
  value set large above it.
- **Progress steps:** one real button a step, with a bar over it.
- **Menu:** a bottom sheet under 900px. Above that, the links sit in the masthead: Tools,
  Writing, Back issues, LinkedIn, Email.
- **Colophon:** Copy my email, then where else to find Ben, then what is in every issue.
- **Paper proof:** Day stock inside either edition, with grain on screen and none in print.

`kit.html` renders all of it, with every state.

## Share cards and the site icon

- **Share cards** (`npm run generate-og`): the page's own picture on Coal (Writings shows
  six, as a contact sheet), a small label at
  the top left, the title in light serif, one line, and the address. The words stay between
  x 300 and 900, so a square crop keeps them all. The filenames are public and never
  change. A closed issue's card is frozen with it.
- **Site icon:** "BS" in Enamel on Red Paper. `favicon.svg` is the source for the rest
  (`npm run generate-icons`). A back issue keeps the icon it closed with.

## Motion

Things arrive once and sit still. On the cover the lot switches on, once, like a tube
warming up. `prefers-reduced-motion` turns it off, along with every transition.

Scrolling is the reader's motion, so nothing gets in its way. No blending, filter or mask on
a picture, and no sheet of grain fixed over the window: the browser draws those again as the
page moves, and on a phone a quick flick runs into blank screen. The light, the fades and
the grain are in the files. The bar is fixed, not sticky, which Safari lays out again at
every step. Nothing changes size as Safari's bars tuck away, so a height is asked of `svh`,
not of the window (`test/scroll.test.js`).

## Accessibility floor

- WCAG AA everywhere: 4.5:1 for text, 3:1 for large text, controls and chart ink. The pairs
  are listed in `theme.json` and tested, and `check-browser.js contrast` measures every line
  of text on every page against what is really behind it, pictures included.
- Touch targets are 48px, or 36px with the space around them counted in.
- Nothing is said by colour, a picture or motion alone.
- Every page works from the keyboard, in Windows high contrast, and with more contrast.
- Print: Day edition, no grain. Shade over a picture stays on screen: with background
  graphics off, which is how a browser prints, it comes out as a white sheet.
