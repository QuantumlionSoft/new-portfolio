// Dosya siler. Yayındaki CV silinemez: önce başka bir CV yayınlanmalı.
import {readBody} from 'h3';
import {yoneticiGerekli} from '../../utils/auth';
import {dosyaSil, type Kova} from '../../utils/storage';
import {ayarlarOku} from '../../utils/db';

export default defineEventHandler(async (event) => {
  yoneticiGerekli(event);
  const body = await readBody(event).catch(() => ({}));
  const kova = String(body?.bucket || body?.kova || 'media') as Kova;
  const ad = String(body?.name || '');
  if ((kova !== 'cv' && kova !== 'media') || !ad) {
    throw createError({statusCode: 400, statusMessage: 'Geçersiz istek.'});
  }

  if (kova === 'cv') {
    const yayindaki = ayarlarOku()?.cv;
    if (yayindaki?.mode === 'file' && String(yayindaki.url || '').includes(encodeURIComponent(ad))) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Yayındaki CV silinemez. Önce başka bir dosyayı yayınlayın.'
      });
    }
  }

  const silindi = dosyaSil(kova, ad);
  if (!silindi) throw createError({statusCode: 404, statusMessage: 'Dosya bulunamadı.'});
  return {ok: true};
});
