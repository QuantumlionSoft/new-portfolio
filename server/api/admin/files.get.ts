// Bir klasördeki dosyaları listeler (?kova=cv|media).
import {yoneticiGerekli} from '../../utils/auth';
import {dosyalariListele, type Kova} from '../../utils/storage';

export default defineEventHandler((event) => {
  yoneticiGerekli(event);
  const kova = String(getQuery(event).kova || 'media') as Kova;
  if (kova !== 'cv' && kova !== 'media') {
    throw createError({statusCode: 400, statusMessage: 'Geçersiz klasör.'});
  }
  return {files: dosyalariListele(kova)};
});
