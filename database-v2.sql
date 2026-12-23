-- Versão 2.0: execute UMA vez o arquivo inteiro no SQL Editor (pode repetir sem perder dados).
alter table public.profiles add column if not exists level text check(level in ('beginner','intermediate','advanced'));
alter table public.profiles add column if not exists avatar_url text;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
declare l text := new.raw_user_meta_data->>'level';
begin
 insert into public.profiles(id,name,email,level)
 values(new.id,coalesce(new.raw_user_meta_data->>'name','Estudante'),new.email,
   case when l in ('beginner','intermediate','advanced') then l end)
 on conflict(id) do update set email=excluded.email;
 return new;
end $$;

create table if not exists public.word_bank(
 id serial primary key, level text not null, english_word text not null unique,
 portuguese_translation text not null, example_sentence text, sentence_translation text);
create table if not exists public.user_daily(
 user_id uuid not null references auth.users(id) on delete cascade,
 word_id int not null references public.word_bank(id),
 day date not null, seq int not null check(seq between 1 and 3),
 primary key(user_id,word_id), unique(user_id,day,seq));
alter table public.word_bank enable row level security;
alter table public.user_daily enable row level security;

create or replace function public.daily_v2(p_skip boolean default false)
returns json language plpgsql security definer set search_path=public as $$
declare uid uuid:=auth.uid(); lvl text; today date:=(now() at time zone 'America/Fortaleza')::date;
 n int; w int; r json;
begin
 if uid is null then raise exception 'not authenticated'; end if;
 select level into lvl from profiles where id=uid;
 if lvl is null then return json_build_object('need_level',true); end if;
 perform pg_advisory_xact_lock(hashtext(uid::text));
 select coalesce(max(seq),0) into n from user_daily where user_id=uid and day=today;
 if n=0 or (p_skip and n<3) then
  select b.id into w from word_bank b where b.level=lvl
   and not exists(select 1 from user_daily d where d.user_id=uid and d.word_id=b.id)
   and not exists(select 1 from words m where m.user_id=uid and lower(m.english_word)=lower(b.english_word))
   order by random() limit 1;
  if w is not null then n:=n+1; insert into user_daily values(uid,w,today,n); end if;
 end if;
 select row_to_json(x) into r from (
  select b.*, d.day as display_date, 3-d.seq as skips_left,
   (select count(*) from (select day,row_number() over(order by day desc) rn
      from (select distinct day from user_daily where user_id=uid) a) s
     where s.day=today-(s.rn-1)::int) as streak
  from user_daily d join word_bank b on b.id=d.word_id
  where d.user_id=uid and d.day=today order by d.seq desc limit 1) x;
 return coalesce(r,json_build_object('empty',true));
end $$;
revoke execute on function public.daily_v2(boolean) from public, anon;
grant execute on function public.daily_v2(boolean) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',true,1048576,array['image/jpeg']) on conflict(id) do nothing;
drop policy if exists "own avatar" on storage.objects;
create policy "own avatar" on storage.objects for all to authenticated
 using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text)
 with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);

