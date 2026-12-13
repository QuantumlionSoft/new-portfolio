// Yönetim API'leri için kimlik doğrulama.
// SQLite sürümünde oturum httpOnly çerezde tutulur; doğrulama `auth.ts` içindedir.
export {
  oturumGerekli as requireUser,
  yoneticiGerekli as requireAdmin,
  type OturumKullanici as AuthedUser
} from './auth';
