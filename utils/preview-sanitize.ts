// Editör önizlemesi için güvenli HTML temizleyici (tarayıcı tarafı).
//
// Panelden yapıştırılan içerik önizlemede çalıştırılmadan gösterilir:
// script, iframe, object, embed, form ve olay işleyicileri (on*)
// ile `javascript:` adresleri atılır. Sunucu tarafındaki sanitize kurallarıyla
// aynı ruhu taşır; amaç XSS değil, panelde kendi kendine zarar vermeyi önlemek.

const TEHLIKELI_ETIKET = /<\/?(script|iframe|object|embed|form|input|button|link|meta|base)\b[^>]*>/gi;

/** Önizlemede gösterilecek güvenli HTML. */
export function sanitizePreview(html: string): string {
  if (!html) return '';

  let s = String(html);

  // 1) Tehlikeli etiketleri tamamen kaldır (içerikleriyle birlikte script/iframe).
  s = s.replace(/<script\b[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '');
  s = s.replace(/<style\b[\s\S]*?<\/style>/gi, '');
  s = s.replace(TEHLIKELI_ETIKET, '');

  // 2) Satır içi olay işleyicileri: onclick="…", onerror=… vb.
  s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // 3) javascript: ve data:text/html adresleri.
  s = s.replace(/(href|src)\s*=\s*(["']?)\s*(javascript|data:text\/html)[^"'\s>]*\2/gi, '$1="#"');

  // 4) style içinde expression() (eski IE) — zararsız ama temizlik.
  s = s.replace(/expression\s*\(/gi, '');

  return s;
}

/** HTML'i düz metne çevirir (özet/sayaç için). */
export function htmlToText(html: string): string {
  return String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
