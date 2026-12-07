// Bölüm listesi ve ayarların sunucu tarafı okuma yardımcıları
import {sanitizeHtml as temizle} from './sanitize';
import {normalizeCvUrl} from '~/utils/cv-url';
import {applyCvLink} from '~/utils/cv-link-html';

export {applyCvLink};

export const SECTION_LABELS: Record<string, string> = {
  hakkimda: 'Hakkımda',
  deneyim: 'Deneyim',
  projeler: 'Projeler',
  beceriler: 'Beceriler',
  egitim: 'Eğitim',
  iletisim: 'İletişim'
};
export const SECTION_IDS = Object.keys(SECTION_LABELS);

/** Admin panelinden gelen HTML'i güvenli hale getirir (XSS savunması). */
export function sanitizeContent(html: string): string {
  return temizle(html || '');
}

/** Yayınlanan bölümleri sıralı getirir; Supabase'e ulaşılamazsa boş döner. */
export async function fetchSections() {
  try {
    const {data, error} = await supabaseServer()
      .from('content_sections')
      .select('id,label,body,sort_order,published')
      .eq('published', true)
      .order('sort_order', {ascending: true});
    if (error) throw error;
    return data || [];
  } catch (e) {
    console.warn('[content] Supabase erişilemedi:', (e as Error).message);
    return [];
  }
}

/** Ayarları (cv, tema) getirir. */
export async function fetchSettings(): Promise<Record<string, any>> {
  try {
    const {data, error} = await supabaseServer().from('site_settings').select('key,value');
    if (error) throw error;
    return Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  } catch (e) {
    console.warn('[settings] Supabase erişilemedi:', (e as Error).message);
    return {};
  }
}

/** CV bağlantısını çözer. */
export function resolveCv(settings: Record<string, any>): string {
  const cv = settings?.cv;
  if (cv && (cv.mode === 'link' || cv.mode === 'file') && cv.url) {
    // Panelden Drive "görüntüle" linki kaydedilmiş olsa bile indirilebilir adres üretilir.
    return normalizeCvUrl(cv.url) || '/api/cv';
  }
  // Ayar okunamazsa bile yanlış (eski) dosya servis etmek yerine yönlendiriciye dön.
  return '/api/cv';
}
