/**
 * [백미] src/components/Fab.tsx
 * 화면 아래 떠 있는 "+ 백미 채우기" 버튼.
 */
import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { Icon, tap } from '@/components/ui';
import { MAX } from '@/lib/constants';
import { T } from '@/lib/theme';

export function RecordFab({ count }: { count: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        router.push('/record');
      }}
      style={({ pressed }) => ({
        position: 'absolute', alignSelf: 'center', bottom: 16, height: 52, paddingHorizontal: 22, borderRadius: 99, backgroundColor: T.ink,
        flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.85 : 1,
        shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6,
      })}
    >
      <Icon name="plus" color={T.sun} size={20} />
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>{count >= MAX ? '새 맛집으로 겨루기' : '백미 채우기'}</Text>
    </Pressable>
  );
}
