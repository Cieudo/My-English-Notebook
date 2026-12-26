-- Versão 3.0: rode o arquivo inteiro no SQL Editor (pode repetir).
alter table public.word_bank add column if not exists grammatical_class text, add column if not exists meaning2 text, add column if not exists example2 text, add column if not exists translation2 text;
alter table public.words add column if not exists meaning2 text, add column if not exists example2 text, add column if not exists translation2 text, add column if not exists review_due date, add column if not exists review_streak int not null default 0;
alter table public.user_daily drop constraint if exists user_daily_seq_check;
alter table public.user_daily add constraint user_daily_seq_check check(seq between 1 and 20);
drop policy if exists "read bank" on public.word_bank;
create policy "read bank" on public.word_bank for select to authenticated using(true);
drop policy if exists "read own daily" on public.user_daily;
create policy "read own daily" on public.user_daily for select to authenticated using(user_id=auth.uid());
-- Limite diário: 5 palavras (n<5 e 5-d.seq = 4 pulos).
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
 if n=0 or (p_skip and n<5) then
  select b.id into w from word_bank b where b.level=lvl
   and not exists(select 1 from user_daily d where d.user_id=uid and d.word_id=b.id)
   and not exists(select 1 from words m where m.user_id=uid and lower(m.english_word)=lower(b.english_word))
   order by random() limit 1;
  if w is not null then n:=n+1; insert into user_daily values(uid,w,today,n); end if;
 end if;
 select row_to_json(x) into r from (
  select b.*, d.day as display_date, greatest(5-d.seq,0) as skips_left,
   (select count(*) from (select day,row_number() over(order by day desc) rn
      from (select distinct day from user_daily where user_id=uid) a) s
     where s.day=today-(s.rn-1)::int) as streak
  from user_daily d join word_bank b on b.id=d.word_id
  where d.user_id=uid and d.day=today order by d.seq desc limit 1) x;
 return coalesce(r,json_build_object('empty',true));
end $$;
update public.word_bank set grammatical_class='Substantivo' where english_word=any(string_to_array('apple house water friend book school food night family money dog car city mother father brother sister day week month year morning door window table chair bed street bread milk rain sun name time advice behavior schedule amount appointment average challenge deadline deal delay effort goal habit issue lack purpose skill hindsight endeavor bias nuance shortcoming zeal',' '));
update public.word_bank set grammatical_class='Adjetivo' where english_word=any(string_to_array('happy big cold good bad small new old hot reliable available huge aware eager fair proud rude worth thorough reluctant compelling seamless widespread insightful scarce subtle ambiguous candid coherent concise daunting elusive feasible inherent meticulous obsolete plausible prevalent profound resilient tentative ubiquitous vague viable wary cumbersome',' '));
update public.word_bank set grammatical_class='Advérbio' where english_word=any(string_to_array('today tomorrow yesterday actually meanwhile nevertheless likewise eventually instead recently solely',' '));
update public.word_bank set grammatical_class='Outro' where english_word=any(string_to_array('though although albeit notwithstanding',' '));
update public.word_bank set grammatical_class='Verbo' where grammatical_class is null;
update public.word_bank b set meaning2=v.m,example2=v.e,translation2=v.t from (values
('work','trabalho (substantivo)','I have a lot of work.','Tenho muito trabalho.'),
('book','reservar','I need to book a room.','Preciso reservar um quarto.'),
('water','regar','Water the plants.','Regue as plantas.'),
('play','tocar (instrumento)','I play the guitar.','Eu toco violão.'),
('like','como','He runs like the wind.','Ele corre como o vento.'),
('open','aberto','The store is open.','A loja está aberta.'),
('run','administrar','She runs a shop.','Ela administra uma loja.'),
('matter','assunto','It''s a serious matter.','É um assunto sério.'),
('notice','aviso','Read the notice.','Leia o aviso.'),
('deal','lidar','I can deal with it.','Consigo lidar com isso.'),
('fair','feira','We went to the fair.','Fomos à feira.'),
('offer','oferta','A great offer.','Uma ótima oferta.'),
('raise','aumento salarial','I got a raise.','Ganhei um aumento.'),
('support','apoio','Thanks for your support.','Obrigado pelo apoio.'),
('increase','aumento','A price increase.','Um aumento de preço.'),
('address','endereço','What''s your address?','Qual é o seu endereço?'),
('apply','aplicar','Apply the cream.','Aplique o creme.'),
('waste','lixo, desperdício','It''s a waste of time.','É perda de tempo.'),
('sleep','sono','I need some sleep.','Preciso dormir um pouco.'),
('help','ajuda','Thanks for the help.','Obrigado pela ajuda.'),
('drink','bebida','A cold drink.','Uma bebida gelada.'),
('walk','passeio a pé','Let''s take a walk.','Vamos dar uma caminhada.'),
('stem','caule','The stem is green.','O caule é verde.'),
('yield','ceder','Drivers must yield.','Os motoristas devem dar a preferência.'),
('trigger','gatilho','He pulled the trigger.','Ele puxou o gatilho.'),
('pledge','promessa','He kept his pledge.','Ele cumpriu a promessa.')) v(w,m,e,t) where b.english_word=v.w;
update public.words w set grammatical_class=coalesce(w.grammatical_class,b.grammatical_class), meaning2=b.meaning2, example2=b.example2, translation2=b.translation2
from public.word_bank b where lower(w.english_word)=lower(b.english_word);
