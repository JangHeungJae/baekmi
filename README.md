# 백미 — 평생 단 100곳, 나의 백미판

> **AI에이전트서비스개발 기말 과제 · 「일상을 바꿀 생성형 AI·AI 에이전트 활용 공모전」 제출용 공개 저장소입니다.**  
> 코드 구조와 파일별 설명은 [CODE_GUIDE.md](CODE_GUIDE.md)에 있고, 모든 코드 파일 맨 위에 한국어 설명 주석이 있습니다.

내 입맛이 고른 맛집 100곳으로 10×10 백미판을 채우고, 사진·한줄평과 함께 다른 사람과 나누는 앱입니다.
Expo SDK 58(React Native) 하나의 코드로 만들며, 첫 출시는 안드로이드입니다. **출시 준비 순서는 `SETUP.md`를 보세요.**

## 기능 (v1.0)

| 기능 | 내용 |
|---|---|
| 로그인 | 카카오, 이메일(가입 시 6자리 숫자 인증, 비밀번호 찾기) · 아이폰 출시 때 Apple 추가 · 닉네임 설정 |
| 기록 | 상호 검색(공공데이터) · 카카오맵에서 더 찾기 · 네이버지도/카카오맵 '공유 → 백미' 받기 · 복사한 장소 붙여넣기 · 사진 최대 6장 · 한줄평 |
| 평가 | 백미 > 진미 > 일미 선택 → 같은 등급끼리 비교(이진 탐색) → 순위 |
| 100칸 규칙 | 꽉 차면 새 곳이 비교에서 이겨야 들어오고, 밀려난 100위는 찜으로 |
| 홈 | 왼쪽 위 '백미' 글자만 · TOP 10 · 종류별 보기 · 다른 사람들의 백미 |
| 백미판 | 10×10 판, 등급별 개수, 전체 순위 |
| 공유 | 전체 공개 / 링크로만 / 나만 보기 · 댓글 허용 · 백미판 링크 보내기 |
| 소통 | ♥ 맛있겠다 · 나도 가봤어요 · 댓글 · 찜 |
| 안전 | 신고(백미·댓글·사용자) · 차단 · 회원 탈퇴(모든 데이터 즉시 삭제) |
| 체험 모드 | 서버 설정 없이 실행하면 휴대폰 안에서만 동작(개발·시연용) |

## 저작권과 이용정책 원칙

- 사진: 이용자가 직접 찍거나 고른 것만. 앱에 예시 사진 없음.
- 식당 기본 정보: 공공데이터포털(행정안전부·식약처) 표준데이터 — 이용 허락 범위 제한 없음.
- 카카오 로컬 API: 서버(Edge Function)를 거쳐 실시간으로 보여주기만 하고, **장소 ID와 링크만 저장**. 식당 이름은 이용자가 적거나 공공데이터에서 가져옴.
- 네이버: API를 쓰지 않고 긁어오지도 않음. 이용자가 네이버지도에서 직접 '공유'한 글만 읽음.
- 아이콘·앱 아이콘: 직접 그린 그림. 글꼴: 기기 기본 글꼴. 라이브러리: 모두 MIT.

## 폴더 구조

```
src/app/                 화면 (Expo Router)
  login, email, onboarding   첫 화면(카카오/이메일), 이메일 가입·로그인, 닉네임
  (tabs)/index           홈 (TOP 10)
  (tabs)/board           나의 백미판 100칸
  (tabs)/explore         둘러보기
  (tabs)/wants           찜
  record                 백미 채우기(찾기·사진·등급·비교)
  item/[id]              백미 상세(사진·♥·댓글·신고)
  board/[userId]         다른 사람의 백미판
  settings               공유 설정, 차단 목록, 탈퇴
  handle-share, +native-intent   다른 앱에서 '공유'로 들어올 때
src/lib/api/             supabase.ts(실서버) · demo.ts(체험 모드) — 같은 인터페이스
src/lib/                 rank(순위), parse(공유 글 읽기), photos, types, constants, theme
src/components/          공용 UI, 카드, 백미판, 신고
supabase/migrations/     DB 표·권한(RLS)·함수 SQL
supabase/functions/      kakao-search, delete-account
tools/import-places.mjs  공공데이터 CSV → places 표
```

## 개발 명령

```
npm install
npx expo start            # .env 없으면 체험 모드
npx tsc --noEmit          # 타입 검사
eas build -p android --profile preview      # 설치용 APK
eas build -p android --profile production   # 플레이스토어용 AAB
```

'공유 → 백미' 받기는 Expo Go에서는 동작하지 않고, EAS로 만든 APK/AAB에서 동작합니다.
