/**
 * [백미] src/lib/tutorial.ts
 * 사용법 안내를 이미 봤는지 휴대폰에 기억한다.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

/** 처음 실행 튜토리얼을 봤는지 (이 휴대폰 기준) */
const KEY = 'baekmi.tutorial.v1';

export async function tutorialSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return true; // 저장소를 못 읽으면 튜토리얼 때문에 막히지 않게 본 것으로 친다
  }
}

export async function markTutorialSeen(): Promise<void> {
  await AsyncStorage.setItem(KEY, '1').catch(() => {});
}
