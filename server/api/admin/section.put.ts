// Tek bir bölümün gövdesini kaydeder.
import {readBody} from 'h3';
import {yoneticiGerekli} from '../../utils/auth';
import {bolumYaz, SECTION_IDS, SECTION_LABELS} from '../../utils/db';

export default defineEventHandler(async (event) => {
  const kullanici = yoneticiGerekli(event);
  const body = await readBody(event).catch(() => ({}));
  const id = String(body?.id || '');
  if (!SECTION_IDS.includes(id)) {
    throw createError({statusCode: 400, statusMessage: `Geçersiz bölüm kimliği: ${id}`});
  }
  bolumYaz(id, String(body?.body ?? ''), kullanici.id);
  return {ok: true, id, label: SECTION_LABELS[id]};
});
