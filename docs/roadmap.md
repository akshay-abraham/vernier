# Vernier Roadmap

Active development roadmap for [akshayabraham.vercel.app](https://akshayabraham.vercel.app) (codenamed **Vernier**).

## Completed Foundations & Craft Passes

- **Architecture & Material System:** Astro 7 static output, Svelte 5 targeted islands, Tailwind CSS v4, TypeScript, `pnpm`, 100% self-hosted Fontsource webfonts, Signal Vermilion + Archival Alabaster + Anodized Carbon palette (zero purple, zero frosted glass outside the floating KDE terminal).
- **Homepage & Flagship Dossiers:** Interactive Role Dial, Arc-style tactile portrait & moment playing cards, GPU-isolated sticky cascading Flagship Dossiers (Lyra, Mitra, Blab), build-time 53-week GitHub Oscillograph with curated organizations (`@lyraedu`, `@brave`, `@zen-browser`), moving 35mm standout film reel, and inline _The Economist_ SVG wordmark.
- **Screening Room 2.0 (`/watch`):** 200+ watched films and series with 3-tier personal verdicts (`Standout`, `Worth Watching`, `Pass`), custom machined dropdowns, smooth modal transitions, and local-only Movie Studio (`pnpm run films:studio`).
- **Field Journey (`/journey`):** Desktop side-by-side optical viewfinder and mobile sticky-top optical viewfinder with scroll-synced chapters, silky cross-dissolve frame transitions, and awards ledger.
- **Floating KDE Foot Terminal:** Desktop-only modernized Fedora 45 / KDE Plasma 6.8.4 / Kernel `7.3.10-300.fc45` shell with auto-`fastfetch` on launch, stateful `cd`/`eza`, Oh My Posh powerline prompt, curated Fedora repos, and `Ctrl+D` / `Ctrl+L` / `Ctrl+U` shortcuts.
- **Precision Resume & PDF (`/resume` + `Portfolio.pdf`):** One-page Swiss A4 print stylesheet and headless Chromium PDF generator with canonical clickable links.
- **Tactile Foley 2.0:** Zero-asset Web Audio studio engine with interactive first-visit audio shutter (2.6s auto-open fallback), card-flick, GitHub Lydian scrub, verdict signatures, and desktop-only hover whispers.
- **SEO / AEO / Google Images / Telemetry:** Vercel Web Analytics + Speed Insights (ClientRouter-aware), `sitemap-index.xml` with route priorities, dedicated `image-sitemap.xml`, `llms.txt` & `llms-full.txt`, bespoke `1200x630` OpenGraph cards per route, and `sameAs` + `rel="me"` entity graph.

---

## Cutover

- [x] Finish the shutter, card transitions, sound, mobile Journey and graphics fixes.
- [x] Rename the GitHub repository and local folder to `vernier`. Update the description, homepage and topics.
- [x] Check Astro, Node 24, `pnpm run build:live`, production branch and Google verification.
- [ ] Finish two or three listening rounds. Check terminal shortcuts and mobile sound.
- [ ] Include the final movie edits and remove only confirmed unused posters.
- [ ] After audio sign-off, merge into `main`, push and verify the Vercel production deployment.

## After launch

- [ ] Verify redirects, analytics, Speed Insights and the nightly rebuild.
- [ ] Check the existing `/sitemap.xml` in Search Console, submit `/image-sitemap.xml` and inspect the homepage and Journey.
- [ ] Update the GitHub profile README.
- [ ] Design the LinkedIn cover and publish the launch post.

## Later

- [ ] Finish rating the film archive in `pnpm run films:studio`.
- [ ] R7 · Add writing, RSS and mobile navigation for more sections.

## Resonance

V3 asked players to chase six targets, then learn a second control under a timer. Keep one gesture throughout. Each correct round adds a note to the same melody.

- [x] Prototype three pads, four rounds, replay, visual cues and keyboard controls. No audio or timers before Play.
- [ ] Test on a phone with the sound off. Check timing, thumb reach and whether the next action is clear. Tune the three notes during the audio review.
- [ ] Sketch a paper glider that folds into shape as the sequence grows. Let it take flight on the sixth note. Use a still illustration for reduced motion.
- [ ] Try the cat and wisp as optional rewards after the glider works. Keep companions inside the game until the player explicitly chooses to bring one along.
