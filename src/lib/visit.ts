/**
 * [백미] src/lib/visit.ts
 * 방문(앱을 열거나 돌아올 때)마다 바뀌는 섞기 값. 홈·둘러보기·예시 판 순서를 매번 새로 섞는 데 쓴다.
 */
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import type { BoardSummary } from './types';

/**
 * 접속 번호(섞기용 씨앗).
 * 앱을 새로 열 때마다, 그리고 다른 앱에 갔다가 돌아올 때마다 바뀐다.
 * (안드로이드는 앱을 닫아도 뒤에서 살아 있는 경우가 많아서, 시간과 상관없이 돌아올 때마다 새로 섞는다)
 * 홈·둘러보기의 '남의 백미'가 이 값으로 백미판 순서와 보여 줄 식당을 섞는다.
 * 앱을 쓰는 동안(탭을 오가는 동안)에는 그대로라서 카드가 갑자기 바뀌지 않는다.
 */
const newSeed = () => Math.floor(Math.random() * 0x7ffffffe) + 1;

let seed = newSeed();
let wasAway = false;
const listeners = new Set<() => void>();

/** 지금 바로 새로 섞는다 (화면을 아래로 당겨 새로 고칠 때) */
export function reshuffle() {
  seed = newSeed();
  listeners.forEach((l) => l());
}

AppState.addEventListener('change', (s) => {
  if (s === 'background') wasAway = true;
  else if (s === 'active' && wasAway) {
    wasAway = false;
    reshuffle();
  }
});

export function useVisitSeed(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => seed,
    () => seed,
  );
}

/** 같은 씨앗이면 늘 같은 결과가 나오는 섞기 (다시 그려져도 순서가 튀지 않게) */
export function shuffled<T>(arr: readonly T[], seedValue: number): T[] {
  let s = seedValue >>> 0 || 1;
  const rnd = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 글자열을 숫자로 (백미판마다 섞는 결과가 달라지게) */
export function hashText(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 백미판 순서를 섞고, 판마다 순위 위쪽 20곳(pool) 가운데 per곳을 골라 top에 담는다.
 * 사진이 있는 곳과 없는 곳을 가리지 않고 고르게 섞는다.
 */
export function mixBoards(boards: readonly BoardSummary[], seedValue: number, per: number, limit = boards.length): BoardSummary[] {
  return shuffled(boards, seedValue)
    .slice(0, limit)
    .map((b) => ({ ...b, top: shuffled(b.pool.length ? b.pool : b.top, (seedValue ^ hashText(b.userId)) >>> 0).slice(0, per) }));
}
