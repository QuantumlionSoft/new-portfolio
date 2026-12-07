// Bildirim e-postası zincirini sınar (yalnızca yönetici).
// FormSubmit'in ham yanıtını döndürür: onay bekliyor mu, adres geçerli mi?
import {useRuntimeConfig} from '#imports';

export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  const config = useRuntimeConfig();
  const to = config.contactEmail;

  const result = await sendContactNotification({
    name: 'Bağlantı Testi',
    email: 'test@quantumlionsoft.local',
    subject: 'Diğer',
    message: 'Bu, yönetim panelinden gönderilmiş bir bildirim testidir. Bu e-postayı görüyorsanız form bildirimleri çalışıyor.'
  });

  return {
    to,
    ok: result.ok,
    error: result.error ?? null,
    hint: result.ok
      ? 'FormSubmit isteği kabul edildi. E-posta birkaç dakika içinde gelmeli; gelmezse spam/gereksiz klasörüne bakın.'
      : /activat/i.test(result.error || '')
        ? 'FormSubmit bu adres için onay bekliyor. Gelen kutusunda ve spam klasöründe "Activate" konulu e-postayı bulup onaylayın.'
        : 'Gönderim başarısız. Hata metnini inceleyin.'
  };
});
