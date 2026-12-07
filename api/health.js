// Vercel serverless: altyapı sağlık kontrolü
const {SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY} = require('../lib/server-config.cjs');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.statusCode = 405;
    return res.end(JSON.stringify({error: 'Yalnızca GET'}));
  }
  try {
    const upstream = await fetch(`${SUPABASE_URL}/rest/v1/content_sections?select=id&limit=1`, {
      headers: {apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`},
      signal: AbortSignal.timeout(5000)
    });
    res.statusCode = upstream.ok ? 200 : 503;
    res.end(JSON.stringify({ok: upstream.ok, supabase: upstream.status, time: new Date().toISOString()}));
  } catch (e) {
    res.statusCode = 503;
    res.end(JSON.stringify({ok: false, supabase: 0, time: new Date().toISOString()}));
  }
};
