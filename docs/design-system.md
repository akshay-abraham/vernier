# Quantalink v2: Master Architecture & Design System Specification

> **Status:** Slice 1 Complete · Ready for Slice 2  
> **Target Branch:** `feat/astro-atelier` (leaving `main` untouched until final sign-off)  
> **Stack:** Astro 7.5 (static output) + Svelte 5 islands + Vanilla TypeScript core + Tailwind CSS v4 + `pnpm`  
> **Hosting:** Vercel (static CDN, `$0` Hobby, zero runtime serverless overhead)

---

## 1. Brand Philosophy & Voice

### Aesthetic Direction: Signal Vermilion × Nothing × Teenage Engineering

A single, unified visual law governs every pixel, animation, audio cue, and page: **warm editorial cotton paper meets machined precision hardware**.

- **Strict Material Law (Zero Frosted Glassmorphism):** Zero `backdrop-filter: blur()` anywhere. Every surface is solid matte archival stock (`#F6F2E9` / `#FDFBF6` / `#ECE5D6`), anodized Carbon plate (`#161412`), or Deep Pine & Brass chassis (`#12352F` / `#E6B143`), bounded by crisp `1px` machined hairlines, chamfered optical corners, subtle dot-matrix engravings, and calibrated physical elevation shadows.
- **Intricate yet uncluttered:** High detail lives in alignment, micro-typography, calibrated hairlines, dot-matrix accents, subtle physical indicators, and responsive instrumentation. Never pack screens with visual noise or overlapping widgets.
- **Zero purple anywhere:** No purple, violet, or indigo hues in UI, illustrations, shadows, or code highlights.
- **Grounded, non-boasty voice:** Matter-of-fact, calm, direct prose. State concrete facts (what a system does, measured RAM, real recognition) without hype, buzzwords, or self-congratulation.
- **Zero em dashes (`-`):** Strictly prohibited across all copy, headings, metadata, and code comments. Use periods, colons, commas, or middots (`·`).
- **Quiet personal threads:** Building products (led by Lyra), reading _The Economist_ (about three years, previously _The Hindu_ as well), and part-time film criticism are woven with quiet sincerity rather than loud branding gimmicks.

### Core Token System (`src/styles/tokens.css`)

Every visual and canvas subsystem reads directly from one CSS token source via `getComputedStyle(document.documentElement)`, ensuring total consistency if tokens ever evolve.

| Token                | Value                    | Role                                               |
| :------------------- | :----------------------- | :------------------------------------------------- |
| `--bg`               | `#F6F2E9`                | Warm Alabaster cotton paper canvas                 |
| `--bg-deep`          | `#ECE5D6`                | Recessed drafting surface / card wells             |
| `--surface`          | `#FDFBF6`                | Elevated paper sheets & interactive panels         |
| `--ink`              | `#161412`                | Carbon ink (primary text, dark bands, console)     |
| `--muted`            | `#5F584F`                | Secondary copy & technical captions                |
| `--hairline`         | `rgba(22, 20, 18, 0.12)` | Precision grid & structural dividers               |
| `--hairline-strong`  | `rgba(22, 20, 18, 0.24)` | Active borders & instrument bezels                 |
| `--vermilion`        | `#E63B1E`                | Signature accent, LED indicators, active states    |
| `--vermilion-deep`   | `#B82910`                | High-contrast hover / text accent                  |
| `--pine`             | `#164A41`                | Secondary contrast, hardware/native craft surfaces |
| `--jade`             | `#2EE59D`                | Dark-surface live telemetry & terminal prompt      |
| `--gh-0` .. `--gh-4` | `#EAE2D3` → `#961D08`    | 5-step Signal Vermilion GitHub activity scale      |

### Typography & Monogram System

- **Display:** `Bricolage Grotesque` (500, 700, 800) for architectural headlines
- **Editorial Italic Accent:** `Instrument Serif` (italic 400) used sparingly for key nouns and titles
- **Body & UI:** `Plus Jakarta Sans` (400, 500, 600, 700) for crisp legibility on essays and cards
- **Technical / Dot-Matrix Telemetry:** `JetBrains Mono` (400, 500, 600) for coordinates, timestamps, metrics, terminal, and index markers
- **Primary Mark:** Exact vector `ak.` squircle from `akshay-mono.svg` in **Accent Dot** mode (`#161412` squircle, `#F6F2E9` letters, `#E63B1E` dot) for navbar, favicon, and OG cards; **Cutout** mode for watermarks and résumé colophon.

