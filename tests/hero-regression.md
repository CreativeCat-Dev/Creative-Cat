# Hero regression register - 70 hero cases + 198 delivery cases

Last reconciled: 2026-12-03 (DEL-SVC-A5, delivery sprint).

The owner-supplied 70-case handoff register was **not present** in the workspace,
`%LOCALAPPDATA%/Temp/opencode/`, Desktop, Downloads or Documents. This register
was therefore reconstructed from the preserved scripts, the checkpoint reports in
`context/10_PROGRESS.md`, and the decisions in `context/09_DECISIONS.md`, and
reconciled to 70 cases. It is a reconstruction, not a transcription of the
handoff.

## Status legend

| Code | Meaning |
|---|---|
| **V** | Currently verified — last run against the HERO-06C.2 production build on 2026-11-25. |
| **H** | Historically passed — verified at an earlier checkpoint, not re-run for HERO-06C.2. |
| **D** | Deferred — deliberately postponed to the consolidated QA pass. |
| **N** | Not yet tested. |
| **F** | Failed. |

Historical results are **not** verification of the current build. Only **V** rows
are.

Two IDs are intentionally retired from the original numbering: **GL-04** (no
WebGL on static bands) is covered by CAT-06 and GL-07, and **AD-05** (shell
unaffected by copy centring) is covered by RS-08/RS-09. The table below is still
70 live cases.

After the HERO-06C.2 matrix run, the only further production change was a
documentation comment in `app/globals.css`; the production build was rebuilt and
26 representative screenshots were recaptured from it. A comment cannot change
computed style, but the full matrix itself was not re-run after that edit — that
is stated here rather than glossed over.

## A. Cat assets and chroma key (6)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| CAT-01 | Canonical Cat V2 master, start poster and settled poster hashes unchanged | SHA-256: video `3a98e911…6588a`, start `fa747dae…b648`, settled `42a6b4f1…d79` (2026-11-25) | V |
| CAT-02 | Start/settled poster renders on the static and no-JS hero | `e2e/hero-responsive-matrix.js` no-JS captures; `e2e/hero-cat-chromakey.js` | V |
| CAT-03 | Poster remains visible when the enhanced canvas is unavailable | `e2e/hero-architecture-regression.js` (WebGL loss) | V |
| CAT-04 | Chroma-key/matte edge quality against both themes | `e2e/hero-cat-chromakey.js`, `e2e/hero-cat-silhouette.js` (last deep check HERO-06B.3A) | H |
| CAT-05 | Cat scale and centre preserved across phone/tablet/desktop | `e2e/hero-responsive-matrix.js`, `e2e/hero-cat-silhouette.js` | V |
| CAT-06 | No live video and no canvas below 1024px | `e2e/hero-responsive-matrix.js`: 0 canvas / 0 video at 280–767 | V |

## B. WebGL lifecycle and fallback (6)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| GL-01 | Enhanced mode creates exactly one hero canvas | `e2e/hero-architecture-regression.js`: 1024×600 baseline canvas 1 | V |
| GL-02 | Context loss replaces the canvas with the settled poster | same: loss state poster, 0 canvas | V |
| GL-03 | Context restore returns the live cat (frame 104) | same: restored live, frame 104 | V |
| GL-05 | Listener/observer add/remove accounting across mode and route changes | `e2e/hero-listener-hygiene.js` | V |
| GL-06 | Shader, scrubber, `CAT_SOURCE`, `CAT_BEATS` and corridor geometry unchanged by the hero work | source diff + asset hashes | V |
| GL-07 | Reduced motion and no-JS never start a live WebGL hero | `e2e/hero-architecture-regression.js` reduced/no-JS captures | V |

## C. Scroll choreography (6)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| SC-01 | Enhanced wrapper budget is 500svh | `e2e/hero-architecture-regression.js`: wrapper 3000 at 600px stage | V |
| SC-02 | Exactly one hero ScrollTrigger in enhanced mode | same: `triggers: 1` | V |
| SC-03 | Zero hero ScrollTriggers in static mode (phone, tablet, static desktop) | same + matrix: `triggers: 0` | V |
| SC-04 | Stage pins and releases so the story ends while still stuck | HERO-06B.2A/06B.3 regression evidence; re-run with `e2e/hero-architecture-regression.js` | H |
| SC-05 | Exactly one root Lenis instance | same: `lenis: 1` on every viewport | V |
| SC-06 | Reading-position correction restores saved y after resize | `e2e/hero-cases-abc.js`: compatible restores 0 / 1200 / 2400, zero corrective calls | V |

## D. Project corridor and cards (7)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| CO-01 | Every card is 4:5 and bottom-aligned in its track | `e2e/hero-responsive-matrix.js` card rects | V |
| CO-02 | Canonical 13-project order; `lib/work.ts` unchanged | `01 / 13` counter + source unchanged | V |
| CO-03 | Counter synchronises with story progress | `e2e/hero-architecture-regression.js`: 07 / 13 at y1200 | V |
| CO-04 | No project links or temporary destinations exist yet | matrix: `projectLinks: 0`; source scan | V |
| CO-05 | `cover` / `contain` fit policy and assets unchanged | `lib/work.ts` + `hero-card.tsx` unchanged; fit matrix | V |
| CO-06 | Phone peek is 18%, tablet 26%, desktop geometry untouched | `responsive/hero-card-peek.js`, matrix track data | V |
| CO-07 | Cat occludes only the cards' inner edges, never the GDRI wordmark | `responsive/hero-artwork-occlusion.js`: clear margin 17.65 / 25.32 / 168.84px | V |

## E. Metadata and composition (5)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| MT-01 | "Featured Work" label present and legible | matrix captures; geometry at 24–296 on phones | V |
| MT-02 | `01 / 13` counter present in static layouts | matrix `metaRow` | V |
| MT-03 | Bottom editorial rule present and unbroken | matrix `rule` | V |
| MT-04 | Footer "13 Projects" label and footer layout | HERO-06B.3A shell evidence (footer not re-run in 06C.2) | H |
| MT-05 | Mobile metadata sits on the content gutter, not the desktop rule | matrix `featuredMeta` at 24–296 / 24–456 | V |

## F. Project interaction and eligibility (5)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| IN-01 | Card artwork hover push-in (desktop) | HERO-06B.3 visual evidence; no re-run | H |
| IN-02 | Focus-visible card scrim | HERO-06B.3 visual evidence; no re-run | H |
| IN-03 | Touch layout has no hover dependency; both CTAs visible at 280–767 | matrix touch captures | V |
| IN-04 | Enhanced story eligibility requires a large enough viewport/pointer | `e2e/hero-content-fit.js` + font-size matrix | V |
| IN-05 | Theme toggle and view-transition wipe still work | HERO-06A/shell evidence; no re-run in 06C.2 | H |

## G. Navigation, menu and shell (6)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| NV-01 | Healthy Work navigation returns to saved hero position | `e2e/hero-architecture-regression.js`: y1200, 07 / 13 | V |
| NV-02 | Resize while the page is hidden restores correctly | same: hidden-resize return | V |
| NV-03 | Menu overlay keyboard order and focus trap | HERO-06A shell verification | H |
| NV-04 | Mobile menu open/close and body scroll lock | HERO-06A shell verification | H |
| NV-05 | Scrolled navbar legibility over the hero | Deferred NF-3 item, still open | H |
| NV-06 | Footer composition and motion | HERO-06B.3A footer evidence | H |

## H. Adaptive responsive eligibility (5)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| AD-01 | Eligibility at 1024×600 with 20px root | `e2e/hero-content-fit.js`, `e2e/hero-cases-abc.js` | V |
| AD-02 | Root-font matrix: enhanced vs static thresholds | `e2e/hero-cases-abc.js`: 1440@20 enhanced, @24/@32 static; 1024×600@20 static; 1024×768@20 enhanced | V |
| AD-03 | Content-fit required height and nav gap values are stable | `e2e/hero-content-fit.js`: 753.46875/38.03, 844.96875/17.03, 1074.46875, 679.0625/11.00, 759.921875/38.01 | V |
| AD-04 | Static desktop fallback is complete | `e2e/hero-static-fallback.js` | V |
| AD-06 | Mode crossings 767↔768 and 1023↔1024 with no overflow or console error | `responsive/hero-mode-crossover.js` | V |

## I. Responsive layout (10)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| RS-01 | Phone copy group centred on the viewport axis | matrix: centre delta 0 at every phone width | V |
| RS-02 | Two-line compact headline at ≥375px, three-line below 375px | matrix line widths; `responsive/hero-headline-candidates.js` | V |
| RS-03 | Body keeps the 34ch measure and is centred | matrix `bodyStyle` + line widths | V |
| RS-04 | CTAs stack below 540px, one row at 540–767.98px | matrix `ctaGroup.dir` | V |
| RS-05 | Both CTAs are at least 44px tall | matrix 46 / 44 at 16px root | V |
| RS-06 | CTA-to-highest-artwork clearance is at least 16px | matrix: 16.00 where cards bleed; 29–79px elsewhere | V |
| RS-07 | Zero horizontal overflow and zero footer overlap on all tested sizes | matrix `overflowX` / `overlapFooter` | V |
| RS-08 | Tablet band geometry identical to HERO-06C.1 | 8-viewport rect comparison + 4 in matrix | V |
| RS-09 | Desktop geometry identical to HERO-06C.1 / HERO-06B.3A | 7-viewport rect comparison | V |
| RS-10 | Landscape phones grow the document and scroll naturally | matrix 568×320/667×375/720×360/767×430 | V |

## J. Accessibility (8)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| AX-01 | Exactly one `h1` at every width | AX snapshot: `heading "Ideas into brands that move." [level=1]` | V |
| AX-02 | Accessible name is exactly "Ideas into brands that move." | same, all sizes | V |
| AX-03 | Exactly two hero CTA focusables | keyboard probe at 375 and 834 | V |
| AX-04 | Keyboard order is primary then secondary | keyboard probe: nav → Start a project → View selected work | V |
| AX-05 | Both hero CTAs show a visible focus ring | keyboard probe `box-shadow` | V |
| AX-06 | Reduced motion renders the finished hero immediately | matrix reduced-motion captures | V |
| AX-07 | No-JS renders a readable static hero | matrix no-JS captures | V |
| AX-08 | 200% text enlargement has no overflow, clipping or footer overlap | `accessibility/hero-enlarged-text.js` | V |

## K. Performance (3)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| PF-01 | Frame pacing stays under 33.4ms (desktop traversal) | `performance/hero-frame-pacing.js`: 16.7 median / 16.8 p95 / 33.2 max, 0 long frames | V |
| PF-02 | CLS for cases A/B/C | `e2e/hero-cases-abc.js`: 0 / 0.00005 / 0.072302 | V |
| PF-03 | Real-device LCP/INP/CLS and mobile JS weight | — | D |

## L. Production verification (3)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| OP-01 | `tsc --noEmit`, scoped ESLint, `pnpm build`, `git diff --check` pass | 2026-11-25: all exit 0 | V |
| OP-02 | No diagnostic hooks, QA fixtures, secrets or temporary destinations in the build | `.next/static` scan + source scan: none | V |
| OP-03 | Essential routes load (/, /work, /services, /about, /contact) with real content | Only `/` is built; the other four are placeholders | N |

## M. Global scroll chrome + service ribbon (11)

Added after the hero freeze; these are delivery-sprint cases, not hero cases.
All eleven are deferred to the consolidated pass, but each received a lightweight
production check on 2026-11-25. DEL-00.1 changed the scrollbar palette from wine
to coral and made every navbar surface opaque; DEL-00.2 replaced the hero's
SCROLL / 13 PROJECTS labels with the kinetic service ribbon; DEL-00.2A thickened
the bands, lengthened the opposing waves, added the knockout crossing, restored
the cat clearance; DEL-00.2B widened the peak separation and moved the pause
control into the site menu; DEL-00.2C mirrored the waves, made the type
responsive, replaced the unsigned bump with a signed spring and confirmed the
hover "spacing" was not typographic; DEL-00.2D thinned both bands to 19px,
reduced the desktop type to 11.5px/500, centred the glyphs and gave the recovered
thickness to separation; DEL-00.2E replaced those desktop dimensions with the
owner-selected 25px band / 10.5px type / 20px gap inside a 76px strip.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| NL-01 | Navbar progress reads 0 at top, 0.5 at half and 1 at bottom, is 2px tall, sits on the navbar bottom edge and causes no layout shift | `e2e/scroll-chrome.js`: 0 / 0.5 / 1; bar 2px; bar bottom = nav bottom | D |
| NL-02 | Progress updates after client route navigation, window resize and scroll restoration | same: `/contact` reads 0; Back restores y1500 → 0.339; resize re-measured | D |
| NL-03 | Scrollbar thumb is coral `#FF1C43` idle and deeper coral `#D91438` while scrolling; hover `#FF4764`; dragging `#B01030`; native drag and keyboard remain | same: computed idle `rgb(255,28,67)`, active tween toward `rgb(217,20,56)`; hover pseudo `rgb(255,71,100)`; `:active` rule present; scrollbar never replaced | D |
| NL-04 | Both themes, reduced motion and no-JS fallback | same: light/dark identical; reduced scale is exact; no-JS keeps the coral thumb and scale 0 | D |
| NL-05 | Menu lock and mobile keep the effects correct; one Lenis, no new ScrollTrigger | same: menu progress unchanged, overflow hidden→visible; mobile 0.5; `lenis: 1`, triggers unchanged | D |
| NL-06 | Navbar surfaces are fully opaque at page top, mid-scroll and hero exit, with correct foregrounds | same: `.nav-shell` computed `rgb(255,255,255)` light / `rgb(21,14,52)` dark; no content shows through the mid-scroll and mobile captures | D |
| NL-07 | Seven service labels render once in the accessible list; all SVG text is decorative; star separators use the smaller tspan | `e2e/service-ribbon.js`: 7 list items, two aria-hidden text paths, 35 star tspans per path, labels/state in one `ul` | D |
| NL-08 | Two text paths move in opposite directions; the measured loop reset has no gap, duplicate spacing or visible jump | same: offsets diverge; unit measured at 574.7 units at 1440 (984.9 at 1024×600, 973.9 at 390), responsive to the CSS type size; offset 0 and offset L captures differ by the known sub-unit residual (~1px edge alignment) from the curved path | D |
| NL-09 | Hover slows the ribbon to about 0.35 timeScale; pointer deformation is signed, localized and per-ribbon; the coral passes over the midnight with a clean knockout; recovery is elastic and typography never animates | same: 20.94 units/600ms normal vs 7.34 hovered; at x=960 coral 30.25 → 28.22 above / 31.55 below, midnight 7.75 → 6.47 / 9.35; the bump spends the available headroom near the wave extremes so it never clips; exact recovery; `letter-spacing` 0.63px and `textLength` 4026.75 unchanged, glyph gaps <0.001 units, path length +0.16; shine 0.5/0.38 → 0 | D |
| NL-10 | The overlay pause button is gone; the menu motion switch pauses/resumes the same timeline, is keyboard operable, correctly stateful, hidden under reduced motion, and also suspends pointer deformation | same: `role="switch"` with `aria-checked`; pause freezes offsets and leaves both bands at baseline after a pointer move; resume advances; 44px min-height; `display:none` under reduced motion; absent from the no-JS document | D |
| NL-11 | Owner-selected proportions and the height budget preserve the rule, cat and fit: 76px@1440, 34px@1024×600, 52px@834, 46px@390; band 25px, type 10.5px/500, ≈20px peak gap at 1440; ≈9px of measured cap clearance each side; the cat stays 1px above the rule | same: 76px strip keeps `meta + padding` at 80.5px (padding 4.5px), rule 818.5; band 12.5 units = 25px@1440 / 11.18px@1024 / 17.11px@834 / 15.13px@390; type 5.25 units = 10.5px@1440 / 8.05px@1024 / 11.22px@834 / 10.77px@390; peak gap 19.99px@1440, 8.94px@1024, 13.67px@834, 12.11px@390; measured ink above/below 9.3/8.5px@1440, 2.6/2.9px@1024, 3.5/4.2px@390; mask channel 14.5 units; cat gap 1px; 1024×600 enhanced with required 587.56; no overflow | D |

