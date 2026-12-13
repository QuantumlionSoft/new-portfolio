// Kurtarma ucu: hiç sahip/yönetici yoksa, oturum açmış kullanıcıyı sahip yapar.
//
// Neden gerekli: yanlışlıkla owner hesabı silinirse (ya da kayıt sırasında
// başka bir görüntüleyici hesap varsa) panel kilitleniyordu. Bu uç yalnızca
// ORTADA HİÇ SAHİP YOKKEN çalışır; sahip varken 403 döner.
import {oturumCoz, COOKIE_NAME, ilkSahipYap, sahipVarMi} from '../../utils/auth';

export default defineEventHandler((event) => {
  const kullanici = oturumCoz(getCookie(event, COOKIE_NAME));
  if (!kullanici) {
    throw createError({statusCode: 401, statusMessage: 'Önce giriş yapın.'});
  }
  if (sahipVarMi()) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Sitenin zaten bir sahibi var. Rol değişikliği için o hesaptan giriş yapın.'
    });
  }
  const oldu = ilkSahipYap(kullanici.id);
  if (!oldu) {
    throw createError({statusCode: 409, statusMessage: 'İşlem tamamlanamadı, tekrar deneyin.'});
  }
  return {
    ok: true,
    user: {id: kullanici.id, email: kullanici.email, role: 'owner'},
    profile: {
      id: kullanici.id,
      email: kullanici.email,
      display_name: kullanici.display_name || kullanici.email,
      role: 'owner'
    }
  };
});
