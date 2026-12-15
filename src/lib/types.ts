/**
 * [백미] src/lib/types.ts
 * 앱의 기본 자료형(백미 기록 Item, 등급 Grade, 프로필 등)과 등급 표시 정보.
 */
export type Grade = 'baek' | 'jin' | 'il';
export type Visibility = 'public' | 'link' | 'private';

export type Profile = {
  id: string;
  nick: string;
  intro: string;
  visibility: Visibility;
  allowComments: boolean;
};

export type Item = {
  id: string;
  userId: string;
  grade: Grade;
  rank: number;
  name: string;
  area: string;
  cat: string;
  menu: string;
  review: string;
  /** 사진 주소 (서버 공개 URL, 체험 모드에선 기기 안 파일 주소) */
  photos: string[];
  placeId: number | null;
  kakaoId: string | null;
  mapUrl: string | null;
  createdAt: string;
};

export type ItemDraft = Pick<Item, 'name' | 'area' | 'cat' | 'menu' | 'review' | 'photos' | 'placeId' | 'kakaoId' | 'mapUrl'>;

export type Reaction = { like: number; been: number; mineLike: boolean; mineBeen: boolean; comments: number };

export type Comment = { id: string; itemId: string; authorId: string; authorNick: string; body: string; createdAt: string };

export type Want = { id: string; name: string; area: string; from: string; createdAt: string };

/** top: 순위 위쪽 4곳(둘러보기용) · pool: 홈 추천에서 섞어 고를 후보(순위 위쪽 최대 20곳) */
export type BoardSummary = { userId: string; nick: string; intro: string; count: number; likes: number; top: Item[]; pool: Item[] };

/** 식당 검색 결과. public = 공공데이터(저장 가능), kakao = 카카오 실시간(ID·URL만 저장) */
export type PlaceHit = {
  source: 'public' | 'kakao';
  key: string;
  name: string;
  address: string;
  area: string;
  kind: string;
  placeId: number | null;
  kakaoId: string | null;
  kakaoUrl: string | null;
};
