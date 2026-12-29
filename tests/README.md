# Hero QA — preserved scripts and test register

This directory holds the hero QA work produced during HERO-00a → HERO-06C.2 so it
survives the temporary directory. The hero is **frozen** (see
`context/09_DECISIONS.md`, "Delivery sprint"), so these scripts are an archive and
a future regression harness, not a per-change gate.

- Register: [`hero-regression.md`](./hero-regression.md) — 70 hero cases plus 150
  delivery cases (service ribbon, Next Level Projects masthead/video aperture, the
  DEL-01A Selected Projects gallery with the DEL-01B perspective hover on the six
  subsequent projects, canonical DEL-01C artwork, the DEL-01D.2 theme-following
  full-width Work archive with a local feature/pair sequence and editorial
  closing, the intelligent navbar, the DEL-02 individual project case studies,
  the DEL-STUDIO-B We Are Creative Cat section, the DEL-03 six-card
  End-to-End Digital Capabilities section with the DEL-03A service links,
  disclosure control, six service routes and Services index, the DEL-04
  approval-gated Client Relationships & Testimonials carousel with the DEL-04.2
  cinematic video lightbox, the DEL-SVC-A1/A2/A3 Services hero and editorial
  chapters, the DEL-SVC-A4.1 How We Create process, the DEL-SVC-A4.2
  Expertise in Action project evidence, the DEL-SVC-A4.3 Services testimonial
  integration, the DEL-SVC-A4.4 Curiosity Is Welcome FAQ and the DEL-SVC-A5
  final integration with the compact Mobile band and caption policy), statuses,
  and the script → case manifest.
- Scripts: `e2e/`, `responsive/`, `accessibility/`, `performance/`.
- Shared loader: `lib/playwright.js`, `lib/paths.js`.
- Local, git-ignored overrides: `.local/runtime.json`.

## What these scripts are

Read-only browser measurements. They start Chromium, load the running site, read
geometry/DOM/WebGL state, optionally write screenshots and JSON under
`tests/.local/out/`, then exit. They never write project files, never mutate Git,
and never touch production data.

They were written against the project's own Playwright runtime rather than a test
framework. No testing framework was installed for this preservation pass.

## Prerequisites

1. Node.js 20+.
2. A running site — dev (`pnpm dev`, :3000) or a production build
   (`pnpm build && pnpm start`, :3000) .
3. A Playwright module (not a project dependency) and a Chromium build.

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| `HERO_BASE_URL` | Site under test | each script's original default (`:3000` or `:3100`) |
| `PLAYWRIGHT_MODULE` | Module path/name for `playwright-core` or `playwright` | `playwright-core`, then `playwright` |
| `CHROMIUM_PATH` | Chrome/Chromium executable | Playwright's bundled browser |
| `HERO_OUT_DIR` | Screenshot/JSON root | `tests/.local/out` |

Machine-specific values belong in `tests/.local/runtime.json` (git-ignored):

```json
{
  "playwrightModule": "C:/path/to/node_modules/playwright-core",
  "chromiumPath": "C:/path/to/chrome.exe"
}
```

`tests/runtime.example.json` is the committed template.

## Running

```bash
# from the repository root, with the site already running
HERO_BASE_URL=http://localhost:3000/ node tests/e2e/hero-entrance.js
```

PowerShell:

```powershell
$env:HERO_BASE_URL = "http://localhost:3000/"
node tests/e2e/hero-entrance.js
```

Every script prints human-readable lines and/or JSON to stdout. Scripts that
write artefacts create their own directory under `HERO_OUT_DIR`.

`e2e/project-aperture-recording.js` writes the DEL-00.3C showreel-aperture MP4
under `tests/.local/out/next-level-projects-video/` (10.5s, 1440×900, 15fps) and
needs `FFMPEG_PATH` pointing at a full ffmpeg build.

`e2e/selected-work-recording.js` writes the DEL-01B gallery MP4 under
`tests/.local/out/selected-work/` (28.5s, 1440×900, 15fps). It starts at the
showreel full stage, follows the natural release into the unchanged circular Zero
reveal, scrolls the asymmetric gallery, alternates the perspective hover between
Right Sight and Exciting Sundarban, hovers Splash Shine, recovers, continues
through the remaining projects and reverses back to Zero and the contracting
circle. The script derives the aperture hold from the section geometry, so it also
runs against a production build.

`e2e/work-archive-recording.js` writes the DEL-01D.2 Work MP4 under
`tests/.local/out/work-archive/` (short, 1440×900, 15fps): theme-following archive
scroll through the full-width feature / staggered pair sequence, artwork hover
zoom and recovery, navbar hide/reveal and the editorial closing. It needs
`FFMPEG_PATH` like the other recording scripts.

`e2e/case-study-recording.js` writes the DEL-02 case-study MP4 under
`tests/.local/out/case-study/` (14.6s, 1440×900, 15fps): introduction, About and
Work Scope with the sticky information rail, Creative Direction, the Style Guide,
copying the Crimson `#DE1B52` swatch, the project gallery and the canonical Next
Project. It needs `FFMPEG_PATH` and clipboard permission in the browser context.

