alter table public.nests add column market_budget bigint not null default 0 check (market_budget between 0 and 999999999);
grant update (market_budget) on public.nests to authenticated;

create table public.market_items (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null default private.my_nest() references public.nests (id) on delete cascade,
  added_by uuid default auth.uid() references auth.users (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  quantity text not null default '' check (char_length(quantity) <= 20),
  aisle text not null default 'other' check (aisle in ('fresh', 'dairy', 'meat', 'pantry', 'cleaning', 'other')),
  got boolean not null default false,
  created_at timestamptz not null default now()
);
create index market_items_nest on public.market_items (nest_id, created_at);

alter table public.market_items enable row level security;
revoke all on public.market_items from anon, authenticated;
grant select, delete, insert (id, name, quantity, aisle), update (name, quantity, aisle, got) on public.market_items to authenticated;
create policy use_market_items on public.market_items for all to authenticated
  using (nest_id = (select private.my_nest())) with check (nest_id = (select private.my_nest()));

create trigger cap_rows before insert on public.market_items for each row execute function private.cap_rows('300', 'nest_id');
create trigger cap_batch after insert on public.market_items referencing new table as added for each statement execute function private.cap_batch();

-- Solo la llena el servidor al cerrar una compra: es lo que la marca como gasto del hogar.
alter table public.movements add column things smallint check (things >= 0);

create or replace function private.guard_movement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_personal boolean;
begin
  if tg_op = 'UPDATE' then
    if new.source = 'own' and old.source = 'shared' and auth.uid() is not null then new.owner_id := auth.uid(); end if;
    if old.things is not null and (new.flow <> 'out' or new.icon <> 'mercado') then new.things := null; new.household := false; end if;
    return new;
  end if;
  new.household := new.things is not null;
  if new.bill_id is not null then
    select personal into v_personal from public.bills
      where id = new.bill_id and nest_id = new.nest_id and (not personal or owner_id = auth.uid());
    if not found then raise exception 'bill_not_found' using errcode = '42501'; end if;
    new.household := not v_personal;
  end if;
  return new;
end $$;

create function public.finish_shopping(p_id uuid, p_amount bigint, p_source text, p_moved_on date, p_items uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_nest uuid := private.my_nest();
  v_items uuid[] := coalesce(p_items, '{}');
  v_things integer;
begin
  perform 1 from public.nests where id = v_nest for share;
  if v_nest is null or private.my_nest() is distinct from v_nest then raise exception 'not_allowed' using errcode = '42501'; end if;
  if cardinality(v_items) > 300 then raise exception 'too_many_rows'; end if;
  -- Un reintento por mala señal no la anota dos veces.
  if exists (select 1 from public.movements where id = p_id and nest_id = v_nest and owner_id = auth.uid()) then return; end if;
  delete from public.market_items where nest_id = v_nest and id = any (v_items);
  get diagnostics v_things = row_count;
  if v_things = 0 and cardinality(v_items) > 0 then raise exception 'already_bought'; end if;
  insert into public.movements (id, nest_id, name, icon, amount, source, moved_on, things)
    values (p_id, v_nest, 'Mercado', 'mercado', p_amount, p_source, p_moved_on, v_things);
end $$;
revoke all on function public.finish_shopping(uuid, bigint, text, date, uuid[]) from public, anon;
grant execute on function public.finish_shopping(uuid, bigint, text, date, uuid[]) to authenticated;

create or replace function private.try_code(p_user uuid, p_code text) returns text
language plpgsql set search_path = '' as $$
declare
  v_old uuid;
  v_new uuid;
  v_seat smallint;
  v_hash bytea := private.hash_code(left(p_code, 40));
  v_month date;
begin
  select nest_id into v_old from public.members where user_id = p_user;
  select nest_id into v_new from private.invites where code_hash = v_hash and expires_at > now();
  if v_new is null then return 'invalid'; end if;
  if v_new = v_old then return 'own_code'; end if;

  perform 1 from public.nests where id in (v_old, v_new) order by id for update;
  -- Mientras esperaba el turno, la persona pudo cambiar de nido o el código pudo gastarse.
  if (select nest_id from public.members where user_id = p_user) is distinct from v_old
    or not exists (select 1 from private.invites where nest_id = v_new and code_hash = v_hash) then return 'invalid'; end if;
  if (select count(*) from public.members where nest_id = v_old) > 1 then return 'already_paired'; end if;
  if (select count(*) from public.members where nest_id = v_new) <> 1 then return 'invalid'; end if;
  select 3 - seat into v_seat from public.members where nest_id = v_new;

  -- El fondo de quien llega se suma al del nido en los meses pasados; desde este mes manda el reparto del nido.
  v_month := private.this_month(v_new);
  insert into private.budgets as b (nest_id, month, amount, saving)
    select v_new, m.month, coalesce(a.amount, 0) + coalesce(z.amount, 0), coalesce(a.saving, 0) + coalesce(z.saving, 0)
      from (select month from private.budgets where nest_id in (v_old, v_new) and month < v_month union select v_month) m
      left join lateral (select amount, saving from private.budgets where nest_id = v_new and month <= m.month order by month desc limit 1) a on true
      left join lateral (select amount, saving from private.budgets where nest_id = v_old and month <= m.month and m.month < v_month order by month desc limit 1) z on true
    on conflict (nest_id, user_id, month) do update set amount = excluded.amount, saving = excluded.saving;

  update public.bills set nest_id = v_new where nest_id = v_old;
  update public.goals set nest_id = v_new where nest_id = v_old;
  update public.movements set nest_id = v_new where nest_id = v_old;
  update public.events set nest_id = v_new, anniversary = false where nest_id = v_old;
  update public.notes set nest_id = v_new where nest_id = v_old;
  update public.market_items set nest_id = v_new where nest_id = v_old;
  update public.nests n set market_budget = o.market_budget from public.nests o where n.id = v_new and o.id = v_old and n.market_budget = 0;
  update public.members set nest_id = v_new, seat = v_seat, joined_at = now() where user_id = p_user;
  delete from public.nests where id = v_old;
  delete from private.invites where nest_id = v_new;
  return 'joined';
end $$;

create or replace function public.leave_nest() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_old uuid := private.my_nest();
  v_new uuid;
begin
  if v_old is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform 1 from public.nests where id = v_old for update;
  if private.my_nest() is distinct from v_old or (select count(*) from public.members where nest_id = v_old) < 2 then return; end if;

  insert into public.nests (timezone) select timezone from public.nests where id = v_old returning id into v_new;
  -- Suelta cada pago de su factura cuando uno de los dos se va y el otro se queda.
  update public.movements m set bill_id = null, household = false
    from public.bills b
    where m.nest_id = v_old and b.id = m.bill_id
      and (m.source = 'own' and m.owner_id = v_user) is distinct from (b.personal and b.owner_id = v_user);
  -- Las compras hechas con plata propia dejan de ser del hogar: así no las ve una pareja futura.
  update public.movements set household = false where nest_id = v_old and source = 'own' and things is not null;
  update public.bills set nest_id = v_new where nest_id = v_old and personal and owner_id = v_user;
  update public.movements set nest_id = v_new, goal_id = null where nest_id = v_old and owner_id = v_user and source = 'own';
  delete from public.events where nest_id = v_old and anniversary;
  update public.members set nest_id = v_new, seat = 1, joined_at = now() where user_id = v_user;
  delete from private.invites where nest_id = v_old;
end $$;

create or replace function private.forget_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_nest uuid;
begin
  select nest_id into v_nest from public.members where user_id = old.id;
  perform 1 from public.nests where id = v_nest for update;
  select nest_id into v_nest from public.members where user_id = old.id;
  -- Primero se sueltan de la meta: lo que esa persona puso se queda en el huevito.
  update public.movements set goal_id = null where owner_id = old.id and source = 'own' and goal_id is not null;
  delete from public.movements where owner_id = old.id and source = 'own';
  update public.movements set household = false where nest_id = v_nest and source = 'own' and things is not null;
  update public.events set anniversary = false where nest_id = v_nest and anniversary;
  delete from public.bills where owner_id = old.id and personal;
  delete from public.notes where author_id = old.id;
  delete from public.members where user_id = old.id;
  delete from public.nests n where n.id = v_nest and not exists (select 1 from public.members m where m.nest_id = n.id);
  return old;
end $$;
