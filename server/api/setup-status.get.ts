// Panel ilk açılışta kurulum gerekip gerekmediğini öğrenir.
import {kullaniciSayisi} from '../utils/auth';

export default defineEventHandler(() => {
  const n = kullaniciSayisi();
  return {kurulum_gerekli: n === 0, kullanici_sayisi: n};
});
