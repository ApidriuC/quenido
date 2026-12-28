alter table public.profiles
  add column second_payday smallint check (second_payday between 1 and 31),
  add constraint two_paydays check (second_payday is null or (payday is not null and second_payday > payday));
grant update (second_payday) on public.profiles to authenticated;
notify pgrst, 'reload schema';