## N. Next Level Projects masthead + video aperture (10)

DEL-00.3C keeps the DEL-00.3B kinetic masthead and Animata aperture and replaces
the four-image slideshow with one persistent Creative Cat video. DEL-04 finalizes
its position directly after the hero; Selected Work, We Are Creative Cat and
Capabilities now follow it. `e2e/project-aperture.js` was updated for video
playback and continuity and passes
on dev (:3000) and production (:3100) with 0 failures on 2026-11-27; the cases
remain **D** under the delivery-sprint policy because the consolidated hero matrix
is not being rerun for this change.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| NLP-01 | The section is one 190svh runway with one native sticky 100svh stage in enhanced mode; it adds exactly one section-local ScrollTrigger, keeps the hero trigger at 1, has no GSAP pin, no second Lenis, no extra RAF loop and exactly one video element; static/reduced/no-JS add no runway | `e2e/project-aperture.js`: 1440×900 section 1710, one sticky descendant, trigger 1, hero 1, Lenis 1; 1024×600 section 1140; 834×1194 section 914.1, 390×844 512.8 with 0 sticky and 0 triggers; one `<video>` per page; no legacy `[data-aperture-*]` parts | D |
| NLP-02 | Typography uses 0.01em positive tracking and a 14.1vw base; NEXT and LEVEL are separate fragments with a 0.16em gap; both rows are width-matched after font readiness without negative tracking, scaling or glyph compression; the CSS no-JS fallback is 0.933em | same: 1440 rows 1353.4/1353.4, top font 209.63px, bottom 195.63px, tracking 2.10px; 1024 rows 962.6/962.6; 390 rows 361.9/362.2; no-JS 1440 1311.5/1311, 390 355.2/355, 320 291.4/291.3; capsule clearance >4px each side | D |
| NLP-03 | NEXT LEVEL enters from the left and PROJECTS from the right with the demo's 30vw / `(1-p)^2` relationship; both settle, remain visible and reverse exactly; the complete masthead holds with the moving video capsule before the aperture | same: p0 ±432px at 1440, p15 ±108px, p31 0; both opacities 1 at rest; reverse restores 0; 1024 starts ±307.2px; capsule 371.7×148.7 unchanged through the entrance; the 0.31–0.418 hold shows the live capsule video | D |
| NLP-04 | The aperture starts from the actual measured capsule slider rectangle: clip insets and radius match the slider within 1.2px at rest, the clip grows from that rectangle, the radius releases, the ring fades and the shared full-stage media is revealed with no second crop or blank frame | same: 1440 rest clip `inset(499.77 762.34 295.33 349.75 round 52.45)` = slider 327.91×104.89; p60 clip 1269×511, radius 25.7; p85 clip `inset(0px)`; ring opacity 1→0; 1024 rest/full clip also matches; the video covers the rest rect and is within 0.2% of the full stage | D |
| NLP-05 | One persistent muted, looping, inline video is the entire showreel: its source is deferred until the section approaches the viewport, the poster covers the first frame, and the same DOM node plays through entrance, capsule, expansion, full stage and reverse with no clone, no second decoder, no seek, no restart and no scroll-driven `currentTime` | same: `video` count 1 at every state; `src: null` at page load, then `/video/creative-cat-showreel.mp4`; `poster` `/video/creative-cat-showreel-poster.webp`; muted/loop/playsInline true; node marker survives p40→p50→p60→p95; currentTime advances 2.75 → 5.5 across the aperture and 7.96 → loop on the full stage; reverse continues and never returns to 0; rapid scroll is monotonic apart from the loop wrap | D |
| NLP-06 | Headline fragments part and fade as the media opens; the stable portfolio caption then reads in word by word with a scrim, describing the studio rather than any project or verified client work; the accessible sentence is separate from the decorative words | same: at p60 PR/JECTS spread ±361px, NEXT/LEVEL ±124px, fragment opacities 0.03; caption opacity 0 at p60, 1 at p85–p100, q 0.34→1, three word opacities reveal progressively, scrim 0.23→1; caption is "01 / The Creative Cat Showreel", "Creativity in motion.", "Strategy. Design. Technology. Motion."; accessible line exact; no old project names | D |
| NLP-07 | The pointer lens remains an exact coral inversion of the aligned masthead, never clones the video or opens a second decoder, hides when the pointer enters the video capsule, and is disabled during the aperture; it returns only when the masthead is restored | same: 120px `rgb(255, 28, 67)`, clone delta 0.19px, inverted poster, `0` cloned videos, `pointer-events:none`, `aria-hidden`; visible over letters, hidden over the capsule, hidden after wheel/leave, hidden at p60, visible again at p31 reverse | D |
| NLP-08 | The showreel pauses offscreen, document-hidden, on route unmount and through the Showreel motion menu switch; the preference survives expansion and contraction; the playback position is preserved and the video never pauses because the aperture is travelling | same: menu switch `role="switch"` / `aria-checked`; paused currentTime stable to <0.05s over 2.6s at the full stage; pause survives p31 contraction and p95 re-expansion; unpause advances; offscreen and simulated document-hidden are stable; ribbon switch preserved; the aperture pass keeps playing | D |
| NLP-09 | Tablet, mobile, touch and short desktop windows use the natural-flow masthead + the same video + caption with the live poster capsule, readable tracking, no sticky/trigger and no overflow; reduced motion and no-JS show the aligned masthead, branded poster, caption and no playback | same: 834 rows 783.6/783.6, section 914.1; 1024×500 demotes to static (section 872.9, rows 962.6/962.6, trigger 0); 390 rows 361.9/362.2, section 512.8; one natural-flow video playing, no duplicate still; touch lens `display:none`; reduced 1440 section 1325.6, media hidden, poster visible, video unloaded and paused; no-JS 1440/390/320 rows within 0.5px, sections 1313.9/510.9/454; zero overflow | D |
| NLP-10 | The approved assets are served unmodified, light and dark themes keep the approved tokens, the sticky stage releases naturally, and the build and recording are clean | same: served showreel 7,120,424 bytes and SHA-256 `38098de3…257e4`; poster 200 `image/webp`; enhanced light top `rgb(21,14,52)` / bottom+border `rgb(99,19,57)` / transparent capsule; dark top white / bottom+border `rgb(182,175,203)`; static rim white light and midnight dark; stage 0 at p100 and −200 after 200px; `tsc`, scoped ESLint, `pnpm build` clean; dev + production 0 failures; recording 10.47s, 1440×900, 15fps, 3.95MB | D |

## O. Selected Projects gallery, Work index and project showcase (19)

DEL-01A supersedes the DEL-01 homepage presentation after owner review. The
homepage gallery is now a light/dark editorial section with a scroll-driven
circular Zero reveal, scrubbed whole-card movement, descriptions, tags and a
circular action button. DEL-01C replaces the archive covers with the owner's
canonical artwork; DEL-01D removes the hero project link, rebuilds the Work index
as an asymmetric archive and adds the intelligent navbar; DEL-01D.1 reduces the
archive artwork, restores theme-following surfaces and replaces the duplicate
contact button with an editorial closing; DEL-01D.2 gives every standalone
project the full 1200px measure in a cinematic frame and applies the owner's
local feature/pair sequence; DEL-02 turns every canonical `/work/[slug]` route
into a shared editorial case study with verified content, a sticky information
rail, project palettes, conditional media and the canonical Next Project.
`e2e/selected-work.js`, `e2e/project-case-studies.js` and
`e2e/navbar-visibility.js` pass with 0 failures on dev (:3000) and a fresh
production build (:3100) on 2026-11-28; reports are under `tests/.local/out/`.
The cases remain **D** under the delivery-sprint policy because the consolidated
hero matrix is not being rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| SW-01 | The conventional introduction is gone: no eyebrow, headline, supporting paragraph, CTA or large pre-gallery block; the section still exposes one visually hidden semantic heading, has no video of its own, and follows the showreel aperture directly | `e2e/selected-work.js`: no `[data-sw-intro]`; h2 "Selected projects" is 1px/1px with `inset(50%)`; section text contains no "A little bold", "Explore All Works" or project total; zero `<video>` inside the gallery; aperture still has its one showreel | D |
| SW-02 | The two section-local surfaces are exact and clearly distinct from the midnight showreel: light #F7F6F3 with midnight ink, dark #241B3C with white ink, coral interaction and theme-following support text | same: light `rgb(247,246,243)` / `rgb(21,14,52)`; dark `rgb(36,27,60)` / `rgb(255,255,255)`; no global token changed | D |
| SW-03 | Seven canonical projects in the owner's homepage order: Zero opening, Right Sight left, Exciting Sundarban staggered right, Splash Shine large right, GDRI staggered left, Project WE staggered right, Urbancut centred closing; DOM order is visual and keyboard order | same: 1440 opening 1088.6 wide centred; Right Sight 639.4 at the 63.4 gutter; Sundarban 527 at 737 with a 173px stagger; Splash 864 right-aligned at 512; GDRI 527 / Project WE 414.7 with a 158px stagger; Urbancut 864 centred (288/288); tablet two columns, mobile one | D |
| SW-04 | Every card carries authentic artwork, the canonical name, a concise factual description and informational tags; no scope, stack, metric, year, client or result is invented | same: entries read "Brand identity and education collateral, from brand kit to lanyards.", "Print design and brand collateral for Splash n Shine Carwash.", "Brand identity for the Global Development & Research Initiative.", "Social media artwork from the Project WE education story.", "Brand identity and lifestyle imagery for Urbancut Salon."; tags are Brand identity / Education / Branding / Print design / Brand collateral / Social media / Lifestyle; all are supported by the artwork, live portfolio or canonical category | D |
| SW-05 | The circular opening is genuinely scroll-driven: a small circle at entry expands through measurable intermediate radii to a full rectangle whose radius covers all four corners; the caption arrives with the artwork and reverse scrolling contracts both | same: desktop start circle(75px); mid circle(332px); full circle(616.7px) against a 608.6px half-diagonal; caption hidden at start and visible at full; reverse returns to circle(75px) and hides the caption; mobile start 28px and full 229.4px | D |
| SW-06 | The whole project unit moves as one scrubbed card: 120-140px vertical travel, opposing horizontal offsets, 2.2-3.6 degree rotation, converging to an unrotated identity; reverse scrolling reverses it; the grid item itself stays untransformed so ScrollTrigger positions stay stable | same: desktop start y 112, x -56, rotate -2.99 on GDRI; settles y 0 / x 0 / rotate 0; Project WE settles on its own trigger; no toggle-driven entrance | D |
| SW-07 | Motion layers do not compete: whole-card movement, hover lift, internal image drift/zoom and action-button animation each own a separate element or property; no pin, second Lenis, RAF loop or per-frame React state | same: `[data-sw-card]` GSAP movement, `[data-sw-shell]` CSS lift, `[data-sw-parallax]` GSAP drift, `[data-sw-image]` CSS zoom, `[data-sw-action]` CSS; drift is 2.8% and desktop-only; section triggers are section-local; one root Lenis | D |
| SW-08 | Fine-pointer hover and keyboard focus are premium and restrained: the whole card lifts 8px, the image zooms to 1.045, the action circle turns coral and rotates/scales, and everything recovers; the card is one semantic link with no nested controls | same: shell translateY(-8px), image `matrix(1.045)`, action `rgb(255,28,67)` + rotation; recovery to identity; focus-visible outline 2px `rgb(255,28,67)`; 0 nested links/buttons per card; touch users activate the link without hover | D |
| SW-09 | Artwork presentation is honest and canonical: one owner-supplied `cover.png` per project, no obsolete alternate, no stale override, and the artwork's own ratio is respected; Zero's 1672x941 opening fills its 2:1 frame, square covers fill 1:1, and no sampled background colour remains | same: ten 1254x1254 and three 1672x941 covers; Zero `object-fit: cover` with no #F1521E; Splash Shine/Urbancut 1:1; all homepage URLs carry `?v=20261128`; obsolete `glimpse.jpg`/`aperture.jpg`/`capsule.jpg` archived and removed | D |
| SW-10 | DEL-01D supersedes the frozen Work grid, DEL-01D.1 refines it and DEL-01D.2 makes the standalone projects cinematic: `/work` is a theme-following editorial archive with a full-width-feature / staggered-pair rhythm, a local presentation order, a single semantic link per card, hover zoom, an editorial closing and no project total; the canonical collection and the homepage gallery do not leak into it | same: 9 rows (five full-width features alternating with four pairs); 13/13 cards exactly once; 1440 light paper/midnight and dark midnight/white; 834 features+pairs; 390 single column; no contact CTA before the footer; no `[data-selected-work]` | D |
| SW-11 | The project routes stay canonical: every valid slug resolves, an unknown slug is a deterministic 404, and Back to Work plus canonical Next Project (wrapping 13 -> 01) still work; DEL-02 removes the promotional collection total from the detail page | same: all 13 `/work/<slug>` requests 200; `/work/not-a-project` 404; Right Sight next Zero; Yogic Rhythm next Right Sight; `ensureStatic` + `instant = false` unchanged; `e2e/project-case-studies.js` confirms no `01 / 13` text | D |
| SW-12 | The header surface is correct on both section themes with no boundary mismatch: theme-following `inherit` gives midnight navigation on the light gallery and white navigation on the plum gallery | same: `data-surface="inherit"`; nav `rgb(21,14,52)` light and `rgb(255,255,255)` dark; archive/detail remain theme-following | D |
| SW-13 | Tablet, mobile, reduced motion and no-JS keep a complete, usable gallery: two columns on tablet with reduced movement, one column on mobile with a 4:3 opening and vertical-only movement, fully visible untransformed cards under reduced motion, and all links visible without JavaScript; zero overflow | same: 834 two columns, tablet strength 0.55; 390 one 354px column, 4:3 opening, 38px vertical-only entry; reduced motion `off`, clip none, transform none, 0 section triggers; no-JS 1440/390 clip none, all seven captions and links visible; no overflow in any state | D |
| SW-14 | The visible project-total cleanup is applied on the homepage without touching indexing: the hero counter shows the position only (`01`), `WORK_PROJECT_COUNT` and all internal collection logic remain, and the Work-page total is not exposed as promotional copy | same: `[data-hero-meta-count]` is "01"; section text has no total; `WORK_PROJECT_COUNT` still exported and consumed by hero narrative/aperture logic; DEL-02 later removed the detail "of 13" label while keeping canonical indexing | D |
| SW-15 | The opening Zero project is protected: it has no perspective wrapper or panel, no new handlers, and its circular reveal, caption, arrow action, lift/zoom hover and responsive behaviour are unchanged | same: Zero is `data-sw-variant="opening"`, no `[data-sw-perspective]`/`[data-sw-panel]`, action icon "arrow"; start/mid/full circle 75/332/616.7px, reverse returns to 75px; hover shell -8px, image 1.045, action coral + rotated arrow; mobile 4:3 reveal unchanged | D |
| SW-16 | Only the six subsequent projects carry the explicit perspective variant and the white-plus/coral action, with no fragile nth-child or positional selector | same: Right Sight, Exciting Sundarban, Splash Shine, GDRI, Project WE and Urbancut are `data-sw-variant="perspective"` with `[data-sw-perspective] > [data-sw-panel]` and a plus icon; Zero is the only opening variant | D |
| SW-17 | Fine-pointer hover applies a 3D rotation to the complete artwork panel: perspective 1000px, rotateY 8deg, rotateX 1.5deg, origin bottom, 550ms in / 650ms out power3.out; the action moves with the panel, captions stay stationary, neighbours are untouched and the panel returns to identity | same: panel matrix3d on Right Sight/Sundarban/Splash; action rect moves with the panel; info rect unchanged to <0.6px; neighbour panel identity; recovery matrix identity; no shell lift and no image zoom | D |
| SW-18 | The perspective interaction is fine-pointer only: touch receives no tilt, reduced motion creates no panel rotation, keyboard focus keeps the coral outline/action feedback, no-JS shows complete panels, and no state creates horizontal overflow | same: mobile `(hover:hover) and (pointer:fine)` false and panel identity; reduced hover leaves panel identity; focus outline 2px coral; no-JS six panels identity/visible; zero overflow at every hover state | D |
| SW-19 | TypeScript, scoped ESLint, production build, `git diff --check`, the preserved aperture suite and the delivery recording are clean | same: `tsc`, ESLint, production build, selected-work 0 failures dev/production, aperture 0 failures production, diff check exit 0; recordings regenerated for the final build | D |

