// Supabase Auth yardımcıları — admin girişi (e-posta + şifre)
import type {SupabaseClient} from '@supabase/supabase-js';

/** E-posta/şifre ile giriş yapar. */
export async function signIn(sb: SupabaseClient, email: string, password: string) {
  const {data, error} = await sb.auth.signInWithPassword({email: email.trim(), password});
  if (error) {
    const map: Record<string, string> = {
      'Invalid login credentials': 'E-posta veya şifre hatalı.',
      'Email not confirmed': 'E-posta adresiniz doğrulanmamış.',
      'Too many requests': 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.'
    };
    throw new Error(map[error.message] || 'Giriş yapılamadı: ' + error.message);
  }
  return data;
}

/** Yeni hesap oluşturur (ilk kurulum). */
export async function signUp(sb: SupabaseClient, email: string, password: string) {
  const {data, error} = await sb.auth.signUp({email: email.trim(), password});
  if (error) {
    const map: Record<string, string> = {
      'User already registered': 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin.',
      'Password should be at least 6 characters': 'Şifre en az 6 karakter olmalı.',
      'Signups not allowed for this instance': 'Yeni kayıt kapalı. Site sahibiyle iletişime geçin.'
    };
    throw new Error(map[error.message] || 'Hesap oluşturulamadı: ' + error.message);
  }
  return data;
}

export async function signOut(sb: SupabaseClient) {
  await sb.auth.signOut();
}

export async function currentProfile(sb: SupabaseClient) {
  const {data: userData} = await sb.auth.getUser();
  const user = userData?.user;
  if (!user) return null;
  const {data, error} = await sb
    .from('profiles')
    .select('id,email,display_name,avatar_url,role')
    .eq('id', user.id)
    .single();
  if (error) return {id: user.id, email: user.email, display_name: user.email, role: 'viewer'};
  return data;
}

export function onAuthChange(sb: SupabaseClient, cb: (user: any) => void) {
  const {data} = sb.auth.onAuthStateChange((_event, session) => cb(session?.user || null));
  return () => data.subscription.unsubscribe();
}