`e2e/studio-sculpture.js` is the DEL-STUDIO-B.1 We Are Creative Cat suite. It
runs against the real homepage section and also against a fresh production build
(production simply skips the development-only context-loss hook). It covers the
section placement and one-h2 structure, the 170svh sticky runway, the
sculpture-only opening, the typography-only composition, the delayed central card
stack, the intermediate spread, the final evenly spaced cards with a shared internal
divider, heading and description-start line, reverse scrolling, natural
release, independent sculpture motion, pointer attraction and
recovery, live theme switching while paused, the menu's sculpture-motion
preference, context loss/restoration in development, the enlarged static fallback,
no WebGL, reduced motion, no JavaScript, enlarged text, tablet/mobile, no
horizontal overflow and the retired laboratory routes. It reports an integrated
120-frame RAF sample and, in development, the renderer's own CPU-submission
metrics.

`e2e/studio-recording.js` writes the DEL-STUDIO-B.1 MP4 under
`tests/.local/out/studio-b/` (15.5s, 1440×900, 15fps): Selected Work exit, studio
entrance, sculpture-only introduction, typography reveal, the complete
sculpture-and-type hold, the delayed central card stack, the horizontal
expansion, the final reading state, then the reverse walk back through the same
states to sculpture-only. It needs
`FFMPEG_PATH` and runs against either the dev server or a production build.

`e2e/capabilities.js` is the DEL-03 / DEL-03A End-to-End Digital Capabilities
suite. It checks placement and homepage order, the six owner illustrations and
their WebP derivatives, the 3/2/1 grid, the 1200px perspective flip, hover
reversal, stationary neighbours, the stationary `/services/<id>` link, the
separate keyboard/touch disclosure, reverse-face orientation and copy,
light/dark surfaces, reduced motion, no JavaScript, enlarged text and horizontal
overflow. DEL-03A also drives all six service routes, the 404 for an unknown
slug, the Services index, keyboard navigation from the front face, pointer
navigation from the reverse face and Browser Back restoration. It works against
dev and production. When `FFMPEG_PATH` is set it also writes
`tests/.local/out/capabilities-del03a/capabilities.mp4` (9.4s, 1440×900, 15fps):
section entrance, staggered cards, Brand Design hover and flip back, Digital
Marketing, alternating neighbours, Web & App Development and the natural exit.
Without `FFMPEG_PATH` the verification still runs and the recording step is
skipped.

`e2e/home-final-a11y.js` is the DEL-HOME-FINAL-B homepage accessibility and
hydration check. It verifies that the Studio heading resolves to "We are
Creative Cat" and all five card descriptions are in the accessibility tree before
the reveal, that the capabilities heading and all six service links/disclosure
controls are present before the reveal, that a full Tab walk reaches those twelve
controls in document order before the footer, that focusing a service link
completes the entrance without scrolling, and that flip faces add no focus
targets. It also runs the four system/saved light/dark hydration combinations,
checks theme resolution and renderer identity, and captures Studio
initial/settled, capability entrance/keyboard, theme reload, reduced-motion,
no-JS and 1440/1024x600/834/390 evidence under
`tests/.local/out/home-final/`. It works against dev and production; the React
hydration diagnostic is development-only.

`e2e/about.js` is the DEL-ABOUT-A/B/MEDIA-SCROLL-R1 complete route suite.
It covers the `/about` 200 response, metadata, one-h1 structure, the full section
order (hero → Inside Our Imagination → principles → Beyond the Ordinary →
philosophy → shared footer), the complete server-rendered copy, the five
canonical practice attributes from `studio.data.ts`, the three principles, the
five gallery projects from `lib/work.ts`, the philosophy statement and the
shared testimonial gate. Gallery checks cover one semantic link per project,
canonical destinations and cover URLs, intrinsic dimensions and native ratios,
one identifiable frame, always-visible captions, pointer hit-testing at the
centre and corners, keyboard reach and focus rings on all five links and the
Work destination, differential scroll drift on separate wrappers, ±3° pointer
tilt with restoration, and Back navigation/gallery-position restoration from a
real case study. It also covers light/dark surfaces and navbar transitions
(inherit → dark over the wine → inherit over the footer at a viewport where the
footer reaches the probe), 1440/1280x800/1024x768/1024x600/834/390/320/short-
landscape geometry, enlarged root text, reduced motion, no-JS content and zero
horizontal overflow.

