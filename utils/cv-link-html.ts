// HTML içindeki CV bağlantılarını güncel adrese taşır.
// Hem sunucu (sanitize sonrası) hem istemci (yedek içerik) tarafında kullanılır.

/**
 * Eski CV adresleri: göreli ("assets/…"), mutlak ("/assets/…") ve Drive linkleri.
 * Panelden gelen içerikte baştaki "/" zamanla düşebiliyor, ikisi de yakalanır.
 */
const OLD_CV_HREF =
  '(?:\\.?/?assets\\/Kaan_Ergun_CV\\.pdf|https:\\/\\/drive\\.google\\.com\\/[^"]*|/api/cv)';

/** Tek bir <a …> etiketinin niteliklerini ayrıştırıp yeniden kurar. */
function rewriteTag(tag: string, cvUrl: string): string {
  const inner = tag.replace(/^<a\b/i, '').replace(/>$/, '');
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][-\w:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(inner))) {
    const name = m[1].toLowerCase();
    if (name === 'href' || name === 'download' || name === 'target' || name === 'rel') continue;
    attrs[name] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  attrs.href = cvUrl;
  attrs.target = '_blank';
  attrs.rel = 'noopener';
  const out = Object.entries(attrs)
    .map(([k, v]) => (v === '' ? k : `${k}="${v.replace(/"/g, '&quot;')}"`))
    .join(' ');
  return `<a ${out}>`;
}

/** İçerikteki eski CV bağlantılarını verilen adrese çevirir. */
export function applyCvLink(html: string, cvUrl: string): string {
  if (!html || !cvUrl) return html;
  const re = new RegExp(`<a\\b[^>]*href="${OLD_CV_HREF}"[^>]*>`, 'gi');
  return html.replace(re, (tag) => rewriteTag(tag, cvUrl));
}

/**
 * CV dosyasının adresi. Statik sitede dosya doğrudan sunulur (sunucu yönlendirmesi
 * yok). Panelden farklı bir adres girilirse `cvAdresi()` onu döndürür.
 */
export const CV_ENTRY_PATH = '/assets/Kaan_Ergun_CV.pdf';
