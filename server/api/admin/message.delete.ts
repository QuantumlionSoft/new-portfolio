// Mesajı siler.
import {readBody} from 'h3';
import {yoneticiGerekli} from '../../utils/auth';
import {db} from '../../utils/db';

export default defineEventHandler(async (event) => {
  yoneticiGerekli(event);
  const body = await readBody(event).catch(() => ({}));
  const id = String(body?.id || '');
  if (!id) throw createError({statusCode: 400, statusMessage: 'Mesaj kimliği gerekli.'});
  const bilgi = db().prepare('delete from contact_messages where id = ?').run(id);
  return {ok: bilgi.changes > 0};
});
