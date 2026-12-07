// Altyapı sağlık kontrolü
export default defineEventHandler(async (event) => {
  try {
    const {error} = await supabaseServer().from('content_sections').select('id').limit(1);
    if (error) throw error;
    return {ok: true, supabase: 200, time: new Date().toISOString()};
  } catch (e) {
    setResponseStatus(event, 503);
    return {ok: false, supabase: 0, time: new Date().toISOString(), error: (e as Error).message};
  }
});
