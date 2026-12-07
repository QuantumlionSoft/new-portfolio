// Hafif görüntüleme sayacı — hata olsa da 200 döner, sayfayı bozmaz
export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  try {
    await supabaseServer().from('page_views').insert({
      path: String(body?.path || '/').slice(0, 200),
      referrer: body?.referrer ? String(body.referrer).slice(0, 500) : null
    });
  } catch {
    /* sessizce yut */
  }
  return {ok: true};
});
