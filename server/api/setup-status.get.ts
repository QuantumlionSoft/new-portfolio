// Panel ilk açılışta kurulum gerekip gerekmediğini öğrenir.
import {kullaniciSayisi, sahipVarMi} from '../utils/auth';

export default defineEventHandler(() => {
  const n = kullaniciSayisi();
  return {
    // Hiç kullanıcı yoksa ilk kurulum açılır.
    kurulum_gerekli: n === 0,
    kullanici_sayisi: n,
    // Sahip/yönetici hesabı var mı? Panelin "yetkisiz" ekranı bunu kullanır.
    sahip_var: sahipVarMi()
  };
});
