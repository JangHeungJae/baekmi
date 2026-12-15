/**
 * [백미] src/lib/api/types.ts
 * API 인터페이스. 실서버와 체험 모드가 같은 함수 이름과 모양을 따르도록 정한다.
 */
import type { BoardSummary, Comment, Grade, Item, ItemDraft, PlaceHit, Profile, Reaction, Want } from '../types';

export type Provider = 'kakao';
export type EmailPurpose = 'signup' | 'recovery';

/** 앱이 서버에 바라는 모든 일. Supabase 구현과 체험 모드(기기 안 저장) 구현이 같은 모양을 따른다. */
export interface Api {
  mode: 'supabase' | 'demo';
  /** 현재 로그인한 사용자 ID, 없으면 null */
  userId(): string | null;
  onAuth(cb: (uid: string | null) => void): () => void;
  init(): Promise<void>;
  signIn(provider: Provider): Promise<void>;
  /** 외부 로그인에서 앱으로 돌아온 주소로 로그인 마무리(이미 끝났으면 아무 일도 안 함) */
  completeOAuth(url: string): Promise<void>;
  /** 이메일 가입: 인증 메일(6자리 숫자)을 보내면 'verify', 인증 없이 바로 로그인되면 'done' */
  emailSignUp(email: string, password: string): Promise<'verify' | 'done'>;
  emailSignIn(email: string, password: string): Promise<void>;
  /** 메일로 받은 숫자 확인. signup이면 가입 완료+로그인, recovery면 로그인(이어서 setPassword) */
  emailVerify(email: string, code: string, purpose: EmailPurpose): Promise<void>;
  emailResend(email: string, purpose: EmailPurpose): Promise<void>;
  /** 비밀번호 찾기: 인증 숫자 메일 보내기 */
  emailResetStart(email: string): Promise<void>;
  setPassword(password: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;

  getProfile(uid: string): Promise<Profile | null>;
  saveProfile(patch: Partial<Omit<Profile, 'id'>>): Promise<void>;

  listItems(uid: string): Promise<Item[]>;
  getItem(id: string): Promise<Item | null>;
  /** 내 백미판의 pos(0부터) 자리에 넣는다. 100곳이 넘치면 밀려난 항목을 돌려준다 */
  placeItem(draft: ItemDraft, grade: Grade, pos: number, id?: string): Promise<{ id: string; dropped: Item | null }>;
  updateItem(id: string, patch: Partial<ItemDraft>): Promise<void>;
  /** 내 백미 순위를 직접 바꾼다: ids 순서(1위부터)대로 다시 매긴다 */
  reorderItems(ids: string[]): Promise<void>;
  /** 관리자인지 (관리자는 다른 사람 백미의 사진·글도 고칠 수 있다) */
  isAdmin(): Promise<boolean>;
  /** '링크로만' 백미판을 링크의 비밀 코드로 연다 (맞으면 이후에도 볼 수 있음) */
  openBoard(userId: string, code: string): Promise<boolean>;
  /** 내 백미판 링크에 붙일 비밀 코드 */
  myShareCode(): Promise<string | null>;
  deleteItem(id: string): Promise<void>;
  uploadPhoto(localUri: string): Promise<string>;

  listBoards(): Promise<BoardSummary[]>;
  reactions(itemIds: string[]): Promise<Record<string, Reaction>>;
  toggleReaction(itemId: string, kind: 'like' | 'been'): Promise<void>;
  comments(itemId: string): Promise<Comment[]>;
  addComment(itemId: string, body: string): Promise<void>;
  deleteComment(id: string): Promise<void>;
  report(type: 'item' | 'comment' | 'user', id: string, reason: string): Promise<void>;
  blocks(): Promise<string[]>;
  block(uid: string): Promise<void>;
  unblock(uid: string): Promise<void>;

  wants(): Promise<Want[]>;
  addWant(w: { name: string; area: string; from: string }): Promise<void>;
  removeWant(id: string): Promise<void>;

  searchPublicPlaces(q: string): Promise<PlaceHit[]>;
  searchKakao(q: string): Promise<PlaceHit[]>;
}
