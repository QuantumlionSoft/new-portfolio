<script setup lang="ts">
import {ref, reactive, computed, onMounted, onBeforeUnmount, nextTick} from 'vue';
import {SECTION_IDS, SECTION_LABELS, getSections, saveSections, getSettings, saveSetting} from '~/utils/admin/content';
import {SECTION_HINTS, SECTION_TEMPLATES} from '~/utils/sections';
import {sanitizePreview} from '~/utils/preview-sanitize';
import {girisYap, kayitOl, cikisYap, aktifKullanici, kurulumDurumu, sahipOl} from '~/utils/admin/api';
import {
  bolumleriGetir,
  mesajlariGetir,
  mesajDurumu,
  mesajSil,
  dosyalariGetir,
  dosyaYukle,
  dosyaKaldir,
  ayarlariGetir,
  mailTest as mailTestiCalistir,
  resendMail as resendMailiCalistir
} from '~/utils/admin/api';
import {normalizeCvUrl, isValidCvUrl} from '~/utils/cv-url';
import {applyCvLink} from '~/utils/cv-link-html';

definePageMeta({ssr: false, layout: false});
useHead({
  title: 'Yönetim Paneli · QuantumLion Soft',
  meta: [{name: 'robots', content: 'noindex,nofollow'}],
  link: [{rel: 'icon', type: 'image/png', href: '/assets/logo-black.png'}]
});

const TABS = ['icerik', 'mesajlar', 'cv', 'medya', 'ayarlar'] as const;
const TAB_LABELS: Record<string, string> = {
  icerik: 'İçerik', mesajlar: 'Mesajlar', cv: 'CV', medya: 'Medya', ayarlar: 'Ayarlar'
};

const booting = ref(true);
const user = ref<any>(null);
const profile = ref<any>(null);
const busy = ref(false);
const toast = reactive({text: '', kind: 'ok'});
const email = ref('');
const password = ref('');
const loginError = ref('');
const sifreGorunur = ref(false);
const sahipYok = ref(false);
const authMode = ref<'login' | 'register'>('login');
const registerInfo = ref('');

const tab = ref<string>('icerik');
const sections = reactive<Record<string, string>>({});
const activeSection = ref('hakkimda');
const dirty = ref(false);

/* ---------------- içerik editörü ---------------- */
const editorMod = ref<'yaz' | 'onizle' | 'bolunmus'>('yaz');
const editorArama = ref('');
const editorYeni = ref('');
const editorRef = ref<HTMLTextAreaElement | null>(null);
const bolumKayitli = reactive<Record<string, string>>({}); // sunucudaki son hâl
const kaydetZamani = ref('');

/** Bölümün kayıtlı hâlinden farkı var mı? */
const bolumKirli = computed(() => {
  const id = activeSection.value;
  return (sections[id] ?? '') !== (bolumKayitli[id] ?? '');
});

/** Değişmiş bölüm sayısı (üst çubuktaki sayaç). */
const kirliBolumler = computed(() =>
  SECTION_IDS.filter((id) => (sections[id] ?? '') !== (bolumKayitli[id] ?? ''))
);

/** Editördeki HTML'in canlı önizlemesi (script/iframe temizlenir). */
const onizlemeHtml = computed(() => sanitizePreview(sections[activeSection.value] ?? ''));

/** Arama vurgusu için eşleşme sayısı. */
const aramaSayisi = computed(() => {
  const q = editorArama.value.trim().toLowerCase();
  if (!q) return 0;
  const metin = (sections[activeSection.value] ?? '').toLowerCase();
  return metin.split(q).length - 1;
});

/** İmleç konumuna metin ekler (araç çubuğu ve şablonlar için). */
function ekle(metin: string, secimiSar = false) {
  const el = editorRef.value;
  const id = activeSection.value;
  if (!el) {
    sections[id] = (sections[id] ?? '') + metin;
    touch();
    return;
  }
  const bas = el.selectionStart ?? el.value.length;
  const son = el.selectionEnd ?? bas;
  const secili = el.value.slice(bas, son);
  const gövde = secimiSar ? metin.replace('$1', secili) : metin;
  el.value = el.value.slice(0, bas) + gövde + el.value.slice(son);
  sections[id] = el.value;
  touch();
  nextTick(() => {
    el.focus();
    // Seçim varsa imleci biçimin içine al.
    const icBas = secimiSar ? bas + gövde.indexOf(secili) : bas + gövde.length;
    el.setSelectionRange(icBas, icBas + (secimiSar ? secili.length : 0));
  });
}

/** Seçili metni bir etiketle sarar: <strong>…</strong> gibi. */
function sar(ac: string, kapa: string) {
  const el = editorRef.value;
  const id = activeSection.value;
  if (!el) return;
  const bas = el.selectionStart ?? 0;
  const son = el.selectionEnd ?? bas;
  const secili = el.value.slice(bas, son) || 'metin';
  const yeni = ac + secili + kapa;
  el.value = el.value.slice(0, bas) + yeni + el.value.slice(son);
  sections[id] = el.value;
  touch();
  nextTick(() => {
    el.focus();
    const s = bas + ac.length;
    el.setSelectionRange(s, s + secili.length);
  });
}