## P. Canonical artwork, Work archive and intelligent navbar (DEL-01C-B / DEL-01D)

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| SW-20 | One authoritative `cover.png` per canonical project exists and the obsolete alternates are gone: ten 1254x1254 covers and Zero/Zero Blind Spots/Yogic Rhythm at 1672x941; every file decodes; `lib/work.ts` uses the actual dimensions and no `artwork` override; the five old JPEGs are archived outside the repository | source + filesystem audit: 13 canonical covers, 0 obsolete files; `glimpse.jpg`/`aperture.jpg`/`capsule.jpg` absent; archive at `%TEMP%/opencode/del01d/obsolete-assets`; `getWorkArtwork` removed | D |
| SW-21 | The Work archive is a theme-following editorial composition, reclaims the full gallery measure for every standalone project and keeps the pair rhythm: Right Sight, pair, Zero, pair, Zero Blind Spots, pair, OralShine, pair, Yogic Rhythm; features share the 1200px boundaries, pairs keep their ten-track inset and stagger, and only the presentation order changes while `WORK_PROJECTS` stays canonical | `e2e/selected-work.js` archive block: 9 rows; 13 cards; order permutation check; light `rgb(255,255,255)`/`rgb(21,14,52)` and dark `rgb(21,14,52)`/white; 1920/1024/834 features full width with side-by-side pairs; 390 one column; no total text; overflow false | D |
| SW-22 | Artwork hover is a smooth in-frame zoom: resting 1, hover 1.055 over 520ms with `cubic-bezier(0.22,1,0.36,1)`; frame, caption, tags and neighbours stay fixed; departure recovers to identity; the arrow shifts diagonally and turns coral; no 3D perspective is applied | same: image `matrix(1.055)`; caption rect unchanged <0.6px; neighbour identity; recovery identity; no panel wrapper on `/work` | D |
| SW-23 | DEL-01D.1 replaces the duplicate contact block with a compact editorial closing: "THE NEXT CHAPTER", "Your idea could be next.", "Every great project begins somewhere.", a divider and coral punctuation, with no form and no contact button; the shared footer keeps the primary "Let's talk" action | same: `[data-work-closing]` present; 0 links inside it; 0 `/contact` links anywhere before the footer; 2 footer contact actions; closing copy matches; footer untouched | D |
| SW-24 | The navbar hides on sustained downward scroll and reveals on upward scroll using document position and an 8px accumulated direction tolerance; it stays visible in the top 80px, while stopped, while the menu is open or retracting, while focus is inside it and after route changes; rapid reversals settle in a whole state; progress moves with the bar; reduced motion and no-JS keep it visible | `e2e/navbar-visibility.js`: hidden y -77, stop stable, 20px up reveals, 6px jitter stable, rapid reversal settles, menu/focus/route exceptions pass, progress matches, Work surface `inherit` in both themes, reduced/no-JS visible, mobile touch swipe hides then reveals; 0 failures dev and production | D |
| SW-25 | The hero has no VIEW PROJECT interaction: no focal link layer, coral circle, hover scrim, image push-in, hidden activation target or leftover eligibility code; the CTAs, cat, corridor, scroll narrative and 500svh story budget are unchanged | source + browser: `[data-hero-project-link]`/`[data-hero-project-layer]` count 0; no `:has()` art scale; `projectLinkEligible`/`HAS_WORK_DESTINATIONS` removed; `START A PROJECT`/`VIEW SELECTED WORK` and hero trigger remain | D |
| SW-26 | Stale artwork cannot return through the optimizer: every canonical cover request carries the stable `?v=20261128` revision, `images.localPatterns` allows exactly that search for `/work/**` plus the unversioned Cat posters, and a fresh production build serves the current WebP variants at the canonical aspect ratios | dev + fresh production: 13/13 direct cover SHA-256 match disk; 65/65 optimized WebP variants at 384/640/750/828/1200 have canonical dimensions; versioned URL returns 200 (no `"url" parameter is not allowed`); no obsolete or unversioned `/work/` refs in the Work HTML; `pnpm build` 21/21 pages | D |
| SW-27 | DEL-01D.2 gives each standalone project the complete 1200px measure in a cinematic frame without distortion: square sources use 15:7 (560px tall) and landscape sources 30:11 (440px tall) at 1440, with artwork-specific focal points; pairs stay 467px at their native ratio, titles stay 24-32px, descriptions 13.5-15px and tags 10-12px; mobile falls back to native ratios | `e2e/selected-work.js`: all five features 1200x560/1200x440 sharing the gallery left/right; positions 50% 38% / 50% 17% / 50% 45% / 50% 45% / 50% 35%; pairs 467.3 + 60.5px stagger + 104.7px inset; document 8155; 1920 1200x560/440, 1024 928x433/340, 834 762x356/279, 390 native 350x350/197 | D |
| SW-28 | The DEL-01D.2 sequence is local to `/work` and does not re-sort canonical data: visual, DOM and keyboard order are the same permutation, every project appears exactly once, and the hero corridor, homepage Selected Projects and Next Project navigation keep the canonical collection order | `e2e/selected-work.js`: archive order Right Sight → Sundarban/Splash → Zero → GDRI/WE → Zero Blind Spots → Dipakkhik/Urbancut → OralShine → FLEX/Elegantic → Yogic; 13 unique; `lib/work.ts` untouched; routes 13/13; hero/aperture contract and canonical next-project checks unchanged | D |

## Q. Individual project case studies (DEL-02)

DEL-02 replaces the former one-cover showcase with a reusable editorial case
study. Identity, canonical covers, ordering and Next Project still come from
`lib/work.ts`; `lib/case-study.ts` adds a typed content layer keyed by the same
slugs. Published portfolio copy, services and two challenge/outcome records are
paraphrased from the owner's current project records; creative direction and
identity notes describe only the supplied artwork. Projects without published
material stay shorter instead of gaining invented content. The cinematic cover
remains a Creative Cat presentation asset, not a photograph of deliverables.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| SW-29 | One shared architecture serves all 13 canonical routes: a typed slug-keyed content layer, no second project identity collection, a build guard for missing or extra slugs, and conditional sections that never render empty headings or fabricated content; every project appears once and no project total is shown | `e2e/project-case-studies.js` content block: 13/13 titles, intros, clients, next links; zero-blind-spots renders only overview, creative direction and style guide with an artwork-only provenance note; project-we and dipakkhik are the only outcome and standalone Challenges sections; no `\d / 13` text | D |
| SW-30 | The complete canonical cover opens each case study at its intrinsic ratio — never the Work archive's cinematic crop — and supporting media are genuine project assets with native ratios, descriptive alt text, responsive sizes and lazy loading; the cover is not duplicated as a gallery item | same: all 13 covers `object-fit: cover` with measured ratio 1 or 1672/941 and full main-column width (940 at 1440); 35 gallery blocks, 58 palette swatches; 0 broken images across desktop and mobile; 57 curated `public/work/<slug>/case-study/` assets | D |
| SW-31 | The project-information rail is a persistent 240px desktop sidebar using native `position: sticky`, sticks at 99–124px during the narrative, releases at the end of the grid before Next Project, and falls back to natural flow below 1024px and on short desktop viewports; the contents links match only the rendered sections | same: 1440 grid 240 + 940 at 60px gap; mid-scroll rail top 99, bottom 851; released bottom ≤ grid bottom; 1024x600, 834x1194 and 390x844 all `static`; mobile information card precedes the artwork; an 8-entry anchor list matches the sections | D |
| SW-32 | Every project palette is grounded, provenance-labelled and readable: swatches show name, HEX, role and Brand artwork / Published portfolio / Artwork-sampled status; contrast-aware ink keeps light and dark chips legible; click-to-copy uses the Clipboard API with a legacy fallback and polite live feedback; typography is only claimed where the supplied brand guide names it | same: 58 swatches across 13 projects (6/4/3 counts verified); `#241A57` copied to the clipboard with "Copied #241A57"; project link copied; white and midnight chips switch ink; only dipakkhik renders Clash Display / Waterfall Regular / Metropolis, all other projects show artwork-based identity notes instead | D |
| SW-33 | Next Project keeps canonical order and wraps 13 → 01, with an eyebrow, canonical preview artwork, one accessible link and a restrained hover; Back to Work, metadata and the deterministic 404 remain; no automatic navigation or scroll takeover is introduced | same: right-sight → zero, … yogic-rhythm → right-sight; one `[data-project-next]` link per page with a preview image; Back to Work present; 13/13 routes 200 and `/work/not-a-project` 404; case-study intros supply the metadata description | D |
| SW-34 | Both global themes, representative desktop/tablet/mobile viewports, reduced motion and no-JS keep the case studies complete and readable with zero horizontal overflow, no new Lenis/ScrollTrigger pin, and the frozen navbar/footer/archive behaviour intact; build, lint and the recording are clean | same: light `#FFFFFF`/`#150E34` and dark `#150E34`/`#FFFFFF` with `inherit` navbar; live toggle works without changing project swatches; 1920/1024/834/390 no overflow; 390 palette 2 columns and Next Project 1 column; reduced-motion reveals visible; no-JS 6 swatches + 5 sections + next link; `tsc`, scoped ESLint, `pnpm build` 21/21, selected-work and navbar 0 failures dev/prod; recording 14.6s, 1440×900, 15fps, 2.73MB | D |

## R. We Are Creative Cat (DEL-STUDIO-B)

