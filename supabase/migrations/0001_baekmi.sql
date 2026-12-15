-- 백미 v2 데이터베이스
-- Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여넣고 Run 하세요.

create extension if not exists pg_trgm;

-- ─────────────────────────────────────────────
-- 공공데이터 식당 목록 (전국 일반음식점·휴게음식점·제과점 인허가 표준데이터)
-- 앱은 읽기만 하고, 채우기는 tools/import-places.mjs 로 합니다.
-- ─────────────────────────────────────────────
create table if not exists public.places (
  id          bigint generated always as identity primary key,
  src_key     text unique not null,         -- 개방자치단체코드 + 관리번호
  name        text not null,                -- 사업장명
  kind        text not null default '',     -- 일반음식점 / 휴게음식점 / 제과점
  biz_type    text not null default '',     -- 업태구분명 (한식, 중국식, 커피숍 …)
  road_addr   text not null default '',
  jibun_addr  text not null default '',
  sido        text not null default '',
  sigungu     text not null default '',
  dong        text not null default '',
  lat         double precision,
  lng         double precision,
  updated_at  timestamptz not null default now()
);
create index if not exists places_name_trgm on public.places using gin (name gin_trgm_ops);
create index if not exists places_sigungu on public.places (sido, sigungu);

-- ─────────────────────────────────────────────
-- 사용자 프로필
-- ─────────────────────────────────────────────
create table if not exists public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  nick           text not null default '' check (char_length(nick) <= 20),
  intro          text not null default '' check (char_length(intro) <= 80),
  visibility     text not null default 'public' check (visibility in ('public','link','private')),
  allow_comments boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- 가입하면 빈 프로필을 자동으로 만든다
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────
-- 백미 항목 (사람마다 최대 100개)
-- grade: baek(백미) > jin(진미) > il(일미), rank: 0부터 시작하는 전체 순서
-- ─────────────────────────────────────────────
create table if not exists public.items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  grade      text not null check (grade in ('baek','jin','il')),
  rank       int  not null default 0,
  name       text not null check (char_length(name) between 1 and 40),
  area       text not null default '' check (char_length(area) <= 20),
  cat        text not null default '' check (char_length(cat) <= 10),
  menu       text not null default '' check (char_length(menu) <= 40),
  review     text not null default '' check (char_length(review) <= 200),
  photos     text[] not null default '{}' check (cardinality(photos) <= 6),
  place_id   bigint references public.places(id) on delete set null,
  kakao_id   text,
  map_url    text check (map_url is null or map_url ~ '^https://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists items_user_rank on public.items (user_id, rank);

-- 항목을 원하는 자리에 넣고(새로 만들거나 옮기고) 100개가 넘으면 마지막 하나를 빼서 돌려준다
create or replace function public.place_item(
  p_id uuid, p_grade text, p_pos int,
  p_name text, p_area text, p_cat text, p_menu text, p_review text, p_photos text[],
  p_place_id bigint, p_kakao_id text, p_map_url text
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
  ids uuid[];
  n int;
  dropped jsonb := null;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_id is null then
    insert into items (user_id, grade, rank, name, area, cat, menu, review, photos, place_id, kakao_id, map_url)
    values (uid, p_grade, 1000000, p_name, coalesce(p_area,''), coalesce(p_cat,''), coalesce(p_menu,''), coalesce(p_review,''), coalesce(p_photos,'{}'), p_place_id, p_kakao_id, p_map_url)
    returning id into new_id;
  else
    update items set grade = p_grade, name = p_name, area = coalesce(p_area,''), cat = coalesce(p_cat,''), menu = coalesce(p_menu,''),
      review = coalesce(p_review,''), photos = coalesce(p_photos,'{}'), place_id = p_place_id, kakao_id = p_kakao_id, map_url = p_map_url, updated_at = now()
    where id = p_id and user_id = uid returning id into new_id;
    if new_id is null then raise exception 'not_found'; end if;
  end if;

  select coalesce(array_agg(id order by rank, created_at), '{}') into ids from items where user_id = uid and id <> new_id;
  n := coalesce(array_length(ids, 1), 0);
  p_pos := greatest(0, least(coalesce(p_pos, n), n));
  ids := ids[1:p_pos] || new_id || ids[p_pos + 1:n];

  update items i set rank = t.ord - 1 from unnest(ids) with ordinality as t(id, ord) where i.id = t.id;

  n := array_length(ids, 1);
  if n > 100 then
    select to_jsonb(i) into dropped from items i where i.id = ids[n];
    delete from items where id = ids[n];
  end if;
  return jsonb_build_object('id', new_id, 'dropped', dropped);
end $$;

-- ─────────────────────────────────────────────
-- 반응·댓글·찜·신고·차단
-- ─────────────────────────────────────────────
create table if not exists public.reactions (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  item_id    uuid not null references public.items(id) on delete cascade,
  kind       text not null check (kind in ('like','been')),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id, kind)
);
create index if not exists reactions_item on public.reactions (item_id);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.items(id) on delete cascade,
  author_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists comments_item on public.comments (item_id, created_at);

create table if not exists public.wants (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  area       text not null default '',
  from_text  text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('item','comment','user')),
  target_id   uuid not null,
  reason      text not null default '' check (char_length(reason) <= 300),
  created_at  timestamptz not null default now()
);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- ─────────────────────────────────────────────
-- 행 단위 보안 (RLS)
-- ─────────────────────────────────────────────
alter table public.places    enable row level security;
alter table public.profiles  enable row level security;
alter table public.items     enable row level security;
alter table public.reactions enable row level security;
alter table public.comments  enable row level security;
alter table public.wants     enable row level security;
alter table public.reports   enable row level security;
alter table public.blocks    enable row level security;

