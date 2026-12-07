// Yerel sunucu için backend yardımcıları:
// - bellek içi istek sınırlama (rate limit)
// - iletişim mesajını doğrulayıp Supabase'e iletme
// - basit sağlık kontrolü
const {SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, CONTACT_SUBJECTS} = require('./server-config.cjs');

/* ---------- istemci başına istek sınırlama ---------- */
const buckets = new Map();

function clientIp(req) {
  const forwarded = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket.remoteAddress || 'unknown';
}

/**
 * Basit kayan pencere sınırlayıcı.
 * @returns {{ok: boolean, retryAfter?: number}}
 */
function rateLimit(req, name, limit, windowMs) {
  const key = `${name}:${clientIp(req)}`;
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    const retryAfter = Math.ceil((windowMs - (now - hits[0])) / 1000);
    buckets.set(key, hits);
    return {ok: false, retryAfter};
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k);
  }
  return {ok: true};
}

/* ---------- iletişim mesajı ---------- */
function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

/** Gelen JSON gövdesini doğrular ve normalize eder. */
function normalizeMessage(input) {
  const name = String(input?.name || '').trim().slice(0, 120);
  const email = String(input?.email || '').trim().slice(0, 200);
  const rawSubject = String(input?.subject || '').trim();
  const subject = CONTACT_SUBJECTS.includes(rawSubject) ? rawSubject : 'Diğer';
  const message = String(input?.message || '').trim().slice(0, 5000);

  if (name.length < 2) return {error: 'Lütfen adınızı yazın.'};
  if (!isValidEmail(email)) return {error: 'Geçerli bir e-posta adresi girin.'};
  if (message.length < 10) return {error: 'Mesajınız en az 10 karakter olmalı.'};
  if (input?.website) return {error: 'Gönderim reddedildi.'}; // bot tuzağı dolu
  return {value: {name, email, subject, message}};
}

/**
 * Mesajı Supabase REST API'sine yazar.
 * RLS gereği yalnızca INSERT açıktır; okuma yetkisi admin ile sınırlıdır.
 */
async function insertContactMessage(payload) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Supabase ${res.status}: ${text.slice(0, 200)}`);
  }
  return true;
}

/** Supabase erişilebilir mi? */
async function supabaseHealth() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/content_sections?select=id&limit=1`, {
      headers: {apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`},
      signal: AbortSignal.timeout(4000)
    });
    return {ok: res.ok, status: res.status};
  } catch (e) {
    return {ok: false, status: 0};
  }
}

module.exports = {rateLimit, normalizeMessage, insertContactMessage, supabaseHealth, clientIp};
