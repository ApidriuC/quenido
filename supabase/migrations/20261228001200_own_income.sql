create or replace function private.note_budget(p_nest uuid) returns void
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
  if v_nest.home_amount = 0 and v_nest.saving_amount = 0 then
    v_share := coalesce(v_first, 0);
  else
    v_share := round(v_rest * v_percent / 100.0);
  end if;

  insert into private.budgets as b (nest_id, month, amount, saving) values (p_nest, v_month, v_nest.home_amount, v_nest.saving_amount)
    on conflict (nest_id, user_id, month) do update set amount = excluded.amount, saving = excluded.saving;
  insert into private.budgets as b (user_id, month, amount)
    select user_id, v_month, case seat when 1 then v_share else v_rest - v_share end from public.members where nest_id = p_nest
    on conflict (nest_id, user_id, month) do update set amount = excluded.amount;
end $$;

-- Corrige lo ya guardado: los meses cerrados solo de quienes nunca han tenido fondo, y el mes actual de todos.
update private.budgets b set amount = m.income
  from public.members m
  where b.user_id = m.user_id
    and not exists (select 1 from private.budgets f where f.nest_id = m.nest_id and (f.amount > 0 or f.saving > 0));
select private.note_budget(id) from public.nests;