DEL-STUDIO-B mounts the owner-selected WebGL sculpture as a complete homepage
section after Selected Work. The section has one semantic h2, five qualitative
studio cards, a 170svh sticky runway on capable desktops, and natural-flow
fallbacks for reduced motion, enlarged text, tablet, mobile, no-JS and no-WebGL.
`e2e/studio-sculpture.js` passes with 0 failures on dev (:3000) and a fresh
production build; the recording is regenerated from the production build. The
rows remain **D** under the delivery-sprint policy because the consolidated hero
matrix is not being rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| ST-01 | The section mounts immediately after Selected Work and before End-to-End Digital Capabilities, is independently mountable, exposes exactly one h2 and five h3 cards, and uses only qualitative studio attributes with no project counts, invented years, client totals, awards, market coverage or team size | `e2e/studio-sculpture.js`: one `[data-studio]` after `[data-selected-work]` and before `[data-capabilities]`; h2 1, h3 5, cards 5; heading "We are Creative Cat"; copy is Strategy/Design/Development/Motion/Growth; no statistics | D |
| ST-02 | Three layers form one composition: oversized Clash Display heading, the selected WebGL sculpture and five foreground cards; the sculpture is visible above and below the final cards; light mode is a soft neutral studio with midnight type and white cards, dark mode is midnight with elevated cards and illuminated contours | same: light section `rgb(233,231,239)`, dark `rgb(21,14,52)`; card light white / dark `rgb(30,22,66)`; heading midnight / white; pane 620×620; final cards top 299.6 / bottom 599.9 inside the 140–760 sculpture | D |
| ST-03 | The desktop stage is a 100svh native sticky stage inside a 170svh section (70svh travel), releases naturally after the reading state, and has no ScrollTrigger pin; reduced motion, enlarged root text, tablet and mobile use natural flow with all five cards visible | same: section 1530, stage 900, travel 630 at 1440×900; stage 0 through p100 and −180 after a 180px release; reduced/enlarged/834/390 report motion off and no sticky; heading clears the fixed navbar; no GSAP pin | D |
| ST-04 | The cards stay hidden through the sculpture and typography introduction, arrive as one central stack, expand horizontally to measured final grid positions, hold the complete reading state, and reverse exactly; transforms only, final gaps 16–24px and portrait cards approximately 0.80–0.85 width-to-height | same: sculpture-only and type-only intro states hold zero visible cards; stack 15.7px, mid 542.75px; final gaps 20.1/20.2/20.2/20.1, card 246.3×300.3 = 0.82; reverse restores the stack, then hidden cards, then type withdrawal; no per-frame layout width changes | D |
| ST-05 | The sculpture keeps one owned ticker, independent time-based motion, pointer attraction and recovery, offscreen/hidden/paused/reduced suspension without a time jump, context loss/recovery, a static fallback visible until a successful live frame, and live theme recolouring while paused | same: 930×930 backing at 620 CSS/DPR 1.5, one draw call; frames advance while scroll is fixed; pointer recovers; pause freezes frames; dark pause recolours without advancing; lost context shows the fallback; restore returns live; offscreen stops running | D |
| ST-06 | The integrated section meets the delivery gates: TypeScript, scoped ESLint, production build, `git diff --check`, no console errors, no horizontal overflow, no accessible laboratory route, no second renderer in the production bundle, and an integrated RAF sample that is reported separately from CPU submission | same: `tsc`, ESLint, `pnpm build`, diff check clean; `/dev/studio` and `/dev/studio/capture` 404; integrated production RAF median 16.7ms / p95 16.9ms / 0 dropped (dev rolling 3-5), dev CPU submission 1.9-2.8ms with GPU timing unsupported; recording 15.5s, 1440×900, 15fps | D |

| ST-07 | DEL-STUDIO-B.1 enlarges the visible sculpture and reorders the entrance to sculpture -> typography -> cards -> expansion: the visible body grows from 390.5x365.2 to 546.7x511.3px inside the unchanged 620px pane, the first 40% of progress shows no cards, typography reveals at 15-30%, cards arrive as the central stack at 40-50%, the existing expansion is retimed to 50-82%, and reverse restores every state | `e2e/studio-sculpture.js`: cards hidden and type hidden at p0, type visible and cards hidden at p0.34, stack at p0.49, mid 542.75, final gaps 20.1/20.2/20.2/20.1, reverse hidden at p0, fallback 140% at 50% 48.5%, backing 930x930 | D |

| ST-08 | All five expanded cards share one internal divider, heading top and description start; shorter descriptions leave whitespace below; external card dimensions, gaps, central stack and six-phase motion are unchanged | `e2e/studio-sculpture.js`: 1440 spreads divider 0.07px / heading 0.07px / description 0.06px, cards 246.3x300.3, gaps 20.1/20.2/20.2/20.1; 1024 spreads <=0.02px; tablet rows <=0.01px; mobile and enlarged descriptions unclipped; light and dark | D |

## S. End-to-End Digital Capabilities (DEL-03 / DEL-03A)

DEL-03 built the six-card editorial capabilities section. DEL-04 finalizes its
permanent homepage position after We Are Creative Cat and before Client
Relationships & Testimonials; the earlier capabilities-after-hero placement is
superseded. The owner's six 1122x1402 illustrations are served as genuine WebP
derivatives beside the untouched PNG originals. DEL-03A replaces the upper-right
flip control with a real `/services/<id>` link and adds a separate disclosure
control; the canonical collection moves to `lib/services.ts` so the homepage
cards and the six service routes share one authority. `e2e/capabilities.js`
passes 0 failures against the fresh DEL-04 production build (:3100); the
recording is regenerated from that build. Rows remain **D** under the
delivery-sprint policy because the consolidated matrix is not being rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| CP-01 | The section mounts permanently after We Are Creative Cat and before Client Relationships & Testimonials, with one h2, the approved eyebrow, heading and supporting copy, and no extra masthead, counters or invented claims | `e2e/capabilities.js`: DOM order hero > next-level > selected-work > studio > capabilities, with an optional trailing testimonials node; eyebrow, title and support text match; one `[data-capabilities]` | D |
| CP-02 | Exactly six cards in the owner's order, each with a stable id, title, description and three supporting capabilities, reconciled with the published service ribbon taxonomy; no fabricated project collection | same: 6/6 titles, descriptions and 18 capabilities; `lib/services.ts` is the one typed collection; taxonomy mapping recorded in the data module | D |
| CP-03 | The six owner illustrations are the correct service identities, 1122x1402 (4:5), no baked-in headings, decoded at runtime; WebP derivatives reduce 10.78MB to 451KB without touching the PNG originals; Next Image uses intrinsic dimensions, responsive sizes and lazy loading | same: all six `/service/<slug>/cover.webp` paths, alt text and decoded dimensions; 0 broken images; PNG originals unchanged; 96% byte reduction | D |
| CP-04 | Desktop is a 3x2 grid of equal 4:5 cards with a 1200-1320px measure, 20-24px gaps, 12px radius and zero horizontal overflow; tablet is 2 columns and mobile 1 column | same: 1440 grid 1292.8 wide, card 415.6x519.5 (0.800), gaps 23.04; 834 two columns; 390 one column; no overflow at any checked width | D |
| CP-05 | The flip uses a stable 1200px perspective container, `preserve-3d` rotating element, hidden backfaces, front 0deg / reverse 180deg, 650ms `power3.inOut`, and controls that do not rotate with the card | same: computed perspective 1200px, transform-style preserve-3d, backface hidden, reverse `rotateY(180deg)`; the service link and disclosure remain in the stable container | D |
| CP-06 | Hover reveals the reverse, neighbours stay stationary, the reverse text is not mirrored, rapid entry/departure reverses from the current state, and an explicit collapse wins over a still-hovering pointer until it leaves | same: Brand 180 / neighbours 0; combined reverse matrix m11 > 0.99; rapid alternation settles only at 0 or 180; explicit collapse holds at 0 while hovered, then hover re-arms after leave | D |
| CP-07 | A real keyboard/touch disclosure toggles the card, keeps focus on the stable control, exposes `aria-expanded` and `aria-controls`, and does not simulate sticky hover on touch | same: Enter and Space toggle with focus retained; mobile tap opens, holds, and closes on a second tap; aria-expanded follows the state | D |
| CP-08 | The reverse face carries the expertise label, title, description, divider and three capabilities on midnight (light theme) or wine (dark theme), with coral accents, a low-contrast index and no redundant CTA | same: light reverse `rgb(21,14,52)`, dark reverse `rgb(99,19,57)`; all copy complete; the only interactive elements are the service link and disclosure | D |
| CP-09 | The scroll entrance owns the grid item, not the rotator: heading first, copy next, cards rise 48px in a 100ms stagger with `power3.out`, once, no pin and no continuous loop; reduced motion and no-JS keep all copy in natural flow | same: entrance transform identity at rest; reduced motion `motion=off`, disclosure hidden, faces relative; no-JS all six descriptions and 18 capabilities present | D |
| CP-10 | Enlarged text, themes, responsive layouts, console hygiene and the delivery gates are clean; the recording demonstrates entrance, stagger, hover, flip back, neighbouring alternation, Web & App Development and the natural exit | same: 32px desktop / 40px mobile fallback behaves without clipping; light/dark; 0 console errors; `tsc`, scoped ESLint, `pnpm build` 28/28 and `git diff --check` clean; 9.4s, 1440x900, 15fps MP4 | D |
| CP-11 | The upper-right circle is one semantic link per card to `/services/<id>`, 44px, white with a midnight up-right arrow and coral active state, with a meaningful accessible name; it stays stationary while the card rotates, works on both faces, and never toggles the flip | `e2e/capabilities.js`: six hrefs in owner order, 44x44 targets, distinct labels, nav rect unchanged at 180deg, keyboard navigation from the front and pointer navigation from the reverse | D |
| CP-12 | A separate disclosure control reveals and dismisses the reverse for keyboard and touch, keeps focus, exposes state, has a name distinct from navigation, stays out of the inactive face, and preserves explicit-over-hover precedence | same: 36px visible / 44px hit control below the link; Enter and Space; tap open/hold/close; focus retained; fine pointers reveal on hover/focus, coarse pointers always see it | D |
| CP-13 | All six `/services/[slug]` routes exist from one shared component and the canonical collection: exact URLs, static params, service metadata, title, description, three capabilities, canonical artwork, back-to-Services and contact links; unknown slugs are 404 | same: `/services/{brand-design,digital-marketing,web-app-development,saas-design,video-motion,ui-ux-design}` return 200 with the expected copy/artwork; `/services/not-a-service` returns 404 | D |
| CP-14 | `/services` is a populated index built from the same canonical data, links to all six destinations, and does not duplicate the homepage GSAP card architecture | same: six links in the page-local spectrum order, one h1 `Creativity knows no limits.`, 0 console errors; no capability-card import or animation code (DEL-SVC-A1 replaced the old index; the six-destination intent is unchanged) | D |
| CP-15 | Navigation works independently of disclosure, Back restores normal homepage interaction, and links survive reduced motion, no JavaScript, enlarged text and both themes | same: keyboard front navigation, reverse-face pointer navigation, Back returns 6 idle cards with hover flip working; no-JS anchor navigation; dark service surface `rgb(21,14,52)` | D |
| CP-16 | DEL-03A introduces no regression in geometry, hover reversal, stationary neighbours, entrance ownership or overflow, and adds no dependency or global config change | same: 0 failures across desktop/tablet/mobile/reduced/no-JS/enlarged; 3/2/1 grid, 415.6x519.5 cards, 23.04 gaps; `pnpm build` 28/28; no horizontal overflow | D |

## T. Client Relationships & Testimonials (DEL-04)

DEL-04 finalizes the homepage order and adds the reusable testimonial carousel
after End-to-End Digital Capabilities. No client testimonial has been supplied
with publication approval, so the production section renders nothing; the
carousel is verified with clearly labelled development fixtures under
`e2e/testimonials.js`. The production build is separately checked for the
absence of every fixture and invented client string. Rows remain **D** under
the delivery-sprint policy.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| TT-01 | The section is mounted at position six, after End-to-End Digital Capabilities and before the shared footer, with one semantic section labelled by its h2, the approved eyebrow, two-line heading and supporting copy; the public production build renders no section until an approved collection exists | `e2e/testimonials.js`: fixture order `hero > next-level > selected-work > studio > capabilities > testimonials`; production order `hero > next-level > selected-work > studio > capabilities`; eyebrow "Client relationships", heading "Good work. / Better relationships.", support exact | D |
| TT-02 | One typed collection stores stable id, client, company, designation, optional location, quote, logo, optional portrait, optional video/poster/captions, optional canonical project, provenance and approval; only approved records render; no demo quotation, invented name, logo or endorsement is published | `components/sections/testimonials/testimonials.data.ts`: `TESTIMONIALS` intentionally empty; `getPublishedTestimonials()` filters on approval; fixtures are development-only and marked by `data-tt-fixture` plus per-panel "Fixture" badges (DEL-04.1 removed the section-level preview banner); production body contains no `data-testimonials`, `data-tt-fixture`, `Placeholder Studio`, `Sample Client` or `Fixture Client` | D |
| TT-03 | Desktop is a wide editorial carousel inside a 1280px measure: approximately 940x475 cards, 28-30px gaps, a 60/40 copy-media split, one complete testimonial and a deliberate preview of the next, with zero document-level horizontal overflow | same: 1440 card 940x475.2, gap 28.8, ratio 0.599, 311px preview; track `overflow-x: auto`; document overflow false | D |
| TT-04 | The card carries a client logo/wordmark, restrained quotation mark, authentic blockquote, thin coral separator, name, designation and company, optional location and canonical project, and an optional media column; text-only records use a single-column layout with no empty media well or fake play control | same: three fixtures render video/image/text-only; the image card has no play anchor; the text-only card has zero media width and a full-width quote; semantic `blockquote` and `figcaption` markup | D |
| TT-05 | The carousel uses native horizontal scrolling and scroll-snap, with previous/next controls, correct active tracking, disabled boundaries, responsive measurements, resize recovery, rapid-navigation overwrite protection, optional progress and no automatic cycling, duplicated slides or second scroll manager | same: 01/03 → 02/03 → 03/03, next disabled at the end, previous disabled at the start; 600ms `power3.out` `scrollLeft` tween with `overwrite`; two rapid clicks settle at 03/03; resize keeps the active card aligned; `role="region"` + `aria-roledescription="carousel"` | D |
| TT-06 | Tablet keeps readable side-by-side cards; mobile shows one full-width card with stacked copy and media, comfortable 44px controls and no truncation; horizontal swipes move the carousel without moving the page, while vertical swipes over the carousel still scroll the page | same: 834 card 650.5x430 (0.598); 390 card 350x614 stacked; CDP touch swipe moved the track 215px with the page fixed; vertical swipe moved the page 245px with the track fixed; 44x44 controls | D |
| TT-07 | The entrance is one ScrollTrigger timeline (intro rise 32px/650ms, cards 36px/700ms with an 80ms stagger, `power3.out`, once); carousel movement owns `scrollLeft`, the entrance owns card transforms and the media effect owns CSS scale; no continuous RAF loop, pin, sticky runway or second Lenis; reduced motion has no entrance and instant navigation; no-JS keeps every testimonial in a native scroller | same: reduced `data-tt-motion="off"`, card transforms none, next lands at 969px within 90ms; no-JS three complete quotes and `scrollWidth > clientWidth`; hover media scale 1.03 and play feedback 1.06 | D |
| TT-08 | Light mode is #F7F6F3 with white cards and midnight type; dark mode is midnight #150E34 with #1E1642 cards and white type; coral remains the interaction accent; focus is visible, reading order is logical, and 24px enlarged text grows cards naturally without clipping or horizontal overflow | same: light `rgb(247,246,243)`/`rgb(255,255,255)`, dark `rgb(21,14,52)`/`rgb(30,22,66)`; 24px cards report no internal overflow, 44px controls and zero document overflow; `:focus-visible` outlines on controls, track and play | D |
| TT-09 | Where a real video exists, a native modal dialog opens on user activation, loads the source lazily, provides controls, stops playback on close, traps focus, returns focus to the play control, preserves the scroll position, coordinates with the Lenis/native lock, prevents a second player and never autoplays; missing captions or transcripts are recorded as a limitation | same: fixture dialog `[open]`, one dialog video, source `/video/creative-cat-showreel.mp4`, `html`/`body` overflow hidden, Lenis stopped, scroll unchanged across open and close, eight Tab presses stay inside, Escape and the close button restore focus; the fixture has no captions | D |
| TT-10 | The integrated delivery gates are clean: TypeScript, scoped ESLint, production build, `git diff --check`, zero new dependencies, no new console errors, no horizontal overflow, the existing service-card interaction still works and no unapproved testimonial content reaches production | same: `tsc`, scoped ESLint, `pnpm build` 28/28 and diff check clean; `capabilities.js` 0 failures on the same build; fixture suite 0 failures; production gate 0 failures; the only console error is the pre-existing Studio dark-theme `data-theme` hydration warning, recorded separately | D |
| TT-11 | DEL-04.1 removes the development preview banner: no `[data-tt-fixture-note]` markup or CSS remains, the section begins directly with the CLIENT RELATIONSHIPS eyebrow, and the space the banner occupied is gone without changing section padding or the gap after Digital Capabilities; the development gate, `data-tt-fixture` marker, "Fixture" badges and production publication filter are unchanged | same: zero `[data-tt-fixture-note]` nodes and zero banner CSS; header top minus section top equals the section `padding-top` within 1px; carousel boundaries and next/previous still work; fresh production body still contains no `data-testimonials`, fixture copy or `data-tt-fixture` | D |
| TT-12 | DEL-04.2 replaces the white top-left video popup with a centered cinematic lightbox: preflight's `margin: 0` is the confirmed cause of the lost UA auto-centering, so the dialog is a transparent full-viewport flex stage; no white panel, visible client heading, eyebrow or padding remains; the video keeps its authentic metadata ratio via `contain`, fits desktop/tablet/mobile and short viewports, uses an 8px radius and a near-black 92% backdrop with a restrained wine glow and blur; the only chrome is a 48px floating close control (46px on mobile) at the upper-right with white icon, coral hover/focus, visible focus ring, safe-area offsets and an accessible name; the lightbox stays dark in both themes and does not modify the saved theme | same: 1440 media 1180.8x664.2 at center 720/450 (82vw, 66.2dvh), ratio 1.7778 matching the video, radius 8px; dialog background transparent, no `[data-tt-dialog-panel]`/`-head`, sr-only labelled heading; scrim `rgba(10,6,24,0.92)` + blur; mobile 390x844 media 358.8x201.8 at 195/422, close 46x46 inside the safe area, zero overflow; dark theme as above and the stored theme unchanged | D |
| TT-13 | DEL-04.2 opens with one GSAP timeline from the measured card thumbnail: the backdrop fades in (350ms), one aria-hidden decorative poster expands to the centered player over 660ms `power4.inOut` with its radius resolving to 8px, the video stage and close control reveal as the poster lands, and the poster is removed so only the single lazy native-controls player remains; closing pauses immediately, reverses to the still-visible thumbnail or uses a centered fade when it is gone, fades the backdrop, restores focus, unlocks scroll and removes the temporary layer; repeated closes share one guarded path and never leave a lock or stale tween; reduced motion opens and closes directly; the originating rectangle when unmeasurable falls back to the center reveal | same: measured opening poster grew from the thumbnail (410–439px at the 130ms capture), scrim mid-fade; settled poster `display:none`, one dialog video, playback advances and pauses on Escape, reverse poster present at 90ms, dialog gone, scroll unchanged, focus returned; close button, backdrop click and double-Escape all recover with locks released; reduced open is direct (no poster, no rotation) and closes in 46–83ms; fixture lightbox recording 3.7s | D |

