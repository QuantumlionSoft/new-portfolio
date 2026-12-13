// Panel veri erişimi — STATİK SİTE, sunucu yok.
//
// Panel tamamen tarayıcıda çalışır: içerik, ayarlar ve CV adresi
// localStorage'da tutulur. Mesajlar/ziyaretçi sayaçları gibi sunucu gerektiren
// özellikler statik sitede bulunmaz.
import {
  bolumleriOku,
  bolumKaydet as depoBolumKaydet,
  ayarlariOku,
  ayarKaydet as depoAyarKaydet,
  medyalariOku,
  medyaEkle,
  type Bolum
} from '~/utils/statik-depo';

export type Profil = {
  id: string;
  email: string;
  display_name?: string;
  role: 'owner' | 'admin' | 'viewer' | string;
};

/* ------------------------------------------------------------------ */
/* Oturum                                                             */
/* ------------------------------------------------------------------ */

const OTURUM_ANAHTARI = 'portfolyo:panel-oturum';

/** Panelde kayıtlı kullanıcı (yalnızca bu tarayıcı). */
function kullanicilariOku(): {email: string; sifre: string; ad: string}[] {
  try {
    return JSON.parse(localStorage.getItem('portfolyo:panel-kullanicilar') || '[]');
  } catch {
    return [];
  }
}

function kullanicilariYaz(liste: {email: string; sifre: string; ad: string}[]) {
  localStorage.setItem('portfolyo:panel-kullanicilar', JSON.stringify(liste));
}

export function mevcutOturum(): Profil | null {
  try {
    return JSON.parse(localStorage.getItem(OTURUM_ANAHTARI) || 'null');
  } catch {
    return null;
  }
}

/** İlk kurulum: kayıtlı kullanıcı yoksa ilk kayıt sahibi (owner) olur. */
export async function kayitOl(email: string, sifre: string): Promise<Profil> {
  const e = email.trim().toLowerCase();
  if (!e || !sifre || sifre.length < 6) {
    throw new Error('E-posta ve en az 6 karakterli şifre gerekli.');
  }
  const liste = kullanicilariOku();
  if (liste.some((k) => k.email === e)) throw new Error('Bu e-posta zaten kayıtlı.');
  const ad = e.split('@')[0];
  liste.push({email: e, sifre, ad});
  kullanicilariYaz(liste);
  return oturumAc(e, ad);
}

export async function girisYap(email: string, sifre: string): Promise<Profil> {
  const e = email.trim().toLowerCase();
  const k = kullanicilariOku().find((x) => x.email === e && x.sifre === sifre);
  if (!k) throw new Error('E-posta veya şifre hatalı.');
  return oturumAc(k.email, k.ad);
}

function oturumAc(email: string, ad: string): Profil {
  const p: Profil = {id: email, email, display_name: ad, role: 'owner'};
  localStorage.setItem(OTURUM_ANAHTARI, JSON.stringify(p));
  return p;
}

export async function cikisYap(): Promise<void> {
  localStorage.removeItem(OTURUM_ANAHTARI);
}

export async function aktifKullanici(): Promise<Profil | null> {
  return mevcutOturum();
}

export async function kurulumDurumu(): Promise<{kurulum_gerekli: boolean; kullanici_sayisi: number}> {
  const liste = kullanicilariOku();
  return {kurulum_gerekli: liste.length === 0, kullanici_sayisi: liste.length};
}

/* ------------------------------------------------------------------ */
/* Bölümler                                                           */
/* ------------------------------------------------------------------ */

export async function bolumleriGetir(): Promise<{sections: Bolum[]}> {
  return {sections: bolumleriOku()};
}

export async function bolumKaydet(id: string, body: string) {
  depoBolumKaydet(id, body);
  return {ok: true, id};
}

/* ------------------------------------------------------------------ */
/* Ayarlar                                                            */
/* ------------------------------------------------------------------ */

export async function ayarlariGetir(): Promise<Record<string, any>> {
  return ayarlariOku();
}

export async function ayarKaydet(anahtar: string, deger: any) {
  depoAyarKaydet(anahtar, deger);
  return {ok: true};
}

/* ------------------------------------------------------------------ */
/* Medya                                                              */
/* ------------------------------------------------------------------ */

export async function dosyalariGetir(_kova?: string): Promise<{name: string; url: string; boyut: number}[]> {
  return medyalariOku().map((m) => ({name: m.ad, url: m.url, boyut: m.boyut}));
}

/** Görseli data URL'e çevirip tarayıcıda saklar (dosya sunucusu yok). */
export async function dosyaYukle(dosya: File): Promise<{url: string; name: string}> {
  const url = await new Promise<string>((coz, ret) => {
    const okuyucu = new FileReader();
    okuyucu.onload = () => coz(String(okuyucu.result || ''));
    okuyucu.onerror = () => ret(new Error('Dosya okunamadı.'));
    okuyucu.readAsDataURL(dosya);
  });
  medyaEkle(dosya.name, url, dosya.size);
  return {url, name: dosya.name};
}

export async function dosyaKaldir(ad: string) {
  const liste = medyalariOku().filter((m) => m.ad !== ad);
  depoAyarKaydet('medya', liste);
  return {ok: true};
}

/* ------------------------------------------------------------------ */
/* Sunucu gerektiren özellikler (statik sitede yok)                   */
/* ------------------------------------------------------------------ */

export async function mesajlariGetir(): Promise<any[]> {
  // Statik sitede form gönderimi sunucuya ulaşmaz → mesaj listesi boş.
  return [];
}

export async function mesajDurumu(_id: any, _durum: string) {
  return {ok: true};
}

export async function mesajSil(_id: any) {
  return {ok: true};
}

export async function mailTesti() {
  return {ok: false, error: 'Statik sitede e-posta sunucusu yok.'};
}

export async function mesajGonder(_id: any) {
  return {ok: false, error: 'Statik sitede e-posta gönderimi yok.'};
}

/** Panelin "mail test" çağrısı — statik sitede sunucu yok. */
export async function mailTest(): Promise<{ok: boolean; error: string}> {
  return {ok: false, error: 'Statik sitede e-posta sunucusu yok. İletişim formu doğrudan e-posta istemcisini açar.'};
}

/** Panelin "yeniden gönder" çağrısı — statik sitede sunucu yok. */
export async function resendMail(_msg: any): Promise<{mailed: boolean; error: string}> {
  return {mailed: false, error: 'Statik sitede e-posta gönderimi yok.'};
}
