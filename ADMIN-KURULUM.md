# Yönetim Paneli Kurulumu

Panel **tamamen yereldir**: veritabanı SQLite, dosyalar diskte, kimlik doğrulama
kendi sunucunuzda. Supabase, Vercel ya da herhangi bir bulut hesabı gerekmez.

## 1. İlk kurulum

```bash
npm install
npm run dev
```

Panele gidin: **http://localhost:3000/admin**

Veritabanında henüz kullanıcı yoksa panel doğrudan **"Hesap oluştur"** ekranını
açar. Oluşturduğunuz **ilk hesap otomatik olarak `owner`** olur ve tam yetkiye
sahiptir. Şifre en az **8 karakter** olmalıdır.

> İlk hesabı oluşturduktan sonra kayıt ekranı kapanır. Başka bir hesap
> gerekiyorsa mevcut bir yönetici oturumu açıp oluşturmalıdır; yeni hesaplar
> `viewer` rolüyle açılır (okuma yetkisi, yazma yok).

## 2. Sekmeler

| Sekme | Ne yapılır |
|---|---|
| **İçerik** | Altı bölümün HTML'ini düzenleyip kaydetme. Kayıtlı HTML XSS'e karşı temizlenerek sunulur. |
| **Mesajlar** | İletişim formundan gelenler; durum (yeni/okundu/arşiv), silme, bildirim e-postasını yeniden deneme. |
| **CV** | PDF yükleme, tek tıkla yayınlama, dosya listesi, silme. Yayındaki dosya silinemez. |
| **Medya** | Görsel yükleme, bağlantı kopyalama, silme. |
| **Ayarlar** | Tema tercihi ve bildirim hattı testi. |

## 3. CV davranışı

Site içindeki tüm CV butonları **her zaman `/api/cv`** adresine gider. Bu rota
istek anında yayındaki dosyayı çözer:

- **Dosya modu** — yüklediğiniz PDF doğrudan sunulur (`application/pdf`).
- **Bağlantı modu** — harici HTTPS adresine yönlendirilir.

Böylece panelden CV değiştirdiğinizde tarayıcı önbelleği eski dosyayı gösteremez.

Yükleme sırasında seçtiğiniz dosyanın SHA-256 parmak izi, yayındaki CV ile
karşılaştırılır. Aynı içerikse uyarı verilir — "yükledim ama değişmedi"
durumunun nedeni genellikle budur.

## 4. Veri ve yedekleme

| Ne | Nerede |
|---|---|
| Veritabanı | `.data/portfolio.db` |
| CV | `.data/uploads/cv/` |
| Görseller | `.data/uploads/media/` |

**Yedekleme:** `.data` klasörünü kopyalamanız yeterli. Bu klasör `.gitignore`'da.

**Sıfırlama:** `.data` klasörünü silip sunucuyu yeniden başlatın. Şema yeniden
kurulur ve içerik `utils/fallback-content.ts` ile tohumlanır.

## 5. Sorun giderme

| Belirti | Çözüm |
|---|---|
| "Giriş gerekli" / 401 | Oturum süresi dolmuş olabilir; sayfayı yenileyip tekrar giriş yapın. |
| "Yönetici yetkisi gerekir" / 403 | Hesabınızın rolü `viewer`. Yönetici hesabıyla giriş yapın. |
| CV dosyası bulunamadı | Panelden CV sekmesinde dosyayı yeniden yükleyin. |
| Yükleme reddedildi | Yalnızca PDF (CV) ve PNG/JPG/WEBP/GIF/SVG (medya); CV sınırı 25 MB. |
| Değişiklikler görünmüyor | Sunucunun çalıştığını doğrulayın: `curl localhost:3000/api/health` |
| Port 3000 dolu | `PORT=3001 npm run dev` |

## 6. Güvenlik notları

- Şifreler **scrypt** (N=16384) + rastgele tuzla saklanır.
- Oturum belirtecinin yalnızca **SHA-256 özeti** veritabanında tutulur.
- Belirteç **httpOnly** çerezde taşınır: JavaScript okuyamaz (XSS koruması).
- Panelden gelen HTML, bağımlılıksız allowlist temizleyiciden geçer
  (`server/utils/sanitize.ts`); `script`, `iframe`, `style` ve `javascript:`
  adresleri atılır.
- Yüklenen dosya adları rastgele önekle üretilir; yol geçişi engellenir.
