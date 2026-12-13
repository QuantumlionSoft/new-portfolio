// Yüklenen dosyaları sunar: /api/file/cv/<ad>, /api/file/media/<ad>
import {dosyaSun} from '../../utils/storage';

export default defineEventHandler((event) => {
  const parts = (getRouterParam(event, 'path') || '').split('/').filter(Boolean);
  if (parts.length !== 2) {
    throw createError({statusCode: 404, statusMessage: 'Bulunamadı.'});
  }
  return dosyaSun(event, decodeURIComponent(parts[0]), decodeURIComponent(parts[1]));
});