### Global Interaction & Accessibility Invariants

1. **Mobile hover isolation:** Every hover state is strictly wrapped inside `@media (any-hover: hover)` so touch taps never leave stuck hover highlights.
2. **Reduced motion parity:** `@media (prefers-reduced-motion: reduce)` freezes canvas loops onto a crisp static composition, disables sheet-wipe curtains, and short-circuits icon stagger delays cleanly.
3. **Persistent shell across routes:** Astro `<ClientRouter />` with `transition:persist` keeps the orchestrated background canvas, navigation shell, Web Audio engine, and awakened companion uninterrupted across every route transition.

---

## 2. Rock-Solid `pnpm` Project Architecture

Designed from day one to scale smoothly from 0 blog posts to 100+, from 10 projects to 50+, and from 210 films to 1,000+ without structural rewrites.

```text
Quantalink/ (branch: feat/astro-atelier)
├── astro.config.mjs                 # Static output, Svelte 5, MDX, Sitemap, Tailwind v4
├── package.json                     # Strict pnpm scripts, engines, packageManager lock
├── tsconfig.json                    # Strict TypeScript + path aliases (@/*)
├── eslint.config.mjs                # Astro + TS + Svelte linting
├── vitest.config.ts                 # Unit tests for SEO graph, film sorting, physics, terminal
├── public/
│   ├── favicon.svg                  # Exact ak. Accent-Dot vector favicon
│   ├── robots.txt                   # Explicit Search + AI crawler directives
│   ├── fonts/                       # Self-hosted subset woff2 fonts (zero layout shift)
│   └── Portfolio.pdf                # Generated/updated resume artifact
├── scripts/
│   ├── fetch-github.mjs             # Build-time GitHub GraphQL contribution cache updater
│   └── check-copy.mjs               # Automated CI guard (no em dashes, valid links/frontmatter)
└── src/
    ├── assets/                      # Build-time Astro-optimized images (portrait, events, svgs)
    ├── content.config.ts            # Zod-validated Astro Content Collections
    ├── content/
    │   ├── projects/                # One .mdx file per project (lyra, mitra, blab, rustle, ...)
    │   ├── writing/                 # Future/near-future MDX essays (0 -> 1 -> 100+ auto-scaling)
    │   └── journey/                 # Structured milestones + event photography
    ├── data/
    │   ├── identity.ts              # Single source of truth for Person, sameAs, subjectOf, contact
    │   ├── films.json               # Static watched filmography ordered by release year
    │   ├── github-cache.json        # Build-time fallback snapshot of @akshay-abraham heatmap
    │   └── skills.ts                # Bidirectional Project <-> Capability patchbay registry
    ├── styles/
    │   ├── tokens.css               # Master colors, typography, motion curves, spacing
    │   ├── reset.css                # Clean baseline & print rules
    │   ├── chrome.css               # Header, Vernier ruler, curtains, mobile nav
    │   └── atelier.css              # Editorial primitives, dot-matrix accents, dossier stacks
    ├── lib/
    │   ├── seo.ts                   # Schema.org @graph builder + OpenGraph/Twitter helpers
    │   ├── foley.ts                 # Physically modeled Web Audio micro-foley synthesizer
    │   ├── field.ts                 # Orchestrated Compass + Resonance unified canvas engine
    │   ├── companion.ts             # Bespoke procedural Kinetic Companion renderer & AI state machine
    │   └── terminal-engine.ts       # Pure command parser + autocomplete + virtual filesystem
    ├── layouts/
    │   └── AtelierLayout.astro      # Master layout, meta tags, JSON-LD, persistent shell
    ├── components/
    │   ├── chrome/                  # Header.astro, MobileNav.ts, VernierRuler.astro, SheetCurtain.astro
    │   ├── icons/                   # Custom crisp inline SVGs (ak., GitHub, X, LinkedIn, Copr, crates.io, etc.)
    │   ├── home/                    # CoverHero, ManifestoBand, StickyDossier, GithubOscillograph, CinemaReel, ContactPortal
    │   ├── islands/                 # Svelte 5 interactive islands (strictly lazy-hydrated)
    │   │   ├── ResonanceGame.svelte
    │   │   ├── TerminalDrawer.svelte
    │   │   ├── SkillsPatchbay.svelte
    │   │   ├── ScreeningRoom.svelte
    │   │   └── CommandPortal.svelte
    │   └── shared/                  # Lightbox, CaseStudyMeta, WritingShelf (auto-adapting 0/1/3/10+)
    └── pages/
        ├── index.astro              # Home (Kinetic Cover, Manifesto, Dossiers, GitHub, Reel, Game, Contact)
        ├── projects/
        │   ├── index.astro          # Full catalog of all 10+ builds
        │   └── [slug].astro         # Deep editorial case study per build
        ├── journey.astro            # Story, personal pillars, 7-moment photo timeline, awards, setup
        ├── skills.astro             # Interactive Systems Patchbay
        ├── watch.astro              # The Screening Room (210+ films, release-year ordered)
        ├── writing/
        │   ├── index.astro          # Adaptive monograph index (graceful at 0, 1, 5, or 100+ posts)
        │   └── [slug].astro         # Tufte-sidenote MDX essay reader
        ├── resume.astro             # Print-perfect Swiss editorial monograph
        ├── terminal.astro           # Dedicated full-screen interactive terminal page
        ├── links.astro              # Event QR / link-in-bio portal
        ├── llms.txt.ts              # Build-time AEO/GEO concise brand summary
        ├── llms-full.txt.ts         # Build-time AEO/GEO complete structured dossier
        └── rss.xml.ts               # Auto-generated RSS feed for writing
```

