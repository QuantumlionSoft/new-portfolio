// İçerik ve ayar veri erişimi (admin paneli, istemci tarafı) — SQLite API'si.
import {SECTION_IDS} from '~/utils/sections';
import {bolumleriGetir, bolumKaydet, ayarlariGetir, ayarKaydet} from './api';

export {SECTION_IDS};

export {SECTION_LABELS} from '~/utils/sections';

export async function getSections() {
  return bolumleriGetir();
}

export async function saveSections(sections: Record<string, string>) {
  const hedefler = SECTION_IDS.filter((id) => typeof sections[id] === 'string');
  for (const id of hedefler) {
    await bolumKaydet(id, sections[id]);
  }
  return true;
}

export async function getSettings(): Promise<Record<string, any>> {
  return ayarlariGetir();
}

export async function saveSetting(key: string, value: any) {
  return ayarKaydet(key, value);
}
