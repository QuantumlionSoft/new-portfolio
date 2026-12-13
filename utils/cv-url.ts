// CV bağlantısı normalizasyonu.
// Admin panelinden yapıştırılan paylaşım linkleri çoğu zaman dosyayı değil,
// bir görüntüleme sayfasını açar. Bu yardımcı, bilinen link kalıplarını
// doğrudan indirilebilir adreslere çevirir.

const DRIVE_ID = /(?:drive|docs)\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([A-Za-z0-9_-]{10,})/;

/**
 * Verilen URL'yi indirilebilir bir adrese dönüştürür.
 * - Google Drive `.../file/d/ID/view` → `.../uc?export=download&id=ID`
 * - Diğer adresler olduğu gibi döner.
 */
export function normalizeCvUrl(input: string | undefined | null): string {
  const url = (input || '').trim();
  if (!url) return '';

  const match = url.match(DRIVE_ID);
  if (match) return `https://drive.google.com/uc?export=download&id=${match[1]}`;

  return url;
}

/** Bağlantının kullanılabilir görünüp görünmediğini söyler (temel kontrol). */
export function isValidCvUrl(url: string): boolean {
  return /^https?:\/\/\S+\.\S+/.test(normalizeCvUrl(url));
}