When `public/about/hero/human-cat-desktop.mp4` exists the run automatically
becomes the **actual-film** verification of the R1 hero. The opening is
text-only: the suite asserts one concealed media plane, a visible opening type,
no poster/paw/hand at progress zero, one 1.5-viewport runway (100svh sticky stage
plus 50svh travel), one instruction, no caption, no local progress rail and no
dead control. It drives the runway to 10/25/50/75/85/100% and asserts the
presented frame is the mapped frame at each point (frame 0 until 24%, the final
frame from 85%), the opening type fully clears the gesture by 25%, the edge
reveal completes by 25%, the plane stays full-bleed across the viewport, the
stage stays sticky, and every seek stays inside the playable range. It then
verifies the final frame is held before release, the sticky composition releases
into the story, a reverse sweep presents earlier frames only and restores the
clean text-only opening at zero, a return from deep in the story reactivates the
corridor, a rapid direction change converges on the latest frame, a hidden
document holds its presented frame and resynchronises on visibility, and the
poster still matches decoded frame zero. The bypass anchor is asserted to be
visually hidden at rest, focus-visible on keyboard, and to keep its
`#inside-our-imagination` destination; a direct hash load lands under the
navbar and withholds the media source and request.
Static mode is asserted at 1024x600, tablet, phone and short landscape: no
runway, no instruction, no media source or request, and the connected still is
shown. Reduced motion, Save-Data and no-JS all render the complete static hero
with no dead control; no-JS reveals the connected still through the
`scripting: none` media query, and the anchor works natively. Failure is
exercised by aborting both media files; the connected still crossfades in on
scroll and no control appears. With no master present the suite falls back to
the optical-plate assertions (no video, no control, no media request).
`ABOUT_EXPECT_FILM=0` forces that absence mode; `ABOUT_EXPECT_FILM=1` forces
film mode. `ABOUT_EXPECT_TESTIMONIAL_FIXTURE=1` expects a development server: it
asserts the shared component's three labelled fixtures between the philosophy
and the footer. The default production run asserts no testimonial section, no
cards and a 0px reserved gap. `ABOUT_BASELINE_HEIGHT` records the document-height
delta from the previous 200svh checkpoint (default 6372; the R1 run records
-450). `ABOUT_DEV_HYDRATION=1` adds the four system/saved light/dark hydration
combinations and asserts zero mismatch and zero GSAP plugin warnings. `ABOUT_OUT`
selects the evidence folder below `tests/.local/out` (default `about-final`;
`about-scroll-r1` for this checkpoint). Evidence includes the results JSON,
text-only opening, 10/25/50/75/85/100% frames, reverse-to-zero, the release into
the story, light and dark compositions, every viewport, the reduced-motion and
no-JS presentations, navbar-visible and navbar-hidden progress-line captures,
and the primary acceptance recording `about-scroll-motion.webm` (text-only
opening → subjects emerge → full-width gesture → freeze → scroll up → clean
opening returns → scroll down → connection → story transition), encoded at the
measured capture rate rather than a fixed 24 fps.

`e2e/testimonials.js` is the DEL-04 / DEL-04.1 / DEL-04.2 Client Relationships &
Testimonials suite. It has two modes. `TT_EXPECT=fixtures` (development) drives
the clearly labelled development fixtures: the finalized homepage order and
section placement, the intro copy, the absence of the removed preview banner and
its reserved space, the 880–940px editorial card, the 60/40 copy/media split, the
deliberate next-card preview, previous/next boundaries, rapid-navigation
overwrite recovery, `Home`/`End`/arrow-key navigation, horizontal and vertical
touch swipes, light/dark surfaces, tablet, mobile, reduced motion, no-JS,
24px enlarged text, zero document overflow and the cinematic video lightbox
(transparent centered stage, authentic ratio, 82vw/78dvh desktop and 92vw mobile
fit, dark backdrop, floating close, GSAP thumbnail expansion and reverse,
lazy source, single player, scroll lock, Lenis stop, focus trap, Escape/close/
backdrop/rapid-close paths, focus return, reduced-motion direct open).
`TT_EXPECT=empty` (fresh production) asserts the section is
absent, no fixture or invented client copy is in the document and the finalized
order `hero > next-level > selected-work > studio > capabilities` is intact.
When `FFMPEG_PATH` is set the fixture mode also writes two short MP4s: the
section/carousel sequence and the lightbox open/play/close sequence.

`e2e/services-hero.js` is the DEL-SVC-A1 Creative Spectrum suite. It covers the
hero copy contract and one-h1 structure, the measured hero geometry at
1440×900, the static server sculpture and its 13 rings / 26 depth-split paths,
front/rear paint order, independent ring motion and monotonic phase, pointer
tilt and recovery, offscreen and hidden-tab suspension with phase continuity,
the menu's "Orbital sculpture motion" switch, repeated-navigation cleanup,
light/dark materials, reduced motion, no JavaScript, nine responsive widths,
enlarged text, short landscape, the six canonical destinations in chapter order,
LCP identity and an integrated 150-frame pacing sample. When `FFMPEG_PATH` is
set it also writes a 10s orbital motion clip and a 6s hero-into-chapter clip
under `tests/.local/out/services-hero/`.

`e2e/services-chapters.js` is the DEL-SVC-A2/A3 / A4.1 editorial chapter suite.
It covers the seven-chapter order and published copy, the source-evidenced
publication boundary (16 rendered capabilities, 30 pending records absent from
the raw HTML), stable chapter anchors and direct hash entry with navbar
clearance, the H2/H3 outline, the six canonical destinations plus the
unknown-slug 404, artwork side alternation, 4:5 ratios and approved sources,
measured desktop geometry, artwork-led chapter heights, the capability
disclosure (mouse, Enter/Escape, rapid input, one open row per chapter,
`aria-expanded`/`aria-controls`/`inert`), artwork hover scale and bounded pointer
tilt with recovery and a stationary frame, the staged entrance and keyboard-focus
reveal, light/dark counterparts, nine responsive widths, enlarged text, short
landscape, reduced motion, no JavaScript with a complete static disclosure list,
print exposure with all published descriptions and loaded artwork, scroll frame
pacing and optional evidence under `tests/.local/out/services-chapters/`.

`e2e/services-process.js` is the DEL-SVC-A4.1 How We Create suite. It covers the
section order and approved copy, five stages and five original illustrations,
the SVG thread (muted track plus a `pathLength` coral progression), forward and
reverse scrub states, manual selection ownership (retained within a stage and
released at a different stage boundary), rapid selection recovery, keyboard
tabs, light/dark counterparts, desktop/tablet/mobile, enlarged text, short
landscape, reduced motion, no JavaScript, print, lifecycle cleanup, unscoped
horizontal overflow, representative frame pacing and optional evidence under
`tests/.local/out/services-process/`.

