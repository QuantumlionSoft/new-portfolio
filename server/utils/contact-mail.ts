// İletişim formu bildirim e-postası — FormSubmit (ücretsiz, hesap gerektirmez).
// İlk gönderimden önce FormSubmit alıcıya bir kez onay bağlantısı yollar.
export type MailResult = {ok: boolean; error?: string};

export async function sendContactNotification(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<MailResult> {
  const config = useRuntimeConfig();
  const to = config.contactEmail;
  if (!to) return {ok: false, error: 'CONTACT_EMAIL tanımlı değil'};

  const time = new Date().toLocaleString('tr-TR', {timeZone: 'Europe/Istanbul'});

  try {
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify({
        _subject: `[Portfolyo] ${payload.subject} — ${payload.name}`,
        _template: 'table',
        _captcha: 'false',
        _replyto: payload.email,
        name: payload.name,
        email: payload.email,
        konu: payload.subject,
        mesaj: payload.message,
        tarih: time
      }),
      signal: AbortSignal.timeout(8000)
    });
    const text = await res.text().catch(() => '');
    if (!res.ok) {
      console.error('[contact] FormSubmit yanıtı:', res.status, text);
      return {ok: false, error: `HTTP ${res.status}: ${text.slice(0, 300)}`};
    }
    if (/activat/i.test(text)) {
      console.error('[contact] FormSubmit onay bekliyor:', text.slice(0, 300));
      return {ok: false, error: 'FormSubmit onayı bekliyor (gelen kutusundaki aktivasyon linki)'};
    }
    return {ok: true};
  } catch (e) {
    const msg = (e as Error).message;
    console.error('[contact] E-posta gönderilemedi:', msg);
    return {ok: false, error: msg};
  }
}
