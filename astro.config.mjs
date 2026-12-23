import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import sitemap, { ChangeFreqEnum } from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

const PRIORITY_BY_PATH = {
  '/': 1.0,
  '/projects': 0.95,
  '/projects/lyra': 0.95,
  '/journey': 0.95,
  '/watch': 0.85,
  '/skills': 0.85,
  '/resume': 0.85,
  '/links': 0.8,
};

export default defineConfig({
  site: 'https://akshayabraham.vercel.app',
  output: 'static',
  trailingSlash: 'never',
  integrations: [
    svelte(),
    mdx(),
    sitemap({
      lastmod: new Date(),
      serialize(item) {
        const pathname = new URL(item.url).pathname.replace(/\/+$/, '') || '/';
        item.priority = PRIORITY_BY_PATH[pathname] ?? 0.8;
        item.changefreq =
          pathname === '/' || pathname === '/watch'
            ? ChangeFreqEnum.WEEKLY
            : ChangeFreqEnum.MONTHLY;
        return item;
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    shikiConfig: {
      theme: 'github-dark-high-contrast',
      wrap: true,
    },
  },
  server: {
    port: 4321,
  },
});
