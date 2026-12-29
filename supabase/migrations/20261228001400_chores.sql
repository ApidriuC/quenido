create table public.chores (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null default private.my_nest() references public.nests (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  icon text not null check (icon ~ '^[a-z]{2,12}$'),
  -- Un bit por día, desde el lunes.
  days smallint not null check (days between 1 and 127),
  rotates boolean not null default true,
  who uuid references auth.users (id) on delete set null,
  starts_on date not null check (starts_on between date '2020-01-01' and date '2100-01-01'),
  starts_at time,
  lent_on date check (lent_on between date '2020-01-01' and date '2100-01-01'),
  done_on date check (done_on between date '2020-01-01' and date '2100-01-01'),
  done_by uuid references auth.users (id) on delete set null,
  thanked boolean not null default false,
  rings_at timestamptz,
  created_at timestamptz not null default now()
);
create index chores_nest on public.chores (nest_id, created_at);
create index chores_ring on public.chores (rings_at) where rings_at is not null;

alter table public.chores enable row level security;
revoke all on public.chores from anon, authenticated;
grant select, delete, insert (id, name, icon, days, rotates, who, starts_on, starts_at), update (name, icon, days, rotates, who, starts_on, starts_at, lent_on, done_on, thanked) on public.chores to authenticated;
create policy use_chores on public.chores for all to authenticated
  using (nest_id = (select private.my_nest())) with check (nest_id = (select private.my_nest()));

create trigger cap_rows before insert on public.chores for each row execute function private.cap_rows('60', 'nest_id');
create trigger cap_batch after insert on public.chores referencing new table as added for each statement execute function private.cap_batch();

create function private.chore_due(p_days smallint, p_on date) returns boolean
language sql immutable set search_path = '' as $$
  select (p_days >> (extract(isodow from p_on)::integer - 1)) & 1 = 1
$$;

-- La misma cuenta que hace la app: si cambia una, cambia la otra.
create function private.chore_turn(p_chore public.chores, p_on date) returns uuid
language sql stable set search_path = '' as $$
  with span as (select greatest(0, p_on - p_chore.starts_on) as days), times as (
    select (s.days / 7) * bit_count(p_chore.days::integer::bit(7)) + (select count(*) from generate_series(1, s.days % 7) i where private.chore_due(p_chore.days, p_on - i)) as n from span s
  ), swapped as (select case when p_chore.rotates then t.n % 2 = 1 else p_chore.lent_on is not distinct from p_on end as yes from times t), birds as (
    select m.user_id, row_number() over (order by coalesce(m.user_id = p_chore.who, false) desc, m.seat) as place from public.members m where m.nest_id = p_chore.nest_id
  )
  select b.user_id from birds b, swapped s where b.place = 1 or s.yes order by b.place desc limit 1
$$;

create function private.next_ring(p_chore public.chores) returns timestamptz
language sql stable set search_path = '' as $$
  select min((d.day + p_chore.starts_at) at time zone n.timezone) from public.nests n
    cross join lateral (select greatest((now() at time zone n.timezone)::date, p_chore.starts_on) + i as day from generate_series(0, 7) i) d
    where n.id = p_chore.nest_id and p_chore.starts_at is not null and private.chore_due(p_chore.days, d.day)
      and d.day is distinct from p_chore.done_on and (d.day + p_chore.starts_at) at time zone n.timezone > now()
$$;

create function private.guard_chore() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.who is not null and (tg_op = 'INSERT' or new.who is distinct from old.who)
    and not exists (select 1 from public.members where nest_id = new.nest_id and user_id = new.who) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' then
    -- Nadie firma por otro: quien marca el oficio es quien lo hizo, y las gracias las da la pareja.
    if new.done_on is distinct from old.done_on then
      new.done_by := case when new.done_on is not null then auth.uid() end;
      new.thanked := false;
    elsif new.thanked and not old.thanked and (old.done_on is null or old.done_by is not distinct from auth.uid()) then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
  end if;
  new.rings_at := private.next_ring(new);
  return new;
end $$;
create trigger guard_chore before insert or update of days, rotates, who, starts_on, starts_at, done_on, thanked on public.chores for each row execute function private.guard_chore();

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
  update public.chores set nest_id = v_new where nest_id = v_old;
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
  -- Los oficios se quedan en el nido, a nombre de quien sigue ahí.
  update public.chores c set who = (select m.user_id from public.members m where m.nest_id = v_old and m.user_id <> v_user) where c.nest_id = v_old and c.who = v_user;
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
  update public.chores c set who = (select m.user_id from public.members m where m.nest_id = v_nest and m.user_id <> old.id) where c.nest_id = v_nest and c.who = old.id;
  delete from public.members where user_id = old.id;
  delete from public.nests n where n.id = v_nest and not exists (select 1 from public.members m where m.nest_id = n.id);
  return old;
end $$;

alter table private.alerts drop constraint alerts_kind_check, add constraint alerts_kind_check check (kind in ('bills', 'dates', 'goals', 'notes', 'chores'));
alter table private.devices add column chores boolean not null default true;

drop function public.save_device(text, text, text, boolean);
create function public.save_device(p_endpoint text, p_p256dh text, p_auth text, p_notes boolean default null, p_chores boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into private.devices as d (endpoint, user_id, p256dh, auth, notes, chores) values (p_endpoint, v_user, p_p256dh, p_auth, coalesce(p_notes, true), coalesce(p_chores, true))
    on conflict (endpoint) do update set
      greeted_at = case when d.user_id = excluded.user_id then d.greeted_at end,
      -- Sin elección nueva se respeta la que ya tenía esa misma persona.
      notes = case when p_notes is null and d.user_id = excluded.user_id then d.notes else excluded.notes end,
      chores = case when p_chores is null and d.user_id = excluded.user_id then d.chores else excluded.chores end,
      user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, saved_at = now();
  delete from private.devices where user_id = v_user and endpoint not in (select endpoint from private.devices where user_id = v_user order by saved_at desc, endpoint limit 5);
end $$;

-- Los avisos de noticas y de oficios solo los crea el servidor: aquí ni se borran ni se aceptan.
create or replace function public.save_alerts(p_alerts jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_alerts) is distinct from 'array' or jsonb_array_length(p_alerts) > 60 then raise exception 'too_many_rows'; end if;
  -- Lo que ya llegó a su hora está por salir: no se toca.
  delete from private.alerts where user_id = v_user and at > now() and kind not in ('notes', 'chores');
  insert into private.alerts (user_id, at, kind, title, body)
    select v_user, a.at, a.kind, a.title, a.body from jsonb_to_recordset(p_alerts) as a (at timestamptz, kind text, title text, body text)
    where a.at > now() and a.at < now() + interval '125 days' and coalesce(a.kind, '') not in ('notes', 'chores')
    on conflict (user_id, at, title) do nothing;
end $$;

create or replace function public.take_alerts(p_sender text) returns table (id uuid, kind text, title text, body text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.push_setup s where extensions.digest(s.sender, 'sha256') = extensions.digest(coalesce(p_sender, ''), 'sha256')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    with due as (
      select a.id from private.alerts a where a.at <= now() and a.tries < 3 and (a.taken_at is null or a.taken_at < now() - interval '3 minutes')
        order by a.at limit 100 for update skip locked
    ), taken as (
      update private.alerts a set tries = a.tries + 1, taken_at = now() from due where a.id = due.id returning a.*
    )
    select t.id, t.kind, t.title, t.body, d.endpoint, d.p256dh, d.auth from taken t join private.devices d on d.user_id = t.user_id and (t.kind <> 'notes' or d.notes) and (t.kind <> 'chores' or d.chores);
end $$;

-- A la hora de cada oficio decide a quién le toca. Los de una misma hora van en un solo aviso, y lo que se atrasó más de una hora ya no sale.
create function private.call_chores() returns void
language plpgsql security definer set search_path = '' as $$
begin
  with due as (
    select c.id, c.name, c.rings_at as at, private.chore_turn(c, (c.rings_at at time zone n.timezone)::date) as user_id
      from public.chores c join public.nests n on n.id = c.nest_id
      where c.rings_at <= now() order by c.rings_at limit 500 for update of c skip locked
  ), moved as (
    update public.chores c set rings_at = private.next_ring(c) from due where c.id = due.id
  ), called as (
    select d.user_id, d.at, count(*) as many, string_agg(d.name, ', ' order by d.name) as names from due d where d.at > now() - interval '1 hour' group by d.user_id, d.at
  )
  insert into private.alerts (user_id, at, kind, title, body)
    select w.user_id, w.at, 'chores', case when w.many = 1 then 'Te toca: ' || w.names else 'Te tocan ' || w.many || ' oficios' end, case when w.many = 1 then '' else left(w.names, 500) || '. ' end || 'Al terminar, márcalo en Oficios.'
      from called w where exists (select 1 from private.devices d where d.user_id = w.user_id and d.chores)
    on conflict (user_id, at, title) do nothing;
exception when others then
  -- Si esto falla, los demás avisos salen igual.
  raise warning 'avisos de oficios: %', sqlerrm;
end $$;

create or replace function private.ring_alerts() returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_sender text;
begin
  perform private.call_chores();
  delete from private.alerts a where a.at < now() - interval '2 hours' or (a.at <= now() and not exists (select 1 from private.devices d where d.user_id = a.user_id));
  if not exists (select 1 from private.alerts a where a.at <= now() and a.tries < 3 and (a.taken_at is null or a.taken_at < now() - interval '3 minutes')) then return; end if;
  select s.url, s.sender into v_url, v_sender from private.push_setup s;
  if v_url is null then return; end if;
  perform net.http_post(url := v_url, body := '{"do":"send"}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-quenido-sender', v_sender), timeout_milliseconds := 20000);
end $$;

revoke all on function private.chore_due(smallint, date), private.chore_turn(public.chores, date), private.next_ring(public.chores), private.guard_chore(), private.call_chores() from public, anon, authenticated;
revoke all on function public.save_device(text, text, text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.save_device(text, text, text, boolean, boolean) to authenticated;
notify pgrst, 'reload schema';
