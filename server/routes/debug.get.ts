// GEÇİCİ TEŞHİS — silinecek. Düz metin döndürür ki uzaktan okunabilsin.
import {fetchSettings, fetchSections, resolveCv} from '../utils/content';

export default defineEventHandler(async (event) => {
  setHeader(event, 'content-type', 'text/plain; charset=utf-8');
  setHeader(event, 'cache-control', 'no-store');
  const settings = await fetchSettings();
  const sections = await fetchSections();
  const cv = settings?.cv;
  const hakkimda = (sections || []).find((s: any) => s.id === 'hakkimda');
  const body = hakkimda?.body || '';
  const lines = [
    `saat: ${new Date().toISOString()}`,
    `ayar_sayisi: ${Object.keys(settings || {}).length}`,
    `cv_ayar: ${JSON.stringify(cv ?? null)}`,
    `resolved_cv: ${resolveCv(settings)}`,
    `bolum_sayisi: ${(sections || []).length}`,
    `hakkimda_eski_link: ${/assets\/Kaan_Ergun_CV\.pdf/.test(body)}`,
    `hakkimda_yeni_link: ${/storage\/v1\/object\/public\/cv/.test(body)}`,
    `hakkimda_cv_etiket: ${(body.match(/<a[^>]*(?:CV|storage\/v1)[^>]*>/)?.[0] || 'yok').slice(0, 300)}`
  ];
  return lines.join('\n');
});
