create table private.invites (
  nest_id uuid primary key references public.nests (id) on delete cascade,
  code_hash bytea not null unique,
  expires_at timestamptz not null
);

create table private.join_attempts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  fails smallint not null default 0,
  failed_at timestamptz,
  outcome text not null default 'invalid',
  locked_until timestamptz
);

create function private.new_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  v_alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_bytes bytea := uuid_send(gen_random_uuid());
  v_code text := '';
  v_byte integer;
begin
  -- Los bytes 6 y 8 de un uuid traen bits fijos, por eso no se usan.
  foreach v_byte in array array[0, 1, 2, 3, 4, 5, 7, 9] loop
    v_code := v_code || substr(v_alphabet, get_byte(v_bytes, v_byte) % 32 + 1, 1);
  end loop;
  return v_code;
end $$;

-- Quita el prefijo y perdona las confusiones de O con 0 y de I o L con 1.
create function private.hash_code(p_code text) returns bytea
language sql immutable set search_path = '' as $$
  select sha256(convert_to(translate(regexp_replace(c, '^NID[O0](?=.{8}$)', ''), 'OIL', '011'), 'UTF8'))
  from (select regexp_replace(upper(p_code), '[^0-9A-Z]', '', 'g') as c) x
$$;

create function public.create_invite() returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_nest uuid := private.my_nest();
  v_code text := private.new_code();
  v_expires timestamptz := now() + interval '24 hours';
begin
  perform 1 from public.nests where id = v_nest for update;
  if v_nest is null or private.my_nest() is distinct from v_nest then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from public.members m where m.nest_id = v_nest) > 1 then raise exception 'nest_full'; end if;
  insert into private.invites as i (nest_id, code_hash, expires_at) values (v_nest, private.hash_code(v_code), v_expires)
    on conflict (nest_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at;
  return query select 'NIDO-' || left(v_code, 4) || '-' || right(v_code, 4), v_expires;
end $$;

create function private.try_code(p_user uuid, p_code text) returns text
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
  update public.members set nest_id = v_new, seat = v_seat, joined_at = now() where user_id = p_user;
  delete from public.nests where id = v_old;
  delete from private.invites where nest_id = v_new;
  return 'joined';
end $$;

-- No responde nada a propósito: si diera el resultado, quien ataca podría verlo y provocar un error que borre el intento.
create function public.join_nest(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_try private.join_attempts;
  v_outcome text;
  v_fails smallint;
begin
  if private.my_nest() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into private.join_attempts (user_id) values (v_user) on conflict do nothing;
  select * into v_try from private.join_attempts where user_id = v_user for update;
  if v_try.locked_until > now() then return; end if;

  v_outcome := private.try_code(v_user, p_code);
  v_fails := case when v_try.failed_at > now() - interval '1 day' then v_try.fails else 0 end + (v_outcome = 'invalid')::integer;
  update private.join_attempts set
    outcome = v_outcome,
    fails = v_fails % 5,
    failed_at = case when v_outcome = 'invalid' then now() else v_try.failed_at end,
    locked_until = case when v_fails >= 5 then now() + interval '1 hour' end
    where user_id = v_user;
end $$;

create function public.join_result() returns text
language sql stable security definer set search_path = '' as $$
  select case when locked_until > now() then 'locked' else outcome end from private.join_attempts where user_id = auth.uid()
$$;

create function public.leave_nest() returns void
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
  update public.bills set nest_id = v_new where nest_id = v_old and personal and owner_id = v_user;
  update public.movements set nest_id = v_new, goal_id = null where nest_id = v_old and owner_id = v_user and source = 'own';
  delete from public.events where nest_id = v_old and anniversary;
  update public.members set nest_id = v_new, seat = 1, joined_at = now() where user_id = v_user;
  delete from private.invites where nest_id = v_old;
end $$;

create function private.forget_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_nest uuid;
begin
  select nest_id into v_nest from public.members where user_id = old.id;
  perform 1 from public.nests where id = v_nest for update;
  select nest_id into v_nest from public.members where user_id = old.id;
  -- Primero se sueltan de la meta: lo que esa persona puso se queda en el huevito.
  update public.movements set goal_id = null where owner_id = old.id and source = 'own' and goal_id is not null;
  delete from public.movements where owner_id = old.id and source = 'own';
  update public.events set anniversary = false where nest_id = v_nest and anniversary;
  delete from public.bills where owner_id = old.id and personal;
  delete from public.notes where author_id = old.id;
  delete from public.members where user_id = old.id;
  delete from public.nests n where n.id = v_nest and not exists (select 1 from public.members m where m.nest_id = n.id);
  return old;
end $$;
create trigger forget_user before delete on auth.users for each row execute function private.forget_user();

create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_last bigint;
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  select max((x ->> 'timestamp')::bigint) into v_last from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) x;
  if v_last is null or v_last < extract(epoch from now()) - 600 then raise exception 'login_again'; end if;
  delete from auth.users where id = auth.uid();
end $$;

alter table private.invites enable row level security;
alter table private.join_attempts enable row level security;
revoke all on function public.create_invite(), public.join_nest(text), public.join_result(), public.leave_nest(), public.delete_account() from public, anon;
grant execute on function public.create_invite(), public.join_nest(text), public.join_result(), public.leave_nest(), public.delete_account() to authenticated;
