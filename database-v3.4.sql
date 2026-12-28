-- Versão 3.4: ranking. Pode repetir sem perder dados.
alter table public.profiles add column if not exists show_in_ranking boolean not null default true;
create table if not exists public.phrase_bank(en text primary key, pt text not null);
alter table public.phrase_bank enable row level security;
insert into public.phrase_bank values ('How are you today?','Como você está hoje?'),('I am very tired.','Estou muito cansado.'),('Where is the bathroom?','Onde fica o banheiro?'),('I like your shoes.','Gostei dos seus sapatos.'),('Can you help me, please?','Pode me ajudar, por favor?'),('I don''t understand.','Eu não entendo.'),('What time is it?','Que horas são?'),('My name is Anna.','Meu nome é Anna.'),('I live in Brazil.','Eu moro no Brasil.'),('She has two brothers.','Ela tem dois irmãos.'),('It is very hot today.','Está muito quente hoje.'),('I want a glass of water.','Quero um copo de água.'),('How much is this?','Quanto custa isto?'),('See you tomorrow.','Até amanhã.'),('I wake up early.','Eu acordo cedo.'),('We are going home.','Estamos indo para casa.'),('He works at night.','Ele trabalha à noite.'),('Do you speak English?','Você fala inglês?'),('I am hungry.','Estou com fome.'),('The door is open.','A porta está aberta.'),('I love this song.','Amo esta música.'),('Please speak slowly.','Fale devagar, por favor.'),('Where do you live?','Onde você mora?'),('Today is my birthday.','Hoje é meu aniversário.'),('I have a small dog.','Tenho um cachorro pequeno.'),('Let''s eat together.','Vamos comer juntos.'),('I am learning English.','Estou aprendendo inglês.'),('This food is delicious.','Esta comida está deliciosa.'),('I need to sleep.','Preciso dormir.'),('Have a nice weekend.','Tenha um bom fim de semana.'),('I''ve been waiting for an hour.','Estou esperando há uma hora.'),('Could you say that again?','Poderia repetir isso?'),('I''m looking forward to the trip.','Estou ansioso pela viagem.'),('It depends on the weather.','Depende do tempo.'),('I used to play soccer.','Eu costumava jogar futebol.'),('We ran out of coffee.','Nosso café acabou.'),('I''ll get back to you later.','Te respondo mais tarde.'),('She is good at math.','Ela é boa em matemática.'),('I haven''t decided yet.','Ainda não decidi.'),('You should have told me.','Você deveria ter me contado.'),('I''m not in the mood today.','Não estou no clima hoje.'),('It''s worth trying.','Vale a pena tentar.'),('Can I borrow your charger?','Pode me emprestar seu carregador?'),('I forgot to lock the door.','Esqueci de trancar a porta.'),('He made up his mind.','Ele tomou uma decisão.'),('We have to hurry up.','Temos que nos apressar.'),('I''m used to waking up early.','Estou acostumado a acordar cedo.'),('Let me know what you think.','Me diga o que você acha.'),('The meeting was called off.','A reunião foi cancelada.'),('I can''t afford it right now.','Não tenho dinheiro para isso agora.'),('She turned down the offer.','Ela recusou a oferta.'),('It took me a while.','Demorei um pouco.'),('I''d rather stay home.','Prefiro ficar em casa.'),('Have you ever been abroad?','Você já esteve no exterior?'),('I''m just looking around.','Estou só olhando.'),('Don''t give up so easily.','Não desista tão facilmente.'),('We get along very well.','Nós nos damos muito bem.'),('I didn''t mean to hurt you.','Não quis te magoar.'),('The bus was running late.','O ônibus estava atrasado.'),('It makes no sense to me.','Isso não faz sentido para mim.'),('Had I known, I would have left.','Se eu soubesse, teria ido embora.'),('That goes without saying.','Nem precisa dizer.'),('I''ll have to take a rain check.','Vou ter que deixar para outro dia.'),('She has a knack for languages.','Ela leva jeito para idiomas.'),('Let''s not jump to conclusions.','Não vamos tirar conclusões precipitadas.'),('It''s high time we acted.','Já passou da hora de agirmos.'),('He barely made it on time.','Ele quase não chegou a tempo.'),('I couldn''t care less.','Não estou nem aí.'),('The plan fell through.','O plano não deu certo.'),('We should play it by ear.','Devemos decidir conforme a situação.'),('Not only did he lie, he fled.','Ele não só mentiu, como fugiu.'),('I''m on the fence about it.','Estou em dúvida sobre isso.'),('It slipped my mind completely.','Esqueci completamente.'),('You''re barking up the wrong tree.','Você está culpando a pessoa errada.'),('The odds are against us.','As chances estão contra nós.'),('I wish you had warned me.','Queria que você tivesse me avisado.'),('She brushed off the criticism.','Ela ignorou as críticas.'),('We need to think outside the box.','Precisamos pensar fora da caixa.'),('It''s easier said than done.','Falar é mais fácil que fazer.'),('He is bound to succeed.','Ele com certeza vai ter sucesso.'),('I''d sooner quit than cheat.','Prefiro desistir a trapacear.'),('They came up against resistance.','Eles encontraram resistência.'),('Keep me in the loop.','Me mantenha informado.'),('That was a close call.','Essa foi por pouco.'),('Little did we know the truth.','Mal sabíamos a verdade.'),('I can''t put up with this noise.','Não aguento este barulho.'),('Cut to the chase, please.','Vá direto ao ponto, por favor.'),('The news took me by surprise.','A notícia me pegou de surpresa.'),('He tends to overthink things.','Ele tende a pensar demais.'),('All things considered, it went well.','No geral, correu bem.') on conflict(en) do nothing;

