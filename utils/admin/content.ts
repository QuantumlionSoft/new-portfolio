// İçerik ve ayar veri erişimi (admin paneli, istemci tarafı)
import type {SupabaseClient} from '@supabase/supabase-js';

export const SECTION_LABELS: Record<string, string> = {
  hakkimda: 'Hakkımda',
  deneyim: 'Deneyim',
  projeler: 'Projeler',
  beceriler: 'Beceriler',
  egitim: 'Eğitim',
  iletisim: 'İletişim'
};
export const SECTION_IDS = Object.keys(SECTION_LABELS);

export async function getSections(sb: SupabaseClient) {
  const {data, error} = await sb
    .from('content_sections')
    .select('id,label,body,sort_order,published,updated_at')
    .order('sort_order', {ascending: true});
  if (error) throw error;
  return data || [];
}

export async function saveSections(sb: SupabaseClient, sections: Record<string, string>) {
  const rows = SECTION_IDS.filter((id) => typeof sections[id] === 'string').map((id, i) => ({
    id,
    label: SECTION_LABELS[id],
    body: sections[id],
    sort_order: i + 1,
    published: true
  }));
  const {data: userData} = await sb.auth.getUser();
  const {error} = await sb
    .from('content_sections')
    .upsert(
      rows.map((r) => ({...r, updated_by: userData?.user?.id || null})),
      {onConflict: 'id'}
    );
  if (error) throw error;
  return true;
}

export async function getSettings(sb: SupabaseClient): Promise<Record<string, any>> {
  const {data, error} = await sb.from('site_settings').select('key,value');
  if (error) throw error;
  return Object.fromEntries((data || []).map((row: any) => [row.key, row.value]));
}

export async function saveSetting(sb: SupabaseClient, key: string, value: any) {
  const {data: userData} = await sb.auth.getUser();
  const {error} = await sb
    .from('site_settings')
    .upsert({key, value, updated_by: userData?.user?.id || null}, {onConflict: 'key'});
  if (error) throw error;
}
