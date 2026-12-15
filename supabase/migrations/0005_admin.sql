-- 관리자: 다른 사람의 백미(미리 채운 예시 백미판 포함)의 사진과 글을 고칠 수 있다.
-- 관리자 지정은 앱이 아니라 SQL Editor에서만 한다 (맨 아래 예시).

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- 내가 관리자인지만 볼 수 있다 (누가 관리자인지 목록은 안 보임). 추가·삭제 정책은 일부러 두지 않는다.
drop policy if exists admins_read_self on public.admins;
create policy admins_read_self on public.admins for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 관리자는 누구의 백미든 고칠 수 있다 (본인 것만 고치는 items_update 정책과 함께 적용)
drop policy if exists items_update_admin on public.items;
create policy items_update_admin on public.items for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 관리자가 다른 사람 백미에서 뺀 사진은 저장소에서도 지울 수 있다
drop policy if exists photos_delete_admin on storage.objects;
create policy photos_delete_admin on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.is_admin());

-- 관리자 지정 예시 (이메일만 바꿔서 실행):
-- insert into public.admins (user_id) select id from auth.users where email = '관리자@example.com' on conflict do nothing;
-- 관리자 해제:
-- delete from public.admins where user_id = (select id from auth.users where email = '이메일');
