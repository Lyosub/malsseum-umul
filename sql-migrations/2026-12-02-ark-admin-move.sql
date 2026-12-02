-- 2026-12-02 나그네 마을: 관리자가 다른 사람을 어느 자리로 옮기기
-- 관리자만 admin_ark_move()로 쓸 수 있고, 옮겨질 사람은 자기 줄만 실시간으로 받는다(RLS).
create table if not exists public.ark_admin_moves (
  target uuid primary key references auth.users(id) on delete cascade,
  x real not null, y real not null, z real not null,
  by_admin uuid not null,
  created_at timestamptz not null default now()
);
alter table public.ark_admin_moves enable row level security;
drop policy if exists ark_admin_moves_self on public.ark_admin_moves;
create policy ark_admin_moves_self on public.ark_admin_moves for select to authenticated using (target = auth.uid());
revoke all on public.ark_admin_moves from anon;
grant select on public.ark_admin_moves to authenticated;

create or replace function public.admin_ark_move(p_user uuid, p_x real, p_y real, p_z real)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_ark_admin() then return false; end if;
  if p_x is null or p_z is null or p_x < 0 or p_z < 0 or p_x > 8192 or p_z > 8192 then return false; end if;
  insert into ark_admin_moves(target, x, y, z, by_admin, created_at)
  values (p_user, p_x, greatest(1, least(79, coalesce(p_y, 40))), p_z, auth.uid(), now())
  on conflict (target) do update set x = excluded.x, y = excluded.y, z = excluded.z, by_admin = excluded.by_admin, created_at = now();
  return true;
end $$;
revoke all on function public.admin_ark_move(uuid, real, real, real) from public, anon;
grant execute on function public.admin_ark_move(uuid, real, real, real) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.ark_admin_moves;
exception when duplicate_object then null; end $$;
