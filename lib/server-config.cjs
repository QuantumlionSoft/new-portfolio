// Sunucu tarafı yapılandırma — ortam değişkenleriyle ezilebilir.
// Not: publishable anahtar tarayıcıya gider; secret anahtar sadece sunucuda kalır.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://zqwsfdsejuxdvvwkbewp.supabase.co';
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_U69Ffdi0wO6xvtTZpfmrJA_r0M-cVwT';
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || '';

const CONTACT_SUBJECTS = ['İş Teklifi', 'Freelance Proje', 'İş Birliği', 'Diğer'];

module.exports = {
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY,
  CONTACT_SUBJECTS
};
