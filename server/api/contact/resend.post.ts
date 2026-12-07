// Bir iletişim mesajının bildirim e-postasını yeniden gönderir (yalnızca yönetici).
import {createError, readBody} from 'h3';

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event);

  const body = await readBody(event);
  const id = String(body?.id || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw createError({statusCode: 400, statusMessage: 'Geçersiz mesaj kimliği.'});

  const db = supabaseServer();
  const {data: msg, error} = await db
    .from('contact_messages')
    .select('id,name,email,subject,message')
    .eq('id', id)
    .maybeSingle();
  if (error) throw createError({statusCode: 502, statusMessage: 'Mesaj okunamadı.'});
  if (!msg) throw createError({statusCode: 404, statusMessage: 'Mesaj bulunamadı.'});

  const result = await sendContactNotification(msg);
  // Güncelleme, yöneticinin kendi oturumuyla yapılır: RLS `messages_admin_update` izin verir.
  await supabaseAs(admin.token)
    .from('contact_messages')
    .update({mail_status: result.ok ? 'sent' : 'failed', mail_error: result.error ?? null})
    .eq('id', id);

  return {mailed: result.ok, error: result.error ?? null};
});