## U. Creative Spectrum Services hero (DEL-SVC-A1)

DEL-SVC-A1 replaces the DEL-03A minimal index with the owner-approved Creative
Spectrum opening: an oversized three-line statement, a continuously rotating SVG
orbital sculpture and an Interactive Expertise Navigator. `e2e/services-hero.js`
passes 0 failures against a fresh production build (:3100) and against the dev
server; `e2e/capabilities.js` (CP-13/CP-14) also passes 0 failures on the same
build. Rows remain **D** under the delivery-sprint policy because the
consolidated matrix is not being rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| SV-01 | `/services` is one route with the Creative Spectrum hero followed by the seven editorial service chapters, keeps `data-services-page` and the theme-following header surface, exposes exactly one semantic h1, and leaves the six `/services/[slug]` routes, the shared detail component and every frozen homepage system untouched | `e2e/services-hero.js`: 200, both hooks present, one h1, seven `[data-svc-chapter]`; `e2e/capabilities.js` CP-13/CP-14 0 failures on the same build; `lib/services.ts` and the detail route unchanged | D |
| SV-02 | The hero uses only the approved copy: eyebrow `Creative Cat / Our expertise`, h1 `Creativity knows no limits.` with a coral full stop, label `Strategy / Design / Technology / Growth` and the paragraph `From defining who you are to building what comes next.`; no claim, statistic, client, timeline or outcome is added | same: exact textContent for eyebrow, label, support and h1; three headline lines; no extra marketing copy anywhere on the route | D |
| SV-03 | At 1440x900 the composition is a spacious two-column hero: about 52-56% type on the left, the sculpture on the right, roughly 90-130px headline type, a 520-620px sculpture pane and a 1280-1408px measure, with clear navbar separation and no collision | same: 1440x900 hero 882px, headline 106.56px in a 667px column, sculpture 568x568 at x=798 (right of the headline), content measure 1408 outer / 1280 inner, zero overflow | D |
| SV-04 | The sculpture is a complete server-rendered SVG: 13 rings (10-14 required), each split into rear and front depth halves, a luminous sphere between the layers, varied materials, dashed orbits and no empty path; no-JS and pre-hydration visitors see the finished object | same: 26 `[data-orbit-ring]` paths, paint order ground > rear > sphere > front, 5 dashed rings, pearl/coral/wine/faint materials, no empty `d`, extent 999.7 of 1200 units (473px in the pane), all points inside the viewBox, `role="img"` with a label | D |
| SV-05 | Rings move independently and continuously: separate azimuth periods (24-37s), no shared axis, monotonic phase with no reset, geometry that differs from the static pose and two rings whose projected proportions diverge | same: frames advance, 4 sampled phases never decrease, ring 0 and ring 6 width ratios 1.378 vs 1.138 over 1.6s, rear ring `d` changes, exactly one sculpture in the document | D |
| SV-06 | On fine pointers the sculpture tilts gently toward the pointer (about 6-10 degrees, damped), continues its own rotation, never intercepts scrolling, and returns to rest when the pointer leaves; touch keeps autonomous motion | same: tilt 0.03-0.15 rad with the pointer in the upper-right, recovery to <0.02 rad after leaving, passive listeners with no `preventDefault`, pointer handler only created under `(hover: hover) and (pointer: fine)` | D |
| SV-07 | Motion lifecycle: the sculpture suspends when the hero is offscreen or the tab is hidden, pauses from the menu's motion switch, resumes from the same phase rather than wall-clock time, and cleans up on unmount without duplicate tickers | same: offscreen frames frozen 86 -> 86 and hidden 126 -> 126; resume advanced 0.79s across a 1.2s suspension; menu pause 2.82 -> resume 3.64 not 2.3; three /work<->/services round trips leave one sculpture with frames advancing and 0 console errors | D |
| SV-08 | Both themes are genuine counterparts: midnight surface with white type, pearl/coral rings and a luminous wine sphere in dark; white surface with midnight type, midnight/wine/coral contours and a pearl sphere in light; the saved theme is never written | same: light `rgb(255,255,255)`, dark `rgb(21,14,52)`; `--svc-orbit-pearl` and `--svc-sphere-edge` differ between themes; stored theme unchanged | D |
| SV-09 | Reduced motion disables the sculpture and all entrances while leaving a complete, attractive static object and fully visible copy; no trigger or ticker is created | same: 0 frames, running=false, ring `d` identical after 800ms, h1/links/rings present, headline opacity 1 | D |
| SV-10 | Responsive and accessibility: no horizontal overflow from 1920 to 320, the headline never exceeds the viewport, capability and destination controls keep a 44px target, focus is visible, enlarged text and short landscape stay in natural flow | same: nine widths 0 overflow, capability rows 56px, 3px focus outline via keyboard, 24px/32px root text no overflow, 844x390 natural flow | D |
| SV-11 | The Services route still exposes the six canonical destinations in the published chapter order, with the Mobile Applications chapter sharing the canonical Web & App Development route and no dead hash or fake button; the shared preview navigator is gone | same: 7 chapter links resolving to 6 unique `/services/<id>` hrefs in spectrum order, click lands on `/services/brand-design`, Back restores the hero; `e2e/capabilities.js` CP-14 0 failures | D |
| SV-12 | The delivery gates and evidence are clean: types, scoped ESLint, production build, diff check, zero new console errors, the headline rather than an image is the LCP candidate, frame pacing stays in budget, and the existing capabilities/service navigation still works | same: `tsc` clean, ESLint 0 errors, `pnpm build` 28/28 with `/services` static, `git diff --check` clean; LCP is the headline span at 740ms; median 16.7ms / p95 16.8ms / 1 dropped of 150 / 1.046ms orbit CPU; `capabilities.js` 0 failures; 10s + 6s MP4 evidence | D |

## V. Editorial service chapters (DEL-SVC-A2/A3)

DEL-SVC-A2/A3 replace the DEL-SVC-A1 shared-preview Expertise Navigator with
seven editorial chapters under the preserved Creative Spectrum hero: Brand
Design, UI/UX Design, Web Design & Development, Mobile Applications, SaaS
Design, Digital Marketing and Video & Motion. DEL-SVC-A4.1 hardens them with a
source-evidenced publication boundary (16 rendered capabilities, 30 pending
records retained but absent from the public HTML), stable chapter anchors,
complete no-JavaScript disclosure and print exposure, and an artwork-led natural
height. `e2e/services-chapters.js` passes 0 failures against the fresh
production build (:3100) and the dev server; `e2e/services-hero.js` (SV-01 to
SV-12), `e2e/capabilities.js` (CP-13/CP-14) and `e2e/services-process.js`
(PR-01 to PR-13) also pass 0 failures on the same build. Rows remain **D** under
the delivery-sprint policy because the consolidated matrix is not being rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| CH-01 | `/services` keeps the Creative Spectrum hero and adds exactly seven chapters in the approved order, with one h1, six chapter H2s, one Mobile H3, no shared navigator left in the document and every frozen homepage, navbar, footer, theme token and service-detail route untouched | `e2e/services-chapters.js`: 200, `data-chapter-id` order brand/ui-ux/web-development/mobile/saas/marketing/video, 0 navigator hooks, 7 motion wrappers, one h1; `capabilities.js` CP-13 0 failures | D |
| CH-02 | Only source-evidenced capabilities are published: the 16 records backed by `lib/services.ts`, the canonical service title or a published taxonomy label render; the 30 owner-confirmation records stay in the content model but are absent from the public HTML and client props; no replacement capability is invented to preserve a count | same: 16 rendered `[data-svc-cap-title]`; 30 pending titles absent from `page.content()` and the visible DOM; 7 chapter headings/intros/labels match the owner copy; Mobile publishes 0 rows, Web 1 | D |
| CH-03 | Capability identity is unique and keyed: 16 published rows, unique panel ids across the page, every `aria-controls` resolving to an existing panel, every collapsed panel inert, and six static `<noscript>` lists mirroring the published records | same: 16 rows, no duplicate `panelIds`, every controls target found, all collapsed rows inert with height <= 1px; 6 static lists, 16 static descriptions | D |
| CH-04 | All six canonical service destinations resolve, the unknown slug returns a deterministic 404, the Mobile chapter shares the Web route rather than inventing a service, and a chapter link plus Browser Back restore the hero | same: six routes 200 with `[data-service-detail]`, `/services/not-a-real-service` 404, unique href order, click lands on `/services/ui-ux-design`, Back restores `[data-svc-hero]` | D |
| CH-05 | Artwork alternates left/right with the approved 4:5 cover per chapter, the first chapter leads with Brand Design, and the Mobile Applications subsection renders as a compact band without repeating the Web & App artwork or inventing an asset | same (DEL-SVC-A5): six 4:5 covers left/right of the copy, ratio 1.25 ±0.01, six loaded images whose `currentSrc` matches the canonical cover directories; Mobile has no figure, keeps its H3/anchor and shows only the parent-service link | D |
| CH-06 | Desktop geometry at 1440x900 matches the editorial targets: 1200-1280px measure, 520-620px artwork, 44-58px headings, 15-17px introductions, 48-60px capability rows and 80-112px chapter padding, with artwork and copy top-aligned; the compact Mobile band uses its own smaller scale | same: 1200px measure, 587px artwork, 51.84px headings, 15.12px intros, 56px rows, 104px padding, tops within 2px; Mobile 279.9px tall, 60px padding, 46px H3, no artwork/rows | D |
| CH-07 | Chapter height is artwork-led and natural, not a fixed block: all seven chapters measure 993px because the 4:5 artwork is taller than the shortened published lists, Web has one row and Mobile zero, no inline height/min-height exists and chapters never overlap | same: 7 x 993px, Web rows 1 / Mobile rows 0, no inline height/min-height, zero overlap between consecutive chapters | D |
| CH-08 | Capability disclosure works with mouse, keyboard and touch: real buttons with `aria-expanded`/`aria-controls`, one open row per chapter, Enter opens, Escape closes and returns focus, rapid input settles on the last activation and expanding content refreshes scroll positions | same: brand has 4 rows, first click opens one panel, the second chapter keeps its own open row, Escape returns focus to "Graphic design", 4 rapid clicks leave exactly row 02 open, the panel grows to 68px and the capability column to 375px while the artwork-led page height stays 9801px | D |
| CH-09 | Artwork feedback is restrained and isolated: 1.035 hover scale, pointer tilt within 3 degrees, recovery to rest after leaving, and a frame, copy and page layout that never move | same: hover matrix 1.035, tilt under 3 degrees with nonzero response, reset to `0deg` and identity within 700ms, frame/copy coordinates unchanged | D |
| CH-10 | Each chapter reveals on scroll with a directional clip-path, a 1.06 to 1 image settle, staggered capability rows and no rewind of content already on screen; the staged copy uses opacity rather than `visibility: hidden`, so keyboard focus can reach a below-fold chapter and its `focusin` completes the timeline | same: below-fold chapter title starts at opacity 0 with `visibility: visible`, settles to visible with `clip-path: none`/`inset(0%)` and identity transform, all rows visible; 24-tab walk reaches `brand-design` and completes it | D |
| CH-11 | The pages are genuine light/dark counterparts with theme-aware separators and the established Clash Display / Montserrat type, without writing the saved theme or forcing a surface | same: light `rgb(255, 255, 255)`, dark `rgb(21, 14, 52)`, differing separator colours, heading font family Clash Display | D |
| CH-12 | Responsive, enlarged-text, short-landscape, reduced-motion and no-JavaScript visitors all get a complete chapter experience: no overflow 1920-320, stacked copy-above-artwork below 1024, full-width rows on phones, no required hover, complete headings, artwork, published capabilities and destinations without JavaScript | same: nine widths 0 overflow and rows >=44px, natural stacking, 24/32px root text no overflow, 844x390 in flow, reduced motion no transform/perspective, no-JS 7 chapters / 16 interactive rows / 16 static rows / 7 links / 7 loaded images / 0 expanded, interactive list `display:none` and static list `display:block` | D |
| CH-13 | The delivery gates, runtime budget and evidence are clean: TypeScript, scoped ESLint, production build, diff check, zero new console errors, one sculpture, one orbit ticker and scroll frame pacing at or below the A1 baseline | same: `tsc` 0, ESLint 0, `pnpm build` 28/28, `git diff --check` clean; 1600px hero window median 16.7ms / p95 33.3ms / 7 dropped of 120, 8901px full-page scroll median 16.7ms / p95 16.9ms / 5 dropped of 600, 0.82ms orbit CPU; page 9801px; 0 console errors; overview, 7 chapter captures, interaction, tablet/mobile, reduced/no-JS/print and an 8.2s MP4 | D |
| CH-14 | Chapter anchors are stable and collision-free: `brand-design`, `ui-ux-design`, `web-development`, `mobile-applications`, `saas-design`, `digital-marketing` and `video-motion`; the Web chapter id is distinct from the `/services/web-app-development` route; direct hash entry clears the fixed navbar | same: 7 unique section ids, one `getElementById` per id, `/services#<id>` lands with the section top at 126px (88-128px scroll margin) and inside the viewport, hash preserved, 0 overflow, 0 console errors | D |
| CH-15 | Printing exposes complete published content without depending on a scroll trigger or the live theme: all 16 capability panels open, all 16 descriptions present, all seven 4:5 artwork frames keep their height and loaded covers, and the process static list replaces its interactive layer | same: print media at 1440x900; title/intro/rows visible, 16/16 descriptions, 0 clipped frames, 7 frames at 734px, 7 covers loaded, process static visible / interactive hidden / 5 stages, 0 overflow | D |

