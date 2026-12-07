// İstemci tarafı Supabase (admin paneli için)
import {createClient, type SupabaseClient} from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function useSupabase(): SupabaseClient {
  if (client) return client;
  const config = useRuntimeConfig();
  client = createClient(config.public.supabaseUrl, config.public.supabaseKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce'
    }
  });
  return client;
}
