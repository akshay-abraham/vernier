# Vernier Roadmap

Active development roadmap for [akshayabraham.vercel.app](https://akshayabraham.vercel.app) (codenamed **Vernier**).

## Completed Foundations & Craft Passes

- **Architecture & Material System:** Astro 7 static output, Svelte 5 targeted islands, Tailwind CSS v4, TypeScript, `pnpm`, 100% self-hosted Fontsource webfonts, Signal Vermilion + Archival Alabaster + Anodized Carbon palette (zero purple, zero frosted glass outside the floating KDE terminal).
- **Homepage & Flagship Dossiers:** Interactive Role Dial, Arc-style tactile portrait & moment playing cards, GPU-isolated sticky cascading Flagship Dossiers (Lyra, Mitra, Blab, Rustle), build-time 53-week GitHub Oscillograph with curated organizations (`@lyraedu`, `@brave`, `@zen-browser`), moving 35mm standout film reel, and inline _The Economist_ SVG wordmark.
- **Screening Room 2.0 (`/watch`):** 215+ watched films and series with 3-tier personal verdicts (`Standout`, `Worth Watching`, `Pass`), custom machined dropdowns, smooth modal transitions, and local-only Movie Studio (`pnpm run films:studio`).
- **Field Journey (`/journey`):** Desktop side-by-side optical viewfinder and mobile sticky-top optical viewfinder with scroll-synced chapters, silky cross-dissolve frame transitions, and verified awards ledger.
- **Floating KDE Foot Terminal:** Desktop-only modernized Fedora 45 / KDE Plasma 6.8.4 / Kernel `7.3.10-300.fc45` shell with auto-`fastfetch` on launch, stateful `cd`/`eza`, Oh My Posh powerline prompt, curated Fedora repos, and `Ctrl+D` / `Ctrl+L` / `Ctrl+U` shortcuts.
- **Precision Resume & PDF (`/resume` + `Portfolio.pdf`):** One-page Swiss A4 print stylesheet and headless Chromium PDF generator with canonical clickable links.
- **Tactile Foley 2.0:** Zero-asset Web Audio studio engine with interactive first-visit audio shutter (2.6s auto-open fallback), card-flick, GitHub Lydian scrub, verdict signatures, and desktop-only hover whispers.
- **SEO / AEO / Google Images / Telemetry:** Vercel Web Analytics + Speed Insights (ClientRouter-aware), `sitemap-index.xml` with route priorities, dedicated `image-sitemap.xml`, `llms.txt` & `llms-full.txt`, bespoke `1200x630` OpenGraph cards per route, and verified `sameAs` + `rel="me"` entity graph.

---

## Up Next (Ordered Checklist)

### 0. Slice R5.9 · Interaction Polish (requested 2026-12-23)

- [ ] **Opening shutter redesign:** cleaner, more modern first-visit shutter. Fewer words, calmer hierarchy, one clear call to action (enter with sound), keep the 2.6s auto-open fallback and the click-to-unlock audio behaviour
- [ ] **Card foley rewrite:** replace `foley.cardFlick()` on the Hero portrait card and Moments cards. Current sound reads as cheap; needs a layered, physical card sound (soft lift on press, crisp snap on release, subtle pitch variance per card)
- [ ] **Shared-element transitions (card to modal and back):** the Watch film modal grows out of the clicked poster (for example _Wildwood_) and collapses back into that same poster on close. Same treatment for the Moments cards and the `/journey` viewfinder opening the Photo Lightbox. Build it as one reusable FLIP helper in `src/lib/` (measure the source rect, animate `transform` + `clip-path` only, honour `prefers-reduced-motion`, fall back to the existing fade when the source card is off screen)
- [ ] **Terminal `Ctrl+D` check:** headless test reported the window still mounted 420ms after `Ctrl+D` (`Ctrl+L` verified). Confirm by hand in a real browser; fix if it reproduces

### 1. Curate & Rate Cinema Collection

- [ ] Run `pnpm run films:studio` locally (`tools/movie-manager/`)
- [ ] Review and assign personal 3-tier verdicts (`Standout`, `Worth Watching`, `Pass`) and personal notes across watched films & series
- [ ] Commit updated `src/data/films.json`

### 2. Slice R6 · Signature Homepage Game & Procedural Vernier Companions

- [ ] Build lazy-hydrated (`client:visible`) **Resonance / Vernier Signature Game** island with tactile foley feedback
- [ ] Build 3 Lottie-grade procedural Vernier companions (`AK-CAT`, billowing `AK-WISP`, `AK-FOLD`) persisted across route transitions via `transition:persist="vernier-companion"`

### 3. Slice R7 · Scalable Writing Engine & Mobile Nav Expansion

- [ ] Ship `/writing` and `/writing/[slug]` MDX routes with `BlogPosting` JSON-LD and `/rss.xml` syndication
- [ ] Upgrade mobile expanding fan-out nav pill with a clean secondary drawer / 2-row expansion pattern once route count exceeds 5 icons

### 4. Launch, Indexing & Brand Presence

- [ ] Final OSS pass, merge `feat/astro-atelier` into `main`, and verify production Vercel deploy + Web Analytics / Speed Insights dashboards
- [ ] Rename repository & update GitHub metadata (`description`, `homepage`, `topics`) cleanly once live on `main`
- [ ] Submit updated `sitemap-index.xml` and `image-sitemap.xml` in Google Search Console and request priority indexing for `/` and `/journey`
- [ ] Update the `akshay-abraham` GitHub profile `README.md` to match the Vernier brand identity
- [ ] Design & update the LinkedIn profile cover banner to match Vernier
- [ ] Publish LinkedIn launch post showcasing Vernier with the high-resolution captures in `docs/screenshots/`
