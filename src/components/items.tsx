/**
 * [백미] src/components/items.tsx
 * 식당 카드 모음(큰 카드, 100칸 판의 작은 칸, 빈 칸).
 */
import { router } from 'expo-router';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { GRADES, MAX } from '@/lib/constants';
import { R, T } from '@/lib/theme';
import type { Item, Reaction } from '@/lib/types';
import { Icon, Muted, Photo, RankBadge } from './ui';

export const metaOf = (it: Item) => [GRADES[it.grade].label, it.area, it.cat].filter(Boolean).join(' · ');
const openItem = (id: string) => router.push({ pathname: '/item/[id]', params: { id } });

function Hearts({ r }: { r?: Reaction }) {
  if (!r?.like) return null;
  return <Text style={{ color: T.heart, fontSize: 12, fontWeight: '700' }}> ♥ {r.like}</Text>;
}

/** 1위 큰 사진 카드 */
export function BigCard({ it, r }: { it: Item; r?: Reaction }) {
  return (
    <Pressable onPress={() => openItem(it.id)} accessibilityRole="button" accessibilityLabel={`1위 ${it.name}`} style={{ borderRadius: R.xl, backgroundColor: T.bg, overflow: 'hidden', elevation: 3, shadowColor: '#14142a', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }}>
      <Photo uri={it.photos[0]} label={it.name} cat={it.cat} radius={0} style={{ width: '100%', aspectRatio: 16 / 10 }} full>
        <RankBadge n={1} grade={it.grade} big />
      </Photo>
      <View style={{ padding: 16, paddingTop: 14 }}>
        <Text style={{ color: T.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.6 }} numberOfLines={1}>
          {it.name}
        </Text>
        <Text style={{ color: T.mute, fontSize: 13, marginTop: 2 }}>
          {metaOf(it)}
          {it.menu ? ` · ${it.menu}` : ''}
          <Hearts r={r} />
        </Text>
        {it.review ? (
          <Text style={{ color: T.sub, fontSize: 14, marginTop: 8 }} numberOfLines={2}>
            “{it.review}”
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** 2열 사진 카드 */
export function GridCard({ it, n, r, width }: { it: Item; n: number; r?: Reaction; width: number }) {
  return (
    <Pressable onPress={() => openItem(it.id)} style={{ width }} accessibilityRole="button" accessibilityLabel={`${n}위 ${it.name}`}>
      <Photo uri={it.photos[0]} label={it.name} cat={it.cat} size={width} radius={R.lg}>
        <RankBadge n={n} grade={it.grade} />
      </Photo>
      <Text style={{ color: T.ink, fontSize: 15, fontWeight: '700', marginTop: 8, letterSpacing: -0.4 }} numberOfLines={1}>
        {it.name}
      </Text>
      <Text style={{ color: T.mute, fontSize: 12 }} numberOfLines={1}>
        {metaOf(it)}
        <Hearts r={r} />
      </Text>
    </Pressable>
  );
}

export function EmptySlot({ n, width, onPress }: { n: number; width: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${n}번째 백미 채우기`} style={{ width, height: width, borderRadius: R.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: T.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: T.soft, fontSize: 24, fontWeight: '800' }}>{n}</Text>
      <Muted>다음 백미 채우기</Muted>
    </Pressable>
  );
}

/** 목록 한 줄 */
export function ItemRow({ it, n, r }: { it: Item; n: number; r?: Reaction }) {
  return (
    <Pressable onPress={() => openItem(it.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: T.line, opacity: pressed ? 0.6 : 1 })} accessibilityRole="button">
      <Text style={{ width: 26, textAlign: 'center', color: T.ink, fontWeight: '800', fontSize: 15 }}>{n}</Text>
      <Photo uri={it.photos[0]} label={it.name} cat={it.cat} size={64} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: T.ink, fontSize: 16, fontWeight: '700' }} numberOfLines={1}>
          {it.name}
        </Text>
        <Muted numberOfLines={1} style={{ marginTop: 2 }}>
          {it.review || metaOf(it)}
        </Muted>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', backgroundColor: GRADES[it.grade].color, color: T.ink, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 99, overflow: 'hidden' }}>{GRADES[it.grade].label}</Text>
        {r?.like ? <Text style={{ color: T.heart, fontSize: 12 }}>♥ {r.like}</Text> : null}
        {r?.comments ? <Muted style={{ fontSize: 12 }}>댓글 {r.comments}</Muted> : null}
      </View>
    </Pressable>
  );
}

/** 10×10 백미판 */
export function Board100({ items, mine, onAdd }: { items: Item[]; mine?: boolean; onAdd?: () => void }) {
  const { width } = useWindowDimensions();
  const cell = Math.floor((Math.min(width, 520) - 40 - 27) / 10);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginVertical: 6 }} accessibilityLabel={`백미판 ${items.length}칸 채움`}>
      {Array.from({ length: MAX }, (_, i) => {
        const it = items[i];
        if (it)
          return (
            <Pressable key={it.id} onPress={() => openItem(it.id)} accessibilityLabel={`${i + 1}위 ${it.name}`}>
              <Photo uri={it.photos[0]} label={it.name} cat={it.cat} size={cell} radius={7} style={{ borderWidth: 2, borderColor: GRADES[it.grade].color }} />
            </Pressable>
          );
        if (mine && i === items.length)
          return (
            <Pressable key={`n${i}`} onPress={onAdd} accessibilityLabel={`${i + 1}번째 칸 채우기`} style={{ width: cell, height: cell, borderRadius: 7, backgroundColor: T.sunSoft, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#d9a800', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="plus" color={T.sunDeep} size={14} />
            </Pressable>
          );
        return (
          <View key={`e${i}`} style={{ width: cell, height: cell, borderRadius: 7, backgroundColor: T.plane, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: T.soft, fontSize: 9, fontWeight: '600' }}>{i + 1}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function Progress({ n, onSun }: { n: number; onSun?: boolean }) {
  return (
    <View style={{ height: onSun ? 8 : 6, borderRadius: 4, backgroundColor: onSun ? 'rgba(255,255,255,0.6)' : T.plane }}>
      <View style={{ width: `${Math.min(100, n)}%`, height: '100%', borderRadius: 4, backgroundColor: onSun ? T.ink : T.sun }} />
    </View>
  );
}
