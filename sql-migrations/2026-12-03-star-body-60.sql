-- 12/3 전도사님 「글자 수 제한 좀 더 넉넉하게」: 별 밝히기 감사 한 줄 40자 → 60자
CREATE OR REPLACE FUNCTION public.star_send(p_room text, p_device text, p_name text, p_dept text, p_body text, p_show_name boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r public.star_rooms;
  v_name text := btrim(coalesce(p_name, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_dev  text := left(btrim(coalesce(p_device, '')), 64);
  v_status text := 'pending';
  v_kind text;
  v_bad text[] := array['시발','씨발','ㅅㅂ','ㅆㅂ','병신','ㅂㅅ','개새','지랄','ㅈㄹ','좆','존나','졸라','닥쳐','꺼져','미친놈','미친년','fuck','shit'];
  w text;
begin
  select * into r from public.star_rooms where room = p_room;
  if not found or not r.open then
    return jsonb_build_object('ok', false, 'error', '지금은 감사를 받지 않는 시간입니다.');
  end if;
  if r.open_from is not null and now() < r.open_from then
    return jsonb_build_object('ok', false, 'error',
      to_char(r.open_from at time zone 'Asia/Seoul', 'FMMM"월" FMDD"일"') || '부터 감사를 받습니다.');
  end if;
  -- 시험 모드면 test, 행사 날(live_from) 전에 보낸 글은 pre(미리 보냄), 그 뒤는 live
  v_kind := case when r.test_mode then 'test'
                 when r.live_from is not null and now() < r.live_from then 'pre'
                 else 'live' end;
  if v_dev = '' then
    return jsonb_build_object('ok', false, 'error', '페이지를 새로고침한 뒤 다시 보내 주세요.');
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 20 then
    return jsonb_build_object('ok', false, 'error', '이름을 1~20자로 적어 주세요.');
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 60 then
    return jsonb_build_object('ok', false, 'error', '감사는 1~60자로 적어 주세요.');
  end if;
  if p_dept not in ('영어예배부','영아부','유아부','유치부','유년부','초등부','중등부','고등부') then
    return jsonb_build_object('ok', false, 'error', '성탄 선물을 보낼 부서를 골라 주세요.');
  end if;
  -- 숫자 4자리(「2026년」 등)는 감사에 흔히 들어가므로 7자리부터 막는다
  if (v_body || ' ' || v_name) ~ '[0-9]{7,}' or (v_body || ' ' || v_name) ~ '[0-9]{2,4}[- .][0-9]{3,4}[- .][0-9]{4}' then
    return jsonb_build_object('ok', false, 'error', '전화번호처럼 보이는 숫자는 보낼 수 없습니다.');
  end if;
  if exists (select 1 from public.star_messages
             where room = p_room and device = v_dev and created_at > now() - interval '10 seconds') then
    return jsonb_build_object('ok', false, 'error', '10초 뒤에 다시 보내 주세요.');
  end if;
  -- 5개 제한은 미리 보내기(pre)와 행사 날(live)을 따로 센다
  if v_kind <> 'test' and (select count(*) from public.star_messages
                            where room = p_room and device = v_dev and kind = v_kind) >= 5 then
    return jsonb_build_object('ok', false, 'error',
      case when v_kind = 'pre' then '미리 보내기는 한 휴대폰에서 감사 5개까지입니다.'
           else '한 휴대폰에서는 감사를 5개까지 보낼 수 있습니다.' end);
  end if;
  foreach w in array v_bad loop
    if position(w in lower(v_body || ' ' || v_name)) > 0 then
      v_status := 'blocked';  -- 저장은 하되 화면과 승인 목록에는 올리지 않는다
    end if;
  end loop;

  insert into public.star_messages(room, device, name, dept, body, show_name, status, kind)
  values (p_room, v_dev, v_name, p_dept, v_body, coalesce(p_show_name, true), v_status,
          v_kind);
  return jsonb_build_object('ok', true, 'kind', v_kind);   -- 보내기 화면이 「미리 보냄」 안내를 따로 보여 준다
end;
$function$;
