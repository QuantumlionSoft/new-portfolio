import {defineNuxtConfig} from 'nuxt/config';

// Veri ve dosyalar yerelde (SQLite + .data/uploads); bulut servisi gerekmez.
const SITE_URL = process.env.SITE_URL || 'http://localhost:3000';
// İletişim formu bildirimlerinin gideceği adres (FormSubmit ile e-posta atılır).
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'kaanergun78@gmail.com';

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: {enabled: false},
  ssr: true,

  app: {
    head: {
      htmlAttrs: {lang: 'tr', 'data-theme': 'dark'},
      title: 'Kaan Ergün | Full Stack Yazılım Geliştirici',
      meta: [
        {charset: 'utf-8'},
        {name: 'viewport', content: 'width=device-width, initial-scale=1.0'},
        {
          name: 'description',
          content:
            'Kaan Ergün, Samsun’da Python, Django, React ve Vue.js ile web uygulamaları geliştiren full stack yazılım geliştirici. Projelerini, deneyimini ve CV’sini inceleyin.'
        },
        {name: 'robots', content: 'index, follow, max-image-preview:large'},
        {property: 'og:type', content: 'website'},
        {property: 'og:locale', content: 'tr_TR'},
        {property: 'og:site_name', content: 'QuantumLion Soft'},
        {property: 'og:title', content: 'Kaan Ergün | Full Stack Yazılım Geliştirici'},
        {
          property: 'og:description',
          content:
            'Kaan Ergün, Samsun’da Python, Django, React ve Vue.js ile web uygulamaları geliştiren full stack yazılım geliştirici.'
        },
        {property: 'og:image', content: `${SITE_URL}/assets/og-cover.jpg`},
        {property: 'og:image:width', content: '1200'},
        {property: 'og:image:height', content: '630'},
        {name: 'twitter:card', content: 'summary_large_image'},
        {name: 'twitter:image', content: `${SITE_URL}/assets/og-cover.jpg`},
        {name: 'theme-color', content: '#0e0f13', media: '(prefers-color-scheme: dark)'},
        {name: 'theme-color', content: '#f3f1ec', media: '(prefers-color-scheme: light)'}
      ],
      link: [
        {rel: 'icon', type: 'image/png', href: '/assets/logo-black.png'},
        {rel: 'preconnect', href: 'https://fonts.googleapis.com'},
        {rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: ''},
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap'
        },
        {rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/remixicon@4.3.0/fonts/remixicon.css'}
      ]
    }
  },

  css: ['~/assets/css/styles.css', '~/assets/css/panel.css'],

  runtimeConfig: {
    contactEmail: CONTACT_EMAIL,
    public: {
      siteUrl: SITE_URL
    }
  },

  routeRules: {
    // Panelden yapılan düzenlemeler anında yayına yansısın diye ISR kapalı.
    // (Kişisel portfolyo trafiğinde SSR maliyeti önemsiz.)
    '/': {swr: false},
    '/admin/**': {ssr: false, headers: {'X-Robots-Tag': 'noindex, nofollow'}},
    '/assets/**': {headers: {'cache-control': 'public, max-age=31536000, immutable'}},
    '/api/contact': {cors: false}
  },

  // İçerik yerel SQLite'tan SSR ile gelir; statik varlıklar CDN'de kalır.
  // Yerel çalıştırma için preset gerekmez (node-server varsayılan).
  nitro: {
    preset: process.env.VERCEL ? 'vercel' : 'node-server',
    compressPublicAssets: true,
    // Top-level await gerekli: SQLite'ın WASM derlemesi (Node <22 yedeği)
    // modül yüklenirken bir kez hazırlanır, sonrası tamamen senkron çalışır.
    esbuild: {
      options: {target: 'esnext'}
    },
    // sql.js, .output içine gömülsün (telefonda node_modules olmayacak).
    externals: {
      inline: ['sql.js']
    }
  }
});
