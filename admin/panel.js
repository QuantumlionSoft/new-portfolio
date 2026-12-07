import {createApp, ref, reactive, computed, onMounted} from 'vue/dist/vue.esm-bundler.js';
import {supabase} from '../lib/supabase.js';
import {SECTION_IDS, SECTION_LABELS, getSections, saveSections, getSettings, saveSetting} from '../lib/content.js';
import {signIn, signOut, signUp, currentProfile, onAuthChange} from '../lib/auth.js';

const TABS = ['icerik', 'mesajlar', 'cv', 'medya', 'ayarlar'];
const TAB_LABELS = {
  icerik: 'İçerik',
  mesajlar: 'Mesajlar',
  cv: 'CV',
  medya: 'Medya',
  ayarlar: 'Ayarlar'
};

createApp({
  setup() {
    /* ---------------- durum ---------------- */
    const booting = ref(true);
    const user = ref(null);
    const profile = ref(null);
    const busy = ref(false);
    const toast = reactive({text: '', kind: ''});
    const email = ref('');
    const password = ref('');
    const loginError = ref('');
    const authMode = ref('login'); // 'login' | 'register'
    const registerInfo = ref('');

    const tab = ref('icerik');
    const sections = reactive({});
    const activeSection = ref('hakkimda');
    const dirty = ref(false);

    const messages = ref([]);
    const messageFilter = ref('new');
    const settings = ref({});
    const cvMode = ref('default');
    const cvUrl = ref('');
    const cvFile = ref(null);
    const cvName = ref('');
    const media = ref([]);
    const uploadName = ref('');
    const uploadFile = ref(null);

    let unsub = null;

    const isAdmin = computed(() => !!profile.value && ['owner', 'admin'].includes(profile.value.role));
    const isOwner = computed(() => profile.value?.role === 'owner');
    const newCount = computed(() => messages.value.filter((m) => m.status === 'new').length);
    const filteredMessages = computed(() => {
      if (messageFilter.value === 'all') return messages.value;
      return messages.value.filter((m) => m.status === messageFilter.value);
    });
    const activeBody = computed(() => sections[activeSection.value] ?? '');

    function notify(text, kind = 'ok') {
      toast.text = text;
      toast.kind = kind;
      setTimeout(() => { if (toast.text === text) toast.text = ''; }, 4500);
    }

    /* ---------------- oturum ---------------- */
    async function loadProfile() {
      profile.value = await currentProfile();
    }

    async function loadContent() {
      const rows = await getSections();
      SECTION_IDS.forEach((id) => { sections[id] = ''; });
      rows.forEach((row) => { if (SECTION_IDS.includes(row.id)) sections[row.id] = row.body; });
      settings.value = await getSettings();
      cvMode.value = settings.value?.cv?.mode || 'default';
      cvUrl.value = settings.value?.cv?.url || '';
      cvName.value = settings.value?.cv?.name || '';
      dirty.value = false;
    }

    async function loadMessages() {
      const {data, error} = await supabase
        .from('contact_messages')
        .select('*')
        .order('created_at', {ascending: false})
        .limit(200);
      if (!error) messages.value = data || [];
    }

    async function loadMedia() {
      const {data, error} = await supabase.storage.from('media').list('', {
        sortBy: {column: 'created_at', order: 'desc'},
        limit: 100
      });
      if (error) return;
      media.value = (data || []).map((file) => ({
        ...file,
        url: supabase.storage.from('media').getPublicUrl(file.name).data.publicUrl
      }));
    }

    async function enterPanel() {
      booting.value = true;
      try {
        await loadProfile();
        if (!isAdmin.value) return;
        await Promise.all([loadContent(), loadMessages(), loadMedia()]);
      } catch (e) {
        notify('Veriler yüklenemedi: ' + (e.message || e), 'err');
      } finally {
        booting.value = false;
      }
    }

    onMounted(() => {
      unsub = onAuthChange(async (u) => {
        user.value = u;
        if (!u) { profile.value = null; booting.value = false; return; }
        await enterPanel();
      });
      // İlk açılış
      supabase.auth.getSession().then(({data}) => {
        if (!data.session) { booting.value = false; user.value = null; }
        else { user.value = data.session.user; enterPanel(); }
      });
    });

    async function login() {
      loginError.value = '';
      if (!email.value || password.value.length < 6) {
        loginError.value = 'E-posta ve (en az 6 karakterlik) şifre gerekli.';
        return;
      }
      busy.value = true;
      try {
        await signIn(email.value, password.value);
        password.value = '';
        await enterPanel();
      } catch (e) {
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
        await signUp(email.value, password.value);
        registerInfo.value = 'Hesap oluşturuldu. Giriş yapılıyor…';
        try {
          await signIn(email.value, password.value);
          password.value = '';
          await enterPanel();
        } catch (e) {
          authMode.value = 'login';
          loginError.value = 'Hesap oluşturuldu, şimdi giriş yapın.';
        }
      } catch (e) {
        loginError.value = e.message;
      } finally {
        busy.value = false;
      }
    }

    async function logout() {
      if (dirty.value && !confirm('Kaydedilmemiş değişiklikler var. Yine de çıkılsın mı?')) return;
      await signOut();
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
        await saveSections({...sections});
        const cvSetting = cvMode.value === 'link'
          ? {mode: 'link', url: cvUrl.value.trim()}
          : cvMode.value === 'file'
            ? {mode: 'file', name: cvName.value, url: settings.value?.cv?.url || ''}
            : {mode: 'default'};
        if (cvMode.value === 'link' && !/^https:\/\//.test(cvSetting.url)) {
          throw new Error('CV bağlantısı https:// ile başlamalı.');
        }
        await saveSetting('cv', cvSetting);
        settings.value = {...settings.value, cv: cvSetting};
        dirty.value = false;
        notify('Değişiklikler yayınlandı.');
      } catch (e) {
        notify(e.message || 'Kaydedilemedi.', 'err');
      } finally {
        busy.value = false;
      }
    }

    /* ---------------- mesajlar ---------------- */
    async function setMessageStatus(msg, status) {
      const {error} = await supabase.from('contact_messages').update({status}).eq('id', msg.id);
      if (error) { notify('Durum güncellenemedi.', 'err'); return; }
      msg.status = status;
      notify('Mesaj güncellendi.');
    }

    async function deleteMessage(msg) {
      if (!confirm('Bu mesaj kalıcı olarak silinsin mi?')) return;
      const {error} = await supabase.from('contact_messages').delete().eq('id', msg.id);
      if (error) { notify('Mesaj silinemedi.', 'err'); return; }
      messages.value = messages.value.filter((m) => m.id !== msg.id);
      notify('Mesaj silindi.');
    }

    /* ---------------- CV ---------------- */
    function pickCv(event) {
      const file = event.target.files?.[0];
      cvFile.value = null;
      if (!file) return;
      if (file.type !== 'application/pdf' || file.size > 10 * 1024 * 1024) {
        notify('Lütfen 10 MB altında bir PDF seçin.', 'err');
        event.target.value = '';
        return;
      }
      cvFile.value = file;
      cvName.value = file.name;
    }

    async function uploadCv() {
      if (!cvFile.value) { notify('Önce bir PDF seçin.', 'err'); return; }
      busy.value = true;
      try {
        const path = `Kaan_Ergun_CV_${Date.now()}.pdf`;
        const {error} = await supabase.storage.from('cv').upload(path, cvFile.value, {
          contentType: 'application/pdf',
          cacheControl: '3600',
          upsert: false
        });
        if (error) throw error;
        const {data} = supabase.storage.from('cv').getPublicUrl(path);
        const cvSetting = {mode: 'file', name: cvFile.value.name, url: data.publicUrl};
        await saveSetting('cv', cvSetting);
        settings.value = {...settings.value, cv: cvSetting};
        cvMode.value = 'file';
        cvUrl.value = data.publicUrl;
        cvFile.value = null;
        notify('CV yüklendi ve yayınlandı.');
      } catch (e) {
        notify('CV yüklenemedi: ' + (e.message || e), 'err');
      } finally {
        busy.value = false;
      }
    }

    /* ---------------- medya ---------------- */
    function pickMedia(event) {
      const file = event.target.files?.[0];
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
        const safe = uploadFile.value.name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
        const {error} = await supabase.storage.from('media').upload(safe, uploadFile.value, {
          cacheControl: '31536000',
          upsert: true
        });
        if (error) throw error;
        uploadFile.value = null;
        uploadName.value = '';
        await loadMedia();
        notify('Görsel yüklendi.');
      } catch (e) {
        notify('Yükleme başarısız: ' + (e.message || e), 'err');
      } finally {
        busy.value = false;
      }
    }

    async function copyUrl(url) {
      try {
        await navigator.clipboard.writeText(url);
        notify('Bağlantı kopyalandı.');
      } catch { notify('Kopyalanamadı.', 'err'); }
    }

    async function removeMedia(file) {
      if (!confirm(`${file.name} silinsin mi?`)) return;
      const {error} = await supabase.storage.from('media').remove([file.name]);
      if (error) { notify('Silinemedi.', 'err'); return; }
      await loadMedia();
      notify('Görsel silindi.');
    }

    /* ---------------- ayarlar / analytics ---------------- */
    async function saveTheme(mode) {
      try {
        await saveSetting('theme', {mode});
        settings.value = {...settings.value, theme: {mode}};
        notify('Tema kaydedildi.');
      } catch (e) { notify('Tema kaydedilemedi.', 'err'); }
    }

    function downloadMessages() {
      const rows = filteredMessages.value;
      if (!rows.length) return;
      const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const head = ['tarih', 'ad', 'e-posta', 'konu', 'mesaj', 'durum'];
      const csv = [head.join(',')]
        .concat(rows.map((m) => [m.created_at, m.name, m.email, m.subject, m.message, m.status].map(escape).join(',')))
        .join('\n');
      const blob = new Blob(['\uFEFF' + csv], {type: 'text/csv;charset=utf-8'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mesajlar.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    }

    function formatDate(value) {
      try {
        return new Date(value).toLocaleString('tr-TR', {dateStyle: 'medium', timeStyle: 'short'});
      } catch { return value; }
    }

    return {
      // durum
      booting, user, profile, busy, toast, email, password, loginError,
      tab, tabs: TABS, tabLabels: TAB_LABELS, sections, activeSection, activeBody, dirty,
      messages, messageFilter, filteredMessages, newCount, settings,
      cvMode, cvUrl, cvName, cvFile, media, uploadName, uploadFile,
      isAdmin, isOwner, sectionLabels: SECTION_LABELS, sectionIds: SECTION_IDS,
      // işlemler
      login, register, logout, authMode, registerInfo, touch, saveAll, setMessageStatus, deleteMessage,
      pickCv, uploadCv, pickMedia, uploadMedia, copyUrl, removeMedia,
      saveTheme, downloadMessages, formatDate
    };
  },

  template: `
  <!-- ---------------------------------------------------------------- -->
  <div v-if="booting" class="panel-loading">
    <span class="spinner" aria-hidden="true"></span> Oturum kontrol ediliyor…
  </div>

  <!-- GİRİŞ -->
  <form v-else-if="!user" class="login-card" @submit.prevent="authMode === 'login' ? login() : register()" novalidate>
    <div class="auth-switch" role="tablist" aria-label="Giriş veya kayıt">
      <button type="button" :class="{active: authMode === 'login'}" @click="authMode = 'login'; loginError = ''">Giriş yap</button>
      <button type="button" :class="{active: authMode === 'register'}" @click="authMode = 'register'; loginError = ''">İlk kurulum</button>
    </div>

    <h2>{{ authMode === 'login' ? 'Yönetici girişi' : 'Site sahibi hesabı' }}</h2>
    <p class="muted">
      {{ authMode === 'login'
        ? 'Supabase hesabınızla giriş yapın. Anahtar kodu gerekmez.'
        : 'İlk kayıt olan hesap otomatik olarak site sahibi yetkisi alır.' }}
    </p>

    <label>E-posta
      <input v-model.trim="email" type="email" autocomplete="username" required placeholder="ornek@mail.com" />
    </label>
    <label>Şifre
      <input v-model="password" type="password" :autocomplete="authMode === 'login' ? 'current-password' : 'new-password'" required minlength="6" placeholder="••••••••" />
    </label>

    <p v-if="loginError" class="err" role="alert">{{ loginError }}</p>
    <p v-if="registerInfo" class="ok-note" role="status">{{ registerInfo }}</p>

    <button class="btn btn-primary btn-block" :disabled="busy" type="submit">
      <i :class="authMode === 'login' ? 'ri-login-box-line' : 'ri-user-add-line'" aria-hidden="true"></i>
      {{ busy ? 'İşleniyor…' : (authMode === 'login' ? 'Giriş yap' : 'Hesabı oluştur') }}
    </button>
    <p class="muted small" v-if="authMode === 'register'">
      Kayıt açıktır. İlk hesaptan sonra başka biri kayıt olursa yalnızca görüntüleyici olur ve panele erişemez.
    </p>
    <p class="muted small" v-else>Hesabınız yoksa “İlk kurulum” sekmesinden oluşturabilirsiniz.</p>
  </form>

  <!-- GİRİŞLİ AMA YETKİSİZ -->
  <div v-else-if="!isAdmin" class="login-card">
    <h2>Yetkisiz hesap</h2>
    <p>{{ profile?.email || user.email }} hesabının içerik düzenleme yetkisi yok.</p>
    <p class="muted small">Site sahibi bu hesabın rolünü “admin” yapmalı.</p>
    <button class="btn btn-ghost btn-block" @click="logout">Çıkış yap</button>
  </div>

  <!-- PANEL -->
  <div v-else class="workspace">
    <div class="panel-bar">
      <div class="who">
        <span class="avatar-dot" aria-hidden="true"></span>
        <div><strong>{{ profile?.display_name || user.email }}</strong><small>{{ isOwner ? 'Site sahibi' : 'Yönetici' }}</small></div>
      </div>
      <div class="bar-actions">
        <span v-if="dirty" class="dirty-pill">Kaydedilmemiş değişiklik</span>
        <button class="btn btn-primary" :disabled="busy" @click="saveAll">
          <i class="ri-save-3-line" aria-hidden="true"></i> {{ busy ? 'Kaydediliyor…' : 'Değişiklikleri kaydet' }}
        </button>
        <button class="btn btn-ghost" @click="logout">Çıkış</button>
      </div>
    </div>

    <nav class="tabs" aria-label="Panel bölümleri">
      <button v-for="t in tabs" :key="t" type="button" :class="{active: tab === t}" @click="tab = t">
        {{ tabLabels[t] }}
        <em v-if="t === 'mesajlar' && newCount">{{ newCount }}</em>
      </button>
    </nav>

    <p v-if="toast.text" class="toast" :class="toast.kind" role="status">{{ toast.text }}</p>

    <!-- İÇERİK -->
    <section v-if="tab === 'icerik'" class="card">
      <div class="section-picker">
        <button v-for="id in sectionIds" :key="id" type="button"
                :class="{active: activeSection === id}" @click="activeSection = id">
          {{ sectionLabels[id] }}
        </button>
      </div>
      <label class="editor-label">
        <span>HTML içerik · {{ sectionLabels[activeSection] }}</span>
        <textarea v-model="sections[activeSection]" rows="20" spellcheck="false"
                  @input="touch" :aria-label="sectionLabels[activeSection] + ' içeriği'"></textarea>
      </label>
      <p class="muted small">
        İçerik HTML olarak saklanır ve sunucu tarafında temizlenir. Kaydettikten sonra
        portfolyoyu yenileyerek sonucu görebilirsiniz.
      </p>
    </section>

    <!-- MESAJLAR -->
    <section v-else-if="tab === 'mesajlar'" class="card">
      <div class="row-between">
        <div class="chips-row">
          <button v-for="f in ['new','read','replied','archived','all']" :key="f" type="button"
                  class="chip" :class="{active: messageFilter === f}" @click="messageFilter = f">
            {{ {new:'Yeni',read:'Okundu',replied:'Yanıtlandı',archived:'Arşiv',all:'Tümü'}[f] }}
          </button>
        </div>
        <button class="btn btn-ghost small-btn" @click="downloadMessages">
          <i class="ri-download-2-line" aria-hidden="true"></i> CSV indir
        </button>
      </div>

      <p v-if="!filteredMessages.length" class="empty">Bu filtrede mesaj yok.</p>

      <article v-for="m in filteredMessages" :key="m.id" class="message" :class="m.status">
        <header>
          <div>
            <strong>{{ m.name }}</strong>
            <a :href="'mailto:' + m.email">{{ m.email }}</a>
          </div>
          <div class="msg-meta">
            <span class="tag">{{ m.subject }}</span>
            <time>{{ formatDate(m.created_at) }}</time>
          </div>
        </header>
        <p class="msg-body">{{ m.message }}</p>
        <footer>
          <button type="button" class="chip" @click="setMessageStatus(m, 'read')" :disabled="m.status === 'read'">Okundu</button>
          <button type="button" class="chip" @click="setMessageStatus(m, 'replied')" :disabled="m.status === 'replied'">Yanıtlandı</button>
          <button type="button" class="chip" @click="setMessageStatus(m, 'archived')" :disabled="m.status === 'archived'">Arşivle</button>
          <button type="button" class="chip danger" @click="deleteMessage(m)">Sil</button>
        </footer>
      </article>
    </section>

    <!-- CV -->
    <section v-else-if="tab === 'cv'" class="card">
      <h2>CV yönetimi</h2>
      <label>Kaynak
        <select v-model="cvMode" @change="touch">
          <option value="default">Varsayılan PDF (depodaki dosya)</option>
          <option value="file">Supabase’e PDF yükle</option>
          <option value="link">Harici bağlantı kullan</option>
        </select>
      </label>

      <template v-if="cvMode === 'file'">
        <label>PDF dosyası (en fazla 10 MB)
          <input type="file" accept="application/pdf,.pdf" @change="pickCv" />
        </label>
        <p v-if="cvFile || cvName" class="muted">{{ cvFile?.name || cvName }}</p>
        <button class="btn btn-primary" :disabled="busy || !cvFile" @click="uploadCv">
          <i class="ri-upload-cloud-2-line" aria-hidden="true"></i> Yükle ve yayınla
        </button>
      </template>

      <template v-if="cvMode === 'link'">
        <label>CV bağlantısı (https)
          <input v-model.trim="cvUrl" type="url" placeholder="https://…" @input="touch" />
        </label>
      </template>

      <p v-if="settings?.cv?.url" class="muted small">
        Yayındaki CV: <a :href="settings.cv.url" target="_blank" rel="noopener">bağlantıyı aç</a>
      </p>
    </section>

    <!-- MEDYA -->
    <section v-else-if="tab === 'medya'" class="card">
      <h2>Medya kütüphanesi</h2>
      <p class="muted small">Görseller Supabase Storage’a yüklenir ve doğrudan portfolyoda kullanılabilir.</p>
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
        <span class="tag">Supabase Auth</span>
      </div>
      <div class="setting-row">
        <div>
          <strong>Altyapı</strong>
          <p class="muted small">İçerik, mesajlar ve medya Supabase üzerinde saklanır.</p>
        </div>
        <span class="tag">RLS korumalı</span>
      </div>
    </section>
  </div>`
}).mount('#admin-app');
