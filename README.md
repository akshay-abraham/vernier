<div align="center">

<br />

<img src="public/favicon.svg" alt="ak. monogram" width="52" height="52" />

# Vernier · Akshay Abraham

**Personal portfolio, project dossiers, cinema archive, and interactive atelier of [Akshay Abraham](https://akshayabraham.vercel.app).**

[![Live Site](https://img.shields.io/badge/Live-akshayabraham.vercel.app-E63B1E?style=flat-square)](https://akshayabraham.vercel.app)
[![Astro 7](https://img.shields.io/badge/Astro-7.5-161412?style=flat-square&logo=astro&logoColor=white)](https://astro.build)
[![Svelte 5](https://img.shields.io/badge/Svelte-5-164A41?style=flat-square&logo=svelte&logoColor=white)](https://svelte.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-161412?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-E6B143?style=flat-square)](LICENSE)

<br />

<a href="https://akshayabraham.vercel.app">
  <img src="docs/screenshots/hero-desktop.png" alt="Vernier homepage cover sheet featuring Akshay Abraham, interactive orbital field, and astrolabe portrait card" width="100%" />
</a>

</div>

---

## Visual Tour

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/dossiers-desktop.png" alt="Sticky cascading Flagship Project Dossiers featuring Lyra, Mitra, Blab, and Rustle" width="100%" />
      <br />
      <sub><strong>Flagship Dossiers</strong> · Sticky stacked case sheets with live hardware &amp; software specimens</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/github-oscillograph.png" alt="53-week Signal Vermilion GitHub activity oscillograph with curated organizations" width="100%" />
      <br />
      <sub><strong>GitHub Oscillograph</strong> · Build-time 53-week activity matrix, Lydian scrub audio, and org cards</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/screening-room.png" alt="Screening Room personal cinema archive with 3-tier verdicts and custom Vernier filters" width="100%" />
      <br />
      <sub><strong>Screening Room</strong> · 200+ watched films &amp; series with 3-tier personal verdicts and notes</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/terminal-fastfetch.png" alt="Floating modernized KDE Plasma Foot terminal running custom ak. monogram fastfetch on Fedora 45" width="100%" />
      <br />
      <sub><strong>KDE Foot Terminal</strong> · Desktop-only Fedora 45 / Plasma 6.8 shell with auto-<code>fastfetch</code> &amp; Oh My Posh</sub>
    </td>
  </tr>
</table>

---

## Design & Engineering Highlights

- **Solid Matte Print Material System:** Archival Alabaster (`#F6F2E9`), Anodized Carbon (`#161412`), Signal Vermilion (`#E63B1E`), Deep Pine (`#164A41`), and Warm Brass (`#E6B143`) with 100% self-hosted Fontsource webfonts (zero external font CDNs).
- **Zero-Bloat Static Architecture:** Built on **Astro 7 (`output: 'static'`)** with targeted **Svelte 5** islands (`ScreeningRoom`, `SkillsPatchbay`, desktop-only `TerminalConsole`) and a nightly build-time GitHub data sync.
- **Tactile Foley 2.0 Web Audio:** Zero-asset synthesized studio soundscape (micro-room reflections, playing-card flicks, GitHub Lydian cell scrub, 3-tier cinema verdict signatures, and desktop-only hover whispers).
- **Optical Choreography:** WebGL2 orbital capsule particle field, Stage 2 interactive magnetic drafting compass surfaces, Arc-style tilted portrait & moment cards, scroll-only mobile Vernier ruler, and sticky-top mobile Journey viewfinder.
- **Search, Image & AI Agent Discovery:** Linked Schema.org `@graph` (`Person`, `WebSite`, `ProfilePage`, `SoftwareApplication`, `ImageObject`), priority `sitemap-index.xml`, dedicated `image-sitemap.xml`, per-route `1200x630` OpenGraph cards, `/llms.txt`, and `/llms-full.txt`.

---

## Project Layout

```text
src/
├── components/   # Shell chrome, homepage bands, project specimens, and Svelte 5 islands
├── content/      # Typed MDX project dossiers, journey frames, and writing schema
├── data/         # Canonical identity graph, skills patchbay, cinema log, and GitHub snapshot
├── layouts/      # AtelierLayout (SEO/AEO head, transitions, audio shutter, global lightbox)
├── lib/          # WebGL2 field, Foley 2.0 engine, terminal shell, compass surfaces, telemetry
├── pages/        # Static routes + rss.xml, llms.txt, llms-full.txt, image-sitemap.xml
└── styles/       # Modular tokens and solid matte component stylesheets
scripts/          # Build-time GitHub sync, TMDB film import, A4 PDF resume & OG generators
tools/            # Local-only Movie Studio web UI (never compiled into dist/)
docs/             # Design system spec, archived stage prototypes, roadmap, and captures
```

---

## Development

```bash
# Install dependencies (Node 24 LTS + pnpm)
pnpm install

# Start local dev server on http://localhost:4321
pnpm run dev

# Full quality gate (copy check, astro check, ESLint, Prettier, Vitest)
pnpm run check

# Production static build
pnpm run build
```

### Precision Utilities

| Command                    | Purpose                                                                  |
| :------------------------- | :----------------------------------------------------------------------- |
| `pnpm run films:studio`    | Launch local Movie Studio UI to rate, review, and add films/series       |
| `pnpm run github:sync`     | Refresh build-time 53-week GitHub contribution snapshot                  |
| `pnpm run resume:generate` | Export single-page Swiss A4 `public/Portfolio.pdf` via headless Chromium |
| `pnpm run og:generate`     | Capture aligned `1200x630` OpenGraph hero cards for all primary routes   |

---

## Documentation & License

- [Design System & Architecture](docs/design-system.md)
- [Active Roadmap](docs/roadmap.md)
- [Archived Brand Studio Prototypes](docs/prototypes/)

Licensed under the [GNU General Public License v3.0](LICENSE).
