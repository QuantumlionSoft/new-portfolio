// Altyapı sağlık kontrolü (yerel SQLite).
export default defineEventHandler((event) => {
  try {
    const {n} = db().prepare('select count(*) as n from content_sections').get() as {n: number};
    return {
      ok: true,
      depo: 'sqlite',
      bolum_sayisi: n,
      contact_email: useRuntimeConfig().contactEmail || '(tanimsiz)',
      time: new Date().toISOString()
    };
  } catch (e) {
    setResponseStatus(event, 503);
    return {ok: false, depo: 'sqlite', error: (e as Error).message, time: new Date().toISOString()};
  }
});
