// İçerik (content_sections + site_settings) veri erişim katmanı
import {supabase} from './supabase.js';

export const SECTION_LABELS = {
  hakkimda: 'Hakkımda',
  deneyim: 'Deneyim',
  projeler: 'Projeler',
  beceriler: 'Beceriler',
  egitim: 'Eğitim',
  iletisim: 'İletişim'
};
export const SECTION_IDS = Object.keys(SECTION_LABELS);

/** Yayınlanan tüm bölümleri sıralı olarak getirir. */
export async function getSections() {
  const {data, error} = await supabase
    .from('content_sections')
    .select('id,label,body,sort_order,published,updated_at')
    .order('sort_order', {ascending: true});
  if (error) throw error;
  return data || [];
}

/** Bölümleri tek sorguda günceller (admin). */
export async function saveSections(sections) {
  const rows = SECTION_IDS
    .filter((id) => typeof sections[id] === 'string')
    .map((id, i) => ({
      id,
      label: SECTION_LABELS[id],
      body: sections[id],
      sort_order: i + 1,
      published: true
    }));
  const {data: userData} = await supabase.auth.getUser();
  const uid = userData?.user?.id || null;
  const {error} = await supabase
    .from('content_sections')
    .upsert(rows.map((r) => ({...r, updated_by: uid})), {onConflict: 'id'});
  if (error) throw error;
  return true;
}

/** Ayarları anahtar/değer olarak getirir. */
export async function getSettings() {
  const {data, error} = await supabase.from('site_settings').select('key,value');
  if (error) throw error;
  return Object.fromEntries((data || []).map((row) => [row.key, row.value]));
}

export async function saveSetting(key, value) {
  const {data: userData} = await supabase.auth.getUser();
  const {error} = await supabase.from('site_settings').upsert(
    {key, value, updated_by: userData?.user?.id || null},
    {onConflict: 'key'}
  );
  if (error) throw error;
}

/** CV ayarını çözer: {mode:'default'|'file'|'link', url?} */
export function resolveCv(settings) {
  const cv = settings?.cv || {mode: 'default'};
  if (cv.mode === 'link' && cv.url) return cv.url;
  if (cv.mode === 'file' && cv.url) return cv.url;
  return 'assets/Kaan_Ergun_CV.pdf';
}
