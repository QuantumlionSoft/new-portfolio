// Vercel serverless: iletişim formu mesajını Supabase'e yazar.
const {SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, CONTACT_SUBJECTS} = require('../lib/server-config.cjs');

const hits = new Map();

function limited(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= 5) return true;
  list.push(now);
  hits.set(ip, list);
  return false;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size <= 32_000) chunks.push(c);
    });
    req.on('end', () => {
      try {
        if (size > 32_000) throw new Error('too large');
        resolve(JSON.parse(Buffer.concat(chunks) || '{}'));
      } catch {
        reject(new Error('Geçersiz istek.'));
      }
    });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (code, data) => {
    res.statusCode = code;
    res.end(JSON.stringify(data));
  };

  if (req.method !== 'POST') return send(405, {error: 'Yalnızca POST'});

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return send(429, {error: 'Çok fazla mesaj gönderildi. Lütfen sonra tekrar deneyin.'});

  let input;
  try {
    input = await readBody(req);
  } catch (e) {
    return send(400, {error: e.message});
  }

  if (input?.website) return send(400, {error: 'Gönderim reddedildi.'});

  const name = String(input?.name || '').trim().slice(0, 120);
  const email = String(input?.email || '').trim().slice(0, 200);
  const subjectRaw = String(input?.subject || '').trim();
  const subject = CONTACT_SUBJECTS.includes(subjectRaw) ? subjectRaw : 'Diğer';
  const message = String(input?.message || '').trim().slice(0, 5000);

  if (name.length < 2) return send(400, {error: 'Lütfen adınızı yazın.'});
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return send(400, {error: 'Geçerli bir e-posta adresi girin.'});
  if (message.length < 10) return send(400, {error: 'Mesajınız en az 10 karakter olmalı.'});

  try {
    const upstream = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({name, email, subject, message})
    });
    if (!upstream.ok) {
      console.error('Supabase hatası', upstream.status, (await upstream.text()).slice(0, 300));
      return send(502, {error: 'Mesaj şu anda kaydedilemedi. Lütfen tekrar deneyin.'});
    }
    return send(200, {saved: true});
  } catch (e) {
    console.error('İletişim hatası', e.message);
    return send(502, {error: 'Mesaj şu anda kaydedilemedi. Lütfen tekrar deneyin.'});
  }
};
