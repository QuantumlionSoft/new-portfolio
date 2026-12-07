export function initPortfolio() {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  $("#year").textContent = new Date().getFullYear();

  /* Theme */
  const root = document.documentElement;
  const themeBtn = $("#themeBtn");
  const setTheme = (t) => {
    root.dataset.theme = t;
    themeBtn.innerHTML = t === "dark" ? '<i class="ri-sun-line"></i>' : '<i class="ri-moon-line"></i>';
    const label = t === "dark" ? "Açık temaya geç" : "Koyu temaya geç";
    themeBtn.setAttribute("aria-label", label);
    themeBtn.title = label;
    try { localStorage.setItem("ke-theme", t); } catch (e) {}
  };
  let saved = "dark";
  try { saved = localStorage.getItem("ke-theme") || "dark"; } catch (e) {}
  setTheme(saved);
  themeBtn.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));

  /* Mobile menu */
  const sidebar = $("#sidebar"), overlay = $("#overlay"), menuBtn = $("#menuBtn");
  const toggleMenu = (open) => {
    sidebar.classList.toggle("open", open);
    overlay.classList.toggle("show", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
    menuBtn.innerHTML = open ? '<i class="ri-close-line"></i>' : '<i class="ri-menu-3-line"></i>';
  };
  menuBtn.addEventListener("click", () => toggleMenu(!sidebar.classList.contains("open")));
  const desktop = $("#desktopMenu");
  desktop.addEventListener("click", () => {
    const closed = document.body.classList.toggle("sidebar-closed");
    desktop.setAttribute("aria-expanded", String(!closed));
    const label = closed ? "Sol menüyü aç" : "Sol menüyü daralt";
    desktop.setAttribute("aria-label", label);
    desktop.title = label;
  });
  overlay.addEventListener("click", () => toggleMenu(false));
  $$(".nav a").forEach((a) => a.addEventListener("click", () => toggleMenu(false)));

  /* Scroll spy */
  const links = $$(".nav a");
  const sections = links.map((l) => $(l.getAttribute("href")));
  const spy = () => {
    const y = window.scrollY + window.innerHeight * 0.35;
    let idx = 0;
    sections.forEach((s, i) => { if (s.offsetTop <= y) idx = i; });
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) idx = sections.length - 1;
    links.forEach((l, i) => l.classList.toggle("active", i === idx));
  };
  window.addEventListener("scroll", spy, { passive: true });
  spy();

  /* Reveal */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  $$(".reveal").forEach((el) => io.observe(el));

  /* Typed roles */
  const roles = [$("#typed").textContent.trim()];
  const typed = $("#typed");
  let r = 0, c = roles[0].length, del = true;
  const tick = () => {
    const word = roles[r];
    typed.textContent = word.slice(0, c);
    let delay = del ? 40 : 75;
    if (del) { c--; if (c < 0) { del = false; r = (r + 1) % roles.length; c = 0; delay = 300; } }
    else { c++; if (c > roles[r].length) { del = true; c = roles[r].length; delay = 1900; } }
    setTimeout(tick, delay);
  };
  setTimeout(tick, 2200);

  /* Project filter */
  $$("#filters button").forEach((b) => b.addEventListener("click", () => {
    $$("#filters button").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    const f = b.dataset.filter;
    $$("#projectGrid .project").forEach((p) => {
      const show = f === "all" || p.dataset.cat.split(" ").includes(f);
      p.classList.toggle("hide", !show);
      if (show) p.classList.add("in");
    });
  }));

  /* Contact form -> mailto */
  $("#contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    const subject = `[Portfolyo] ${d.get("subject")} — ${d.get("name")}`;
    const body = `${d.get("message")}\n\n— ${d.get("name")} (${d.get("email")})`;
    window.location.href = `${$(".contact-list a[href^=\"mailto:\"]").getAttribute("href")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    $("#formNote").textContent = "E-posta uygulamanız açılıyor… Teşekkürler!";
    e.target.reset();
  });
}
