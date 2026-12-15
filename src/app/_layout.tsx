/**
 * [백미] src/app/_layout.tsx
 * 앱 전체 뼈대(루트 레이아웃). 로그인 여부에 따라 첫 화면/닉네임/홈으로 보내고, 신고 창(ReportSheet)을 앱 어디서나 띄울 수 있게 붙인다.
 */
import { router, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReportSheet } from '@/components/ReportSheet';
import { api } from '@/lib/api';
import { useAuth, useQuery } from '@/lib/data';
import { T } from '@/lib/theme';
import { tutorialSeen } from '@/lib/tutorial';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const uid = useAuth();
  const segments = useSegments();
  const [ready, setReady] = useState(false);
  // 처음 실행이면 로그인보다 먼저 사용법(튜토리얼)을 보여 준다
  const [tutDone, setTutDone] = useState<boolean | null>(null);
  const tutSent = useRef(false);
  // 안드로이드 하단 버튼 영역만큼 아래 여백을 둬서 마지막 버튼이 가려지지 않게 한다
  const insets = useSafeAreaInsets();
  const bottomSafe = { contentStyle: { backgroundColor: T.bg, paddingBottom: insets.bottom } };
  const profile = useQuery(`profile:${uid}`, () => api.getProfile(uid!), !!uid);

  useEffect(() => {
    Promise.all([api.init().catch(() => {}), tutorialSeen().then(setTutDone)]).finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!ready || uid === undefined || tutDone === null) return;
    SplashScreen.hideAsync().catch(() => {});
    const first = segments[0] as string | undefined;
    if (first === 'tutorial') return;
    if (!tutDone && !tutSent.current) {
      tutSent.current = true; // 한 번만 보낸다 (끝내면 저장소에 본 것으로 적힘)
      router.replace('/tutorial');
      return;
    }
    if (!uid) {
      if (first !== 'login' && first !== 'email' && first !== 'auth') router.replace('/login');
      return;
    }
    if (profile.loading || profile.data === undefined) return;
    const needsNick = !profile.data?.nick;
    if (needsNick && first !== 'onboarding') router.replace('/onboarding');
    else if (!needsNick && (first === 'login' || first === 'email' || first === 'auth' || first === 'onboarding')) router.replace('/');
  }, [ready, uid, tutDone, profile.loading, profile.data, segments]);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: T.bg },
          headerTintColor: T.ink,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: T.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="email" options={{ title: '이메일로 시작하기', ...bottomSafe }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="tutorial" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="record" options={{ presentation: 'modal', title: '백미 채우기', ...bottomSafe }} />
        <Stack.Screen name="item/[id]" options={{ title: '', ...bottomSafe }} />
        <Stack.Screen name="board/[userId]" options={{ title: '', ...bottomSafe }} />
        <Stack.Screen name="settings" options={{ title: '내 정보와 공유 설정', ...bottomSafe }} />
        <Stack.Screen name="handle-share" options={{ headerShown: false }} />
      </Stack>
      <ReportSheet />
    </>
  );
}
