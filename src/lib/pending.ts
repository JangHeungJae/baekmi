/**
 * [백미] src/lib/pending.ts
 * 이메일 인증 중인 주소를 잠시 저장해, 앱을 껐다 켜도 인증 숫자 입력을 이어 할 수 있게 한다.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { EmailPurpose } from './api/types';

/**
 * 인증 메일을 확인하러 메일 앱에 다녀오는 사이 안드로이드가 앱을 종료해도
 * '숫자 입력' 단계로 바로 돌아올 수 있게 기억해 둔다. (15분 동안만)
 */
const KEY = 'baekmi.pendingEmail.v1';
export type Pending = { email: string; purpose: EmailPurpose; at: number };

export async function savePending(email: string, purpose: EmailPurpose) {
  await AsyncStorage.setItem(KEY, JSON.stringify({ email: email.trim(), purpose, at: Date.now() })).catch(() => {});
}
export async function loadPending(): Promise<Pending | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Pending;
    if (!p?.email || Date.now() - p.at > 15 * 60 * 1000) return null;
    return p;
  } catch {
    return null;
  }
}
export async function clearPending() {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}
