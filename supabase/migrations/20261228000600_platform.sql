-- Supabase crea esta función al encender el RLS automático y la deja abierta; el disparador que la usa no necesita ese permiso.
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
