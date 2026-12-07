// CV yayın durumunu düz metin olarak döndürür (tarayıcıdan okunabilir teşhis).
import {fetchSettings, fetchSections, resolveCv} from '../utils/content';

export default defineEventHandler(async (event) => {
  setHeader(event, 'content-type', 'text/plain; charset=utf-8');
  setHeader(event, 'cache-control', 'no-store, max-age=0');

  const [settings, sections] = await Promise.all([fetchSettings(), fetchSections()]);
  const cv = settings?.cv ?? null;
  const resolved = resolveCv(settings);
  const hakkimda = (sections || []).find((s: any) => s.id === 'hakkimda');
  const body = hakkimda?.body || '';
  const etiketler = [...body.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>[\s\S]{0,200}?CV/gi)].map((m) => m[1]);

  return [
    'CV DURUM RAPORU',
    `zaman: ${new Date().toISOString()}`,
    `ayar_okundu: ${Object.keys(settings || {}).length > 0}`,
    `cv_ayari: ${JSON.stringify(cv)}`,
    `cozulen_adres: ${resolved}`,
    `bolum_sayisi: ${(sections || []).length}`,
    `hakkimda_eski_link_var: ${/assets\/Kaan_Ergun_CV\.pdf/.test(body)}`,
    `hakkimda_yeni_link_var: ${/storage\/v1\/object\/public\/cv/.test(body)}`,
    `cv_buton_adresleri: ${etiketler.join(' | ') || 'bulunamadı'}`
  ].join('\n');
});