---

## 3. Aggressive SEO, AEO & Entity Reconciliation Plan

### Google Ownership Verification (Preserved Untouched)

```html
<meta
  name="google-site-verification"
  content="-ggF-eMSfmD9YH-4yLzcQDEjUmv9WBmZuwxjsFAHifA"
/>
```

### Proper Schema.org `@graph` Architecture (`src/data/identity.ts` → `src/lib/seo.ts`)

Every URL is placed in its exact standard Schema.org slot so Google Knowledge Graph and AI Overviews reconcile **Akshay Abraham** (`alternateName: Akshay K Rooben Abraham`) as one verified person without diluting `sameAs`:

1. **`Person.sameAs` + HTML `<a rel="me">` (Official Personal Profiles Only):**
   - `https://github.com/akshay-abraham`
   - `https://www.linkedin.com/in/akshayabraham37/`
   - `https://x.com/Akshay_K_Ab`
   - `https://www.instagram.com/akshay.abraham/`
   - `https://crates.io/users/akshay-abraham`
   - `https://copr.fedorainfracloud.org/coprs/akshayabraham/`
2. **`Person.subjectOf` & `citation` (Third-Party Proof, Directories & Events):**
   - `https://aiboomi.org/event/startup-weekend-kochi-26/` (AIBoomi Startup Weekend Kochi: 1st Place among 81 teams and 194 participants)
   - `https://github.com/emmabostian/developer-portfolios?tab=readme-ov-file`
   - `https://portfolios.anav.dev/akshayabraham.vercel.app`
   - Verified LinkedIn milestone posts (AIBoomi, YC Startup School India, Hackfinity, Hack4Future)
3. **Linked Entity Graph (`@graph`):**
   - `#person` ↔ `#website` ↔ `SoftwareApplication` nodes (`Lyra`, `Blab`, `Rustle`, `Mitra`, `MNEMO`, `M57`, `Driver Guard`, `NEPHRA`) ↔ `ProfilePage` (`/journey`, `/resume`) ↔ `BlogPosting` (`/writing/*`) ↔ `BreadcrumbList`.
4. **AEO / AI Overview Crawlability:**
   - Auto-generated `/llms.txt` and `/llms-full.txt` built straight from `identity.ts` and Content Collections.
   - Semantic HTML5 landmarks, clean `<dl>` fact sheets, explicit canonical URLs, `@astrojs/sitemap`, and build-time Signal Vermilion OG cards (`satori` + `@resvg/resvg-js`).
   - Preserved permanent image redirects from the previous site so zero indexed Google image links 404.

---

## 4. Deep Engineering Specs for the 5 Signature Systems

### System A: Orchestrated Hybrid Atelier Field (`src/lib/field.ts`)

Instead of two disconnected animations layered on top of each other, both elements belong to **one unified physical vector field**:

