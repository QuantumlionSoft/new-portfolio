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

/**
 * Site içi CV butonlarının adresi.
 *
 * Her zaman `/api/cv` döner: bu rota istek anında Supabase'den güncel ayarı
 * okuyup gerçek PDF'e yönlendirir. Sabit bir Storage adresi gömmek, panelden
 * CV değiştirildiğinde eski dosyanın önbellekte kalmasına yol açıyordu.
 * `settings` argümanı çağrı yerlerini bozmamak için korunuyor.
 */
export function resolveCv(_settings?: Record<string, any>): string {
  return '/api/cv';
}
