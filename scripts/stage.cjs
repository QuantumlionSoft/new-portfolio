const fs = require('node:fs');
fs.rmSync('dist', {recursive: true, force: true});
fs.mkdirSync('dist/admin', {recursive: true});
for (const file of [
  'index.html',
  'robots.txt',
  'styles.css',
  'portfolio.bundle.js',
  'admin/index.html',
  'admin/panel.css',
  'admin/panel.bundle.js'
]) fs.copyFileSync(file, `dist/${file}`);
fs.cpSync('assets', 'dist/assets', {recursive: true});
// Vercel/bağımsız dağıtım için statik sitemap (SITE_URL verilirse)
const siteUrl = process.env.SITE_URL;
if (siteUrl) {
  const url = siteUrl.replace(/\/+$/, '') + '/';
  fs.writeFileSync(
    'dist/sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${url}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url></urlset>\n`
  );
  fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${url}sitemap.xml\n`);
  console.log('sitemap.xml üretildi:', url);
}
