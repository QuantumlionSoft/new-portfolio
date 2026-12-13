// Panel veri erişimi — canlı Node sunucusundaki /api/admin/... uçları.
//
// Site statik olarak sunulur ama panel gerçek veritabanına (SQLite) yazar.
// Oturum httpOnly çerezde taşınır; tüm istekler aynı kaynağa gider.

export type Profil = {
  id: string;
  email: string;
  display_name?: string;
  role: 'owner' | 'admin' | 'viewer' | string;
};

async function istek<T = any>(
  yol: string,
  secenekler: {method?: string; body?: any; form?: FormData} = {}
): Promise<T> {
  const res = await fetch(yol, {
    method: secenekler.method || 'GET',
    credentials: 'same-origin',
    headers: secenekler.form
      ? {Accept: 'application/json'}
      : {Accept: 'application/json', ...(secenekler.body ? {'Content-Type': 'application/json'} : {})},
    body: secenekler.form ?? (secenekler.body ? JSON.stringify(secenekler.body) : undefined)
  });

  if (!res.ok) {
    let mesaj = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      mesaj = j.statusMessage || j.message || mesaj;
    } catch {
      /* gövde JSON değilse durum kodu yeter */
    }
    throw new Error(mesaj);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/* ------------------------------------------------------------------ */
/* Oturum                                                             */
/* ------------------------------------------------------------------ */

type OturumYaniti = {user: Profil; profile: Profil; kullanici_var?: boolean};

export async function kayitOl(email: string, sifre: string): Promise<OturumYaniti> {
  return istek<OturumYaniti>('/api/admin/register', {method: 'POST', body: {email, password: sifre}});
}

export async function girisYap(email: string, sifre: string): Promise<OturumYaniti> {
  return istek<OturumYaniti>('/api/admin/login', {method: 'POST', body: {email, password: sifre}});
}

export async function cikisYap(): Promise<void> {
  await istek('/api/admin/logout', {method: 'POST'});
}

export async function aktifKullanici(): Promise<{user: Profil | null; profile: Profil | null}> {
  try {
    const y = await istek<{user: Profil; profile: Profil}>('/api/admin/me');
    return {user: y.user ?? null, profile: y.profile ?? null};
  } catch {
    return {user: null, profile: null};
  }
}

/** Kurtarma: hiç sahip yokken oturumdaki kullanıcıyı sahip yapar. */
export async function sahipOl(): Promise<{user: Profil; profile: Profil}> {
  return istek('/api/admin/sahip-ol', {method: 'POST'});
}

export async function kurulumDurumu(): Promise<{
  kurulum_gerekli: boolean;
  kullanici_sayisi: number;
  sahip_var: boolean;
}> {
  return istek('/api/setup-status');
}

/* ------------------------------------------------------------------ */
/* Bölümler                                                           */
/* ------------------------------------------------------------------ */

export async function bolumleriGetir(): Promise<any[]> {
  const y = await istek<{sections: any[]}>('/api/admin/sections');
  return y.sections ?? [];
}

export async function bolumKaydet(id: string, body: string) {
  return istek('/api/admin/section', {method: 'PUT', body: {id, body}});
}

/* ------------------------------------------------------------------ */
/* Ayarlar                                                            */
/* ------------------------------------------------------------------ */

export async function ayarlariGetir(): Promise<Record<string, any>> {
  try {
    const y = await istek<{settings: Record<string, any>}>('/api/admin/settings');
    return y.settings ?? {};
  } catch {
    return {};
  }
}

export async function ayarKaydet(anahtar: string, deger: any) {
  return istek('/api/admin/setting', {method: 'PUT', body: {key: anahtar, value: deger}});
}

/* ------------------------------------------------------------------ */
/* Medya                                                              */
/* ------------------------------------------------------------------ */

/** `kova`: 'media' (görseller) veya 'cv' (PDF dosyaları). */
export async function dosyalariGetir(kova: string = 'media'): Promise<{name: string; url: string; boyut: number}[]> {
  const y = await istek<{files: {name: string; url: string; boyut: number}[]}>(
    `/api/admin/files?bucket=${encodeURIComponent(kova)}`
  );
  return y.files ?? [];
}

export async function dosyaYukle(kova: string, dosya: File): Promise<{url: string; name: string}> {
  const form = new FormData();
  form.append('file', dosya);
  const y = await istek<{url: string; name: string; path?: string}>(
    `/api/admin/upload?bucket=${encodeURIComponent(kova)}`,
    {method: 'POST', form}
  );
  return {url: y.url, name: y.name};
}

export async function dosyaKaldir(kova: string, ad: string) {
  return istek('/api/admin/file', {method: 'DELETE', body: {name: ad, bucket: kova}});
}

/* ------------------------------------------------------------------ */
/* Mesajlar                                                           */
/* ------------------------------------------------------------------ */

export async function mesajlariGetir(): Promise<any[]> {
  try {
    const y = await istek<{messages: any[]}>('/api/admin/messages');
    return y.messages ?? [];
  } catch {
    return [];
  }
}

export async function mesajDurumu(id: any, durum: string) {
  return istek('/api/admin/message-status', {method: 'PUT', body: {id, status: durum}});
}

export async function mesajSil(id: any) {
  return istek('/api/admin/message', {method: 'DELETE', body: {id}});
}

export async function mailTest(): Promise<{ok: boolean; error?: string; to?: string; hint?: string}> {
  return istek('/api/contact/test', {method: 'POST'});
}

export async function resendMail(msg: any): Promise<{mailed?: boolean; error?: string}> {
  return istek('/api/contact/resend', {method: 'POST', body: {id: msg.id}});
}
