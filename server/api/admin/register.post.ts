// İlk kayıt / hesap oluşturma.
// Veritabanında hiç kullanıcı yoksa ilk kayıt otomatik olarak `owner` olur.
import {readBody} from 'h3';
import {kullaniciOlustur, kullaniciSayisi, oturumOlustur, cerezAyarla} from '../../utils/auth';

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  const kullanici = kullaniciOlustur(String(body?.email || ''), String(body?.password || ''));
  cerezAyarla(event, oturumOlustur(kullanici.id));
  return {
    user: {id: kullanici.id, email: kullanici.email, role: kullanici.role},
    profile: {
      id: kullanici.id,
      email: kullanici.email,
      display_name: kullanici.display_name,
      role: kullanici.role
    },
    kullanici_var: kullaniciSayisi() > 0
  };
});
