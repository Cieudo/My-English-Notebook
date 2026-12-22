-- Execute no SQL Editor do seu projeto Supabase.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text unique not null,
  created_at timestamptz not null default now()
);
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
 insert into public.profiles(id,name,email)
 values(new.id,coalesce(new.raw_user_meta_data->>'name','Estudante'),new.email)
 on conflict(id) do update set email=excluded.email;
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create table if not exists public.words (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 english_word text not null,
 portuguese_translation text not null,
 pronunciation text,
 grammatical_class text,
 example_sentence text,
 sentence_translation text,
 notes text,
 category text,
 mastery_level text not null default 'learning' check(mastery_level in ('learning','known','mastered')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.daily_word_entries (
 id uuid primary key default gen_random_uuid(),
 english_word text not null,
 portuguese_translation text not null,
 pronunciation text,
 grammatical_class text,
 example_sentence text,
 sentence_translation text,
 created_at timestamptz not null default now()
);
create table if not exists public.daily_words (
 id uuid primary key default gen_random_uuid(),
 word_id uuid not null references public.daily_word_entries(id) on delete restrict,
 display_date date not null unique,
 learning_tip text
);
create table if not exists public.shared_words (
 id uuid primary key default gen_random_uuid(),
 word_id uuid not null references public.words(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 receiver_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','declined')),
 created_at timestamptz not null default now(),
 unique(word_id,receiver_id)
);
alter table public.profiles enable row level security;
alter table public.words enable row level security;
alter table public.daily_word_entries enable row level security;
alter table public.daily_words enable row level security;
alter table public.shared_words enable row level security;

create policy "profile read own" on public.profiles for select to authenticated using (id=auth.uid());
create policy "profile update own" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy "users insert own words" on public.words for insert to authenticated with check(user_id=auth.uid());
create policy "users read own words" on public.words for select to authenticated using(user_id=auth.uid());
create policy "users update own words" on public.words for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "users delete own words" on public.words for delete to authenticated using(user_id=auth.uid());
create policy "authenticated read daily words" on public.daily_word_entries for select to authenticated using(true);
create policy "authenticated read daily schedule" on public.daily_words for select to authenticated using(true);
create policy "sender or receiver read shares" on public.shared_words for select to authenticated using(sender_id=auth.uid() or receiver_id=auth.uid());
create policy "sender creates share" on public.shared_words for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.words w where w.id=word_id and w.user_id=auth.uid()));
create policy "receiver updates share" on public.shared_words for update to authenticated using(receiver_id=auth.uid()) with check(receiver_id=auth.uid());
create policy "sender deletes share" on public.shared_words for delete to authenticated using(sender_id=auth.uid());

-- Exemplo de palavra do dia (ajuste a data e insira uma palavra por dia).
insert into public.daily_word_entries(english_word,portuguese_translation,pronunciation,grammatical_class,example_sentence,sentence_translation)
values('Actually','Na verdade','ék-tchu-a-li','Advérbio','I actually enjoy learning English.','Na verdade, eu gosto de aprender inglês.')
returning id;
-- Copie o ID retornado e substitua abaixo pela data desejada.
-- insert into public.daily_words(word_id,display_date,learning_tip) values('COLE-O-ID-AQUI','2026-12-22','Actually não significa atualmente: é um falso cognato.');
