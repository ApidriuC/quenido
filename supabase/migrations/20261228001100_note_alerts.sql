alter table private.alerts drop constraint alerts_kind_check, add constraint alerts_kind_check check (kind in ('bills', 'dates', 'goals', 'notes'));
alter table private.devices add column notes boolean not null default true;

create table private.note_bells (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rings_at timestamptz not null
);
alter table private.note_bells enable row level security;
revoke all on private.note_bells from public, anon, authenticated;

drop function public.save_device(text, text, text);
create function public.save_device(p_endpoint text, p_p256dh text, p_auth text, p_notes boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into private.devices as d (endpoint, user_id, p256dh, auth, notes) values (p_endpoint, v_user, p_p256dh, p_auth, coalesce(p_notes, true))
    on conflict (endpoint) do update set
      greeted_at = case when d.user_id = excluded.user_id then d.greeted_at end,
      -- Sin elección nueva se respeta la que ya tenía esa misma persona.
      notes = case when p_notes is null and d.user_id = excluded.user_id then d.notes else excluded.notes end,
      user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, saved_at = now();
  delete from private.devices where user_id = v_user and endpoint not in (select endpoint from private.devices where user_id = v_user order by saved_at desc, endpoint limit 5);
end $$;

-- Los avisos de noticas solo los crea el servidor: aquí ni se borran ni se aceptan.
create or replace function public.save_alerts(p_alerts jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_alerts) is distinct from 'array' or jsonb_array_length(p_alerts) > 60 then raise exception 'too_many_rows'; end if;
  -- Lo que ya llegó a su hora está por salir: no se toca.
  delete from private.alerts where user_id = v_user and at > now() and kind <> 'notes';
  insert into private.alerts (user_id, at, kind, title, body)
    select v_user, a.at, a.kind, a.title, a.body from jsonb_to_recordset(p_alerts) as a (at timestamptz, kind text, title text, body text)
    where a.at > now() and a.at < now() + interval '125 days' and a.kind is distinct from 'notes'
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
    select t.id, t.kind, t.title, t.body, d.endpoint, d.p256dh, d.auth from taken t join private.devices d on d.user_id = t.user_id and (t.kind <> 'notes' or d.notes);
end $$;

-- El primero sale de una vez; los que siguen se juntan y salen máximo cada 2 minutos.
-- Nunca lleva lo que dice la notica, porque se ve con la pantalla bloqueada.
create function private.tell_note() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_reader uuid; v_writer text; v_at timestamptz;
begin
  select r.user_id, w.bird_name into v_reader, v_writer
    from public.members w join public.members r on r.nest_id = w.nest_id and r.user_id <> w.user_id
    where w.user_id = new.author_id and w.nest_id = new.nest_id;
  if v_reader is null or not exists (select 1 from private.devices d where d.user_id = v_reader and d.notes) then return null; end if;

  update private.alerts set title = v_writer || ' te dejó varias noticas', body = 'Tócalo para leerlas.' where user_id = v_reader and kind = 'notes' and taken_at is null;
  if found then return null; end if;

  insert into private.note_bells as b (user_id, rings_at) values (v_reader, now())
    on conflict (user_id) do update set rings_at = greatest(now(), b.rings_at + interval '2 minutes') returning b.rings_at into v_at;
  insert into private.alerts (user_id, at, kind, title, body) values (v_reader, v_at, 'notes', v_writer || ' te dejó una notica', 'Tócalo para leerla.') on conflict (user_id, at, title) do nothing;
  if v_at <= now() then perform private.ring_alerts(); end if;
  return null;
exception when others then
  -- Si el aviso falla, la notica se guarda igual.
  raise warning 'aviso de notica: %', sqlerrm;
  return null;
end $$;
create trigger tell_note after insert on public.notes for each row execute function private.tell_note();

revoke all on function private.tell_note() from public, anon, authenticated;
revoke all on function public.save_device(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.save_device(text, text, text, boolean) to authenticated;
notify pgrst, 'reload schema';
