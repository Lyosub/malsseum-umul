-- 새해 말씀카드 말씀을 139개에서 200개로(전도사님 12/28). assets/yearend-data.js를 먼저 배포한 뒤에 실행한다.
-- 뒤에만 덧붙였으므로 이미 뽑은 사람의 말씀은 그대로다.
create or replace function public.draw_year_verse(p_year integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  v_n constant integer := 200;  -- YEAREND_VERSES 개수
  v_pick integer;
begin
  if uid is null then
    raise exception 'login required';
  end if;
  if p_year is distinct from 2026 then
    return jsonb_build_object('ok', false, 'reason', 'year');
  end if;
  select pick into v_pick from yearend_draws where user_id = uid and year = p_year;
  if v_pick is not null then
    return jsonb_build_object('ok', true, 'pick', v_pick, 'again', true);
  end if;
  if not yearend_is_open(p_year) then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  insert into yearend_draws (user_id, year, pick)
  values (uid, p_year, floor(random() * v_n)::integer)
  on conflict (user_id, year) do nothing;
  select pick into v_pick from yearend_draws where user_id = uid and year = p_year;
  return jsonb_build_object('ok', true, 'pick', v_pick, 'again', false);
end;
$$;

create or replace function public.redraw_year_verse(p_year integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  v_n constant integer := 200;  -- YEAREND_VERSES 개수(draw_year_verse와 같게)
  v_old integer;
  v_new integer;
begin
  if uid is null then
    raise exception 'login required';
  end if;
  if p_year is distinct from 2026 then
    return jsonb_build_object('ok', false, 'reason', 'year');
  end if;
  if not yearend_is_open(p_year) then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  select pick into v_old from yearend_draws where user_id = uid and year = p_year;
  v_new := floor(random() * (v_n - 1))::integer;
  if v_old is not null and v_new >= v_old then
    v_new := v_new + 1;  -- 지금 말씀은 건너뛴다
  end if;
  insert into yearend_draws (user_id, year, pick) values (uid, p_year, v_new)
  on conflict (user_id, year) do update set pick = excluded.pick, drawn_at = now();
  return jsonb_build_object('ok', true, 'pick', v_new);
end;
$$;
revoke all on function public.redraw_year_verse(integer) from public, anon;
grant execute on function public.redraw_year_verse(integer) to authenticated;

-- 내가 뽑은 때(12/28 전에 뽑은 카드는 예전 사진으로 보여 주려고).
create or replace function public.get_my_year_draw_at(p_year integer)
returns timestamptz
language sql
stable
security definer
set search_path to 'public'
as $$
  select drawn_at from yearend_draws where user_id = auth.uid() and year = p_year;
$$;
revoke all on function public.get_my_year_draw_at(integer) from public, anon;
grant execute on function public.get_my_year_draw_at(integer) to authenticated;
