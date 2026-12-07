// Supabase istemcisi — yalnızca publishable (anon) anahtar tarayıcıda kullanılır.
// Veri erişimi RLS politikalarıyla korunur; service_role anahtarı asla istemciye girmez.
import {createClient} from '@supabase/supabase-js';

const SUPABASE_URL = 'https://zqwsfdsejuxdvvwkbewp.supabase.co';
const SUPABASE_KEY = 'sb_publishable_U69Ffdi0wO6xvtTZpfmrJA_r0M-cVwT';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce'
  }
});
