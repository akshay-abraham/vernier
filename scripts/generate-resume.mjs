import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * Precision A4 Resume PDF Exporter
 *
 * Renders the exact bespoke Swiss editorial `/resume` route through headless
 * Chromium's native print layout engine (`--print-to-pdf --no-pdf-header-footer`)
 * so `public/Portfolio.pdf` matches the on-screen Vernier design with 100%
 * typography, warm archival framing, vector marks, selectable text, and
 * canonical clickable hyperlink parity on exactly one A4 page.
 *
 * Usage:
 *   node scripts/generate-resume.mjs                (serves built `dist/`)
 *   node scripts/generate-resume.mjs --url http://localhost:4321/resume
 *   node scripts/generate-resume.mjs --check        (verifies existing PDF)
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const outputPdf = path.join(root, 'public/Portfolio.pdf');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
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
      // Try next browser binary
    }
  }
  throw new Error(
    'No Chromium/Chrome binary found. Set CHROME_PATH or install chromium-browser.'
  );
}

function inspectPdf(pdfPath) {
  if (!fs.existsSync(pdfPath)) {
    throw new Error(`Resume PDF not found at ${pdfPath}`);
  }
  const bytes = fs.statSync(pdfPath).size;
  if (bytes < 50_000) {
    throw new Error(
      `Resume PDF at ${pdfPath} is unexpectedly small (${bytes} bytes)`
    );
  }
  const raw = fs.readFileSync(pdfPath, 'latin1');
  const countMatch = raw.match(/\/Type\s*\/Pages[\s\S]*?\/Count\s+(\d+)/);
  const pageMatches = raw.match(/\/Type\s*\/Page\b/g) || [];
  const pages = countMatch ? Number(countMatch[1]) : pageMatches.length;

  const uris = [...raw.matchAll(/\/URI\s*\(([^)]+)\)/g)].map((m) => m[1]);
  const localUris = uris.filter((uri) =>
    /^https?:\/\/(localhost|127\.0\.0\.1)\b/i.test(uri)
  );
  const seen = new Set();
  const duplicateUris = [];
  for (const uri of uris) {
    const normalized = uri.replace(/\/$/, '').toLowerCase();
    if (seen.has(normalized)) {
      duplicateUris.push(uri);
    } else {
      seen.add(normalized);
    }
  }

  return { bytes, pages, uris, localUris, duplicateUris };
}

function assertPdfQuality(pdfPath) {
  const info = inspectPdf(pdfPath);
  if (info.pages !== 1) {
    throw new Error(
      `Expected exact 1-page A4 PDF, got ${info.pages} pages in ${pdfPath}`
    );
  }
  if (info.localUris.length > 0) {
    throw new Error(
      `Found non-canonical local link(s) in ${pdfPath}: ${info.localUris.join(', ')}`
    );
  }
  if (info.duplicateUris.length > 0) {
    throw new Error(
      `Found redundant duplicate link(s) in ${pdfPath}: ${info.duplicateUris.join(', ')}`
    );
  }
  const hasFooterLink = info.uris.some((uri) => uri.endsWith('/resume'));
  if (!hasFooterLink) {
    throw new Error(
      `Footer canonical link missing in ${pdfPath}; content may have clipped at bottom of A4 sheet`
    );
  }
  return info;
}

function withPdfQuery(rawUrl) {
  const parsed = new URL(rawUrl);
  parsed.searchParams.set('pdf', '1');
  return parsed.toString();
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

async function main() {
  if (process.argv.includes('--check')) {
    const info = assertPdfQuality(outputPdf);
    console.log(
      `Verified Swiss A4 PDF: ${outputPdf} (${info.pages} page, ${Math.round(info.bytes / 1024)} KB, ${info.uris.length} canonical links)`
    );
    return;
  }

  const urlFlagIdx = process.argv.indexOf('--url');
  const explicitUrl =
    urlFlagIdx !== -1 && process.argv[urlFlagIdx + 1]
      ? process.argv[urlFlagIdx + 1]
      : null;

  let server = null;
  let targetUrl = explicitUrl;

  if (!targetUrl) {
    const builtResume = path.join(distDir, 'resume/index.html');
    if (!fs.existsSync(builtResume)) {
      throw new Error(
        'dist/resume/index.html not found. Run `pnpm run build` first or pass `--url http://localhost:4321/resume`.'
      );
    }
    const started = await startStaticServer(distDir);
    server = started.server;
    targetUrl = `http://127.0.0.1:${started.port}/resume/`;
  }

  const printUrl = withPdfQuery(targetUrl);

  try {
    const browser = findBrowser();
    await execFileAsync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--virtual-time-budget=4500',
        '--run-all-compositor-stages-before-draw',
        '--no-pdf-header-footer',
        `--print-to-pdf=${outputPdf}`,
        printUrl,
      ],
      { maxBuffer: 10 * 1024 * 1024 }
    );

    const info = assertPdfQuality(outputPdf);
    console.log(
      `Generated precision Swiss A4 PDF: ${outputPdf} (${info.pages} page, ${Math.round(info.bytes / 1024)} KB, ${info.uris.length} canonical links) from ${printUrl}`
    );
  } finally {
    if (server) {
      await new Promise((r) => server.close(r));
    }
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
