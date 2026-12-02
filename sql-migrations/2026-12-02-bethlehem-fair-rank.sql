-- 2026-12-02 전도사님: 성탄 방탈출 순위 1~3등에게 상품(3만·2만·1만 원), 대상은 누구나.
-- 상품이 걸려서 순위를 서버가 대조한다. 점수 시간은 폰이 재서 보내는 「플레이한 시간」(게임 화면이 켜져 있을 때만 흐름)이라
-- 폰의 저장 값을 고치면 줄일 수 있었다. 완전히 막을 수는 없고(답 확인은 폰에서 한다), 아래로 흔한 방법을 막고 나머지는 표시한다.
--   · ms_max   : 서버가 본 가장 큰 플레이 시간. 점수는 이 값보다 작아질 수 없다(끝에 시간을 줄여 보내도 소용없음).
--   · srv_ms   : 서버가 본 접속 시간(저장이 90초 안에 이어질 때만 더함). 폰은 게임 화면에 있을 때만 주기 저장을 보낸다(net.js).
--   · trail    : 푼 곳 수가 늘 때마다 [푼 곳 수, 서버 시각(초), 폰 플레이 시간(초)] — 진행 흔적.
--   · suspect  : 완주 순간에 서버가 붙이는 표시. 비어 있지 않으면 공개 순위에서 빠지고, 시상 목록에는 표시와 함께 나온다.
--       T = 플레이 시간이 서버가 본 접속 시간의 60%도 안 되고 10분 넘게 모자람(시계를 멈춤)
--       R = 플레이 시간이 1분 넘게 뒤로 감(3번 이상)
--       J = 한 번의 저장에 8곳 이상 건너뜀
--       F = 15분 안에 완주
--       W = 플레이 시간이 등록 뒤 실제로 흐른 시간보다 김
-- 한 사람 첫 완주만 인정: 실명은 잠겨 있어 서버가 못 보므로, 시상 도구(전도사님 컴퓨터)가 실명을 풀어 같은 사람의 뒤 기록을 뺀다.

alter table public.bn_players
  add column if not exists ms_max bigint not null default 0,
  add column if not exists srv_ms bigint not null default 0,
  add column if not exists saves int not null default 0,
  add column if not exists rooms_n int not null default 0,
  add column if not exists rewinds int not null default 0,
  add column if not exists max_jump int not null default 0,
  add column if not exists trail jsonb not null default '[]'::jsonb,
  add column if not exists suspect text not null default '';

create or replace function public.bn_save(p_code text, p_state jsonb, p_room text) returns json
language plpgsql security definer set search_path = public as $func$
declare v public.bn_players; v_stamps int; v_ms bigint; v_hint int; v_stars int; v_fin boolean;
  v_rooms int; v_gap numeric; v_srv bigint; v_max bigint; v_rew int; v_jump int; v_trail jsonb; v_time bigint; v_sus text := '';
