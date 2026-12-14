-- 코트스코어 (multi-sport live scoreboard) — Supabase 스키마
-- 기존 spotguess 프로젝트 안에서 `match_` 접두사로만 분리해 사용합니다.
-- 앱은 테이블을 직접 읽지 않고, 비밀번호를 검사하는 SECURITY DEFINER 함수만 호출합니다.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.match_rooms (
  code        text primary key,
  name        text not null,
  sport       text not null,
  pass_hash   text not null,
  state       jsonb not null default '{}'::jsonb,
  rev         bigint not null default 1,
  host_label  text default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.match_rooms enable row level security;
-- 정책을 만들지 않습니다. anon 키로는 테이블에 직접 접근할 수 없고,
-- 아래 SECURITY DEFINER 함수만 비밀번호를 확인한 뒤 읽고 씁니다.

revoke all on public.match_rooms from anon, authenticated;

-- 방 만들기 -------------------------------------------------------------
create or replace function public.match_create(
  p_code text, p_name text, p_sport text, p_pass text, p_state jsonb, p_host text default ''
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v public.match_rooms;
begin
  p_code := upper(trim(p_code));
  if length(coalesce(p_pass,'')) < 4 then raise exception 'weak_password'; end if;
  if p_code !~ '^[A-Z0-9]{4,8}$' then raise exception 'bad_code'; end if;
  if exists (select 1 from public.match_rooms where code = p_code) then raise exception 'code_taken'; end if;

  -- 오래된 방 정리(7일)
  delete from public.match_rooms where updated_at < now() - interval '7 days';

  insert into public.match_rooms(code, name, sport, pass_hash, state, rev, host_label)
  values (p_code, coalesce(nullif(trim(p_name),''),'우리 코트'), p_sport,
          extensions.crypt(p_pass, extensions.gen_salt('bf')), coalesce(p_state,'{}'::jsonb), 1, coalesce(p_host,''))
  returning * into v;

  return jsonb_build_object('code', v.code, 'name', v.name, 'sport', v.sport,
                            'state', v.state, 'rev', v.rev, 'updated_at', v.updated_at);
end $$;

-- 방 참여(비밀번호 확인 + 현재 상태) -------------------------------------
create or replace function public.match_join(p_code text, p_pass text)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v public.match_rooms;
begin
  select * into v from public.match_rooms where code = upper(trim(p_code));
  if not found then raise exception 'no_room'; end if;
  if v.pass_hash <> extensions.crypt(p_pass, v.pass_hash) then raise exception 'wrong_password'; end if;
  return jsonb_build_object('code', v.code, 'name', v.name, 'sport', v.sport,
                            'state', v.state, 'rev', v.rev, 'updated_at', v.updated_at);
end $$;

-- 상태 저장(비밀번호 확인 후 rev 증가) -----------------------------------
create or replace function public.match_push(p_code text, p_pass text, p_state jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v public.match_rooms;
begin
  select * into v from public.match_rooms where code = upper(trim(p_code));
  if not found then raise exception 'no_room'; end if;
  if v.pass_hash <> extensions.crypt(p_pass, v.pass_hash) then raise exception 'wrong_password'; end if;

  update public.match_rooms
     set state = coalesce(p_state,'{}'::jsonb), rev = rev + 1, updated_at = now()
   where code = v.code
  returning * into v;

  return jsonb_build_object('code', v.code, 'name', v.name, 'sport', v.sport,
                            'state', v.state, 'rev', v.rev, 'updated_at', v.updated_at);
end $$;

-- 최근 활동 중인 방 목록(비밀번호·상태는 노출하지 않음) ------------------
create or replace function public.match_active(p_limit int default 12)
returns table(code text, name text, sport text, rev bigint, updated_at timestamptz)
language sql security definer set search_path = public as $$
  select code, name, sport, rev, updated_at
    from public.match_rooms
   where updated_at > now() - interval '12 hours'
   order by updated_at desc
   limit greatest(1, least(coalesce(p_limit,12), 30));
$$;

revoke all on function public.match_create(text,text,text,text,jsonb,text) from public;
revoke all on function public.match_join(text,text) from public;
revoke all on function public.match_push(text,text,jsonb) from public;
revoke all on function public.match_active(int) from public;

grant execute on function public.match_create(text,text,text,text,jsonb,text) to anon, authenticated;
grant execute on function public.match_join(text,text) to anon, authenticated;
grant execute on function public.match_push(text,text,jsonb) to anon, authenticated;
grant execute on function public.match_active(int) to anon, authenticated;
