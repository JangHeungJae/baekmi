/**
 * [백미] src/app/item/[id].tsx
 * 백미 상세 화면. 사진·한줄평·♥·가봤어요·댓글·신고·차단, 좌우로 밀어 이전/다음 순위로 이동, 내 백미에 넣기.
 */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { metaOf } from '@/components/items';
import { Button, ErrorBox, GradeTag, Icon, Loading, Muted, Photo } from '@/components/ui';
import { api } from '@/lib/api';
import { MAX_PHOTOS } from '@/lib/constants';
import { refreshAll, useAuth, useQuery } from '@/lib/data';
import { pickImages } from '@/lib/photos';
import { sameShop, useBoardItems, useIsAdmin, useMyItems } from '@/lib/hooks';
import { ago } from '@/lib/rank';
import { R, T } from '@/lib/theme';
import { askReport } from '@/components/report';

const goTo = (to: string | null) => to && router.replace({ pathname: '/item/[id]', params: { id: to } });

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useAuth();
  const { width } = useWindowDimensions();
  const item = useQuery(`item:${id}`, () => api.getItem(id));
  const it = item.data;
  const owner = useQuery(`profile:${it?.userId}`, () => api.getProfile(it!.userId), !!it);
  // 백미판 화면과 같은 순서(미리 채운 판은 섞인 순서)로 몇 위인지 정한다
  const board = useBoardItems(it?.userId);
  // 내 백미에 같은 가게가 이미 있는지 (다른 사람 백미를 볼 때 '내 백미에 넣기' 대신 보여 준다)
  const my = useMyItems();
  // 관리자는 다른 사람 백미의 사진·글도 고칠 수 있다
  const admin = useIsAdmin();
  // 같은 백미판 안에서 좌우로 밀어 이전·다음 순위로 넘긴다 (왼쪽으로 밀면 다음 순위)
  const pos = board.items.findIndex((x) => x.id === id);
  const prevId = pos > 0 ? board.items[pos - 1].id : null;
  const nextId = pos >= 0 && pos < board.items.length - 1 ? board.items[pos + 1].id : null;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -60) goTo(nextId);
          else if (g.dx > 60) goTo(prevId);
        },
      }),
    [prevId, nextId],
  );
  const rx = useQuery(`rx:${id}`, async () => (await api.reactions([id]))[id], !!it);
  const cms = useQuery(`cm:${id}`, () => api.comments(id), !!it);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  if (item.loading && !it) return <Loading />;
  if (item.error) return <ErrorBox message={item.error} onRetry={item.reload} />;
  if (!it) return <ErrorBox message="삭제됐거나 볼 수 없는 백미예요." />;

  const mine = it.userId === uid;
  const rank = board.items.findIndex((x) => x.id === it.id) + 1;
  const shot = Math.min(width - 56, 360);
  const q = encodeURIComponent([it.area, it.name].filter(Boolean).join(' '));
  const r = rx.data;
  const canComment = mine || owner.data?.allowComments !== false;
  const myIdx = mine ? -1 : my.items.findIndex((x) => sameShop(x, it));
  const myCopy = myIdx >= 0 ? my.items[myIdx] : null;

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      refreshAll();
    } catch (e) {
      Alert.alert('백미', e instanceof Error ? e.message : '처리하지 못했어요.');
    }
  };
  const addPhotos = () =>
    Alert.alert('사진 추가', undefined, [
      { text: '앨범에서 고르기', onPress: () => doAdd('lib') },
      { text: '사진 찍기', onPress: () => doAdd('cam') },
      { text: '취소', style: 'cancel' },
    ]);
  const doAdd = async (how: 'lib' | 'cam') => {
    const p = await pickImages(MAX_PHOTOS - it.photos.length, how);
    if (!p.uris.length) return;
    setBusy(true);
    await run(async () => {
      const urls: string[] = [];
      for (const u of p.uris) urls.push(await api.uploadPhoto(u));
      await api.updateItem(it.id, { photos: [...it.photos, ...urls].slice(0, MAX_PHOTOS) });
    });
    setBusy(false);
  };
  const removePhoto = (u: string) =>
    Alert.alert('이 사진을 뺄까요?', undefined, [
      { text: '취소', style: 'cancel' },
      { text: '빼기', style: 'destructive', onPress: () => run(() => api.updateItem(it.id, { photos: it.photos.filter((x) => x !== u) })) },
    ]);
  const remove = () =>
    Alert.alert(`${it.name}을(를) 백미에서 뺄까요?`, '사진·댓글·♥도 함께 지워지고 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      { text: '빼기', style: 'destructive', onPress: () => run(async () => (await api.deleteItem(it.id), router.back())) },
    ]);
  const block = () =>
    Alert.alert(`${owner.data?.nick ?? '이 사용자'}님을 차단할까요?`, '서로의 백미판과 댓글이 보이지 않게 돼요. 설정에서 풀 수 있어요.', [
      { text: '취소', style: 'cancel' },
      { text: '차단', style: 'destructive', onPress: () => run(async () => (await api.block(it.userId), router.back())) },
    ]);
  const send = async () => {
    const b = body.trim();
    if (!b) return;
    setBody('');
    await run(() => api.addComment(it.id, b));
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: T.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} {...swipe.panHandlers}>
      <Stack.Screen options={{ title: rank ? `No.${rank}` : '' }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={shot + 8} decelerationRate="fast" contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          {it.photos.map((u) => (
            <Pressable key={u} onLongPress={mine ? () => removePhoto(u) : undefined} accessibilityHint={mine ? '길게 누르면 사진을 뺄 수 있어요' : undefined}>
              <Photo uri={u} size={shot} radius={R.xl} full />
            </Pressable>
          ))}
          {!it.photos.length && !mine && <Photo label={it.name} cat={it.cat} size={shot} radius={R.xl} />}
          {mine && it.photos.length < MAX_PHOTOS && (
            <Pressable onPress={addPhotos} disabled={busy} accessibilityRole="button" style={{ width: it.photos.length ? 120 : shot, height: shot, borderRadius: R.xl, borderWidth: 1.5, borderStyle: 'dashed', borderColor: T.soft, backgroundColor: T.plane, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name="camera" color={T.mute} />
              <Muted>{busy ? '올리는 중…' : it.photos.length ? '사진 추가' : '첫 사진 올리기'}</Muted>
            </Pressable>
          )}
        </ScrollView>

        <View style={{ paddingHorizontal: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 }}>
            <GradeTag grade={it.grade} />
            {!mine && owner.data && (
              <Pressable onPress={() => router.push({ pathname: '/board/[userId]', params: { userId: it.userId } })} hitSlop={6}>
                <Muted style={{ textDecorationLine: 'underline' }}>{owner.data.nick}의 백미 {rank ? `${rank}위` : ''}</Muted>
              </Pressable>
            )}
          </View>
          <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink, letterSpacing: -0.8, marginTop: 6 }}>{it.name}</Text>
          <Muted style={{ fontSize: 14 }}>
            {metaOf(it)}
            {it.menu ? ` · ${it.menu}` : ''}
          </Muted>
          {it.review ? <Text style={{ fontSize: 17, lineHeight: 26, color: T.ink, marginTop: 12, fontWeight: '500' }}>“{it.review}”</Text> : null}

          {!mine &&
            (myCopy ? (
              <Button title={`내 백미 ${myIdx + 1}위에 있어요 ›`} kind="line" style={{ marginTop: 16 }} onPress={() => router.push({ pathname: '/item/[id]', params: { id: myCopy.id } })} />
            ) : (
              <Button title="내 백미에 넣기" kind="main" style={{ marginTop: 16 }} onPress={() => router.push({ pathname: '/record', params: { from: it.id } })} />
            ))}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
            {mine ? (
              <>
                <Stat label={`♥ ${r?.like ?? 0}`} />
                <Stat label={`가봤어요 ${r?.been ?? 0}`} />
              </>
            ) : (
              <>
                <Button title={`♥ 맛있겠다 ${r?.like || ''}`} small kind={r?.mineLike ? 'dark' : 'plain'} onPress={() => run(() => api.toggleReaction(it.id, 'like'))} />
                <Button title={`나도 가봤어요 ${r?.been || ''}`} small kind={r?.mineBeen ? 'dark' : 'plain'} onPress={() => run(() => api.toggleReaction(it.id, 'been'))} />
                <Button title="찜하기" small onPress={() => run(async () => (await api.addWant({ name: it.name, area: it.area, from: `${owner.data?.nick ?? ''}의 백미 ${rank}위` }), Alert.alert('찜했어요', "'찜' 탭에 담았어요.")))} />
              </>
            )}
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Button title={it.mapUrl ? '지도에서 보기' : '카카오맵'} kind="line" small style={{ flex: 1 }} onPress={() => Linking.openURL(it.mapUrl ?? `https://map.kakao.com/link/search/${q}`)} />
            <Button title="네이버 지도" kind="line" small style={{ flex: 1 }} onPress={() => Linking.openURL(`https://map.naver.com/p/search/${q}`)} />
          </View>

          {board.items.length > 1 && rank > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
              <Button title={prevId ? `‹ ${rank - 1}위` : '‹'} kind="plain" small style={{ flex: 1 }} disabled={!prevId} onPress={() => goTo(prevId)} />
              <Muted style={{ fontSize: 12 }}>좌우로 밀어도 넘겨져요</Muted>
              <Button title={nextId ? `${rank + 1}위 ›` : '›'} kind="plain" small style={{ flex: 1 }} disabled={!nextId} onPress={() => goTo(nextId)} />
            </View>
          ) : null}

          <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink, marginTop: 26, marginBottom: 4 }}>댓글 {cms.data?.length || ''}</Text>
          {(cms.data ?? []).map((c) => (
            <Pressable key={c.id} onLongPress={() => (c.authorId !== uid ? askReport('comment', c.id) : undefined)} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: T.line, flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, color: T.ink }}>
                  <Text style={{ fontWeight: '700' }}>{c.authorNick}</Text> <Text style={{ color: T.mute, fontSize: 12 }}>{ago(c.createdAt)}</Text>
                </Text>
                <Text style={{ fontSize: 14, color: T.ink, marginTop: 2 }}>{c.body}</Text>
              </View>
              {(c.authorId === uid || mine) && (
                <Pressable onPress={() => run(() => api.deleteComment(c.id))} hitSlop={8} accessibilityLabel="댓글 지우기">
                  <Icon name="close" color={T.mute} size={16} />
                </Pressable>
              )}
            </Pressable>
          ))}
          {!cms.data?.length && <Muted>아직 댓글이 없어요.</Muted>}
          {canComment ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <TextInput value={body} onChangeText={setBody} placeholder={mine ? '답글 남기기' : '한마디 남기기'} placeholderTextColor={T.mute} maxLength={300} style={{ flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: T.line, paddingHorizontal: 12, fontSize: 15, color: T.ink }} onSubmitEditing={send} returnKeyType="send" />
              <Button title="등록" kind="main" onPress={send} disabled={!body.trim()} />
            </View>
          ) : (
            <Muted style={{ marginTop: 8 }}>이 백미판은 댓글을 받지 않아요.</Muted>
          )}

          {mine ? (
            <View style={{ gap: 8, marginTop: 26 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button title="다시 평가하기" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/record', params: { id: it.id, mode: 'regrade' } })} />
                <Button title="고치기" kind="line" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/record', params: { id: it.id, mode: 'edit' } })} />
              </View>
              <Button title="백미에서 빼기" kind="line" onPress={remove} />
            </View>
          ) : (
            <>
            {admin ? <Button title="관리자: 사진·글 고치기" kind="dark" style={{ marginTop: 26 }} onPress={() => router.push({ pathname: '/record', params: { id: it.id, mode: 'edit' } })} /> : null}
            <View style={{ flexDirection: 'row', gap: 16, marginTop: 26, justifyContent: 'center' }}>
              <Pressable onPress={() => askReport('item', it.id)} hitSlop={8}>
                <Muted style={{ textDecorationLine: 'underline' }}>이 게시물 신고</Muted>
              </Pressable>
              <Pressable onPress={block} hitSlop={8}>
                <Muted style={{ textDecorationLine: 'underline' }}>이 사용자 차단</Muted>
              </Pressable>
            </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Stat({ label }: { label: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: T.line, borderRadius: 10, paddingHorizontal: 12, height: 36, justifyContent: 'center' }}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: T.ink }}>{label}</Text>
    </View>
  );
}
