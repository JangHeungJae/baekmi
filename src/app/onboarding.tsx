/**
 * [백미] src/app/onboarding.tsx
 * 가입 직후 닉네임 정하기 화면. 닉네임은 다른 사람과 겹칠 수 없다(서버에서 확인).
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Button, Field, Muted } from '@/components/ui';
import { api } from '@/lib/api';
import { refreshAll } from '@/lib/data';
import { T } from '@/lib/theme';

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const [nick, setNick] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);

  const save = async () => {
    const n = nick.trim();
    if (n.length < 2) return setErr('닉네임은 두 글자 이상으로 정해 주세요.');
    setBusy(true);
    try {
      await api.saveProfile({ nick: n });
      refreshAll();
      router.replace('/');
    } catch (e) {
      setErr(e instanceof Error ? e.message : '저장하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  // 뒤로 가기: 닉네임을 정하지 않고 나가면 로그아웃한다. 로그아웃되면 _layout이 첫 화면(로그인)으로 보낸다.
  // (그냥 router.back()만 하면 _layout이 '닉네임 없음'을 보고 이 화면으로 다시 돌려보내서 뒤로 가기가 안 되는 것처럼 보였다)
  const back = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    api
      .signOut()
      .catch(() => {})
      .finally(() => {
        leaving.current = false;
      });
  }, []);

  // 안드로이드 뒤로 가기 버튼(제스처)도 같은 동작
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: T.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1, padding: 24, paddingTop: insets.top + 8 }}>
        <Pressable
          onPress={back}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기"
          accessibilityHint="로그아웃하고 첫 화면으로 돌아가요"
          style={({ pressed }) => ({ width: 44, height: 44, marginLeft: -10, marginBottom: 4, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}
        >
          <Svg width={26} height={26} viewBox="0 0 24 24">
            <Path fill="none" stroke={T.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
          </Svg>
        </Pressable>
        <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink, letterSpacing: -0.8 }}>닉네임을 정해 주세요</Text>
        <Muted style={{ fontSize: 15, marginTop: 8, lineHeight: 22 }}>내 백미판을 구경하는 사람에게 보이는 이름이에요. 나중에 설정에서 바꿀 수 있어요.</Muted>
        <Field label="닉네임" value={nick} onChangeText={(v) => (setNick(v), setErr(''))} maxLength={20} placeholder="예: 인천 국밥러" autoFocus returnKeyType="done" onSubmitEditing={save} />
        {!!err && <Text style={{ color: T.warn, marginTop: 8, fontSize: 13 }}>{err}</Text>}
        <Button title="시작하기" kind="main" style={{ marginTop: 20 }} onPress={save} busy={busy} />
      </View>
    </KeyboardAvoidingView>
  );
}
