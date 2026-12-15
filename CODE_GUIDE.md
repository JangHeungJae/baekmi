# 백미 소스 코드 설명서

> AI에이전트서비스개발 기말 과제 · 「일상을 바꿀 생성형 AI·AI 에이전트 활용 공모전」 출품작
> 작품: 백미 - 평생 단 100곳, 나의 맛집판 · 제작: 장흥재

## 한눈에 보기

- **무엇**: 내 입맛으로 고른 맛집 100곳을 비교로 순위 매겨 10×10 백미판에 채우고 나누는 안드로이드 앱
- **언어·도구**: TypeScript, Expo SDK 58(React Native 0.88), Expo Router, Supabase(PostgreSQL·RLS·Storage·Edge Functions), GitHub Actions, EAS Build
- **규모**: 코드 파일 51개, 약 5,000줄(TypeScript·SQL), 화면 14개, DB 표 8개, 서버 함수 2개
- **주석**: 모든 코드 파일 맨 위에 `[백미] 파일 경로`와 그 파일이 하는 일을 한국어로 적었고, 중요한 부분에는 줄 단위 주석이 있습니다.
- **과제 안내와 다른 점**: 공지에는 .py/.ipynb로 되어 있으나, 이 작품은 모바일 앱이라 TypeScript(.ts/.tsx)와 SQL로 작성했습니다.

## 핵심 흐름

1. 로그인(카카오·이메일) → 닉네임 정하기 (`login` → `email` → `onboarding`)
2. 백미 채우기: 식당 찾기 → 사진·한줄평 → 등급(백미·진미·일미) → 같은 등급끼리 1:1 비교 (`record` + `lib/rank.ts`)
3. 순위 저장 → 10×10 백미판 (`(tabs)/board`)
4. 공유·소통: 공개 범위, 링크, ♥·가봤어요·댓글·찜, 신고·차단 (`item/[id]`, `settings`, `components/report*`)

### 순위 알고리즘 (src/lib/rank.ts)

같은 등급 식당 목록에서 가운데(mid) 식당과 비교해 "더 좋다"면 위쪽 절반, 아니면 아래쪽 절반으로 범위를 줄입니다(이진 탐색). 같은 등급에 100곳이 있어도 최대 7번만 물으면 자리가 정해집니다.

```ts
export type Search = { list: Item[]; lo: number; hi: number; base: number; grade: Grade };
export const midOf = (q: Search) => (q.lo + q.hi) >> 1;   // 이번에 비교할 식당
export const isDone = (q: Search) => q.lo >= q.hi;         // 범위가 한 칸으로 좁혀지면 끝
export const globalPos = (q: Search) => q.base + q.lo;     // 전체 순위에서의 자리
```

## 파일별 설명

### 화면 (src/app)

