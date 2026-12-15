/**
 * [백미] src/app/(tabs)/wants.tsx
 * "찜" 탭. 가고 싶은 식당(추천받은 곳, 남의 백미에서 찜한 곳)을 모아 두고, "다녀왔어요"로 바로 기록을 시작한다.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { Button, Muted } from '@/components/ui';
import { api } from '@/lib/api';
import { refreshAll, useQuery } from '@/lib/data';
import { T } from '@/lib/theme';

export default function Wants() {
  const wants = useQuery('wants', () => api.wants());
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const add = async () => {
    if (!name.trim()) return;
    await api.addWant({ name: name.trim(), area: area.trim(), from: '' });
    setName('');
    setArea('');
    refreshAll();
  };
  const input = { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: T.line, paddingHorizontal: 13, fontSize: 16, color: T.ink } as const;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: T.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FlatList
        data={wants.data ?? []}
        keyExtractor={(w) => w.id}
        contentContainerStyle={{ padding: 20, paddingTop: 4 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Muted style={{ fontSize: 14 }}>추천받은 곳, 다른 사람 백미에서 찜한 곳이 모여요. 다녀온 뒤 내 백미에 넣어 보세요.</Muted>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TextInput value={name} onChangeText={setName} placeholder="식당 이름" placeholderTextColor={T.mute} maxLength={40} style={input} />
              <TextInput value={area} onChangeText={setArea} placeholder="동네" placeholderTextColor={T.mute} maxLength={20} style={input} />
            </View>
            <Button title="찜하기" kind="main" style={{ marginTop: 8 }} onPress={add} disabled={!name.trim()} />
          </View>
        }
        ListEmptyComponent={<Muted style={{ textAlign: 'center', paddingVertical: 30 }}>아직 찜한 곳이 없어요.</Muted>}
        renderItem={({ item: w }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: T.line }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{w.name}</Text>
              <Muted>{[w.area, w.from].filter(Boolean).join(' · ')}</Muted>
            </View>
            <Button title="다녀왔어요" kind="main" small onPress={() => router.push({ pathname: '/record', params: { want: w.id, wantName: w.name, wantArea: w.area } })} />
            <Button title="삭제" small onPress={async () => (await api.removeWant(w.id), refreshAll())} />
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}