`e2e/services-proof.js` is the DEL-SVC-A4.2 Expertise in Action suite. It covers
the section order after the Creative Thread and before the footer, the approved
copy, the three canonical projects and their evidence-based associations, one
semantic `/work/[slug]` link per card, no nested interactive element and no
numeric or unsupported marketing claim in the visible copy, the canonical cover
URLs and revision, native (uncropped) artwork, the 40/28/28 asymmetric geometry
with a measured section height, the scoped entrance and focus reveal, hover and
recovery, keyboard focus, route resolution, light/dark, nine responsive widths,
a touch tap, enlarged text, reduced motion, no JavaScript, print, lifecycle
cleanup, representative frame pacing and optional evidence under
`tests/.local/out/services-proof/`.

`e2e/services-testimonials.js` is the DEL-SVC-A4.3 integration suite. It has
three modes. `ST_EXPECT=fixtures` (development) proves the `/services` order
`hero > chapters > process > proof > testimonials`, the exact intro copy, the
approved three-record fixture set and its per-panel markers, the same collection
on `/` and `/services`, the unchanged homepage order, card/section geometry, the
shared carousel (boundaries, rapid overwrite, keyboard, wheel and touch
isolation), the shared cinematic lightbox (thumbnail expansion, centered
authentic-ratio player, scroll/Lenis lock, focus trap, playback, Escape/close/
backdrop/rapid paths, route-unmount cleanup, homepage reopen), the reported
custom-cursor stacking, the unchanged process tabs and proof section, light/dark,
tablet, mobile, enlarged text, reduced motion, no JavaScript, zero overflow and
optional evidence. `ST_EXPECT=single` runs against a development server started
with `TT_FIXTURE_COUNT=1`: one card, no carousel controls, no multi-item progress,
a non-focusable track and the same lightbox. The repository's normal dev server
cannot host a second instance, so this check needs a separate source copy (or a
stopped dev server); it never changes the production collection. `ST_EXPECT=empty`
(fresh production)
asserts both routes publish no section, no fixture string, the page height is
10868px and Expertise in Action meets the FAQ with the FAQ meeting the footer
and no reserved gap. Public testimonial publication is BLOCKED until the owner
supplies approved records.

`e2e/services-faq.js` is the DEL-SVC-A4.4 FAQ suite. `FAQ_EXPECT=fixtures`
(development) proves the final order `hero > chapters > process > proof >
testimonials > faq`, the exact approved copy, the three published records and
their numbered rows, the absence of the four pending questions and their owner
notes from the public HTML, the initial first-question-open state,
one-at-a-time switching, close-on-second-press, rapid and interrupted recovery,
natural answer height, stationary question, focus restoration, Enter/Space and
Tab order, the `/work` destination, light/dark, 1440/834/390 layouts, 24px and
32px root text, short landscape, reduced motion, no JavaScript, print exposure,
lifecycle cleanup, frame pacing and optional evidence. `FAQ_EXPECT=empty`
(fresh production) proves Expertise in Action meets the FAQ with no gap when
testimonials publish nothing, FAQ meets the footer, the page is 10868px, no
pending record is present, and the section height stays inside 650-850px.

Recommended first runs after a fresh checkout:

