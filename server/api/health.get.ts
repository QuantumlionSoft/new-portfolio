// Altyapı sağlık kontrolü
export default defineEventHandler(async (event) => {
  const tani: Record<string, any> = {
    time: new Date().toISOString(),
    // İletişim bildirim adresinin runtime config'ten okunabildiğini gösterir
    // (adres gizli değil, sitenin iletişim bölümünde zaten açık yazıyor).
    contact_email: useRuntimeConfig().contactEmail || '(tanimsiz)'
  };
  try {
    const {error} = await supabaseServer().from('content_sections').select('id').limit(1);
    if (error) throw error;
    return {ok: true, supabase: 200, ...tani};
  } catch (e) {
    setResponseStatus(event, 503);
    return {ok: false, supabase: 0, ...tani, error: (e as Error).message};
  }
});
