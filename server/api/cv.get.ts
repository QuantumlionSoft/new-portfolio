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

  return sendRedirect(event, target, 302);
});
