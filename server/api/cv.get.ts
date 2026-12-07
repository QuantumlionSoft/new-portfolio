// CV indirme/görüntüleme yönlendiricisi.
// Güncel CV adresi her istekte Supabase'den çözülür; böylece panelden yapılan
// değişiklik tarayıcı önbelleğine takılmadan anında geçerli olur.
//
// ?probe=1 → yönlendirme yapmaz, JSON teşhis döndürür (sorun tespiti için).
// Bu rota HİÇBİR durumda ham 500 göstermemeli: hata olsa bile açıklamalı
// düz metin ya da JSON döner.
import {fetchSettings} from '../utils/content';
import {normalizeCvUrl} from '~/utils/cv-url';

function metin(event: any, kod: number, mesaj: string) {
  setResponseStatus(event, kod);
  setHeader(event, 'content-type', 'text/plain; charset=utf-8');
  return mesaj;
}

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store, max-age=0, must-revalidate');

  const probe = String(getQuery(event).probe || '') === '1';
  const rapor: Record<string, any> = {probe};
  const bitir = () => {
    setResponseStatus(event, 200);
    setHeader(event, 'content-type', 'application/json; charset=utf-8');
    return rapor;
  };

  let target = '/api/cv';
  try {
    const settings = await fetchSettings();
    rapor.settings_anahtarlari = Object.keys(settings);
    rapor.cv_ayari = settings?.cv ?? null;

    // Hedefi BURADA çöz: resolveCv her zaman '/api/cv' döner (site içi
    // butonlar için). Yönlendiricinin gerçek dosya adresine ihtiyacı var.
    const cv = settings?.cv;
    if (cv && (cv.mode === 'link' || cv.mode === 'file') && cv.url) {
      target = normalizeCvUrl(cv.url) || '/api/cv';
    } else {
      target = '/api/cv';
    }
    rapor.hedef = target;
  } catch (e: any) {
    rapor.hata = `ayar okunamadı: ${e?.message || e}`;
    if (probe) return bitir();
    return metin(event, 503, `CV ayarı okunamadı: ${e?.message || e}`);
  }

  // Koruma: hedef yoksa ya da kendine dönüyorsa yönlendirme yapmayalım (döngü).
  if (!target || target === '/api/cv') {
    rapor.hata = 'CV hedefi yok (site_settings.cv boş ya da okunamadı)';
    if (probe) return bitir();
    return metin(event, 503, 'CV şu anda yayında değil. Lütfen daha sonra tekrar deneyin.');
  }

  // Yönlendirmeden önce dosyanın gerçekten erişilebilir olduğunu doğrula.
  if (/^https?:\/\//i.test(target)) {
    let erisim = false;
    try {
      const head = await fetch(target, {method: 'HEAD', signal: AbortSignal.timeout(5000)});
      rapor.head_durum = head.status;
      rapor.head_tur = head.headers.get('content-type');
      rapor.head_uzunluk = head.headers.get('content-length');
      erisim = head.ok;

      // Bazı depolama/CDN'ler HEAD'e 403/405 dönebilir; tek baytlık GET ile doğrula.
      if (!head.ok) {
        const range = await fetch(target, {
          headers: {range: 'bytes=0-0'},
          signal: AbortSignal.timeout(5000)
        });
        rapor.range_durum = range.status;
        rapor.range_tur = range.headers.get('content-type');
        erisim = range.ok || range.status === 416;
        if (erisim) rapor.not = 'HEAD başarısızdı, GET Range ile erişim doğrulandı';
      }
    } catch (e: any) {
      rapor.erisim_hatasi = e?.message || String(e);
    }

    if (!erisim) {
      rapor.sonuc = 'dosyaya ulaşılamadı';
      if (probe) return bitir();
      return metin(
        event,
        502,
        `CV dosyasına ulaşılamadı. Panelden CV sekmesinde dosyayı yeniden yükleyin.\nAdres: ${target}`
      );
    }
    rapor.sonuc = 'dosya erişilebilir';
  }

  if (probe) return bitir();
  return sendRedirect(event, target, 302);
});
