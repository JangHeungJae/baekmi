/**
 * [백미] src/app/handle-share.tsx
 * 네이버지도·카카오맵 등에서 "공유 → 백미"로 들어온 글을 읽어 백미 채우기 화면으로 넘긴다.
 */
import { router } from 'expo-router';
import { useIncomingShare } from 'expo-sharing';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Muted } from '@/components/ui';
import { T } from '@/lib/theme';

/** 네이버지도·카카오맵 등에서 '공유 → 백미'로 들어왔을 때: 받은 글과 링크를 기록하기 화면으로 넘긴다 */
export default function HandleShare() {
  const { sharedPayloads, resolvedSharedPayloads, isResolving, clearSharedPayloads } = useIncomingShare();

  useEffect(() => {
    if (isResolving) return;
    const text = sharedPayloads
      .filter((p) => p.shareType === 'text' || p.shareType === 'url')
      .map((p) => p.value)
      .join('\n')
      .slice(0, 2000);
    const resolved = resolvedSharedPayloads.find((p) => p.contentType === 'website')?.contentUri ?? '';
    clearSharedPayloads();
    if (!text && !resolved) {
      router.replace('/');
      return;
    }
    router.replace({ pathname: '/record', params: { shared: text, sharedUrl: resolved } });
  }, [isResolving, sharedPayloads, resolvedSharedPayloads, clearSharedPayloads]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: T.bg }}>
      <ActivityIndicator color={T.ink} />
      <Muted>공유받은 장소를 읽는 중이에요…</Muted>
    </View>
  );
}