## W. How We Create — the Creative Thread (DEL-SVC-A4.1)

DEL-SVC-A4.1 adds the five-stage How We Create section after Video & Motion and
before the shared footer. `e2e/services-process.js` passes 0 failures against
the fresh production build (:3100); the development-only lifecycle check reports
one process trigger / eight total triggers before and after a `/` →
`/services` round trip. `e2e/services-chapters.js` (CH-01 to CH-15),
`e2e/services-hero.js` (SV-01 to SV-12) and `e2e/capabilities.js` (CP-13/CP-14)
also pass 0 failures on the same build. Rows remain **D** under the
delivery-sprint policy because the consolidated matrix is not being rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| PR-01 | The section sits after the seven chapters and before the footer, keeps the theme-following header surface, exposes one H2, the approved eyebrow/heading/support copy and exactly five stages, five tabs, five panels and five illustrations | same: order check, `data-header-surface="inherit"`, one section H2, exact copy, 5/5/5, one track and one active path, `role=tab`/`tabpanel`, every `aria-controls`/`aria-labelledby` resolving, 0 overflow | D |
| PR-02 | Forward scrolling draws the coral thread progressively and moves the section through all five stage states without pinning, snapping or a second scroll system | same: 0.02/0.27/0.52/0.77/0.98 map to Discover/Define/Create/Refine/Deliver; `stroke-dashoffset` 0.979/0.730/0.479/0.230/0.020; exactly one active tab, panel and illustration each time | D |
| PR-03 | Reverse scrolling retracts the thread and restores the earlier stages in the same order | same: 0.98 → 0.02 restores stages 4 → 0 with offsets 0.020 → 0.979; no stale panel or illustration | D |
| PR-04 | Manual selection owns the stage until a different meaningful scroll-stage boundary is crossed, never moves the page, and releases back to scroll | same: at stage 2 click Deliver → stage 4 with line 0 and scrollY unchanged 8061; +40px within stage 2 keeps Deliver; crossing to stage 3 shows Refine at offset 0.230; clicking Discover retracts the thread to 1 with no page jump | D |
| PR-05 | Rapid selection settles on the last activation with exactly one selected tab, one visible panel and one visible illustration | same: four rapid clicks ending on Discover → Discover, one panel, one illustration; a following Create click → Create at offset 0.500 | D |
| PR-06 | The stage markers are real keyboard controls with a visible focus treatment and no page movement | same: ArrowRight → Define, End → Deliver, Home → Discover, ArrowLeft clamps at Discover, Enter/Space selects Create; 3px focus outline; scrollY unchanged | D |
| PR-07 | Light and dark are genuine counterparts without forcing the theme: the same thread, markers and illustrations read on both surfaces | same: light `rgb(255,255,255)` / midnight ink, dark `rgb(21,14,52)` / white ink; coral thread and marker `rgb(255,28,67)` in both; differing track and panel surfaces | D |
| PR-08 | Desktop, tablet, phone, enlarged text and short landscape stay complete and overflow-free: the horizontal thread is used at 768px and above, the vertical static thread below | same: 1440/1024/834/768 interactive with 44x44 tabs and labels inside the viewport; 430/390/320 static with 5 titles, descriptions and illustrations; 24/32px root text no overflow; 844x390 natural flow at 912px section height | D |
| PR-09 | Reduced motion keeps the complete thread, creates no ScrollTrigger, removes marker transitions and applies manual stage changes immediately | same: initial Discover with offset 0, 0 process triggers via the development hook, 0s transitions, Deliver applied at opacity 1 within 60ms and the thread stays complete | D |
| PR-10 | No JavaScript gets the complete five-stage process in semantic reading order with its illustrations, and the interactive layer is hidden | same: interactive `display:none`, static list `display:block`, 5 stages / 5 descriptions / 5 illustrations, 0 overflow | D |
| PR-11 | Printing exposes the complete process and the chapter artwork without GSAP-hidden states | same: interactive hidden, static list visible, 5 stages, all titles/descriptions visible, 5 illustrations, all seven chapter covers loaded and frames 734px, 0 overflow | D |
| PR-12 | Lifecycle cleanup leaves one process trigger and no duplicate section, thread or ticker after route navigation | same: dev hook `triggers()=1`, `total()=8`, hook removed on `/`, back to `/services` restores 1 section / 1 thread / 1 trigger / 8 total, 0 console errors | D |
| PR-13 | The delivery gates, geometry, frame pacing and evidence are clean | same: `tsc` 0, ESLint 0, `pnpm build` 28/28, `git diff --check` clean; page 9801px, section 1042px, interactive root 624px; process-window median 16.7ms / p95 16.9ms / 1 dropped of 240; 6.7s MP4; 0 console errors | D |

## X. Expertise in Action — Creative Proof (DEL-SVC-A4.2)

DEL-SVC-A4.2 adds a compact three-project evidence section after the Creative
Thread and before the shared footer. It reuses the canonical `lib/work.ts`
projects and covers, and validates each expertise association against the
matching `lib/case-study.ts` record at module load. `e2e/services-proof.js`
passes 0 failures against the fresh production build (:3100); the
development-only lifecycle check reports one section trigger / nine total before
and after a `/` → `/services` round trip. The hero, seven chapters, 16 published
capabilities, Creative Thread and shared footer are unchanged. Rows remain **D**
under the delivery-sprint policy because the consolidated matrix is not being
rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| PRF-01 | The section sits after How We Create and before the footer, keeps the theme-following header surface, exposes exactly one H2 and three project H3s, and renders the approved eyebrow/heading/support copy plus the closing link | same: `hero > chapters > process > proof > footer` measured in order, `data-header-surface="inherit"`, one H2 / three H3, exact copy, four links in the section, 0 overflow | D |
| PRF-02 | Every project is a valid canonical identity that resolves its name, route and cover from `lib/work.ts`; each card has exactly one semantic link to `/work/[slug]`, a clear accessible name, and no nested interactive element | same: Right Sight / Dipakkhik / Project WE in order; hrefs `/work/right-sight`, `/work/dipakkhik`, `/work/project-we`; `aria-label` "View … project"; one link and zero nested interactive nodes per card; unique slugs | D |
| PRF-03 | Each expertise association and caption is supported by the matching case study, and the visible copy contains no metric, total, client outcome, performance result or numeric claim | same: module-load guard requires every expertise fragment in the recorded introduction/scope/services/deliverables; captions limited to recorded identity, typography and campaign themes; section text contains no digit and no ROI/metric/conversion/engagement/follower/revenue/award/client/year/case wording; 16 published capabilities remain the only capability rows | D |
| PRF-04 | Artwork comes only from the approved canonical cover with the current revision, at its native ratio; no replacement, generated, cropped-away or stretched asset is introduced | same: three loaded covers, decoded src matches `/work/<slug>/cover.png` and revision `20261128`, source attributes 1254x1254 (the optimizer serves the displayed variant), rendered frames square within 2%; no other artwork source in the section | D |
| PRF-05 | Desktop at 1440x900 is a compact asymmetric composition: 1200px measure, a ~40% dominant panel, two ~28% supporting panels, a visible stagger, a 700-1000px section and artwork-led heights without overlap | same: measure 1200; lead 485px (0.404 share), supports 326px each (0.272); second support offset 75px; section 948px; page 10749px; lead/aside columns do not overlap | D |
| PRF-06 | The entrance is scoped, static-first and keyboard-safe: the below-fold section is staged at load, reveals its copy, directional artwork masks, artwork settle and staggered captions on scroll, then clears every hidden style; focus inside the section completes the reveal | same: initial frames clipped and captions under 0.5 opacity; after scroll all clips `none` and captions 1; one section trigger / nine total in dev; focusing a card at the top completes the timeline and the artwork/caption are visible | D |
| PRF-07 | Hover feedback is restrained and isolated: ~1.04 artwork scale inside a stationary frame, coral name, directional arrow movement, no caption or layout movement, and full recovery after leaving | same: image matrix scale 1.04; frame absolute position identical before/during hover; arrow translated 3px/-3px; name `rgb(255,28,67)`; recovery to scale 1 | D |
| PRF-08 | Every project and the closing link are real keyboard targets with a visible focus treatment | same: Shift+Tab from the CTA reaches the last project link with `:focus-visible` and a 3px solid outline; CTA focus ring present; all four section links have `tabIndex >= 0` and are visible | D |
| PRF-09 | The three project links and Explore our work resolve to the correct existing destinations | same: `/work/right-sight`, `/work/dipakkhik`, `/work/project-we` and `/work` return 200 with the matching project heading | D |
| PRF-10 | Light and dark are genuine counterparts without forcing the theme: the same composition, captions and coral accent read on both surfaces | same: light `rgb(255,255,255)` with midnight names and `rgb(217,20,56)` accent; dark `rgb(21,14,52)` with white names and `rgb(255,28,67)` accent; no written theme class | D |
| PRF-11 | Desktop, tablet and phone keep the composition complete and overflow-free: three columns at 1024+, lead-plus-single-aside at 640-1023, one column below 640, native-ratio artwork throughout | same: nine widths 1440/1280/1024/834/768/640/430/390/320 with 0 overflow; lead/aside side by side at 1024-640 and stacked at 430-320; every caption present and unclipped | D |
| PRF-12 | A touch visitor can reach a project with one tap and does not depend on hover | same: 390px touch context, tap on Dipakkhik lands on `/work/dipakkhik` with the matching heading | D |
| PRF-13 | Reduced motion presents the complete section immediately with no entrance trigger and no artwork movement | same: three projects, captions and artwork visible at opacity 1 with no clip; 0 section triggers via the development hook | D |
| PRF-14 | Without JavaScript every project, caption, artwork and link is present in reading order | same: three items with names/captions/hrefs, unclipped artwork frames, CTA `/work`, 0 overflow | D |
| PRF-15 | Enlarged root text at 24px and 32px keeps all captions readable and the page free of horizontal overflow on desktop and mobile | same: 1440/24, 1440/32, 390/24 and 390/32 with 0 overflow, no clipped caption and non-zero artwork | D |
| PRF-16 | Printing exposes the complete section without depending on the live theme or a GSAP-hidden state | same: print media freezes the white surface and midnight ink, all three titles/captions visible, clips `none`, illustrations loaded at non-zero width, 0 overflow | D |
| PRF-17 | Route navigation cleans up the section, its trigger and its development hook, and Back restores exactly one visible section and one trigger without duplicates | same: dev hook 1 trigger / 9 total; after client navigation the hook is gone and the cached route tree is hidden (`display:none`, 0 client rects); Back restores 1 visible section / 3 items / 1 trigger / 9 total; 0 console errors | D |
| PRF-18 | The delivery gates, runtime budget and evidence are clean | same: `tsc` 0, scoped ESLint 0, `pnpm build` 28/28, `git diff --check` clean; section 948px, page 10749px; proof-window median 16.7ms / p95 17.0ms / 4 dropped of 240 after cover warm-up; 0 console errors; desktop light/dark, hover, keyboard focus, tablet, mobile, reduced, no-JS and a 5.9s MP4 | D |

## XI. Services Testimonial Integration (DEL-SVC-A4.3)

