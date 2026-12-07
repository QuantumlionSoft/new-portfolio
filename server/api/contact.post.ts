// İletişim formu: doğrula, sınırla, Supabase'e yaz
import {createError, readBody} from 'h3';

const hits = new Map<string, number[]>();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 5;

export default defineEventHandler(async (event) => {
  const ip =
    (getRequestHeader(event, 'x-forwarded-for') || '').split(',')[0].trim() ||
    event.node.req.socket.remoteAddress ||
    'unknown';

  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW);
  if (list.length >= LIMIT) {
    throw createError({statusCode: 429, statusMessage: 'Çok fazla mesaj gönderildi. Lütfen sonra tekrar deneyin.'});
  }
  list.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, list);

  const body = await readBody(event);
  if (body?.website) throw createError({statusCode: 400, statusMessage: 'Gönderim reddedildi.'});

  const name = String(body?.name || '').trim().slice(0, 120);
  const email = String(body?.email || '').trim().slice(0, 200);
  const message = String(body?.message || '').trim().slice(0, 5000);
  const subjects = ['İş Teklifi', 'Freelance Proje', 'İş Birliği', 'Diğer'];
  const subject = subjects.includes(String(body?.subject)) ? String(body.subject) : 'Diğer';

  if (name.length < 2) throw createError({statusCode: 400, statusMessage: 'Lütfen adınızı yazın.'});
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
    throw createError({statusCode: 400, statusMessage: 'Geçerli bir e-posta adresi girin.'});
  if (message.length < 10)
    throw createError({statusCode: 400, statusMessage: 'Mesajınız en az 10 karakter olmalı.'});

  // Kayıt, RLS'i güvenli biçimde aşan SECURITY DEFINER fonksiyonuyla yapılır;
  // böylece yeni kaydın kimliği de döner.
  const {data: insertedId, error} = await supabaseServer().rpc('submit_contact_message', {
    p_name: name,
    p_email: email,
    p_subject: subject,
    p_message: message
  });
  if (error) {
    console.error('[contact] Supabase hatası:', error.message);
    throw createError({statusCode: 502, statusMessage: 'Mesaj şu anda kaydedilemedi. Lütfen tekrar deneyin.'});
  }

  // E-posta bildirimi: FormSubmit (kayıt/API anahtarı gerektirmez).
  // İlk gönderimde FormSubmit alıcı adrese bir onay bağlantısı yollar; linke bir kez
  // tıklandıktan sonra tüm mesajlar otomatik e-postalanır.
  // Mail gitmese bile mesaj Supabase'e kaydedildiği için burada hata fırlatılmaz.
  const delivered = await sendContactNotification({name, email, subject, message});

  // Teslim sonucu mesaja işlenir: panelde "mail gitti/gitmedi" olarak görünür.
  if (insertedId) {
    const {error: statusError} = await supabaseServer().rpc('set_contact_mail_status', {
      p_id: insertedId,
      p_ok: delivered.ok,
      p_error: delivered.ok ? null : delivered.error ?? 'bilinmeyen hata'
    });
    if (statusError) console.error('[contact] mail durumu yazılamadı:', statusError.message);
  }

  return {saved: true, mailed: delivered.ok, mailError: delivered.ok ? null : delivered.error ?? null};
});
