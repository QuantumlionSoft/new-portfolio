// Tek bir ayarı yazar (ör. cv).
import {readBody} from 'h3';
import {yoneticiGerekli} from '../../utils/auth';
import {ayarYaz} from '../../utils/db';

export default defineEventHandler(async (event) => {
  const kullanici = yoneticiGerekli(event);
  const body = await readBody(event).catch(() => ({}));
  const key = String(body?.key || '').trim();
  if (!/^[a-z][a-z0-9_]{1,40}$/i.test(key)) {
    throw createError({statusCode: 400, statusMessage: 'Geçersiz ayar anahtarı.'});
  }
  ayarYaz(key, body?.value ?? null, kullanici.id);
  return {ok: true, key};
});
