// Site ayarlarını yönetime döndürür.
import {yoneticiGerekli} from '../../utils/auth';
import {ayarlarOku} from '../../utils/db';

export default defineEventHandler((event) => {
  yoneticiGerekli(event);
  return {settings: ayarlarOku()};
});
