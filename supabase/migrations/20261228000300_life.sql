create table public.events (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null default private.my_nest() references public.nests (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  icon text not null check (icon ~ '^[a-z]{2,12}$'),
  kind text not null check (kind in ('plan', 'special')),
  repeats text not null default 'none' check (repeats in ('none', 'week', 'month', 'quarter', 'half', 'year')),
  starts_on date not null check (starts_on between date '1900-01-01' and date '2100-01-01'),
  starts_at time,
  anniversary boolean not null default false,
  created_at timestamptz not null default now(),
  check (kind = 'special' or repeats = 'none')
);
create unique index one_anniversary on public.events (nest_id) where anniversary;

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null default private.my_nest() references public.nests (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  target bigint not null check (target between 1 and 999999999),
  saved bigint not null default 0 check (saved >= 0),
  monthly bigint not null default 0 check (monthly >= 0),
  accessory text not null default 'nada' check (accessory ~ '^[a-z]{2,12}$'),
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  created_at timestamptz not null default now(),
  check (saved <= target),
  check (monthly <= target)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null default private.my_nest() references public.nests (id) on delete cascade,
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 180),
  paper text not null check (paper ~ '^#[0-9a-f]{6}$'),
  kept boolean not null default false,
  kept_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create function private.guard_note() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kept = old.kept or auth.uid() is null then return new; end if;
  if old.kept and old.kept_by is distinct from auth.uid() and old.kept_by is not null then
    raise exception 'not_yours' using errcode = '42501';
  end if;
  new.kept_by := case when new.kept then auth.uid() end;
  return new;
end $$;
create trigger guard_note before update on public.notes for each row execute function private.guard_note();

create index events_nest on public.events (nest_id);
create index goals_nest on public.goals (nest_id);
create index notes_nest on public.notes (nest_id, created_at desc);

alter table public.events enable row level security;
alter table public.goals enable row level security;
alter table public.notes enable row level security;
revoke all on public.events, public.goals, public.notes from anon, authenticated;

grant select, delete, insert (id, title, icon, kind, repeats, starts_on, starts_at, anniversary), update (title, icon, kind, repeats, starts_on, starts_at)
  on public.events to authenticated;
create policy use_events on public.events for all to authenticated
  using (nest_id = (select private.my_nest())) with check (nest_id = (select private.my_nest()));

grant select, delete, insert (id, name, target, saved, monthly, accessory, color), update (name, target, saved, monthly, accessory, color)
  on public.goals to authenticated;
create policy use_goals on public.goals for all to authenticated
  using (nest_id = (select private.my_nest())) with check (nest_id = (select private.my_nest()));

grant select, delete, insert (id, body, paper), update (kept) on public.notes to authenticated;
create policy read_notes on public.notes for select to authenticated using (nest_id = (select private.my_nest()));
create policy add_notes on public.notes for insert to authenticated
  with check (nest_id = (select private.my_nest()) and author_id = (select auth.uid()));
create policy keep_notes on public.notes for update to authenticated
  using (nest_id = (select private.my_nest())) with check (nest_id = (select private.my_nest()));
create policy drop_notes on public.notes for delete to authenticated
  using (nest_id = (select private.my_nest()) and author_id = (select auth.uid()));

create function private.drop_old_notes() returns void
language sql security definer set search_path = '' as $$
  delete from public.notes n using public.nests t
    where t.id = n.nest_id and not n.kept
      and (n.created_at at time zone t.timezone)::date < (now() at time zone t.timezone)::date
$$;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('drop-old-notes', '5 * * * *', 'select private.drop_old_notes()');
  end if;
end $$;
