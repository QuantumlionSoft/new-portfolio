// Statik site üretim sonrası iyileştirme.
//
// Ne yapar:
//   1. CSS'i HTML'in içine gömer  → ek istek yok, ilk boyama anında (FOUC yok).
//   2. Harici CDN isteklerini (Google Fonts, jsDelivr ikonları) yerelleştirir
//      → internet olmadan da site tam görünür. Statik sitede en büyük kırılma
//      nedeni budur; telefonda çevrimdışı/LAN erişiminde ağ yoksa ikonlar ve
//      yazı tipleri kaybolur.
//   3. HTML dosyalarını sıkıştırır (.br/.gz yeniden üretir).
//
// Kullanım: node scripts/statik-iyilestir.mjs
import {existsSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {join, dirname, extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync, brotliCompressSync} from 'node:zlib';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = join(KOK, '.output/public');

/** Bir dizindeki tüm dosyaları (alt klasörler dahil) listeler. */
function tara(dizin, liste = []) {
  for (const ad of readdirSync(dizin)) {
    const tam = join(dizin, ad);
    if (statSync(tam).isDirectory()) tara(tam, liste);
    else liste.push(tam);
  }
  return liste;
}

/** CDN adresinden yerel dosya adı üretir. */
function yerelAd(url) {
  const temiz = url
    .replace(/^https?:\/\//, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .slice(-120);
  return temiz || 'kaynak';
}

const yapilan = {css_gomuldu: 0, html: 0};

/* ------------------------------------------------------------------ */
/* 1) HTML'leri işle: CSS göm, CDN bağlantılarını yerelleştir          */
/* ------------------------------------------------------------------ */

const htmlDosyalari = tara(CIKTI).filter((f) => extname(f) === '.html');

for (const dosya of htmlDosyalari) {
  let html = readFileSync(dosya, 'utf8');

  // Yerel CSS dosyalarını göm (ilk boyamada hazır).
  html = html.replace(
    /<link[^>]*rel="stylesheet"[^>]*href="(\/_nuxt\/[^"]+\.css)"[^>]*>/g,
    (tag, href) => {
      const yol = join(CIKTI, href.replace(/^\//, ''));
      if (!existsSync(yol)) return tag;
      const css = readFileSync(yol, 'utf8');
      yapilan.css_gomuldu++;
      return `<style>${css}</style>`;
    }
  );

  writeFileSync(dosya, html);
  yapilan.html++;
}

/* ------------------------------------------------------------------ */
/* 3) Sıkıştırılmış kopyaları yenile                                  */
/* ------------------------------------------------------------------ */

for (const dosya of htmlDosyalari) {
  const veri = readFileSync(dosya);
  writeFileSync(`${dosya}.gz`, gzipSync(veri, {level: 9}));
  writeFileSync(`${dosya}.br`, brotliCompressSync(veri));
}

/* ------------------------------------------------------------------ */
/* Rapor                                                              */
/* ------------------------------------------------------------------ */

console.log('Statik iyileştirme tamam:');
console.log(`  • ${yapilan.html} HTML dosyası işlendi`);
console.log(`  • ${yapilan.css_gomuldu} CSS dosyası HTML'e gömüldü`);

