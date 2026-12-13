# Kaan Ergün — Portfolyo

Nuxt 3 (SSR) kişisel portfolyo sitesi. **Tümüyle yerel çalışır**: veritabanı
SQLite, dosyalar diskte, kimlik doğrulama kendi sunucusunda. Bulut servisi ya da
veritabanı hesabı gerekmez.

## Çalıştırma

```bash
npm install
npm run dev          # http://localhost:3000
```

Üretim derlemesi:

```bash
npm run build
npm run start        # .output/server/index.mjs
```

## Yönetim paneli

`http://localhost:3000/admin`

- **İlk kayıt `owner` olur.** Panelde veritabanında hiç kullanıcı yoksa doğrudan
  "Hesap oluştur" ekranı açılır. İlk oluşturulan hesap tam yetkilidir.
- Sonraki hesaplar `viewer` olarak açılır (okuma), yönetici yetkisi gerekir.

Panelden yapılabilenler: içerik bölümlerini düzenleyip yayınlama, gelen
mesajları okuma/durum değiştirme/silme, CV PDF yükleme ve yayınlama (dosya
listesi, tek tıkla yayınla, sil), medya görselleri yükleme, tema kaydetme.

## Veri konumu

| Ne | Nerede |
|---|---|
| Veritabanı | `.data/portfolio.db` (SQLite, WAL modu) |
| CV / görseller | `.data/uploads/cv/`, `.data/uploads/media/` |

`.data/` klasörü `.gitignore`'da — yedeklemek için bu klasörü kopyalamanız yeterli.

### Şema ve başlangıç içeriği

Tablo şeması ilk açılışta `server/utils/db.ts` içinde otomatik kurulur.
`content_sections` boşsa site içeriği `utils/fallback-content.ts` ile tohumlanır,
yani ilk açılışta site dolu gelir.

## Ortam değişkenleri

Tümü isteğe bağlı, bkz. `.env.example`.

## Mimari notlar

- **Kimlik doğrulama:** şifreler scrypt (N=16384) + rastgele tuzla saklanır;
  oturum belirtecinin yalnızca SHA-256 özeti veritabanında tutulur, tarayıcıda
  `httpOnly` çerezde taşınır.
- **Dosya sunumu:** dosyalar `/api/file/{cv|media}/{ad}` üzerinden verilir;
  `.data` klasörü doğrudan dışarı açılmaz. Dosya adları rastgele önekle üretilir,
  yol geçişi ve ad çakışması engellenir.
- **CV:** site içi butonlar her zaman `/api/cv`'ye gider; bu rota o an yayındaki
  dosyayı okur. Panelden CV değiştirildiğinde tarayıcı önbelleği eski dosyayı
  gösteremez.
- **İçerik güvenliği:** panelden gelen HTML, bağımlılıksız allowlist temizleyiciden
  (`server/utils/sanitize.ts`) geçer.
