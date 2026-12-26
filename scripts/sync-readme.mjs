#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SKILLS_PATH = path.join(ROOT, 'data', 'skills.json');
const ORIGINALS_PATH = path.join(ROOT, 'data', 'originals.json');

const VALID_CATEGORIES = new Set([
  'video',
  'image',
  'slides',
  'web',
  'brand',
  'ecommerce',
  'data',
  'dev',
]);

const CATEGORY_LABELS = {
  video: { en: 'Video & Motion', zh: '视频与动效' },
  image: { en: 'Image & Illustration', zh: '图片与插画' },
  slides: { en: 'Slides & Presentations', zh: '幻灯片与 PPT' },
  web: { en: 'Web & UI Design', zh: '网页与 UI 设计' },
  brand: { en: 'Brand & Marketing', zh: '品牌与视觉' },
  ecommerce: { en: 'E-commerce', zh: '电商出图' },
  data: { en: 'Data, Charts & Docs', zh: '数据、科研与文档' },
  dev: { en: 'Developer & Workflow', zh: '开发与效率' },
};

const OUTPUT_LABELS = {
  video: { en: 'Video', zh: '视频' },
  image: { en: 'Image', zh: '图片' },
  slides: { en: 'Slides', zh: '幻灯片' },
  web: { en: 'Web', zh: '网页' },
  docs: { en: 'Docs', zh: '文档' },
};

function validateCatalog(skills, originals) {
  const seen = new Set();
  for (const o of originals) {
    if (!o.slug) throw new Error('Original entry missing slug');
    if (seen.has(o.slug)) throw new Error('Duplicate slug in originals: ' + o.slug);
    seen.add(o.slug);
  }
  for (const s of skills) {
    for (const field of ['slug', 'name', 'nameZh', 'category', 'tier', 'summary', 'summaryZh', 'repo', 'repoUrl', 'sourceUrl', 'license', 'preview']) {
      if (!s[field] || typeof s[field] !== 'string') {
        throw new Error('Skill "' + (s.slug || 'unknown') + '" missing required string field "' + field + '"');
      }
    }
    if (!VALID_CATEGORIES.has(s.category)) {
      throw new Error('Skill "' + s.slug + '" has invalid category "' + s.category + '"');
    }
    if (seen.has(s.slug)) {
      throw new Error('Duplicate slug across catalog: ' + s.slug);
    }
    seen.add(s.slug);
  }
}

