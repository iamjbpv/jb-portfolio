#!/usr/bin/env node
/*
 * Build the static Selectstart demo into public/projects/selectstart.
 *
 *   node build/build.cjs [--dev] [--ss <path to ss_v2>]
 *
 * Needs a local checkout of ss_v2 with node_modules installed (its laravel-mix
 * toolchain compiles the original frontend). The seed + images are produced
 * separately (see README.md) and only need rebuilding when the data changes.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const dev = args.includes('--dev');
const ssArg = args.indexOf('--ss');
const SS = path.resolve(ssArg >= 0 ? args[ssArg + 1] : process.env.SS_V2_DIR || 'C:/Users/Admin/Documents/laragon-6.0.0/www/ss_v2');
const DEMO = path.resolve(__dirname, '..');
const OUT = path.resolve(DEMO, '../../public/projects/selectstart');
const BASE = '/projects/selectstart';

if (!fs.existsSync(path.join(SS, 'resources/js/desktop.js'))) {
  console.error(`ss_v2 not found at ${SS} (use --ss <path> or SS_V2_DIR)`);
  process.exit(1);
}

// 1. compile JS + CSS with ss_v2's laravel-mix
for (const d of ['js', 'css', 'fonts']) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });
execFileSync(
  process.execPath,
  [
    path.join(SS, 'node_modules/webpack/bin/webpack.js'),
    '--no-progress',
    '--hide-modules',
    `--config=${path.join(SS, 'node_modules/laravel-mix/setup/webpack.config.js')}`,
    `--env.mixfile=${path.join(__dirname, 'build.mix.cjs')}`,
  ],
  {
    cwd: SS,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: dev ? 'development' : 'production', NODE_OPTIONS: '--openssl-legacy-provider', BROWSERSLIST_IGNORE_OLD_DATA: '1' },
  }
);

// 2. static assets the UI references by absolute path
const copy = (from, to = from) => {
  const src = path.join(SS, 'public_html', from);
  const dst = path.join(OUT, to);
  if (!fs.existsSync(src)) return console.warn('missing asset', from);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(src, dst, { recursive: true });
};
['ss', 'fonts', 'images/social', 'images/icons', 'images/profile/hover-ico.png', 'images/profile/user-profile-placeholder.png', 'images/ads/valorant-ads.png', 'images/x.svg', 'favicon.ico'].forEach((a) => copy(a));

// 3. the single HTML page every demo URL is rewritten to
const v = Date.now().toString(36);
const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Selectstart – UI demo</title>
    <meta name="description" content="Selectstart is a gaming services marketplace – interactive UI demo with sample data.">
    <meta name="robots" content="noindex">
    <link rel="icon" href="${BASE}/ss/logo-v.svg">
    <link rel="stylesheet" href="${BASE}/css/app.css?v=${v}">
</head>
<body>
    <noscript>This demo needs JavaScript.</noscript>
    <script src="${BASE}/js/app.js?v=${v}"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// 4. the footer links to /sitemap.xml and /feed.xml (Laravel routes) – ship static versions
const seed = require(path.join(DEMO, 'src/mock/seed.json'));
const kebab = (s) => String(s).replace(/([a-z])([A-Z])/g, '$1-$2').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const origin = 'https://jbvillamayor.netlify.app';
const pages = ['/', '/marketplace', '/boards', '/influencers', '/teams', '/videos', '/events', ...seed.boards.map((b) => `/board/${b.id}/${kebab(b.title)}`)];
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${origin}${BASE}${p}</loc></url>`).join('\n')}\n</urlset>\n`
);
const latest = [...seed.posts].filter((p) => p.type === 'topic').sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 20);
fs.writeFileSync(
  path.join(OUT, 'feed.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Selectstart (UI demo)</title><link>${origin}${BASE}/</link><description>Latest community topics</description>\n${latest
    .map((p) => `<item><title>${esc(p.title)}</title><link>${origin}${BASE}/topic/${p.id}/${kebab(p.title)}</link><guid>${origin}${BASE}/topic/${p.id}</guid></item>`)
    .join('\n')}\n</channel></rss>\n`
);
fs.rmSync(path.join(OUT, 'mix-manifest.json'), { force: true });
console.log(`\nDemo built into ${OUT}`);
