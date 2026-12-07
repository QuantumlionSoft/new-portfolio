// Ana sayfa için SSR içerik uç noktası — HTML burada sanitize edilir,
// böylece HTML temizleyici istemci paketine hiç girmez.
import {fetchSections, fetchSettings, sanitizeContent, resolveCv, applyCvLink} from '../utils/content';

export default defineEventHandler(async () => {
  const [rawSections, settings] = await Promise.all([fetchSections(), fetchSettings()]);
  const cvUrl = resolveCv(settings);
  const sections = (rawSections || []).map((row: any) => ({
    ...row,
    // Sabit CV bağlantıları güncel adresle değiştirilir; "CV'yi Görüntüle" her zaman çalışır.
    body: typeof row.body === 'string' && row.body.trim() ? applyCvLink(sanitizeContent(row.body), cvUrl) : ''
  }));
  return {sections, settings: {...settings, resolvedCvUrl: cvUrl}};
});
