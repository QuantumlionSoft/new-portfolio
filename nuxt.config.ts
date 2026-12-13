import {defineNuxtConfig} from 'nuxt/config';

// Tamamen statik site: sunucu, veritabanı ve derleme adımı yok.
// Panel tarayıcıda çalışır (localStorage); iletişim formu mailto ile açılır.
const SITE_URL = process.env.SITE_URL || 'http://localhost:3000';
// İletişim formunun yönlendirdiği adres.
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'kaanergun78@gmail.com';

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: {enabled: false},
  ssr: false,
  experimental: {
    // Tüm JavaScript/CSS HTML'in içine gömülür: tek dosya, sıfır ek istek.
    // Statik sunucuda MIME/önbellek ayarı ne olursa olsun site açılır.
    inlineSSRStyles: true,
    payloadExtraction: false
  },

  app: {
    head: {
      htmlAttrs: {lang: 'tr'},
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
        // Yazı tipleri ve ikonlar SİTE İÇİNDE: CDN yok, internet gerekmez.
        // (Eski Android telefonda çevrimdışı/LAN erişiminde de tam görünür.)
        {rel: 'preload', href: '/vendor/fonts/inter-latin-wght-normal.woff2', as: 'font', type: 'font/woff2', crossorigin: ''},
        {rel: 'stylesheet', href: '/vendor/fonts.css'},
        {rel: 'stylesheet', href: '/vendor/remixicon.css'}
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
    // Statik site: tüm sayfalar derleme zamanında HTML olarak üretilir.
    // /assets statik dosya sunucusundan gelir; /api uçları hiç yok.
    '/assets/**': {headers: {'cache-control': 'public, max-age=31536000, immutable'}}
  },

  // Statik üretim: her rota prerender edilir → .output/public tam bir web sitesi.
  // Sunucu (Node) gerekmez; herhangi bir statik sunucu ya da dosya yeter.
  nitro: {
    preset: 'static',
    prerender: {
      crawlLinks: true,
      routes: ['/', '/admin']
    },
    compressPublicAssets: true,
    // Tek HTML dosyası: _nuxt yüklenemese bile sayfa çalışır.
    inlineDynamicImports: true
  },

});
