create table private.push_setup (
  only_one boolean primary key default true check (only_one),
  public_key text not null,
  private_key jsonb not null,
  url text not null,
  sender text not null default encode(extensions.gen_random_bytes(32), 'hex')
);

-- El servidor le escribe a esta dirección, así que solo se aceptan las de los servicios de avisos conocidos.
create table private.devices (
  endpoint text primary key check (length(endpoint) <= 1000 and endpoint ~ '^https://(([a-z0-9-]+\.)*push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)/[A-Za-z0-9_./:=%?&+~-]+$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  greeted_at timestamptz,
  saved_at timestamptz not null default now()
);
create index on private.devices (user_id);

create table private.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null,
  kind text not null check (kind in ('bills', 'dates', 'goals')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) <= 600),
  tries smallint not null default 0,
  taken_at timestamptz,
  unique (user_id, at, title)
);
create index on private.alerts (at);

alter table private.push_setup enable row level security;
alter table private.devices enable row level security;
alter table private.alerts enable row level security;

create function public.save_device(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into private.devices as d (endpoint, user_id, p256dh, auth) values (p_endpoint, v_user, p_p256dh, p_auth)
    on conflict (endpoint) do update set
      greeted_at = case when d.user_id = excluded.user_id then d.greeted_at end,
      user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, saved_at = now();
  delete from private.devices where user_id = v_user and endpoint not in (select endpoint from private.devices where user_id = v_user order by saved_at desc, endpoint limit 5);
end $$;

create function public.save_alerts(p_alerts jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_alerts) is distinct from 'array' or jsonb_array_length(p_alerts) > 60 then raise exception 'too_many_rows'; end if;
  -- Lo que ya llegó a su hora está por salir: no se toca.
  delete from private.alerts where user_id = v_user and at > now();
  insert into private.alerts (user_id, at, kind, title, body)
    select v_user, a.at, a.kind, a.title, a.body from jsonb_to_recordset(p_alerts) as a (at timestamptz, kind text, title text, body text)
    where a.at > now() and a.at < now() + interval '125 days'
    on conflict (user_id, at, title) do nothing;
end $$;

create function public.push_setup(p_public text default null, p_private jsonb default null, p_url text default null) returns table (public_key text, private_key jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  if p_public is not null then
    insert into private.push_setup (public_key, private_key, url) values (p_public, p_private, p_url) on conflict (only_one) do nothing;
  end if;
  return query select s.public_key, s.private_key from private.push_setup s;
end $$;

create function public.take_greeting(p_user uuid, p_endpoint text) returns table (endpoint text, p256dh text, auth text)
language sql security definer set search_path = '' as $$
  update private.devices d set greeted_at = now()
    where d.user_id = p_user and d.endpoint = p_endpoint and (d.greeted_at is null or d.greeted_at < now() - interval '1 minute')
    returning d.endpoint, d.p256dh, d.auth;
$$;

create function public.take_alerts(p_sender text) returns table (id uuid, kind text, title text, body text, endpoint text, p256dh text, auth text)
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
    select t.id, t.kind, t.title, t.body, d.endpoint, d.p256dh, d.auth from taken t join private.devices d on d.user_id = t.user_id;
end $$;

create function public.finish_alerts(p_sent uuid[], p_gone text[]) returns void
language sql security definer set search_path = '' as $$
  delete from private.alerts where id = any (p_sent);
  delete from private.devices where endpoint = any (p_gone);
$$;

create function private.ring_alerts() returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_sender text;
begin
  delete from private.alerts a where a.at < now() - interval '2 hours' or (a.at <= now() and not exists (select 1 from private.devices d where d.user_id = a.user_id));
  if not exists (select 1 from private.alerts a where a.at <= now() and a.tries < 3 and (a.taken_at is null or a.taken_at < now() - interval '3 minutes')) then return; end if;
  select s.url, s.sender into v_url, v_sender from private.push_setup s;
  if v_url is null then return; end if;
  perform net.http_post(url := v_url, body := '{"do":"send"}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-quenido-sender', v_sender), timeout_milliseconds := 20000);
end $$;

revoke all on private.push_setup, private.devices, private.alerts from public, anon, authenticated;
revoke all on function private.ring_alerts() from public, anon, authenticated;
revoke all on function public.save_device(text, text, text), public.save_alerts(jsonb), public.push_setup(text, jsonb, text), public.take_greeting(uuid, text), public.take_alerts(text), public.finish_alerts(uuid[], text[]) from public, anon, authenticated;
grant execute on function public.save_device(text, text, text), public.save_alerts(jsonb) to authenticated;
grant execute on function public.push_setup(text, jsonb, text), public.take_greeting(uuid, text), public.take_alerts(text), public.finish_alerts(uuid[], text[]) to service_role;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net with schema extensions;
    perform cron.schedule('quenido-avisos', '* * * * *', 'select private.ring_alerts()');
    perform cron.schedule('quenido-limpieza', '30 8 * * *', $clean$delete from cron.job_run_details where end_time < now() - interval '2 days'$clean$);
  end if;
end $$;