insert into public.word_bank(level,english_word,portuguese_translation,example_sentence,sentence_translation) values
('beginner','apple','maçã','I eat an apple.','Eu como uma maçã.'),
('beginner','house','casa','My house is small.','Minha casa é pequena.'),
('beginner','water','água','I drink water.','Eu bebo água.'),
('beginner','friend','amigo','She is my friend.','Ela é minha amiga.'),
('beginner','book','livro','This book is good.','Este livro é bom.'),
('beginner','work','trabalhar','I work every day.','Eu trabalho todo dia.'),
('beginner','happy','feliz','I am happy today.','Estou feliz hoje.'),
('beginner','school','escola','He goes to school.','Ele vai à escola.'),
('beginner','food','comida','The food is hot.','A comida está quente.'),
('beginner','night','noite','Good night, Mom.','Boa noite, mãe.'),
('beginner','learn','aprender','I learn English.','Eu aprendo inglês.'),
('beginner','big','grande','It is a big city.','É uma cidade grande.'),
('beginner','buy','comprar','I want to buy bread.','Quero comprar pão.'),
('beginner','family','família','I love my family.','Eu amo minha família.'),
('beginner','today','hoje','Today is Monday.','Hoje é segunda.'),
('beginner','open','abrir','Open the door.','Abra a porta.'),
('beginner','cold','frio','The water is cold.','A água está fria.'),
('beginner','sleep','dormir','I sleep early.','Eu durmo cedo.'),
('beginner','money','dinheiro','I need money.','Preciso de dinheiro.'),
('beginner','read','ler','I read at night.','Eu leio à noite.'),
('intermediate','improve','melhorar','I want to improve.','Quero melhorar.'),
('intermediate','actually','na verdade','I actually like it.','Na verdade, eu gosto.'),
('intermediate','borrow','pegar emprestado','Can I borrow your pen?','Posso pegar sua caneta emprestada?'),
('intermediate','though','embora','Though tired, he stayed.','Embora cansado, ele ficou.'),
('intermediate','afford','ter dinheiro para','I can''t afford a car.','Não tenho dinheiro para um carro.'),
('intermediate','realize','perceber','I didn''t realize that.','Não percebi isso.'),
('intermediate','schedule','agenda','My schedule is full.','Minha agenda está cheia.'),
('intermediate','avoid','evitar','Avoid long meetings.','Evite reuniões longas.'),
('intermediate','reliable','confiável','He is very reliable.','Ele é muito confiável.'),
('intermediate','achieve','alcançar','You can achieve it.','Você consegue alcançar.'),
('intermediate','meanwhile','enquanto isso','Meanwhile, I waited.','Enquanto isso, esperei.'),
('intermediate','pretend','fingir','Don''t pretend to sleep.','Não finja dormir.'),
('intermediate','advice','conselho','She gave me advice.','Ela me deu um conselho.'),
('intermediate','behavior','comportamento','His behavior changed.','O comportamento dele mudou.'),
('intermediate','increase','aumentar','Prices increase.','Os preços aumentam.'),
('intermediate','support','apoiar','I support your idea.','Apoio sua ideia.'),
('intermediate','available','disponível','Are you available?','Você está disponível?'),
('intermediate','huge','enorme','That''s a huge dog.','Que cachorro enorme.'),
('intermediate','quit','desistir','Never quit.','Nunca desista.'),
('intermediate','expect','esperar (ter expectativa)','I expect good news.','Espero boas notícias.'),
('advanced','thorough','minucioso','We did a thorough check.','Fizemos uma checagem minuciosa.'),
('advanced','overwhelm','sobrecarregar','Work can overwhelm you.','O trabalho pode sobrecarregar.'),
('advanced','nevertheless','no entanto','Nevertheless, we won.','No entanto, vencemos.'),
('advanced','reluctant','relutante','He was reluctant to go.','Ele relutou em ir.'),
('advanced','compelling','convincente','A compelling story.','Uma história convincente.'),
('advanced','foresee','prever','Nobody could foresee it.','Ninguém podia prever.'),
('advanced','hindsight','retrospecto','In hindsight, it was easy.','Em retrospecto, foi fácil.'),
('advanced','leverage','aproveitar','Leverage your skills.','Aproveite suas habilidades.'),
('advanced','seamless','sem falhas','A seamless change.','Uma mudança sem falhas.'),
('advanced','undermine','minar','Lies undermine trust.','Mentiras minam a confiança.'),
('advanced','widespread','generalizado','A widespread problem.','Um problema generalizado.'),
('advanced','cope','lidar','How do you cope?','Como você lida?'),
('advanced','endeavor','empreitada','A new endeavor.','Uma nova empreitada.'),
('advanced','insightful','perspicaz','An insightful comment.','Um comentário perspicaz.'),
('advanced','likewise','da mesma forma','Likewise, I agree.','Da mesma forma, concordo.'),
('advanced','outweigh','superar em importância','Benefits outweigh risks.','Os benefícios superam os riscos.'),
('advanced','scarce','escasso','Water is scarce there.','A água é escassa lá.'),
('advanced','tackle','enfrentar','Let''s tackle this.','Vamos enfrentar isso.'),
('advanced','subtle','sutil','A subtle difference.','Uma diferença sutil.'),
('advanced','yield','render, gerar','It yields results.','Isso gera resultados.')
on conflict(english_word) do nothing;
