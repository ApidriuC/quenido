create table private.visits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  seen_on date,
  nudged_on date,
  cheered_at timestamptz not null default '-infinity'
);
create table private.streaks (
  nest_id uuid primary key references public.nests (id) on delete cascade,
  days integer not null default 0 check (days >= 0),
  best integer not null default 0 check (best >= days),
  last_on date,
  came date[] not null default '{}',
  rests date[] not null default '{}',
  rings_at timestamptz
);
create index streaks_ring on private.streaks (rings_at) where rings_at is not null;
create table private.decor (
  nest_id uuid not null references public.nests (id) on delete cascade,
  id text not null check (id in ('flores', 'luces', 'globo', 'buzon', 'banderines', 'casita', 'arcoiris', 'coronas')),
  won_at timestamptz not null default clock_timestamp(),
  shown boolean not null default true,
  primary key (nest_id, id)
);

-- Nadie las lee ni las escribe de forma directa: así la racha no se puede inventar.
alter table private.visits enable row level security;
alter table private.streaks enable row level security;
alter table private.decor enable row level security;
revoke all on private.visits, private.streaks, private.decor from public, anon, authenticated;

create function private.prizes() returns table (id text, kind text, goal integer)
language sql immutable set search_path = '' as $$
  values ('flores', 'streak', 3), ('luces', 'streak', 7), ('globo', 'bills', 10), ('buzon', 'streak', 15), ('banderines', 'bills', 20), ('casita', 'eggs', 1), ('arcoiris', 'streak', 50), ('coronas', 'eggs', 3)
$$;

-- Los días perdidos que alcanzan a cubrir los descansos, dos por mes. Es null si la racha ya se apagó.
-- La misma cuenta que hace la app: si cambia una, cambia la otra.
create function private.streak_rests(p_streak private.streaks, p_on date) returns date[]
language sql immutable set search_path = '' as $$
  with span as (select greatest(0, p_on - p_streak.last_on - 1) as gap), missed as (select array(select p_streak.last_on + i from span, generate_series(1, least(gap, 5)) i) as days)
  select m.days from span s, missed m
    where p_streak.last_on is not null and s.gap <= 4
      and not exists (select 1 from unnest(m.days || p_streak.rests) as d (day) group by extract(year from d.day), extract(month from d.day) having count(*) > 2)
$$;

create function private.streak_ring(p_streak private.streaks) returns timestamptz
language sql stable set search_path = '' as $$
  select min((d.day + time '20:00') at time zone n.timezone) from public.nests n
    cross join lateral (select (now() at time zone n.timezone)::date + i as day from generate_series(0, 5) i) d
    where n.id = p_streak.nest_id and d.day > p_streak.last_on and private.streak_rests(p_streak, d.day) is not null
      and (d.day + time '20:00') at time zone n.timezone > now()
$$;

create function private.clear_streak(p_nest uuid) returns void
language sql set search_path = '' as $$
  update private.streaks set days = 0, best = 0, last_on = null, came = '{}', rests = '{}', rings_at = null where nest_id = p_nest
$$;

create function public.visit() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_nest uuid := private.my_nest();
  v_today date;
  v_me private.visits;
  v_streak private.streaks;
  v_missed date[];
  v_theirs boolean;
  v_bills integer;
  v_eggs integer;
begin
  select (now() at time zone timezone)::date into v_today from public.nests where id = v_nest for key share;
  -- Mientras esperaba el turno, la persona pudo cambiar de nido.
  if v_today is null or private.my_nest() is distinct from v_nest then raise exception 'not_allowed' using errcode = '42501'; end if;

  select * into v_me from private.visits where user_id = v_user;
  if v_me.seen_on is distinct from v_today then
    insert into private.visits (user_id, seen_on) values (v_user, v_today) on conflict (user_id) do update set seen_on = excluded.seen_on returning * into v_me;
  end if;

  -- Si los dos entran a la vez, el segundo espera aquí y ya ve al primero.
  insert into private.streaks (nest_id) values (v_nest) on conflict (nest_id) do nothing;
  select * into v_streak from private.streaks where nest_id = v_nest for update;
  select coalesce(v.seen_on = v_today, false) into v_theirs from public.members m left join private.visits v on v.user_id = m.user_id where m.nest_id = v_nest and m.user_id <> v_user;

  if v_theirs and (v_streak.last_on is null or v_streak.last_on < v_today) then
    v_missed := private.streak_rests(v_streak, v_today);
    v_streak.days := case when v_missed is null then 1 else v_streak.days + 1 end;
    v_streak.best := greatest(v_streak.best, v_streak.days);
    v_streak.last_on := v_today;
    v_streak.came := array(select d.day from unnest(v_streak.came || v_today) as d (day) where d.day > v_today - 14 order by 1);
    v_streak.rests := array(select d.day from unnest(v_streak.rests || coalesce(v_missed, '{}')) as d (day) where d.day >= (date_trunc('month', v_today::timestamp) - interval '1 month')::date order by 1);
    v_streak.rings_at := private.streak_ring(v_streak);
    update private.streaks s set days = v_streak.days, best = v_streak.best, last_on = v_streak.last_on, came = v_streak.came, rests = v_streak.rests, rings_at = v_streak.rings_at where s.nest_id = v_nest;
  end if;

  select count(*) into v_bills from public.movements m where m.nest_id = v_nest and m.due_on is not null and m.moved_on <= m.due_on and (m.source = 'shared' or m.household);
  select count(*) into v_eggs from public.goals g where g.nest_id = v_nest and g.saved >= g.target;
  insert into private.decor (nest_id, id) select v_nest, p.id from private.prizes() p
    where case p.kind when 'streak' then v_streak.best when 'bills' then v_bills else v_eggs end >= p.goal on conflict (nest_id, id) do nothing;

  return jsonb_build_object(
    'on', v_today, 'days', v_streak.days, 'best', v_streak.best, 'lastOn', v_streak.last_on, 'came', v_streak.came, 'rests', v_streak.rests,
    'theirs', coalesce(v_theirs, false), 'nudged', coalesce(v_me.nudged_on = v_today, false), 'bills', v_bills, 'eggs', v_eggs,
    'prizes', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'at', d.won_at, 'shown', d.shown, 'fresh', d.won_at > v_me.cheered_at) order by d.won_at, d.id) from private.decor d where d.nest_id = v_nest), '[]')
  );
