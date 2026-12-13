// Tarayıcı tarafı etkileşimler: tema, menü, scroll spy, filtre, form
const THEME_KEY = 'ke-theme';

export function initPortfolio({contactEndpoint = '/api/contact', cvUrl = ''} = {}) {
  const $ = (s: string, c: ParentNode = document) => c.querySelector(s) as HTMLElement | null;
  const $$ = (s: string, c: ParentNode = document) => [...c.querySelectorAll(s)] as HTMLElement[];

  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  initTheme();
  initMenu();
  initScrollSpy();
  bindReveal();
  bindTyped();
  bindFilters();
  bindContactForm(contactEndpoint);
}

/* ---------------- tema ---------------- */
function applyTheme(t: 'dark' | 'light', persist = true) {
  document.documentElement.dataset.theme = t;
  const btn = document.getElementById('themeBtn');
  if (btn) {
    const label = t === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç';
    btn.innerHTML =
      t === 'dark'
        ? '<i class="ri-sun-line" aria-hidden="true"></i>'
        : '<i class="ri-moon-line" aria-hidden="true"></i>';
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {}
  }
}

function initTheme() {
  const btn = document.getElementById('themeBtn');
  let saved = 'dark';
  try {
    saved = localStorage.getItem(THEME_KEY) || document.documentElement.dataset.theme || 'dark';
  } catch {}
  applyTheme(saved === 'light' ? 'light' : 'dark', false);
  btn?.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

/* ---------------- mobil menü ---------------- */
function initMenu() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const menuBtn = document.getElementById('menuBtn');
  const desktop = document.getElementById('desktopMenu');
  if (!sidebar || !overlay || !menuBtn) return;

  const toggle = (open: boolean) => {
    sidebar.classList.toggle('open', open);
    overlay.classList.toggle('show', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
    menuBtn.innerHTML = open
      ? '<i class="ri-close-line" aria-hidden="true"></i>'
      : '<i class="ri-menu-3-line" aria-hidden="true"></i>';
  };
  menuBtn.addEventListener('click', () => toggle(!sidebar.classList.contains('open')));
  overlay.addEventListener('click', () => toggle(false));
  document.querySelectorAll('.nav a').forEach((a) => a.addEventListener('click', () => toggle(false)));

  desktop?.addEventListener('click', () => {
    const closed = document.body.classList.toggle('sidebar-closed');
    desktop.setAttribute('aria-expanded', String(!closed));
    const label = closed ? 'Sol menüyü aç' : 'Sol menüyü daralt';
    desktop.setAttribute('aria-label', label);
    desktop.title = label;
  });
}

/* ---------------- scroll spy ---------------- */
function initScrollSpy() {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.nav a')];
  if (!links.length) return;
  const sections = links
    .map((l) => document.querySelector(l.getAttribute('href') || ''))
    .filter(Boolean) as HTMLElement[];
  if (!sections.length) return;

  const spy = () => {
    const y = window.scrollY + window.innerHeight * 0.35;
    let idx = 0;
    sections.forEach((s, i) => {
      if (s.offsetTop <= y) idx = i;
    });
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) idx = sections.length - 1;
    links.forEach((l, i) => l.classList.toggle('active', i === idx));
  };
  window.addEventListener('scroll', spy, {passive: true});
  spy();
}

/* ---------------- görünürlük animasyonu ---------------- */
let observer: IntersectionObserver | null = null;
function bindReveal() {
  const elements = [...document.querySelectorAll<HTMLElement>('.reveal:not(.in)')];
  if (!elements.length) return;
  if (!('IntersectionObserver' in window)) {
    elements.forEach((el) => el.classList.add('in'));
    return;
  }
  observer ??= new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          observer!.unobserve(e.target);
        }
      });
    },
    {threshold: 0.12}
  );
  elements.forEach((el) => observer!.observe(el));
}

/* ---------------- yazı efekti ---------------- */
function bindTyped() {
  const typed = document.getElementById('typed');
  if (!typed || typed.dataset.typedBound) return;
  typed.dataset.typedBound = '1';
  const roles = [typed.textContent?.trim() || 'Full Stack Developer'];
  let r = 0, c = roles[0].length, del = true;
  const tick = () => {
    const word = roles[r];
    if (!typed.isConnected) return;
    typed.textContent = word.slice(0, c);
    let delay = del ? 40 : 75;
    if (del) {
      c--;
      if (c < 0) { del = false; r = (r + 1) % roles.length; c = 0; delay = 300; }
    } else {
      c++;
      if (c > roles[r].length) { del = true; c = roles[r].length; delay = 1900; }
    }
    setTimeout(tick, delay);
  };
  setTimeout(tick, 2200);
}

/* ---------------- proje filtresi ---------------- */
function bindFilters() {
  const filters = document.getElementById('filters');
  const grid = document.getElementById('projectGrid');
  if (!filters || !grid || filters.dataset.bound) return;
  filters.dataset.bound = '1';
  filters.querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => {
      filters.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      const f = (b as HTMLElement).dataset.filter;
      grid.querySelectorAll<HTMLElement>('.project').forEach((p) => {
        const show = f === 'all' || (p.dataset.cat || '').split(' ').includes(f || '');
        p.classList.toggle('hide', !show);
        if (show) p.classList.add('in');
      });
    })
  );
}

/* ---------------- iletişim formu ---------------- */
function bindContactForm(endpoint: string) {
  const form = document.getElementById('contactForm') as HTMLFormElement | null;
  if (!form || form.dataset.bound) return;
  form.dataset.bound = '1';
  const note = form.querySelector<HTMLElement>('.form-note') || document.getElementById('formNote');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');

  // Sunucu uç noktası varsa form oraya gönderilir (mesaj SQLite'a yazılır ve
  // e-posta bildirimi dener). Uç nokta yoksa mailto ile e-posta istemcisi açılır.
  const epostaIleGonder = !endpoint;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const name = String(fd.get('name') || '');
    const email = String(fd.get('email') || '');
    const subject = String(fd.get('subject') || '');
    const message = String(fd.get('message') || '');

    if (!message.trim()) {
      if (note) note.textContent = 'Lütfen bir mesaj yazın.';
      return;
    }

    if (epostaIleGonder) {
      const baslik = encodeURIComponent(subject || `Portfolyo iletişim — ${name}`);
      const govde = encodeURIComponent(
        `${message}\n\n—\n${name}\n${email}`
      );
      // E-posta istemcisini aç; ziyaretçi kendi adresinden gönderir.
      window.location.href = `mailto:kaanergun78@gmail.com?subject=${baslik}&body=${govde}`;
      if (note) {
        note.textContent = 'E-posta uygulamanız açıldı — mesajı oradan gönderebilirsiniz.';
      }
      return;
    }

    // Sunucu uç noktası varsa eski yol.
    const original = button?.innerHTML || '';
    if (button) {
      button.disabled = true;
      button.innerHTML = '<i class="ri-loader-4-line" aria-hidden="true"></i> Gönderiliyor…';
    }
    if (note) note.textContent = '';
    fetch(endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({name, email, subject, message})
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.statusMessage || data.message || 'Mesaj gönderilemedi.');
        if (note) note.textContent = 'Mesajınız iletildi. En kısa sürede dönüş yapacağım.';
        form.reset();
      })
      .catch((err: any) => {
        if (note) note.textContent = err.message || 'Mesaj gönderilemedi.';
      })
      .finally(() => {
        if (button) {
          button.disabled = false;
          button.innerHTML = original;
        }
      });
  });
}
