/**
 * [백미] src/app/email.tsx
 * 이메일 가입·로그인·비밀번호 찾기 화면. 메일 링크 대신 메일로 받은 인증 숫자를 앱에 넣어 인증한다.
 */
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Field, Muted } from '@/components/ui';
import { api } from '@/lib/api';
import type { EmailPurpose } from '@/lib/api/types';
import { clearPending, loadPending, savePending } from '@/lib/pending';
import { T } from '@/lib/theme';

type Step = 'login' | 'signup' | 'verify' | 'reset' | 'resetCode';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const pwProblem = (pw: string) => (pw.length < 8 || !/[a-zA-Z]/.test(pw) || !/\d/.test(pw) ? '비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요.' : '');

/** 이메일로 가입·로그인·비밀번호 찾기. 링크 대신 '메일로 받은 숫자'로 확인한다(앱 밖으로 나가지 않아도 됨) */
export default function EmailAuth() {
  const [step, setStep] = useState<Step>('login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [code, setCode] = useState('');
  const [purpose, setPurpose] = useState<EmailPurpose>('signup');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [wait, setWait] = useState(0);

  // 메일 앱에 다녀오는 동안 앱이 다시 시작됐어도 숫자 입력 단계로 돌아온다
  useEffect(() => {
    loadPending().then((p) => {
      if (!p) return;
      setEmail(p.email);
      setPurpose(p.purpose);
      setStep(p.purpose === 'signup' ? 'verify' : 'resetCode');
      setInfo('아까 보낸 메일의 숫자를 넣어 주세요. 메일을 여러 번 받았다면 가장 최근 메일의 숫자만 맞아요.');
    });
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const go = (s: Step) => {
    if (s === 'login' || s === 'signup') void clearPending();
    setErr('');
    setInfo('');
    setCode('');
    if (s === 'signup' || s === 'reset') setPw2('');
    setStep(s);
  };

  const run = async (fn: () => Promise<void>) => {
    setErr('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const m = e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.';
      if (m === 'NOT_CONFIRMED') {
        // 가입은 했지만 인증을 안 마친 경우: 인증 메일을 다시 보내고 숫자 입력으로
        await api.emailResend(email, 'signup').catch(() => {});
        void savePending(email, 'signup');
        setPurpose('signup');
        setStep('verify');
        setWait(60);
        setInfo('아직 이메일 인증을 마치지 않았어요. 인증 메일을 다시 보냈어요.');
      } else setErr(m);
    } finally {
      setBusy(false);
    }
  };

  const checkEmail = () => (EMAIL_RE.test(email.trim()) ? '' : '이메일 주소를 다시 확인해 주세요.');

  const login = () =>
    run(async () => {
      const bad = checkEmail() || (pw ? '' : '비밀번호를 넣어 주세요.');
      if (bad) return setErr(bad);
      await api.emailSignIn(email, pw);
    });

  const signup = () =>
    run(async () => {
      const bad = checkEmail() || pwProblem(pw) || (pw === pw2 ? '' : '비밀번호 두 칸이 서로 달라요.');
      if (bad) return setErr(bad);
      const r = await api.emailSignUp(email, pw);
      if (r === 'verify') {
        void savePending(email, 'signup');
        setPurpose('signup');
        setStep('verify');
        setWait(60);
        setInfo(`${email.trim()}(으)로 인증 메일을 보냈어요.`);
      }
    });

  const verify = () =>
    run(async () => {
      if (!/^\d{6,8}$/.test(code.trim())) return setErr('메일로 받은 숫자를 그대로 넣어 주세요.');
      await api.emailVerify(email, code, purpose);
      await clearPending();
    });

  const resetStart = () =>
    run(async () => {
      const bad = checkEmail();
      if (bad) return setErr(bad);
      await api.emailResetStart(email);
      void savePending(email, 'recovery');
      setPurpose('recovery');
      setStep('resetCode');
      setWait(60);
      setInfo('가입한 이메일이 맞다면 인증 메일이 도착해요.');
    });

  const resetFinish = () =>
    run(async () => {
      if (!/^\d{6,8}$/.test(code.trim())) return setErr('메일로 받은 숫자를 그대로 넣어 주세요.');
      const bad = pwProblem(pw) || (pw === pw2 ? '' : '비밀번호 두 칸이 서로 달라요.');
      if (bad) return setErr(bad);
      await api.emailVerify(email, code, 'recovery');
      await clearPending();
      await api.setPassword(pw);
    });

  const resend = () =>
    run(async () => {
      await api.emailResend(email, purpose);
      void savePending(email, purpose);
      setWait(60);
      setInfo('메일을 다시 보냈어요. 이제는 방금 받은 새 메일의 숫자만 맞아요.');
    });

  const title = { login: '이메일로 로그인', signup: '이메일로 가입하기', verify: '메일함을 확인해 주세요', reset: '비밀번호 찾기', resetCode: '새 비밀번호 정하기' }[step];
  const link = (label: string, onPress: () => void) => (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button">
      <Text style={{ color: T.ink, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' }}>{label}</Text>
    </Pressable>
  );
  const codeField = (
    <Field
      label="인증 숫자"
      hint="(메일 제목·본문에 있는 숫자)"
      value={code}
      onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 8))}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      placeholder="12345678"
      style={{ fontSize: 24, letterSpacing: 6, fontWeight: '800' }}
    />
  );
  const resendRow = (
    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 16 }}>
      {wait > 0 ? <Muted>{wait}초 뒤에 다시 받을 수 있어요</Muted> : link('메일 다시 받기', resend)}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: T.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Text style={{ fontSize: 26, fontWeight: '900', color: T.ink, letterSpacing: -1 }} accessibilityRole="header">
          {title}
        </Text>
        {!!info && (
          <View style={{ backgroundColor: T.sunSoft, borderRadius: 12, padding: 12, marginTop: 14 }}>
            <Text style={{ color: T.sunDeep, fontSize: 14, lineHeight: 20 }}>{info}</Text>
          </View>
        )}

        {(step === 'login' || step === 'signup' || step === 'reset') && (
          <Field label="이메일" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" placeholder="name@example.com" />
        )}

        {step === 'login' && (
          <>
            <Field label="비밀번호" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" onSubmitEditing={login} />
            {!!err && <Text style={{ color: T.warn, marginTop: 10, fontSize: 13 }}>{err}</Text>}
            <Button title="로그인" kind="main" style={{ marginTop: 20 }} onPress={login} busy={busy} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 }}>
              {link('처음이에요 · 가입하기', () => go('signup'))}
              {link('비밀번호를 잊었어요', () => go('reset'))}
            </View>
          </>
        )}

        {step === 'signup' && (
          <>
            <Field label="비밀번호" hint="(영문+숫자 8자 이상)" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
            <Field label="비밀번호 한 번 더" value={pw2} onChangeText={setPw2} secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" onSubmitEditing={signup} />
            {!!err && <Text style={{ color: T.warn, marginTop: 10, fontSize: 13 }}>{err}</Text>}
            <Button title="가입하고 인증 메일 받기" kind="main" style={{ marginTop: 20 }} onPress={signup} busy={busy} />
            <Muted style={{ marginTop: 12, lineHeight: 19 }}>입력한 이메일로 인증 숫자를 보내 드려요. 이메일은 로그인과 비밀번호 찾기에만 쓰고 다른 사람에게 보이지 않아요.</Muted>
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 20 }}>{link('이미 가입했어요 · 로그인', () => go('login'))}</View>
          </>
        )}

        {step === 'verify' && (
          <>
            <Muted style={{ marginTop: 10, lineHeight: 20 }}>{email.trim()}(으)로 온 메일의 숫자를 넣어 주세요. 메일을 여러 번 받았다면 가장 최근 메일의 숫자만 맞아요. 메일이 안 보이면 스팸함·프로모션함도 확인해 주세요.</Muted>
            {codeField}
            {!!err && <Text style={{ color: T.warn, marginTop: 10, fontSize: 13 }}>{err}</Text>}
            <Button title="확인" kind="main" style={{ marginTop: 20 }} onPress={verify} busy={busy} />
            {resendRow}
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 14 }}>{link('다른 이메일로 가입하기', () => go('signup'))}</View>
            {api.mode === 'demo' && <Muted style={{ marginTop: 14, textAlign: 'center' }}>지금은 둘러보기 중이라 아무 숫자 6~8자리나 넣으시면 됩니다.</Muted>}
          </>
        )}

        {step === 'reset' && (
          <>
            {!!err && <Text style={{ color: T.warn, marginTop: 10, fontSize: 13 }}>{err}</Text>}
            <Button title="인증 메일 받기" kind="main" style={{ marginTop: 20 }} onPress={resetStart} busy={busy} />
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 20 }}>{link('로그인으로 돌아가기', () => go('login'))}</View>
            <Muted style={{ marginTop: 16, lineHeight: 19, textAlign: 'center' }}>카카오로 가입하셨다면 비밀번호 없이 &apos;카카오로 시작하기&apos;를 눌러 주세요.</Muted>
          </>
        )}

        {step === 'resetCode' && (
          <>
            {codeField}
            <Field label="새 비밀번호" hint="(영문+숫자 8자 이상)" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
            <Field label="새 비밀번호 한 번 더" value={pw2} onChangeText={setPw2} secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
            {!!err && <Text style={{ color: T.warn, marginTop: 10, fontSize: 13 }}>{err}</Text>}
            <Button title="비밀번호 바꾸고 시작하기" kind="main" style={{ marginTop: 20 }} onPress={resetFinish} busy={busy} />
            {resendRow}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
