// Teşhis: /api/teshis — hiçbir hatayı yutmaz, ortamı ve Supabase zincirini raporlar.
import {fetchSettings, fetchSections, resolveCv} from '../utils/content';

export default defineEventHandler(async (event) => {
  setHeader(event, 'content-type', 'application/json; charset=utf-8');
  setHeader(event, 'cache-control', 'no-store');

  const rapor: any = {
    node: process.version,
    env: {
      SUPABASE_URL_var: !!process.env.SUPABASE_URL,
      SUPABASE_KEY_var: !!process.env.SUPABASE_PUBLISHABLE_KEY,
      VERCEL: process.env.VERCEL || null,
      VERCEL_ENV: process.env.VERCEL_ENV || null
    }
  };

  try {
    const rc: any = useRuntimeConfig();
    rapor.runtimeConfig = {
      supabaseUrl: rc?.public?.supabaseUrl || null,
      supabaseKey_uzunluk: (rc?.public?.supabaseKey || '').length,
      supabaseKey_onek: (rc?.public?.supabaseKey || '').slice(0, 14),
      siteUrl: rc?.public?.siteUrl || null
    };
  } catch (e: any) {
    rapor.runtimeConfigHata = e?.message || String(e);
  }

  try {
    const r = await fetch(`${useRuntimeConfig().public.supabaseUrl}/rest/v1/site_settings?select=key`, {
      headers: {
        apikey: useRuntimeConfig().public.supabaseKey,
        Authorization: `Bearer ${useRuntimeConfig().public.supabaseKey}`
      },
      signal: AbortSignal.timeout(8000)
    });
    rapor.hamFetch = {durum: r.status, govde: (await r.text()).slice(0, 300)};
  } catch (e: any) {
    rapor.hamFetchHata = `${e?.name}: ${e?.message}`;
  }

  try {
    const settings = await fetchSettings();
    rapor.fetchSettings = {anahtarlar: Object.keys(settings), cv: settings?.cv ?? null};
    rapor.cozulen = resolveCv(settings);
  } catch (e: any) {
    rapor.fetchSettingsHata = e?.message || String(e);
  }

  try {
    const rows = await fetchSections();
    rapor.fetchSections = {adet: rows.length, idler: rows.map((r: any) => r.id)};
  } catch (e: any) {
    rapor.fetchSectionsHata = e?.message || String(e);
  }

  return rapor;
});
