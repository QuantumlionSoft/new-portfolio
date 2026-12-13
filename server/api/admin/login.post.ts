// Yönetici girişi — e-posta + şifre, httpOnly çerez oturumu.
import {createError, readBody} from 'h3';
import {kullaniciBul, sifreDogrula, oturumOlustur, cerezAyarla} from '../../utils/auth';

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  const email = String(body?.email || '').trim().toLowerCase();
  const sifre = String(body?.password || '');

  if (!email || !sifre) throw createError({statusCode: 400, statusMessage: 'E-posta ve şifre gerekli.'});

  const kullanici = kullaniciBul(email);
  // Zamanlama saldırısını zorlaştırmak için kullanıcı yoksa da hash doğrula.
  const gecerli = kullanici
    ? sifreDogrula(sifre, kullanici.password_hash)
    : sifreDogrula(sifre, 'scrypt$00$00');

  if (!kullanici || !gecerli) {
    throw createError({statusCode: 401, statusMessage: 'E-posta veya şifre hatalı.'});
  }

  cerezAyarla(event, oturumOlustur(kullanici.id));
  return {
    user: {id: kullanici.id, email: kullanici.email, role: kullanici.role},
    profile: {
      id: kullanici.id,
      email: kullanici.email,
      display_name: kullanici.display_name || kullanici.email,
      role: kullanici.role
    }
  };
});
