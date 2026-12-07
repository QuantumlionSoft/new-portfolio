// Geçici teşhis sayfası: /cv-kontrol
// /api/cv zincirinin her adımını HTML olarak gösterir. Sorun çözülünce kaldırılır.
import {fetchSettings, resolveCv} from '../utils/content';

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store, max-age=0, must-revalidate');
  setHeader(event, 'content-type', 'text/html; charset=utf-8');

  const satir: string[] = [];
  const ekle = (etiket: string, deger: any) => {
    satir.push(
      `<tr><th>${etiket}</th><td>${String(deger ?? '—')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')}</td></tr>`
    );
  };

  let target = '/api/cv';
  try {
    const settings = await fetchSettings();
    ekle('site_settings anahtarları', Object.keys(settings).join(', ') || '(boş)');
    ekle('cv ayarı', JSON.stringify(settings?.cv));
    target = resolveCv(settings);
    ekle('çözülen hedef', target);
  } catch (e: any) {
    ekle('ayar okuma HATASI', e?.message || e);
  }

  if (/^https?:\/\//i.test(target)) {
    try {
      const head = await fetch(target, {method: 'HEAD', signal: AbortSignal.timeout(6000)});
      ekle('HEAD durumu', `${head.status} ${head.statusText}`);
      ekle('HEAD content-type', head.headers.get('content-type'));
      ekle('HEAD content-length', head.headers.get('content-length'));
      if (!head.ok) {
        const range = await fetch(target, {
          headers: {range: 'bytes=0-0'},
          signal: AbortSignal.timeout(6000)
        });
        ekle('GET Range durumu', `${range.status} ${range.statusText}`);
        ekle('GET Range content-type', range.headers.get('content-type'));
      }
    } catch (e: any) {
      ekle('dosya erişim HATASI', e?.message || e);
    }
  }

  ekle('node sürümü', process.version);

  return `<!doctype html><html lang="tr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>CV kontrol</title>
<style>
body{font:15px/1.6 system-ui,sans-serif;margin:0;padding:2rem;background:#fbfcfe;color:#0d1a2b}
h1{color:#1c3f7a;font-size:1.3rem}
table{border-collapse:collapse;width:100%;max-width:900px;background:#fff;border:1px solid #dde5f0;border-radius:10px;overflow:hidden}
th,td{text-align:left;padding:.6rem .8rem;border-bottom:1px solid #eef2f8;vertical-align:top}
th{width:15rem;background:#f3f7fd;color:#1c3f7a;font-weight:600}
td{word-break:break-all;font-family:ui-monospace,monospace;font-size:.82rem}
p{margin:1.2rem 0}
a{color:#1c3f7a}
</style>
<h1>CV zinciri kontrolü</h1>
<table>${satir.join('')}</table>
<p><a href="/api/cv?probe=1">JSON teşhis</a> · <a href="/api/cv">/api/cv</a> · <a href="/admin">panel</a></p>
</html>`;
});
