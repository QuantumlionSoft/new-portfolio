# QuantumLion Soft — Yerel Vue portfolyosu

Node.js 20+ ile proje dizininde:

```sh
npm ci
npm run dev
```

- Portfolyo: http://127.0.0.1:8080/
- Yönetim: http://127.0.0.1:8080/admin
- İlk açılışta üretilen yönetici anahtarı: `data/.admin-key`. Kendi terminalinizde dosyayı açıp anahtarı panele girin. İsterseniz `PORTFOLIO_ADMIN_KEY` ortam değişkeniyle en az 32 karakter uzunluğunda kendi anahtarınızı kullanabilirsiniz. Anahtarı paylaşmayın.
- Panelde **CV** sekmesinde varsayılan PDF, yerel PDF yükleme (en fazla 5 MB) veya HTTPS bağlantısı seçilebilir. **Değişiklikleri kaydet** düğmesi içeriği `data/portfolio.json` dosyasına yazar. Yüklenen PDF aynı dosyada Base64 olarak saklanır. Veritabanı yoktur.
- `data/defaults.json` ilk çalıştırmada kullanılan başlangıç içeriğidir. Düzenlemelerinizi yedeklemek için `data/portfolio.json` dosyasını kopyalayın. Yeniden derleme bu dosyayı silmez.
- Vercel ve Supabase yapılandırması aktif projeden kaldırıldı. Eski kod `archive/` altında tutulur ve sunucu tarafından yayınlanmaz.
