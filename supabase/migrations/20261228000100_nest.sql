create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- Supabase concede todo a estos roles en cada tabla nueva: aquí se cierra y cada tabla abre solo lo suyo.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

create table public.nests (
  id uuid primary key default gen_random_uuid(),
  home_amount bigint not null default 0 check (home_amount between 0 and 999999999),
  saving_amount bigint not null default 0 check (saving_amount between 0 and 999999999),
  split_mode text not null default 'half' check (split_mode in ('half', 'proportional', 'custom')),
  split_percent smallint not null default 50 check (split_percent between 0 and 100),
  timezone text not null default 'America/Bogota',
  created_at timestamptz not null default now()
);

create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nest_id uuid not null references public.nests (id) on delete cascade,
  seat smallint not null check (seat in (1, 2)),
  bird_name text not null check (char_length(btrim(bird_name)) between 1 and 24),
  bird_color text not null default 'azul'
    check (bird_color in ('azul', 'coral', 'amarillo', 'menta', 'lila', 'rosa', 'naranja', 'cafe')),
  income bigint not null default 0 check (income between 0 and 999999999),
  birthday text check (birthday ~ '^[0-9]{2}-[0-9]{2}$'),
  joined_at timestamptz not null default now(),
  unique (nest_id, seat)
);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 60),
  phone text check (phone ~ '^3[0-9]{9}$'),
  birth_date date check (birth_date between date '1900-01-01' and date '2100-01-01'),
  payday smallint check (payday between 1 and 31)
);

create function private.my_nest() returns uuid
language sql stable security definer set search_path = '' as $$
  select nest_id from public.members where user_id = (select auth.uid())
$$;

create function private.welcome_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_nest uuid;
  v_name text := left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), 'Pajarito'), 60);
begin
  if new.email_confirmed_at is null or exists (select 1 from public.members where user_id = new.id) then
    return new;
  end if;
  insert into public.nests default values returning id into v_nest;
  insert into public.profiles (user_id, full_name) values (new.id, v_name);
  insert into public.members (user_id, nest_id, seat, bird_name)
    values (new.id, v_nest, 1, left(split_part(v_name, ' ', 1), 24));
  return new;
end $$;

create trigger welcome_user after insert or update of email_confirmed_at on auth.users
  for each row execute function private.welcome_user();

-- Alguien pudo registrarse antes con un correo ajeno: solo vale la contraseña que se ponga después de confirmar.
create function private.drop_unproven_password() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then new.encrypted_password := null; end if;
  return new;
end $$;
create trigger drop_unproven_password before update of email_confirmed_at on auth.users
  for each row execute function private.drop_unproven_password();

-- La pareja ve el día y el mes; el año solo lo ve su dueño.
create function private.share_birthday() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.members set birthday = to_char(new.birth_date, 'MM-DD') where user_id = new.user_id;
  return null;
end $$;
create trigger share_birthday after update of birth_date on public.profiles
  for each row when (old.birth_date is distinct from new.birth_date) execute function private.share_birthday();

alter table public.nests enable row level security;
alter table public.members enable row level security;
alter table public.profiles enable row level security;
revoke all on public.nests, public.members, public.profiles from anon, authenticated;

grant select, update (home_amount, saving_amount, split_mode, split_percent) on public.nests to authenticated;
create policy read_nest on public.nests for select to authenticated using (id = (select private.my_nest()));
create policy edit_nest on public.nests for update to authenticated
  using (id = (select private.my_nest())) with check (id = (select private.my_nest()));

grant select, update (bird_name, bird_color, income) on public.members to authenticated;
create policy read_members on public.members for select to authenticated using (nest_id = (select private.my_nest()));
create policy edit_me on public.members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, update (full_name, phone, birth_date, payday) on public.profiles to authenticated;
create policy read_profile on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy edit_profile on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
