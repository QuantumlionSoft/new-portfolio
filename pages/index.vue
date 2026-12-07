<script setup lang="ts">
import {FALLBACK_SECTIONS} from '~/utils/fallback-content';
import {normalizeCvUrl} from '~/utils/cv-url';
import {applyCvLink} from '~/utils/cv-link-html';

interface Section { id: string; label: string; body: string; sort_order: number }
interface ContentResponse { sections: Section[]; settings: Record<string, any> }

const SECTIONS = ['hakkimda', 'deneyim', 'projeler', 'beceriler', 'egitim', 'iletisim'] as const;

const {data} = await useFetch<ContentResponse>('/api/content', {
  key: 'site-content',
  default: () => ({sections: [], settings: {}})
});

const settings = computed(() => data.value?.settings || {});
const cvUrl = computed(() => {
  // Sunucu çözümlemesi (drive linki → indirme adresi) hazır gelir; yoksa yerelde hesapla.
  const resolved = settings.value?.resolvedCvUrl as string | undefined;
  if (resolved) return resolved;
  const cv = settings.value?.cv;
  if (cv && (cv.mode === 'link' || cv.mode === 'file') && cv.url) {
    return normalizeCvUrl(cv.url) || '/assets/Kaan_Ergun_CV.pdf';
  }
  return '/assets/Kaan_Ergun_CV.pdf';
});
/** Drive linklerinde `download` niteliği işe yaramaz; görüntüleyici yeni sekmede açılır. */
const cvIsExternal = computed(() => /^https?:\/\//.test(cvUrl.value));
const themeMode = computed(() => (settings.value?.theme?.mode === 'light' ? 'light' : 'dark'));

/** Supabase'den gelen (sunucuda sanitize edilmiş) içerik; yoksa statik yedek. */
function sectionHtml(id: string): string {
  const row = data.value?.sections?.find((s) => s.id === id);
  const html = row && typeof row.body === 'string' && row.body.trim() ? row.body : FALLBACK_SECTIONS[id] || '';
  return applyCvLink(html, cvUrl.value);
}

useHead({
  htmlAttrs: {lang: 'tr', 'data-theme': themeMode.value},
  script: [
    {
      key: 'ldjson',
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        name: 'Kaan Ergün — Full Stack Yazılım Geliştirici Portfolyosu',
        inLanguage: 'tr-TR',
        mainEntity: {
          '@type': 'Person',
          name: 'Kaan Ergün',
          jobTitle: 'Full Stack Yazılım Geliştirici',
          sameAs: ['https://github.com/QuantumlionSoft', 'https://www.linkedin.com/in/quantumlionsoft/'],
          knowsAbout: ['Python', 'Django', 'JavaScript', 'React', 'Vue.js', 'Nuxt 3', 'Veri Analitiği', 'Makine Öğrenmesi']
        }
      })
    }
  ]
});

onMounted(async () => {
  const {initPortfolio} = await import('~/utils/portfolio-client');
  initPortfolio({contactEndpoint: '/api/contact', cvUrl: cvUrl.value});
  // görüntüleme sayacı (sessiz)
  fetch('/api/views', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({path: location.pathname, referrer: document.referrer})
  }).catch(() => {});
});
</script>

<template>
  <div class="site-shell">
    <!-- MOBİL ÜST BAR -->
    <header class="topbar">
      <a href="#hakkimda" class="topbar-brand">
        <img src="/assets/logo-white.png" alt="QLS logo" class="logo-img" />
        <span>Kaan Ergün</span>
      </a>
      <div class="topbar-actions">
        <button class="utility-btn" id="themeBtn" type="button" aria-label="Açık temaya geç" title="Açık temaya geç">
          <i class="ri-sun-line" aria-hidden="true"></i>
        </button>
        <button class="menu-btn" id="menuBtn" type="button" aria-label="Menüyü aç" aria-controls="sidebar" aria-expanded="false">
          <i class="ri-menu-3-line" aria-hidden="true"></i>
        </button>
      </div>
    </header>

    <!-- KENAR ÇUBUĞU -->
    <button class="desktop-menu" id="desktopMenu" aria-controls="sidebar" aria-expanded="true" aria-label="Sol menüyü daralt" title="Sol menüyü daralt" type="button">
      <i class="ri-side-bar-line" aria-hidden="true"></i>
    </button>
    <aside class="sidebar" id="sidebar">
      <div class="sb-top">
        <a href="#hakkimda" class="brand">
          <img src="/assets/logo-white.png" alt="QuantumLionSoft logo" class="logo-img brand-logo" />
          <div class="brand-text"><strong>QuantumLion</strong><span>Soft</span></div>
        </a>
      </div>

      <nav class="nav" id="nav">
        <span class="nav-label">Menü</span>
        <a href="#hakkimda" class="active"><i class="ri-user-3-line"></i><span>Hakkımda</span><em>01</em></a>
        <a href="#deneyim"><i class="ri-briefcase-4-line"></i><span>Deneyim</span><em>02</em></a>
        <a href="#projeler"><i class="ri-stack-line"></i><span>Projeler</span><em>03</em></a>
        <a href="#beceriler"><i class="ri-code-s-slash-line"></i><span>Beceriler</span><em>04</em></a>
        <a href="#egitim"><i class="ri-graduation-cap-line"></i><span>Eğitim</span><em>05</em></a>
        <a href="#iletisim"><i class="ri-mail-send-line"></i><span>İletişim</span><em>06</em></a>
      </nav>

      <div class="sb-bottom">
        <a :href="cvUrl" :download="cvIsExternal ? undefined : true"
           :target="cvIsExternal ? '_blank' : undefined"
           :rel="cvIsExternal ? 'noopener' : undefined"
           class="btn btn-primary btn-block">
          <i class="ri-download-2-line"></i> CV İndir
        </a>
        <div class="sb-social">
          <a href="https://github.com/QuantumlionSoft" target="_blank" rel="noopener" aria-label="GitHub"><i class="ri-github-fill"></i></a>
          <a href="https://www.linkedin.com/in/quantumlionsoft/" target="_blank" rel="noopener" aria-label="LinkedIn"><i class="ri-linkedin-fill"></i></a>
          <a href="mailto:kaanergun78@gmail.com" aria-label="E-posta"><i class="ri-mail-fill"></i></a>
          <a href="https://wa.me/905326462955" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="ri-whatsapp-fill"></i></a>
        </div>
        <p class="sb-copy">© <span id="year">{{ new Date().getFullYear() }}</span> QuantumLion Soft. Tüm hakları saklıdır.</p>
      </div>
    </aside>
    <div class="overlay" id="overlay"></div>

    <main class="main">
      <section
        v-for="id in SECTIONS"
        :key="id"
        :id="id"
        class="section"
        :class="{'hero': id === 'hakkimda'}"
        v-html="sectionHtml(id)"
      />
    </main>
  </div>
</template>