-- Só grava no próprio dia, e resposta dada não pode ser trocada.
create or replace function public.lock_answers() returns trigger language plpgsql as $$
begin
 if tg_table_name='exercises' then
  if new.questions<>old.questions or jsonb_array_length(new.answers)<jsonb_array_length(old.answers)
   or exists(select 1 from jsonb_array_elements(old.answers) with ordinality o(v,i) where new.answers->(i::int-1) is distinct from v)
  then raise exception 'locked'; end if;
 elsif old.data->>'choice' is not null or (new.data-'choice')<>(old.data-'choice') then raise exception 'locked';
 end if;
 return new;
end $$;
drop trigger if exists lock_exercises on public.exercises;
create trigger lock_exercises before update on public.exercises for each row execute function public.lock_answers();
drop policy if exists "own exercises" on public.exercises;
create policy "own exercises" on public.exercises for select to authenticated using(user_id=auth.uid());
drop policy if exists "exercises insert" on public.exercises;
create policy "exercises insert" on public.exercises for insert to authenticated with check(user_id=auth.uid() and day=(now() at time zone 'America/Fortaleza')::date);
drop policy if exists "exercises update" on public.exercises;
create policy "exercises update" on public.exercises for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and day=(now() at time zone 'America/Fortaleza')::date);
revoke delete on public.exercises from authenticated;
drop trigger if exists lock_phrase_days on public.phrase_days;
create trigger lock_phrase_days before update on public.phrase_days for each row execute function public.lock_answers();
drop policy if exists "own phrases" on public.phrase_days;
create policy "own phrases" on public.phrase_days for select to authenticated using(user_id=auth.uid());
drop policy if exists "phrase_days insert" on public.phrase_days;
create policy "phrase_days insert" on public.phrase_days for insert to authenticated with check(user_id=auth.uid() and day=(now() at time zone 'America/Fortaleza')::date);
drop policy if exists "phrase_days update" on public.phrase_days;
create policy "phrase_days update" on public.phrase_days for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and day=(now() at time zone 'America/Fortaleza')::date);
revoke delete on public.phrase_days from authenticated;

create or replace function public.get_ranking(p_week boolean default true)
returns table(name text, avatar_url text, points bigint, is_me boolean)
language sql security definer set search_path=public as $$
 with since as (select case when p_week then date_trunc('week',(now() at time zone 'America/Fortaleza')::date)::date else date '2000-01-01' end d),
 pts as (
  select e.user_id, least(5,count(distinct x.item->>'q')) n
  from exercises e cross join since
  cross join lateral jsonb_array_elements(e.questions) with ordinality x(item,i)
  cross join lateral (select x.item->'options'->>((e.answers->>(x.i::int-1))::int) pick) c
  where e.day>=since.d and e.answers->(x.i::int-1)=x.item->'a'
   and exists(select 1 from (
     select english_word en,portuguese_translation pt from word_bank
     union all select english_word,portuguese_translation from words w where w.user_id=e.user_id) b
    where (b.en=x.item->>'q' and b.pt=c.pick) or (b.pt=x.item->>'q' and b.en=c.pick))
  group by e.user_id,e.day
  union all
  select f.user_id,1 from phrase_days f join phrase_bank b on b.en=f.data->>'en' and b.pt=f.data->>'choice', since where f.day>=since.d)
 select p.name,
  case when p.avatar_url like 'https://%.supabase.co/storage/v1/object/public/avatars/%' then p.avatar_url end,
  sum(pts.n)::bigint, p.id=auth.uid()
 from pts join profiles p on p.id=pts.user_id
 where p.show_in_ranking group by p.id order by 3 desc, p.name
$$;
revoke execute on function public.get_ranking(boolean) from public, anon;
grant execute on function public.get_ranking(boolean) to authenticated;
