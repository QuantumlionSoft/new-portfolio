// GEÇİCİ TEŞHİS UCU — FormSubmit'e gerçek çağrı yapıp yanıtı olduğu gibi döner.
// Vercel sunucusundan çalıştığı için dış ağa erişebilir.
import {sendContactNotification} from '../utils/contact-mail';

export default defineEventHandler(async () => {
  const sonuc = await sendContactNotification({
    name: 'Mail Teşhis',
    email: 'kaanergun78@gmail.com',
    subject: 'Diğer',
    message: 'Bu, iletişim formu bildirim hattının çalıştığını doğrulamak için gönderilmiş bir test mesajıdır.'
  });
  return {sonuc, config_adres: useRuntimeConfig().contactEmail || '(tanimsiz)'};
});
