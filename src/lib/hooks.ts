/**
 * [백미] src/lib/hooks.ts
 * 자주 쓰는 데이터 훅: 내 백미, 남의 백미판(예시 판은 방문마다 섞음), 반응(♥), 같은 가게 판별(sameShop).
 */
import { useMemo } from 'react';
import { api } from './api';
import { isExampleBoard } from './constants';
import { useAuth, useQuery } from './data';
import { sortItems } from './rank';
import type { Item } from './types';
import { hashText, shuffled, useVisitSeed } from './visit';

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 같은 가게인지: 공공데이터·카카오 ID가 같거나, 이름과 동네가 같으면 같은 곳으로 본다 */
export function sameShop(a: Pick<Item, 'name' | 'area' | 'placeId' | 'kakaoId'>, b: Pick<Item, 'name' | 'area' | 'placeId' | 'kakaoId'>) {
  if (a.placeId != null && a.placeId === b.placeId) return true;
  if (a.kakaoId && a.kakaoId === b.kakaoId) return true;
  return norm(a.name) === norm(b.name) && norm(a.area) === norm(b.area);
}

export function useMyItems() {
  const uid = useAuth();
  const q = useQuery(`items:${uid}`, async () => sortItems(await api.listItems(uid!)), !!uid);
  return { ...q, items: q.data ?? [], uid };
}

/**
 * 누군가의 백미판 목록(순위 순서).
 * 미리 채운 백미판은 순서가 평가가 아니라 지역순이라, 접속할 때마다 순위를 섞어서 보여 준다.
 * 백미판 화면과 백미 상세 화면(몇 위인지)이 같은 순서를 쓰도록 이 훅 하나로 모은다.
 */
export function useBoardItems(userId?: string | null) {
  const seed = useVisitSeed();
  const q = useQuery(`items:${userId}`, async () => sortItems(await api.listItems(userId!)), !!userId);
  const items = useMemo(() => {
    const list = q.data ?? [];
    return isExampleBoard(userId) ? shuffled(list, (seed ^ hashText(userId!)) >>> 0) : list;
  }, [q.data, seed, userId]);
  return { ...q, items };
}

export function useReactions(ids: string[]) {
  const key = ids.join(',');
  return useQuery(`rx:${key}`, () => api.reactions(ids), ids.length > 0);
}

/** 관리자인지 (서버 admins 표에 있는 계정만 true) */
export function useIsAdmin() {
  const uid = useAuth();
  const q = useQuery(`admin:${uid}`, () => api.isAdmin(), !!uid);
  return q.data === true;
}

export function useMyProfile() {
  const uid = useAuth();
  return useQuery(`profile:${uid}`, () => api.getProfile(uid!), !!uid);
}
