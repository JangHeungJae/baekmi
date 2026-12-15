/**
 * [백미] src/app/board/[userId].tsx
 * 다른 사람의 백미판 화면. "링크로만" 판은 링크에 붙은 비밀 코드(k)가 맞아야 열린다.
 */
import { Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Board100, ItemRow } from '@/components/items';
import { ErrorBox, H2, Loading, Muted } from '@/components/ui';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/data';
import { isExampleBoard } from '@/lib/constants';
import { useBoardItems, useReactions } from '@/lib/hooks';
import { T } from '@/lib/theme';
import { askReport } from '@/components/report';

export default function OtherBoard() {
  const { userId, k } = useLocalSearchParams<{ userId: string; k?: string }>();
  // 링크(비밀 코드 k)로 들어왔으면 먼저 열람 권한을 받고 나서 목록을 부른다 ('링크로만' 판)
  const opened = useQuery(`open:${userId}:${k ?? ''}`, async () => (k ? api.openBoard(userId, k) : true));
  const ready = opened.data !== undefined;
  const prof = useQuery(`profile:${userId}`, () => api.getProfile(userId));
  // 미리 채운 백미판은 접속할 때마다 순위가 섞여 보인다 (useBoardItems)
  const items = useBoardItems(ready ? userId : null);
  const list = items.items;
  const rx = useReactions(list.map((i) => i.id));
  const likes = Object.values(rx.data ?? {}).reduce((a, r) => a + r.like, 0);

  if (prof.loading && !prof.data) return <Loading />;
  if (prof.error || items.error) return <ErrorBox message={prof.error || items.error || ''} onRetry={() => (prof.reload(), items.reload())} />;
  if (!prof.data) return <ErrorBox message="백미판을 찾을 수 없어요." />;
  // 남의 비공개 판, 또는 링크 없이 연 '링크로만' 판
  const hidden = prof.data.visibility !== 'public' && list.length === 0 && !items.loading;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: T.bg }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }}>
      <Stack.Screen options={{ title: `${prof.data.nick}의 백미` }} />
      {hidden ? (
        <Muted style={{ textAlign: 'center', paddingVertical: 40, fontSize: 14 }}>{prof.data.visibility === 'link' ? '주인이 보낸 링크로만 볼 수 있는 백미판이에요.' : '주인이 비공개로 설정한 백미판이에요.'}</Muted>
      ) : (
        <>
          {prof.data.intro ? <Muted style={{ fontSize: 14 }}>{prof.data.intro}</Muted> : null}
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10 }}>
            <Text style={{ fontSize: 36, fontWeight: '800', color: T.ink }}>{list.length}</Text>
            <Text style={{ fontSize: 16, color: T.mute }}>/ 100 · ♥ {likes}</Text>
          </View>
          <Board100 items={list} />
          <H2>순위</H2>
          {isExampleBoard(userId) ? <Muted style={{ marginTop: -4, marginBottom: 6 }}>공공데이터로 모은 판이라 들러 볼 때마다 순서가 바뀌어요.</Muted> : null}
          {list.map((it, i) => (
            <ItemRow key={it.id} it={it} n={i + 1} r={rx.data?.[it.id]} />
          ))}
          {!list.length && <Muted style={{ textAlign: 'center', paddingVertical: 30 }}>아직 채운 칸이 없어요.</Muted>}
          <Pressable onPress={() => askReport('user', userId)} style={{ alignSelf: 'center', marginTop: 24 }} hitSlop={8}>
            <Muted style={{ textDecorationLine: 'underline' }}>이 백미판 신고</Muted>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}
