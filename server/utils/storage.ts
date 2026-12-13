// Yerel dosya depolama — Supabase Storage'un yerini alır.
//
// Dosyalar `.data/uploads/{cv|media}/` altında tutulur. Adlar rastgele bir
// önekle üretilir (çakışma ve yol geçişi imkânsız). Sunum `/api/file/...`
// üzerinden yapılır; `.data` klasörü doğrudan dışarı açılmaz.
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import {extname, join, basename} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createError} from 'h3';
import type {H3Event} from 'h3';
import {UPLOAD_DIR} from './db';

export type Kova = 'cv' | 'media';

const IZINLI: Record<Kova, Record<string, string>> = {
  cv: {'application/pdf': '.pdf'},
  media: {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'image/gif': '.gif'
  }
};

const kovaKlasoru = (kova: Kova) => {
  const dir = join(UPLOAD_DIR, kova);
  mkdirSync(dir, {recursive: true});
  return dir;
};

/** Adı güvenli hâle getirir: yol geçişi ve uç karakterler temizlenir. */
function guvenliAd(ad: string): string {
  return (
    basename(String(ad || ''))
      .replace(/[^\w.\-()+ ]/g, '_')
      .replace(/_{2,}/g, '_')
      .slice(-120) || 'dosya'
  );
}

/** Yüklenen dosyayı diske yazar, kayıt bilgisini döner. */
export function dosyaKaydet(kova: Kova, ad: string, tur: string, veri: Buffer) {
  const mime = String(tur || '').split(';')[0].trim().toLowerCase();
  const uzanti = IZINLI[kova][mime];
  if (!uzanti) {
    throw createError({
      statusCode: 415,
      statusMessage: `Desteklenmeyen dosya türü: ${mime || 'bilinmiyor'}`
    });
  }
  if (!veri?.length) throw createError({statusCode: 400, statusMessage: 'Boş dosya.'});
  if (veri.length > 25 * 1024 * 1024)
    throw createError({statusCode: 413, statusMessage: 'Dosya 25 MB sınırını aşıyor.'});

  const temiz = guvenliAd(ad);
  const govde = temiz.slice(0, temiz.length - extname(temiz).length) || 'dosya';
  const dosyaAdi = `${Date.now()}_${randomUUID().slice(0, 8)}_${govde}${uzanti}`;
  writeFileSync(join(kovaKlasoru(kova), dosyaAdi), veri);
  return {name: dosyaAdi, size: veri.length, url: dosyaUrl(kova, dosyaAdi)};
}

/** Kova içindeki dosyaları (yeniden eskiye) listeler. */
export function dosyalariListele(kova: Kova) {
  const dir = kovaKlasoru(kova);
  return readdirSync(dir)
    .filter((ad) => !ad.startsWith('.'))
    .map((ad) => {
      const bilgi = statSync(join(dir, ad));
      return {
        name: ad,
        size: bilgi.size,
        boyut: insancaBoyut(bilgi.size),
        tarih: bilgi.mtime.toISOString(),
        url: dosyaUrl(kova, ad)
      };
    })
    .sort((a, b) => b.tarih.localeCompare(a.tarih));
}

export function insancaBoyut(bayt: number): string {
  if (bayt < 1024) return `${bayt} B`;
  if (bayt < 1024 * 1024) return `${(bayt / 1024).toFixed(0)} KB`;
  return `${(bayt / (1024 * 1024)).toFixed(1)} MB`;
}

export const dosyaUrl = (kova: Kova, ad: string) =>
  `/api/file/${kova}/${encodeURIComponent(ad)}`;

/** Dosya diskte var mı? */
export function dosyaVar(kova: Kova, ad: string): boolean {
  const yol = join(kovaKlasoru(kova), guvenliAd(ad));
  return existsSync(yol) && statSync(yol).isFile();
}

/** Dosyayı diskten siler. */
export function dosyaSil(kova: Kova, ad: string): boolean {
  const guvenli = guvenliAd(ad);
  const yol = join(kovaKlasoru(kova), guvenli);
  if (!existsSync(yol)) return false;
  unlinkSync(yol);
  return true;
}

const TURLER: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif'
};

/** `/api/file/:kova/:ad` isteğini dosyayla yanıtlar. */
export function dosyaSun(event: H3Event, kova: string, ad: string) {
  if (kova !== 'cv' && kova !== 'media') {
    throw createError({statusCode: 404, statusMessage: 'Bulunamadı.'});
  }
  const guvenli = guvenliAd(ad);
  const yol = join(kovaKlasoru(kova as Kova), guvenli);
  if (!existsSync(yol) || !statSync(yol).isFile()) {
    throw createError({statusCode: 404, statusMessage: 'Dosya bulunamadı.'});
  }
  const tur = TURLER[extname(guvenli).toLowerCase()] || 'application/octet-stream';
  setHeader(event, 'content-type', tur);
  setHeader(event, 'content-length', String(statSync(yol).size));
  // CV'ler her değişebilir; medya dosya adı tekil olduğu için uzun önbellek güvenli.
  setHeader(
    event,
    'cache-control',
    kova === 'media' ? 'public, max-age=31536000, immutable' : 'no-store, max-age=0'
  );
  // Tarayıcıda açılsın (indirme zorlanmasın) — PDF görüntüleyici için gerekli.
  setHeader(event, 'content-disposition', `inline; filename="${guvenli}"`);
  return sendStream(event, createReadStream(yol));
}
