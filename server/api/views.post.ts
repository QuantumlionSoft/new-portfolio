// Hafif görüntüleme sayacı — hata olsa da 200 döner, sayfayı bozmaz.
export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  try {
    db()
      .prepare('insert into page_views (path, referrer) values (?, ?)')
      .run(
        String(body?.path || '/').slice(0, 200),
        body?.referrer ? String(body.referrer).slice(0, 500) : null
      );
  } catch {
    /* sessizce yut */
  }
  return {ok: true};
});
