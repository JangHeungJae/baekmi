/**
 * [백미] src/lib/api/demo.ts
 * 체험 모드 API. 서버 설정이 없을 때 휴대폰 안에서만 동작하도록 같은 기능을 흉내 낸다(개발·시연용).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { areaOf } from '../parse';
import { uid } from '../rank';
import type { BoardSummary, Comment, Grade, Item, ItemDraft, PlaceHit, Profile, Reaction, Want } from '../types';
import type { Api } from './types';

/**
 * 체험 모드: Supabase를 연결하기 전에도 앱 전체를 써 볼 수 있게, 모든 데이터를 이 기기 안에 저장한다.
 * '예시 사용자'의 백미판 하나와 예시 식당 목록이 들어 있다(실제 식당 아님).
 */
const KEY = 'baekmi/demo/v2';
const ME = 'demo-me';
const EX = 'demo-example';

type DB = {
  signedIn: boolean;
  profiles: Record<string, Profile>;
  items: Item[];
  reactions: { userId: string; itemId: string; kind: 'like' | 'been' }[];
  comments: Comment[];
  wants: Want[];
  blocks: string[];
};

const now = () => new Date().toISOString();
const exItem = (i: number, grade: Grade, name: string, area: string, cat: string, menu: string, review: string): Item => ({
  id: `ex${i}`, userId: EX, grade, rank: i, name, area, cat, menu, review, photos: [], placeId: null, kakaoId: null, mapUrl: null, createdAt: now(),
});
function seed(): DB {
  return {
    signedIn: false,
    profiles: {
      [ME]: { id: ME, nick: '', intro: '', visibility: 'public', allowComments: true },
      [EX]: { id: EX, nick: '예시 사용자', intro: '국밥과 칼국수를 좋아하는 예시 백미판이에요.', visibility: 'public', allowComments: true },
    },
    items: [
      exItem(0, 'baek', '예시 손칼국수', '석바위', '면', '바지락 칼국수', '국물이 시원하고 김치가 맛있어요.'),
      exItem(1, 'baek', '예시 순두부집', '주안동', '한식', '들기름 순두부', '부모님 모시고 가기 좋아요.'),
      exItem(2, 'jin', '예시 갈비', '구월동', '고기', '돼지갈비', '주말엔 웨이팅이 있어요.'),
      exItem(3, 'il', '예시 베이커리', '주안동', '빵집', '소금빵', '소금빵은 오전에 품절돼요.'),
    ],
    reactions: [],
    comments: [{ id: 'c1', itemId: 'ex0', authorId: EX, authorNick: '예시 사용자', body: '여기 겨울에 특히 좋아요!', createdAt: now() }],
    wants: [],
    blocks: [],
  };
}
const SAMPLE_PLACES = [
  ['예시 국밥', '인천광역시 미추홀구 주안동 123-4', '한식'],
  ['예시 국수집', '인천광역시 미추홀구 석바위로 45', '한식'],
  ['예시 냉면', '인천광역시 중구 신포동 12', '한식'],
  ['예시 커피', '인천광역시 연수구 송도동 7', '커피숍'],
  ['예시 중화요리', '인천광역시 남동구 간석동 88', '중국식'],
];

