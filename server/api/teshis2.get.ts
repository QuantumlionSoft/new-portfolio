// Teşhis v2: her adımı ayrı ayrı dener, hangisinin patladığını kesin gösterir.
import {createClient} from '@supabase/supabase-js';

export default defineEventHandler(async (event) => {
  setHeader(event, 'content-type', 'application/json; charset=utf-8');
  setHeader(event, 'cache-control', 'no-store');

  const rc: any = useRuntimeConfig();
  const url = rc.public.supabaseUrl;
  const key = rc.public.supabaseKey;
  const r: any = {node: process.version, url, key_uzunluk: key?.length || 0};

  // A) ham fetch
  try {
    const res = await fetch(`${url}/rest/v1/content_sections?select=id&limit=1`, {
      headers: {apikey: key, Authorization: `Bearer ${key}`},
      signal: AbortSignal.timeout(9000)
    });
    r.A_hamFetch = {durum: res.status, govde: (await res.text()).slice(0, 200)};
  } catch (e: any) {
    r.A_hamFetch = {hata: `${e?.name}: ${e?.message}: ${e?.cause?.message ?? ''}`};
  }

  // B) supabase-js: basit select
  try {
    const c = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false}});
    const {data, error} = await c.from('content_sections').select('id').limit(1);
    r.B_select_id = {adet: data?.length ?? null, hata: error?.message ?? null};
  } catch (e: any) {
    r.B_select_id = {hata: `${e?.name}: ${e?.message}`};
  }

  // C) supabase-js: virgüllü select (fetchSettings'in kullandığı biçim)
  try {
    const c = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false}});
    const {data, error} = await c.from('site_settings').select('key,value');
    r.C_select_key_value = {adet: data?.length ?? null, hata: error?.message ?? null};
  } catch (e: any) {
    r.C_select_key_value = {hata: `${e?.name}: ${e?.message}`};
  }

  // D) ORDER BY'li select (fetchSections'ın kullandığı biçim)
  try {
    const c = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false}});
    const {data, error} = await c
      .from('content_sections')
      .select('id,label,body,sort_order,published')
      .eq('published', true)
      .order('sort_order', {ascending: true});
    r.D_ordered = {adet: data?.length ?? null, hata: error?.message ?? null};
  } catch (e: any) {
    r.D_ordered = {hata: `${e?.name}: ${e?.message}`};
  }

  return r;
});
