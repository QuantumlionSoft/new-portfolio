// Yerel kimlik doğrulama — Supabase Auth'un yerini alır.
//
// • Şifreler scrypt (N=16384, r=8, p=1) + 16 baytlık rastgele tuzla saklanır.
// • Oturum belirteci 32 bayt rastgele değerdir; tarayıcıya yalnızca SHA-256
//   özeti veritabanında durur, çalınan veritabanından oturum üretilemez.
// • Belirteç httpOnly + SameSite=Lax çerezde tutulur: XSS ile okunamaz.
import {createError, getHeader} from 'h3';
import type {H3Event} from 'h3';
import {randomBytes, scryptSync, timingSafeEqual, createHash, randomUUID} from 'node:crypto';
import {db} from './db';

export const COOKIE_NAME = 'ke_oturum';
const OTURUM_GUN = 30;

export type OturumKullanici = {id: string; email: string; role: string; display_name?: string};

/* ---------------- şifre ---------------- */

export function sifreHashle(sifre: string): string {
  const tuz = randomBytes(16);
  const ozet = scryptSync(sifre, tuz, 64, {N: 16384, r: 8, p: 1});
  return `scrypt$${tuz.toString('hex')}$${ozet.toString('hex')}`;
}

export function sifreDogrula(sifre: string, kayit: string): boolean {
  const [yontem, tuzHex, ozetHex] = String(kayit || '').split('$');
  if (yontem !== 'scrypt' || !tuzHex || !ozetHex) return false;
  const beklenen = Buffer.from(ozetHex, 'hex');
  const gercek = scryptSync(sifre, Buffer.from(tuzHex, 'hex'), beklenen.length, {
    N: 16384,
    r: 8,
    p: 1
  });
  return beklenen.length === gercek.length && timingSafeEqual(beklenen, gercek);
}

/* ---------------- oturum ---------------- */

const ozetle = (token: string) => createHash('sha256').update(token).digest('hex');

export function oturumOlustur(userId: string): string {
  const token = randomBytes(32).toString('base64url');
  const bitis = new Date(Date.now() + OTURUM_GUN * 86400_000).toISOString();
  db()
    .run('insert into sessions (token_hash, user_id, expires_at) values (?, ?, ?)', ozetle(token), userId, bitis);
  // Süresi geçen oturumları temizle.
  db().run("delete from sessions where expires_at < datetime('now')", );
  return token;
}

export function oturumCoz(token: string | undefined | null): OturumKullanici | null {
  if (!token) return null;
  const row = db()
    .get(`select u.id, u.email, u.role, u.display_name
         from sessions s join users u on u.id = s.user_id
        where s.token_hash = ? and s.expires_at > datetime('now')`, ozetle(token)) as OturumKullanici | undefined;
  return row ?? null;
}

export function oturumSil(token: string | undefined | null) {
  if (!token) return;
  db().run('delete from sessions where token_hash = ?', ozetle(token));
}

/**
 * İsteğin gerçekten HTTPS üzerinden gelip gelmediğini söyler.
 *
 * ÖNEMLİ: `secure: true` bir çerez, HTTP üzerinden açılan sayfalarda tarayıcı
 * tarafından SAKLANMAZ. Telefonda/LAN'da site http://ip:3000 ile açıldığı için
 * eskiden `secure: !import.meta.dev` yüzünden giriş "başarılı" görünüyor ama
 * oturum çerezi hiç yazılmıyordu → panel tekrar giriş ekranına dönüyordu.
 *
 * Çözüm: `Secure` bayrağını yalnızca bağlantı gerçekten HTTPS ise ekle.
 * (Ters vekil sunucu arkasında x-forwarded-proto ile anlaşılır.)
 */
function httpsMi(event: H3Event): boolean {
  try {
    const proto = getHeader(event, 'x-forwarded-proto');
    if (proto) return proto.split(',')[0].trim().toLowerCase() === 'https';
    // Node'un ham soket bilgisi
    const soket: any = (event.node?.req as any)?.socket;
    if (soket?.encrypted) return true;
  } catch {
    /* bilinmiyorsa aşağıdaki varsayılana düş */
  }
  // Bilinmiyorsa güvenli taraf: HTTPS olduğunu varsayma.
  return false;
}

export function cerezAyarla(event: H3Event, token: string) {
  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: httpsMi(event),
    path: '/',
    maxAge: OTURUM_GUN * 86400
  });
}

export function cerezSil(event: H3Event) {
  deleteCookie(event, COOKIE_NAME, {path: '/'});
}

/* ---------------- kullanıcı ---------------- */

export function kullaniciSayisi(): number {
  const {n} = db().get('select count(*) as n from users') as {n: number};
  return n;
}

/** Veritabanında sahip/yönetici yetkili bir hesap var mı? */
export function sahipVarMi(): boolean {
  const {n} = db().get(
    "select count(*) as n from users where role in ('owner','admin')"
  ) as {n: number};
  return n > 0;
}

/**
 * Bir kullanıcının rolünü yükseltir. Yalnızca hiç sahip yokken çalışır —
 * böylece kilitli kalan kurulum kurtarılabilir, ama yetki yükseltme
 * kapısı sürekli açık kalmaz.
 */
export function ilkSahipYap(userId: string): boolean {
  if (sahipVarMi()) return false;
  db().run("update users set role = 'owner' where id = ?", userId);
  return true;
}

export function kullaniciBul(email: string) {
  return db()
    .get('select id, email, password_hash, role, display_name from users where email = ?', String(email || '').trim().toLowerCase()) as
    | {id: string; email: string; password_hash: string; role: string; display_name: string}
    | undefined;
}

/** İlk kayıt owner olur; sonrakiler viewer. */
export function kullaniciOlustur(email: string, sifre: string) {
  const temiz = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(temiz)) {
    throw createError({statusCode: 400, statusMessage: 'Geçerli bir e-posta adresi girin.'});
  }
  if (String(sifre || '').length < 8) {
    throw createError({statusCode: 400, statusMessage: 'Şifre en az 8 karakter olmalı.'});
  }
  if (kullaniciBul(temiz)) {
    throw createError({statusCode: 409, statusMessage: 'Bu e-posta ile zaten bir hesap var.'});
  }
  // İlk hesap site sahibidir. Hiç sahip yoksa (ör. yalnızca görüntüleyici
  // kalmışsa) yeni hesap sahip olur — aksi hâlde site kilitli kalır.
  const rol = sahipVarMi() ? 'viewer' : 'owner';
  const id = randomUUID();
  db()
    .run('insert into users (id, email, password_hash, display_name, role) values (?, ?, ?, ?, ?)', id, temiz, sifreHashle(String(sifre)), temiz.split('@')[0], rol);
  return {id, email: temiz, role: rol, display_name: temiz.split('@')[0]};
}

/* ---------------- istek koruması ---------------- */

/** İstek çerezinden oturumu çözer; yoksa 401. */
export function oturumGerekli(event: H3Event): OturumKullanici {
  const kullanici = oturumCoz(getCookie(event, COOKIE_NAME));
  if (!kullanici) throw createError({statusCode: 401, statusMessage: 'Giriş gerekli.'});
  return kullanici;
}

/** Yönetici yetkisi ister (owner/admin); viewer 403 alır. */
export function yoneticiGerekli(event: H3Event): OturumKullanici {
  const kullanici = oturumGerekli(event);
  if (kullanici.role !== 'owner' && kullanici.role !== 'admin') {
    throw createError({statusCode: 403, statusMessage: 'Bu işlem için yönetici yetkisi gerekir.'});
  }
  return kullanici;
}
