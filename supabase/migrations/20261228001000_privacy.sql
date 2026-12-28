create table private.consents (
  user_id uuid not null references auth.users (id) on delete cascade,
  version date not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);
alter table private.consents enable row level security;
revoke all on private.consents from public, anon, authenticated;

alter table public.profiles add column privacy_version date;

create function public.accept_privacy(p_version date) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null or p_version is null or p_version < date '2026-12-28' or p_version > current_date + 1 then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into private.consents (user_id, version) values (v_user, p_version) on conflict do nothing;
  update public.profiles set privacy_version = greatest(privacy_version, p_version) where user_id = v_user;
end $$;
revoke all on function public.accept_privacy(date) from public, anon, authenticated;
grant execute on function public.accept_privacy(date) to authenticated;

-- Un correo mal escrito puede ser de otra persona: si nadie lo confirma, no se conserva.
create function private.drop_unconfirmed() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '7 days'
$$;
revoke all on function private.drop_unconfirmed() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('quenido-sin-confirmar', '20 8 * * *', 'select private.drop_unconfirmed()');
  end if;
end $$;
notify pgrst, 'reload schema';
