-- 2026-12-02 전도사님: 나그네 마을에서 버린 물건 기록을 일주일 치 남긴다.
-- 벽 앞에서 버린 물건이 블록 속에 들어가 안 보이던 버그 뒤에, 「누가 무엇을 몇 개 버렸고 누가 주웠는지」를 나중에 확인할 수 없었다
-- (버린 물건 표 ark_drops 는 주워 가거나 5분이 지나면 지워진다).
--   · ark_drop_log: 버릴 때 한 줄, 누가 주우면 주운 사람·시각을 채운다. 주운 기록이 없이 5분이 지난 줄은 「사라진 것」이다.
--   · 7일이 지난 줄은 다음 버리기 때 지운다.
--   · 표는 잠겨 있다(선수는 못 봄). 확인은 Supabase SQL 로 한다.
-- 게임 쪽(화면)은 바꾸지 않는다.

create table if not exists public.ark_drop_log (
  id bigserial primary key,
  drop_id bigint not null,
  by_user uuid not null,
  item int not null,
  amount int not null,
  x real not null, y real not null, z real not null,
  at timestamptz not null default now(),
  taken_by uuid,
  taken_at timestamptz
);
create index if not exists ark_drop_log_drop_idx on public.ark_drop_log(drop_id);
create index if not exists ark_drop_log_user_idx on public.ark_drop_log(by_user, at desc);
alter table public.ark_drop_log enable row level security;
revoke all on public.ark_drop_log from public, anon, authenticated;

create or replace function public.drop_ark_item(p_x real, p_y real, p_z real, p_item integer, p_amount integer)
returns bigint language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare nid bigint;
begin
  if auth.uid() is null or not public.can_play_ark() then return -1; end if;
  if p_x is null or p_y is null or p_z is null or p_x not between 0 and 8192 or p_z not between 0 and 8192 or p_y not between -32 and 80 then return -2; end if;
  if p_item is null or p_item not between 1 and 999 or p_item = 24 or p_amount is null or p_amount not between 1 and 64 then return -2; end if;
  delete from public.ark_drops where at < now() - interval '5 minutes';
  delete from public.ark_drop_log where at < now() - interval '7 days';
  if (select count(*) from public.ark_drops d where d.by_user = auth.uid()) >= 30 then return -3; end if;
  insert into public.ark_drops(by_user, x, y, z, item, amount) values (auth.uid(), p_x, p_y, p_z, p_item, p_amount) returning id into nid;
  insert into public.ark_drop_log(drop_id, by_user, item, amount, x, y, z) values (nid, auth.uid(), p_item, p_amount, p_x, p_y, p_z);
  return nid;
end $function$;

create or replace function public.take_ark_drop(p_id bigint)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare r public.ark_drops%rowtype;
begin
  if auth.uid() is null or not public.can_play_ark() then return jsonb_build_object('error','login'); end if;
  delete from public.ark_drops d where d.id = p_id and d.at > now() - interval '5 minutes' returning * into r;
  if not found then return jsonb_build_object('error','gone'); end if;
  update public.ark_drop_log set taken_by = auth.uid(), taken_at = now() where drop_id = r.id and taken_at is null;
  return jsonb_build_object('item', r.item, 'amount', r.amount);
end $function$;

revoke all on function public.drop_ark_item(real, real, real, integer, integer) from public, anon;
grant execute on function public.drop_ark_item(real, real, real, integer, integer) to authenticated;
revoke all on function public.take_ark_drop(bigint) from public, anon;
grant execute on function public.take_ark_drop(bigint) to authenticated;

-- 확인하는 법(예): 최근 7일 동안 벧엘 돌(668)을 버린 기록 — 주운 기록이 없으면 사라진 것
--   select by_user, amount, at, taken_by, taken_at from public.ark_drop_log where item = 668 order by at desc;
