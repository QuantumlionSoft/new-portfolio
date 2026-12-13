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
