create table public.bills (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null default private.my_nest() references public.nests (id) on delete cascade,
  owner_id uuid default auth.uid() references auth.users (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  icon text not null check (icon ~ '^[a-z]{2,12}$'),
  amount bigint not null check (amount between 1 and 999999999),
  due_day smallint not null check (due_day between 1 and 31),
  personal boolean not null default false,
  main boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, nest_id),
  check (not personal or owner_id is not null)
);

create table public.movements (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null default private.my_nest() references public.nests (id) on delete cascade,
  owner_id uuid default auth.uid() references auth.users (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  icon text not null check (icon ~ '^[a-z]{2,12}$'),
  amount bigint not null check (amount between 1 and 999999999),
  flow text not null default 'out' check (flow in ('in', 'out')),
  source text not null default 'shared' check (source in ('shared', 'own')),
  moved_on date not null check (moved_on between date '2000-01-01' and date '2100-01-01'),
  bill_id uuid,
  due_on date,
  household boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (bill_id, nest_id) references public.bills (id, nest_id) on update cascade on delete set null (bill_id),
  unique (bill_id, due_on),
  check (bill_id is null or (due_on is not null and flow = 'out')),
  check (source = 'shared' or owner_id is not null)
);

create index bills_nest on public.bills (nest_id);
create index movements_nest_date on public.movements (nest_id, moved_on desc);

create function private.guard_bill() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.personal and not old.personal and auth.uid() is not null and old.owner_id is distinct from auth.uid() then
    raise exception 'not_yours' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_bill before update on public.bills for each row execute function private.guard_bill();

create function private.sync_household() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.movements set household = not new.personal where bill_id = new.id;
  return null;
end $$;
create trigger sync_household after update of personal on public.bills
  for each row when (old.personal is distinct from new.personal) execute function private.sync_household();

create function private.guard_movement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_personal boolean;
begin
  if tg_op = 'UPDATE' then
    if new.source = 'own' and old.source = 'shared' and auth.uid() is not null then new.owner_id := auth.uid(); end if;
    return new;
  end if;
  new.household := false;
  if new.bill_id is not null then
    select personal into v_personal from public.bills
      where id = new.bill_id and nest_id = new.nest_id and (not personal or owner_id = auth.uid());
    if not found then raise exception 'bill_not_found' using errcode = '42501'; end if;
    new.household := not v_personal;
  end if;
  return new;
end $$;
create trigger guard_movement before insert or update on public.movements
  for each row execute function private.guard_movement();

alter table public.bills enable row level security;
alter table public.movements enable row level security;
revoke all on public.bills, public.movements from anon, authenticated;

grant select, delete, insert (id, name, icon, amount, due_day, personal, main), update (name, icon, amount, due_day, personal, main)
  on public.bills to authenticated;
create policy use_bills on public.bills for all to authenticated
  using (nest_id = (select private.my_nest()) and (not personal or owner_id = (select auth.uid())))
  with check (nest_id = (select private.my_nest()) and (not personal or owner_id = (select auth.uid())));

grant select, delete, insert (id, name, icon, amount, flow, source, moved_on, bill_id, due_on),
  update (name, icon, amount, flow, source, moved_on) on public.movements to authenticated;
create policy read_movements on public.movements for select to authenticated
  using (nest_id = (select private.my_nest()) and (source = 'shared' or household or owner_id = (select auth.uid())));
create policy add_movements on public.movements for insert to authenticated
  with check (nest_id = (select private.my_nest()) and owner_id = (select auth.uid()));
create policy edit_movements on public.movements for update to authenticated
  using (nest_id = (select private.my_nest()) and (source = 'shared' or owner_id = (select auth.uid())))
  with check (nest_id = (select private.my_nest()) and (source = 'shared' or owner_id = (select auth.uid())));
create policy drop_movements on public.movements for delete to authenticated
  using (nest_id = (select private.my_nest()) and (source = 'shared' or owner_id = (select auth.uid())));
