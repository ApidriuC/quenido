-- Cuánta plata le tocó a cada bolsillo desde ese mes; vale hasta la siguiente fila.
create table private.budgets (
  nest_id uuid references public.nests (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  month date not null,
  amount bigint not null,
  saving bigint not null default 0,
  check (num_nonnulls(nest_id, user_id) = 1),
  unique nulls not distinct (nest_id, user_id, month)
);
create index budgets_user on private.budgets (user_id, month);
alter table private.budgets enable row level security;

create function private.this_month(p_nest uuid) returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone timezone)::date from public.nests where id = p_nest
$$;

create function private.note_budget(p_nest uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_nest public.nests;
  v_month date := private.this_month(p_nest);
  v_first bigint;
  v_second bigint;
  v_income bigint;
  v_rest bigint;
  v_percent integer;
  v_share bigint;
begin
  -- Hace fila: si los dos cambian algo a la vez, el segundo calcula con lo que dejó el primero.
  select * into v_nest from public.nests where id = p_nest for no key update;
  if not found then return; end if;
  select sum(income) filter (where seat = 1), sum(income) filter (where seat = 2) into v_first, v_second
    from public.members where nest_id = p_nest;
  v_income := coalesce(v_first, 0) + coalesce(v_second, 0);
  v_rest := greatest(0, v_income - v_nest.home_amount - v_nest.saving_amount);
  v_percent := case
    when v_second is null then 100
    when v_first is null then 0
    when v_nest.split_mode = 'half' then 50
    when v_nest.split_mode = 'custom' then v_nest.split_percent
    when v_income = 0 then 50
    else round(v_first * 100.0 / v_income) end;
  v_share := round(v_rest * v_percent / 100.0);

  insert into private.budgets as b (nest_id, month, amount, saving) values (p_nest, v_month, v_nest.home_amount, v_nest.saving_amount)
    on conflict (nest_id, user_id, month) do update set amount = excluded.amount, saving = excluded.saving;
  insert into private.budgets as b (user_id, month, amount)
    select user_id, v_month, case seat when 1 then v_share else v_rest - v_share end from public.members where nest_id = p_nest
    on conflict (nest_id, user_id, month) do update set amount = excluded.amount;
end $$;

create function private.watch_nest() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.note_budget(new.id);
  return null;
end $$;
create trigger watch_nest after insert or update of home_amount, saving_amount, split_mode, split_percent on public.nests
  for each row execute function private.watch_nest();

create function private.watch_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and (tg_op = 'DELETE' or new.nest_id <> old.nest_id) then perform private.note_budget(old.nest_id); end if;
  if tg_op <> 'DELETE' then perform private.note_budget(new.nest_id); end if;
  return null;
end $$;
create trigger watch_member after insert or delete or update of income, seat, nest_id on public.members
  for each row execute function private.watch_member();

-- Lo que quedó al empezar el mes: con p_user es el bolsillo de esa persona, sin él es el fondo.
create function private.left_before(p_nest uuid, p_user uuid, p_month date) returns table (total bigint, saving bigint)
language sql stable set search_path = '' as $$
  with plans as (
    select b.month, b.amount, b.saving from private.budgets b where case when p_user is null then b.nest_id = p_nest else b.user_id = p_user end
  ), moves as (
    select date_trunc('month', m.moved_on)::date as month,
        sum(case m.flow when 'in' then m.amount else -m.amount end) as net,
        coalesce(sum(m.amount) filter (where m.to_goal), 0) as eggs,
        bool_or(m.flow = 'in') as gained
      from public.movements m
      where m.nest_id = p_nest and m.moved_on < p_month and m.moved_on >= (select min(month) from plans)
        and case when p_user is null then m.source = 'shared' else m.source = 'own' and m.owner_id = p_user end
      group by 1
  ), months as (
    -- Se cuenta desde el primer mes en que entró plata, para no empezar con una deuda de cuando aún no armaban el fondo.
    select generate_series(
      (select min(month) from (select month from plans where amount > 0 or saving > 0 union all select month from moves where gained) x),
      least(p_month, date '2100-01-01') - interval '1 month', interval '1 month')::date as month
  ), changes as (
    select n.month, coalesce(r.amount, 0) + coalesce(r.saving, 0) + coalesce(m.net, 0) as change, coalesce(r.saving, 0) - coalesce(m.eggs, 0) as pocket
      from months n
      left join moves m using (month)
      left join lateral (select amount, saving from plans where plans.month <= n.month order by plans.month desc limit 1) r on true
  ), running as (
    select change, pocket, sum(pocket) over (order by month) as level from changes
  )
  -- Lo de ahorrar nunca baja de cero: restar el punto más bajo equivale a volver a cero cada mes que se pasaron.
  select coalesce(sum(change), 0)::bigint, coalesce(sum(pocket) - least(0, min(level)), 0)::bigint from running
$$;

create function public.month_totals(p_month date) returns table (shared bigint, saving bigint, own bigint, put jsonb)
language sql stable security definer set search_path = '' as $$
  select s.total - s.saving, s.saving, o.total, coalesce((
      select jsonb_object_agg(goal_id, amount) from (
        select m.goal_id, sum(m.amount) as amount from public.movements m
          where m.nest_id = me.nest_id and m.goal_id is not null
            and m.moved_on >= date_trunc('month', p_month) and m.moved_on < date_trunc('month', p_month) + interval '1 month'
          group by m.goal_id) x), '{}')
    from (select nest_id, user_id from public.members where user_id = auth.uid()) me,
      lateral private.left_before(me.nest_id, null, date_trunc('month', p_month)::date) s,
      lateral private.left_before(me.nest_id, me.user_id, date_trunc('month', p_month)::date) o
$$;
revoke all on function public.month_totals(date) from public, anon;
grant execute on function public.month_totals(date) to authenticated;
