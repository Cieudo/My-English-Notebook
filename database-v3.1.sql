-- Versão 3.1: exercício diário. Pode repetir sem perder dados.
create table if not exists public.exercises(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null, questions jsonb not null, answers jsonb not null default '[]',
 primary key(user_id,day));
alter table public.exercises enable row level security;
drop policy if exists "own exercises" on public.exercises;
create policy "own exercises" on public.exercises for all to authenticated
 using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select, insert, update on public.exercises to authenticated;
grant select on public.word_bank, public.user_daily to authenticated;
