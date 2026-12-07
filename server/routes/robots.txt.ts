// Dinamik robots.txt — SITE_URL'ye göre sitemap satırı
export default defineEventHandler((event) => {
  const config = useRuntimeConfig();
  const site = (config.public.siteUrl || '').replace(/\/+$/, '');
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8');
  const lines = ['User-agent: *', 'Allow: /'];
  if (site) lines.push(`Sitemap: ${site}/sitemap.xml`);
  return lines.join('\n') + '\n';
});
