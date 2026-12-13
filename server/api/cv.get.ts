// CV görüntüleme yönlendiricisi.
//
// Güncel CV adresi her istekte yerel veritabanından çözülür; böylece panelden
// yapılan değişiklik tarayıcı önbelleğine takılmadan anında geçerli olur.
//
// • mode='file' → dosya bu sunucuda; doğrudan akıtılır (yönlendirme yok, ek
//   istek yok, tarayıcıda PDF görüntüleyicide açılır).
// • mode='link' → harici adrese 302 yönlendirilir.
//
// ?probe=1 → dosya göndermez, JSON teşhis döndürür.
import {fetchSettings} from '../utils/content';
import {normalizeCvUrl} from '~/utils/cv-url';
import {dosyaSun, dosyaVar} from '../utils/storage';

function metin(event: any, kod: number, mesaj: string) {
  setResponseStatus(event, kod);
  setHeader(event, 'content-type', 'text/plain; charset=utf-8');
  return mesaj;
}

/** panelde kayıtlı url'den yerel dosya adını çıkarır: /api/file/cv/<ad> */
function yerelAd(url: string): string | null {
  const m = String(url || '').match(/\/api\/file\/cv\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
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

  let cv: any = null;
  try {
    const settings = await fetchSettings();
    rapor.settings_anahtarlari = Object.keys(settings);
    cv = settings?.cv ?? null;
    rapor.cv_ayari = cv;
  } catch (e: any) {
    rapor.hata = `ayar okunamadı: ${e?.message || e}`;
    if (probe) return bitir();
    return metin(event, 503, `CV ayarı okunamadı: ${e?.message || e}`);
  }

  if (!cv || (cv.mode !== 'file' && cv.mode !== 'link') || !cv.url) {
    rapor.hata = 'CV hedefi yok (site_settings.cv boş)';
    if (probe) return bitir();
    return metin(event, 503, 'CV şu anda yayında değil. Lütfen daha sonra tekrar deneyin.');
  }

  // Yerel dosya: doğrudan sun.
  if (cv.mode === 'file') {
    const ad = yerelAd(cv.url);
    rapor.dosya = ad;
    if (!ad || !dosyaVar('cv', ad)) {
      rapor.hata = 'yerel dosya bulunamadı';
      if (probe) return bitir();
      return metin(
        event,
        502,
        'CV dosyası diskte bulunamadı. Panelden CV sekmesinde dosyayı yeniden yükleyin.'
      );
    }
    rapor.sonuc = 'dosya erişilebilir';
    if (probe) return bitir();
    return dosyaSun(event, 'cv', ad);
  }

  // Harici bağlantı: doğrula ve yönlendir.
  const hedef = normalizeCvUrl(cv.url);
  rapor.hedef = hedef;
  if (!hedef || hedef === '/api/cv') {
    rapor.hata = 'geçersiz harici adres';
    if (probe) return bitir();
    return metin(event, 503, 'CV bağlantısı geçersiz. Lütfen panelden kontrol edin.');
  }

  if (/^https?:\/\//i.test(hedef)) {
    let erisim = false;
    try {
      const head = await fetch(hedef, {method: 'HEAD', signal: AbortSignal.timeout(5000)});
      rapor.head_durum = head.status;
      erisim = head.ok;
      if (!head.ok) {
        const range = await fetch(hedef, {
          headers: {range: 'bytes=0-0'},
          signal: AbortSignal.timeout(5000)
        });
        rapor.range_durum = range.status;
        erisim = range.ok || range.status === 416;
      }
    } catch (e: any) {
      rapor.erisim_hatasi = e?.message || String(e);
    }
    if (!erisim) {
      rapor.sonuc = 'dosyaya ulaşılamadı';
      if (probe) return bitir();
      return metin(event, 502, `CV bağlantısına ulaşılamadı.\nAdres: ${hedef}`);
    }
    rapor.sonuc = 'dosya erişilebilir';
  }

  if (probe) return bitir();
  return sendRedirect(event, hedef, 302);
});
