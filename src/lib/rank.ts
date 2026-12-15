/**
 * [백미] src/lib/rank.ts
 * 순위 정하기 알고리즘. 같은 등급 식당들 사이에서 "어디가 더 좋았나요?"를 이진 탐색으로 물어 몇 번 만에 자리를 찾는다.
 */
import { GRADE_KEYS } from './constants';
import type { Grade, Item } from './types';

/** 같은 등급 안에서 비교로 자리를 찾는 이진 탐색 상태 */
export type Search = { list: Item[]; lo: number; hi: number; base: number; grade: Grade };

/** items: 내 백미 전체(순서대로). exceptId: 다시 평가 중인 항목 */
export function startSearch(items: Item[], grade: Grade, exceptId?: string): Search {
  const rest = items.filter((x) => x.id !== exceptId);
  const gi = GRADE_KEYS.indexOf(grade);
  const list = rest.filter((x) => x.grade === grade);
  const base = rest.filter((x) => GRADE_KEYS.indexOf(x.grade) < gi).length;
  return { list, lo: 0, hi: list.length, base, grade };
}
export const midOf = (q: Search) => (q.lo + q.hi) >> 1;
export const isDone = (q: Search) => q.lo >= q.hi;
export const globalPos = (q: Search) => q.base + q.lo;
export function answer(q: Search, a: 'new' | 'old' | 'same' | 'skip'): Search {
  const m = midOf(q);
  if (a === 'new') return { ...q, hi: m };
  if (a === 'old') return { ...q, lo: m + 1 };
  if (a === 'same') return { ...q, lo: m + 1, hi: m + 1 };
  return { ...q, lo: m, hi: m };
}
export const remaining = (q: Search) => Math.ceil(Math.log2(q.hi - q.lo + 1));

/** 등급 순서를 지키도록 정렬 */
export const sortItems = (items: Item[]) => [...items].sort((a, b) => GRADE_KEYS.indexOf(a.grade) - GRADE_KEYS.indexOf(b.grade) || a.rank - b.rank);

export function josa(word: string, a: string, b: string): string {
  const c = word.trim().slice(-1).charCodeAt(0);
  if (c < 0xac00 || c > 0xd7a3) return `${word}${a}(${b})`;
  return word + ((c - 0xac00) % 28 ? a : b);
}

export function ago(iso: string): string {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  if (m < 1440) return `${Math.round(m / 60)}시간 전`;
  return `${Math.round(m / 1440)}일 전`;
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
