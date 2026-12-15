-- 릴리즈 전 보안 점검 반영 (여러 번 실행해도 안전)

-- ─────────────────────────────────────────────
-- 1) 로그인하지 않은 사용자(anon)는 표·함수에 아예 손대지 못하게
--    (지금도 행 단위 정책 때문에 빈 결과만 받지만, 권한 자체를 거둬 이중으로 막는다)
-- ─────────────────────────────────────────────
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;

revoke execute on function public.can_view_board(uuid) from public, anon;
revoke execute on function public.place_item(uuid, text, integer, text, text, text, text, text, text[], bigint, text, text) from public, anon;
revoke execute on function public.search_places(text, integer) from public, anon;
revoke execute on function public.list_public_boards(integer) from public, anon;
grant execute on function public.can_view_board(uuid) to authenticated;
grant execute on function public.place_item(uuid, text, integer, text, text, text, text, text, text[], bigint, text, text) to authenticated;
grant execute on function public.search_places(text, integer) to authenticated;
grant execute on function public.list_public_boards(integer) to authenticated;

-- ─────────────────────────────────────────────
-- 2) '링크로만' 백미판: 링크(비밀 코드)를 받은 사람만 볼 수 있게
--    전에는 로그인한 사람이 서버에 직접 물으면 링크 없이도 볼 수 있었다.
--    링크: baekmi://board/<사용자 id>?k=<share_code>  → open_board 로 열람 권한을 남긴다.
-- ─────────────────────────────────────────────
alter table public.profiles add column if not exists share_code text not null default replace(gen_random_uuid()::text, '-', '');

-- 다른 사람의 공유 코드는 못 읽게: 프로필은 정해진 칸만 읽기 허용
revoke select on public.profiles from authenticated;
grant select (id, nick, intro, visibility, allow_comments, created_at, updated_at) on public.profiles to authenticated;

create table if not exists public.board_access (
  viewer uuid not null references auth.users (id) on delete cascade,
  owner uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (viewer, owner)
);
alter table public.board_access enable row level security;
revoke all on public.board_access from anon, authenticated;

create or replace function public.my_share_code()
returns text language sql stable security definer set search_path = public as $$
  select share_code from profiles where id = auth.uid();
$$;

create or replace function public.open_board(p_owner uuid, p_code text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_owner = auth.uid() then return p_owner = auth.uid(); end if;
  if not exists (select 1 from profiles where id = p_owner and share_code = p_code) then return false; end if;
  insert into board_access (viewer, owner) values (auth.uid(), p_owner) on conflict do nothing;
  return true;
end $$;

-- 볼 수 있는 판: 내 것 / 전체 공개 / 링크로만 + 링크로 연 적 있음 (서로 차단했으면 안 됨)
create or replace function public.can_view_board(owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select owner = auth.uid() or (
    exists (
      select 1 from profiles p where p.id = owner and (
        p.visibility = 'public'
        or (p.visibility = 'link' and exists (select 1 from board_access a where a.viewer = auth.uid() and a.owner = p.id))
      ))
    and not exists (select 1 from blocks b where (b.blocker_id = owner and b.blocked_id = auth.uid()) or (b.blocker_id = auth.uid() and b.blocked_id = owner))
  );
$$;

revoke all on function public.my_share_code() from public, anon;
revoke all on function public.open_board(uuid, text) from public, anon;
grant execute on function public.my_share_code() to authenticated;
grant execute on function public.open_board(uuid, text) to authenticated;

-- ─────────────────────────────────────────────
-- 3) 사진 저장소 남용 막기: 한 사람이 올릴 수 있는 파일 수 상한
--    100곳 × 사진 6장 × (원본+미리보기 2개) = 1,200개 + 여유 100
-- ─────────────────────────────────────────────
create or replace function public.my_photo_count()
returns int language sql stable security definer set search_path = public, storage as $$
  select count(*)::int from storage.objects where bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text;
$$;
revoke all on function public.my_photo_count() from public, anon;
grant execute on function public.my_photo_count() to authenticated;

drop policy if exists photos_insert on storage.objects;
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text and public.my_photo_count() < 1300);

-- 4) 가입할 때 프로필을 만드는 트리거 함수는 밖에서 부를 일이 없다
revoke execute on function public.handle_new_user() from public, anon, authenticated;
