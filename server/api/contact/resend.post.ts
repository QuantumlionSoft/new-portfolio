// Bir iletişim mesajının bildirim e-postasını yeniden gönderir (yalnızca yönetici).
import {createError, readBody} from 'h3';
import {yoneticiGerekli} from '../../utils/auth';
import {db} from '../../utils/db';

export default defineEventHandler(async (event) => {
  yoneticiGerekli(event);
  const body = await readBody(event).catch(() => ({}));
  const id = String(body?.id || '').trim();
  if (!id) throw createError({statusCode: 400, statusMessage: 'Geçersiz mesaj kimliği.'});

  const msg = db()
    .prepare('select id, name, email, subject, message from contact_messages where id = ?')
    .get(id) as {id: string; name: string; email: string; subject: string; message: string} | undefined;
  if (!msg) throw createError({statusCode: 404, statusMessage: 'Mesaj bulunamadı.'});

  const result = await sendContactNotification(msg);
  db()
    .prepare('update contact_messages set mail_status = ?, mail_error = ? where id = ?')
    .run(result.ok ? 'sent' : 'failed', result.ok ? null : (result.error ?? '').slice(0, 500), id);

  return {mailed: result.ok, error: result.error ?? null};
});
