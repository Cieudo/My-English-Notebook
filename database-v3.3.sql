-- Versão 3.3: frase do dia. Pode repetir sem perder dados.
create table if not exists public.phrase_days(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null, data jsonb not null, primary key(user_id,day));
alter table public.phrase_days enable row level security;
drop policy if exists "own phrases" on public.phrase_days;
create policy "own phrases" on public.phrase_days for all to authenticated
 using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select, insert, update on public.phrase_days to authenticated;
