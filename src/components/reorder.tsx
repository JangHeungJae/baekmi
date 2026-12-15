/**
 * [백미] src/components/reorder.tsx
 * 내 백미 순위를 ▲▼ 버튼으로 직접 바꾸는 목록(순위 바꾸기).
 */
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { GRADES } from '@/lib/constants';
import { T } from '@/lib/theme';
import type { Item } from '@/lib/types';
import { Button, Muted, Photo, tap } from './ui';

/**
 * 내 백미 순위를 직접 바꾸는 목록.
 * ▲▼를 누르면 한 칸씩, 길게 누르면 같은 등급의 맨 위·맨 아래로 옮긴다.
 * 백미 > 진미 > 일미 순서는 지켜야 해서 등급 경계를 넘지는 않는다 (등급은 '다시 평가'로 바꾼다).
 */
export function ReorderList({ items, onSave, onCancel }: { items: Item[]; onSave: (ids: string[]) => Promise<void>; onCancel: () => void }) {
  const [list, setList] = useState(items);
  const [busy, setBusy] = useState(false);
  const changed = list.some((x, i) => x.id !== items[i]?.id);

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= list.length || list[to].grade !== list[from].grade) return;
    tap();
    const next = list.slice();
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    setList(next);
  };
  const edge = (i: number, dir: -1 | 1) => {
    let j = i;
    while (list[j + dir] && list[j + dir].grade === list[i].grade) j += dir;
    move(i, j);
  };
  const save = async () => {
    setBusy(true);
    try {
      await onSave(list.map((x) => x.id));
    } catch (e) {
      Alert.alert('순위 바꾸기', e instanceof Error ? e.message : '저장하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Muted style={{ fontSize: 13, lineHeight: 19, marginBottom: 6 }}>
        ▲▼를 누르면 한 칸씩 옮겨요. 길게 누르면 같은 등급의 맨 위·맨 아래로 가요. 등급(백미·진미·일미)을 바꾸려면 백미를 열어 다시 평가해 주세요.
      </Muted>
      {list.map((it, i) => {
        const upOk = list[i - 1]?.grade === it.grade;
        const downOk = list[i + 1]?.grade === it.grade;
        return (
          <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: T.line }}>
            <Text style={{ width: 26, textAlign: 'center', color: T.ink, fontWeight: '800', fontSize: 15 }}>{i + 1}</Text>
            <Photo uri={it.photos[0]} label={it.name} cat={it.cat} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: T.ink, fontSize: 15, fontWeight: '700' }} numberOfLines={1}>
                {it.name}
              </Text>
              <Text style={{ alignSelf: 'flex-start', marginTop: 3, fontSize: 11, fontWeight: '700', backgroundColor: GRADES[it.grade].color, color: T.ink, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 99, overflow: 'hidden' }}>{GRADES[it.grade].label}</Text>
            </View>
            <Arrow up disabled={!upOk || busy} onPress={() => move(i, i - 1)} onLongPress={() => edge(i, -1)} label={`${it.name} 한 칸 위로`} />
            <Arrow disabled={!downOk || busy} onPress={() => move(i, i + 1)} onLongPress={() => edge(i, 1)} label={`${it.name} 한 칸 아래로`} />
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        <Button title="취소" kind="line" style={{ flex: 1 }} onPress={onCancel} disabled={busy} />
        <Button title="순위 저장" kind="main" style={{ flex: 1 }} onPress={save} busy={busy} disabled={!changed} />
      </View>
    </View>
  );
}

function Arrow({ up, disabled, onPress, onLongPress, label }: { up?: boolean; disabled: boolean; onPress: () => void; onLongPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="길게 누르면 같은 등급의 끝으로 옮겨요"
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 12, backgroundColor: T.plane, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : pressed ? 0.6 : 1 })}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path fill="none" stroke={T.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
      </Svg>
    </Pressable>
  );
}