| Script | Runtime | Why |
|---|---|---|
| `e2e/hero-entrance.js` | ~30 s | Proves the loader, base URL and headline selectors. |
| `e2e/project-aperture.js` | ~4 min | DEL-00.3C tracking/width match, opposing entrance, measured capsule aperture, one persistent video playing through expansion and reverse, deferred source/poster, caption, lens, pause, sticky release, asset hash, themes, reduced/no-JS/touch and overflow. |
| `e2e/selected-work.js` | ~7 min | DEL-01A circular Zero reveal and contract, scrubbed whole-card movement, asymmetric placement, descriptions/tags, hover/focus, light/dark surfaces, tablet/mobile, reduced/no-JS, all project routes and hero/aperture preservation; DEL-01B six-project perspective structure and recovery; DEL-01C canonical cover URLs/ratios; DEL-01D.2 theme-following Work archive, local feature/pair sequence, full-width cinematic features, hover zoom, editorial closing and removed hero link. |
| `e2e/project-case-studies.js` | ~6 min | DEL-02 all 13 case studies: shared architecture and conditional content, complete cover framing, sticky rail and release, palette provenance/copy, Dipakkhik typography, canonical Next Project, themes, 1920/1024/834/390, reduced/no-JS and 404. |
| `e2e/studio-sculpture.js` | ~6 min | DEL-STUDIO-B.1 homepage section: sticky stage and 170svh runway, sculpture-only and type-only intros, delayed central card stack, intermediate spread, final gaps, reverse scroll, natural release, sculpture motion, pointer, live theme switch while paused, menu pause, context loss/restore, static fallback, no-WebGL, reduced/no-JS, enlarged text, tablet/mobile, overflow, retired lab routes and integrated frame pacing. |
| `e2e/capabilities.js` | ~6 min | DEL-03 / DEL-03A six-card capabilities section: placement/order, owner artwork/WebP, 3/2/1 grid, perspective flip, hover reversal, stationary service link, separate disclosure, six service routes, Services index, 404, Browser Back, reverse copy, themes, reduced/no-JS, enlarged text, overflow and an optional 9.4s MP4. |
| `e2e/testimonials.js` | ~4 min | DEL-04 / DEL-04.1 / DEL-04.2 testimonial carousel: finalized order, fixture-gated content, card geometry, next-card preview, previous/next boundaries, rapid recovery, keyboard, touch swipes, responsive, light/dark, reduced/no-JS, enlarged text, the cinematic centered lightbox (transparent stage, authentic ratio, thumbnail expansion, reverse close, floating close, backdrop dismissal, single player, playback stop, focus and scroll lifecycle) and the production publication gate. |
| `e2e/services-hero.js` | ~3 min | DEL-SVC-A1 Services hero: copy contract, measured geometry, static sculpture and depth split, independent rotation and monotonic phase, pointer tilt/recovery, offscreen and hidden-tab suspension, menu pause with phase continuity, navigation cleanup, light/dark, reduced/no-JS, nine widths, enlarged text, short landscape, chapter destinations, LCP and frame pacing (plus two optional MP4s). |
| `e2e/services-chapters.js` | ~6 min | DEL-SVC-A2/A3 / A4.1 / A5 seven editorial chapters: order and copy, publication boundary, anchors, H2/H3 outline, canonical destinations and 404, artwork side/ratio/source, measured geometry, capability disclosure and keyboard/rapid input, artwork tilt and recovery, entrance and focus reveal, themes, nine widths, enlarged text, short landscape, reduced/no-JS, print exposure, frame pacing and optional visual evidence. A5 adds the compact Mobile Applications band (no repeated cover, 279.9px at 1440). |
| `e2e/services-process.js` | ~4 min | DEL-SVC-A4.1 How We Create: order/copy, five stages and illustrations, SVG thread, forward/reverse scrub, manual ownership and release, rapid selection, keyboard, themes, desktop/tablet/mobile, enlarged text, short landscape, reduced/no-JS, print, lifecycle cleanup, frame pacing and optional evidence. A5 updates the eyebrow to "Our creative approach". |
| `e2e/services-proof.js` | ~5 min | DEL-SVC-A4.2 Expertise in Action: order/copy, canonical project identity and artwork revision, evidence-based associations, one link per card, no unsupported claims, 40/28/28 geometry and section height, entrance/focus reveal, hover recovery, keyboard, destinations, themes, nine widths, touch tap, enlarged text, reduced/no-JS, print, lifecycle cleanup, frame pacing and optional evidence. |
| `e2e/services-testimonials.js` | ~5 min | DEL-SVC-A4.3 / A5 Services testimonial integration: order and exact copy, shared collection with `/`, fixture isolation, three/single/zero presentations, carousel boundaries/rapid/keyboard/wheel/touch, cinematic lightbox lifecycle on both routes, synchronized caption track metadata/cues/mute behaviour, cursor stacking probe, unchanged process/proof neighbours, themes, tablet/mobile, enlarged/reduced/no-JS, production absence at 10868px, and optional evidence. |
| `e2e/services-faq.js` | ~5 min | DEL-SVC-A4.4 / A5 Curiosity Is Welcome FAQ: final order and approved copy, three published / four pending records, first-open state, one-at-a-time and rapid disclosure, natural height, 24px link target, keyboard/touch/focus, `/work` destination, themes, tablet/mobile, 24/32px text, short landscape, reduced/no-JS/print, lifecycle, frame pacing and production adjacency. |
| `e2e/services-final.js` | ~12 min | DEL-SVC-A5 complete-route integration: light/dark overviews and seams, compact Mobile band, ten-viewport responsive matrix, enlarged text, theme changes during live capability/process/FAQ state, six routes/seven anchors/footer destinations/404, structure/focus/contrast/targets, Accessibility tree names, reduced/no-JS/print and Back restoration. |
| `e2e/services-final-performance.js` | ~4 min | DEL-SVC-A5 performance and lifecycle: cold/warm artwork loading, orbit-only, scripted route scroll, FAQ disclosure, development testimonial modal, long tasks and route/dialog lifecycle; JavaScript frame timing only. |
| `e2e/services-final-recording.js` | ~4 min | DEL-SVC-A5 13.6s fixture / 11.7s production MP4s at 1440x900/15fps: hero, compact Mobile band, capability disclosure, Creative Thread, proof hover, testimonial dialog (fixtures), FAQ disclosures and footer. |
| `e2e/navbar-visibility.js` | ~3 min | Intelligent navbar: top visibility, 80px threshold, sustained hide, upward reveal, stop stability, 8px jitter tolerance, rapid reversal, menu/focus/route exceptions, the independent fixed progress line while the navbar is hidden, the Work surface in both themes, Homepage/About/Services/Work/case-study route coverage, reduced/no-JS and real mobile touch swipes. |
| `e2e/hero-architecture-regression.js` | ~2 min | Mode crossing, restoration, WebGL, no-JS, reduced motion. |
| `accessibility/hero-enlarged-text.js` | ~2 min | Enlarged-text overflow/clearance matrix. |
| `e2e/hero-responsive-matrix.js` | ~15 min | Full matrix; use only for a consolidated QA pass. |

## Portability limitations

- Authored and last run on Windows with Chromium 1255. Anything browser-specific
  (frame timing, `readPixels`, `100svh`, view transitions) may differ on another
  engine; cross-browser coverage is deferred.
