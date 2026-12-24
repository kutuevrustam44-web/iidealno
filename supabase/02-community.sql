-- ИИдеально: таблицы лидеров, ники и достижения.
-- Запускать в Supabase SQL Editor после 01-schema.sql (повторный запуск безопасен).
begin;
create table if not exists ii_private.nicknames(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 nickname text not null check(length(nickname) between 2 and 32)
);
create unique index if not exists ii_nicknames_case_unique on ii_private.nicknames(lower(nickname));
create table if not exists ii_private.awards(
 id bigint generated always as identity primary key,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 awarded_by uuid references auth.users(id) on delete set null,
 title text not null check(length(title) between 1 and 80),
 description text not null default '' check(length(description)<=500),
 kind text not null check(kind in ('gold','silver','bronze','special')),
 awarded_at timestamptz not null default now()
);
create index if not exists ii_awards_recipient on ii_private.awards(recipient_id,id desc);
create index if not exists ii_attempt_lb on public.ii_attempts(uid,owner_id,metric);
alter table ii_private.nicknames enable row level security;
alter table ii_private.awards enable row level security;
revoke all on ii_private.nicknames,ii_private.awards from public,anon,authenticated;

-- Идентификаторы аккаунтов и email никогда не выдаются из публичной таблицы рейтинга.
create or replace function ii_private.nickname_for(person uuid) returns text
language sql stable security definer set search_path='' as $$
 select coalesce((select n.nickname from ii_private.nicknames n where n.owner_id=person),
                  'Участник '||substr(md5(person::text),1,10))
$$;
revoke all on function ii_private.nickname_for(uuid) from public,anon,authenticated;

create or replace function public.ii_community_me() returns text
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Войди в профиль'; end if;
 return ii_private.nickname_for(auth.uid());
end $$;

create or replace function public.ii_set_nickname(name_value text) returns text
language plpgsql security definer set search_path='' as $$
declare n text:=btrim(coalesce(name_value,''));
begin
 if auth.uid() is null then raise exception 'Войди в профиль'; end if;
 if n='' then
  delete from ii_private.nicknames where owner_id=auth.uid();
 else
  if length(n) not between 2 and 32 or n ~ '[[:cntrl:]@]' or lower(n) like 'участник %'
    then raise exception 'Ник: 2–32 символа, без email, управляющих символов и префикса «Участник »'; end if;
  insert into ii_private.nicknames(owner_id,nickname) values(auth.uid(),n)
  on conflict(owner_id) do update set nickname=excluded.nickname;
 end if;
 return ii_private.nickname_for(auth.uid());
end $$;

create or replace function public.ii_board(contest_id text default null, page_offset integer default 0)
returns table(place bigint,nickname text,best_score double precision,passed_count bigint,played_count bigint,attempt_count bigint,award_count bigint,is_me boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Войди в профиль';end if;
 if contest_id is not null and not exists(select 1 from ii_private.grading g where g.uid=contest_id)
    then raise exception 'Рейтинг этого соревнования пока не подключён'; end if;
 -- В рейтинг попадают только результаты серверного CSV-судьи, не браузерные тесты.
 return query
 with per_contest as (
   select a.owner_id,a.uid,g.metric,
     case when g.metric in ('RMSE','MAE') then min(a.score) else max(a.score) end as best,
     bool_or(a.passed) as passed,count(*) as attempts
   from public.ii_attempts a join ii_private.grading g on g.uid=a.uid and g.metric=a.metric
   where (contest_id is null or a.uid=contest_id) and a.metric<>'tests'
   group by a.owner_id,a.uid,g.metric
 ), totals as (
   select p.owner_id,
    case when contest_id is null then null::double precision else max(p.best) end as best,
    count(*) filter(where p.passed) as wins,count(*) as played,sum(p.attempts)::bigint as attempts,
    case when contest_id is not null and max(p.metric) in ('RMSE','MAE') then -max(p.best) else max(p.best) end as sort_score
   from per_contest p group by p.owner_id
 ), ranked as (
   select t.*,rank() over(order by
    case when contest_id is null then t.wins else null end desc nulls last,
    case when contest_id is null then t.played else null end desc nulls last,
    case when contest_id is not null then t.sort_score else null end desc nulls last) as pos
   from totals t
 )
 select r.pos,ii_private.nickname_for(r.owner_id),r.best,r.wins,r.played,r.attempts,
   (select count(*) from ii_private.awards aw where aw.recipient_id=r.owner_id),r.owner_id=auth.uid()
 from ranked r order by r.pos,ii_private.nickname_for(r.owner_id),r.owner_id
 limit 50 offset greatest(0,least(coalesce(page_offset,0),100000));
end $$;

create or replace function public.ii_award_grant(recipient_email text,award_title text,award_description text,award_kind text) returns bigint
language plpgsql security definer set search_path='' as $$
declare target uuid; awarded bigint;
begin
 if not public.ii_admin() then raise exception 'Нужны права администратора' using errcode='42501';end if;
 select u.id into target from auth.users u where lower(u.email)=lower(btrim(recipient_email)) and u.email_confirmed_at is not null;
 if target is null then raise exception 'Нет участника с этим подтверждённым email';end if;
 if length(btrim(coalesce(award_title,''))) not between 1 and 80 or length(coalesce(award_description,''))>500
    or award_kind is null or award_kind not in ('gold','silver','bronze','special') then raise exception 'Проверь данные достижения';end if;
 insert into ii_private.awards(recipient_id,awarded_by,title,description,kind)
 values(target,auth.uid(),btrim(award_title),btrim(coalesce(award_description,'')),award_kind) returning id into awarded;
 return awarded;
end $$;

create or replace function public.ii_award_revoke(award_id bigint) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.ii_admin() then raise exception 'Нужны права администратора' using errcode='42501';end if;
 delete from ii_private.awards a where a.id=award_id;
end $$;

create or replace function public.ii_awards_list(own_only boolean default false,page_offset integer default 0)
returns table(award_id bigint,nickname text,title text,description text,kind text,awarded_at timestamptz,is_me boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Войди в профиль';end if;
 return query select a.id,ii_private.nickname_for(a.recipient_id),a.title,a.description,a.kind,a.awarded_at,a.recipient_id=auth.uid()
 from ii_private.awards a where (not coalesce(own_only,false) or a.recipient_id=auth.uid())
 order by a.id desc limit 50 offset greatest(0,least(coalesce(page_offset,0),100000));
end $$;

revoke all on function public.ii_community_me(),public.ii_set_nickname(text),public.ii_board(text,integer),
 public.ii_award_grant(text,text,text,text),public.ii_award_revoke(bigint),public.ii_awards_list(boolean,integer) from public,anon,authenticated;
grant execute on function public.ii_community_me(),public.ii_set_nickname(text),public.ii_board(text,integer),
 public.ii_award_grant(text,text,text,text),public.ii_award_revoke(bigint),public.ii_awards_list(boolean,integer) to authenticated;
notify pgrst,'reload schema';
commit;