DEL-SVC-A4.3 mounts the existing DEL-04 / DEL-04.2 component on `/services`
between Expertise in Action and the shared footer. There is one collection,
one approval gate, one carousel and one video dialog across `/` and `/services`.
`e2e/services-testimonials.js` passes 0 failures against the development
fixtures (three, one and the homepage), and the fresh production run reports no
section on either route and the unchanged 10749px page height. The reported
"custom cursor above the lightbox" defect could not be reproduced: the
repository has no custom cursor implementation and the dialog is a native
`:modal` top-layer stage. Public testimonial publication remains **BLOCKED**
because no owner-approved records or media exist. Rows remain **D** under the
delivery-sprint policy because the consolidated viewport matrix is not rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| TST-01 | On `/services` the testimonial section sits after Expertise in Action and before the shared footer, in the required order, with the approved eyebrow, heading and support copy | same: `hero > chapters > process > proof > testimonials`, proof bottom 9921.8 = section top, section bottom = footer top; copy "Client relationships", "Good work. Better relationships.", full support sentence; one H2 | D |
| TST-02 | The homepage and Services route consume the same testimonial collection; the homepage order and appearance are unchanged | same: three identical fixture quotes on both routes; homepage order `hero > next-level > selected-work > studio > capabilities > testimonials`; one section per route | D |
| TST-03 | Production publishes only approval-approved records and reserves no empty layout when none exist | same: fresh production `/services` has no `[data-testimonials]`, page height 10749px (identical to A4.2), proof bottom = footer top, no fixture or `data-tt-*` string in `/services` or `/` HTML | D |
| TST-04 | Development fixtures stay clearly distinguishable and never pass the publication filter | same: `data-tt-fixture="true"`, "Fixture" badges on both media panels, placeholder names, no section banner; production HTML contains none of the fixture strings; `TESTIMONIALS` remains empty | D |
| TST-05 | The desktop composition is the approved editorial split header plus a horizontal carousel with a deliberate next-card preview, inside the suggested measure and height | same: 1440x900; measure 1280; card 940x475.2; gap 28.8; section 1020.3px; second card previews past the track edge; page 11770px in development | D |
| TST-06 | Previous/next controls, disabled boundaries and the 01/03 counter reflect the actual position | same: start 01/03 with previous disabled; next to 02/03 then 03/03 with next disabled; previous returns; track scroll settles at each card offset | D |
| TST-07 | Rapid navigation overwrites safely and settles on the last requested card | same: two forward presses 60ms apart from 01 settle at 03/03 with next disabled and scrollLeft at maxScroll | D |
| TST-08 | The horizontal track is keyboard operable with arrow/Home/End keys and has an accessible carousel contract | same: role region, `aria-roledescription="carousel"`, label "Client testimonials", tabIndex 0; Home/ArrowRight/End/ArrowLeft settle at 02/03 | D |
| TST-09 | The carousel never steals vertical scrolling: a wheel or vertical touch over the track moves the page, a horizontal swipe moves only the track | same: wheel over the track 9933 -> 10330 page Y with track X unchanged; 390px horizontal touch swipe moves the track 245px with page Y within 2px; vertical swipe moves the page | D |
| TST-10 | The shared cinematic lightbox opens from the card thumbnail into one centered, authentic-ratio player that fits the viewport | same: native `:modal`, transparent stage, one player, `/video/creative-cat-showreel.mp4`, 1180.8x664.2 centered at 720/450, radius 8px, `object-fit: contain`, 82vw cap, dark 0.92 scrim with blur, floating 48px close | D |
| TST-11 | Opening is a measured thumbnail-to-video expansion with no blank-frame flash or off-center placement | same: at 130ms the decorative poster is `display:block`, starts at the card frame (425x465) and covers it, scrim fading in, player opacity 0; settled poster `display:none` | D |
| TST-12 | Playback is native and the modal owns scroll, Lenis and focus while open | same: single player plays to 0.32s; html and body `overflow:hidden`; Lenis stopped; scroll position unchanged; focus inside the dialog; no horizontal overflow | D |
| TST-13 | Escape, the close control, backdrop click and rapid double-Escape all pause immediately, reverse or fade out, release locks and restore focus | same: close starts with player paused and poster reverse-visible; every path removes the dialog, clears html/body overflow, restarts Lenis and returns focus to the originating play control | D |
| TST-14 | The lightbox lifecycle survives route unmount and repeated use on the homepage | same: client navigation to `/` leaves the cached dialog closed, 0x0, paused, locks released and Lenis running; a fresh homepage open/settle/Escape leaves zero open or visible dialogs and locks released | D |
| TST-15 | Light/dark, tablet, mobile, enlarged text, reduced motion and no-JS keep the section complete and overflow-free | same: light `#f7f6f3`/white card, dark `#150e34`/`#1e1642`; 834px card 650.5x430, section 868.5; 390px card 350x614 stacked, close 46px inside the safe area; 24px root text section 1125.2 with no clipping; reduced motion has no card transform and a 195ms direct close; no-JS keeps quotes and the MP4 href; 0 overflow everywhere | D |
| TST-16 | The reported custom-cursor defect is either corrected or honestly unconfirmed, the frozen neighbours still behave, and the gates are clean | same: 0 custom-cursor nodes, unused `--z-cursor: 60`, `:modal` top layer, only dialog/html nodes at four probed points, native pointer visible - reported unconfirmed with no speculative edit; process 5 tabs / 1 active / tab 3 -> `create`, proof 1 trigger and 10 total at mount, 3 canonical links; `tsc` 0, scoped ESLint 0 errors, `pnpm build` 28/28, `git diff --check` clean | D |

## XII. Curiosity Is Welcome — Services FAQ (DEL-SVC-A4.4)

DEL-SVC-A4.4 closes the Services page with a compact editorial FAQ after the
optional testimonial section. Seven candidate questions were resolved against
the repository: three are fully supported and published; four pricing, process,
timeline and contact questions remain pending because the repository contains no
approved policy or working channel. `e2e/services-faq.js` passes 0 failures in
development and on the fresh production build. The section is 832px tall, the
development page is 12602px, production is 11581px, and production moves from
Expertise in Action at 9921.8px straight into the FAQ with no testimonial gap.
Rows remain **D** under the delivery-sprint policy because the consolidated
matrix is not rerun.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| FQ-01 | The FAQ sits after the optional testimonial section and before the shared footer; in production without approved testimonials, Expertise in Action meets it with no empty band | same, re-measured in DEL-SVC-A5: dev order `hero > chapters > process > proof > testimonials > faq`, testimonial bottom 10228.7 = FAQ top; production order `hero > chapters > process > proof > faq`, proof bottom 9208.4 = FAQ top, FAQ bottom 10040.4 = footer top, page 10868px | D |
| FQ-02 | The approved eyebrow, two-line heading with coral full stop, supporting copy and optional caption are exactly as specified | same: "GOOD QUESTIONS. CLEAR ANSWERS." (rendered uppercase), "Curiosity is" / "welcome." as two `display:block` lines, full support sentence, "STAY CURIOUS / KEEP CREATING" | D |
| FQ-03 | Only fully supported records publish; pending business-policy questions and their owner notes never reach the public HTML or the client bundle | same: 3 published rows (`faq-services-offered`, `faq-previous-work`, `faq-specific-service`), numbered 01-03; four pending questions and four pending-reason fragments absent from `document.body.innerHTML` | D |
| FQ-04 | Published answers assert only canonical services, the Work archive/case studies and the service-detail pages; no price, timeline, guarantee, revision, refund, maintenance, response-time, partnership, result, coverage or native-mobile claim appears | same: answers limited to `lib/services.ts`, `app/work`, `app/services/[slug]`; a forbidden-claim scan over the visible FAQ text finds none of guarantee / unlimited revisions / free consultation / refund / response time / maintenance / partnership / native app / minimum budget | D |
| FQ-05 | On load the first published question is open, the other two are closed, and native expanded state is accurate | same: `[true,false,false]`; state attributes `open,closed,closed`; first row 177.4px tall vs 73px collapsed rows | D |
| FQ-06 | Selecting another question opens it and closes the previous one; selecting the open question closes it; only the selected row shows the coral minus | same: switch reaches `[false,true,false]` after the 300/340ms close/open overlap; second press reaches `[false,false,false]`; selected icon `rgb(217,20,56)`, closed icons transparent; no nested interactive control inside any summary | D |
| FQ-07 | Expansion uses measured natural height, the question stays stationary, and rapid or interrupted input recovers without stale inline heights | same: open row height 187 vs summary 73; opening from all-collapsed moves its summary by <=1px; three selections in 100ms settle on the last with no inline height; an opening row pressed again recovers to closed | D |
| FQ-08 | The disclosure is keyboard operable with native semantics, a visible focus ring and a logical tab order that skips closed answer content | same: Shift+Tab reaches summary 2 with `:focus-visible`, 2px solid outline; Space opens and Enter closes; Tab from a closed summary goes to the next summary, and from an open summary to its `/work` link then the next summary | D |
| FQ-09 | Collapsing an answer that owns focus returns focus to its question; the verified internal destination resolves | same: link focused inside row 2, programmatic summary activation closes it and focus lands on that summary; "Explore the work" is `/work` and the Work archive renders with 0 overflow | D |
| FQ-10 | Desktop composition is an asymmetric editorial split within the proposed geometry | same: 1200px measure, 423.2/690.5px columns (38/62 of the available width), 86.4px gap, 74.88px heading, 19.44px questions, 15.12px answers, 73px collapsed rows, 832px section | D |
| FQ-11 | Light and dark are genuine counterparts with readable contrast and coral active accents, without forcing a theme | same: light white surface / midnight ink / `rgb(217,20,56)` active icon; dark `rgb(21,14,52)` surface / white ink / `rgb(255,28,67)`; theme class unchanged by the section | D |
| FQ-12 | Tablet and mobile keep the complete FAQ readable, touch-friendly and free of horizontal overflow; decorative artwork is omitted when space is tight | same: 834px stacked section 758.1px with artwork `display:none`; 390px single column 792.7px, every summary >=44px, artwork hidden, a touch tap opens row 3, 0 overflow | D |
| FQ-13 | Enlarged root text and short landscape grow naturally without clipping, overlap or overflow | same: 24px section 933.3px with no question/indicator overlap; 32px section 1267.4px; 844x390 section 760px; every summary >=44px; 0 overflow in all three | D |
| FQ-14 | Reduced motion removes the entrance transform and toggles disclosure immediately while keeping the complete artwork | same: 0 section triggers via the dev hook, `data-faq-motion="off"`, no transform on reveal/row/art, toggle settles within 60ms, no inline height, artwork opacity 1 | D |
| FQ-15 | Without JavaScript the first answer is readable and every question operates through native disclosure, with accurate active indicators | same: initial `[true,false,false]`; native click opens row 2, icon becomes `rgb(217,20,56)`, answer copy present; pending questions still absent | D |
| FQ-16 | Print exposes every published question and answer, hides interaction chrome and uses a light surface without GSAP-hidden content | same: all three answers `display:block` with heights 92.4/102/67.6px, icons `display:none`, section background `rgb(255,255,255)`, all reveals visible, 0 overflow | D |
| FQ-17 | Navigation cleans up the section and its trigger, Back restores exactly one, and the runtime budget and gates are clean | same, re-measured in DEL-SVC-A5: dev hook 1 trigger / 11 total; after client navigation the hook is gone and the cached tree is hidden (0 rects); Back restores 1 section / 3 rows / 1 trigger / 11 total; disclosure completion no longer calls global `ScrollTrigger.refresh()`, so production FAQ window median 16.7ms / p95 16.9ms / 4 dropped of 240 (single-switch probe p95 50ms before, 16.9ms after); `tsc` 0, scoped ESLint 0 errors, `pnpm build` 28/28, `git diff --check` clean | D |

## XIII. Final Services Integration (DEL-SVC-A5)

DEL-SVC-A5 is a targeted hardening pass over the completed route: the Mobile
Applications chapter became a compact typographic subsection (no dedicated
artwork or approved mobile capability exists), the testimonial video guard now
requires synchronized WebVTT captions instead of accepting a transcript, the
Creative Thread eyebrow distinguishes approach from operational process, and a
global ScrollTrigger refresh at FAQ disclosure completion was removed after a
production profile attributed ~40-50 ms per refresh to it. No new section,
dependency, token or route was introduced.

Rows remain **D** under the delivery-sprint policy because the consolidated
historical matrix is not rerun. All listed checks were executed in this session.