- The scripts depend on hero `data-*` hooks and `window.__heroStory` /
  `window.__heroLenis` / `window.__heroCorridor` accessors, plus the Work
  `[data-work-card]` / `[data-work-frame]` / `[data-work-image]` hooks, the
  case-study `[data-case-*]` hooks, the studio `[data-studio]`,
  `[data-studio-motion]`, `[data-studio-card]`, `[data-studio-progress]` and
  `[data-sculpture-pane]` hooks, the capabilities `[data-cap-*]` contract, the
  testimonials `[data-testimonials]` / `[data-tt-*]` contract and the
  navbar `[data-nav-progress]` / `[data-surface]` contract. Renaming those hooks
  breaks the scripts — update the selectors with the component.
- `hero-responsive-matrix.js` writes ~170 screenshots; it needs disk space and
  several minutes.
- Some scripts assume enhanced desktop (`>=1024px`, pointer) and report zero
  canvas on static bands by design.
- Fractional CSS viewports cannot be driven: Chromium rounds an iframe viewport
  to whole pixels (767.5 → 768, 1023.5 → 1024). Fractional band edges are covered
  by construction, not by a driven test.
- Actual browser page zoom is not driven; root-font injection is the
  zoom-equivalent and is labelled as such in the register.

## Artefacts

Generated output is git-ignored (`/playwright-report/`, `/test-results/`,
`tests/.local/`). The HERO-06C.2 capture sets remain in the original temporary
directory until the owner deletes them:

- `%LOCALAPPDATA%/Temp/opencode/hero-06c2-baseline/` — 73 before files
- `%LOCALAPPDATA%/Temp/opencode/hero-06c2-candidates/` — 36 headline candidates
- `%LOCALAPPDATA%/Temp/opencode/hero-06c2-final/` — 167 matrix files
- `%LOCALAPPDATA%/Temp/opencode/hero-06c2-final-verified/` — 26 final-build files
- `%LOCALAPPDATA%/Temp/opencode/hero-06c2-peek/` — 16 peek comparisons

DEL-02 artefacts under `tests/.local/out/`:

- `del02/` — Right Sight, Zero, Project WE and Dipakkhik top/full captures,
  sticky rail, copied palette, light/dark, 1920/1024/834/390 and mobile Style
  Guide screenshots, plus `report.json`.
- `case-study/case-study.mp4` — 14.6s, 1440×900, 15fps walkthrough.

DEL-STUDIO-A artefacts under `tests/.local/out/` (historical prototype review):

- `studio-a/` - Canvas and WebGL light/dark, side-by-side compare, static
  fallback, mobile, reduced-motion and no-WebGL captures, the full lab page and
  `report.json`.
- `studio-a/studio.mp4` - 8.1s, 720×720, 15fps WebGL motion/pointer study.
- `studio-prod/studio-a/report.json` - production `labStatus: 404` check.

DEL-STUDIO-B artefacts under `tests/.local/out/` (current homepage section):

- `studio-b/` - the production run: light sculpture-only/typography/stacked/intermediate/final,
  dark final, mobile, tablet, reduced-motion, enlarged-text, no-JS, fallback and
  the integrated performance report.
- `studio-b/studio.mp4` - 15.5s, 1440×900, 15fps complete forward and reverse section walkthrough
  from the production build.
- `studio-b/cards-closeup.png` - the five expanded cards with their internal
  divider, heading and description-start lines aligned.
- `studio-b2/` - the DEL-STUDIO-B.2 before/after comparison: `before-*` and
  `after-*` final desktop and card close-ups, dark final, mobile and tablet,
  plus `alignment.json`.
- `studio-b-dev/` - the development run, including the context-loss/restoration
  check and the dev-only renderer metrics.

DEL-03 artefacts under `tests/.local/out/` (current homepage section):

- `capabilities/` - the production run: desktop light/dark front grids, the
  Brand Design reverse face, the representative mid-flip frame, tablet, mobile,
  mobile reverse, reduced motion, no-JS, 32px desktop and 40px mobile enlarged
  text, and `report.json`.
- `capabilities/capabilities.mp4` - 9.4s, 1440×900, 15fps: section entrance,
  staggered card arrival, Brand Design hover and flip back, Digital Marketing,
  alternating neighbours, Web & App Development and the natural exit into Next
  Level Projects.
- `capabilities-dev/` - the development run used for the DEL-03 checks.

DEL-03A artefacts under `tests/.local/out/` (current homepage section and routes):

- `capabilities-del03a/` - the production run: light/dark grids, the Brand
  Design front with the service link and hidden/visible disclosure, reverse
  faces, mid-flip, tablet, mobile front/reverse, reduced motion, no-JS, enlarged
  text, `services-index.png`, `service-brand-design.png`,
  `service-brand-design-dark.png`, `service-not-found.png` and `report.json`.
  This is the current evidence set.
- `capabilities-del03a/capabilities.mp4` - 9.4s, 1440×900, 15fps: the same
  entrance, hover, reversal and natural-exit walkthrough as DEL-03.
DEL-04 artefacts under `tests/.local/out/` (development fixtures; the public
production section is intentionally absent until approved content exists):

- `testimonials/` - `desktop-light.png`, `desktop-dark.png`,
  `desktop-position-2.png`, `carousel-mid.png`, `carousel-final.png`,
  `cards-closeup.png`, `tablet.png`, `mobile.png`, `mobile-cards.png`,
  `reduced.png`, `nojs.png`, `enlarged.png`, `video-dialog.png`,
  `video-dialog-opening.png`, `video-dialog-mobile.png`,
  `video-dialog-dark.png`, `video-dialog-reduced.png` and `report.json`. Every
  image keeps the per-panel "Fixture" badges; DEL-04.1 removed the section-level
  preview banner.
