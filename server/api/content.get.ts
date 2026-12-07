// Ana sayfa için SSR içerik uç noktası — HTML burada sanitize edilir,
// böylece sanitize-html istemci paketine hiç girmez.
import {fetchSections, fetchSettings, sanitizeContent} from '../utils/content';

export default defineEventHandler(async () => {
  const [rawSections, settings] = await Promise.all([fetchSections(), fetchSettings()]);
  const sections = (rawSections || []).map((row: any) => ({
    ...row,
    body: typeof row.body === 'string' && row.body.trim() ? sanitizeContent(row.body) : ''
  }));
  return {sections, settings};
});