-- 식당 목록: 로그인한 사람은 읽기만
create policy places_read on public.places for select to authenticated using (true);

-- 프로필: 닉네임·소개·공개범위는 로그인한 사람 누구나 볼 수 있고, 고치는 건 본인만
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- 이 사람의 백미판을 내가 볼 수 있는가: 본인이거나, 공개/링크 공개이고 서로 차단하지 않았을 때
create or replace function public.can_view_board(owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select owner = auth.uid() or (
    exists (select 1 from profiles p where p.id = owner and p.visibility in ('public','link'))
    and not exists (select 1 from blocks b where (b.blocker_id = owner and b.blocked_id = auth.uid()) or (b.blocker_id = auth.uid() and b.blocked_id = owner))
  );
$$;

create policy items_read   on public.items for select to authenticated using (public.can_view_board(user_id));
create policy items_insert on public.items for insert to authenticated with check (user_id = auth.uid());
create policy items_update on public.items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy items_delete on public.items for delete to authenticated using (user_id = auth.uid());

-- 반응: 볼 수 있는 항목에만, 내 것만 넣고 뺀다
create policy reactions_read   on public.reactions for select to authenticated using (exists (select 1 from items i where i.id = item_id));
create policy reactions_insert on public.reactions for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from items i where i.id = item_id and i.user_id <> auth.uid()));
create policy reactions_delete on public.reactions for delete to authenticated using (user_id = auth.uid());

-- 댓글: 볼 수 있는 항목에, 주인이 댓글을 허용했을 때만. 지우기는 작성자나 항목 주인
create policy comments_read on public.comments for select to authenticated using (exists (select 1 from items i where i.id = item_id));
create policy comments_insert on public.comments for insert to authenticated with check (
  author_id = auth.uid() and exists (
    select 1 from items i join profiles p on p.id = i.user_id
    where i.id = item_id and (p.allow_comments or i.user_id = auth.uid())
  ));
create policy comments_delete on public.comments for delete to authenticated using (
  author_id = auth.uid() or exists (select 1 from items i where i.id = item_id and i.user_id = auth.uid()));

-- 찜: 본인만
create policy wants_all on public.wants for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 신고: 넣기만 (확인은 운영자가 대시보드에서)
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- 차단: 본인 목록만
create policy blocks_all on public.blocks for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- ─────────────────────────────────────────────
-- 식당 검색 (상호 일부만 넣어도 비슷한 이름 순으로)
-- ─────────────────────────────────────────────
-- 두 글자는 '앞부분이 같은 이름'(빠른 색인), 세 글자 이상은 '이름에 포함'(trigram 색인)으로 찾는다.
-- 한두 글자 '포함' 검색은 색인을 못 타서 70만 줄을 다 훑게 되므로 막는다(서버 사양 = 서버비).
create index if not exists places_name_left2 on public.places (left(name, 2));

create or replace function public.search_places(q text, lim int default 15)
returns setof public.places language plpgsql stable set search_path = public as $$
declare
  t text := trim(q);
  n int := least(greatest(lim, 1), 30);
begin
  if char_length(t) < 2 then
    return;
  elsif char_length(t) = 2 then
    return query
      select * from places where left(name, 2) = t
      order by (name = t) desc, char_length(name) limit n;
  else
    return query
      select * from places where name ilike '%' || t || '%'
      order by (name = t) desc, similarity(name, t) desc, char_length(name) limit n;
  end if;
end;
$$;

-- ─────────────────────────────────────────────
-- 둘러보기: 공개 백미판 요약
-- ─────────────────────────────────────────────
create or replace function public.list_public_boards(lim int default 30)
returns table (user_id uuid, nick text, intro text, item_count int, likes int, updated_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select p.id, p.nick, p.intro,
    (select count(*)::int from items i where i.user_id = p.id),
    (select count(*)::int from reactions r join items i on i.id = r.item_id where i.user_id = p.id and r.kind = 'like'),
    coalesce((select max(i.updated_at) from items i where i.user_id = p.id), p.updated_at)
  from profiles p
  where p.visibility = 'public' and p.id <> auth.uid() and p.nick <> ''
    and exists (select 1 from items i where i.user_id = p.id)
    and public.can_view_board(p.id)
  order by 6 desc
  limit least(greatest(lim, 1), 100);
$$;

-- ─────────────────────────────────────────────
-- 사진 저장소: photos 버킷 (공개 읽기, 본인 폴더에만 올리기·지우기)
-- ─────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg'])  -- 1280px 사진은 보통 300KB 안팎, 2MB면 넉넉
on conflict (id) do nothing;

create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
