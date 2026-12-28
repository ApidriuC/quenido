-- Guardar la primera contraseña por la API de cuentas envía el correo de «cambiaste tu contraseña»; por aquí no, y solo sirve si todavía no hay una.
create function public.set_first_password(p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if char_length(p_password) < 10 or octet_length(p_password) > 72 or p_password !~ '[A-Za-z]' or p_password !~ '[0-9]' then raise exception 'weak_password'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
    where id = auth.uid() and email_confirmed_at is not null and coalesce(encrypted_password, '') = '';
  if not found then raise exception 'password_set'; end if;
end $$;
revoke all on function public.set_first_password(text) from public, anon, authenticated;
grant execute on function public.set_first_password(text) to authenticated;
