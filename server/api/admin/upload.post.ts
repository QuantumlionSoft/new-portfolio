// Dosya yükleme (cv / media). multipart/form-data bekler.
import {yoneticiGerekli} from '../../utils/auth';
import {dosyaKaydet, type Kova} from '../../utils/storage';

export default defineEventHandler(async (event) => {
  const kullanici = yoneticiGerekli(event);

  const form = await readMultipartFormData(event);
  if (!form?.length) throw createError({statusCode: 400, statusMessage: 'Dosya gönderilmedi.'});

  const kovaAlani = form.find((p) => p.name === 'bucket' || p.name === 'kova');
  const kova = String(kovaAlani?.data?.toString('utf8') || 'media') as Kova;
  if (kova !== 'cv' && kova !== 'media') {
    throw createError({statusCode: 400, statusMessage: 'Geçersiz klasör.'});
  }

  const parca = form.find((p) => p.filename);
  if (!parca?.filename) throw createError({statusCode: 400, statusMessage: 'Dosya eksik.'});

  const sonuc = dosyaKaydet(
    kova,
    parca.filename,
    String(parca.type || 'application/octet-stream'),
    parca.data
  );
  return {ok: true, ...sonuc, yukleyen: kullanici.email};
});
