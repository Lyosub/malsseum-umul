-- 2026-12-02 전도사님: 성탄 방탈출 기간 12/6~12/23. 들어가는 길은 12/24 0시에 사라지고 화면은 그대로 열려 있다(늦게 온 사람도 풀어 볼 수 있게).
-- 시상 목록(관리자만)은 2026-12-24 0시(KST) 전에 완주한 사람만 센다.
create or replace function public.bn_award_list() returns json
language sql stable security definer set search_path = public as $func$
  select case when exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.is_admin)
    then (select coalesce(json_agg(json_build_object('nick', nick, 'score', finished_score, 'at', finished_at, 'real_enc', real_enc) order by finished_score, finished_at), '[]'::json)
          from public.bn_players where finished_score is not null and finished_at < timestamptz '2026-12-24 00:00:00+09')
    else '[]'::json end;
$func$;
revoke all on function public.bn_award_list() from public, anon;
grant execute on function public.bn_award_list() to authenticated;
