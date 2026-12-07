# QuantumLion Soft — Portfolyo (Nuxt 3)

Kaan Ergün'ün kişisel portfolyosu. **Nuxt 3 (SSR)** + **Supabase** (Postgres, Auth, Storage) ile çalışır, Vercel'e deploy edilir.

## Yerel geliştirme

```sh
npm install --legacy-peer-deps
npm run dev          # http://0.0.0.0:3000
```

> `--legacy-peer-deps` gerekli (`npm` peer çözümleme hatası). Kolaylık için `.npmrc` dosyasında tanımlıdır.

Diğer komutlar:

```sh
npm run build        # üretim derlemesi (.output/)
npm run preview      # derlemeyi önizle
npm run start        # node .output/server/index.mjs
```

## Mimari

| Katman | Yol | Görev |
| --- | --- | --- |
| Ana sayfa | `pages/index.vue` | `useFetch('/api/content')` ile SSR; Supabase yoksa `utils/fallback-content.ts` yedeği |
| Yönetim | `pages/admin/index.vue` | İstemci taraflı (ssr kapalı, noindex) panel: içerik, mesajlar, CV, medya, ayarlar |
| API | `server/api/*.ts` | `content`, `contact`, `views`, `health` |
| Sunucu yardımcıları | `server/utils/*.ts` | Supabase sunucu istemcisi, içerik okuma + `sanitize-html` |
| İstemci | `utils/portfolio-client.ts` | Tema, menü, scroll-spy, reveal, proje filtresi, iletişim formu |
| İstemci auth | `utils/admin/auth.ts`, `utils/admin/content.ts` | Supabase Auth + içerik CRUD |
| Stiller | `assets/css/styles.css`, `assets/css/panel.css` | Site ve panel teması |

İçerik HTML'i **sunucuda** sanitize edilir (`server/api/content.get.ts`), böylece `sanitize-html` istemci paketine girmez.

## Ortam değişkenleri

`nuxt.config.ts` içinde varsayılan değerler tanımlıdır; Vercel'de override edebilirsiniz:

| Değişken | Açıklama |
| --- | --- |
| `SUPABASE_URL` | Supabase proje URL'i |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) anahtarı |
| `SITE_URL` | Kanonik site adresi (og:image, sitemap, robots için) |

`.env` dosyası `.gitignore` içindedir.

## Yönetim paneli

1. `https://<site>/admin` adresini açın.
2. **İlk kurulum** sekmesinden e-posta + şifre ile hesap oluşturun. **İlk kayıt olan hesap otomatik olarak `owner` rolü alır.**
3. Sonraki girişlerde **Giriş yap** sekmesini kullanın. Anahtar kodu yoktur; kimlik doğrulaması Supabase Auth üzerinden yapılır.
4. İlk hesaptan sonra kayıt olan kullanıcılar `viewer` rolünde kalır ve panele erişemez.

Ayrıntılar: `ADMIN-KURULUM.md`

## Vercel

`vercel.json` framework'ü `nuxtjs` olarak bildirir; Nitro, `VERCEL` ortam değişkeni bulunduğunda otomatik `vercel` preset'i ile derlenir. Depoda `api/` klasörü **yoktur** — Vercel'in eski "Serverless Functions" davranışına düşmemesi için sunucu rotaları `server/api/` altındadır.

## SEO

`/robots.txt` ve `/sitemap.xml` dinamik olarak üretilir (`server/routes/`). Ana sayfa `ProfilePage` JSON-LD içerir, `swr: 60` ile önbelleklenir; `/admin/**` aramaya kapalıdır.
