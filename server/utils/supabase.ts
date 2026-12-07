// Sunucu tarafı Supabase istemcisi (SSR içerik çekme, API rotaları)
import {createClient, type SupabaseClient} from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function supabaseServer(): SupabaseClient {
  if (client) return client;
  const config = useRuntimeConfig();
  client = createClient(config.public.supabaseUrl, config.public.supabaseKey, {
    auth: {persistSession: false, autoRefreshToken: false}
  });
  return client;
}
