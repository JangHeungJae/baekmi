-- 0002: 첫 SQL을 실행하기 전에 만들어진 계정 등, 프로필 줄이 없는 사용자를 고친다.
-- Supabase → SQL Editor에 통째로 붙여 넣고 Run. (여러 번 실행해도 안전)

-- 1) 프로필이 빠진 기존 계정에 프로필 만들어 주기
insert into public.profiles (id)
select u.id from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict do nothing;

-- 2) 혹시 프로필이 없을 때 앱이 직접 만들 수 있게(자기 것만)
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
