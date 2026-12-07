// CV indirme/görüntüleme yönlendiricisi.
// Güncel CV adresi her istekte Supabase'den çözülür; böylece panelden yapılan
// değişiklik tarayıcı önbelleğine takılmadan anında geçerli olur.
import {fetchSettings, resolveCv} from '../utils/content';

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store, max-age=0, must-revalidate');

  const settings = await fetchSettings();
  const target = resolveCv(settings);

  // Koruma: Supabase okunamazsa resolveCv kendisini döndürür — döngüye girmeyelim.
  if (!target || target === '/api/cv') {
    setResponseStatus(event, 503);
    return 'CV şu anda yayında değil. Lütfen daha sonra tekrar deneyin.';
  }

  // Yönlendirmeden önce dosyanın gerçekten erişilebilir olduğunu doğrula.
  // Eski/silinmiş bir adrese yönlendirip 404 göstermek yerine durumu açıkça bildir.
  if (/^https?:\/\//i.test(target)) {
    try {
      const head = await fetch(target, {method: 'HEAD', signal: AbortSignal.timeout(5000)});
      if (!head.ok) {
        setResponseStatus(event, 502);
        setHeader(event, 'content-type', 'text/plain; charset=utf-8');
        return `CV dosyasına ulaşılamadı (${head.status}). Panelden CV sekmesinde dosyayı yeniden yükleyin.\nAdres: ${target}`;
      }
    } catch (e) {
      setResponseStatus(event, 504);
      setHeader(event, 'content-type', 'text/plain; charset=utf-8');
      return `CV dosyası doğrulanamadı: ${(e as Error).message}\nAdres: ${target}`;
    }
  }

  return sendRedirect(event, target, 302);
});
