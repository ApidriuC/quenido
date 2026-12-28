create table private.request_counts (
  user_id uuid not null references auth.users (id) on delete cascade,
  span text not null,
  started_at timestamptz not null,
  hits integer not null,
  primary key (user_id, span)
);
alter table private.request_counts enable row level security;

create function private.reject(p_status integer, p_message text) returns void
language plpgsql set search_path = '' as $$
begin
  raise sqlstate 'PGRST' using
    message = json_build_object('code', p_message, 'message', p_message)::text,
    detail = json_build_object('status', p_status, 'headers', json_build_object('Retry-After', '60'))::text;
end $$;

create function private.check_request() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_role text := current_setting('role', true);
  v_limit record;
  v_hits integer;
begin
  if v_role = 'service_role' then return; end if;
  if v_user is null or v_role <> 'authenticated' then perform private.reject(401, 'login_needed'); end if;
  if coalesce(current_setting('request.method', true), 'GET') in ('GET', 'HEAD') then return; end if;

  for v_limit in select * from (values ('minute', 60), ('hour', 900)) as l (span, top) loop
    insert into private.request_counts as c (user_id, span, started_at, hits)
      values (v_user, v_limit.span, date_trunc(v_limit.span, now()), 1)
      on conflict (user_id, span) do update set
        hits = case when c.started_at = excluded.started_at then c.hits + 1 else 1 end,
        started_at = excluded.started_at
      returning hits into v_hits;
    if v_hits > v_limit.top then perform private.reject(429, 'too_many_requests'); end if;
  end loop;
end $$;

create function private.cap_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_count bigint;
begin
  execute format('select count(*) from public.%I where nest_id = $1 and %I = $2', tg_table_name, tg_argv[1])
    into v_count using new.nest_id, (to_jsonb(new) ->> tg_argv[1])::uuid;
  if v_count >= tg_argv[0]::bigint then raise exception 'too_many_rows'; end if;
  return new;
end $$;

create trigger cap_rows before insert on public.bills for each row execute function private.cap_rows('100', 'owner_id');
create trigger cap_rows before insert on public.movements for each row execute function private.cap_rows('20000', 'owner_id');
create trigger cap_rows before insert on public.events for each row execute function private.cap_rows('500', 'nest_id');
create trigger cap_rows before insert on public.goals for each row execute function private.cap_rows('50', 'nest_id');
create trigger cap_rows before insert on public.notes for each row execute function private.cap_rows('1000', 'author_id');

create function private.cap_batch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from added) > 50 then raise exception 'too_many_rows'; end if;
  return null;
end $$;

create trigger cap_batch after insert on public.bills referencing new table as added for each statement execute function private.cap_batch();
create trigger cap_batch after insert on public.movements referencing new table as added for each statement execute function private.cap_batch();
create trigger cap_batch after insert on public.events referencing new table as added for each statement execute function private.cap_batch();
create trigger cap_batch after insert on public.goals referencing new table as added for each statement execute function private.cap_batch();
create trigger cap_batch after insert on public.notes referencing new table as added for each statement execute function private.cap_batch();

revoke all on all tables in schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_nest() to authenticated;
grant execute on function private.check_request() to anon, authenticated, service_role;
grant usage on schema private to service_role;

alter role authenticator set pgrst.db_pre_request = 'private.check_request';
alter role authenticated set statement_timeout = '5s';
notify pgrst, 'reload config';
