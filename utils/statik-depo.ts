// İçerik deposu — TAMAMEN TARAYICI TARAFINDA, sunucu gerekmez.
//
// Site statiktir (derlenmiş HTML + JS). Panelden yapılan düzenlemeler bu
// tarayıcının localStorage'ında tutulur ve sayfa açılırken uygulanır.
//
// Neden: sunucu yok → veritabanı yok. Statik bir sitede kalıcı veri ancak
// tarayıcıda saklanabilir. Düzenlemeler yalnızca o tarayıcıda/cihazda görünür.
import {FALLBACK_SECTIONS} from '~/utils/fallback-content';
import {SECTION_IDS, SECTION_LABELS} from '~/utils/sections';

const ON_EK = 'portfolyo:';
const BOLUM_ANAHTARI = `${ON_EK}bolumler`;
const AYAR_ANAHTARI = `${ON_EK}ayarlar`;

export type Bolum = {
  id: string;
  label: string;
  body: string;
  sort_order: number;
  published: number;
};

/** localStorage güvenli erişim (gizli sekmede/engellenmişse bellek içi). */
const bellek: Record<string, string> = {};

function oku(anahtar: string): string | null {
  try {
    return window.localStorage.getItem(anahtar);
  } catch {
    return bellek[anahtar] ?? null;
  }
}

function yaz(anahtar: string, deger: string) {
  try {
    window.localStorage.setItem(anahtar, deger);
  } catch {
    bellek[anahtar] = deger;
  }
}

/* ------------------------------------------------------------------ */
/* Bölümler                                                           */
/* ------------------------------------------------------------------ */

/** Tüm bölümler: kayıtlı olanlar + eksikler için yedek içerik. */
export function bolumleriOku(): Bolum[] {
  let kayitli: Record<string, string> = {};
  try {
    kayitli = JSON.parse(oku(BOLUM_ANAHTARI) || '{}');
  } catch {
    kayitli = {};
  }
  return SECTION_IDS.map((id, i) => ({
    id,
    label: SECTION_LABELS[id],
    body: typeof kayitli[id] === 'string' ? kayitli[id] : FALLBACK_SECTIONS[id] || '',
    sort_order: i + 1,
    published: 1
  }));
}

/** Tek bölümün HTML'i (kayıt yoksa yedek). */
export function bolumHtml(id: string): string {
  const kayitli = bolumleriOku().find((b) => b.id === id);
  const html = kayitli?.body?.trim() ? kayitli.body : FALLBACK_SECTIONS[id] || '';
  return html;
}

/** Bölümü kaydeder (yalnızca bu tarayıcıda). */
export function bolumKaydet(id: string, body: string) {
  let kayitli: Record<string, string> = {};
  try {
    kayitli = JSON.parse(oku(BOLUM_ANAHTARI) || '{}');
  } catch {
    kayitli = {};
  }
  kayitli[id] = body;
  yaz(BOLUM_ANAHTARI, JSON.stringify(kayitli));
}

/* ------------------------------------------------------------------ */
/* Ayarlar                                                            */
/* ------------------------------------------------------------------ */

export function ayarlariOku(): Record<string, any> {
  try {
    return JSON.parse(oku(AYAR_ANAHTARI) || '{}') || {};
  } catch {
    return {};
  }
}

export function ayarOku<T = any>(anahtar: string, varsayilan?: T): T {
  const t = ayarlariOku();
  return (anahtar in t ? t[anahtar] : varsayilan) as T;
}

export function ayarKaydet(anahtar: string, deger: any) {
  const t = ayarlariOku();
  t[anahtar] = deger;
  yaz(AYAR_ANAHTARI, JSON.stringify(t));
}

/* ------------------------------------------------------------------ */
/* CV adresi                                                          */
/* ------------------------------------------------------------------ */

/**
 * CV bağlantısı. Panelden bir adres girildiyse o kullanılır; yoksa siteyle
 * birlikte gelen `/assets/Kaan_Ergun_CV.pdf` dosyası.
 */
export const VARSAYILAN_CV = '/assets/Kaan_Ergun_CV.pdf';

export function cvAdresi(): string {
  const cv = ayarOku<any>('cv', null);
  const url = String(cv?.url || '').trim();
  if (url && /^https?:\/\//i.test(url)) return url;
  if (url && url.startsWith('/') && url !== '/api/cv') return url;
  return VARSAYILAN_CV;
}

/* ------------------------------------------------------------------ */
/* Medya                                                             */
/* ------------------------------------------------------------------ */

/** Yüklenen görseller: data URL olarak saklanır (statik sitede dosya sunucusu yok). */
export function medyalariOku(): {ad: string; url: string; boyut: number}[] {
  return ayarOku('medya', []);
}

export function medyaEkle(ad: string, url: string, boyut: number) {
  const liste = medyalariOku();
  liste.unshift({ad, url, boyut});
  ayarKaydet('medya', liste);
}