function escapeCell(text) {
  return String(text || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function formatStars(n) {
  if (!n || n <= 0) return '';
  if (n >= 1000) return '★ ' + (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return '★ ' + n;
}

function renderOriginalSample(o, lang) {
  const localAsset = 'assets/' + o.slug + '.webp';
  const hasLocal = fs.existsSync(path.join(ROOT, localAsset));
  const videos = (o.gallery || []).filter((g) => g.kind === 'video' && g.src);
  const urlPrefix = lang === 'zh' ? 'https://skilloop.dev/zh/skills/' : 'https://skilloop.dev/skills/';
  const detailUrl = urlPrefix + o.slug + '?utm_source=github&utm_medium=readme';

  if (hasLocal) {
    const primaryHref = (videos[0] && videos[0].src) || detailUrl;
    const alt = escapeCell(lang === 'zh' ? o.nameZh : o.name);
    const imgTag = '<a href="' + primaryHref + '"><img src="' + localAsset + '" width="180" alt="' + alt + '"></a>';
    if (videos.length > 1) {
      const moreLinks = videos
        .slice(1)
        .map((v, i) => '[' + (i + 2) + '](' + v.src + ')')
        .join(' · ');
      return imgTag + '<br>' + (lang === 'zh' ? '更多' : 'more') + ': ' + moreLinks;
    }
    return imgTag;
  }
  return lang === 'zh' ? '[见 Skill 详情页](' + detailUrl + ')' : '[See on Skilloop](' + detailUrl + ')';
}

function groupByRepo(skills) {
  const map = new Map();
  for (const s of skills) {
    const key = s.repo;
    if (!map.has(key)) {
      map.set(key, {
        repo: s.repo,
        repoUrl: s.repoUrl,
        author: s.author,
        license: s.license,
        stars: s.stars || 0,
        items: [],
      });
    }
    const group = map.get(key);
    group.stars = Math.max(group.stars, s.stars || 0);
    group.items.push(s);
  }
  return [...map.values()].sort((a, b) => a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()));
}

function renderCategoryTable(skills, lang) {
  const counts = {};
  for (const s of skills) counts[s.category] = (counts[s.category] || 0) + 1;
  const header =
    lang === 'zh'
      ? '| 分类 | 免费开源数量 | 浏览目录 |\n|---|---:|---|'
      : '| Category | Free OSS Skills | Browse |\n|---|---:|---|';
  const rows = Object.entries(CATEGORY_LABELS).map(([key, label]) => {
    const count = counts[key] || 0;
    const base = lang === 'zh' ? 'https://skilloop.dev/zh' : 'https://skilloop.dev';
    const linkText = lang === 'zh' ? '在 Skilloop 查看 →' : 'Browse on Skilloop →';
    const link = '[' + linkText + '](' + base + '?category=' + key + '&utm_source=github&utm_medium=readme)';
    return '| **' + label[lang] + '** (`' + key + '`) | ' + count + ' | ' + link + ' |';
  });
  return [header, ...rows].join('\n');
}

function renderRepoList(skills, lang) {
  const groups = groupByRepo(skills);
  const urlPrefix = lang === 'zh' ? 'https://skilloop.dev/zh/skills/' : 'https://skilloop.dev/skills/';
  return groups
    .map((g) => {
      const links = g.items
        .map((s) => '[' + (lang === 'zh' ? s.nameZh : s.name) + '](' + urlPrefix + s.slug + '?utm_source=github&utm_medium=readme)')
        .join(' · ');
      const starsStr = g.stars ? ' · ' + formatStars(g.stars) : '';
      return '- **[' + g.repo + '](' + g.repoUrl + ')** — ' + g.license + starsStr + ': ' + links;
    })
    .join('\n');
}

function buildReadmeEn(skills, originals) {
  const total = skills.length + originals.length;
  const repoCount = new Set(skills.map((s) => s.repo.toLowerCase())).size;

  const originalRows = originals.map((o) => {
    const outLabel = (OUTPUT_LABELS[o.outputType] && OUTPUT_LABELS[o.outputType].en) || o.category;
    const detailUrl = 'https://skilloop.dev/skills/' + o.slug + '?utm_source=github&utm_medium=readme';
    return '| **' + escapeCell(o.name) + '**<br>`' + o.slug + '` | ' + outLabel + ' | ' + escapeCell(o.summary) + ' | ' + renderOriginalSample(o, 'en') + ' | **Pro · unlock on the site**<br>[Details](' + detailUrl + ') |';
  });

  return [
    '<!-- AUTO-GENERATED by scripts/sync-readme.mjs from data/skills.json & data/originals.json. Do not edit by hand. -->',
    '',
    '# Skilloop — ready-to-run Agent Skills for Claude Code, Codex & Cursor',
    '',
    '**Scenario-ready skills that produce real videos, images, slides and web UI — every entry is license-verified and linked to its upstream source.**',
    '',
    '[**Browse all ' + total + ' skills on Skilloop →**](https://skilloop.dev?utm_source=github&utm_medium=readme) · [**Interactive GitHub Pages Catalog →**](https://xianyu110.github.io/skillhub/) · [中文说明](README_zh.md)',
    '',
    total + ' skills: **' + skills.length + ' free open-source** (across ' + repoCount + ' MIT / Apache-2.0 repositories) · **' + originals.length + ' Skilloop Originals** (Pro).',
    '',
    '<p align="center">',
    '  <a href="https://skilloop.dev/skills/launch-teaser-countdown?utm_source=github&utm_medium=readme"><img src="assets/launch-teaser-countdown.webp" width="49%" alt="Launch Teaser Countdown"></a>',
    '  <a href="https://skilloop.dev/skills/stat-countup-reel?utm_source=github&utm_medium=readme"><img src="assets/stat-countup-reel.webp" width="49%" alt="Stat Count-up Reel"></a>',
    '  <a href="https://skilloop.dev/skills/mascot-article-cover?utm_source=github&utm_medium=readme"><img src="assets/mascot-article-cover.webp" width="49%" alt="Mascot Article Cover"></a>',
    '  <a href="https://skilloop.dev/skills/youtube-thumbnail-lab?utm_source=github&utm_medium=readme"><img src="assets/youtube-thumbnail-lab.webp" width="49%" alt="YouTube Thumbnail Lab"></a>',
    '</p>',
    '',
    '## Skilloop Original skills (Pro)',
    '',
    'The **' + originals.length + ' Skilloop Original skills** (HyperFrames video, GPT Image and Chinese vertical packs) are **Pro exclusives**, licensed as `Proprietary (Skilloop Pro)`. Source packages are **not** included in this repository — unlock them on the website with an active Pro subscription or lifetime license.',
    '',
    '| Skill | Output | What it does | Sample | Status |',
    '|---|---|---|---|---|',
    ...originalRows,
    '',
    '### How to unlock',
    '',
    '1. Subscribe or get lifetime access at [https://skilloop.dev/pricing](https://skilloop.dev/pricing?utm_source=github&utm_medium=readme).',
    '2. Sign in and open any skill page to download the ZIP (or use your API key against `/api/skills/<slug>/download`).',
    '3. Unzip into `~/.claude/skills/<slug>/` or `~/.agents/skills/<slug>/`.',
    '',
    'Open-source skills in the catalog remain free and install directly from their upstream repositories.',
    '',
    '## Open-source skills in the Skilloop catalog (' + skills.length + ')',
    '',
    'All **' + skills.length + ' free open-source skills** are maintained in [`data/skills.json`](data/skills.json) and automatically synced via GitHub Actions to this README, [GitHub Pages](https://xianyu110.github.io/skillhub/), and [skilloop.dev](https://skilloop.dev?utm_source=github&utm_medium=readme). Each skill installs directly from its original author\'s repository under a permissive license (MIT or Apache-2.0).',
    '',
    '### By category',
    '',
    renderCategoryTable(skills, 'en'),
    '',
    '### All upstream repositories (' + repoCount + ')',
    '',
    renderRepoList(skills, 'en'),
    '',
    '## Automation & single source of truth',
    '',
    '- **Catalog data**: [`data/skills.json`](data/skills.json) (open-source skills) and [`data/originals.json`](data/originals.json) (public Originals metadata).',
    '- **Auto-sync workflow**: Pushing changes to `data/**` on `main` triggers [`.github/workflows/sync-readme-and-pages.yml`](.github/workflows/sync-readme-and-pages.yml), which regenerates `README.md` & `README_zh.md`, publishes the interactive [GitHub Pages catalog](https://xianyu110.github.io/skillhub/), and dispatches a sync event to `xianyu110/skills-hub`.',
    '',
    '## License & credits',
    '',
    '- **This repository** (catalog metadata, scripts, README, assets, attribution docs) — MIT, © 2026 Skilloop (xianyu110). See [LICENSE](LICENSE).',
    '- **Skilloop Original skill packages** are proprietary Pro content (`Proprietary (Skilloop Pro)`, not MIT) and are **not** shipped here.',
    '- Video skills on the site render with HyperFrames (Apache-2.0, © HeyGen); gated ZIPs keep a `NOTICE` file.',
    '- Full upstream list: [Third-party notices](https://skilloop.dev/third-party-notices?utm_source=github&utm_medium=readme) · [THIRD_PARTY.md](THIRD_PARTY.md)',
    '',
  ].join('\n');
}

function buildReadmeZh(skills, originals) {
  const total = skills.length + originals.length;
  const repoCount = new Set(skills.map((s) => s.repo.toLowerCase())).size;

  const originalRows = originals.map((o) => {
    const outLabel = (OUTPUT_LABELS[o.outputType] && OUTPUT_LABELS[o.outputType].zh) || o.category;
    const detailUrl = 'https://skilloop.dev/zh/skills/' + o.slug + '?utm_source=github&utm_medium=readme';
    return '| **' + escapeCell(o.nameZh) + '**<br>`' + o.slug + '` | ' + outLabel + ' | ' + escapeCell(o.summaryZh) + ' | ' + renderOriginalSample(o, 'zh') + ' | **Pro 专属 · 在站上解锁**<br>[详情](' + detailUrl + ') |';
  });

  return [
    '<!-- AUTO-GENERATED by scripts/sync-readme.mjs from data/skills.json & data/originals.json. Do not edit by hand. -->',
    '',
    '# Skilloop — 开箱即用的 Agent Skills（Claude Code / Codex / Cursor）',
    '',
    '**面向真实场景的 Agent Skill 目录——视频、图片、幻灯片、网页与科研图表，所有开源条目均已核验协议与源仓库。**',
    '',
    '[**在 Skilloop 浏览全部 ' + total + ' 个 Skill →**](https://skilloop.dev/zh?utm_source=github&utm_medium=readme) · [**GitHub Pages 在线目录 →**](https://xianyu110.github.io/skillhub/) · [English README](README.md)',
    '',
    '共 ' + total + ' 个 Skill：**' + skills.length + ' 个免费开源**（来自 ' + repoCount + ' 个 MIT / Apache-2.0 仓库）· **' + originals.length + ' 个 Skilloop 原创**（Pro）。',
    '',
    '<p align="center">',
    '  <a href="https://skilloop.dev/zh/skills/launch-teaser-countdown?utm_source=github&utm_medium=readme"><img src="assets/launch-teaser-countdown.webp" width="49%" alt="新品发布倒计时"></a>',
    '  <a href="https://skilloop.dev/zh/skills/stat-countup-reel?utm_source=github&utm_medium=readme"><img src="assets/stat-countup-reel.webp" width="49%" alt="数据滚动展示"></a>',
    '  <a href="https://skilloop.dev/zh/skills/mascot-article-cover?utm_source=github&utm_medium=readme"><img src="assets/mascot-article-cover.webp" width="49%" alt="吉祥物文章封面"></a>',
    '  <a href="https://skilloop.dev/zh/skills/youtube-thumbnail-lab?utm_source=github&utm_medium=readme"><img src="assets/youtube-thumbnail-lab.webp" width="49%" alt="YouTube 封面实验室"></a>',
    '</p>',
    '',
    '## Skilloop 原创 Skill（Pro）',
    '',
    '**' + originals.length + ' 个 Skilloop 原创 Skill**（HyperFrames 视频、GPT Image 图像与中文垂直场景套件）为 **Pro 专属内容**，授权协议为 `Proprietary (Skilloop Pro)`。本仓库**不再包含**其源码包，请在网站订阅 Pro 或购买终身版后下载使用。',
    '',
    '| Skill | 产出类型 | 适用场景 | 效果示例 | 获取方式 |',
    '|---|---|---|---|---|',
    ...originalRows,
    '',
    '### 如何解锁',
    '',
    '1. 在 [https://skilloop.dev/zh/pricing](https://skilloop.dev/zh/pricing?utm_source=github&utm_medium=readme) 订阅或购买终身版。',
    '2. 登录后打开 Skill 页下载 ZIP（或用 API 密钥请求 `/api/skills/<slug>/download`）。',
    '3. 解压到 `~/.claude/skills/<slug>/` 或 `~/.agents/skills/<slug>/`。',
    '',
    '目录中的开源 Skill 仍然免费，并从各自上游仓库安装。',
    '',
    '## Skilloop 目录中的开源 Skill（' + skills.length + '）',
    '',
    '全部 **' + skills.length + ' 个免费开源 Skill** 统一维护在 [`data/skills.json`](data/skills.json)，通过 GitHub Actions 自动同步到本 README、[GitHub Pages 目录站](https://xianyu110.github.io/skillhub/) 以及 [skilloop.dev](https://skilloop.dev/zh?utm_source=github&utm_medium=readme)。它们**不在**本仓库内分发源码，均从各自作者的原仓库安装，协议均为 MIT 或 Apache-2.0。',
    '',
    '### 分类统计',
    '',
    renderCategoryTable(skills, 'zh'),
    '',
    '### 全部上游仓库（' + repoCount + ' 个）',
    '',
    renderRepoList(skills, 'zh'),
    '',
    '## 自动化同步说明',
    '',
    '- **单一数据源**：[`data/skills.json`](data/skills.json)（开源 Skill 目录）与 [`data/originals.json`](data/originals.json)（原创展示元数据）。',
    '- **GitHub Actions 流水线**：向 `main` 推送 `data/**` 变更后，[`.github/workflows/sync-readme-and-pages.yml`](.github/workflows/sync-readme-and-pages.yml) 会依次自动更新 `README.md` / `README_zh.md`、构建并发布 [GitHub Pages](https://xianyu110.github.io/skillhub/)，并向 `xianyu110/skills-hub` 发送同步事件。',
    '',
    '## 许可证与致谢',
    '',
    '- **本仓库**（目录元数据、同步脚本、README、展示资源与归属说明）采用 MIT 协议，© 2026 Skilloop (xianyu110)，详见 [LICENSE](LICENSE)。',
    '- **Skilloop 原创 Skill 源码包** 为付费 Pro 专有内容（`Proprietary (Skilloop Pro)`，非 MIT），不在本仓库分发。',
    '- 站内视频类 Skill 使用 HyperFrames（Apache-2.0，© HeyGen）渲染；付费 ZIP 内保留 `NOTICE` 声明。',
    '- 完整上游致谢列表：[第三方声明](https://skilloop.dev/third-party-notices?utm_source=github&utm_medium=readme) · [THIRD_PARTY.md](THIRD_PARTY.md)',
    '',
  ].join('\n');
}

function main() {
  const skills = JSON.parse(fs.readFileSync(SKILLS_PATH, 'utf8'));
  const originals = JSON.parse(fs.readFileSync(ORIGINALS_PATH, 'utf8'));
  validateCatalog(skills, originals);

  const en = buildReadmeEn(skills, originals);
  const zh = buildReadmeZh(skills, originals);

  const checkOnly = process.argv.includes('--check');
  const enPath = path.join(ROOT, 'README.md');
  const zhPath = path.join(ROOT, 'README_zh.md');

  if (checkOnly) {
    const enCur = fs.existsSync(enPath) ? fs.readFileSync(enPath, 'utf8') : '';
    const zhCur = fs.existsSync(zhPath) ? fs.readFileSync(zhPath, 'utf8') : '';
    if (enCur !== en || zhCur !== zh) {
      console.error('README.md or README_zh.md is out of date. Run: node scripts/sync-readme.mjs');
      process.exit(1);
    }
    console.log('README check passed (' + skills.length + ' free OSS + ' + originals.length + ' Originals).');
    return;
  }

  fs.writeFileSync(enPath, en, 'utf8');
  fs.writeFileSync(zhPath, zh, 'utf8');
  console.log('Synced README.md & README_zh.md (' + skills.length + ' free OSS + ' + originals.length + ' Originals = ' + (skills.length + originals.length) + ' total).');
}

main();
