// Altyapı sağlık kontrolü.
export default defineEventHandler((event) => {
  try {
    const {n} = db().get('select count(*) as n from content_sections') as {n: number};
    return {
      ok: true,
      depo: dbTuru() || 'bilinmiyor',
      node: process.version,
      bolum_sayisi: n,
      contact_email: useRuntimeConfig().contactEmail || '(tanimsiz)',
      time: new Date().toISOString()
    };
  } catch (e) {
    setResponseStatus(event, 503);
    return {
      ok: false,
      depo: dbTuru() || 'bilinmiyor',
      node: process.version,
      error: (e as Error).message,
      time: new Date().toISOString()
    };
  }
});
