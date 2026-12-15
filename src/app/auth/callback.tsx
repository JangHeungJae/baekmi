/**
 * [백미] src/app/auth/callback.tsx
 * 카카오 로그인 뒤 앱으로 돌아오는 주소(baekmi://auth/callback)를 받아 로그인을 마무리한다.
 */
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { Muted } from '@/components/ui';
import { api } from '@/lib/api';
import { T } from '@/lib/theme';

/**
 * 카카오 로그인 후 브라우저가 baekmi://auth/callback?code=... 로 앱을 다시 열 때 보이는 화면.
 * (이 화면이 없으면 '찾을 수 없는 화면'이 뜨고 멈춤) 로그인을 마무리하고, 끝나면 _layout이 알맞은 화면으로 보낸다.
 */
export default function AuthCallback() {
  const url = Linking.useLinkingURL();

  useEffect(() => {
    if (url && url.includes('auth/callback')) {
      api.completeOAuth(url).catch((e) => {
        const m = e instanceof Error ? e.message : '카카오 로그인을 마치지 못했어요. 잠시 후 다시 시도하시거나 이메일로 시작해 주세요.';
        Alert.alert('로그인', m === 'NOT_CONFIRMED' ? '이메일 인증을 아직 마치지 않았어요. 이메일로 로그인해 주세요.' : m);
      });
    }
    // 10초 안에 로그인되지 않으면(취소 등) 첫 화면으로
    const t = setTimeout(() => {
      if (!api.userId()) router.replace('/login');
    }, 10000);
    return () => clearTimeout(t);
  }, [url]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: T.bg }}>
      <ActivityIndicator color={T.ink} />
      <Muted>로그인하는 중이에요…</Muted>
    </View>
  );
}
