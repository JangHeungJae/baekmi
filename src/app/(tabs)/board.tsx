/**
 * [백미] src/app/(tabs)/board.tsx
 * "백미판" 탭. 내 백미 100칸 판과 전체 순위를 보여 주고, 순위 바꾸기로 들어갈 수 있다.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { RecordFab } from '@/components/Fab';
import { Board100, ItemRow, Progress } from '@/components/items';
import { ReorderList } from '@/components/reorder';
import { H2, Muted } from '@/components/ui';
import { api } from '@/lib/api';
import { GRADES, GRADE_KEYS, MAX } from '@/lib/constants';
import { refreshAll } from '@/lib/data';
import { useMyItems, useMyProfile, useReactions } from '@/lib/hooks';
import { T } from '@/lib/theme';

export default function BoardTab() {
  const { items } = useMyItems();
  const profile = useMyProfile();
  const rx = useReactions(items.map((i) => i.id));
  const n = items.length;
  // 순위 바꾸기 모드: 내 백미 순서를 ▲▼로 직접 고친다
  const [editing, setEditing] = useState(false);
  const saveOrder = async (ids: string[]) => {
    await api.reorderItems(ids);
    refreshAll();
    setEditing(false);
  };
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 110 }}>
        <Muted style={{ fontSize: 14 }}>{profile.data?.intro || '평생 단 100곳, 내 입맛이 고른 맛집으로 채우는 백미판이에요.'}</Muted>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10, marginBottom: 8 }}>
          <Text style={{ fontSize: 40, fontWeight: '800', color: T.ink }}>{n}</Text>
          <Text style={{ fontSize: 16, color: T.mute }}>/ 100</Text>
          <Muted style={{ marginLeft: 'auto' }}>{n >= MAX ? '백 곳을 다 채웠어요. 새 곳은 겨뤄서 들어와요' : `${MAX - n}칸 남았어요`}</Muted>
        </View>
        <Progress n={n} />
        <Muted style={{ marginTop: 8 }}>{GRADE_KEYS.map((g) => `${GRADES[g].label} ${items.filter((x) => x.grade === g).length}`).join(' · ')}</Muted>
        <Board100 items={items} mine onAdd={() => router.push('/record')} />
        {n ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <H2>{editing ? '순위 바꾸기' : '전체 순위'}</H2>
              {!editing && n > 1 ? (
                <Pressable onPress={() => setEditing(true)} hitSlop={10} accessibilityRole="button" style={({ pressed }) => ({ backgroundColor: T.plane, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 7, marginTop: 14, opacity: pressed ? 0.6 : 1 })}>
                  <Text style={{ color: T.ink, fontSize: 13, fontWeight: '700' }}>순위 바꾸기</Text>
                </Pressable>
              ) : null}
            </View>
            {editing ? (
              <ReorderList items={items} onSave={saveOrder} onCancel={() => setEditing(false)} />
            ) : (
              items.map((it, i) => <ItemRow key={it.id} it={it} n={i + 1} r={rx.data?.[it.id]} />)
            )}
          </>
        ) : (
          <Muted style={{ textAlign: 'center', paddingVertical: 30, fontSize: 14 }}>노란 칸을 눌러 첫 번째 백미를 채워 보세요.</Muted>
        )}
      </ScrollView>
      {!editing && <RecordFab count={n} />}
    </View>
  );
}
