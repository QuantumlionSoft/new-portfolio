// Supabase Auth JWT doğrulama — yönetim API'lerini korur.
import {createError} from 'h3';
import type {H3Event} from 'h3';

export type AuthedUser = {id: string; email?: string; role?: string; token: string};

/**
 * İstekteki `Authorization: Bearer <access_token>` başlığını Supabase'e doğrular.
 * Geçersiz/eksikse 401 fırlatır.
 */
export async function requireUser(event: H3Event): Promise<AuthedUser> {
  const header = getRequestHeader(event, 'authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) throw createError({statusCode: 401, statusMessage: 'Giriş gerekli.'});

  const {data, error} = await supabaseServer().auth.getUser(token);
  if (error || !data?.user) throw createError({statusCode: 401, statusMessage: 'Oturum geçersiz.'});

  const {data: profile} = await supabaseServer()
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();

  return {id: data.user.id, email: data.user.email, role: profile?.role, token};
}

/** Yalnızca owner/admin rollerine izin verir. */
export async function requireAdmin(event: H3Event): Promise<AuthedUser> {
  const user = await requireUser(event);
  if (user.role !== 'owner' && user.role !== 'admin') {
    throw createError({statusCode: 403, statusMessage: 'Bu işlem için yönetici yetkisi gerekir.'});
  }
  return user;
}
