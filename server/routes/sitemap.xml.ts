// Dinamik sitemap.xml
export default defineEventHandler((event) => {
  const config = useRuntimeConfig();
  const site = (config.public.siteUrl || '').replace(/\/+$/, '');
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8');
  if (!site) {
    setResponseStatus(event, 404);
    return '';
  }
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url></urlset>`;
});
