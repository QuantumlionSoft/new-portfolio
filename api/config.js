// Tarayıcı için genel yapılandırma (yalnızca publishable anahtar).
// Vercel ortam değişkenleri varsa onlar kullanılır; yoksa sabit değerlere düşer.
module.exports = function handler(req, res) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    return res.end(JSON.stringify({error: 'Yalnızca GET'}));
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.end(JSON.stringify({
    supabaseUrl: process.env.SUPABASE_URL || 'https://zqwsfdsejuxdvvwkbewp.supabase.co',
    supabaseKey: process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_U69Ffdi0wO6xvtTZpfmrJA_r0M-cVwT',
    siteUrl: process.env.SITE_URL || ''
  }));
};
