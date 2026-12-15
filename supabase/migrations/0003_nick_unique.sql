-- 0003: 닉네임은 겹치지 않게 (대표 결정 2026-12-13)
-- 기준: 앞뒤 공백을 빼고, 영문 대소문자는 같은 것으로 본다. 아직 닉네임을 안 정한 빈 값('')은 여럿이어도 된다.
-- 앱은 이 인덱스 이름(profiles_nick_unique)으로 중복 오류를 알아보고 '이미 다른 분이 쓰는 닉네임이에요' 안내를 띄운다.
-- 실행 전 확인: 아래 쿼리 결과가 비어 있어야 인덱스를 만들 수 있다.
--   select lower(btrim(nick)) k, count(*) from public.profiles where btrim(nick) <> '' group by 1 having count(*) > 1;
create unique index if not exists profiles_nick_unique
  on public.profiles (lower(btrim(nick)))
  where btrim(nick) <> '';
