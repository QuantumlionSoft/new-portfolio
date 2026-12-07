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

  const {error} = await supabaseServer().from('contact_messages').insert({name, email, subject, message});
  if (error) {
    console.error('[contact] Supabase hatası:', error.message);
    throw createError({statusCode: 502, statusMessage: 'Mesaj şu anda kaydedilemedi. Lütfen tekrar deneyin.'});
  }
  return {saved: true};
});