| ID | Case | Evidence / script | Status |
|---|---|---|---|
| FIN-01 | The repository baseline, owner commit and content-publication counts match the source | same: `dev` / `a489bf1` at audit start with a clean tree; 46 capability records = 16 published + 30 pending; FAQ 3 published + 4 pending; 0 approved testimonials; no `public/service/mobile-applications/` directory | D |
| FIN-02 | Mobile Applications is a compact transitional subsection with its anchor and H3 preserved, no repeated Web cover and no invented capability rows | same: 279.9px at 1440 (was 993.3), `data-layout="compact"`, 0 rows, 0 figure, parent link `/services/web-app-development`, H3; 834/390/320/landscape stack title above intro; no fabricated content | D |
| FIN-03 | Sparse chapters were inspected without fabricating rows or shrinking type globally | same: published rows 4/1/1/0/4/3/3; six 4:5 covers at 587x733.7; no overlap, clipping or fixed heights; the only confirmed density defect was the Mobile chapter, which was compacted | D |
| FIN-04 | The final order, adjacency and both themes are stable across the complete route | same: dev `hero > chapters > process > proof > testimonials > faq` 11888px; production `hero > chapters > process > proof > faq` 10868px; FAQ top/bottom meet the previous section and footer within 2px; light/dark captured after full traversal | D |
| FIN-05 | The FAQ composition, native disclosure and the `/work` link target survive the pass | same: 832px section, 3 rows with the first open, 38/62 split and sculpture unchanged; the link now has a 24px minimum target with the same underline treatment; `services-faq.js` 0 failures in dev and production | D |
| FIN-06 | Approved audible testimonial video requires synchronized WebVTT captions; a transcript, a missing track, mute, malformed metadata or a silent claim cannot bypass the guard | same: data guard rejects speech/sound without captions, transcript-only, missing label/language, relative path and non-VTT; silent requires `silenceNote`; server check verifies the file exists under `public/`, parses `WEBVTT`, has a cue timing and cue text; isolated harness 13/13 checks 0 failures | D |
| FIN-07 | The caption track reaches the native player with correct language and label metadata | same: development fixture track `kind=captions`, `srclang=en`, `label=English`, `default`; `video.textTracks` 1 captions track in `showing` mode with 1 cue; muted playback keeps the track and cues | D |
| FIN-08 | The public Creative Thread does not present an unconfirmed workflow as a guaranteed operational process | same: eyebrow "Our creative approach" (was "Our creative process"); five qualitative stages only, with no duration, revision, price, outcome or guarantee added; owner confirmation remains recorded as pending | D |
| FIN-09 | Theme changes survive live capability, process and FAQ state and a service-detail round trip | same: dark switch keeps the expanded capability, one active process tab/panel and one open FAQ; detail route and Back stay dark; returning to light succeeds; no console errors | D |
| FIN-10 | The complete route is overflow-free and readable at every representative viewport and enlarged root text | same: 1920x1080, 1440x900, 1280x800, 1024x600, 834x1194, 390x844, 320x700, 844x390, 24px and 32px root; 0 horizontal overflow; compact band stacks below 1024; smallest target 166x24; FAQ meets the footer; no clipped headings/intros | D |
| FIN-11 | Every canonical service, chapter anchor, project destination, archive link and footer destination resolves; invalid slugs 404 | same: 6 detail routes 200 with `[data-service-detail]`; 7 anchors with 126px navbar clearance and one id each; 3 proof links and the FAQ `/work` link; footer `/work`, `/services`, `/about`, `/contact` 200; unknown slug 404; Back restores the route | D |
| FIN-12 | Structure, focus, contrast, targets, reduced motion, no-JS and print remain complete | same: 1 H1; 48 interactive AX nodes / 0 unnamed (52/0 with fixtures); contrast 7.56:1 on sampled body text; visible focus ring; 0 focusable content in collapsed capability panels; reduced motion 0 FAQ trigger; no-JS 7 chapters/6 loaded images/3 native FAQ rows; print 6 loaded artworks and 3 visible answers, controls hidden | D |
| FIN-13 | Performance stays in budget without GPU claims, and the FAQ refresh correction is measurable | same: production orbit p50 16.7 / p95 16.8-16.9; route scroll p50 16.7 / p95 16.8-33.3; FAQ p50 16.7 / p95 16.8-16.9 / <=4 dropped of 240; a focused single-switch probe improved from p95 50ms (9 frames >50ms) to 16.9ms (0 >50ms); dev modal p95 33.5; 2 long tasks (78/68ms) during a steady scroll; JavaScript timing only | D |
| FIN-14 | Route and dialog lifecycles leave no duplicate visible controls or retained locks | same: 7 chapters at mount; away tree 0 visible rects; Back restores 1 visible FAQ, 1 visible testimonial section in dev / 0 in production, 1 visible track / 0, no duplicate FAQ; dialog locks html/body and stops Lenis, Escape releases both | D |
| FIN-15 | The gates, suites and evidence are clean | same: `tsc` 0, scoped ESLint 0 errors (2 pre-existing `no-img-element` warnings), `pnpm build` 28/28, `git diff --check` clean; `services-hero`, `services-chapters`, `services-process`, `services-proof`, `services-testimonials`, `services-faq`, `services-final`, `services-final-performance` 0 failures in development and on the fresh production build; evidence under `tests/.local/out/services-final/` including two MP4s | D |

**Totals:** 58 currently verified, 10 historically passed, 199 deferred, 1 not yet
tested, 0 failed.

- 70 hero rows: 6+6+6+7+5+5+6+5+10+8+3+3.
- 198 delivery rows: NL-01 to NL-11, NLP-01 to NLP-10, SW-01 to SW-34, ST-01 to
  ST-08, CP-01 to CP-16, TT-01 to TT-13, SV-01 to SV-12, CH-01 to CH-15,
  PR-01 to PR-13, PRF-01 to PRF-18, TST-01 to TST-16, FQ-01 to FQ-17,
  FIN-01 to FIN-15 (all deferred).


## Script → case manifest

| Script | Cases | Notes |
|---|---|---|
| `e2e/hero-responsive-matrix.js` | RS-01…RS-10, AX-01…AX-08, AD-02, AD-06, MT-01…MT-03, MT-05, CAT-06, CO-01, CO-04 | Full matrix; ~170 screenshots; slowest script. |
| `e2e/hero-geometry-snapshot.js` | RS-01…RS-09, MT-01…MT-03, MT-05, CO-01 | Geometry JSON + per-viewport screenshots. |
| `e2e/hero-architecture-regression.js` | GL-01, GL-02, GL-03, GL-07, SC-01…SC-03, SC-05, CO-03, NV-01, NV-02, AD-04, AD-06, AX-06, AX-07 | The core static/enhanced regression. |
| `e2e/hero-listener-hygiene.js` | GL-05 | Listener/observer accounting. |
| `e2e/hero-cases-abc.js` | SC-06, AD-01, AD-02, PF-02, NV-01 | CLS + restoration cases. |
| `e2e/hero-content-fit.js` | AD-01, AD-03 | Required/navGap values. |
| `e2e/hero-static-fallback.js` | AD-04, RS-10 | Static sweep including short viewports. |
| `e2e/hero-cat-chromakey.js` | CAT-02, CAT-04 | Canvas vs poster extraction at p1. |
| `e2e/hero-cat-silhouette.js` | CAT-04, CAT-05 | WebGL `readPixels` silhouette. |
| `e2e/hero-entrance.js` | RS-02, AX-01 | Entrance sampling; ~30 s smoke test. |
| `performance/hero-frame-pacing.js` | PF-01 | 7 s traversal per run. |
| `accessibility/hero-enlarged-text.js` | AX-08, RS-02, RS-04 | Root-font matrix (zoom-equivalent). |
| `responsive/hero-mode-crossover.js` | AD-06, RS-08, RS-09 | Crossings during the entrance. |
| `responsive/hero-headline-candidates.js` | RS-02 | A/B/C line-width measurement. |
| `responsive/hero-artwork-occlusion.js` | CO-07, RS-06 | GDRI vs cat silhouette. |
| `responsive/hero-card-peek.js` | CO-06, CO-07 | Peek-percentage comparison. |
| `e2e/scroll-chrome.js` | NL-01…NL-06 | DEL-00/00.1 navbar progress + branded scrollbar. |
| `e2e/service-ribbon.js` | NL-07…NL-11 | DEL-00.2/00.2A/00.2B/00.2C/00.2D/00.2E placement, band/type proportions, mirrored separation, signed pointer deformation, loop, menu switch and fallbacks. |
| `e2e/project-aperture.js` | NLP-01…NLP-10 | DEL-00.3C opposing entrance, 0.01em tracking/width match, measured capsule aperture, one persistent video playing through expansion/reverse, deferred source and poster, stable caption, lens gating, pause lifecycle, asset hash, themes, sticky release, responsive/reduced/no-JS/touch and overflow. |
| `e2e/project-aperture-recording.js` | NLP-05, NLP-06, NLP-10 | 10.5s, 15fps MP4 of headline entrance → moving capsule → aperture expansion with playback → full-stage moving reel → exit. |
| `e2e/selected-work.js` | SW-01…SW-23, SW-25, SW-27, SW-28 | DEL-01A circular Zero reveal + DEL-01B fine-pointer 3D artwork-panel hover on the six subsequent projects, with Zero isolation, stationary captions, touching action, both surfaces, tablet/mobile/coarse-pointer/reduced/no-JS, the DEL-01D.2 full-width Work archive and local sequence, cinematic features, hover zoom, the editorial closing, routes and hero/aperture preservation (including the removed hero link). |
| `e2e/navbar-visibility.js` | SW-24 | Desktop hide/reveal, stop stability, 8px jitter tolerance, rapid reversal, menu open/close grace, focus reveal, route change, progress synchronization, the Work surface in both themes, reduced motion, no-JS and real mobile touch swipes. |
| `e2e/selected-work-recording.js` | SW-15, SW-17, SW-18 | 28.5s, 15fps MP4 from the showreel stage through the unchanged Zero reveal, alternating Right Sight/Sundarban perspective hovers, Splash perspective, recovery and the return to Zero. |
| `e2e/work-archive-recording.js` | SW-21, SW-22, SW-24, SW-27, SW-28 | Short 1440x900 MP4: theme-following archive scroll through the full-width feature / staggered pair sequence, artwork hover zoom and recovery, navbar hide/reveal, and the editorial closing. |
| `e2e/project-case-studies.js` | SW-29…SW-34 | DEL-02 shared case-study architecture, complete canonical cover framing, conditional content, 240px sticky rail and release, 58 provenance-labelled swatches, clipboard copy, Dipakkhik typography, canonical Next Project, themes, 1920/1024/834/390, reduced motion, no-JS, 404 and preserved archive/hero contracts. |
| `e2e/case-study-recording.js` | SW-29, SW-31, SW-32, SW-33 | 14.6s, 1440×900, 15fps MP4: introduction → About/Work Scope with the sticky rail → Creative Direction → Style Guide → Crimson `#DE1B52` copy → gallery → Next Project. |
| `e2e/studio-sculpture.js` | ST-01…ST-06 | DEL-STUDIO-B homepage section: placement, one-h2 structure, light/dark surfaces, 100svh sticky stage / 170svh runway / natural release, central stack → intermediate → final gaps and aspect, reverse scroll, independent sculpture-only introduction, pointer, pause, theme recolour while paused, context loss/restore, static fallback, no-WebGL, reduced motion, no-JS, enlarged text, tablet/mobile, overflow, retired lab routes and integrated RAF pacing. |
| `e2e/studio-recording.js` | ST-02, ST-03, ST-04, ST-06 | 15.5s, 1440×900, 15fps MP4: Selected Work exit → studio entrance, typography reveal → sculpture-only introduction → central stack → horizontal expansion → final reading state, then reverse to sculpture-only → natural release. |
| `e2e/capabilities.js` | CP-01 to CP-16 | DEL-03 / DEL-03A six-card capabilities section: placement/order, owner artwork and WebP derivatives, 3/2/1 geometry, 1200px perspective flip, hover reversal and stationary neighbours, stationary service link, separate keyboard/touch disclosure, six service routes, the Services index, 404 behavior, Browser Back, reverse copy, light/dark, entrance, reduced motion, no-JS, enlarged text, overflow and a 9.4s recording. |
| `e2e/testimonials.js` | TT-01 to TT-10 | DEL-04 testimonial carousel: finalized order, typed approval gate, fixture-marked development content, desktop/tablet/mobile geometry, next-card preview, previous/next boundaries, rapid overwrite recovery, keyboard, horizontal/vertical touch swipes, light/dark, reduced motion, no-JS, enlarged text, video-dialog lifecycle, zero overflow and the fresh-production publication gate. |
| `e2e/services-hero.js` | SV-01 to SV-12 | DEL-SVC-A1 Services hero: copy contract, measured geometry, static SVG sculpture and depth split, independent rotation and monotonic phase, pointer tilt/recovery, offscreen and hidden-tab suspension, menu pause with phase continuity, navigation cleanup, light/dark, reduced/no-JS, nine widths, enlarged text, short landscape, chapter destinations, LCP, frame pacing and two optional MP4s. |
| `e2e/services-chapters.js` | CH-01 to CH-15 | DEL-SVC-A2/A3 / A4.1 editorial chapters: order and copy, source-evidenced publication boundary, stable anchors, H2/H3 outline, canonical destinations and 404, artwork side/ratio/source, measured geometry, artwork-led heights, capability disclosure and rapid input, artwork tilt/recovery, entrance and focus reveal, themes, nine widths, enlarged text, short landscape, reduced/no-JS, print exposure, frame pacing and optional desktop/tablet/mobile/print/MP4 evidence. |
| `e2e/services-process.js` | PR-01 to PR-13 | DEL-SVC-A4.1 How We Create: placement/copy, five stages and illustrations, SVG thread, forward/reverse scrub, manual ownership and release, rapid selection, keyboard, themes, desktop/tablet/mobile, enlarged text, short landscape, reduced/no-JS/print, lifecycle, frame pacing and optional MP4/state evidence. |
| `e2e/services-proof.js` | PRF-01 to PRF-18 | DEL-SVC-A4.2 Expertise in Action: placement/copy, canonical identity and single links, evidence-based associations and claim boundary, artwork source/revision/native ratio, 40/28/28 geometry and section height, entrance/focus reveal, hover recovery, keyboard, destinations, themes, nine widths, touch tap, enlarged text, reduced/no-JS/print, lifecycle and frame pacing. |
| `e2e/services-faq.js` | FQ-01 to FQ-17 | DEL-SVC-A4.4 Curiosity Is Welcome: placement, approved copy, published-only boundary, native disclosure, one-at-a-time measured animation and rapid recovery, keyboard/focus restoration, themes, responsive/enlarged/short landscape, reduced/no-JS/print, destination, lifecycle and frame pacing. |
| `e2e/services-final.js` | FIN-01 to FIN-12, FIN-14 | DEL-SVC-A5 complete-route integration: light/dark overviews and seams, compact Mobile band, responsive matrix, enlarged text, theme changes during live interactions, six routes/seven anchors/footer destinations/404, structure/focus/contrast/targets, Accessibility tree names, reduced/no-JS/print and route restoration. |
| `e2e/services-final-performance.js` | FIN-13, FIN-14 | DEL-SVC-A5 performance and lifecycle probe: cold/warm artwork loading, orbit-only, scripted route scroll, FAQ disclosure, dev testimonial modal, long tasks, route/dialog lifecycle; JavaScript frame timing only. |
| `e2e/services-final-recording.js` | FIN-02, FIN-09, FIN-15 | DEL-SVC-A5 13.6s production/fixture MP4s at 1440x900/15fps: hero, compact Mobile band, capability disclosure, Creative Thread, proof hover, testimonial dialog (fixtures), FAQ disclosures and footer. |

Cases without a preserved script (H rows and shell cases) were verified by the
one-off probes in the temporary directory and by the HERO-06A/06B reports; they
need a new probe rather than an existing script when the consolidated QA pass
runs.

## Known gaps

1. Only Chromium was exercised; Firefox/Safari and iOS/Android devices are not
   covered.
2. Fractional CSS viewports are not drivable in this harness (Chromium rounds
   them); the fractional band edges are verified by construction only.
3. Actual browser page zoom is not driven; root-font injection is the
   zoom-equivalent and is labelled that way.
4. Four of five routes are placeholders, so route-level and content-level QA has
   not happened.
5. PF-03 (real-device performance) is deferred.
6. Captured artefacts still live in `%LOCALAPPDATA%/Temp/opencode/`; they are not
   in the repository.