| 파일 | 하는 일 |
|---|---|
| `src/app/_layout.tsx` | 앱 전체 뼈대(루트 레이아웃). 로그인 여부에 따라 첫 화면/닉네임/홈으로 보내고, 신고 창(ReportSheet)을 앱 어디서나 띄울 수 있게 붙인다. |
| `src/app/email.tsx` | 이메일 가입·로그인·비밀번호 찾기. 메일로 받은 인증 숫자를 넣어 인증한다. |
| `src/app/handle-share.tsx` | 네이버지도·카카오맵 등에서 "공유 → 백미"로 들어온 글을 읽어 백미 채우기 화면으로 넘긴다. |
| `src/app/login.tsx` | 첫 화면. 카카오로 시작하기 / 이메일로 시작하기 버튼과 개인정보처리방침 안내를 보여 준다. |
| `src/app/onboarding.tsx` | 가입 직후 닉네임 정하기 화면. 닉네임은 다른 사람과 겹칠 수 없다(서버에서 확인). |
| `src/app/record.tsx` | 백미 채우기(기록) 화면. 식당 찾기 → 사진·한줄평 → 백미/진미/일미 고르기 → 같은 등급끼리 비교해 순위를 정한다. 수정·관리자 고치기·남의 가게 복사도 이 화면을 쓴다. |
| `src/app/settings.tsx` | 설정 화면. 닉네임·공개 범위·댓글 허용, 백미판 링크 보내기, 차단 목록, 기록 보관, 로그아웃·회원 탈퇴. |
| `src/app/tutorial.tsx` | 처음 쓰는 사람에게 보여 주는 사용법 안내(몇 장짜리 설명 화면). |
| `src/app/(tabs)/_layout.tsx` | 아래 탭(홈·백미판·둘러보기·찜) 구성과 오른쪽 위 내 정보 버튼. |
| `src/app/(tabs)/board.tsx` | "백미판" 탭. 내 백미 100칸 판과 전체 순위를 보여 주고, 순위 바꾸기로 들어갈 수 있다. |
| `src/app/(tabs)/explore.tsx` | "둘러보기" 탭. 다른 사람들의 공개 백미판을 들어올 때마다 섞어서 보여 준다. |
| `src/app/(tabs)/index.tsx` | "홈" 탭. 채운 개수, 검색, 음식 종류별 보기, 백미판 바로가기, 남의 백미 구경하기(방문마다 새로 섞음). |
| `src/app/(tabs)/wants.tsx` | "찜" 탭. 가고 싶은 식당을 모아 두고, "다녀왔어요"로 바로 기록을 시작한다. |
| `src/app/auth/callback.tsx` | 카카오 로그인 뒤 앱으로 돌아오는 주소(baekmi://auth/callback)를 받아 로그인을 마무리한다. |
| `src/app/board/[userId].tsx` | 다른 사람의 백미판 화면. "링크로만" 판은 링크에 붙은 비밀 코드(k)가 맞아야 열린다. |
| `src/app/item/[id].tsx` | 백미 상세 화면. 사진·한줄평·♥·가봤어요·댓글·신고·차단, 좌우로 밀어 이전/다음 순위로 이동, 내 백미에 넣기. |
| `src/app/+native-intent.ts` | 다른 앱에서 공유로 들어온 주소와 백미판 링크(baekmi://board/…)를 알맞은 화면으로 보낸다. |

### 화면 부품 (src/components)

| 파일 | 하는 일 |
|---|---|
| `src/components/Fab.tsx` | 화면 아래 떠 있는 "+ 백미 채우기" 버튼. |
| `src/components/items.tsx` | 식당 카드 모음(큰 카드, 100칸 판의 작은 칸, 빈 칸). |
| `src/components/reorder.tsx` | 내 백미 순위를 ▲▼ 버튼으로 직접 바꾸는 목록. |
| `src/components/report.ts` | 신고 사유 목록과 신고 보내기. 신고 창은 ReportSheet가 띄운다. |
| `src/components/ReportSheet.tsx` | 신고 사유를 고르는 아래쪽 창. 안드로이드 기본 알림창은 버튼이 3개까지라 직접 만들었다. |
| `src/components/ui.tsx` | 공용 화면 부품(버튼, 입력칸, 사진, 순위 배지, 등급 표시 등). |

### 로직·데이터 (src/lib)

| 파일 | 하는 일 |
|---|---|
| `src/lib/backup.ts` | "내 기록 보관": 내 백미 기록과 사진을 ZIP 파일 하나로 묶어 내보낸다. |
| `src/lib/constants.ts` | 앱 전체에서 쓰는 고정값(100칸, 사진 6장, 예시 판 ID, 개인정보처리방침 주소, 문의 이메일 등). |
| `src/lib/data.ts` | 서버 데이터 불러오기와 화면 간 캐시(useQuery), 로그인 상태(useAuth). |
| `src/lib/hooks.ts` | 자주 쓰는 데이터 훅: 내 백미, 남의 백미판(예시 판은 방문마다 섞음), 반응(♥), 같은 가게 판별(sameShop). |
| `src/lib/pending.ts` | 이메일 인증 중인 주소를 잠시 저장해, 앱을 껐다 켜도 인증 숫자 입력을 이어 할 수 있게 한다. |
| `src/lib/photos.ts` | 사진 고르기·찍기와 줄이기(원본 1280px, 미리보기 480px JPEG). |
| `src/lib/rank.ts` | 순위 정하기 알고리즘. 같은 등급 식당들 사이에서 "어디가 더 좋았나요?"를 이진 탐색으로 물어 몇 번 만에 자리를 찾는다. |
| `src/lib/tutorial.ts` | 사용법 안내를 이미 봤는지 휴대폰에 기억한다. |
| `src/lib/types.ts` | 앱의 기본 자료형(백미 기록 Item, 등급 Grade, 프로필 등)과 등급 표시 정보. |
| `src/lib/visit.ts` | 방문(앱을 열거나 돌아올 때)마다 바뀌는 섞기 값. 홈·둘러보기·예시 판 순서를 매번 새로 섞는 데 쓴다. |
| `src/lib/api/demo.ts` | 체험 모드 API. 서버 설정이 없을 때 휴대폰 안에서만 동작하도록 같은 기능을 흉내 낸다(개발·시연용). |
| `src/lib/api/index.ts` | 서버 주소와 키가 있으면 실서버(Supabase) API, 없으면 체험 모드 API를 고른다. |
| `src/lib/api/supabase.ts` | 실서버(Supabase) API. 로그인, 백미 기록·사진, 순위 저장, 반응·댓글, 신고·차단, 공유 코드, 탈퇴를 서버와 주고받는다. |
| `src/lib/api/types.ts` | API 인터페이스. 실서버와 체험 모드가 같은 함수 이름과 모양을 따르도록 정한다. |
| `src/lib/parse.ts` | 공유받은 글에서 식당 이름·지역·카카오맵/네이버지도 링크를 뽑아낸다. |
| `src/lib/photoUrl.ts` | 저장된 사진 경로를 화면에 보여 줄 주소로 바꾼다. |
| `src/lib/theme.ts` | 앱 색상(흰 바탕 + 해바라기 노랑)과 모서리 둥글기. |

### 서버 (supabase)

| 파일 | 하는 일 |
|---|---|
| `supabase/functions/kakao-search/index.ts` | 서버 함수: 카카오 로컬 장소 검색을 대신 불러 준다(카카오 키는 서버에만 둠). |
| `supabase/functions/delete-account/index.ts` | 서버 함수: 회원 탈퇴 시 사진 파일을 지우고 계정을 삭제한다. |
| `supabase/migrations/0001_baekmi.sql` | DB 표 8개(places, profiles, items, reactions, comments, wants, reports, blocks)와 접근 규칙(RLS), 서버 쪽 함수. |
| `supabase/migrations/0002_fixes.sql` | 프로필이 없는 예전 계정 보정. |
| `supabase/migrations/0003_nick_unique.sql` | 닉네임 중복 금지. |
| `supabase/migrations/0004_reorder.sql` | 순위 직접 바꾸기를 서버에 저장하는 함수. |
| `supabase/migrations/0005_admin.sql` | 관리자가 예시 백미판의 사진·글을 고칠 수 있게 하는 규칙. |
| `supabase/migrations/0006_security.sql` | 출시 전 보안 점검 반영: 비로그인 권한 회수, ‘링크로만’ 판 비밀 코드 확인. |
| `supabase/seed/example_boards.sql` | 공공데이터로 미리 채운 예시 백미판 3개. |

### 도구·자동화

| 파일 | 하는 일 |
|---|---|
| `tools/import-places.mjs` | 공공데이터포털 음식점 CSV를 places 표에 넣는 도구. |
| `.github/workflows/check.yml` | 코드를 올릴 때마다 타입 검사·린트를 자동 실행. |
| `AGENTS.md` | AI 코딩 에이전트가 따르는 작업 규칙(최신 Expo 문서 확인, 검사 후 완료 등). |

## 실행 방법

1. Node.js 22 설치 후 `npm ci`
2. `.env.example`을 `.env`로 복사해 Supabase 주소와 공개(anon) 키를 넣습니다. 비워 두면 **체험 모드**(휴대폰 안에서만 동작)로 실행됩니다.
3. `npx expo start` → 휴대폰의 Expo Go 또는 개발 빌드로 실행
4. 검사: `npx tsc --noEmit`(타입), `npx expo lint`(린트)

자세한 서버 준비는 `SETUP.md`를 보세요.

## AI 에이전트 활용

- 코드 작성: AI 코딩 에이전트(Claude)가 `AGENTS.md` 규칙에 따라 작성하고, 사람이 검토·승인했습니다.
- 점검: `docs/review/R1-점검보고서.md` (타입 검사, 화면·서버 흐름, 개인정보, 문구 점검)
- 배포 작업: 브라우저 AI 에이전트(Aside)가 GitHub 웹 커밋, EAS 빌드, Google Play 등록을 도왔습니다.
- 비밀번호·서버 비밀 키는 저장소와 AI 대화에 넣지 않았습니다.