- `testimonials/testimonials.mp4` - 4.8s, 1440x900, 15fps: the section
  entrance, first-to-second navigation, second-to-third navigation and the
  return step.
- `testimonials/testimonials-lightbox.mp4` - 3.7s, 1440x900, 15fps: thumbnail
  activation, the cinematic expansion, playback and the closing reversal.
- `testimonials/public-handoff.png` - the fresh production handoff from
  Capabilities to the shared footer, proving the unapproved section is absent.
- `testimonials-public/` - the fresh-production `TT_EXPECT=empty` run:
  `report.json` with `present: false`, the finalized order and zero failures,
  plus its own `public-handoff.png`.

DEL-SVC-A1 artefacts under `tests/.local/out/services-hero/`:

- `desktop-dark.png`, `desktop-light.png` - the 1440x900 hero in both themes.
- `pointer-tilt.png` - the sculpture responding to a pointer in the upper-right
  of its pane (captured before the recovery check).
- `menu-motion-switch.png` - the navigation overlay with "Orbit motion paused".
- `reduced-motion.png`, `no-javascript.png` - the complete static sculpture and
  fully visible copy.
- `tablet.png`, `mobile.png`, `enlarged-text.png`, `short-landscape.png`.
- `services-orbit.mp4` - 10s, 1440x900, 10fps: continuous rotation with the
  independent ring periods.
- `services-hero-chapters.mp4` - 6s, 1440x900, 10fps: the hero entrance and the
  scroll into the first chapter.
- `report.json` - geometry, LCP identity, suspension windows, pause/resume
  phase, responsive matrix and frame pacing.

DEL-SVC-A2/A3 artefacts under `tests/.local/out/services-chapters/`:

- `overview-dark.png`, `overview-light.png` - the complete Services page in both
  themes, captured with reduced motion so every chapter is visible in one shot.
- `chapter-brand-design.png`, `chapter-ui-ux-design.png`,
  `chapter-web-development.png`, `chapter-mobile-applications.png`,
  `chapter-saas-design.png`, `chapter-digital-marketing.png`,
  `chapter-video-motion.png` - one desktop capture per chapter.
- `capability-hover.png`, `capability-open.png` - the coral row feedback and an
  expanded capability description.
- `tablet.png`, `tablet-chapter.png`, `mobile.png`, `mobile-chapter.png`,
  `enlarged-text.png`, `short-landscape.png`.
- `no-javascript.png`, `reduced-motion.png`, `print-chapters.png`.
- `desktop-dark.png` - the hero and first chapter at 1440x900.
- `services-chapters.mp4` - 8.2s, 1440x900, 10fps: the preserved hero, the
  transition into Brand Design, the alternating chapters and a capability
  expansion.
- `report.json` - chapter copy/order, publication boundary, anchors, geometry,
  disclosure, entrance, print, responsive matrix, no-JS/reduced state and frame
  pacing.

DEL-SVC-A4.1 artefacts under `tests/.local/out/services-process/`:

- `overview-dark.png`, `overview-light.png` - the section in both themes with the
  stage information visible.
- `stage-01-discover.png` to `stage-05-deliver.png` - the five active stage
  states.
- `thread-progress.png` - the intermediate coral thread and stage state.
- `manual-selection.png` - a manual stage selection.
- `tablet.png`, `mobile.png`, `enlarged-text.png`, `short-landscape.png`.
- `reduced-motion.png`, `no-javascript.png`, `print.png`, `structure.png`.
- `services-process.mp4` - 6.7s, 1440x900, 10fps: Video & Motion into the
  Creative Thread, forward and reverse progression, a manual selection and the
  natural footer transition.
- `report.json` - section contract, scroll/manual/rapid/keyboard states,
  themes, responsive matrix, reduced/no-JS/print, lifecycle, geometry and frame
  pacing.

DEL-SVC-A4.2 artefacts under `tests/.local/out/services-proof/`:

- `desktop-light.png`, `desktop-dark.png` - the section in both themes at
  1440x1050, captured after the entrance has completed.
- `hover.png` - the dominant card hovered: 1.04 artwork scale, coral name and
  shifted arrow with a stationary frame and caption.
- `keyboard-focus.png` - the last project link reached by Shift+Tab from the
  closing link, with its focus-visible ring.
- `tablet.png`, `mobile.png` - the 834px lead-plus-aside layout and the 390px
  single column.
- `reduced-motion.png`, `no-javascript.png` - the complete static section.
- `services-proof.mp4` - 5.9s, 1440x900, 10fps: the Creative Thread, the
  transition into Expertise in Action, a hover and the natural footer.
- `report.json` - section contract, canonicity and claim checks, artwork
  revision, geometry, entrance/focus, hover, keyboard, routes, themes, nine
  widths, touch, enlarged text, reduced/no-JS/print, lifecycle and frame pacing.
- The production suite also refreshed `../services-process/` and
  `../services-chapters/` on the same build.

DEL-SVC-A4.3 artefacts under `tests/.local/out/services-testimonials/`
(development fixtures, clearly labelled; public production is absent):

- `services-light.png`, `services-dark.png` - the Services testimonial section at
  1440x900 in both themes, after the entrance; every media panel keeps its
  "Fixture" badge.