- **Resonance Nodes** drift across the warm Alabaster canvas carrying a soft magnetic dipole charge (`+` Vermilion, `-` Pine) and gentle Langevin damping.
- **Drafting Compass Needles** sit on a subtle registration grid (`+` intersections). Each needle calculates the **vector sum** of (1) nearby passing Resonance Nodes, (2) the live pointer observer field, and (3) active radial shockwaves. As a node drifts past, surrounding needles smoothly bow and ripple in its wake.
- **Click & Game Shockwaves:** Clicking anywhere or capturing a node in `Resonance` fires a single radial pressure wave that both nudges particles and sweeps an angular pulse across the needle field.
- **Strict budget:** Pure vanilla Canvas, DPR capped at 2, pauses on `document.hidden`, static single-frame render under `prefers-reduced-motion`, `< 4 KB` gzipped.

### System B: Physically Modeled Web Audio Foley (`src/lib/foley.ts`)

Zero generic sine beeps, zero audio file downloads. Every sound is synthesized procedurally with Web Audio envelopes and biquad filters, strictly opt-in (`SFX OFF` by default until toggled):

- **Machined Detent (nav, tabs, patchbay switches):** 2.5ms band-passed white-noise click transient layered with a short pitched body resonance (`155Hz → 82Hz` over 18ms), modeled after physical rotary/push switches.
- **Cotton Paper Sheet Sweep (route transitions):** Bandpass-filtered pink noise gliding cleanly (`850Hz → 2100Hz → 650Hz` over 160ms).
- **Resonant Glass Harmonics (game combos):** Dual detuned FM partials (`1.0×` + `2.01×` harmonic ratio) with soft exponential decay mapped to an ascending Lydian pentatonic scale.
- **Terminal Keystroke Click:** Crisp 3ms mechanical switch pulse with slight pitch micro-variance (`±4%`) so typing feels genuinely alive.

### System C: Bespoke Kinetic Companion & Upgraded `Resonance` Game

**Learning from the legacy Lottie files without borrowing off-brand stickers:**

- What worked in `Space Cat.lottie` and `spooky_floating_ghost.lottie` was _expressive motion craft_: continuous floating bob, ear/limb anticipation, playful personality states (stalking, swooshing, curious cursor tracking, tap reactions), and the joy of a persistent visitor that stays with you across pages.
- What broke coherence was off-brand clipart styling and an 87 KB eager runtime.
- **Our bespoke replacement (`src/lib/companion.ts`):** A custom **Nothing / Teenage Engineering × Signal Vermilion** high-DPI Canvas/procedural kinetic companion, rendered with crisp dot-matrix LED eyes, articulated machined-paper geometry, smooth spring kinematics, velocity-based tilt/squash-and-stretch, blinking/emoting dot-matrix face states (`^_^`, `o_o`, `✦`), and perching behavior along section borders as you scroll.
  - Three distinct cohesive companions unlocked via `Resonance` (all sharing the exact Signal Vermilion + Carbon + Pine + Dot-Matrix hardware aesthetic): **01 · Dot-Matrix Cat (`AK-CAT`)**, **02 · Signal Wisp (`AK-WISP`)**, and **03 · Paper Glider (`AK-FOLD`)**.
  - Zero external runtime bloat, 100% visually unified with the entire site, persisted across routes via Astro `transition:persist`.

### System D: Kinetic Header & Mobile Navigation Consistency

- **Desktop (`>= 860px`):** `ak.` Accent-Dot monogram + live Kottayam IST telemetry pill on the left; magnetic Carbon sliding Vernier pill nav centered; compact `SFX` + `~/` Terminal + `⌘K` instrument controls on the right.
- **Mobile (`< 860px`):** Balanced single-baseline header with the `ak.` monogram badge on the left, compact Terminal/SFX pill, and your preserved **horizontal expanding pill nav** on the right (individually staggered fan-out delays, `transitionend`-synced dwell, route-change auto-flourish, zero flicker). When the mobile pill expands, the left badges smoothly yield opacity/pointer-events so nothing ever collides on narrow 360px screens.

### System E: The Screening Room (`/watch`) & Interactive Terminal (`~/`)

