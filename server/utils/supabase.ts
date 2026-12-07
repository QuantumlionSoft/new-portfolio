// Sunucu tarafı Supabase istemcisi (SSR içerik çekme, API rotaları)
import {createClient, type SupabaseClient} from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Kullanıcının access token'ı ile çalışan istemci — RLS yönetici politikaları devreye girer. */
export function supabaseAs(accessToken: string): SupabaseClient {
  const config = useRuntimeConfig();
  return createClient(config.public.supabaseUrl, config.public.supabaseKey, {
    auth: {persistSession: false, autoRefreshToken: false},
    global: {headers: {Authorization: `Bearer ${accessToken}`}}
  });
}

export function supabaseServer(): SupabaseClient {
  if (client) return client;
  const config = useRuntimeConfig();
  client = createClient(config.public.supabaseUrl, config.public.supabaseKey, {
    auth: {persistSession: false, autoRefreshToken: false}
  });
  return client;
}
