#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, '_site');
const SKILLS_PATH = path.join(ROOT, 'data', 'skills.json');
const ORIGINALS_PATH = path.join(ROOT, 'data', 'originals.json');
const TEMPLATE_PATH = path.join(__dirname, 'pages-template.html');
const ASSETS_DIR = path.join(ROOT, 'assets');

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function main() {
  const skills = JSON.parse(fs.readFileSync(SKILLS_PATH, 'utf8'));
  const originals = JSON.parse(fs.readFileSync(ORIGINALS_PATH, 'utf8'));
  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');

  const total = skills.length + originals.length;
  const repoCount = new Set(skills.map((s) => s.repo.toLowerCase())).size;

  const catalogPayload = {
    generatedAt: new Date().toISOString(),
    stats: {
      total,
      free: skills.length,
      originals: originals.length,
      repos: repoCount,
    },
    originals: originals.map((o) => ({
      slug: o.slug,
      name: o.name,
      nameZh: o.nameZh,
      category: o.category,
      tier: 'pro',
      summary: o.summary,
      summaryZh: o.summaryZh,
      tags: o.tags || [],
      featured: !!o.featured,
      preview: fs.existsSync(path.join(ASSETS_DIR, o.slug + '.webp'))
        ? './assets/' + o.slug + '.webp'
        : o.preview,
      license: 'Skilloop Pro',
      repo: 'xianyu110/skillhub',
      repoUrl: 'https://skilloop.dev/pricing',
      sourceUrl: 'https://skilloop.dev/skills/' + o.slug,
      stars: 0,
      install: null,
    })),
    skills: skills.map((s) => ({
      slug: s.slug,
      name: s.name,
      nameZh: s.nameZh,
      category: s.category,
      tier: 'free',
      summary: s.summary,
      summaryZh: s.summaryZh,
      tags: s.tags || [],
      featured: !!s.featured,
      preview: s.preview,
      previewKind: s.previewKind || 'original',
      license: s.license,
      repo: s.repo,
      repoUrl: s.repoUrl,
      sourceUrl: s.sourceUrl,
      stars: s.stars || 0,
      packCount: s.packCount || 0,
      install: s.install || null,
    })),
  };

  const safeJson = JSON.stringify(catalogPayload).replace(/</g, '\\u003c');
  const html = template
    .replaceAll('__TOTAL__', String(total))
    .replaceAll('__FREE__', String(skills.length))
    .replaceAll('__ORIGINALS__', String(originals.length))
    .replaceAll('__REPOS__', String(repoCount))
    .replace('__CATALOG_JSON__', () => safeJson);

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT_DIR, 'data'), { recursive: true });

  copyDir(ASSETS_DIR, path.join(OUT_DIR, 'assets'));
  fs.copyFileSync(SKILLS_PATH, path.join(OUT_DIR, 'data', 'skills.json'));
  fs.copyFileSync(ORIGINALS_PATH, path.join(OUT_DIR, 'data', 'originals.json'));
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '', 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), html, 'utf8');

  console.log('Built GitHub Pages site in _site/ (' + skills.length + ' free OSS + ' + originals.length + ' Originals).');
}

main();
