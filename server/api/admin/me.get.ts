// Mevcut oturumdaki kullanıcıyı döndürür (panel açılışında çağrılır).
import {oturumCoz, COOKIE_NAME, kullaniciSayisi} from '../../utils/auth';

export default defineEventHandler((event) => {
  const kullanici = oturumCoz(getCookie(event, COOKIE_NAME));
  if (!kullanici) {
    // Hiç kullanıcı yoksa panel "ilk kayıt" moduna geçer.
    return {user: null, ilk_kurulum: kullaniciSayisi() === 0};
  }
  return {
    user: {id: kullanici.id, email: kullanici.email, role: kullanici.role},
    profile: {
      id: kullanici.id,
      email: kullanici.email,
      display_name: kullanici.display_name || kullanici.email,
      role: kullanici.role
    },
    ilk_kurulum: false
  };
});
