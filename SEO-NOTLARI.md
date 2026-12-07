# Portfolyo SEO planı

## Hedef aramalar

| Öncelik | Aramalar | Uygun alan |
| --- | --- | --- |
| İsim ve marka | Kaan Ergün, Kaan Ergün portfolyo, Kaan Ergün CV, QuantumLion Soft | Başlık, Hakkımda, CV |
| Meslek ve şehir | Kaan Ergün full stack developer, Samsun full stack yazılım geliştirici, Samsun web uygulama geliştirici | Hakkımda ve deneyim |
| Uzmanlık | Python Django geliştirici, React ve Vue.js geliştirici, veri analitiği projeleri | Teknoloji yığını ve projeler |
| Proje | KonyaBus, toplu taşıma veri analitiği, yolcu talep tahmini | KonyaBus proje kartı |

`meta keywords` kullanılmadı; Google bu etiketi sıralama için kullanmaz. Terimleri görünür başlıklarda ve gerçek proje açıklamalarında, doğal biçimde kullanın.

## Yayına çıkınca

1. Siteyi herkesin erişebildiği kalıcı bir HTTPS adresine alın. `localhost` ve kapalı önizlemeler dizine eklenmez.
2. Sunucuda `SITE_URL` değerini kalıcı, herkese açık HTTPS ana adresi olarak ayarlayın. Bu ayar canonical, Open Graph URL/görseli, `sitemap.xml` ve robots.txt içindeki sitemap satırını otomatik üretir. Arama motoruna yerel veya tahmini bir URL gönderilmez.
3. Harita yalnızca ana sayfayı içerir; `#projeler` gibi bölümler ve `/admin` eklenmez. Başlıklar ve portfolyo içeriği JavaScript olmadan da ilk HTML yanıtında sunulur.
4. Google Search Console’da alanı doğrulayın, URL Denetimi ile ana sayfayı test edip dizine ekleme isteyin. Bu istek indeksleme veya sıralama garantisi vermez.

Yönetim sayfasında `noindex` var. `robots.txt` ile engellenmediği için tarayıcılar `noindex` yönergesini okuyabilir. Yönetici işlemleri ayrıca anahtarla korunur.
