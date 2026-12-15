# 백미 출시 준비 — 직접 하셔야 할 일 (안드로이드)

순서대로 따라 하시면 됩니다. 모두 웹사이트에서 클릭으로 하는 일이고, 명령어는 복사해 붙이기만 하면 됩니다.
걸리는 시간: 1~6단계 하루 정도 · 7단계(구글 비공개 테스트) 최소 14일.

준비물: 컴퓨터(Windows/Mac), [Node.js LTS](https://nodejs.org) 설치, 구글 계정(플레이 콘솔용), 백미 전용 지메일 계정(인증 메일 보내는 용도, 4단계), 카카오 계정.

> **처음엔 돈 들지 않게**: Supabase 무료 요금제 + 카카오 무료 쿼터 + 지메일로 인증 메일 + EAS 무료 빌드로 **월 0원**에 운영할 수 있습니다. 피할 수 없는 돈은 구글 플레이 개발자 등록비 **$25(한 번만)** 하나이고, 그 전까지는 APK 파일을 링크로 나눠 주는 방식으로 무료 테스트가 가능합니다(6단계).
>
> 지금 상태에서도 `.env` 없이 실행하면 **체험 모드**(서버 없이 휴대폰 안에만 저장)로 모든 화면을 써 볼 수 있습니다.

---

## 0. 코드 받기와 내 정보 넣기

1. 받은 `baekmi-app.zip`을 풀고, 그 폴더에서 터미널(명령 프롬프트)을 엽니다.
2. `npm install`
3. `src/lib/constants.ts`에서 `SUPPORT_EMAIL = 'REPLACE_WITH_YOUR_EMAIL'`을 운영자 이메일로 바꿉니다.
4. 앱 ID는 `com.heungjae.baekmi`로 되어 있습니다. 바꾸려면 **첫 업로드 전에** `app.json`의 `android.package`를 고치세요(한 번 올리면 못 바꿉니다).

## 1. Supabase(서버) 만들기 — 무료

1. https://supabase.com 가입 → **New project**
   - 이름: `baekmi` · 데이터베이스 비밀번호: 아무 데나 적어 두기
   - **Region: Northeast Asia (Seoul)** ← 개인정보처리방침에 '서울'로 적어 두었으니 꼭 서울로.
2. 왼쪽 **SQL Editor** → New query → `supabase/migrations/0001_baekmi.sql` 내용을 통째로 붙여 넣고 **Run**. "Success"가 나오면, 새 쿼리로 `0002_fixes.sql`도 같은 방법으로 Run. (이미 0001을 실행하셨다면 0002만 실행하면 됩니다. 여러 번 실행해도 안전)
3. **Project Settings → API**에서 `Project URL`과 `anon public` 키를 복사해, 폴더의 `.env.example`을 `.env`로 복사한 뒤 넣습니다.
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://abcd1234.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
   - anon 키는 앱에 들어가도 되는 공개 키입니다. 같은 화면의 **service_role 키는 절대 앱·카톡·깃허브에 넣지 마세요**(2단계 가져오기 때만 내 컴퓨터에서 씀).
4. **Authentication → URL Configuration → Redirect URLs**에 `baekmi://auth/callback` 추가.

> **요금제 고르는 시점**: 7단계 비공개 테스트(테스터 12명, 14일)까지는 **무료 요금제**로 충분합니다. 무료는 사진 저장 1GB(미리보기 포함 사진 약 3,000장)이고, 7일 동안 아무도 안 쓰면 잠시 멈춥니다. **정식 출시 직전에 Pro($25/월)로 올리세요.**
>
> Pro로 올린 뒤 **Billing → Cost Control에서 'Spend Cap'이 켜져 있는지** 꼭 확인하세요. 켜 두면 포함량을 넘어도 추가 요금이 붙지 않고(대신 일부 기능이 느려지거나 제한됨), 예상치 못한 큰 청구서를 막아 줍니다.

### 1-1. 자동으로 깨우기 (무료 요금제가 멈추지 않게)

무료 요금제는 7일 동안 아무도 쓰지 않으면 서버가 잠시 멈춥니다. 멈추면 카카오·이메일 로그인이 되지 않습니다. 이를 막기 위해 **바깥의 무료 서비스가 며칠마다 서버 주소를 한 번씩 부르도록** 설정해 둡니다.

> **아직 정하지 않은 것**: 어떤 무료 서비스를 쓸지, 어떤 주소를 부를지(서버 상태 확인용 health 주소인지, 데이터베이스를 거치는 가벼운 조회인지)는 대표님께 안을 보여 드린 뒤 정합니다. 정해지기 전까지 아래 표시된 자리는 비워 둡니다.
>
> **확인하지 못한 것**: health 주소만 불러도 Supabase가 '사용 중'으로 보고 멈추지 않는지는 아직 확인하지 못했습니다. 그래서 데이터베이스를 거치는 조회가 필요할 수도 있습니다.

설정 순서:
1. 쓸 무료 서비스에 가입합니다. — **서비스: 정한 뒤 적습니다.**
2. 새 예약 작업(또는 새 감시 항목)을 만듭니다.
   - 부를 주소: **정한 뒤 적습니다.** (형태 예시: `https://abcd1234.supabase.co/…`)
   - 함께 보낼 값(헤더): `apikey: <ANON_KEY>` (1단계 3번에서 복사한 **anon public 키**)
   - 부르는 간격: **정한 뒤 적습니다.** (7일보다 충분히 짧게, 며칠에 한 번)
3. 저장한 뒤 '지금 실행(테스트)'을 눌러 응답이 정상으로 오는지 확인합니다.
4. 며칠 뒤 서비스의 실행 기록에서 정해진 간격마다 잘 불렸는지 한 번 더 확인합니다.

> **꼭 지켜 주세요**: 바깥 서비스에 넣는 값은 **공개 anon 키까지만**입니다. **service_role 키는 절대 넣지 마세요.** service_role 키는 모든 데이터를 마음대로 읽고 지울 수 있는 열쇠라, 바깥 서비스에 들어가면 위험합니다.

### 1-2. 로그인이 안 될 때 먼저 볼 것

카카오·이메일 로그인이 갑자기 안 되면, 다른 설정을 고치기 전에 아래 순서대로 확인해 주세요. 가장 흔한 원인은 무료 요금제 서버가 잠시 멈춘 것입니다.

1. Supabase 대시보드(https://supabase.com/dashboard)에서 백미 프로젝트가 **Paused**(멈춤)로 표시되어 있는지 확인합니다.
2. 멈춰 있으면 **Restore** 또는 **Resume** 버튼을 눌러 다시 켜고, **몇 분 기다립니다.** (다시 켜지는 데 시간이 조금 걸립니다.)
3. 휴대폰에 설치한 **APK**(6단계)에서 카카오 로그인과 이메일 로그인을 다시 시험합니다.
4. 그래도 안 되면 3단계의 카카오 설정을 확인합니다.
   - 'KOE205 잘못된 요청' 화면이 뜨면: 3단계 4번의 이메일(`account_email`) '선택 동의'가 켜져 있는지 확인합니다.
   - 카카오 로그인 뒤 '카카오에서 이메일을 받지 못해 가입이 막혔어요' 같은 안내가 나오면: Supabase → **Authentication → Sign In / Providers → Kakao**에서 **'Allow users without an email'을 켜 주세요**(3단계 5번). 이용자가 카카오에 이메일 제공을 동의하지 않아도 가입되게 하는 설정입니다. 이 설명은 운영자만 보시면 되는 내용이라 앱 화면에는 넣지 않고 여기에 적어 둡니다.

## 2. 식당 기본 정보(공공데이터) 넣기

상호만 쳐도 식당이 찾아지게 하는 데이터입니다. 저작권 걱정 없는 정부 공개 자료입니다.

1. https://www.data.go.kr 에서 **'전국일반음식점표준데이터'** 검색 → 파일 데이터 → CSV 내려받기.
   (선택) '휴게음식점'(카페·분식), '제과점영업' 자료도 같은 방법으로.
   - 표준데이터가 없으면 '지방행정인허가 일반음식점' CSV도 똑같이 들어갑니다.
2. 처음엔 확인만:
   ```
   node tools/import-places.mjs ./내려받은파일.csv --sido 인천 --dry
   ```
   "넣을 곳 ○○곳"이 나오면 정상.
3. 실제로 넣기(Windows는 `set`, Mac은 `export`):
   ```
   set SUPABASE_URL=https://abcd1234.supabase.co
   set SUPABASE_SERVICE_ROLE_KEY=서비스롤키
   node tools/import-places.mjs ./내려받은파일.csv
   ```
   - 처음엔 `--sido 인천`처럼 지역을 좁혀 넣고, 잘 되면 전국을 넣으세요(전국 약 70만 곳, 10분 남짓).
   - 같은 파일을 다시 넣어도 중복되지 않습니다. 몇 달에 한 번 새 파일로 다시 넣으면 새 가게가 반영됩니다.

## 3. 카카오 로그인 + 카카오맵 검색 설정

1. https://developers.kakao.com → 로그인 → **내 애플리케이션 → 애플리케이션 추가하기** (앱 이름: 백미, 회사명: 개인 이름).
2. **앱 설정 → 앱 → 플랫폼 키 → REST API 키**를 엽니다.
   - **카카오 로그인 리다이렉트 URI**: `https://abcd1234.supabase.co/auth/v1/callback` (내 Supabase 주소로)
   - **클라이언트 시크릿**: 코드 생성 → **사용함**. 이 코드와 REST API 키를 적어 둡니다.
3. **제품 설정 → 카카오 로그인 → 일반**: 사용 설정 **ON**.
4. **카카오 로그인 → 동의항목**: `닉네임`, `프로필 사진`을 '선택 동의'로 설정.
   - **필수: 이메일(`account_email`)도 '선택 동의'로 켜야 합니다.** Supabase는 카카오에 이메일을 항상 함께 요청하기 때문에, 안 켜 두면 'KOE205 잘못된 요청' 화면이 뜹니다.
   - 이메일 항목은 '비즈 앱'만 켤 수 있습니다. **앱 → 일반 → 비즈니스 정보 → [개인 개발자 비즈 앱 전환]**(사업자 없이 본인 인증만, 무료) → 그다음 동의항목에서 `카카오계정(이메일)`을 '선택 동의'로 저장.
5. Supabase → **Authentication → Sign In / Providers → Kakao**:
   - Enabled ON · Client ID = REST API 키 · Client Secret = 클라이언트 시크릿 코드
   - **Allow users without an email** 도 켜 둡니다(이용자가 이메일 제공에 동의하지 않아도 가입되게).
6. 카카오맵 장소 찾기용으로 같은 앱에서 **카카오맵(로컬 API) 사용 설정**이 켜져 있는지 확인합니다(메뉴에 '카카오맵'이 있으면 ON).

## 4. 이메일 가입 설정 (인증 메일 보내기)

이메일 가입은 '메일로 받은 6자리 숫자'를 앱에 넣는 방식입니다(링크를 누르러 앱 밖으로 나갈 필요 없음).
**Supabase 기본 메일은 운영자 본인 주소로만, 그것도 시간당 몇 통만 보내지므로** 실제 이용자에게 메일이 가려면 메일 발송 서비스를 꼭 연결해야 합니다.

### 4-1. 무료로 시작: 지메일(Gmail)로 인증 메일 보내기 (도메인·요금 없음)
1. 백미 전용 지메일 계정을 하나 새로 만듭니다. 예: `baekmi.app@gmail.com` (개인 메일과 섞지 않기 위해)
2. 그 계정에서 https://myaccount.google.com → 보안 → **2단계 인증 켜기**
3. https://myaccount.google.com/apppasswords → 이름 `supabase` → 만들기 → 나온 **16자리 앱 비밀번호** 복사(한 번만 보여 줌)
4. Supabase → **Authentication → Emails → SMTP Settings → Enable Custom SMTP**
   - Sender email: `baekmi.app@gmail.com` (위 계정과 같아야 함) · Sender name: `백미`
   - Host: `smtp.gmail.com` · Port: `465` · Username: `baekmi.app@gmail.com` · Password: 16자리 앱 비밀번호(띄어쓰기 없이)
5. **Authentication → Rate Limits**에서 '시간당 메일 수'를 30 그대로 두거나 50 정도로.

> 개인 지메일은 **하루 500통**까지 보낼 수 있습니다(가입 인증 + 비밀번호 찾기 합계). 초기에는 충분합니다.
> 보내는 사람이 `@gmail.com`으로 보이는 것 말고는 차이가 없습니다. 그 지메일 계정의 비밀번호를 바꾸면 앱 비밀번호가 풀리니, 바꾼 뒤에는 3~4번을 다시 하세요.

### 4-2. 나중에 사용자가 늘면: 내 도메인 + Resend로 바꾸기
하루 가입·비밀번호 찾기가 수백 건이 되거나, 보내는 주소를 `no-reply@baekmi.kr`처럼 바꾸고 싶을 때만 하면 됩니다.
- 도메인 구입(연 1~3만 원) → https://resend.com 에서 도메인 연결(DNS 값 붙여 넣기) → API 키 발급
- Supabase SMTP 값을 Host `smtp.resend.com` · Port `465` · Username `resend` · Password `API 키`로 바꾸기
- Resend 무료는 하루 100통, Pro는 월 $20(월 5만 통). 이때 개인정보처리방침의 메일 발송 업체도 Resend로 바꿔 주세요.

### 4-3. 가입 방식 설정
Supabase → **Authentication → Sign In / Providers → Email**
- Enable Email provider: **ON** · **Confirm email: ON** (인증한 사람만 가입)
- Secure password change: ON
- Minimum password length: **8** · Password requirements: **Letters and digits**
- Email OTP Expiration: `600`(10분) · Email OTP Length: `6`이나 `8` 아무거나(앱은 둘 다 받습니다)

### 4-4. 메일 내용(우리말) 바꾸기
Supabase → **Authentication → Emails → Templates**. 두 개만 바꾸면 됩니다. 핵심은 `{{ .Token }}`(6자리 숫자)이 들어가는 것입니다.

**Confirm signup**
- 제목: `[백미] 가입 인증 숫자: {{ .Token }}`
- 내용:
```html
<div style="font-family:sans-serif;max-width:420px;margin:auto;padding:24px">
  <h2 style="margin:0 0 12px">백미 가입 인증</h2>
  <p>아래 숫자를 백미 앱에 넣어 주세요. 10분 동안 쓸 수 있어요.</p>
  <p style="font-size:32px;font-weight:800;letter-spacing:8px;background:#fff6d6;padding:16px;text-align:center;border-radius:12px">{{ .Token }}</p>
  <p style="color:#888;font-size:13px">직접 가입하지 않으셨다면 이 메일은 무시하셔도 돼요.</p>
</div>
```

**Reset Password**
- 제목: `[백미] 비밀번호 재설정 숫자: {{ .Token }}`
- 내용: 위와 같고, 제목 줄을 `백미 비밀번호 재설정`, 첫 문장을 `아래 숫자를 앱의 '새 비밀번호 정하기' 화면에 넣어 주세요.`로 바꿉니다.

### 4-5. 확인
앱에서 이메일로 가입 → 메일이 1분 안에 오는지, 스팸함으로 가지 않는지(네이버·다음·Gmail 각각) 확인합니다. 'Email address not authorized' 오류가 나면 4-1의 SMTP 설정이 저장되지 않은 것입니다.

## 5. 서버 기능 올리기 (카카오맵 검색, 회원 탈퇴) — 웹 화면에서

카카오 REST 키를 앱에 넣지 않고 서버에만 두기 위한 단계입니다. 명령어 없이 대시보드에서 할 수 있습니다.

1. Supabase → **Edge Functions → Secrets** → `KAKAO_REST_KEY` = 카카오 REST API 키 → Save
2. **Edge Functions → Deploy a new function → Via Editor**
   - 이름: `kakao-search` → 기본 코드를 지우고 `supabase/functions/kakao-search/index.ts` 내용을 통째로 붙여 넣기 → Deploy
   - 같은 방법으로 이름 `delete-account`, 내용은 `supabase/functions/delete-account/index.ts`
3. 두 함수 모두 설정에서 **Verify JWT(로그인한 사용자만 호출)** 가 켜져 있는지 확인

(명령어가 편하시면: `npx supabase login` → `npx supabase link --project-ref 프로젝트주소앞부분` → `npx supabase functions deploy kakao-search` → `npx supabase functions deploy delete-account` → `npx supabase secrets set KAKAO_REST_KEY=키`)

## 6. 휴대폰에 설치해서 확인하기 (APK)

1. https://expo.dev 가입 후:
   ```
   npm install -g eas-cli
   eas login
   eas init
   ```
2. `.env`의 두 값을 빌드 서버에도 넣어 줍니다(공개 값이라 plaintext로 괜찮습니다):
   ```
   eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://abcd1234.supabase.co --environment preview --environment production --visibility plaintext
   eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value eyJ... --environment preview --environment production --visibility plaintext
   ```
3. `eas build -p android --profile preview` → 15분쯤 뒤 나오는 링크/QR로 내 폰에 설치.
   - 이 링크를 교구·지인에게 보내면 **플레이스토어 등록 전에도 무료로** 함께 써 볼 수 있습니다(설치할 때 '출처를 알 수 없는 앱 허용'을 한 번 눌러야 함). 플레이 등록비 $25는 정식 출시를 결심했을 때 내면 됩니다.
4. 확인할 것
   > **시험은 APK(`eas build -p android --profile preview`)로 합니다.** 카카오 로그인처럼 앱 밖(브라우저)을 다녀오는 기능은 APK로 설치한 앱에서 확인해야 실제와 같습니다. 로그인이 안 되면 먼저 1-2절 '로그인이 안 될 때 먼저 볼 것'을 봐 주세요.

   - [ ] 카카오로 시작하기 → 닉네임 정하기
   - [ ] 이메일로 시작하기 → 가입 → 메일의 6자리 숫자 → 닉네임 / 로그아웃 후 이메일 로그인 / 비밀번호 찾기
   - [ ] 백미 채우기 → 상호 검색 → 사진 → 백미/진미/일미 → 비교 → No.○
   - [ ] **네이버지도·카카오맵 앱에서 식당 → 공유 → '백미'** 선택 → 이름·동네가 채워지는지
   - [ ] 설정 → 공개 범위 바꾸기, 링크 보내기, 다른 계정으로 둘러보기·♥·댓글·신고·차단
   - [ ] 설정 → 회원 탈퇴 → 다시 로그인하면 빈 백미판인지

## 7. 구글 플레이 출시

1. https://play.google.com/console 개발자 등록($25 1회, 신분증 인증). **개인 계정**으로 등록하면 아래 비공개 테스트가 필수입니다.
2. 앱 만들기 → 이름 '백미' · 무료 · 앱.
3. 앱 콘텐츠(왼쪽 아래 '정책') 작성
   - **개인정보처리방침**: 아래 주소
   - **앱 액세스 권한**: 로그인이 필요함 → **심사용 계정**을 적어 줍니다. 앱에서 이메일로 하나 가입해 두고(예: 심사용으로 새로 만든 지메일, 백미 몇 곳 채워 두기) 그 이메일과 비밀번호를 적으세요.
   - **광고**: 없음
   - **콘텐츠 등급**: 설문에서 '사용자 간 소통/사용자 생성 콘텐츠 공유: 예'
   - **타겟층**: 16~17세, 18세 이상 (만 14세 미만 대상 아님)
   - **데이터 보안(Data safety)** — 이렇게 답하면 됩니다:
     | 항목 | 수집 | 공유 | 목적 |
     |---|---|---|---|
     | 이메일 주소 | 예 | 아니요 | 계정 관리 |
     | 사용자 ID | 예 | 아니요 | 앱 기능, 계정 관리 |
     | 이름(닉네임) | 예 | 아니요 | 앱 기능 |
     | 사진 | 예(선택) | 아니요 | 앱 기능 |
     | 기타 사용자 생성 콘텐츠(한줄평·댓글) | 예 | 아니요 | 앱 기능 |
     - 전송 중 암호화: 예 · 삭제 요청 가능: 예 · **계정 삭제 URL**: 아래 '삭제 안내' 주소
4. 스토어 등록정보: `STORE_LISTING.md`의 글과 `store/feature-graphic-1024x500.png`, 휴대폰 스크린샷 2~8장(6단계에서 직접 찍은 화면).
5. `eas build -p android --profile production` → 나온 `.aab` 파일을 **테스트 → 비공개 테스트** 트랙에 올리기.
6. **테스터 12명 이상이 14일 연속 참여**해야 프로덕션 신청이 열립니다. 교구·지인 12명 이상의 구글 계정(Gmail)을 테스터 목록에 넣고, 참여 링크를 보내 설치하게 해 주세요. 하루 이틀 여유 있게 15명쯤 모으시는 걸 권합니다.
7. 14일 뒤 **프로덕션 액세스 신청**(테스트 소감 몇 줄 작성) → 승인되면 프로덕션 출시.

## 운영하면서

- **신고 확인**: Supabase → Table Editor → `reports` 표를 하루 한 번 봅니다. 문제 글은 `items`(백미) 또는 `comments`(댓글) 표에서 해당 줄을 지우면 됩니다. 정책상 24시간 안에 처리한다고 적어 두었습니다.
- **이용자 강제 탈퇴**: Authentication → Users에서 해당 사용자 삭제(모든 기록이 함께 지워짐).
- **업데이트**: 코드를 고친 뒤 `eas build -p android --profile production` → 플레이 콘솔에 새 버전 업로드.

## 서버비 아끼려고 미리 넣어 둔 것

| 장치 | 효과 |
|---|---|
| 사진 올릴 때 **원본(1280px)과 미리보기(480px)를 따로 저장** | 목록·카드·백미판 칸은 미리보기(약 40KB)만 받아서 전송량이 크게 줄어듦. 원본은 상세 화면에서만 |
| 원본도 1280px·압축 0.75로 줄여서 저장 | 저장 공간과 전송량 모두 절반 가까이 |
| 사진에 **1년 캐시** 표시 | 한 번 본 사진은 휴대폰·CDN이 다시 받지 않음 |
| 백미에서 빼거나, 100칸에서 밀려나거나, 사진을 지우면 **저장소 파일도 같이 삭제** | 쓰지 않는 사진에 저장비가 쌓이지 않음 |
| 식당 검색은 **두 글자부터, 입력을 멈춘 뒤 0.4초에 한 번**, 같은 검색어는 다시 묻지 않음 | 데이터베이스 부담을 줄여 작은 서버로 오래 버팀 |
| 두 글자 검색은 '앞부분 일치' 전용 색인 사용 | 70만 곳을 다 훑지 않고 바로 찾음 |
| 카카오 장소 검색은 '카카오맵에서 더 찾기'를 눌렀을 때만 | 하루 10만 건 무료 범위 안에서 충분. **카카오 '유료 API 사용 설정'은 켜지 마세요** — 꺼 두면 무료량을 넘어도 요금이 나가지 않고 그날만 검색이 멈춥니다 |

## 알아 두실 주소

- 개인정보처리방침: https://jangheungjae.github.io/baekmi-policy/ (공개 레포 JangHeungJae/baekmi-policy의 index.html, GitHub Pages)
- 계정 삭제 안내: https://jangheungjae.github.io/baekmi-policy/#delete
- 방침을 고칠 때는 baekmi-policy 레포의 index.html을 고치면 1~2분 뒤 반영됩니다.

## 아이폰은 나중에

같은 코드로 나옵니다. 그때 필요한 것: 애플 개발자 등록(연 $99), **Apple 로그인 추가**(카카오 같은 외부 로그인이 있으면 애플 규정상 거의 필수), `app.json`의 expo-sharing `ios.enabled`를 켜고 공유 확장 설정.