/** Basit HTML denetimi: kapanmayan/kapalı kalan etiketleri ve boş bağlantıları bulur. */
const htmlSorunlari = computed(() => {
  const html = sections[activeSection.value] ?? '';
  const sorunlar: {tur: 'hata' | 'uyari'; mesaj: string}[] = [];
  if (!html.trim()) return sorunlar;

  // 1) Çift tırnak dengesi (etiket niteliklerinde en sık hata).
  const tirnak = (html.match(/"/g) || []).length;
  if (tirnak % 2 !== 0) {
    sorunlar.push({tur: 'hata', mesaj: 'Çift tırnak (") sayısı tek — bir nitelik kapanmamış.'});
  }

  // 2) Kapanmayan blok etiketleri (iç içe sayım ile).
  const bloklar = ['div', 'section', 'article', 'ul', 'p'];
  for (const etiket of bloklar) {
    const ac = (html.match(new RegExp(`<${etiket}\\b`, 'gi')) || []).length;
    const kapa = (html.match(new RegExp(`</${etiket}>`, 'gi')) || []).length;
    if (ac !== kapa) {
      sorunlar.push({
        tur: 'hata',
        mesaj: `<${etiket}> ${ac} kez açılmış, ${kapa} kez kapanmış.`
      });
    }
  }

  // 3) Boş ya da yer tutucu bağlantılar.
  const bosLink = (html.match(/href\s*=\s*(["'])\s*\1/gi) || []).length;
  if (bosLink) sorunlar.push({tur: 'uyari', mesaj: `${bosLink} bağlantıda adres yok (href="").`});

  // 4) Sunucunun temizleyeceği tehlikeli etiketler.
  const tehlikeli = (html.match(/<(script|iframe|object|embed|form)\b/gi) || []).length;
  if (tehlikeli) {
    sorunlar.push({
      tur: 'uyari',
      mesaj: `${tehlikeli} tehlikeli etiket (script/iframe/form) kayıtta temizlenir.`
    });
  }

  return sorunlar;
});

/** Bir metni yenisiyle değiştirir (yalnızca HTML etiketleri dışında). */
function bulDegistir(q: string, yeni: string) {
  const id = activeSection.value;
  const metin = sections[id] ?? '';
  // HTML etiketlerinin içine dokunmamak için parçalara ayır.
  const parcalar = metin.split(/(<[^>]*>)/);
  let sayi = 0;
  const sonuc = parcalar
    .map((p) => {
      if (p.startsWith('<')) return p;
      const adet = p.split(q).length - 1;
      sayi += adet;
      return p.split(q).join(yeni);
    })
    .join('');
  if (!sayi) {
    notify('Eşleşme bulunamadı.', 'err');
    return;
  }
  sections[id] = sonuc;
  touch();
  notify(`${sayi} eşleşme değiştirildi.`);
}

/** Bölümü kayıtlı hâline geri döndürür. */
function geriAl() {
  const id = activeSection.value;
  if (!confirm(`${SECTION_LABELS[id]} bölümündeki değişiklikler geri alınsın mı?`)) return;
  sections[id] = bolumKayitli[id] ?? '';
  touch();
}

/** Şablonu yapıştır (onay isteyerek, mevcut içeriği ezmeden sona ekler). */
function sablonEkle(html: string) {
  const el = editorRef.value;
  const id = activeSection.value;
  if (!el) {
    sections[id] = (sections[id] ?? '') + html;
    touch();
    return;
  }
  const bas = el.selectionStart ?? 0;
  el.value = el.value.slice(0, bas) + html + el.value.slice(bas);
  sections[id] = el.value;
  touch();
  nextTick(() => {
    el.focus();
    el.setSelectionRange(bas + html.length, bas + html.length);
  });
}

/** İçeriği düz metin olarak dışa aktarır. */
function metniKopyala() {
  const html = sections[activeSection.value] ?? '';
  const gecici = document.createElement('div');
  gecici.innerHTML = html;
  const metin = gecici.textContent || '';
  navigator.clipboard?.writeText(metin);
  notify('Düz metin panoya kopyalandı.');
}

/** HTML'i panoya kopyalar. */
function htmlKopyala() {
  navigator.clipboard?.writeText(sections[activeSection.value] ?? '');
  notify('HTML panoya kopyalandı.');
}

const messages = ref<any[]>([]);
const messageFilter = ref('new');
const settings = ref<Record<string, any>>({});
const cvMode = ref('default');
const cvUrl = ref('');
const cvName = ref('');
const cvFile = ref<File | null>(null);
const uploadLog = ref('');
const cvFiles = ref<{name: string; url: string; boyut: string; tarih: string}[]>([]);
const listeBusy = ref(false);
const cvYayindakiIleAyni = ref(false);
const media = ref<any[]>([]);
const uploadName = ref('');
const uploadFile = ref<File | null>(null);

let unsub: (() => void) | null = null;

const isAdmin = computed(() => !!profile.value && ['owner', 'admin'].includes(profile.value.role));
const isOwner = computed(() => profile.value?.role === 'owner');
const newCount = computed(() => messages.value.filter((m) => m.status === 'new').length);
/** Girilen CV linkinin indirilebilir karşılığını gösterir. */
const cvPreviewUrl = computed(() => normalizeCvUrl(cvUrl.value));
/** Yayındaki dosyanın adı (URL'nin son parçası). */
const yayindakiAd = computed(() => {
  const u = settings.value?.cv?.url || '';
  if (!u) return '';
  try { return decodeURIComponent(u.split('/').pop() || ''); } catch { return u.split('/').pop() || ''; }
});
const cvLinkLooksValid = computed(() => isValidCvUrl(cvUrl.value));
const filteredMessages = computed(() =>
  messageFilter.value === 'all' ? messages.value : messages.value.filter((m) => m.status === messageFilter.value)
);

function notify(text: string, kind = 'ok') {
  toast.text = text;
  toast.kind = kind;
  setTimeout(() => { if (toast.text === text) toast.text = ''; }, 4500);
}

/* ---------------- oturum ---------------- */
async function loadContent() {
  const rows = await getSections();
  SECTION_IDS.forEach((id) => { sections[id] = ''; });
  rows.forEach((row: any) => { if (SECTION_IDS.includes(row.id)) sections[row.id] = row.body; });
  // "Kayıtlı hâl" referansı: değişiklik göstergesi ve geri alma bunu kullanır.
  SECTION_IDS.forEach((id) => { bolumKayitli[id] = sections[id] ?? ''; });
  kaydetZamani.value = new Date().toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'});
  settings.value = await getSettings();
  cvMode.value = settings.value?.cv?.mode || 'default';
  cvUrl.value = settings.value?.cv?.url || '';
  cvName.value = settings.value?.cv?.name || '';
  dirty.value = false;
}

async function loadMessages() {
  try {
    messages.value = await mesajlariGetir();
  } catch (e: any) {
    notify('Mesajlar yüklenemedi: ' + (e.message || e), 'err');
  }
}

async function loadMedia() {
  try {
    media.value = await dosyalariGetir('media');
  } catch {
    /* medya listesi alınamazsa panel çalışmaya devam eder */
  }
}

async function enterPanel() {
  booting.value = true;
  try {
    const bilgi = await aktifKullanici();
    profile.value = bilgi.profile ?? null;
    if (!isAdmin.value) {
      // Yetkisiz ekranı için: acaba sitede sahip var mı?
      try {
        const d = await kurulumDurumu();
        sahipYok.value = !d.sahip_var;
      } catch {
        sahipYok.value = false;
      }
      return;
    }
    await Promise.all([loadContent(), loadMessages(), loadMedia(), loadCvFiles()]);
  } catch (e: any) {
    notify('Veriler yüklenemedi: ' + (e.message || e), 'err');
  } finally {
    booting.value = false;
  }
}

const ilkKurulum = ref(false);

onMounted(async () => {
  try {
    const durum = await kurulumDurumu();
    ilkKurulum.value = durum.kurulum_gerekli;
    if (durum.kurulum_gerekli) {
      authMode.value = 'register';
      booting.value = false;
      return;
    }
    const bilgi = await aktifKullanici();
    if (bilgi.profile) {
      profile.value = bilgi.profile;
      user.value = bilgi.user;
      await enterPanel();
    } else {
      booting.value = false;
    }
  } catch {
    booting.value = false;
  }
});

/** Editör klavye kısayolları: Ctrl+B/I/U (biçim) ve Ctrl+S (kaydet). */
function kisayol(e: KeyboardEvent) {
  if (tab.value !== 'icerik') return;
  const ctrl = e.ctrlKey || e.metaKey;
  if (!ctrl) return;
  const k = e.key.toLowerCase();
  if (k === 'b') { e.preventDefault(); sar('<strong>', '</strong>'); }
  else if (k === 'i') { e.preventDefault(); sar('<em>', '</em>'); }
  else if (k === 'u') { e.preventDefault(); sar('<u>', '</u>'); }
  else if (k === 's') { e.preventDefault(); if (dirty.value) saveAll(); }
}

// Yalnızca tarayıcıda bağla: setup sunucuda da bir kez çalışır.
onMounted(() => window.addEventListener('keydown', kisayol));
onBeforeUnmount(() => {
  unsub?.();
  window.removeEventListener('keydown', kisayol);
});

/** Yetkisiz ekrandan kendi hesabını sahip yapar (yalnızca sahip yokken). */
async function sahipYap() {
  busy.value = true;
  try {
    const y = await sahipOl();
    profile.value = y.profile;
    user.value = y.user;
    notify('Artık site sahibisiniz.');
    await enterPanel();
  } catch (e: any) {
    notify(e.message || 'Yetki verilemedi.', 'err');
  } finally {
    busy.value = false;
  }
}

async function login() {
  loginError.value = '';
  if (!email.value || password.value.length < 6) {
    loginError.value = 'E-posta ve (en az 6 karakterlik) şifre gerekli.';
    return;
  }
  busy.value = true;
  try {
    const {profile: p} = await girisYap(email.value, password.value);
    profile.value = p;
    user.value = p;
    password.value = '';
    await enterPanel();
  } catch (e: any) {
    loginError.value = e.message;
  } finally {
    busy.value = false;
  }
}

async function register() {
  loginError.value = '';
  registerInfo.value = '';
  if (!email.value || password.value.length < 6) {
    loginError.value = 'E-posta ve (en az 6 karakterlik) şifre gerekli.';
    return;
  }
  busy.value = true;
  try {
    const {profile: p} = await kayitOl(email.value, password.value);
    profile.value = p;
    user.value = p;
    ilkKurulum.value = false;
    password.value = '';
    await enterPanel();
  } catch (e: any) {
    loginError.value = e.message;
  } finally {
    busy.value = false;
  }
}

async function logout() {
  if (dirty.value && !confirm('Kaydedilmemiş değişiklikler var. Yine de çıkılsın mı?')) return;
  await cikisYap();
  user.value = null;
  profile.value = null;
  dirty.value = false;
}

/* ---------------- içerik ---------------- */
function touch() { dirty.value = true; }

async function saveAll() {
  if (!isAdmin.value) return;
  busy.value = true;
  try {
    let cvSetting: any;
    if (cvMode.value === 'link') {
      const raw = cvUrl.value.trim();
      if (!/^https?:\/\//.test(raw)) throw new Error('CV bağlantısı https:// ile başlamalı.');
      if (!isValidCvUrl(raw)) throw new Error('Geçerli bir bağlantı girin.');
      // Drive "görüntüle" linkleri otomatik olarak indirme linkine çevrilir.
      const url = normalizeCvUrl(raw);
      cvSetting = {mode: 'link', url};
      cvUrl.value = url;
    } else if (cvMode.value === 'file') {
      // Yüklenmiş dosyanın adresi korunur; boşsa kayıt yapılmaz (aksi halde eski CV'ye döner).
      const mevcut = settings.value?.cv;
      const url = mevcut?.mode === 'file' ? mevcut?.url || '' : '';
      if (!url) throw new Error('Önce CV sekmesinden bir PDF yükleyin.');
      cvSetting = {mode: 'file', name: cvName.value || mevcut?.name, url};
    } else {
      cvSetting = {mode: 'default'};
    }
    await saveSetting('cv', cvSetting);

    // İçerik HTML'indeki eski CV bağlantıları da güncellenir; böylece birden
    // fazla CV butonu kalırsa hepsi aynı dosyayı gösterir.
    const cvForLinks = '/api/cv';
    for (const id of Object.keys(sections)) {
      const html = sections[id];
      if (typeof html !== 'string' || !html) continue;
      const updated = applyCvLink(html, cvForLinks);
      if (updated !== html) sections[id] = updated;
    }
    await saveSections({...sections});
    SECTION_IDS.forEach((id) => { bolumKayitli[id] = sections[id] ?? ''; });
    settings.value = {...settings.value, cv: cvSetting};
    dirty.value = false;
    kaydetZamani.value = new Date().toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'});
    notify('Değişiklikler veritabanına kaydedildi.');
  } catch (e: any) {
    notify(e.message || 'Kaydedilemedi.', 'err');
  } finally {
    busy.value = false;
  }
}

/* ---------------- mesajlar ---------------- */
async function setMessageStatus(msg: any, status: string) {
  try {
    await mesajDurumu(msg.id, status);
    msg.status = status;
    notify('Mesaj güncellendi.');
  } catch (e: any) {
    notify('Durum güncellenemedi: ' + (e.message || e), 'err');
  }
}

const resending = ref<string | null>(null);

/** CV sekmesindeki teşhis: ayar, içerik HTML'i ve dosya erişimi tek tek sınanır. */
const diagBusy = ref(false);
const diagItems = ref<{label: string; ok: boolean; detail: string}[]>([]);

async function runCvDiagnostics() {
  diagBusy.value = true;
  diagItems.value = [];
  const out: {label: string; ok: boolean; detail: string}[] = [];
  try {
    const ayarlar = await ayarlariGetir();
    const url: string = ayarlar?.cv?.url || '';
    out.push({
      label: 'Kayıtlı CV ayarı',
      ok: !!url,
      detail: url ? `${ayarlar?.cv?.mode} · ${url}` : 'site_settings içinde cv kaydı yok'
    });

    const secs = await bolumleriGetir();
    const stale = (secs || []).filter((r: any) => /assets\/Kaan_Ergun_CV\.pdf|drive\.google\.com/.test(r.body || ''));
    out.push({
      label: "İçerik HTML'indeki eski bağlantılar",
      ok: stale.length === 0,
      detail: stale.length ? `Eski bağlantı var: ${stale.map((r: any) => r.id).join(', ')}` : 'Temiz — tüm CV butonları güncel adresi kullanıyor'
    });

    const resolved = '/api/cv';
    try {
      const head = await fetch(resolved, {method: 'HEAD', cache: 'no-store'});
      out.push({
        label: 'CV dosyası erişimi',
        ok: head.ok,
        detail: `${head.status} ${resolved}`
      });
    } catch (e: any) {
      out.push({label: 'CV dosyası erişimi', ok: false, detail: e.message});
    }

    // Yayındaki dosyanın İÇERİĞİ: boyut + SHA-256 parmak izi.
    // Yeni CV "görünmüyor" dendiğinde ilk bakılacak kanıt burasıdır.
    const parmak = await cvFingerprint(url);
    out.push({
      label: 'Yayındaki PDF içeriği',
      ok: !!parmak,
      detail: parmak
        ? `${(parmak.size / 1024).toFixed(0)} kB · SHA-256 ${parmak.sha.slice(0, 16)}… · ${url.split('/').pop()}`
        : 'Dosya okunamadı — depolama erişimi ya da adres hatalı'
    });

    // Bucket'ta birden çok PDF varsa hangisinin yayında olduğu karışabilir.
    const dosyalar = await dosyalariGetir('cv');
    const adlar = (dosyalar || []).map((f: any) => f.name);
    const yayindakiAd = decodeURIComponent(url.split('/').pop() || '');
    out.push({
      label: 'Depodaki CV dosyaları',
      ok: !!(adlar.length && yayindakiAd && adlar.includes(yayindakiAd)),
      detail: adlar.length ? `${adlar.length} dosya: ${adlar.join(', ')}` : 'Bucket boş'
    });
  } catch (e: any) {
    out.push({label: 'Teşhis', ok: false, detail: e.message || 'Bilinmeyen hata'});
  } finally {
    diagItems.value = out;
    diagBusy.value = false;
  }
}
const testingMail = ref(false);
const mailTest = ref<any>(null);

/** Bildirim e-postası zincirini sınar ve FormSubmit'in yanıtını gösterir. */
async function testMail() {
  testingMail.value = true;
  mailTest.value = null;
  try {
    mailTest.value = await mailTestiCalistir();
  } catch (e: any) {
    mailTest.value = {ok: false, to: '', error: e?.message || String(e), hint: 'Sunucu yok (statik site).'};
  } finally {
    testingMail.value = false;
  }
}

/** Böyle bir mesaj için bildirim e-postasını yeniden dener. */
async function resendMail(msg: any) {
  resending.value = msg.id;
  try {
    const res = await resendMailiCalistir(msg);
    const ok = !!res.mailed;
    msg.mail_status = ok ? 'sent' : 'failed';
    msg.mail_error = res.error || null;
    notify(ok ? 'Bildirim e-postası gönderildi.' : 'Gönderilemedi: ' + (res.error || 'bilinmeyen hata'), ok ? 'ok' : 'err');
  } catch (e: any) {
    notify(e?.message || 'Gönderilemedi.', 'err');
  } finally {
    resending.value = null;
  }
}

async function deleteMessage(msg: any) {
  if (!confirm('Bu mesaj kalıcı olarak silinsin mi?')) return;
  try {
    await mesajSil(msg.id);
    messages.value = messages.value.filter((m) => m.id !== msg.id);
    notify('Mesaj silindi.');
  } catch (e: any) {
    notify('Mesaj silinemedi: ' + (e.message || e), 'err');
  }
}

/* ---------------- CV ---------------- */
async function pickCv(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  cvFile.value = null;
  uploadLog.value = '';
  if (!file) {
    uploadLog.value = 'Dosya seçilemedi (tarayıcı dosya almadı).';
    return;
  }
  // MIME bazen boş gelir; uzantıya da bakılır.
  const pdfMi = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!pdfMi) {
    uploadLog.value = `Reddedildi: "${file.name}" PDF değil (tür: ${file.type || 'bilinmiyor'}).`;
    notify('Yalnızca PDF yükleyebilirsiniz.', 'err');
    input.value = '';
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    uploadLog.value = `Reddedildi: dosya ${(file.size / 1024 / 1024).toFixed(1)} MB, sınır 10 MB.`;
    notify('Lütfen 10 MB altında bir PDF seçin.', 'err');
    input.value = '';
    return;
  }
  cvFile.value = file;
  cvName.value = file.name;
  // Dosyanın kendi değiştirilme tarihi: eski bir PDF seçildiyse hemen görünsün.
  const tarih = file.lastModified ? new Date(file.lastModified).toLocaleString('tr-TR') : 'bilinmiyor';
  uploadLog.value =
    `Seçildi: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB, dosya tarihi: ${tarih}) — "Yükle ve yayınla"ya basın.`;
  if (file.lastModified) {
    const gun = (Date.now() - file.lastModified) / 86400000;
    if (gun > 30) {
      uploadLog.value += `\nDikkat: bu dosya ${Math.round(gun)} gün önce değiştirilmiş. Güncel CV'yi seçtiğinizden emin olun.`;
    }
  }

  // Seçilen dosya yayındakiyle birebir aynı mı? (arka planda, sessizce)
  cvYayindakiIleAyni.value = false;
  const mevcutUrl = settings.value?.cv?.url || '';
  if (mevcutUrl) {
    const [a, b] = await Promise.all([
      cvFingerprint(mevcutUrl),
      cvFingerprint(URL.createObjectURL(file))
    ]);
    if (a && b && a.sha === b.sha) {
      cvYayindakiIleAyni.value = true;
      uploadLog.value += '\nBu dosya yayındaki CV ile AYNI içerikte — yükleme gereksiz.';
    }
  }
}

/**
 * Yayındaki PDF'in özetini (boyut + SHA-256) üretir.
 * Aynı isimli/aynı boyutlu dosyaların ayırt edilebilmesi için içerik parmak izi şart.
 */
async function cvFingerprint(url: string): Promise<{size: number; sha: string} | null> {
  if (!url) return null;
  const isBlob = url.startsWith('blob:');
  try {
    const res = await fetch(isBlob ? url : normalizeCvUrl(url), {cache: 'no-store'});
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    const sha = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return {size: buf.byteLength, sha};
  } catch {
    return null;
  } finally {
    if (isBlob) URL.revokeObjectURL(url);
  }
}

/** Depodaki CV dosyalarını listeler (boyut + tarih ile). */
async function loadCvFiles() {
  listeBusy.value = true;
  try {
    const dosyalar = await dosyalariGetir('cv');
    cvFiles.value = (dosyalar || [])
      .filter((f: any) => f.name && /\.pdf$/i.test(f.name))
      .map((f: any) => ({
        name: f.name,
        url: f.url,
        boyut: f.boyut || '—',
        tarih: f.tarih ? new Date(f.tarih).toLocaleString('tr-TR', {dateStyle: 'short', timeStyle: 'short'}) : '—'
      }));
  } catch (e: any) {
    notify('Dosya listesi alınamadı: ' + (e.message || e), 'err');
  } finally {
    listeBusy.value = false;
  }
}

/** Listedeki bir dosyayı tek tıkla yayına alır. */
async function yayinla(f: {name: string; url: string}) {
  busy.value = true;
  try {
    const cvSetting = {mode: 'file', name: f.name, url: f.url};
    await saveSetting('cv', cvSetting);
    settings.value = {...settings.value, cv: cvSetting};
    cvMode.value = 'file';
    cvUrl.value = f.url;
    cvName.value = f.name;
    notify(`${f.name} yayına alındı.`);
    await loadCvFiles();
  } catch (e: any) {
    notify('Yayınlanamadı: ' + (e.message || e), 'err');
  } finally {
    busy.value = false;
  }
}

/** Bir CV dosyasını depodan siler. Yayındaki dosya silinemez. */
async function silCv(f: {name: string}) {
  if (f.name === yayindakiAd.value) {
    notify('Yayındaki CV silinemez. Önce başka bir dosyayı yayınlayın.', 'err');
    return;
  }
  if (!confirm(`${f.name} silinsin mi?`)) return;
  busy.value = true;
  try {
    await dosyaKaldir('cv', f.name);
    notify('Dosya silindi.');
    await loadCvFiles();
  } catch (e: any) {
    notify('Silinemedi: ' + (e.message || e), 'err');
  } finally {
    busy.value = false;
  }
}

/** Harici bağlantı modunu kaydeder. */
async function saveCvLink() {
  if (!isAdmin.value) return;
  const raw = cvUrl.value.trim();
  if (!/^https?:\/\//.test(raw) || !isValidCvUrl(raw)) {
    notify('Geçerli bir https bağlantısı girin.', 'err');
    return;
  }
  busy.value = true;
  try {
    const url = normalizeCvUrl(raw);
    const cvSetting = {mode: 'link', url};
    await saveSetting('cv', cvSetting);
    settings.value = {...settings.value, cv: cvSetting};
    cvMode.value = 'link';
    cvUrl.value = url;
    notify('CV bağlantısı yayınlandı.');
  } catch (e: any) {
    notify('Kaydedilemedi: ' + (e.message || e), 'err');
  } finally {
    busy.value = false;
  }
}

async function uploadCv() {
  if (!cvFile.value) { notify('Önce bir PDF seçin.', 'err'); return; }
  busy.value = true;
  const adimlar: string[] = [];
  const ekle = (t: string) => {
    adimlar.push(t);
    uploadLog.value = adimlar.join(' → ');
  };
  try {
    // 1) Seçilen dosya yayındakiyle birebir aynı mı? (SHA-256 içerik parmak izi)
    const oncekiUrl = settings.value?.cv?.url || '';
    const [onceki, secilen] = await Promise.all([
      cvFingerprint(oncekiUrl),
      cvFingerprint(URL.createObjectURL(cvFile.value))
    ]);
    if (onceki && secilen) {
      ekle(`seçilen: ${(secilen.size / 1024).toFixed(0)} kB · ${secilen.sha.slice(0, 12)}`);
      ekle(`yayındaki: ${(onceki.size / 1024).toFixed(0)} kB · ${onceki.sha.slice(0, 12)}`);
      if (secilen.sha === onceki.sha) {
        throw new Error(
          'Seçtiğiniz PDF, şu an yayında olan CV ile BİREBİR AYNI (içerik parmak izi eşleşti). ' +
          'Lütfen güncel CV dosyasını seçtiğinizden emin olun.'
        );
      }
    }

    // 2) Oturum gerçekten geçerli mi?
    const bilgi = await aktifKullanici();
    if (!bilgi.profile) throw new Error('Oturum sona ermiş. Lütfen yeniden giriş yapın.');
    ekle(`oturum: ${bilgi.profile.email} (${bilgi.profile.role})`);

    // 3) Dosyayı yerel depoya yükle
    ekle(`yükleniyor: ${cvFile.value.name}`);
    const yuklenen = await dosyaYukle('cv', cvFile.value);
    ekle(`dosya kaydedildi: ${yuklenen.name}`);

    // 4) Ayarı yayınla
    const cvSetting = {mode: 'file', name: cvFile.value.name, url: yuklenen.url};
    await saveSetting('cv', cvSetting);
    ekle('ayar kaydedildi');

    // 5) Gerçekten yayına geçti mi? Adresi okuyup parmak izini doğrula.
    const dogrulanan = await cvFingerprint(yuklenen.url);
    if (!dogrulanan) {
      ekle('UYARI: yeni dosya adresi okunamadı');
    } else if (secilen && dogrulanan.sha === secilen.sha) {
      ekle(`yayındaki dosya doğrulandı: ${(dogrulanan.size / 1024).toFixed(0)} kB · ${dogrulanan.sha.slice(0, 12)}`);
    } else {
      ekle(`UYARI: yayındaki dosya farklı görünüyor (${dogrulanan.sha.slice(0, 12)})`);
    }

    // 6) İçerik HTML'indeki CV bağlantıları güncellenir
    for (const id of Object.keys(sections)) {
      const html = sections[id];
      if (typeof html !== 'string' || !html) continue;
      const updated = applyCvLink(html, '/api/cv');
      if (updated !== html) sections[id] = updated;
    }
    await saveSections({...sections});
    ekle('içerik güncellendi');

    settings.value = {...settings.value, cv: cvSetting};
    cvMode.value = 'file';
    cvUrl.value = yuklenen.url;
    cvName.value = cvSetting.name;
    cvFile.value = null;

    // 7) Eski CV dosyalarını temizle: depoda yalnızca güncel PDF kalsın.
    try {
      const liste = await dosyalariGetir('cv');
      const eski = (liste || [])
        .map((f: any) => f.name)
        .filter((n: string) => n && n !== yuklenen.name);
      let silinen = 0;
      for (const ad of eski) {
        try {
          await dosyaKaldir('cv', ad);
          silinen++;
        } catch {
          /* yayındaki silinemez — atla */
        }
      }
      if (silinen) ekle(`${silinen} eski dosya silindi`);
    } catch {
      ekle('eski dosya temizliği atlandı');
    }

    cvYayindakiIleAyni.value = false;
    await loadCvFiles();
    ekle('TAMAM');
    notify('CV yüklendi ve yayınlandı.');
  } catch (e: any) {
    const mesaj = e?.message || String(e);
    uploadLog.value = `${adimlar.join(' → ')} → HATA: ${mesaj}`;
    notify('CV yüklenemedi: ' + mesaj, 'err');
    console.error('[uploadCv]', e);
  } finally {
    busy.value = false;
  }
}

/* ---------------- medya ---------------- */
function pickMedia(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) { notify('Yalnızca görsel yükleyebilirsiniz.', 'err'); return; }
  if (file.size > 5 * 1024 * 1024) { notify('Görsel 5 MB’dan küçük olmalı.', 'err'); return; }
  uploadFile.value = file;
  uploadName.value = file.name;
}

async function uploadMedia() {
  if (!uploadFile.value) return;
  busy.value = true;
  try {
    await dosyaYukle('media', uploadFile.value);
    uploadFile.value = null;
    uploadName.value = '';
    await loadMedia();
    notify('Görsel yüklendi.');
  } catch (e: any) {
    notify('Yükleme başarısız: ' + (e.message || e), 'err');
  } finally {
    busy.value = false;
  }
}

async function copyUrl(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    notify('Bağlantı kopyalandı.');
  } catch { notify('Kopyalanamadı.', 'err'); }
}

async function removeMedia(file: any) {
  if (!confirm(`${file.name} silinsin mi?`)) return;
  try {
    await dosyaKaldir('media', file.name);
  } catch (e: any) {
    notify('Silinemedi: ' + (e.message || e), 'err');
    return;
  }
  await loadMedia();
  notify('Görsel silindi.');
}

/* ---------------- ayarlar ---------------- */
async function saveTheme(mode: 'dark' | 'light') {
  try {
    await saveSetting('theme', {mode});
    settings.value = {...settings.value, theme: {mode}};
    notify('Tema kaydedildi.');
  } catch { notify('Tema kaydedilemedi.', 'err'); }
}

function downloadMessages() {
  const rows = filteredMessages.value;
  if (!rows.length) return;
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['tarih', 'ad', 'e-posta', 'konu', 'mesaj', 'durum'];
  const csv = [head.join(',')]
    .concat(rows.map((m) => [m.created_at, m.name, m.email, m.subject, m.message, m.status].map(esc).join(',')))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csv], {type: 'text/csv;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'mesajlar.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleString('tr-TR', {dateStyle: 'medium', timeStyle: 'short'});
  } catch { return value; }
}

const statusLabels: Record<string, string> = {new: 'Yeni', read: 'Okundu', replied: 'Yanıtlandı', archived: 'Arşiv', all: 'Tümü'};
</script>

<template>
  <main class="panel-page">
    <header class="panel-hero">
      <p class="mono">QUANTUMLION SOFT / YÖNETİM</p>
      <h1>İçerik Yönetimi</h1>
      <div class="panel-meta">
        <span>Nuxt + SQLite · Güvenli oturum</span>
        <NuxtLink to="/">↗ Portfolyoya dön</NuxtLink>
      </div>
    </header>

    <!-- yükleniyor -->
    <div v-if="booting" class="panel-loading">
      <span class="spinner" aria-hidden="true"></span> Oturum kontrol ediliyor…
    </div>

    <!-- GİRİŞ -->
    <div v-else-if="!user" class="auth-wrap">
      <form class="login-card" @submit.prevent="authMode === 'login' ? login() : register()" novalidate>
        <!-- ikon + başlık -->
        <div class="login-head">
          <span class="login-icon">
            <i :class="authMode === 'login' ? 'ri-lock-2-line' : 'ri-user-star-line'" aria-hidden="true"></i>
          </span>
          <h2>{{ authMode === 'login' ? 'Yönetici girişi' : 'Site sahibi hesabı' }}</h2>
          <p class="muted">
            {{ authMode === 'login'
              ? 'Devam etmek için hesabınızla giriş yapın.'
              : 'İlk kayıt olan hesap site sahibi yetkisi alır.' }}
          </p>
        </div>

        <!-- sekmeler -->
        <div class="auth-switch" role="tablist" aria-label="Giriş veya kayıt">
          <button type="button" role="tab" :aria-selected="authMode === 'login'"
                  :class="{active: authMode === 'login'}" @click="authMode = 'login'; loginError = ''">
            <i class="ri-login-box-line" aria-hidden="true"></i> Giriş yap
          </button>
          <button type="button" role="tab" :aria-selected="authMode === 'register'"
                  :class="{active: authMode === 'register'}" @click="authMode = 'register'; loginError = ''">
            <i class="ri-user-add-line" aria-hidden="true"></i> İlk kurulum
          </button>
        </div>

        <!-- alanlar -->
        <div class="field">
          <label for="panel-email">E-posta</label>
          <div class="input-wrap">
            <i class="ri-mail-line" aria-hidden="true"></i>
            <input id="panel-email" v-model.trim="email" type="email" autocomplete="username"
                   required placeholder="ornek@mail.com" />
          </div>
        </div>

        <div class="field">
          <label for="panel-pass">Şifre</label>
          <div class="input-wrap">
            <i class="ri-lock-line" aria-hidden="true"></i>
            <input id="panel-pass" v-model="password" :type="sifreGorunur ? 'text' : 'password'"
                   :autocomplete="authMode === 'login' ? 'current-password' : 'new-password'"
                   required minlength="6" placeholder="En az 6 karakter" />
            <button type="button" class="peek" @click="sifreGorunur = !sifreGorunur"
                    :aria-label="sifreGorunur ? 'Şifreyi gizle' : 'Şifreyi göster'">
              <i :class="sifreGorunur ? 'ri-eye-off-line' : 'ri-eye-line'" aria-hidden="true"></i>
            </button>
          </div>
          <p v-if="authMode === 'register' && password && password.length < 6" class="field-hint err">
            Şifre en az 6 karakter olmalı.
          </p>
        </div>

        <p v-if="loginError" class="form-msg err" role="alert">
          <i class="ri-error-warning-line" aria-hidden="true"></i> {{ loginError }}
        </p>
        <p v-if="registerInfo" class="form-msg ok" role="status">
          <i class="ri-checkbox-circle-line" aria-hidden="true"></i> {{ registerInfo }}
        </p>

        <button class="btn btn-primary btn-block login-submit" :disabled="busy" type="submit">
          <i v-if="busy" class="ri-loader-4-line spin" aria-hidden="true"></i>
          <i v-else :class="authMode === 'login' ? 'ri-login-box-line' : 'ri-user-add-line'" aria-hidden="true"></i>
          {{ busy ? 'İşleniyor…' : (authMode === 'login' ? 'Giriş yap' : 'Hesabı oluştur') }}
        </button>

        <p class="login-foot">
          <template v-if="authMode === 'register'">
            İlk hesaptan sonra kayıt olanlar yalnızca görüntüleyici olur.
          </template>
          <template v-else>
            Hesabınız yok mu? <button type="button" class="inline-link" @click="authMode = 'register'; loginError = ''">İlk kurulum</button>
          </template>
        </p>
      </form>

      <p class="auth-note">
        <i class="ri-shield-check-line" aria-hidden="true"></i>
        Yerel SQLite oturumu · veriler bu sunucuda kalır
      </p>
    </div>

    <!-- yetkisiz -->
    <div v-else-if="!isAdmin" class="auth-wrap">
      <div class="login-card">
        <div class="login-head">
          <span class="login-icon warn">
            <i class="ri-shield-keyhole-line" aria-hidden="true"></i>
          </span>
          <h2>Yetkisiz hesap</h2>
          <p class="muted">
            <strong>{{ profile?.email || user.email }}</strong> hesabının içerik düzenleme yetkisi yok.
          </p>
        </div>

        <p v-if="sahipYok" class="form-msg ok" role="status">
          <i class="ri-information-line" aria-hidden="true"></i>
          Sitede henüz bir sahip hesabı yok. Bu hesabı sahip yapabilirsiniz.
        </p>
        <p v-else class="form-msg err">
          <i class="ri-lock-line" aria-hidden="true"></i>
          Sitenin bir sahibi var. Yetki için o hesapla giriş yapmalısınız.
        </p>

        <button v-if="sahipYok" class="btn btn-primary btn-block" :disabled="busy" @click="sahipYap">
          <i v-if="busy" class="ri-loader-4-line spin" aria-hidden="true"></i>
          <i v-else class="ri-vip-crown-line" aria-hidden="true"></i>
          {{ busy ? 'Yetki veriliyor…' : 'Bu hesabı site sahibi yap' }}
        </button>

        <p class="login-foot">
          <button type="button" class="inline-link" @click="logout">Çıkış yap</button>
        </p>
      </div>
    </div>

    <!-- PANEL -->
    <div v-else class="workspace">
      <div class="panel-bar">
        <div class="who">
          <span class="avatar-dot" aria-hidden="true"></span>
          <div>
            <strong>{{ profile?.display_name || user.email }}</strong>
            <small>{{ isOwner ? 'Site sahibi' : 'Yönetici' }}</small>
          </div>
        </div>
        <div class="bar-actions">
          <span v-if="tab === 'icerik' && kirliBolumler.length" class="dirty-pill">
            {{ kirliBolumler.length }} bölüm kaydedilmedi
          </span>
          <span v-else-if="tab === 'icerik' && kaydetZamani" class="saved-pill">
            <i class="ri-checkbox-circle-line" aria-hidden="true"></i> {{ kaydetZamani }} kaydedildi
          </span>
          <span v-else-if="dirty" class="dirty-pill">Kaydedilmemiş değişiklik</span>
          <button class="btn btn-primary" :disabled="busy" @click="saveAll">
            <i class="ri-save-3-line" aria-hidden="true"></i> {{ busy ? 'Kaydediliyor…' : 'Değişiklikleri kaydet' }}
          </button>
          <button class="btn btn-ghost" @click="logout">Çıkış</button>
        </div>
      </div>

      <nav class="tabs" aria-label="Panel bölümleri">
        <button v-for="t in TABS" :key="t" type="button" :class="{active: tab === t}" @click="tab = t">
          {{ TAB_LABELS[t] }}
          <em v-if="t === 'mesajlar' && newCount">{{ newCount }}</em>
        </button>
      </nav>

      <p v-if="toast.text" class="toast" :class="toast.kind" role="status">{{ toast.text }}</p>

      <!-- İÇERİK -->
      <section v-if="tab === 'icerik'" class="card editor-card">
        <!-- Bölüm seçici -->
        <div class="section-picker">
          <button v-for="id in SECTION_IDS" :key="id" type="button"
                  :class="{active: activeSection === id, kirli: (sections[id] ?? '') !== (bolumKayitli[id] ?? '')}"
                  @click="activeSection = id">
            {{ SECTION_LABELS[id] }}
            <span v-if="(sections[id] ?? '') !== (bolumKayitli[id] ?? '')" class="dot" aria-label="kaydedilmemiş"></span>
          </button>
        </div>

        <!-- Bölüm başlığı + durum -->
        <div class="editor-head">
          <div>
            <h2>{{ SECTION_LABELS[activeSection] }}</h2>
            <p class="muted small">{{ SECTION_HINTS[activeSection] }}</p>
          </div>
          <div class="editor-state">
            <span v-if="bolumKirli" class="state-pill dirty">
              <i class="ri-edit-circle-line" aria-hidden="true"></i> kaydedilmedi
            </span>
            <span v-else class="state-pill ok">
              <i class="ri-checkbox-circle-line" aria-hidden="true"></i> güncel
            </span>
          </div>
        </div>

        <!-- Araç çubuğu -->
        <div class="editor-tools">
          <div class="tools-group" role="group" aria-label="Biçimlendirme">
            <button type="button" class="tool" title="Kalın (Ctrl+B)" @click="sar('<strong>', '</strong>')"><strong>B</strong></button>
            <button type="button" class="tool" title="İtalik" @click="sar('<em>', '</em>')"><em>I</em></button>
            <button type="button" class="tool" title="Altı çizili" @click="sar('<u>', '</u>')"><u>U</u></button>
            <button type="button" class="tool" title="Vurgu" @click="sar('<mark>', '</mark>')"><mark>H</mark></button>
          </div>
          <div class="tools-group">
            <button type="button" class="tool" title="Bağlantı" @click="sar('<a href=&quot;https://&quot;>', '</a>')">
              <i class="ri-link" aria-hidden="true"></i>
            </button>
            <button type="button" class="tool" title="Paragraf" @click="ekle('\n<p>Metin…</p>\n')">P</button>
            <button type="button" class="tool" title="Alt başlık" @click="ekle('\n<h2>Başlık</h2>\n')">H2</button>
            <button type="button" class="tool" title="Liste" @click="ekle('\n<ul>\n  <li>Madde</li>\n</ul>\n')">
              <i class="ri-list-unordered" aria-hidden="true"></i>
            </button>
            <button type="button" class="tool" title="Satır sonu" @click="ekle('<br />')">↵</button>
          </div>
          <div class="tools-group tools-end">
            <button type="button" class="tool" :class="{active: editorMod === 'yaz'}" @click="editorMod = 'yaz'">
              <i class="ri-code-line" aria-hidden="true"></i> Kod
            </button>
            <button type="button" class="tool" :class="{active: editorMod === 'onizle'}" @click="editorMod = 'onizle'">
              <i class="ri-eye-line" aria-hidden="true"></i> Önizle
            </button>
            <button type="button" class="tool" title="Bölünmüş görünüm"
                    :class="{active: editorMod === 'bolunmus'}" @click="editorMod = 'bolunmus'">
              <i class="ri-split-cells-horizontal" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <!-- Şablonlar -->
        <details class="editor-templates">
          <summary><i class="ri-magic-line" aria-hidden="true"></i> Hazır bloklar ekle</summary>
          <div class="template-list">
            <button v-for="t in (SECTION_TEMPLATES[activeSection] || [])" :key="t.etiket"
                    type="button" class="chip" @click="sablonEkle(t.html)">+ {{ t.etiket }}</button>
          </div>
        </details>

        <!-- Editör / önizleme -->
        <div class="editor-body" :class="'mod-' + editorMod">
          <div v-show="editorMod !== 'onizle'" class="editor-pane">
            <div class="editor-bar">
              <span class="bar-label">HTML</span>
              <div class="bar-actions">
                <input v-model="editorArama" type="search" placeholder="Ara…" class="find-input" />
                <template v-if="editorArama">
                  <span class="find-count">{{ aramaSayisi }} eşleşme</span>
                  <input v-model="editorYeni" type="text" placeholder="şununla değiştir…" class="find-input" />
                  <button type="button" class="link-btn"
                          @click="bulDegistir(editorArama, editorYeni)">değiştir</button>
                </template>
                <button type="button" class="link-btn" @click="metniKopyala">metni kopyala</button>
                <button type="button" class="link-btn" @click="htmlKopyala">HTML kopyala</button>
                <button v-if="bolumKirli" type="button" class="link-btn danger" @click="geriAl">geri al</button>
              </div>
            </div>
            <textarea ref="editorRef" v-model="sections[activeSection]" rows="22" spellcheck="false"
                      @input="touch" class="editor-ta"
                      :aria-label="SECTION_LABELS[activeSection] + ' HTML içeriği'"></textarea>
            <div class="editor-foot">
              <span>{{ (sections[activeSection] || '').length }} karakter</span>
              <span>·</span>
              <span>{{ (sections[activeSection] || '').split('\n').length }} satır</span>
            </div>
          </div>

          <div v-show="editorMod !== 'yaz'" class="preview-pane">
            <div class="editor-bar">
              <span class="bar-label"><i class="ri-eye-line" aria-hidden="true"></i> Önizleme</span>
              <span class="muted small">site stilleriyle</span>
            </div>
            <div class="preview-surface">
              <div class="preview-inner" v-html="onizlemeHtml"></div>
              <p v-if="!(sections[activeSection] || '').trim()" class="empty">
                Bu bölüm boş — yedek içerik gösterilecek.
              </p>
            </div>
          </div>
        </div>

        <!-- HTML denetimi -->
        <ul v-if="htmlSorunlari.length" class="html-check">
          <li v-for="(sorun, i) in htmlSorunlari" :key="i" :class="sorun.tur">
            <i :class="sorun.tur === 'hata' ? 'ri-error-warning-line' : 'ri-alert-line'" aria-hidden="true"></i>
            {{ sorun.mesaj }}
          </li>
        </ul>
        <p v-else class="html-check ok">
          <i class="ri-shield-check-line" aria-hidden="true"></i>
          HTML yapısı sağlam — kapanmayan etiket ya da eksik adres yok.
        </p>

        <p class="editor-note">
          <i class="ri-information-line" aria-hidden="true"></i>
          Kaydettiğinde içerik SQLite veritabanına yazılır. Ana sayfa statik HTML
          olduğu için değişikliğin yayına girmesi yeniden derleme gerektirir.
        </p>
      </section>

      <!-- MESAJLAR -->
      <section v-else-if="tab === 'mesajlar'" class="card">
        <div class="row-between">
          <div class="chips-row">
            <button v-for="f in ['new','read','replied','archived','all']" :key="f" type="button"
                    class="chip" :class="{active: messageFilter === f}" @click="messageFilter = f">
              {{ statusLabels[f] }}
            </button>
          </div>
          <div class="chips-row">
            <button class="btn btn-ghost small-btn" :disabled="testingMail" @click="testMail">
              <i class="ri-mail-send-line" aria-hidden="true"></i>
              {{ testingMail ? 'Test ediliyor…' : 'Bildirim testi' }}
            </button>
            <button class="btn btn-ghost small-btn" @click="downloadMessages">
              <i class="ri-download-2-line" aria-hidden="true"></i> CSV indir
            </button>
          </div>
        </div>

        <p v-if="mailTest" class="mail-test" :class="mailTest.ok ? 'ok' : 'err'">
          <strong>Alıcı:</strong> {{ mailTest.to }}<br />
          <strong>Sonuç:</strong> {{ mailTest.ok ? 'FormSubmit isteği kabul edildi' : 'Gönderilemedi' }}
          <span v-if="mailTest.error"> — {{ mailTest.error }}</span>
          <br /><span class="muted small">{{ mailTest.hint }}</span>
        </p>

        <p v-if="!filteredMessages.length" class="empty">Bu filtrede mesaj yok.</p>

        <article v-for="m in filteredMessages" :key="m.id" class="message" :class="m.status">
          <header>
            <div>
              <strong>{{ m.name }}</strong>
              <a :href="'mailto:' + m.email">{{ m.email }}</a>
            </div>
            <div class="msg-meta">
              <span class="tag">{{ m.subject }}</span>
              <span class="mail-badge" :class="m.mail_status || 'unknown'"
                    :title="m.mail_error || (m.mail_status === 'sent' ? 'Bildirim e-postası gönderildi' : 'E-posta durumu bilinmiyor')">
                <i :class="m.mail_status === 'sent' ? 'ri-mail-check-line'
                          : m.mail_status === 'failed' ? 'ri-mail-close-line' : 'ri-mail-question-line'"
                   aria-hidden="true"></i>
                {{ m.mail_status === 'sent' ? 'mail gitti'
                   : m.mail_status === 'failed' ? 'mail gitmedi' : 'mail ?' }}
              </span>
              <time>{{ formatDate(m.created_at) }}</time>
            </div>
          </header>
          <p class="msg-body">{{ m.message }}</p>
          <footer>
            <button type="button" class="chip" @click="setMessageStatus(m, 'read')" :disabled="m.status === 'read'">Okundu</button>
            <button type="button" class="chip" @click="setMessageStatus(m, 'replied')" :disabled="m.status === 'replied'">Yanıtlandı</button>
            <button type="button" class="chip" @click="setMessageStatus(m, 'archived')" :disabled="m.status === 'archived'">Arşivle</button>
            <button v-if="m.mail_status !== 'sent'" type="button" class="chip" :disabled="resending === m.id"
                    @click="resendMail(m)">
              <i class="ri-send-plane-line" aria-hidden="true"></i>
              {{ resending === m.id ? 'Gönderiliyor…' : 'Maili tekrar gönder' }}
            </button>
            <button type="button" class="chip danger" @click="deleteMessage(m)">Sil</button>
          </footer>
        </article>
      </section>

      <!-- CV -->
      <section v-else-if="tab === 'cv'" class="cv-page">
        <!-- Yayındaki CV kartı -->
        <div class="cv-hero">
          <div class="cv-hero-main">
            <span class="cv-hero-label"><i class="ri-live-line" aria-hidden="true"></i> Yayındaki CV</span>
            <template v-if="settings?.cv?.url">
              <strong class="cv-hero-name">{{ yayindakiAd || 'CV dosyası' }}</strong>
              <a :href="normalizeCvUrl(settings.cv.url)" target="_blank" rel="noopener" class="cv-hero-link">
                Sitede göründüğü gibi aç <i class="ri-external-link-line" aria-hidden="true"></i>
              </a>
            </template>
            <strong v-else class="cv-hero-name">Henüz CV yayınlanmadı</strong>
          </div>
          <div class="cv-hero-actions">
            <a href="/api/cv" target="_blank" rel="noopener" class="btn btn-ghost small-btn">
              <i class="ri-open-in-new-line" aria-hidden="true"></i> /api/cv
            </a>
            <button type="button" class="btn btn-ghost small-btn" :disabled="listeBusy" @click="loadCvFiles">
              <i class="ri-refresh-line" :class="{'spin': listeBusy}" aria-hidden="true"></i> Yenile
            </button>
          </div>
        </div>

        <!-- Yükleme kartı -->
        <div class="cv-card">
          <h3><i class="ri-upload-cloud-2-line" aria-hidden="true"></i> Yeni CV yükle</h3>
          <label class="cv-drop" :class="{'has-file': !!cvFile}">
            <input type="file" accept="application/pdf,.pdf" @change="pickCv" />
            <i :class="cvFile ? 'ri-file-pdf-2-line' : 'ri-add-circle-line'" aria-hidden="true"></i>
            <span v-if="!cvFile">PDF seçmek için tıklayın</span>
            <span v-else>
              <strong>{{ cvFile.name }}</strong>
              <small>{{ (cvFile.size / 1024 / 1024).toFixed(2) }} MB</small>
            </span>
          </label>
          <p v-if="cvYayindakiIleAyni" class="cv-warn">
            <i class="ri-error-warning-line" aria-hidden="true"></i>
            Bu dosya yayındaki CV ile birebir aynı içerikte. Başka bir dosya seçin.
          </p>
          <button class="btn btn-primary" :disabled="busy || !cvFile || cvYayindakiIleAyni" @click="uploadCv">
            <i class="ri-upload-cloud-2-line" aria-hidden="true"></i>
            {{ busy ? 'Yükleniyor…' : 'Yükle ve yayınla' }}
          </button>
          <pre v-if="uploadLog" class="upload-log">{{ uploadLog }}</pre>
        </div>

        <!-- Dosya listesi -->
        <div class="cv-card">
          <div class="row-between">
            <h3><i class="ri-folder-open-line" aria-hidden="true"></i> Depodaki CV dosyaları</h3>
            <span class="cv-count">{{ cvFiles.length }} dosya</span>
          </div>
          <p v-if="listeBusy" class="muted small">Yükleniyor…</p>
          <p v-else-if="!cvFiles.length" class="empty">Depoda CV dosyası yok.</p>
          <ul v-else class="cv-files">
            <li v-for="f in cvFiles" :key="f.name" :class="{'is-live': f.name === yayindakiAd}">
              <div class="cv-file-main">
                <i class="ri-file-pdf-2-line" aria-hidden="true"></i>
                <div>
                  <strong>{{ f.name }}</strong>
                  <small>{{ f.boyut }} · {{ f.tarih }}<span v-if="f.name === yayindakiAd" class="live-tag">yayında</span></small>
                </div>
              </div>
              <div class="cv-file-actions">
                <a :href="f.url" target="_blank" rel="noopener" class="chip" title="Önizle">
                  <i class="ri-eye-line" aria-hidden="true"></i> Önizle
                </a>
                <button v-if="f.name !== yayindakiAd" type="button" class="chip" :disabled="busy"
                        @click="yayinla(f)">
                  <i class="ri-send-plane-line" aria-hidden="true"></i> Yayınla
                </button>
                <button type="button" class="chip danger" :disabled="busy" @click="silCv(f)">
                  <i class="ri-delete-bin-line" aria-hidden="true"></i> Sil
                </button>
              </div>
            </li>
          </ul>
        </div>

        <!-- Harici bağlantı -->
        <div class="cv-card">
          <h3><i class="ri-link" aria-hidden="true"></i> Harici bağlantı kullan</h3>
          <label>CV bağlantısı (https)
            <input v-model.trim="cvUrl" type="url" placeholder="https://…" @input="touch" />
          </label>
          <div v-if="cvUrl" class="cv-check" :class="{ok: cvLinkLooksValid}">
            <p v-if="!cvLinkLooksValid" class="err">
              <i class="ri-error-warning-line" aria-hidden="true"></i> Geçerli bir https bağlantısı girin.
            </p>
            <template v-else>
              <p class="muted small"><i class="ri-check-line" aria-hidden="true"></i> Ziyaretçinin indireceği adres:</p>
              <code class="cv-resolved">{{ cvPreviewUrl }}</code>
              <p class="muted small">
                Google Drive “Görüntüle” linkleri otomatik olarak doğrudan indirme linkine çevrilir.
              </p>
            </template>
          </div>
          <button class="btn btn-primary" :disabled="busy || !cvLinkLooksValid" @click="saveCvLink">
            <i class="ri-save-3-line" aria-hidden="true"></i> Bağlantıyı yayınla
          </button>
        </div>

        <!-- Teşhis -->
        <div class="cv-card">
          <h3><i class="ri-stethoscope-line" aria-hidden="true"></i> Kontrol</h3>
          <button type="button" class="btn btn-ghost small-btn" :disabled="diagBusy" @click="runCvDiagnostics">
            {{ diagBusy ? 'Kontrol ediliyor…' : 'CV zincirini denetle' }}
          </button>
          <ul v-if="diagItems.length" class="diag-list">
            <li v-for="d in diagItems" :key="d.label" :class="d.ok ? 'ok' : 'err'">
              <i :class="d.ok ? 'ri-checkbox-circle-line' : 'ri-close-circle-line'" aria-hidden="true"></i>
              <span><strong>{{ d.label }}</strong><br /><small>{{ d.detail }}</small></span>
            </li>
          </ul>
        </div>
      </section>

      <!-- MEDYA -->
      <section v-else-if="tab === 'medya'" class="card">
        <h2>Medya kütüphanesi</h2>
        <p class="muted small">Görseller sunucudaki yerel depoya yüklenir (.data/uploads/media) ve portfolyoda doğrudan kullanılabilir.</p>
        <div class="upload-row">
          <input type="file" accept="image/*" @change="pickMedia" />
          <button class="btn btn-primary" :disabled="busy || !uploadFile" @click="uploadMedia">
            <i class="ri-upload-2-line" aria-hidden="true"></i> Yükle
          </button>
        </div>
        <p v-if="uploadName" class="muted small">{{ uploadName }}</p>

        <div v-if="media.length" class="media-grid">
          <figure v-for="file in media" :key="file.name" class="media-item">
            <img :src="file.url" :alt="file.name" loading="lazy" />
            <figcaption>
              <span class="filename" :title="file.name">{{ file.name }}</span>
              <div class="media-actions">
                <button type="button" class="chip" @click="copyUrl(file.url)">Bağlantı</button>
                <button type="button" class="chip danger" @click="removeMedia(file)">Sil</button>
              </div>
            </figcaption>
          </figure>
        </div>
        <p v-else class="empty">Henüz yüklenmiş görsel yok.</p>
      </section>

      <!-- AYARLAR -->
      <section v-else class="card">
        <h2>Ayarlar</h2>
        <div class="setting-row">
          <div>
            <strong>Varsayılan tema</strong>
            <p class="muted small">Ziyaretçilerin ilk açılışta göreceği tema.</p>
          </div>
          <div class="chips-row">
            <button class="chip" :class="{active: settings?.theme?.mode !== 'light'}" @click="saveTheme('dark')">Koyu</button>
            <button class="chip" :class="{active: settings?.theme?.mode === 'light'}" @click="saveTheme('light')">Açık</button>
          </div>
        </div>
        <div class="setting-row">
          <div>
            <strong>Hesap</strong>
            <p class="muted small">{{ profile?.email }} · {{ isOwner ? 'Site sahibi' : 'Yönetici' }}</p>
          </div>
          <span class="tag">Yerel oturum</span>
        </div>
        <div class="setting-row">
          <div>
            <strong>Altyapı</strong>
            <p class="muted small">Nuxt SSR + SQLite + yerel dosya deposu. Tüm yazma işlemleri oturum ve rol kontrolünden geçer.</p>
          </div>
          <span class="tag">Oturum korumalı</span>
        </div>
      </section>
    </div>
  </main>
</template>
