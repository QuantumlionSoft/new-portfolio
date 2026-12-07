// Supabase Auth yardımcıları — admin girişi için e-posta + şifre
import {supabase} from './supabase.js';

/** E-posta/şifre ile giriş yapar. */
export async function signIn(email, password) {
  const {data, error} = await supabase.auth.signInWithPassword({email: email.trim(), password});
  if (error) {
    const map = {
      'Invalid login credentials': 'E-posta veya şifre hatalı.',
      'Email not confirmed': 'E-posta adresiniz doğrulanmamış.',
      'Too many requests': 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.'
    };
    throw new Error(map[error.message] || 'Giriş yapılamadı: ' + error.message);
  }
  return data;
}

/** Yeni hesap oluşturur (yalnızca ilk kurulum için). */
export async function signUp(email, password) {
  const {data, error} = await supabase.auth.signUp({email: email.trim(), password});
  if (error) {
    const map = {
      'User already registered': 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin.',
      'Password should be at least 6 characters': 'Şifre en az 6 karakter olmalı.',
      'Signups not allowed for this instance': 'Yeni kayıt kapalı. Site sahibiyle iletişime geçin.'
    };
    throw new Error(map[error.message] || 'Hesap oluşturulamadı: ' + error.message);
  }
  return data;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function currentUser() {
  const {data} = await supabase.auth.getUser();
  return data?.user || null;
}

/** Kullanıcının rolünü profilden okur. */
export async function currentProfile() {
  const user = await currentUser();
  if (!user) return null;
  const {data, error} = await supabase
    .from('profiles')
    .select('id,email,display_name,avatar_url,role')
    .eq('id', user.id)
    .single();
  if (error) return {id: user.id, email: user.email, role: 'viewer'};
  return data;
}

/** Oturum açıksa ve admin ise içerik panele erişebilir. */
export async function isAdmin() {
  const profile = await currentProfile();
  return !!profile && ['owner', 'admin'].includes(profile.role);
}

export function onAuthChange(cb) {
  const {data} = supabase.auth.onAuthStateChange((_event, session) => {
    cb(session?.user || null);
  });
  return () => data.subscription.unsubscribe();
}
