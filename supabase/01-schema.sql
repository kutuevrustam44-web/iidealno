-- ИИдеально • запускать владельцем проекта в SQL Editor Supabase.
begin;
create schema if not exists ii_private;
revoke all on schema ii_private from public, anon, authenticated;
create table if not exists ii_private.admins(
 user_id uuid primary key references auth.users(id) on delete cascade,
 verified_address text not null unique
);
create table if not exists public.ii_materials(
 seq bigint generated always as identity primary key,
 uid text unique not null check(uid ~ '^[A-Za-z0-9._-]{1,120}$' and uid not like 'system-%'),
 kind text not null check(kind in ('lesson','code','contest')),
 body jsonb not null check(jsonb_typeof(body)='object' and not body ? 'truth'),
 created_at timestamptz not null default now()
);
create table if not exists ii_private.grading(
 uid text primary key, title text not null,
 metric text not null check(metric in ('ROC-AUC','MAE','RMSE','F1-macro','Accuracy','ARI')),
 goal double precision not null check(goal>=0 and goal<1e100 and (metric in ('MAE','RMSE') or goal<=1)),
 gold jsonb not null check(jsonb_typeof(gold)='object' and gold <> '{}'::jsonb)
);
create table if not exists public.ii_attempts(
 seq bigint generated always as identity primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 uid text not null, title text not null, metric text not null,
 score double precision not null, passed boolean not null,
 tests_ok integer, tests_total integer,
 created_at timestamptz not null default now()
);
create index if not exists ii_my_recent on public.ii_attempts(owner_id,seq desc);
create index if not exists ii_my_task on public.ii_attempts(owner_id,uid);
alter table public.ii_attempts enable row level security;
alter table public.ii_materials enable row level security;
alter table ii_private.admins enable row level security;
alter table ii_private.grading enable row level security;
revoke all on public.ii_attempts, public.ii_materials, ii_private.grading, ii_private.admins from public,anon,authenticated;
grant select on public.ii_materials, public.ii_attempts to authenticated;
drop policy if exists ii_read_courses on public.ii_materials;
create policy ii_read_courses on public.ii_materials for select to authenticated using (true);
drop policy if exists ii_read_own on public.ii_attempts;
create policy ii_read_own on public.ii_attempts for select to authenticated using (owner_id=(select auth.uid()));
-- Проверяем привязку к UUID и подтверждённому адресу, не доверяем user_metadata.
create or replace function public.ii_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from ii_private.admins a join auth.users u on u.id=a.user_id
   where a.user_id=auth.uid() and u.email_confirmed_at is not null and lower(u.email)=a.verified_address)
$$;

create or replace function public.ii_publish(entries jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare part jsonb; x jsonb; k text; a text; n integer :=0; g jsonb;
begin
 if not public.ii_admin() then raise exception 'Нужны права администратора' using errcode='42501';end if;
 if jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries) not between 1 and 200 then raise exception 'Неверный пакет';end if;
 for part in select value from jsonb_array_elements(entries) loop
   x:=(part->'body')-'truth';a:=x->>'id';k:=x->>'type';
   if coalesce(x->>'module','') not in ('pandas','eda','math','torch','cv','nlp','prob') or
       length(btrim(coalesce(x->>'title',''))) not between 1 and 150 or length(btrim(coalesce(x->>'text','')))=0
       then raise exception 'Укажи название, модуль и текст';end if;
   if k='contest' then
     g:=part->'gold';
     if jsonb_typeof(g) is distinct from 'object' or exists(select 1 from jsonb_each(g) t where t.key='' or jsonb_typeof(t.value)<>'number') then raise exception 'Проверь эталон'; end if;
     if x->>'metric'='ROC-AUC' and ((select count(distinct value) from jsonb_each(g))<>2 or exists(select 1 from jsonb_each_text(g) where value::numeric not in (0,1))) then raise exception 'Для ROC-AUC нужны 0 и 1';end if;
     insert into ii_private.grading(uid,title,metric,goal,gold) values(a,x->>'title',x->>'metric',(x->>'goal')::double precision,g);
   end if;
   insert into public.ii_materials(uid,kind,body) values(a,k,x);
   n:=n+1;
 end loop;
 return n;
