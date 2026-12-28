alter table public.goals add unique (id, nest_id);

alter table public.movements
  add column goal_id uuid,
  add column to_goal boolean not null default false,
  add foreign key (goal_id, nest_id) references public.goals (id, nest_id) on update cascade on delete set null (goal_id),
  add check (not to_goal or flow = 'out'),
  add check (goal_id is null or bill_id is null);
create index movements_goal on public.movements (goal_id) where goal_id is not null;
grant insert (goal_id) on public.movements to authenticated;

-- La marca queda aunque después borren la meta: así el aporte nunca se confunde con un gasto del hogar.
create function private.mark_contribution() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.to_goal := new.goal_id is not null;
  return new;
end $$;
create trigger mark_contribution before insert on public.movements for each row execute function private.mark_contribution();

-- Mueve la plata del huevito junto con su movimiento; si solo se suelta de la meta, el huevito conserva lo aportado.
create function private.fill_goal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_goal uuid := case when tg_op = 'DELETE' then old.goal_id else new.goal_id end;
  v_more bigint := case tg_op when 'INSERT' then new.amount when 'DELETE' then -old.amount else new.amount - old.amount end;
begin
  if v_goal is null or v_more = 0 then return null; end if;
  update public.goals set saved = greatest(0, saved + v_more) where id = v_goal and (v_more < 0 or saved + v_more <= target);
  if not found and v_more > 0 then raise exception 'goal_full'; end if;
  return null;
end $$;
create trigger fill_goal after insert or delete or update of amount on public.movements for each row execute function private.fill_goal();
