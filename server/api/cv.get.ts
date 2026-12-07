// CV indirme/görüntüleme yönlendiricisi.
// Güncel CV adresi her istekte Supabase'den çözülür; boylece panelden yapılan
// değişiklik tarayıcı önbelleğine takılmadan anında geçerli olur.
import {fetchSettings, resolveCv} from '../utils/content';

export default defineEventHandler(async (event) => {
  const settings = await fetchSettings();
  const target = resolveCv(settings);
  setHeader(event, 'cache-control', 'no-store, max-age=0');
  return sendRedirect(event, target, 302);
});
