// Yerel SQLite veritabanı — Supabase'in yerini alır.
//
// Node 22.5+ ile gelen yerleşik `node:sqlite` kullanılır: ek bağımlılık yok,
// derleme adımı yok, sunucu kapansa da veri diskte kalır.
//
// Veritabanı dosyası proje kökünde `.data/portfolio.db`, yüklenen dosyalar
// `.data/uploads/` altında tutulur. İkisi de .gitignore'da.
import {mkdirSync} from 'node:fs';
import {depoAc, depoTuru, type Depo} from './db-yedek';
import {join, resolve} from 'node:path';
import {FALLBACK_SECTIONS} from '~/utils/fallback-content';
import {SECTION_LABELS, SECTION_IDS} from '~/utils/sections';

export const DATA_DIR = resolve(process.cwd(), '.data');
export const UPLOAD_DIR = join(DATA_DIR, 'uploads');
export const DB_PATH = join(DATA_DIR, 'portfolio.db');
// Node <22'de (yerleşik sqlite yok) veriler bu JSON dosyasında tutulur.

export {SECTION_LABELS, SECTION_IDS};

let bag: Depo | null = null;

/** Şemayı kurar (ilk çalıştırmada) ve yedek içerikle tohumlar. */
function hazirla(d: Depo) {
  d.exec(`
    create table if not exists users (
      id            text primary key,
      email         text not null unique,
      password_hash text not null,
      display_name  text,
      role          text not null default 'owner',
      created_at    text not null default (datetime('now'))
    );

    create table if not exists sessions (
      token_hash text primary key,
      user_id    text not null references users(id) on delete cascade,
      expires_at text not null,
      created_at text not null default (datetime('now'))
    );

    create table if not exists content_sections (
      id         text primary key,
      label      text not null,
      body       text not null default '',
      sort_order integer not null default 0,
      published  integer not null default 1,
      updated_at text not null default (datetime('now')),
      updated_by text
    );

    create table if not exists site_settings (
      key        text primary key,
      value      text not null,
      updated_at text not null default (datetime('now')),
      updated_by text
    );

    create table if not exists contact_messages (
      id          text primary key,
      name        text not null,
      email       text not null,
      subject     text,
      message     text not null,
      status      text not null default 'new',
      mail_status text not null default 'unknown',
      mail_error  text,
      created_at  text not null default (datetime('now'))
    );

    create table if not exists page_views (
      id         integer primary key autoincrement,
      path       text not null,
      referrer   text,
      created_at text not null default (datetime('now'))
    );

    create index if not exists idx_messages_created on contact_messages(created_at desc);
    create index if not exists idx_sessions_expires on sessions(expires_at);
  `);

  // Bölümler boşsa mevcut içerikle tohumla.
  const {n} = d.get('select count(*) as n from content_sections') as {n: number};
  if (n === 0) {
    SECTION_IDS.forEach((id, i) => {
      d.run(
        'insert into content_sections (id, label, body, sort_order, published) values (?, ?, ?, ?, 1)',
        id,
        SECTION_LABELS[id],
        FALLBACK_SECTIONS[id] ?? '',
        i + 1
      );
    });
  }
}

/** Tekil veritabanı bağlantısı. Node sürümüne göre SQLite ya da JSON. */
export function db(): Depo {
  if (bag) return bag;
  mkdirSync(UPLOAD_DIR, {recursive: true});
  bag = depoAc(DB_PATH);
  hazirla(bag);
  return bag;
}

/** Aktif SQLite taşıyıcısı: 'sqlite' (Node 22+, yerleşik) veya 'sqlite-wasm' (sql.js). */
export const dbTuru = depoTuru;

/** Site ayarlarını anahtar→değer olarak okur. */
export function ayarlarOku(): Record<string, any> {
  const rows = db().all('select key, value from site_settings') as {
    key: string;
    value: string;
  }[];
  const out: Record<string, any> = {};
  for (const r of rows) {
    try {
      out[r.key] = JSON.parse(r.value);
    } catch {
      out[r.key] = r.value;
    }
  }
  return out;
}

/** Tek bir ayarı yazar (JSON olarak). */
export function ayarYaz(key: string, value: any, userId?: string | null) {
  db()
    .run(`insert into site_settings (key, value, updated_at, updated_by)
       values (?, ?, datetime('now'), ?)
       on conflict(key) do update set
         value = excluded.value,
         updated_at = datetime('now'),
         updated_by = excluded.updated_by`, key, JSON.stringify(value ?? null), userId ?? null);
}

/** Yayınlanan bölümleri sıralı getirir. */
export function bolumlerOku(yayindaOlmayanlarDa = false) {
  const sql = yayindaOlmayanlarDa
    ? 'select id, label, body, sort_order, published, updated_at from content_sections order by sort_order'
    : 'select id, label, body, sort_order, published, updated_at from content_sections where published = 1 order by sort_order';
  return db().all(sql, ) as {
    id: string;
    label: string;
    body: string;
    sort_order: number;
    published: number;
    updated_at: string;
  }[];
}

/** Bölüm gövdesini yazar. */
export function bolumYaz(id: string, body: string, userId?: string | null) {
  db()
    .run(`insert into content_sections (id, label, body, sort_order, published, updated_at, updated_by)
       values (?, ?, ?, ?, 1, datetime('now'), ?)
       on conflict(id) do update set
         body = excluded.body,
         updated_at = datetime('now'),
         updated_by = excluded.updated_by`, id, SECTION_LABELS[id] ?? id, body, SECTION_IDS.indexOf(id) + 1, userId ?? null);
}

export {existsSync};
