// Mesaj durumunu günceller (new/read/archived).
import {readBody} from 'h3';
import {yoneticiGerekli} from '../../utils/auth';
import {db} from '../../utils/db';

const DURUMLAR = ['new', 'read', 'archived'];

export default defineEventHandler(async (event) => {
  yoneticiGerekli(event);
  const body = await readBody(event).catch(() => ({}));
  const id = String(body?.id || '');
  const status = String(body?.status || '');
  if (!id || !DURUMLAR.includes(status)) {
    throw createError({statusCode: 400, statusMessage: 'Geçersiz mesaj veya durum.'});
  }
  const bilgi = db().prepare('update contact_messages set status = ? where id = ?').run(status, id);
  return {ok: bilgi.changes > 0, id, status};
});