end $$;
create or replace function public.ii_remove(material text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.ii_admin() then raise exception 'Нужны права администратора' using errcode='42501';end if;
 delete from public.ii_materials where uid=material;
 if found then delete from ii_private.grading where uid=material;end if;
end $$;
-- Личная практика фиксирует результат браузерных тестов и не создаёт соревновательный балл.
create or replace function public.ii_practice(task_id text, task_title text, ok integer, total integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or task_id !~ '^code:[a-zA-Z0-9._-]{1,120}$' or total not between 1 and 1000 or ok not between 0 and total then raise exception 'Некорректный результат практики';end if;
 insert into public.ii_attempts(owner_id,uid,title,metric,score,passed,tests_ok,tests_total)
 values(auth.uid(),task_id,left(task_title,150),'tests',ok::double precision/total,ok=total,ok,total);
end $$;
-- Клиент передаёт только пары ID и прогноз. Балл и пользователь определяются здесь.
create or replace function public.ii_submit(contest_id text, predictions jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare g ii_private.grading%rowtype; actual jsonb; m text; value_score double precision; threshold_met boolean;
        pairs numeric; same_y numeric; same_p numeric; both_same numeric; chance numeric; lim numeric;
begin
 if auth.uid() is null then raise exception 'Войди в профиль';end if;
 select * into g from ii_private.grading where uid=contest_id;
 if not found then raise exception 'Эталон не подключён. Обратись к администратору';end if;
 actual:=g.gold;m:=g.metric;
 if jsonb_typeof(predictions) is distinct from 'object' then raise exception 'Ожидается объект прогнозов';end if;
 if exists(select from jsonb_object_keys(actual) a(id) where not predictions ? a.id)
  or exists(select from jsonb_each(predictions) p where not actual ? p.key or jsonb_typeof(p.value)<>'number')
  then raise exception 'Нужен один числовой прогноз для каждого ID';end if;
 if exists(select from jsonb_each_text(predictions) p where abs(p.value::numeric)>1e100
  or (m='ROC-AUC' and p.value::numeric not between 0 and 1)
  or (m in ('Accuracy','F1-macro','ARI') and p.value::numeric<>trunc(p.value::numeric))
  or (m in ('Accuracy','F1-macro') and p.value::numeric not in (select value::numeric from jsonb_each_text(actual))))
  then raise exception 'Недопустимый прогноз';end if;
 if m='ARI' then
  -- Искомое число совпадающих пар считаем по таблице сопряжённости.
  with c as (select a.value::numeric y,b.value::numeric p,count(*)::numeric n from jsonb_each_text(actual) a
                join jsonb_each_text(predictions) b using(key) group by 1,2),
  rowsums as (select sum(n) n from c group by y),colsums as (select sum(n) n from c group by p)
  select sum(n)*(sum(n)-1)/2, (select sum(n*(n-1)/2) from rowsums),
      (select sum(n*(n-1)/2) from colsums),sum(n*(n-1)/2)
  into pairs,same_y,same_p,both_same from c;
  if pairs=0 then value_score:=1;else
   chance:=same_y*same_p/pairs; lim:=(same_y+same_p)/2;
   value_score:=case when lim=chance then 1 else (both_same-chance)/(lim-chance) end;
  end if;
 elsif m='ROC-AUC' then
  with bins as (
    select b.value::numeric p,count(*) filter(where a.value::numeric=1)::numeric pos,
           count(*) filter(where a.value::numeric=0)::numeric neg
    from jsonb_each_text(actual) a join jsonb_each_text(predictions) b using(key) group by 1),
  ranks as (select pos,neg,sum(neg) over(order by p)-neg/2 as below from bins)
  select sum(pos*below)/(sum(pos)*sum(neg)) into value_score from ranks;
 elsif m='F1-macro' then
  with pairs_f as (select a.value::numeric y,b.value::numeric p from jsonb_each_text(actual) a join jsonb_each_text(predictions) b using(key)),
   freq as (select y label,(y=p)::integer hit from pairs_f union all select p,0 from pairs_f),
   fs as (select 2.0*sum(hit)/count(*) f from freq group by label)
  select avg(f) into value_score from fs;
 else
  with xy as (select a.value::double precision y,b.value::double precision p from jsonb_each_text(actual) a join jsonb_each_text(predictions) b using(key))
  select case m when 'Accuracy' then avg((y=p)::integer) when 'MAE' then avg(abs(y-p)) when 'RMSE' then sqrt(avg((y-p)^2)) end into value_score from xy;
 end if;
 threshold_met:=case when m in ('MAE','RMSE') then value_score<=g.goal else value_score>=g.goal end;
 insert into public.ii_attempts(owner_id,uid,title,metric,score,passed)
 values(auth.uid(),g.uid,g.title,m,value_score,threshold_met);
 return jsonb_build_object('score',value_score,'passed',threshold_met,'metric',m);
end $$;
create or replace function public.ii_progress() returns table(task_id text,metric_name text,best double precision,passed_any boolean,attempts bigint)
language sql stable security invoker set search_path='' as $$
 select uid, metric, case when metric in ('MAE','RMSE') then min(score) else max(score) end, bool_or(passed), count(*)
 from public.ii_attempts where owner_id=auth.uid() group by uid,metric
$$;
revoke all on function public.ii_admin(),public.ii_publish(jsonb),public.ii_remove(text),public.ii_practice(text,text,integer,integer),public.ii_submit(text,jsonb),public.ii_progress() from public,anon,authenticated;
grant execute on function public.ii_admin(),public.ii_publish(jsonb),public.ii_remove(text),public.ii_practice(text,text,integer,integer),public.ii_submit(text,jsonb),public.ii_progress() to authenticated;
notify pgrst,'reload schema';
commit;

begin;
create table if not exists public.ii_read(
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id text not null check(length(lesson_id) between 1 and 120),
  primary key(owner_id,lesson_id)
);
alter table public.ii_read enable row level security;
revoke all on public.ii_read from public,anon,authenticated;
grant select,insert,delete on public.ii_read to authenticated;
drop policy if exists ii_read_self on public.ii_read;
create policy ii_read_self on public.ii_read for all to authenticated
using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create or replace function public.ii_export(material text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.ii_admin() then raise exception 'Нужны права администратора' using errcode='42501';end if;
 return (select g.gold from ii_private.grading g join public.ii_materials m on m.uid=g.uid where g.uid=material);
end $$;
revoke all on function public.ii_export(text) from public,anon,authenticated;
grant execute on function public.ii_export(text) to authenticated;
notify pgrst,'reload schema';
commit;