end $$;

create function public.show_decor(p_id text, p_shown boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.decor d set shown = p_shown where d.nest_id = private.my_nest() and d.id = p_id;
  return found;
end $$;

create function public.cheer_decor(p_until timestamptz) returns void
language sql security definer set search_path = '' as $$
  update private.visits set cheered_at = greatest(cheered_at, least(p_until, clock_timestamp())) where user_id = auth.uid()
$$;

-- Le avisa a la pareja que falta por entrar, máximo una vez al día. Es falso si la pareja no tiene avisos.
create function public.nudge_partner() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_nest uuid := private.my_nest();
  v_today date;
  v_name text;
  v_mate uuid;
  v_seen date;
  v_streak private.streaks;
begin
  select (now() at time zone n.timezone)::date, me.bird_name, mate.user_id, v.seen_on into v_today, v_name, v_mate, v_seen
    from public.members me join public.nests n on n.id = me.nest_id join public.members mate on mate.nest_id = me.nest_id and mate.user_id <> me.user_id left join private.visits v on v.user_id = mate.user_id
    where me.user_id = v_user;
  if v_mate is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if v_seen = v_today then return true; end if;
  if not exists (select 1 from private.devices d where d.user_id = v_mate and d.streak) then return false; end if;

  insert into private.visits as v (user_id, nudged_on) values (v_user, v_today) on conflict (user_id) do update set nudged_on = excluded.nudged_on where v.nudged_on is distinct from excluded.nudged_on;
  if not found then return true; end if;

  select * into v_streak from private.streaks where nest_id = v_nest;
  insert into private.alerts (user_id, at, kind, title, body)
    values (v_mate, now(), 'streak', v_name || ' te espera en el nido', case when private.streak_rests(v_streak, v_today) is null then 'Si hoy entran los dos, empieza la racha.' else 'Entra hoy y la racha llega a ' || v_streak.days + 1 || ' días.' end)
    on conflict (user_id, at, title) do nothing;
  begin
    perform private.ring_alerts();
  exception when others then
    -- Si no sale de una vez, sale con los del próximo minuto.
    raise warning 'aviso de la racha: %', sqlerrm;
  end;
  return true;
end $$;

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
  insert into private.decor (nest_id, id, won_at, shown) select v_new, d.id, d.won_at, d.shown from private.decor d where d.nest_id = v_old on conflict do nothing;
  update public.nests n set market_budget = o.market_budget from public.nests o where n.id = v_new and o.id = v_old and n.market_budget = 0;
  update public.members set nest_id = v_new, seat = v_seat, joined_at = now() where user_id = p_user;
  delete from public.nests where id = v_old;
  -- Empiezan la racha juntos, y lo que cada quien ya había ganado no se vuelve a celebrar.
  perform private.clear_streak(v_new);
  insert into private.visits (user_id, cheered_at) select m.user_id, now() from public.members m where m.nest_id = v_new on conflict (user_id) do update set cheered_at = excluded.cheered_at;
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
  -- Los adornos les quedan a los dos.
  insert into private.decor (nest_id, id, won_at, shown) select v_new, d.id, d.won_at, d.shown from private.decor d where d.nest_id = v_old;
  perform private.clear_streak(v_old);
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
  perform private.clear_streak(v_nest);
  delete from public.members where user_id = old.id;
  delete from public.nests n where n.id = v_nest and not exists (select 1 from public.members m where m.nest_id = n.id);
  return old;
end $$;

alter table private.alerts drop constraint alerts_kind_check, add constraint alerts_kind_check check (kind in ('bills', 'dates', 'goals', 'notes', 'chores', 'streak'));
alter table private.devices add column streak boolean not null default true;

drop function public.save_device(text, text, text, boolean, boolean);
create function public.save_device(p_endpoint text, p_p256dh text, p_auth text, p_notes boolean default null, p_chores boolean default null, p_streak boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into private.devices as d (endpoint, user_id, p256dh, auth, notes, chores, streak) values (p_endpoint, v_user, p_p256dh, p_auth, coalesce(p_notes, true), coalesce(p_chores, true), coalesce(p_streak, true))
    on conflict (endpoint) do update set
      greeted_at = case when d.user_id = excluded.user_id then d.greeted_at end,
      -- Sin elección nueva se respeta la que ya tenía esa misma persona.
      notes = case when p_notes is null and d.user_id = excluded.user_id then d.notes else excluded.notes end,
      chores = case when p_chores is null and d.user_id = excluded.user_id then d.chores else excluded.chores end,
      streak = case when p_streak is null and d.user_id = excluded.user_id then d.streak else excluded.streak end,
      user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, saved_at = now();
  delete from private.devices where user_id = v_user and endpoint not in (select endpoint from private.devices where user_id = v_user order by saved_at desc, endpoint limit 5);
end $$;

-- Los de noticas, oficios y racha solo los crea el servidor: aquí ni se borran ni se aceptan.
create or replace function public.save_alerts(p_alerts jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_alerts) is distinct from 'array' or jsonb_array_length(p_alerts) > 60 then raise exception 'too_many_rows'; end if;
  -- Lo que ya llegó a su hora está por salir: no se toca.
  delete from private.alerts where user_id = v_user and at > now() and kind not in ('notes', 'chores', 'streak');
  insert into private.alerts (user_id, at, kind, title, body)
    select v_user, a.at, a.kind, a.title, a.body from jsonb_to_recordset(p_alerts) as a (at timestamptz, kind text, title text, body text)
    where a.at > now() and a.at < now() + interval '125 days' and coalesce(a.kind, '') not in ('notes', 'chores', 'streak')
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
    select t.id, t.kind, t.title, t.body, d.endpoint, d.p256dh, d.auth from taken t join private.devices d on d.user_id = t.user_id and case t.kind when 'notes' then d.notes when 'chores' then d.chores when 'streak' then d.streak else true end;
end $$;

-- A las 8 de la noche, si la racha todavía se puede salvar, le avisa a quien no ha entrado.
create function private.call_streaks() returns void
language plpgsql security definer set search_path = '' as $$
begin
  with due as (
    select s.nest_id, s.days, s.last_on, s.rings_at as at, (s.rings_at at time zone n.timezone)::date as day
      from private.streaks s join public.nests n on n.id = s.nest_id where s.rings_at <= now() order by s.rings_at limit 500 for update of s skip locked
  ), moved as (
    update private.streaks s set rings_at = private.streak_ring(s) from due where s.nest_id = due.nest_id
  )
  insert into private.alerts (user_id, at, kind, title, body)
    select m.user_id, d.at, 'streak', 'No dejen apagar la racha', case when d.days = 1 then 'Va 1 día' else 'Van ' || d.days || ' días' end || ' y hoy faltas tú.'
      from due d join public.members m on m.nest_id = d.nest_id left join private.visits v on v.user_id = m.user_id
      where d.at > now() - interval '1 hour' and d.last_on < d.day and v.seen_on is distinct from d.day and exists (select 1 from private.devices p where p.user_id = m.user_id and p.streak)
    on conflict (user_id, at, title) do nothing;
exception when others then
  -- Si esto falla, los demás avisos salen igual.
  raise warning 'avisos de la racha: %', sqlerrm;
end $$;

create or replace function private.ring_alerts() returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_sender text;
begin
  perform private.call_chores();
  perform private.call_streaks();
  delete from private.alerts a where a.at < now() - interval '2 hours' or (a.at <= now() and not exists (select 1 from private.devices d where d.user_id = a.user_id));
  if not exists (select 1 from private.alerts a where a.at <= now() and a.tries < 3 and (a.taken_at is null or a.taken_at < now() - interval '3 minutes')) then return; end if;
  select s.url, s.sender into v_url, v_sender from private.push_setup s;
  if v_url is null then return; end if;
  perform net.http_post(url := v_url, body := '{"do":"send"}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-quenido-sender', v_sender), timeout_milliseconds := 20000);
end $$;

revoke all on function private.prizes(), private.streak_rests(private.streaks, date), private.streak_ring(private.streaks), private.clear_streak(uuid), private.call_streaks() from public, anon, authenticated;
revoke all on function public.visit(), public.show_decor(text, boolean), public.cheer_decor(timestamptz), public.nudge_partner(), public.save_device(text, text, text, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.visit(), public.show_decor(text, boolean), public.cheer_decor(timestamptz), public.nudge_partner(), public.save_device(text, text, text, boolean, boolean, boolean) to authenticated;
notify pgrst, 'reload schema';
