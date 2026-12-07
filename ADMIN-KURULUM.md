# Yönetim Paneli Kurulumu (Nuxt + Supabase)

Panel: `https://<site-adresi>/admin`

Kimlik doğrulaması **Supabase Auth** ile yapılır. Anahtar kodu / yerel dosya yoktur.

## İlk kurulum

1. Siteyi yayına alın ve `/admin` adresini açın.
2. **İlk kurulum** sekmesine geçin.
3. E-posta ve en az 6 karakterlik bir şifre girin → **Hesabı oluştur**.
4. İlk kayıt olan hesap, veritabanı tetikleyicisi sayesinde otomatik olarak `owner` rolü alır.
5. Panel açılır. Sonraki girişlerde **Giriş yap** sekmesini kullanın.

> İlk hesabı siz oluşturun. İlk kayıttan sonra açılan hesaplar `viewer` olur ve içerik düzenleyemez.

## Paneller

| Sekme | İşlev |
| --- | --- |
| **İçerik** | 6 bölümün (Hakkımda, Deneyim, Projeler, Beceriler, Eğitim, İletişim) HTML içeriğini düzenler. Kaydedince site anında güncellenir. |
| **Mesajlar** | İletişim formundan gelen mesajlar; okundu/yanıtlandı/arşiv durumları, CSV dışa aktarma. |
| **CV** | Varsayılan PDF, Supabase Storage'a PDF yükleme veya harici HTTPS bağlantısı. |
| **Medya** | Supabase Storage `media` kovasına görsel yükleme, bağlantı kopyalama, silme. |
| **Ayarlar** | Varsayılan tema (koyu/açık), hesap ve altyapı bilgisi. |

## Güvenlik

- Tüm tablolarda RLS açıktır. Yazma işlemleri yalnızca `owner`/`admin` rollerine izinlidir.
- İçerik HTML'i sunucuda `sanitize-html` ile temizlenir (XSS koruması).
- `/api/contact` saatte 10 istek ile sınırlanır ve honeypot alanı içerir.
- `/admin` sayfası `X-Robots-Tag: noindex, nofollow` başlığı ile sunulur.

## Sorun giderme

| Belirti | Çözüm |
| --- | --- |
| "Yetkisiz hesap" | Hesabın `profiles.role` değeri `admin` veya `owner` olmalı. Supabase panelinden güncelleyin. |
| Giriş yapılamıyor | Supabase → Authentication → Providers → Email açık mı, kullanıcı doğrulanmış mı kontrol edin. |
| İçerik değişmiyor | Ana sayfa 60 saniye SWR önbelleği kullanır; en geç 1 dakika içinde yansır. |
| Görsel yüklenemiyor | Storage `media` kovası ve politikaları mevcut mu kontrol edin (Supabase → Storage). |
