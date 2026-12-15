/**
 * [백미] src/app/(tabs)/explore.tsx
 * "둘러보기" 탭. 다른 사람들의 공개 백미판을 들어올 때마다 섞어서 보여 준다.
 */
import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { ErrorBox, Loading, Muted, Photo } from '@/components/ui';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/data';
import { R, T } from '@/lib/theme';
import { mixBoards, reshuffle, useVisitSeed } from '@/lib/visit';

export default function Explore() {
  // 홈과 같은 씨앗으로 섞는다: 앱을 열 때마다·다른 앱에서 돌아올 때마다·아래로 당길 때마다 백미판 순서와 보여 줄 식당이 바뀐다
  const visit = useVisitSeed();
  const boards = useQuery(`boards:${visit}`, () => api.listBoards());
  const list = useMemo(() => mixBoards(boards.data ?? [], visit, 4), [boards.data, visit]);
  if (boards.loading && !boards.data) return <Loading />;
  if (boards.error) return <ErrorBox message={boards.error} onRetry={boards.reload} />;
  return (
    <FlatList
      style={{ backgroundColor: T.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 12 }}
      data={list}
      keyExtractor={(b) => b.userId}
      refreshControl={<RefreshControl refreshing={false} onRefresh={reshuffle} />}
      ListHeaderComponent={<Muted style={{ fontSize: 14, marginBottom: 4 }}>다른 사람이 고른 100곳을 구경하고, 마음에 드는 곳엔 ♥와 댓글을, 가 보고 싶은 곳은 찜해 두세요.</Muted>}
      ListEmptyComponent={<Muted style={{ textAlign: 'center', paddingVertical: 40 }}>아직 공개된 백미판이 없어요.</Muted>}
      renderItem={({ item: b }) => (
        <Pressable onPress={() => router.push({ pathname: '/board/[userId]', params: { userId: b.userId } })} style={{ borderWidth: 1, borderColor: T.line, borderRadius: R.lg, padding: 14 }} accessibilityRole="button">
          <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>{b.nick}의 백미</Text>
          <Muted>
            {b.count}/100 · ♥ {b.likes}
            {b.intro ? ` · ${b.intro}` : ''}
          </Muted>
          <View style={{ flexDirection: 'row', gap: 4, marginTop: 12 }}>
            {[0, 1, 2, 3].map((k) => (
              <Photo key={k} uri={b.top[k]?.photos[0]} label={b.top[k]?.name ?? ' '} cat={b.top[k]?.cat} radius={12} style={{ flex: 1, aspectRatio: 1 }} />
            ))}
          </View>
        </Pressable>
      )}
    />
  );
}
