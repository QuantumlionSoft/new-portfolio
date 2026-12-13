// Panel veri erişimi — yerel SQLite API'si (/api/admin/...) üzerinden.
// Supabase istemcisinin yerini alır; oturum httpOnly çerezde taşınır.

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
    // Çerez oturumu: aynı kaynak olsa da açıkça gönder.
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
      /* gövde JSON değilse varsayılan mesaj kalır */
    }
    throw new Error(mesaj);
  }
  return (await res.json()) as T;
}

/* ---------------- oturum ---------------- */

export async function girisYap(email: string, password: string) {
  return istek<{user: any; profile: Profil}>('/api/admin/login', {
    method: 'POST',
    body: {email, password}
  });
}

export async function kayitOl(email: string, password: string) {
  return istek<{user: any; profile: Profil}>('/api/admin/register', {
    method: 'POST',
    body: {email, password}
  });
}

export async function cikisYap() {
  return istek<{ok: boolean}>('/api/admin/logout', {method: 'POST'});
}

export async function aktifKullanici() {
  return istek<{user: any; profile?: Profil; ilk_kurulum: boolean}>('/api/admin/me');
}

export async function kurulumDurumu() {
  return istek<{kurulum_gerekli: boolean; kullanici_sayisi: number}>('/api/setup-status');
}

/* ---------------- içerik ---------------- */

export async function bolumleriGetir() {
  const {sections} = await istek<{sections: any[]}>('/api/admin/sections');
  return sections;
}

export async function bolumKaydet(id: string, body: string) {
  return istek<{ok: boolean}>('/api/admin/section', {method: 'PUT', body: {id, body}});
}

export async function ayarlariGetir() {
  const {settings} = await istek<{settings: Record<string, any>}>('/api/admin/settings');
  return settings;
}

export async function ayarKaydet(key: string, value: any) {
  return istek<{ok: boolean}>('/api/admin/setting', {method: 'PUT', body: {key, value}});
}

/* ---------------- mesajlar ---------------- */

export async function mesajlariGetir() {
  const {messages} = await istek<{messages: any[]}>('/api/admin/messages');
  return messages;
}

export async function mesajDurumu(id: string, status: string) {
  return istek<{ok: boolean}>('/api/admin/message-status', {method: 'PUT', body: {id, status}});
}

export async function mesajSil(id: string) {
  return istek<{ok: boolean}>('/api/admin/message', {method: 'DELETE', body: {id}});
}

/* ---------------- dosyalar ---------------- */

export async function dosyalariGetir(kova: 'cv' | 'media') {
  const {files} = await istek<{files: any[]}>(`/api/admin/files?kova=${kova}`);
  return files;
}

export async function dosyaYukle(kova: 'cv' | 'media', file: File) {
  const form = new FormData();
  form.append('bucket', kova);
  form.append('file', file);
  return istek<{ok: boolean; name: string; url: string; size: number}>('/api/admin/upload', {
    method: 'POST',
    form
  });
}

export async function dosyaKaldir(kova: 'cv' | 'media', name: string) {
  return istek<{ok: boolean}>('/api/admin/file', {method: 'DELETE', body: {bucket: kova, name}});
}
