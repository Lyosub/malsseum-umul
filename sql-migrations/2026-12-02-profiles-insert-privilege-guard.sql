-- 2026-12-02 보안 점검: 프로필을 처음 만들 때(INSERT) 관리자·교사·부장·사진 승인 표시를 스스로 켤 수 있던 구멍 막기
-- 기존 trg_profiles_protect_privilege 는 BEFORE UPDATE 에만 걸려 있어서, 새로 가입한 사람이 화면 대신 직접
-- profiles 에 is_admin = true 로 넣으면 관리자가 될 수 있었다(시험 계정으로 되돌리는 트랜잭션 안에서 재현 확인).
-- 가입 화면이 넣는 nickname·real_name·phone_number 는 그대로 두고, 권한 표시만 기본값(false)으로 고정한다.
-- 관리자 함수(admin_set_* 등)는 app.allow_privilege_change 를 켜고 UPDATE 하므로 영향 없음.

create or replace function public.protect_privilege_columns_on_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and coalesce(current_setting('app.allow_privilege_change', true), '') <> 'true' then
    new.is_admin := false;
    new.is_teacher := false;
    new.is_department_head := false;
    new.photos_approved := false;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_privilege_insert on public.profiles;
create trigger trg_profiles_protect_privilege_insert
  before insert on public.profiles
  for each row execute function public.protect_privilege_columns_on_insert();
