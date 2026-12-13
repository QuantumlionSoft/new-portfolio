// Bölüm kimlikleri ve etiketleri — sunucu ve panel tarafından paylaşılır.
// (İstemci paketine girmemeli diye db.ts'ten ayrı tutulur.)
export const SECTION_LABELS: Record<string, string> = {
  hakkimda: 'Hakkımda',
  deneyim: 'Deneyim',
  projeler: 'Projeler',
  beceriler: 'Beceriler',
  egitim: 'Eğitim',
  iletisim: 'İletişim'
};
export const SECTION_IDS = Object.keys(SECTION_LABELS);

/** Bölümlerin ne içerdiğini anlatan kısa açıklamalar (panel editörü için). */
export const SECTION_HINTS: Record<string, string> = {
  hakkimda: 'Sayfanın en üstü: başlık, kısa tanıtım, CV butonu ve fotoğraf kartı.',
  deneyim: 'İş deneyimi zaman çizelgesi veya kart listesi.',
  projeler: 'Proje kartları ve kategori filtreleri.',
  beceriler: 'Teknoloji grupları ve seviye çubukları.',
  egitim: 'Okul, derece ve tarih bilgileri.',
  iletisim: 'İletişim formu, e-posta ve sosyal bağlantılar.'
};

/** Editörde sık kullanılan HTML iskeletleri (tek tıkla eklenir). */
export const SECTION_TEMPLATES: Record<string, {etiket: string; html: string}[]> = {
  hakkimda: [
    {etiket: 'Başlık', html: '<h2>Başlık</h2>\n'},
    {etiket: 'Paragraf', html: '<p>Metin…</p>\n'},
    {etiket: 'Buton', html: '<a href="#projeler" class="btn btn-primary">Projelerimi Gör</a>\n'}
  ],
  deneyim: [
    {etiket: 'Zaman satırı', html: '<div class="timeline">\n  <article class="tl-item reveal">\n    <span class="tl-dot"></span>\n    <div class="tl-card">\n      <span class="tl-date">2024 — Günümüz</span>\n      <h3>Pozisyon</h3>\n      <p class="tl-org">Şirket · Şehir</p>\n      <p>Açıklama…</p>\n    </div>\n  </article>\n</div>\n'}
  ],
  projeler: [
    {etiket: 'Proje kartı', html: '<article class="project reveal" data-cat="web">\n  <div class="project-top">\n    <i class="ri-folder-3-line"></i>\n    <span class="project-tag">Web</span>\n  </div>\n  <h3>Proje Adı</h3>\n  <p>Kısa açıklama…</p>\n  <div class="project-tech"><span>Python</span><span>Django</span></div>\n</article>\n'}
  ],
  beceriler: [
    {etiket: 'Beceri grubu', html: '<div class="skill-group reveal">\n  <h3>Kategori</h3>\n  <div class="skill">\n    <span>Teknoloji</span>\n    <div class="bar"><i style="width:85%"></i></div>\n  </div>\n</div>\n'}
  ],
  egitim: [
    {etiket: 'Eğitim kartı', html: '<div class="edu-card reveal">\n  <span class="edu-date">2019 — 2023</span>\n  <h3>Bölüm</h3>\n  <p class="edu-org">Üniversite</p>\n</div>\n'}
  ],
  iletisim: [
    {etiket: 'Bağlantı', html: '<a href="mailto:kaanergun78@gmail.com" class="btn btn-primary">E-posta gönder</a>\n'}
  ]
};
