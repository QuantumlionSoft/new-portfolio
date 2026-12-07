// İletişim formu gönderimi ve hafif görüntüleme sayacı
import {supabase} from './supabase.js';

const SUBJECTS = ['İş Teklifi', 'Freelance Proje', 'İş Birliği', 'Diğer'];

/** Formu doğrulayıp contact_messages tablosuna yazar. */
export async function sendMessage({name, email, subject, message}) {
  const payload = {
    name: String(name || '').trim().slice(0, 120),
    email: String(email || '').trim().slice(0, 200),
    subject: SUBJECTS.includes(subject) ? subject : 'Diğer',
    message: String(message || '').trim().slice(0, 5000)
  };
  if (payload.name.length < 2) throw new Error('Lütfen adınızı yazın.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) throw new Error('Geçerli bir e-posta adresi girin.');
  if (payload.message.length < 10) throw new Error('Mesajınız en az 10 karakter olmalı.');

  const {error} = await supabase.from('contact_messages').insert(payload);
  if (error) throw new Error('Mesaj gönderilemedi. Lütfen daha sonra tekrar deneyin.');
  return true;
}

/** Sayfa görüntülemesini kaydeder (hata olsa da sessizce yutar). */
export function trackView(path) {
  try {
    supabase.from('page_views').insert({
      path: String(path || '/').slice(0, 200),
      referrer: document.referrer ? document.referrer.slice(0, 500) : null
    }).then(() => {}, () => {});
  } catch (e) { /* analytics asla sayfayı bozmasın */ }
}
