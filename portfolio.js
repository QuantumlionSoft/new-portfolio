import {initPortfolio, applyRemoteContent} from './app.js';
import {getSections, getSettings, resolveCv} from './lib/content.js';
import {trackView} from './lib/contact.js';

/**
 * Sayfa statik HTML ile açılır (SEO ve JS kapalıyken de çalışır).
 * Supabase'den yayınlanan içerik gelirse yerine render edilir; gelmezse
 * mevcut statik metin dokunulmadan kalır.
 */
async function boot() {
  initPortfolio();

  try {
    const [sections, settings] = await Promise.all([getSections(), getSettings()]);
    if (Array.isArray(sections) && sections.length) {
      applyRemoteContent(sections, settings);
    }
    const cvUrl = resolveCv(settings);
    if (cvUrl !== 'assets/Kaan_Ergun_CV.pdf') {
      document.querySelectorAll('a[href="assets/Kaan_Ergun_CV.pdf"]').forEach((a) => {
        a.setAttribute('href', cvUrl);
      });
    }
  } catch (e) {
    // Supabase erişilemezse statik içerik korunur; ziyaretçiye hata gösterilmez.
    console.warn('Uzaktan içerik yüklenemedi, statik sürüm kullanılıyor.', e?.message || e);
  }

  trackView(location.pathname);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, {once: true});
} else {
  boot();
}
