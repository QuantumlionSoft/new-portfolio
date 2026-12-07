import {sendMessage} from './lib/contact.js';

const THEME_KEY = 'ke-theme';

/** Bölümleri uzak içerikle değiştirir ve etkileşimleri yeniden bağlar. */
export function applyRemoteContent(sections, settings) {
  for (const section of sections) {
    const target = document.getElementById(section.id);
    if (!target || typeof section.body !== 'string') continue;
    target.innerHTML = section.body;
    // Yeni HTML'deki animasyon sınıfları görünür başlasın (gözlemci yoksa).
    if (section.id === 'hakkimda') {
      target.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
    }
    if (section.id === 'beceriler') {
      target.querySelectorAll('.lang-card').forEach((el) => el.classList.add('in'));
    }
  }
  // Uzaktan gelen HTML'de #typed yeniden oluştu; yazı efekti yeni düğüme bağlanır.
  bindTyped();
  bindFilters();
  bindContactForm();
  bindReveal();
  // Supabase'den gelen temayı uygula (varsa)
  const mode = settings?.theme?.mode;
  if (mode === 'dark' || mode === 'light') applyTheme(mode, false);
}

export function initPortfolio() {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  initTheme();
  initMenu();
  initScrollSpy();
  bindReveal();
  bindTyped();
  bindFilters();
  bindContactForm();
}

/* ---------------- Tema ---------------- */
export function applyTheme(t, persist = true) {
  const root = document.documentElement;
  root.dataset.theme = t;
  const themeBtn = document.getElementById('themeBtn');
  if (themeBtn) {
    const label = t === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç';
    themeBtn.innerHTML = t === 'dark' ? '<i class="ri-sun-line" aria-hidden="true"></i>' : '<i class="ri-moon-line" aria-hidden="true"></i>';
    themeBtn.setAttribute('aria-label', label);
    themeBtn.title = label;
  }
  if (persist) {
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* özel mod */ }
  }
}

function initTheme() {
  const root = document.documentElement;
  const themeBtn = document.getElementById('themeBtn');
  if (!themeBtn) return;
  let saved = 'dark';
  try { saved = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) { /* özel mod */ }
  applyTheme(saved, false);
  themeBtn.addEventListener('click', () => {
    applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

/* ---------------- Mobil menü ---------------- */
function initMenu() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const menuBtn = document.getElementById('menuBtn');
  const desktop = document.getElementById('desktopMenu');
  if (!sidebar || !overlay || !menuBtn) return;

  const toggleMenu = (open) => {
    sidebar.classList.toggle('open', open);
    overlay.classList.toggle('show', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
    menuBtn.innerHTML = open ? '<i class="ri-close-line" aria-hidden="true"></i>' : '<i class="ri-menu-3-line" aria-hidden="true"></i>';
  };
  menuBtn.addEventListener('click', () => toggleMenu(!sidebar.classList.contains('open')));
  overlay.addEventListener('click', () => toggleMenu(false));
  document.querySelectorAll('.nav a').forEach((a) => a.addEventListener('click', () => toggleMenu(false)));

  if (desktop) {
    desktop.addEventListener('click', () => {
      const closed = document.body.classList.toggle('sidebar-closed');
      desktop.setAttribute('aria-expanded', String(!closed));
      const label = closed ? 'Sol menüyü aç' : 'Sol menüyü daralt';
      desktop.setAttribute('aria-label', label);
      desktop.title = label;
    });
  }
}

/* ---------------- Scroll spy ---------------- */
function initScrollSpy() {
  const links = [...document.querySelectorAll('.nav a')];
  if (!links.length) return;
  const sections = links.map((l) => document.querySelector(l.getAttribute('href'))).filter(Boolean);
  if (!sections.length) return;

  const spy = () => {
    const y = window.scrollY + window.innerHeight * 0.35;
    let idx = 0;
    sections.forEach((s, i) => { if (s.offsetTop <= y) idx = i; });
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) idx = sections.length - 1;
    links.forEach((l, i) => l.classList.toggle('active', i === idx));
  };
  window.addEventListener('scroll', spy, {passive: true});
  spy();
}

/* ---------------- Görünürlük animasyonu ---------------- */
let observer = null;
function bindReveal() {
  const elements = [...document.querySelectorAll('.reveal:not(.in)')];
  if (!elements.length) return;
  if (!('IntersectionObserver' in window)) {
    elements.forEach((el) => el.classList.add('in'));
    return;
  }
  if (!observer) {
    observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('in'); observer.unobserve(e.target); }
      });
    }, {threshold: 0.12});
  }
  elements.forEach((el) => observer.observe(el));
}

/* ---------------- Yazı efekti ---------------- */
function bindTyped() {
  const typed = document.getElementById('typed');
  if (!typed || typed.dataset.typedBound) return;
  typed.dataset.typedBound = '1';
  const roles = [typed.textContent.trim() || 'Full Stack Developer'];
  let r = 0, c = roles[0].length, del = true;
  const tick = () => {
    const word = roles[r];
    if (!typed.isConnected) return; // içerik yenilendiyse eski döngü dursun
    typed.textContent = word.slice(0, c);
    let delay = del ? 40 : 75;
    if (del) { c--; if (c < 0) { del = false; r = (r + 1) % roles.length; c = 0; delay = 300; } }
    else { c++; if (c > roles[r].length) { del = true; c = roles[r].length; delay = 1900; } }
    setTimeout(tick, delay);
  };
  setTimeout(tick, 2200);
}

/* ---------------- Proje filtresi ---------------- */
function bindFilters() {
  const filters = document.getElementById('filters');
  const grid = document.getElementById('projectGrid');
  if (!filters || !grid || filters.dataset.bound) return;
  filters.dataset.bound = '1';
  filters.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    filters.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    const f = b.dataset.filter;
    grid.querySelectorAll('.project').forEach((p) => {
      const show = f === 'all' || (p.dataset.cat || '').split(' ').includes(f);
      p.classList.toggle('hide', !show);
      if (show) p.classList.add('in');
    });
  }));
}

/* ---------------- İletişim formu -> Supabase ---------------- */
function bindContactForm() {
  const form = document.getElementById('contactForm');
  if (!form || form.dataset.bound) return;
  form.dataset.bound = '1';
  const note = form.querySelector('.form-note') || document.getElementById('formNote');
  const button = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const original = button ? button.innerHTML : '';
    if (button) { button.disabled = true; button.innerHTML = '<i class="ri-loader-4-line" aria-hidden="true"></i> Gönderiliyor…'; }
    if (note) note.textContent = '';
    try {
      await sendMessage({
        name: data.get('name'),
        email: data.get('email'),
        subject: data.get('subject'),
        message: data.get('message')
      });
      if (note) note.textContent = 'Mesajınız iletildi. En kısa sürede dönüş yapacağım.';
      form.reset();
    } catch (err) {
      if (note) note.textContent = err.message || 'Mesaj gönderilemedi.';
    } finally {
      if (button) { button.disabled = false; button.innerHTML = original; }
    }
  });
}
