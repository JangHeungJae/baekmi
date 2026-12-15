/**
 * [백미] src/app/login.tsx
 * 첫 화면. 카카오로 시작하기 / 이메일로 시작하기 버튼과 개인정보처리방침 안내를 보여 준다.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { loadPending } from '@/lib/pending';
import { Alert, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { api, type Provider } from '@/lib/api';
import { T } from '@/lib/theme';
import { PRIVACY_URL } from '@/lib/constants';
import * as WebBrowser from 'expo-web-browser';

const FILLED = new Set([0, 1, 2, 3, 4, 10, 11, 12, 20, 21, 30]);

export default function Login() {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<Provider | null>(null);
  const [pendingEmail, setPendingEmail] = useState('');
  useEffect(() => {
    loadPending().then((p) => setPendingEmail(p?.email ?? ''));
  }, []);

  const go = async (p: Provider) => {
    setBusy(p);
    try {
      await api.signIn(p);
    } catch (e) {
      const m = e instanceof Error ? e.message : '로그인하지 못했어요.';
      Alert.alert('로그인', m === 'NOT_CONFIRMED' ? '이메일 인증을 아직 마치지 않았어요. 이메일로 로그인해 주세요.' : m);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.sun, paddingHorizontal: 28, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24, justifyContent: 'space-between' }}>
      <View>
        <Text style={{ fontSize: 64, fontWeight: '900', color: T.ink, letterSpacing: -4 }} accessibilityRole="header">
          백미
        </Text>
        <Text style={{ fontSize: 20, lineHeight: 29, fontWeight: '500', color: T.ink, marginTop: 14, marginBottom: 26 }}>평생 단 100곳,{'\n'}내 입맛이 고른 맛집 노트</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, width: 260 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 100 }, (_, i) => (
            <View key={i} style={{ width: 22.4, height: 22.4, borderRadius: 5, backgroundColor: FILLED.has(i) ? T.ink : 'rgba(255,255,255,0.55)' }} />
          ))}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        {!!pendingEmail && (
          <Pressable onPress={() => router.push('/email')} accessibilityRole="button" style={{ backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 14, padding: 14 }}>
            <Text style={{ color: T.ink, fontSize: 14, fontWeight: '700' }}>{pendingEmail} 인증을 마저 할까요? →</Text>
            <Text style={{ color: T.ink, opacity: 0.7, fontSize: 12, marginTop: 2 }}>메일로 받은 숫자를 넣으면 가입이 끝나요</Text>
          </Pressable>
        )}
        <Pressable onPress={() => go('kakao')} disabled={!!busy} accessibilityRole="button" style={({ pressed }) => ({ height: 54, borderRadius: 14, backgroundColor: '#FEE500', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pressed || busy === 'kakao' ? 0.7 : 1 })}>
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path fill="#191919" d="M12 4C6.9 4 3 7.1 3 10.9c0 2.4 1.6 4.6 4.1 5.8l-.9 3.3c-.1.3.3.6.6.4l3.9-2.6c.4 0 .9.1 1.3.1 5.1 0 9-3.1 9-6.9S17.1 4 12 4z" />
          </Svg>
          <Text style={{ color: 'rgba(0,0,0,0.85)', fontSize: 16, fontWeight: '700' }}>{busy === 'kakao' ? '카카오 로그인 중…' : '카카오로 시작하기'}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/email')} disabled={!!busy} accessibilityRole="button" style={({ pressed }) => ({ height: 54, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pressed ? 0.7 : 1 })}>
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path fill="none" stroke="#1c1c21" strokeWidth={2} strokeLinejoin="round" d="M3.5 6.5h17v11h-17z" />
            <Path fill="none" stroke="#1c1c21" strokeWidth={2} strokeLinejoin="round" d="M3.5 7l8.5 6.5L20.5 7" />
          </Svg>
          <Text style={{ color: '#1f1f1f', fontSize: 16, fontWeight: '700' }}>이메일로 시작하기</Text>
        </Pressable>
        <Text style={{ fontSize: 12, lineHeight: 18, color: T.ink, opacity: 0.7, textAlign: 'center', marginTop: 6 }}>
          {api.mode === 'demo' ? '지금은 둘러보기 중이라 기록이 이 휴대폰 안에만 저장돼요.\n' : ''}
          만 14세 이상만 가입할 수 있어요. 시작하면{' '}
          <Text style={{ textDecorationLine: 'underline', fontWeight: '700' }} onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
            개인정보처리방침
          </Text>
          과 게시물 운영 원칙에 동의한 것으로 봐요.
        </Text>
      </View>
    </View>
  );
}
