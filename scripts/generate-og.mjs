import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Per-Route Aligned 1200x630 OpenGraph Screenshot Generator
 *
 * Serves built `dist/`, opens each route with `?og=1` framing mode in headless
 * Chromium at 1200x630 @ 2x DPR (2400x1260), waits for self-hosted webfonts +
 * images + WebGL2 field stabilization, and downsamples with Lanczos filtering
 * to razor-sharp 1200x630 PNG social cards.
 *
 * Usage:
 *   pnpm run og:generate
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const ogDir = path.join(root, 'public/og');

const ogProjectsDir = path.join(ogDir, 'projects');

const PROJECT_SLUGS = [
  'lyra',
  'mitra',
  'blab',
  'rustle',
  'mnemo',
  'm57',
  'nephra',
  'driver-guard',
  'quantalink',
  'tachyon-dots',
];

const ROUTES = [
  {
    route: '/',
    output: path.join(root, 'public/akshay-abraham-portfolio.png'),
  },
  { route: '/projects', output: path.join(ogDir, 'projects.png') },
  { route: '/journey', output: path.join(ogDir, 'journey.png') },
  { route: '/skills', output: path.join(ogDir, 'skills.png') },
  { route: '/watch', output: path.join(ogDir, 'watch.png') },
  { route: '/resume', output: path.join(ogDir, 'resume.png') },
  { route: '/links', output: path.join(ogDir, 'links.png') },
  ...PROJECT_SLUGS.map((slug) => ({
    route: `/projects/${slug}`,
    output: path.join(ogProjectsDir, `${slug}.png`),
  })),
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
};

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'chromium-browser',
    'chromium',
    'google-chrome',
    'google-chrome-stable',
  ].filter(Boolean);

  for (const bin of candidates) {
    try {
      execFileSync('which', [bin], { stdio: 'ignore' });
      return bin;
    } catch {
      // Try next candidate
    }
  }
  throw new Error('No Chromium/Chrome binary found.');
}

function startStaticServer(baseDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = path.join(
        baseDir,
        reqPath === '/' ? 'index.html' : reqPath
      );
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      } else if (
        !fs.existsSync(filePath) &&
        fs.existsSync(`${filePath}.html`)
      ) {
        filePath = `${filePath}.html`;
      }

      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ server, port });
    });
  });
}

async function launchChromeCdp(browserBin) {
  const port = 9220 + Math.floor(Math.random() * 500);
  const proc = spawn(
    browserBin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--enable-webgl',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--hide-scrollbars',
      `--user-data-dir=/tmp/vernier-og-${port}`,
      `--remote-debugging-port=${port}`,
      '--window-size=1200,630',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let wsUrl = null;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 150));
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const page = targets.find(
        (t) => t.type === 'page' && t.webSocketDebuggerUrl
      );
      if (page) {
        wsUrl = page.webSocketDebuggerUrl;
        break;
      }
    } catch {
      // Wait for CDP endpoint
    }
  }

  if (!wsUrl) {
    proc.kill('SIGKILL');
    throw new Error('Failed to connect to headless Chromium CDP endpoint.');
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  return { proc, ws, send };
}

async function main() {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('dist/index.html not found. Run `pnpm run build` first.');
  }
  fs.mkdirSync(ogDir, { recursive: true });
  fs.mkdirSync(ogProjectsDir, { recursive: true });

  const onlyFlag = process.argv.find((a) => a.startsWith('--only='));
  const selectedRoutes = onlyFlag
    ? ROUTES.filter((r) =>
        onlyFlag.slice('--only='.length).split(',').includes(r.route)
      )
    : ROUTES;

  const { server, port } = await startStaticServer(distDir);
  const browserBin = findBrowser();
  const cdp = await launchChromeCdp(browserBin);

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1200,
      height: 630,
      deviceScaleFactor: 2,
      mobile: false,
    });

    for (const item of selectedRoutes) {
      const url = `http://127.0.0.1:${port}${item.route}?og=1`;
      await cdp.send('Page.navigate', { url });

      // Wait for load, fonts, images, and idle-mounted WebGL2 field settle
      await new Promise((r) => setTimeout(r, 1200));
      await cdp.send('Runtime.evaluate', {
        awaitPromise: true,
        expression: `(async () => {
          await document.fonts.ready;
          const imgs = Array.from(document.querySelectorAll('img'));
          for (const img of imgs) img.loading = 'eager';
          await Promise.all(imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((res) => {
              img.addEventListener('load', res, { once: true });
              img.addEventListener('error', res, { once: true });
              setTimeout(res, 1500);
            });
          }));
          window.scrollTo(0, 0);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        })()`,
      });
      await new Promise((r) => setTimeout(r, 450));

      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 },
      });

      const rawPath = `${item.output}.raw.png`;
      fs.writeFileSync(rawPath, Buffer.from(shot.data, 'base64'));
      execFileSync('magick', [
        rawPath,
        '-filter',
        'Lanczos',
        '-resize',
        '1200x630!',
        '-strip',
        '-define',
        'png:compression-level=9',
        item.output,
      ]);
      fs.unlinkSync(rawPath);

      const kb = Math.round(fs.statSync(item.output).size / 1024);
      console.log(
        `Captured OG 1200x630: ${item.route} -> ${path.relative(root, item.output)} (${kb} KB)`
      );
    }
  } finally {
    cdp.ws.close();
    cdp.proc.kill('SIGTERM');
    await new Promise((r) => server.close(r));
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
