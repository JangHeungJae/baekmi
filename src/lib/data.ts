/**
 * [백미] src/lib/data.ts
 * 서버 데이터 불러오기와 화면 간 캐시(useQuery), 로그인 상태(useAuth).
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api } from './api';

/**
 * 아주 작은 데이터 도우미.
 * - useQuery: 화면에 필요한 데이터를 불러오고, 어디서든 refreshAll()을 부르면 다시 불러온다.
 * - useAuth: 로그인 상태
 */
let version = 0;
const vListeners = new Set<() => void>();
export function refreshAll() {
  version++;
  vListeners.forEach((l) => l());
}
function useVersion() {
  return useSyncExternalStore(
    (l) => {
      vListeners.add(l);
      return () => vListeners.delete(l);
    },
    () => version,
    () => version,
  );
}

export function useQuery<T>(key: string, fn: () => Promise<T>, enabled = true) {
  const v = useVersion();
  const [state, setState] = useState<{ data: T | undefined; error: string | null; loading: boolean }>({ data: undefined, error: null, loading: enabled });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const load = useCallback(async () => {
    if (!enabled) return;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await fnRef.current();
      setState({ data, error: null, loading: false });
    } catch (e) {
      setState((s) => ({ ...s, error: e instanceof Error ? e.message : '불러오지 못했어요.', loading: false }));
    }
  }, [enabled]);
  useEffect(() => {
    load();
  }, [key, v, load]);
  return { ...state, reload: load };
}

let authUid: string | null | undefined = undefined;
const aListeners = new Set<() => void>();
api.onAuth((uid) => {
  authUid = uid;
  aListeners.forEach((l) => l());
  refreshAll();
});
export function useAuth(): string | null | undefined {
  return useSyncExternalStore(
    (l) => {
      aListeners.add(l);
      return () => aListeners.delete(l);
    },
    () => authUid,
    () => authUid,
  );
}
