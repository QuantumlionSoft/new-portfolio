// SQLite erişimi — tek motor, iki taşıyıcı.
//
//   Node 22+  → `node:sqlite` (yerleşik, WAL, en hızlı).
//   Node <22  → `sql.js` (SQLite'ın WebAssembly derlemesi). Yerel modül derlemesi
//               GEREKTİRMEZ; aynı `.db` dosya biçimini okur-yazar.
//
// İkisi de GERÇEK SQLite'tır: aynı SQL, aynı şema, aynı `.data/portfolio.db`.
// JSON deposu yoktur. Hangi Node sürümünde çalışırsa çalışsın veri SQLite'tadır.
import {existsSync, mkdirSync, readFileSync, writeFileSync, renameSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';

export type SorguSonucu = {changes: number};

/** İki taşıyıcının ortak arayüzü. */
export interface Depo {
  /** Veri döndüren sorgu; tüm satırlar. */
  all(sql: string, ...p: any[]): any[];
  /** Veri döndüren sorgu; ilk satır (yoksa undefined). */
  get(sql: string, ...p: any): any;
  /** Yazma sorgusu; etkilenen satır sayısını döner. */
  run(sql: string, ...p: any[]): SorguSonucu;
  exec(sql: string): void;
  readonly tur: 'sqlite' | 'sqlite-wasm';
}

const require = createRequire(import.meta.url);

/* ------------------------------------------------------------------ */
/* Yerleşik SQLite var mı? (Node 22.5+)                               */
/* ------------------------------------------------------------------ */

let yerlesikVar = false;
try {
  require('node:sqlite');
  yerlesikVar = true;
} catch {
  yerlesikVar = false;
}

/* ------------------------------------------------------------------ */
/* 1) Yerleşik SQLite — Node 22+                                      */
/* ------------------------------------------------------------------ */

function sqliteAc(yol: string): Depo {
  const {DatabaseSync} = require('node:sqlite') as typeof import('node:sqlite');
  const d = new DatabaseSync(yol);
  // DELETE (varsayılan) journal: sql.js WASM yedeği WAL dosyalarını okuyamaz.
  // WAL kullanılsaydı Node 22 ile yazılan veri Node 20'de görünmezdi.
  d.exec('pragma journal_mode = DELETE;');
  d.exec('pragma synchronous = FULL;');
  d.exec('pragma foreign_keys = ON;');
  return {
    tur: 'sqlite',
    all: (sql: string, ...p: any[]) => d.prepare(sql).all(...p) as any[],
    get: (sql: string, ...p: any[]) => d.prepare(sql).get(...p) as any,
    run: (sql: string, ...p: any[]) => {
      const r = d.prepare(sql).run(...p);
      return {changes: Number(r.changes ?? 0)};
    },
    exec: (sql: string) => d.exec(sql),
  };
}

/* ------------------------------------------------------------------ */
/* 2) SQLite (WASM) — Node 18/20                                      */
/* ------------------------------------------------------------------ */

/** sql.js modülü; yerleşik SQLite yoksa modül yüklenirken bir kez başlatılır. */
let SQL: any = null;

if (!yerlesikVar) {
  // Top-level await: modül değerlendirmesi bitmeden sql.js hazır olur.
  // Böylece sunucu ilk isteği aldığında her şey senkron çalışabilir.
  // `sql-wasm-inline.js`: WebAssembly ikilisi base64 olarak dosyanın İÇİNDE.
  // Ne ayrı .wasm dosyası ne yol çözümleme ne de ağ erişimi gerekir.
  // Dosya `server/assets/sql/` altında: Nitro onu olduğu gibi `.output` içine
  // kopyalar (bundler dokunmaz). WASM ikilisi dosyanın içinde base64.
  // `useStorage('assets:server')` → derleme zamanında çözülür, node_modules gerekmez.
  const depo = useStorage('assets:server');
  const icerik = (await depo.getItem('sql/sql-wasm-inline.js')) as
    | string
    | Buffer
    | null;
  if (!icerik) throw new Error('sql-wasm-inline.js bulunamadi');
  // CommonJS modulunu diskten require etmek icin gecici dosyaya yaz.
  const gecici = join(tmpdir(), `sqljs-${process.pid}.cjs`);
  writeFileSync(gecici, icerik as any);
  const initSqlJs = require(gecici);
  SQL = await initSqlJs();
}

function wasmAc(yol: string): Depo {
  mkdirSync(dirname(yol), {recursive: true});
  const dosya = existsSync(yol) ? readFileSync(yol) : null;
  const d = new SQL.Database(dosya ? new Uint8Array(dosya) : undefined);
  d.run('pragma foreign_keys = ON;');

  // Diske atomik yazım (tmp + rename) — yarım kalan dosya olmaz.
  const kaydet = () => {
    const gecici = `${yol}.tmp`;
    writeFileSync(gecici, Buffer.from(d.export()));
    renameSync(gecici, yol);
  };

  return {
    tur: 'sqlite-wasm',
    all(sql: string, ...p: any[]) {
      const st = d.prepare(sql);
      try {
        if (p.length) st.bind(p);
        const satirlar: any[] = [];
        while (st.step()) satirlar.push(st.getAsObject());
        return satirlar;
      } finally {
        st.free();
      }
    },
    get(sql: string, ...p: any[]) {
      const st = d.prepare(sql);
      try {
        if (p.length) st.bind(p);
        return st.step() ? st.getAsObject() : undefined;
      } finally {
        st.free();
      }
    },
    run(sql: string, ...p: any[]) {
      const onceki = d.getRowsModified();
      const st = d.prepare(sql);
      try {
        if (p.length) st.bind(p);
        st.step();
      } finally {
        st.free();
      }
      const degisen = d.getRowsModified() - onceki;
      kaydet();
      return {changes: Math.max(0, degisen)};
    },
    exec(sql: string) {
      d.exec(sql);
      kaydet();
    },
  };
}

/* ------------------------------------------------------------------ */
/* Açılış                                                             */
/* ------------------------------------------------------------------ */

/**
 * Veritabanını açar. Yerleşik SQLite (`node:sqlite`) varsa onu, yoksa SQLite'ın
 * WASM derlemesini (`sql.js`) kullanır. İkisi de aynı `.db` dosyasıdır.
 */
export function depoAc(dbYolu: string): Depo {
  return yerlesikVar ? sqliteAc(dbYolu) : wasmAc(dbYolu);
}

/** Aktif SQLite taşıyıcısının adı. */
export function depoTuru(): 'sqlite' | 'sqlite-wasm' {
  return yerlesikVar ? 'sqlite' : 'sqlite-wasm';
}