- `mobile-carousel.png`, `tablet.png`, `enlarged.png` - the responsive
  presentations; the mobile card stacks copy above media.
- `video-dialog.png` - the centered desktop cinematic lightbox;
  `video-dialog-opening.png` - the intermediate thumbnail expansion (poster still
  in flight, player not yet revealed); `video-dialog-mobile.png` - the 390px
  viewport-safe player with the close control inside the safe area.
- `cursor-dialog.png` - the dialog with the pointer over the backdrop. Playwright
  screenshots do not include the OS pointer; the stacking evidence is in
  `report.json → cursor` (0 custom-cursor nodes, `:modal` top layer, only dialog
  nodes at every probed point).
- `reduced-motion.png`, `no-javascript.png` - complete static presentations.
- `services-testimonials.mp4` - 5.7s, 1440x900, 15fps: Expertise in Action into
  the testimonial section, the cinematic opening, native playback, the reverse
  close and the natural footer.
- `report.json` - placement, copy, shared collection, carousel, lightbox and
  route-unmount lifecycle, cursor probe, process/proof neighbours, themes,
  responsive, reduced/no-JS, production height and recording metadata.
- `single-record-harness.png`, `single-report.json` - the `TT_FIXTURE_COUNT=1`
  harness: one labelled card, no carousel controls or progress.
- `production-absent.png`, `public-report.json` - the fresh production run:
  Expertise in Action meeting the FAQ, no testimonial section, no reserved
  space and the 10868px page height.

DEL-SVC-A4.4 artefacts under `tests/.local/out/services-faq/`:

- `desktop-light.png`, `desktop-dark.png` - the FAQ at 1440x900 in both themes
  with the first question open.
- `alternative-open.png`, `all-collapsed.png` - the second question expanded and
  the all-collapsed resting state.
- `keyboard-focus.png` - the focus-visible ring on the second summary, reached
  with Shift+Tab.
- `tablet.png`, `mobile.png` - the 834px stacked layout (artwork omitted) and the
  390px single-column layout.
- `enlarged.png` - 24px root text with the answer, question and indicator intact.
- `reduced-motion.png`, `no-javascript.png` - reduced motion and native
  disclosure; the no-JS capture shows the first and second answers open with the
  coral indicators, because native disclosure allows multiple rows.
- `print.png` - all three answers forced open, controls hidden, light surface.
- `dev-transition.png` - the testimonial-to-FAQ seam in development.
- `production-transition.png`, `public-report.json` - the fresh production seam:
  Expertise in Action meets the FAQ at 9208.4px, the FAQ meets the footer at
  10040.4px, page 10868px, no testimonials and no pending records.
- `services-faq.mp4` - 5.9s, 1440x900, 15fps: the testimonial/FAQ seam, a switch
  between two answers, a close, and the natural footer handoff.
- `report.json` - order, copy, published/pending boundary, disclosure and rapid
  recovery, focus, destinations, themes, responsive, enlarged/short-landscape,
  reduced/no-JS/print, lifecycle, geometry and frame pacing.

DEL-SVC-A5 artefacts under `tests/.local/out/services-final/`:

- `overview-light.png`, `overview-dark.png` - the complete production route after
  every section has been traversed; `overview-*-fixtures.png` keep the development
  testimonial section.
- `viewport-top-light.png`, `viewport-top-dark.png` - the un-staged opening
  viewport.
- `chapter-<id>-<theme>.png` - all seven chapters in both themes, including the
  compact `chapter-mobile-applications-*` band.
- `before-mobile-chapter-*.png`, `before-mobile-viewport.png`,
  `before-mobile-audit.json` - the pre-A5 993px Mobile chapter, repeated Web
  cover and its audit geometry, for the before/after comparison.
- `before-sparse-ui-ux-light.png`, `before-sparse-web-light.png` - the pre-A5
  one-row chapters; the after images in `chapter-*-light.png` are visually
  unchanged, confirming the sparse chapters were inspected rather than altered.
- `seam-<a>-<b>-<theme>.png` - every section boundary at 1440x900, including the
  proof/testimonial/FAQ chain in development and proof/FAQ in production.
- `section-process-*`, `section-proof-*`, `section-testimonials-*`,
  `section-faq-*` - the non-chapter sections.
- `overview-1920/1440/1024-short/834/390/320/landscape/text-24/text-32.png` and
  `compact-*.png` - the responsive matrix and the compact band at the tightest
  widths.
- `theme-mid-interaction-dark.png`, `theme-dark-chapter.png` - the real theme
  toggle with an expanded capability, an active process stage and an open FAQ.
- `reduced-motion.png`, `no-javascript.png`, `print.png` - progressive
  enhancement and print with loaded artwork.
- `services-final.mp4` - 13.6s fixture recording; `services-final-public.mp4` -
  11.7s production recording without testimonials.
- `performance.json`, `performance-dev.json` - cold/warm loading, orbit, route,
  FAQ, modal, long-task and lifecycle measurements.
- `report.json` - light/dark geometry, responsive matrix, theme states,
  navigation/destinations, accessibility, reduced/no-JS/print.

The caption policy has a separate isolated harness in `tests/.local/` (git-ignored):
`node tests/.local/caption-policy-check.mjs` runs 13 checks against the pure policy
and the server file validator using a temporary fake `public/`, so no caption or
transcript asset is committed.
