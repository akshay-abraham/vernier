import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ALLOWED_EXTENSIONS = new Set([
  '.astro',
  '.svelte',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.md',
  '.mdx',
  '.json',
  '.css',
  '.svg',
  '.txt',
]);

const EM_DASH = '\u2014';

function walk(dir, results = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.astro') {
      continue;
    }
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, results);
    } else if (ALLOWED_EXTENSIONS.has(extname(full))) {
      results.push(full);
    }
  }
  return results;
}

const files = [
  ...walk(join(process.cwd(), 'src')),
  ...walk(join(process.cwd(), 'public')),
];
const violations = [];

for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    if (line.includes(EM_DASH)) {
      violations.push(`${file}:${idx + 1}: contains forbidden em dash`);
    }
  });
}

if (violations.length > 0) {
  console.error('Copy check failed:\n' + violations.join('\n'));
  process.exit(1);
}

console.log(`Copy check passed (${files.length} files, zero em dashes).`);