- **The Screening Room (`/watch`):**
  - Clean, quiet, non-boasty cinephile tone ("A running log of films and series I have watched and thought about").
  - All **210+ films and web series** (_Squid Game_, _Attack on Titan_, _Wednesday_, etc.) mixed in one unified list ordered strictly by **release date (2026 down to 1925)** in `src/data/films.json`, designed so adding a new entry is a single line.
  - **TMDB + ImageMagick Local Poster Pipeline (`scripts/sync-films.mjs` + `scripts/add-film.mjs`):**
    - Reads `TMDB_API_KEY` from `.env.local` (strictly `.gitignore`d, supports both v3 key and v4 Bearer token).
    - Supports `--limit N`, `--dry-run`, and `--force` so we first validate a small sample batch, refine matching/cropping quality, and then import all 210+ cleanly.
    - Fetches rich metadata (`releaseDate`, `mediaType`, `director`, `genres`, `language`, `runtime`, `tagline`, `tmdbId`) and runs **ImageMagick (`magick`)** to crop/strip every cover to a uniform `320x480` (`2:3`) local `.webp` (~12 to 18 KB) in `public/films/`.
    - Unreleased 2026 titles without a poster yet fall back cleanly to a matching typographic 35mm preview plate.
    - Every poster renders inside a disciplined Signal Vermilion optical frame (`loading="lazy"`, `decoding="async"`, zero CLS), filterable by **Decade, Genre, Language, Type (Film / Series), Density (`Small` / `Large`), and Search** (zero Pinterest clutter).
  - On the **Homepage**, `/watch` appears as a **quiet, tasteful animated horizontal filmstrip reel** (never loud or screaming) opening into `/watch`.
- **Interactive Terminal (`~/` drawer + `/terminal`):**
  - Carbon `#161412` chassis with Signal Vermilion + Jade prompt (`akshay@atelier:~$`).
  - Commands: `help`, `whoami`, `projects`, `open <project>`, `lyra`, `blab`, `rustle`, `watch [year|search]`, `economist`, `awards`, `github`, `links`, `sfx`, `companion`, `clear`, plus Tab completion and Up/Down command history.

### Visual Reference Compass (Learned Principles, Zero Frankenstein)

- **Nothing & Teenage Engineering:** Tactile instrumentation, dot-matrix micro-details, machined audio detents, hairline precision, zero clutter.
- **`anoopbuilds.in` & `/watch`:** Effortless developer terminal utility and grounded cinephile joy.
- **`chandan.studio` & TinkerHub / TinkerSpace:** Expressive visual pacing and energetic, art-directed photography woven into the layout rather than dumped into generic grids.
- **Unified Rule:** Every single reference is translated strictly through ONE visual grammar (Signal Vermilion cotton paper + Carbon ink + Deep Pine + custom typography + chamfered optical frames), keeping 100% coherence across every page.

### System F: Cohesive Visual Art & Imagery Law (Zero Pinterest / Zero Verbosity)

- **Anti-Generic / Anti-Pinterest Rule:** Never drop photos into generic masonry walls or alternating text-left/photo-right card stacks. Every image must obey the **Signal Vermilion × Nothing × Teenage Engineering** hardware-editorial framing language: calibrated aspect ratios, chamfered/notched optical apertures, registration hairlines, frame numbers (`FRAME 01/07`), and quiet precision captions.
- **Anti-Verbosity & Real Icons Rule:** Keep copy sharp, visual, and scannable. Bring crisp brand/system icons back across the **Interactive Skills Patchbay** (all 34 tools as tactile keycaps with icons), Contact Portal, Projects, and Terminal.
- **Radical Journey / Story Page (`/journey`):** Replaces the generic alternating timeline with a **Sticky Optical Viewfinder Stage** (desktop) and calibrated filmstrip (mobile). As the visitor scrolls through concise milestone chapters, one large architectural viewfinder frame shutter-transitions between your 7 real photographs with live optical metadata (`FRAME 01/07`, date, event), backed by a jumpable contact sheet and full-screen lightbox.
- **Radical Screening Room (`/watch`):** Uses TMDB metadata (**Decade, Genre, Original Language, Film/Series type, Director/Search**) as machined tactile filters over a disciplined, bezel-framed `2:3` poster index (never chaotic Pinterest clutter), with a clean Screening Pass detail drawer on click.
- **Bespoke Art Plates via Nano Banana (`image-generator`):** Custom raster visuals art-directed strictly to `#F6F2E9`, `#161412`, `#E63B1E`, and `#164A41` for flagship builds (`Lyra`, `Mitra`, `Blab`, `Rustle`, `MNEMO`, `M57`) and personal pillars, optimized at build time into AVIF/WebP via `astro:assets`.
