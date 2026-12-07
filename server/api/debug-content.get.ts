// GEÇİCİ TEŞHİS: sunucunun Supabase'den ne okuduğunu gösterir. Teşhis sonrası silinecek.
import {fetchSettings, fetchSections, resolveCv} from '../utils/content';

export default defineEventHandler(async () => {
  const settings = await fetchSettings();
  const sections = await fetchSections();
  const cv = settings?.cv;
  const hakkimda = (sections || []).find((s: any) => s.id === 'hakkimda');
  return {
    saat: new Date().toISOString(),
    ayarSayisi: Object.keys(settings || {}).length,
    cvAyar: cv ?? null,
    resolvedCv: resolveCv(settings),
    bolumSayisi: (sections || []).length,
    hakkimdaEskiLink: /assets\/Kaan_Ergun_CV\.pdf/.test(hakkimda?.body || ''),
    hakkimdaGuncelLink: /storage\/v1\/object\/public\/cv/.test(hakkimda?.body || ''),
    hakkimdaIlkCvParca: (hakkimda?.body || '').match(/<a[^>]*CV[^>]*>/)?.[0] ?? null
  };
});
