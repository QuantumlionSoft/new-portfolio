-- İletişim formu bildirimlerinin teslim durumunu izlenebilir kılar.
-- Uygulanış: Supabase → SQL Editor → bu dosyanın tamamını çalıştır.

-- 1) Mesaj başına e-posta teslim durumu
alter table contact_messages
  add column if not exists mail_status text default 'unknown',
  add column if not exists mail_error  text;

comment on column contact_messages.mail_status is 'sent | failed | unknown';
comment on column contact_messages.mail_error  is 'Gönderim başarısızsa kısa hata metni';

-- 2) Anonim istemcinin okuyamadığı tabloya kayıt ekleyip kimliği geri verir.
--    RLS açık kalır; yalnızca bu tanımlı fonksiyon yazma yapar.
create or replace function public.submit_contact_message(
  p_name text, p_email text, p_subject text, p_message text
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare new_id uuid;
begin
  insert into public.contact_messages(name, email, subject, message)
  values (left(p_name,120), left(p_email,200), left(p_subject,60), left(p_message,5000))
  returning id into new_id;
  return new_id;
end $$;

-- 3) Sunucunun gönderim sonucunu işaretlemesi için dar kapsamlı fonksiyon.
create or replace function public.set_contact_mail_status(
  p_id uuid, p_ok boolean, p_error text
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.contact_messages
     set mail_status = case when p_ok then 'sent' else 'failed' end,
         mail_error  = left(coalesce(p_error,''), 500)
   where id = p_id;
end $$;

revoke all on function public.submit_contact_message(text,text,text,text) from public;
revoke all on function public.set_contact_mail_status(uuid,boolean,text) from public;
grant execute on function public.submit_contact_message(text,text,text,text) to anon, authenticated;
grant execute on function public.set_contact_mail_status(uuid,boolean,text) to anon, authenticated;
