// Bağımlılıksız HTML temizleyici.
//
// NEDEN: `sanitize-html` paketi Vercel'in Node 26 çalışma zamanında modül
// yüklenirken çöküyordu; bu yüzden /api/content, /api/cv ve /cv-kontrol
// uçları 500 dönüyordu. Burada aynı işi yapan, dış pakete bağlı olmayan
// küçük bir allowlist temizleyici var: bilinmeyen etiketler atılır,
// izin verilmeyen öznitelikler ve tehlikeli adresler (javascript: vb.) atılır.

const ALLOWED_TAGS = new Set([
  'a', 'abbr', 'article', 'aside', 'b', 'blockquote', 'br', 'button', 'caption', 'code', 'dd', 'del',
  'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2',
  'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'i', 'img', 'input', 'label', 'li',
  'main', 'nav', 'ol', 'option', 'p', 'pre', 'progress', 'section', 'select',
  'small', 'source', 'span', 'strong', 'sub', 'sup', 'table', 'tbody', 'td',
  'textarea', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul', 'video'
]);

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'source']);

const GLOBAL_ATTRS = new Set(['class', 'id', 'title', 'role', 'aria-hidden', 'aria-label', 'style']);

const TAG_ATTRS: Record<string, string[]> = {
  a: ['href', 'target', 'rel', 'download'],
  img: ['src', 'alt', 'loading', 'width', 'height'],
  input: ['name', 'type', 'required', 'placeholder', 'autocomplete', 'value'],
  textarea: ['name', 'rows', 'required', 'placeholder'],
  select: ['name'],
  option: ['value', 'selected'],
  button: ['type'],
  progress: ['value', 'max'],
  video: ['src', 'controls', 'poster', 'muted', 'loop', 'playsinline'],
  source: ['src', 'type', 'srcset']
};

const SAFE_SCHEMES = ['https:', 'http:', 'mailto:', 'tel:', 'data:'];

/** `data:` yalnızca görsellerde kabul edilir. */
function safeUrl(value: string, etiket: string): string | null {
  const v = value.trim().replace(/[\u0000-\u001f]/g, '');
  if (!v) return null;
  if (v.startsWith('#')) return v;
  if (v.startsWith('/')) return v;
  // göreli adresler (assets/photo.jpg gibi)
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(v)) return v;
  const sema = (v.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/)?.[1] || '').toLowerCase();
  if (etiket === 'img' && sema === 'data') return v;
  if (SAFE_SCHEMES.includes(`${sema}:`) && sema !== 'data') return v;
  return null;
}

function escapeAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Bir etiketin nitelik dizesini ayrıştırır (tırnaklı değerleri doğru okur). */
function parseAttrs(kaynak: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const re = /([a-zA-Z_:][-\w:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(kaynak))) {
    out.push([m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '']);
  }
  return out;
}

/** HTML'i allowlist'e göre temizler. */
export function sanitizeHtml(input: string): string {
  if (!input) return '';
  // Yorumları, script/style/iframe bloklarını tamamen kaldır.
  let html = input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|link|meta)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|link|meta)\b[^>]*\/?>/gi, '');

  let out = '';
  let son = 0;
  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let m: RegExpExecArray | null;

  while ((m = tagRe.exec(html))) {
    out += html.slice(son, m.index);
    son = m.index + m[0].length;

    const ad = m[1].toLowerCase();
    const kapanis = m[0].startsWith('</');

    if (!ALLOWED_TAGS.has(ad)) continue; // etiketi at, içeriği koru

    if (kapanis) {
      if (!VOID_TAGS.has(ad)) out += `</${ad}>`;
      continue;
    }

    const izinli = new Set([...GLOBAL_ATTRS, ...(TAG_ATTRS[ad] || [])]);
    const parcalar: string[] = [];

    for (const [k, v] of parseAttrs(m[2] || '')) {
      if (!izinli.has(k) && !k.startsWith('data-') && !k.startsWith('aria-')) continue;
      if (k === 'href' || k === 'src' || k === 'poster' || k === 'srcset') {
        const guvenli = safeUrl(v, ad);
        if (guvenli === null) continue;
        parcalar.push(`${k}="${escapeAttr(guvenli)}"`);
        continue;
      }
      parcalar.push(v === '' ? k : `${k}="${escapeAttr(v)}"`);
    }

    // Dış bağlantılar her zaman güvenli açılsın.
    if (ad === 'a') {
      const varMi = (n: string) => parcalar.some((p) => p.startsWith(`${n}=`) || p === n);
      if (!varMi('target')) parcalar.push('target="_blank"');
      if (!varMi('rel')) parcalar.push('rel="noopener noreferrer"');
    }

    const nitelik = parcalar.length ? ` ${parcalar.join(' ')}` : '';
    out += VOID_TAGS.has(ad) ? `<${ad}${nitelik} />` : `<${ad}${nitelik}>`;
  }

  out += html.slice(son);
  return out;
}
