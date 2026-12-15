/**
 * [백미] src/app/(tabs)/_layout.tsx
 * 아래 탭(홈·백미판·둘러보기·찜) 구성과 오른쪽 위 내 정보 버튼.
 */
import { Link, Tabs } from 'expo-router';
import { Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui';
import { T } from '@/lib/theme';

export function ProfileButton({ onSun }: { onSun?: boolean }) {
  return (
    <Link href="/settings" asChild>
      <Pressable accessibilityLabel="내 정보와 공유 설정" hitSlop={10} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: onSun ? 'rgba(255,255,255,0.55)' : T.plane, alignItems: 'center', justifyContent: 'center', marginRight: onSun ? 0 : 16 }}>
        <Icon name="user" />
      </Pressable>
    </Link>
  );
}

export default function TabLayout() {
  // 안드로이드 하단 버튼(내비게이션 바)과 겹치지 않도록 그 높이만큼 탭 바를 올린다
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: T.ink,
        tabBarInactiveTintColor: T.mute,
        tabBarStyle: { backgroundColor: T.bg, borderTopColor: T.line, height: 62 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerStyle: { backgroundColor: T.bg },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { color: T.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.8 },
        headerRight: () => <ProfileButton />,
        sceneStyle: { backgroundColor: T.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '홈', headerShown: false, tabBarIcon: ({ color }) => <Icon name="home" color={String(color)} /> }} />
      <Tabs.Screen name="board" options={{ title: '백미판', tabBarIcon: ({ color }) => <Icon name="grid" color={String(color)} /> }} />
      <Tabs.Screen name="explore" options={{ title: '둘러보기', tabBarIcon: ({ color }) => <Icon name="compass" color={String(color)} /> }} />
      <Tabs.Screen name="wants" options={{ title: '찜', headerTitle: '가고 싶은 곳', tabBarIcon: ({ color }) => <Icon name="heart" color={String(color)} /> }} />
    </Tabs>
  );
}
