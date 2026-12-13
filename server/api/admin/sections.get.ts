// Tüm bölümleri (yayında olmayanlar dahil) yönetime döndürür.
import {yoneticiGerekli} from '../../utils/auth';
import {bolumlerOku} from '../../utils/db';

export default defineEventHandler((event) => {
  yoneticiGerekli(event);
  return {sections: bolumlerOku(true)};
});
