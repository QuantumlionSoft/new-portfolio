// Bölüm listesi ve ayarların sunucu tarafı okuma yardımcıları (SQLite).
import {sanitizeHtml as temizle} from './sanitize';
import {bolumlerOku, ayarlarOku} from './db';

export {applyCvLink} from '~/utils/cv-link-html';

/** Admin panelinden gelen HTML'i güvenli hale getirir (XSS savunması). */
export function sanitizeContent(html: string): string {
  return temizle(html || '');
}

/** Yayınlanan bölümleri sıralı getirir. Hata durumunda boş döner. */
export async function fetchSections() {
  try {
    return bolumlerOku();
  } catch (e) {
    console.warn('[content] SQLite okunamadı:', (e as Error).message);
    return [];
  }
}

/** Ayarları (cv, tema) getirir. Hata durumunda boş döner. */
export async function fetchSettings(): Promise<Record<string, any>> {
  try {
    return ayarlarOku();
  } catch (e) {
    console.warn('[settings] SQLite okunamadı:', (e as Error).message);
    return {};
  }
}

/**
 * Site içi CV butonlarının adresi.
 *
 * Her zaman `/api/cv` döner: bu rota istek anında güncel ayarı okuyup gerçek
 * PDF'e yönlendirir. Sabit bir dosya adresi gömmek, panelden CV değiştirildiğinde
 * eski dosyanın önbellekte kalmasına yol açıyordu.
 */
export function resolveCv(_settings?: Record<string, any>): string {
  return '/api/cv';
}
