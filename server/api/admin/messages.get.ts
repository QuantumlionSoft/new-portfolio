// İletişim mesajlarını listeler.
import {yoneticiGerekli} from '../../utils/auth';
import {db} from '../../utils/db';

export default defineEventHandler((event) => {
  yoneticiGerekli(event);
  const rows = db()
    .prepare(
      `select id, name, email, subject, message, status, mail_status, mail_error, created_at
         from contact_messages order by created_at desc limit 500`
    )
    .all();
  return {messages: rows};
});
