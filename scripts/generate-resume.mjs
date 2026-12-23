import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { IDENTITY, SITE_URL } from '../src/data/identity.ts';
import { SKILL_BANKS } from '../src/data/skills.ts';

// Deterministic, selectable-text 1-page A4 PDF generated from Vernier single-source data.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'public/Portfolio.pdf');

function parseFrontmatter(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const match = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const yaml = match[1];
  const getString = (key) => {
    const m = yaml.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
    if (!m) return '';
    return m[1].trim().replace(/^['"]|['"]$/g, '');
  };
  const getList = (key) => {
    const blockMatch = yaml.match(
      new RegExp(`^${key}:\\n((?:\\s+-\\s+.+\\n?)+)`, 'm')
    );
    if (blockMatch) {
      return blockMatch[1]
        .split('\n')
        .map((line) =>
          line
            .replace(/^\s*-\s*/, '')
            .trim()
            .replace(/^['"]|['"]$/g, '')
        )
        .filter(Boolean);
    }
    const inlineMatch = yaml.match(new RegExp(`^${key}:\\s*\\[(.*)\\]$`, 'm'));
    if (inlineMatch) {
      return inlineMatch[1]
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
    }
    return [];
  };
  return {
    name: getString('name'),
    category: getString('category'),
    discipline: getString('discipline'),
    status: getString('status'),
    description: getString('description'),
    website: getString('website'),
    github: getString('github'),
    tags: getList('tags'),
    collaborators: getList('collaborators'),
  };
}

const selectedIds = ['lyra', 'mitra', 'blab', 'rustle'];
const selectedProjects = selectedIds.map((id) => ({
  id,
  ...parseFrontmatter(path.join(root, 'src/content/projects', `${id}.mdx`)),
}));

const ascii = (val) =>
  String(val)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2014\u2013\u00b7]/g, '-')
    .replace(/[^\x20-\x7e]/g, '');

const escapePdf = (val) => ascii(val).replace(/([\\()])/g, '\\$1');

const commands = [];
const links = [];
let y = 800;

const INK = '0.09 0.08 0.07';
const MUTED = '0.35 0.32 0.29';
const VERMILION = '0.72 0.16 0.06';

// Top Signal Vermilion registration bar
commands.push('0.90 0.23 0.12 rg 44 824 507 3 re f');

function text(value, size = 9.5, font = 'F1', ink = INK, x = 44) {
  commands.push(
    `BT /${font} ${size} Tf ${ink} rg 1 0 0 1 ${x} ${y} Tm (${escapePdf(value)}) Tj ET`
  );
}

function lines(value, size = 9.2, max = 106, leading = 12.6) {
  const words = ascii(value).split(/\s+/);
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > max && line) {
      text(line, size);
      y -= leading;
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) {
    text(line, size);
    y -= leading;
  }
}

function heading(value) {
  y -= 8;
  text(value, 10, 'F2', VERMILION);
  y -= 5;
  commands.push(`0.82 0.78 0.72 RG 0.6 w 44 ${y} m 551 ${y} l S`);
  y -= 14;
}

function link(label, url, x = 44) {
  text(label, 8, 'F1', VERMILION, x);
  links.push({
    url,
    x,
    y: y - 2,
    width: Math.min(507, ascii(label).length * 4.3),
  });
  y -= 10.5;
}

text(IDENTITY.name, 25, 'F2');
y -= 20;
text(`${IDENTITY.role} | ${IDENTITY.location.label}`, 10.2, 'F1', MUTED);
y -= 16;

link(IDENTITY.email, `mailto:${IDENTITY.email}`, 44);
y += 10.5;
link(SITE_URL.replace(/^https?:\/\//, ''), SITE_URL, 290);
link('github.com/akshay-abraham', 'https://github.com/akshay-abraham', 44);
y += 10.5;
link(
  'linkedin.com/in/akshayabraham37',
  'https://www.linkedin.com/in/akshayabraham37/',
  290
);

y -= 4;
lines(IDENTITY.summary, 9.2, 106, 12.6);

heading('SELECTED BUILDS');
for (const project of selectedProjects) {
  text(
    `${project.name} | ${project.category.replace(' · Primary focus', '')}`,
    9.8,
    'F2'
  );
  y -= 12.6;
  lines(project.description, 8.8, 112, 11.6);
  const collab = project.collaborators.length
    ? ` | With ${project.collaborators.join(', ')}`
    : '';
  text(`${project.tags.slice(0, 5).join(' / ')}${collab}`, 8, 'F1', MUTED);
  y -= 10.6;
  const url = project.website || project.github;
  if (url) link(url.replace(/^https?:\/\//, ''), url);
  y -= 3.5;
}

heading('TECHNICAL STACK');
for (const bank of SKILL_BANKS) {
  lines(
    `${bank.title}: ${bank.skills.map((s) => s.name).join(', ')}`,
    8.4,
    118,
    11.5
  );
}

heading('AWARDS & RECOGNITION');
for (const award of IDENTITY.awards) {
  text(`${award.title} [${award.project}] | ${award.date}`, 8.4, 'F1', INK);
  y -= 11.4;
}

heading('EDUCATION & COURSEWORK');
text(IDENTITY.education.school, 9.2, 'F2');
y -= 12.2;
lines(
  `${IDENTITY.education.qualification} | ${IDENTITY.education.activities} | Coursework: ${IDENTITY.education.coursework.join(', ')}`,
  8.5,
  114,
  11.5
);

if (y < 28) {
  throw new Error(
    `Resume exceeds one page: bottom y=${y}. Shorten content before publishing.`
  );
}

const objects = [];
const add = (value) => {
  objects.push(value);
  return objects.length;
};

add('<< /Type /Catalog /Pages 2 0 R >>');
add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
const annotationIds = links.map((_, index) => `${7 + index} 0 R`).join(' ');
add(
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R /Annots [${annotationIds}] >>`
);
add(
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
);
add(
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
);
const stream = commands.join('\n');
add(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
for (const item of links) {
  add(
    `<< /Type /Annot /Subtype /Link /Rect [${item.x} ${item.y} ${item.x + item.width} ${item.y + 12}] /Border [0 0 0] /A << /S /URI /URI (${escapePdf(item.url)}) >> >>`
  );
}
const info = add(
  `<< /Title (${escapePdf(`${IDENTITY.name} - Resume`)}) /Author (${escapePdf(IDENTITY.name)}) /Subject (Product building, software engineering, awards, and technical stack) >>`
);

let pdf = '%PDF-1.4\n';
const offsets = [0];
for (const [index, object] of objects.entries()) {
  offsets.push(Buffer.byteLength(pdf));
  pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
}
const xref = Buffer.byteLength(pdf);
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
  .slice(1)
  .map((offset) => `${String(offset).padStart(10, '0')} 00000 n `)
  .join(
    '\n'
  )}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

const bytes = Buffer.from(pdf);
if (process.argv.includes('--check')) {
  if (!fs.existsSync(output) || !fs.readFileSync(output).equals(bytes)) {
    throw new Error('Portfolio.pdf is stale. Run pnpm run resume:generate.');
  }
  console.log(`Resume current: 1 page, ${bytes.length} bytes (bottom y=${y}).`);
} else {
  fs.writeFileSync(output, bytes);
  console.log(
    `Wrote Portfolio.pdf: 1 page, ${bytes.length} bytes; content ends at y=${y}.`
  );
}
