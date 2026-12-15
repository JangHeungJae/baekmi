/**
 * [백미] src/lib/constants.ts
 * 앱 전체에서 쓰는 고정값(100칸, 사진 6장, 예시 판 ID, 개인정보처리방침 주소, 문의 이메일 등).
 */
import type { Grade, Visibility } from './types';

export const MAX = 100;

/**
 * 공공데이터로 미리 채운 백미판(supabase/seed/example_boards.sql)의 사용자 ID 앞부분.
 * 이 판의 순서는 평가가 아니라 지역순 목록이라, 화면에서는 접속할 때마다 순위를 섞어 보여 준다.
 */
export const EXAMPLE_PREFIX = 'b0000000-0000-4000-8000-';
export const isExampleBoard = (userId?: string | null) => !!userId && userId.startsWith(EXAMPLE_PREFIX);
export const MAX_PHOTOS = 6;

export const GRADES: Record<Grade, { label: string; hanja: string; sub: string; color: string; soft: string }> = {
  baek: { label: '백미', hanja: '百味', sub: '평생 다시 갈 최고의 맛', color: '#ffcf33', soft: '#ffcf33' },
  jin: { label: '진미', hanja: '珍味', sub: '특별히 맛있는 귀한 맛', color: '#ffb38a', soft: '#ffe0cc' },
  il: { label: '일미', hanja: '一味', sub: '믿고 가는 맛있는 집', color: '#c9dcff', soft: '#e3eeff' },
};
export const GRADE_KEYS: Grade[] = ['baek', 'jin', 'il'];

export const VIS: Record<Visibility, { label: string; help: string }> = {
  public: { label: '전체 공개', help: "'둘러보기'에 내 백미판이 나오고, 로그인한 누구나 볼 수 있어요." },
  link: { label: '링크로만', help: '둘러보기에는 나오지 않고, 내가 보낸 링크를 받은 사람만 볼 수 있어요.' },
  private: { label: '나만 보기', help: '나만 볼 수 있어요. ♥와 댓글도 받지 않아요.' },
};

export const CATS = ['한식', '국밥·탕', '고기', '면', '해산물', '분식', '중식', '일식', '양식', '아시아', '카페', '빵집', '술집', '기타'];
export const HOME_CATS = ['한식', '국밥·탕', '고기', '면', '해산물', '분식', '중식', '일식', '카페', '빵집'];
export const PASTEL = ['#ffe8dc', '#fff1c4', '#ffe1e6', '#e3f0ff', '#dcf3fb', '#eee8ff', '#ffe8dc', '#dcf3fb', '#ffe1e6', '#fff1c4'];

export const PRIVACY_URL = 'https://jangheungjae.github.io/baekmi-policy/';
export const SUPPORT_EMAIL = 'baekmi.app@gmail.com';
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.heungjae.baekmi';
