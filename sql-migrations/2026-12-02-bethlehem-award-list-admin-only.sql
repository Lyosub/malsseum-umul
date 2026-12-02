-- 2026-12-02 보안 점검: 성탄 방탈출 완주자 목록(닉네임·점수·잠긴 실명)이 로그인 없이도 보이던 것 → 관리자만
-- 화면에서는 이 함수를 부르지 않는다(상품 줄 때 관리자용). 관리자가 아니면 빈 목록.
create or replace function public.bn_award_list() returns json
language sql stable security definer set search_path = public as $func$
  select case when exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.is_admin)
    then (select coalesce(json_agg(json_build_object('nick', nick, 'score', finished_score, 'at', finished_at, 'real_enc', real_enc) order by finished_score, finished_at), '[]'::json)
          from public.bn_players where finished_score is not null)
    else '[]'::json end;
$func$;
revoke all on function public.bn_award_list() from public, anon;
grant execute on function public.bn_award_list() to authenticated;
