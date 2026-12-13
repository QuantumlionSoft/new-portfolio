// Panel kimlik doğrulama yardımcıları — yerel API (/api/admin/*) üzerinden.
export {girisYap as signIn, kayitOl as signUp, cikisYap as signOut} from './api';
import {aktifKullanici, type Profil} from './api';

export type {Profil};

/** Oturumdaki kullanıcı profilini döndürür (yoksa null). */
export async function currentProfile(): Promise<Profil | null> {
  try {
    const {profile} = await aktifKullanici();
    return profile ?? null;
  } catch {
    return null;
  }
}

/** Çerez oturumu olduğu için dinlenecek bir istemci olayı yok. */
export function onAuthChange(_cb: (user: any) => void) {
  return () => {};
}
