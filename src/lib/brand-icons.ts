import {
  siAndroid,
  siArchlinux,
  siArduino,
  siAstro,
  siC,
  siCss,
  siDocker,
  siEspressif,
  siFastapi,
  siFedora,
  siGit,
  siGithub,
  siHtml5,
  siInstagram,
  siJavascript,
  siKdeplasma,
  siKotlin,
  siLangchain,
  siMediapipe,
  siNextdotjs,
  siNodedotjs,
  siOpencv,
  siPostgresql,
  siPython,
  siReact,
  siRust,
  siSqlite,
  siSupabase,
  siSvelte,
  siTailwindcss,
  siTypescript,
  siVercel,
  siVite,
  siWayland,
  siWhatsapp,
  siX,
} from 'simple-icons';

/**
 * Official monochrome 24x24 SVG path data baked strictly at build time
 * (zero external CDN requests, zero runtime JS weight).
 */
const SIMPLE_ICON_PATHS: Record<string, string> = {
  android: siAndroid.path,
  archlinux: siArchlinux.path,
  arduino: siArduino.path,
  astro: siAstro.path,
  c: siC.path,
  css: siCss.path,
  docker: siDocker.path,
  espressif: siEspressif.path,
  fastapi: siFastapi.path,
  fedora: siFedora.path,
  copr: siFedora.path,
  git: siGit.path,
  github: siGithub.path,
  html5: siHtml5.path,
  instagram: siInstagram.path,
  javascript: siJavascript.path,
  kdeplasma: siKdeplasma.path,
  kotlin: siKotlin.path,
  langchain: siLangchain.path,
  mediapipe: siMediapipe.path,
  nextdotjs: siNextdotjs.path,
  nodedotjs: siNodedotjs.path,
  opencv: siOpencv.path,
  postgresql: siPostgresql.path,
  python: siPython.path,
  react: siReact.path,
  rust: siRust.path,
  crates: siRust.path,
  sqlite: siSqlite.path,
  supabase: siSupabase.path,
  svelte: siSvelte.path,
  tailwindcss: siTailwindcss.path,
  typescript: siTypescript.path,
  vercel: siVercel.path,
  vite: siVite.path,
  wayland: siWayland.path,
  whatsapp: siWhatsapp.path,
  x: siX.path,
  // Official LinkedIn geometric mark (removed from simple-icons v14+, clean 24x24 path)
  linkedin:
    'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  // Bespoke 24x24 monochrome technical marks for native Rust / Linux stack tools
  gpui: 'M3 4.5A1.5 1.5 0 0 1 4.5 3h15A1.5 1.5 0 0 1 21 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5v-15Zm2 1.5v3h14V6H5Zm0 5v8h6v-8H5Zm8 0v3.5h6V11h-6Zm0 5.5V19h6v-2.5h-6Z',
  ratatui:
    'M2.5 4A1.5 1.5 0 0 0 1 5.5v13A1.5 1.5 0 0 0 2.5 20h19a1.5 1.5 0 0 0 1.5-1.5v-13A1.5 1.5 0 0 0 21.5 4h-19ZM3 6h18v12H3V6Zm2.5 2.2 3.2 2.8-3.2 2.8 1.2 1.3L11.2 11 6.7 6.9 5.5 8.2ZM12 14h6.5v1.8H12V14Zm2-5h4.5v1.6H14V9Z',
  tokio:
    'M12 2a10 10 0 1 0 9.65 12.6l-2.06-.58A7.85 7.85 0 1 1 12 4.15c2.2 0 4.2.9 5.62 2.38L15 9.15h6.5V2.65l-2.34 2.34A9.96 9.96 0 0 0 12 2Zm-1.2 5.4v5.2l4.4 2.6 1-1.7-3.4-2V7.4h-2Z',
  libmpv:
    'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 2.2a7.8 7.8 0 1 1 0 15.6 7.8 7.8 0 0 1 0-15.6Zm-2.2 4.1v7.4L16.4 12 9.8 8.3Z',
};

export function getBrandIconPath(slug?: string): string | undefined {
  if (!slug) return undefined;
  return SIMPLE_ICON_PATHS[slug.toLowerCase()];
}
