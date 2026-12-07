// Teşhis v3: içe aktarma zincirini izole eder. Hangisi patlarsa onu yakalar.
import sanitizeHtml from 'sanitize-html';

export default defineEventHandler(async () => {
  const r: any = {node: process.version};

  r.sanitizeYuklendi = typeof sanitizeHtml === 'function';

  try {
    r.sanitizeOrnek = sanitizeHtml('<a href="/api/cv">CV</a>').slice(0, 80);
  } catch (e: any) {
    r.sanitizeHata = `${e?.name}: ${e?.message}`;
  }

  // content.ts modülünü ayrı ayrı içe aktar — hangi sembolün patladığını gör.
  try {
    const m = await import('../utils/content');
    r.contentModulu = 'yüklendi';
    r.ihracatlar = Object.keys(m);

    try {
      const settings = await m.fetchSettings();
      r.fetchSettings = {anahtarlar: Object.keys(settings), cv: settings?.cv ?? null};
    } catch (e: any) {
      r.fetchSettingsHata = `${e?.name}: ${e?.message}`;
    }

    try {
      r.resolveCvSonuc = m.resolveCv({cv: {mode: 'file', url: 'https://x/y.pdf'}});
    } catch (e: any) {
      r.resolveCvHata = `${e?.name}: ${e?.message}`;
    }

    try {
      r.sanitizeContentSonuc = m.sanitizeContent('<a href="/api/cv">CV</a>').slice(0, 80);
    } catch (e: any) {
      r.sanitizeContentHata = `${e?.name}: ${e?.message}`;
    }

    try {
      r.applyCvLinkSonuc = m.applyCvLink('<a href="/api/cv">CV</a>', '/api/cv');
    } catch (e: any) {
      r.applyCvLinkHata = `${e?.name}: ${e?.message}`;
    }
  } catch (e: any) {
    r.contentModuluHata = `${e?.name}: ${e?.message}`;
  }

  return r;
});
