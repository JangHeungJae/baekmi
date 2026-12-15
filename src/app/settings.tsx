/**
 * [백미] src/app/settings.tsx
 * 설정 화면. 닉네임·공개 범위·댓글 허용, 백미판 링크 보내기, 차단 목록, 기록 보관, 로그아웃·회원 탈퇴.
 */
import * as Application from 'expo-application';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { Button, Chip, ChipRow, Field, H2, Muted } from '@/components/ui';
import { api } from '@/lib/api';
import { backupToZip, BackupError } from '@/lib/backup';
import { PLAY_URL, PRIVACY_URL, SUPPORT_EMAIL, VIS } from '@/lib/constants';
import { refreshAll, useQuery } from '@/lib/data';
import { useMyProfile } from '@/lib/hooks';
import { T } from '@/lib/theme';
import type { Visibility } from '@/lib/types';
import * as ExpoLinking from 'expo-linking';

export default function Settings() {
  const prof = useMyProfile();
  const blocks = useQuery('blocks', () => api.blocks());
  const [nick, setNick] = useState('');
  const [intro, setIntro] = useState('');
  const [vis, setVis] = useState<Visibility>('public');
  const [allow, setAllow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [backing, setBacking] = useState(false);
  const [err, setErr] = useState('');

  // 프로필이 새로 도착했을 때만 입력칸을 맞춘다(그리는 도중에 맞춤 — 효과 없이)
  const [seen, setSeen] = useState<typeof prof.data>(undefined);
  if (prof.data && prof.data !== seen) {
    setSeen(prof.data);
    if (!seen) {
      setNick(prof.data.nick);
      setIntro(prof.data.intro);
      setVis(prof.data.visibility);
      setAllow(prof.data.allowComments);
    }
  }

  const save = async () => {
    if (nick.trim().length < 2) return setErr('닉네임은 두 글자 이상으로 정해 주세요.');
    setBusy(true);
    try {
      await api.saveProfile({ nick: nick.trim(), intro: intro.trim(), visibility: vis, allowComments: allow });
      refreshAll();
      setErr('');
      Alert.alert('저장했어요');
    } catch (e) {
      setErr(e instanceof Error ? e.message : '저장하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const shareLink = async () => {
    const uid = api.userId();
    if (!uid) return;
    if (vis === 'private') return Alert.alert('나만 보기 상태예요', '공개 범위를 바꾼 뒤 링크를 보내 주세요.');
    // '링크로만' 판은 비밀 코드(k)가 있어야 열린다
    const code = await api.myShareCode();
    const deep = ExpoLinking.createURL(`board/${uid}`, code ? { queryParams: { k: code } } : undefined);
    await Share.share({ message: `${nick || '나'}의 백미판을 구경해 보세요!\n${deep}\n\n앱이 없다면: ${PLAY_URL}` }).catch(() => {});
  };

  const backup = async () => {
    if (backing) return;
    setBacking(true);
    try {
      const r = await backupToZip();
      const note = r.skipped > 0 ? `\n사진 ${r.skipped}장은 담지 못했어요.` : '';
      Alert.alert(
        r.shared ? '기록을 묶었어요' : '기록을 묶었지만 저장 창을 열지 못했어요',
        `${r.items}곳의 기록과 사진 ${r.photos}장을 .zip으로 담았어요.${note}`,
      );
    } catch (e) {
      if (!(e instanceof BackupError)) console.warn('[backup]', e);
      Alert.alert('저장하지 못했어요', e instanceof BackupError ? e.message : '잠시 후 다시 시도해 주세요.');
    } finally {
      setBacking(false);
    }
  };

  const logout = () =>
    Alert.alert('로그아웃할까요?', undefined, [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', onPress: () => api.signOut() },
    ]);
  const removeAccount = () =>
    Alert.alert('정말 탈퇴할까요?', '내 백미판, 사진, 댓글, ♥, 찜 목록이 모두 지워지고 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '탈퇴',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteAccount();
          } catch (e) {
            Alert.alert('탈퇴', e instanceof Error ? e.message : '탈퇴 처리에 실패했어요.');
          }
        },
      },
    ]);

  const row = (label: string, onPress: () => void, sub?: string) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: T.line, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: T.ink, fontSize: 16 }}>{label}</Text>
      {sub ? <Muted style={{ marginTop: 2 }}>{sub}</Muted> : null}
    </Pressable>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: T.bg }} contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      {api.mode === 'demo' && (
        <View style={{ backgroundColor: T.sunSoft, borderRadius: 14, padding: 12, marginBottom: 4 }}>
          <Text style={{ fontSize: 13, color: T.sunDeep }}>지금은 둘러보기 중이에요. 기록이 이 휴대폰 안에만 저장되고, 다른 사람과 공유되지 않아요.</Text>
        </View>
      )}
      <Field label="닉네임" hint="(다른 사람에게 보이는 이름)" value={nick} onChangeText={setNick} maxLength={20} />
      <Field label="내 백미판 소개" value={intro} onChangeText={setIntro} maxLength={80} placeholder="예: 국밥과 칼국수를 사랑하는 인천 토박이" />

      <Text style={{ color: T.ink, fontSize: 14, fontWeight: '700', marginTop: 18, marginBottom: 8 }}>누구에게 보여줄까요?</Text>
      <ChipRow wrap>
        {(Object.keys(VIS) as Visibility[]).map((k) => (
          <Chip key={k} label={VIS[k].label} on={vis === k} onPress={() => setVis(k)} />
        ))}
      </ChipRow>
      <Muted style={{ marginTop: 8 }}>{VIS[vis].help}</Muted>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: T.line }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: T.ink, fontSize: 15, fontWeight: '700' }}>댓글 받기</Text>
          <Muted>다른 사람이 내 백미에 댓글을 남길 수 있어요.</Muted>
        </View>
        <Button title={allow ? '받기' : '안 받기'} small kind={allow ? 'dark' : 'line'} onPress={() => setAllow(!allow)} />
      </View>
      {!!err && <Text style={{ color: T.warn, marginTop: 10, fontSize: 13 }}>{err}</Text>}
      <Button title="저장" kind="main" style={{ marginTop: 18 }} onPress={save} busy={busy} />
      <Button title="내 백미판 링크 보내기" kind="line" style={{ marginTop: 8 }} onPress={shareLink} />

      <H2>내 기록 보관</H2>
      {row(backing ? '기록을 묶는 중이에요… 잠시만 기다려 주세요' : '내 기록 .zip으로 저장하기', backup, '글과 사진을 파일 하나로 묶어 드려요. 찜 목록은 담기지 않아요.')}

      {(blocks.data?.length ?? 0) > 0 && (
        <>
          <H2>차단한 사용자</H2>
          {blocks.data!.map((b) => (
            <BlockedRow key={b} uid={b} />
          ))}
        </>
      )}

      <H2>정보</H2>
      {row('사용법 다시 보기', () => router.push({ pathname: '/tutorial', params: { again: '1' } }))}
      {row('개인정보처리방침', () => WebBrowser.openBrowserAsync(PRIVACY_URL))}
      {SUPPORT_EMAIL.includes('@') && row('문의하기', () => Linking.openURL(`mailto:${SUPPORT_EMAIL}`), SUPPORT_EMAIL)}
      {row('오픈소스 라이선스', () => Alert.alert('오픈소스 라이선스', 'Expo SDK, Expo Router — MIT\nReact, React Native — MIT\nsupabase-js — MIT\nreact-native-svg — MIT\nAsyncStorage — MIT\n\n식당 정보: 행정안전부·식품의약품안전처 공공데이터(공공데이터포털)\n\n미리 채운 백미판: 소상공인시장진흥공단 백년가게 지정리스트, 인천광역시 모범음식점 현황, 한국관광공사 관광정보(사진 포함, 공공누리 제1유형)'))}
      <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: T.line }}>
        <Text style={{ color: T.ink, fontSize: 16 }}>버전</Text>
        <Muted style={{ marginTop: 2 }}>
          {Application.nativeApplicationVersion ?? '1.0.0'} ({Application.nativeBuildVersion ?? '1'})
        </Muted>
      </View>

      <H2>계정</H2>
      <Button title="로그아웃" kind="line" onPress={logout} />
      <Pressable onPress={removeAccount} style={{ alignSelf: 'center', marginTop: 18 }} hitSlop={8}>
        <Muted style={{ textDecorationLine: 'underline' }}>회원 탈퇴</Muted>
      </Pressable>
    </ScrollView>
  );
}

function BlockedRow({ uid }: { uid: string }) {
  const p = useQuery(`profile:${uid}`, () => api.getProfile(uid));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: T.line }}>
      <Text style={{ fontSize: 15, color: T.ink }}>{p.data?.nick || '백미 사용자'}</Text>
      <Button title="차단 풀기" small onPress={async () => (await api.unblock(uid), refreshAll())} />
    </View>
  );
}