export function createDemoApi(): Api {
  let db: DB = seed();
  const listeners = new Set<(uid: string | null) => void>();
  const emit = () => listeners.forEach((l) => l(db.signedIn ? ME : null));
  const save = () => AsyncStorage.setItem(KEY, JSON.stringify(db)).catch(() => {});
  const mine = () => db.items.filter((i) => i.userId === ME).sort((a, b) => a.rank - b.rank);
  const reRank = (ids: string[]) => ids.forEach((id, i) => {
    const it = db.items.find((x) => x.id === id);
    if (it) it.rank = i;
  });

  return {
    mode: 'demo',
    userId: () => (db.signedIn ? ME : null),
    onAuth(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async init() {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) db = { ...seed(), ...JSON.parse(raw) };
      } catch {}
      emit();
    },
    async signIn() {
      db.signedIn = true;
      save();
      emit();
    },
    async completeOAuth() {},
    async emailSignUp() {
      return 'verify' as const;
    },
    async emailSignIn() {
      db.signedIn = true;
      save();
      emit();
    },
    async emailVerify(_e, code, purpose) {
      if (!/^\d{6,8}$/.test(code.trim())) throw new Error('메일로 받은 숫자를 넣어 주세요. 지금은 둘러보기 중이라 아무 숫자 6~8자리면 됩니다.');
      if (purpose === 'signup' || purpose === 'recovery') {
        db.signedIn = true;
        save();
        emit();
      }
    },
    async emailResend() {},
    async emailResetStart() {},
    async setPassword() {},
    async signOut() {
      db.signedIn = false;
      save();
      emit();
    },
    async deleteAccount() {
      db = seed();
      save();
      emit();
    },
    async getProfile(id) {
      return db.profiles[id] ?? null;
    },
    async saveProfile(p) {
      // 닉네임은 겹치지 않게 (서버의 profiles_nick_unique와 같은 기준: 앞뒤 공백 빼고 대소문자 무시)
      const want = p.nick?.trim().toLowerCase();
      if (want && Object.values(db.profiles).some((x) => x.id !== ME && x.nick.trim().toLowerCase() === want)) throw new Error('이미 다른 분이 쓰는 닉네임이에요. 다른 닉네임으로 정해 주세요.');
      db.profiles[ME] = { ...db.profiles[ME], ...p };
      save();
    },
    async listItems(id) {
      if (id !== ME && db.profiles[id]?.visibility === 'private') return [];
      return db.items.filter((i) => i.userId === id).sort((a, b) => a.rank - b.rank);
    },
    async getItem(id) {
      return db.items.find((i) => i.id === id) ?? null;
    },
    async placeItem(d: ItemDraft, grade, pos, id) {
      let it = id ? db.items.find((x) => x.id === id && x.userId === ME) : undefined;
      if (it) Object.assign(it, d, { grade });
      else {
        it = { ...d, id: uid(), userId: ME, grade, rank: 0, createdAt: now() };
        db.items.push(it);
      }
      const ids = mine().map((x) => x.id).filter((x) => x !== it!.id);
      ids.splice(Math.max(0, Math.min(pos, ids.length)), 0, it.id);
      let dropped: Item | null = null;
      if (ids.length > 100) {
        const lastId = ids.pop()!;
        dropped = db.items.find((x) => x.id === lastId) ?? null;
        db.items = db.items.filter((x) => x.id !== lastId);
      }
      reRank(ids);
      save();
      return { id: it.id, dropped };
    },
    async updateItem(id, p) {
      const it = db.items.find((x) => x.id === id && x.userId === ME);
      if (it) Object.assign(it, p);
      save();
    },
    async openBoard() {
      return true; // 체험 모드는 휴대폰 안 자료라 막을 것이 없다
    },
    async myShareCode() {
      return 'demo';
    },
    async isAdmin() {
      return false; // 체험 모드에는 관리자가 없다
    },
    async reorderItems(ids) {
      // 내 백미만, 받은 순서대로 다시 번호를 매긴다 (빠진 항목은 뒤에 그대로)
      const own = new Set(mine().map((x) => x.id));
      const given = ids.filter((id) => own.has(id));
      reRank([...given, ...mine().map((x) => x.id).filter((id) => !given.includes(id))]);
      save();
    },
    async deleteItem(id) {
      db.items = db.items.filter((x) => x.id !== id);
      db.reactions = db.reactions.filter((r) => r.itemId !== id);
      db.comments = db.comments.filter((c) => c.itemId !== id);
      reRank(mine().map((x) => x.id));
      save();
    },
    async uploadPhoto(localUri) {
      return localUri;
    },
    async listBoards() {
      const owners = Object.values(db.profiles).filter((p) => p.id !== ME && p.visibility === 'public' && !db.blocks.includes(p.id));
      return owners.map<BoardSummary>((p) => {
        const its = db.items.filter((i) => i.userId === p.id).sort((a, b) => a.rank - b.rank);
        const likes = db.reactions.filter((r) => r.kind === 'like' && its.some((i) => i.id === r.itemId)).length;
        return { userId: p.id, nick: p.nick, intro: p.intro, count: its.length, likes, top: its.slice(0, 4), pool: its.slice(0, 20) };
      }).filter((b) => b.count > 0);
    },
    async reactions(ids) {
      const out: Record<string, Reaction> = {};
      for (const i of ids) {
        const rs = db.reactions.filter((r) => r.itemId === i);
        out[i] = {
          like: rs.filter((r) => r.kind === 'like').length,
          been: rs.filter((r) => r.kind === 'been').length,
          mineLike: rs.some((r) => r.kind === 'like' && r.userId === ME),
          mineBeen: rs.some((r) => r.kind === 'been' && r.userId === ME),
          comments: db.comments.filter((c) => c.itemId === i).length,
        };
      }
      return out;
    },
    async toggleReaction(itemId, kind) {
      const has = db.reactions.some((r) => r.itemId === itemId && r.kind === kind && r.userId === ME);
      db.reactions = has ? db.reactions.filter((r) => !(r.itemId === itemId && r.kind === kind && r.userId === ME)) : [...db.reactions, { userId: ME, itemId, kind }];
      save();
    },
    async comments(itemId) {
      return db.comments.filter((c) => c.itemId === itemId && !db.blocks.includes(c.authorId)).map((c) => ({ ...c, authorNick: c.authorId === ME ? db.profiles[ME].nick || '나' : c.authorNick }));
    },
    async addComment(itemId, body) {
      db.comments.push({ id: uid(), itemId, authorId: ME, authorNick: db.profiles[ME].nick, body, createdAt: now() });
      save();
    },
    async deleteComment(id) {
      db.comments = db.comments.filter((c) => c.id !== id);
      save();
    },
    async report() {},
    async blocks() {
      return db.blocks;
    },
    async block(id) {
      if (!db.blocks.includes(id)) db.blocks.push(id);
      save();
    },
    async unblock(id) {
      db.blocks = db.blocks.filter((b) => b !== id);
      save();
    },
    async wants() {
      return db.wants;
    },
    async addWant(w) {
      db.wants.unshift({ id: uid(), ...w, createdAt: now() });
      save();
    },
    async removeWant(id) {
      db.wants = db.wants.filter((w) => w.id !== id);
      save();
    },
    async searchPublicPlaces(q) {
      const t = q.trim();
      if (!t) return [];
      return SAMPLE_PLACES.filter(([n]) => n.includes(t) || t.includes(n.replace('예시 ', ''))).map<PlaceHit>(([name, address, kind], i) => ({
        source: 'public', key: `s${i}`, name, address, area: areaOf(address), kind, placeId: null, kakaoId: null, kakaoUrl: null,
      }));
    },
    async searchKakao() {
      return [];
    },
  };
}