begin
  select * into v from public.bn_players where id = public.bn_pid(p_code) for update;
  if not found then raise exception '이어하기 코드를 찾을 수 없어요'; end if;
  if octet_length(p_state::text) > 20000 then raise exception '저장 내용이 너무 커요'; end if;
  v_stamps := (select count(*) from jsonb_each(coalesce(p_state->'rooms', '{}'::jsonb)) e where coalesce(e.value->>'stamp', '') <> '');
  v_rooms := (select count(*) from jsonb_object_keys(case when jsonb_typeof(p_state->'rooms') = 'object' then p_state->'rooms' else '{}'::jsonb end));
  v_ms := greatest(0, coalesce((p_state->>'ms')::bigint, 0));
  v_hint := greatest(0, coalesce((p_state->>'hintMin')::int, 0));
  v_stars := least(7, greatest(0, coalesce(jsonb_array_length(p_state->'stars'), 0)));
  v_fin := coalesce((p_state->>'finished') is not null, false) and v_stamps >= 12;
  -- 서버가 본 것
  v_gap := extract(epoch from now() - v.last_seen);
  v_srv := v.srv_ms + case when v.saves > 0 and v_gap <= 90 then (v_gap * 1000)::bigint else 0 end;
  v_max := greatest(v.ms_max, v_ms);
  v_rew := v.rewinds + case when v_ms < v.ms_max - 60000 then 1 else 0 end;
  v_jump := greatest(v.max_jump, v_rooms - v.rooms_n);
  v_trail := v.trail;
  if v_rooms > v.rooms_n and jsonb_array_length(v.trail) < 80 then
    v_trail := v.trail || jsonb_build_array(jsonb_build_array(v_rooms, floor(extract(epoch from now()))::bigint, (v_ms / 1000)::int));
  end if;
  -- 완주하는 순간 한 번만: 점수 시간은 서버가 본 가장 큰 플레이 시간, 어긋나면 표시
  if v.finished_score is null and v_fin then
    v_time := v_max;
    if v_time < v_srv * 0.6 and v_srv - v_time > 600000 then v_sus := v_sus || 'T'; end if;
    if v_rew >= 3 then v_sus := v_sus || 'R'; end if;
    if v_jump >= 8 then v_sus := v_sus || 'J'; end if;
    if v_time < 900000 then v_sus := v_sus || 'F'; end if;
    if v_time > (extract(epoch from now() - v.created_at) * 1000)::bigint + 120000 then v_sus := v_sus || 'W'; end if;
  end if;
  update public.bn_players set
    state = p_state, ch = coalesce((p_state->>'ch')::int, ch), stamps = v_stamps, stars = v_stars,
    ms = v_ms, hint_min = v_hint, cur_room = left(coalesce(p_room, ''), 20), last_seen = now(),
    ms_max = v_max, srv_ms = v_srv, saves = v.saves + 1, rooms_n = greatest(v.rooms_n, v_rooms), rewinds = v_rew, max_jump = v_jump, trail = v_trail,
    suspect = case when finished_score is null and v_fin then v_sus else suspect end,
    finished_score = case when finished_score is null and v_fin then (v_time / 1000)::int + v_hint * 60 - v_stars * 60 else finished_score end,
    finished_at = case when finished_at is null and v_fin then now() else finished_at end
  where id = v.id;
  return json_build_object('ok', true);
end $func$;

-- 공개 순위·진행 목록: 표시가 붙은 기록은 빼고 보여 준다(나머지는 그대로)
create or replace function public.bn_live(p_since timestamptz default now() - interval '1 minute') returns json
language sql stable security definer set search_path = public as $func$
  select json_build_object(
    'now', now(),
    'rooms', coalesce((select json_object_agg(cur_room, n) from (select cur_room, count(*) n from public.bn_players where last_seen > now() - interval '2 minutes' and cur_room <> '' group by cur_room) r), '{}'::json),
    'online', (select count(*) from public.bn_players where last_seen > now() - interval '2 minutes'),
    'players', (select count(*) from public.bn_players),
    'firsts', coalesce((select json_agg(json_build_object('room', room, 'nick', nick, 'at', at) order by at) from public.bn_events where kind = 'first' and at > greatest(p_since, now() - interval '10 minutes')), '[]'::json),
    'cheers', coalesce((select json_object_agg(emoji, n) from (select emoji, count(*) n from public.bn_cheers where at > greatest(p_since, now() - interval '1 minute') group by emoji) c), '{}'::json),
    'rank', coalesce((select json_agg(json_build_object('nick', nick, 'score', finished_score, 'stars', stars, 'at', finished_at) order by finished_score, finished_at) from (select * from public.bn_players where finished_score is not null and suspect = '' order by finished_score, finished_at limit 20) t), '[]'::json),
    'going', coalesce((select json_agg(json_build_object('nick', nick, 'stamps', stamps, 'ch', ch) order by stamps desc, ms) from (select * from public.bn_players where finished_score is null order by stamps desc, ms limit 10) g), '[]'::json)
  );
$func$;

-- 시상 목록(관리자만, 2026-12-24 0시 전 완주): 서버가 본 값과 표시를 함께 준다
create or replace function public.bn_award_list() returns json
language sql stable security definer set search_path = public as $func$
  select case when exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.is_admin)
    then (select coalesce(json_agg(json_build_object('nick', nick, 'score', finished_score, 'at', finished_at, 'real_enc', real_enc,
              'created', created_at, 'ms', ms_max, 'srv_ms', srv_ms, 'saves', saves, 'hint_min', hint_min, 'stars', stars,
              'rewinds', rewinds, 'max_jump', max_jump, 'steps', jsonb_array_length(trail), 'suspect', suspect, 'linked', user_id is not null)
            order by finished_score, finished_at), '[]'::json)
          from public.bn_players where finished_score is not null and finished_at < timestamptz '2026-12-24 00:00:00+09')
    else '[]'::json end;
$func$;
revoke all on function public.bn_award_list() from public, anon;
grant execute on function public.bn_award_list() to authenticated;
