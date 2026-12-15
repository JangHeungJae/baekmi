/**
 * [백미] src/app/(tabs)/index.tsx
 * "홈" 탭. 채운 개수, 검색, 음식 종류별 보기, 백미판 바로가기, 남의 백미 구경하기(방문마다 새로 섞음).
 */
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, RefreshControl, ScrollView, Share, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RecordFab } from '@/components/Fab';
import { BigCard, EmptySlot, GridCard, ItemRow, Progress } from '@/components/items';
import { Icon, Muted, Photo, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { HOME_CATS, MAX, PASTEL } from '@/lib/constants';
import { useQuery } from '@/lib/data';
import { useMyItems, useMyProfile, useReactions } from '@/lib/hooks';
import { R, T } from '@/lib/theme';
import { mixBoards, reshuffle, useVisitSeed } from '@/lib/visit';
import { ProfileButton } from './_layout';

const BANNERS = 3; // 배너 개수(점 표시용) — 배너를 더하거나 빼지 않습니다

export default function Home() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const W = Math.min(width, 520);
  const card = Math.floor((W - 40 - 12) / 2);
  const { items } = useMyItems();
  const profile = useMyProfile();
  const top10 = items.slice(0, 10);
  const rx = useReactions(top10.map((i) => i.id));
  // 남의 백미 추천: 앱을 열거나 다른 앱에서 돌아올 때마다, 또 화면을 아래로 당길 때마다 백미판 순서와 식당을 새로 섞는다
  const visit = useVisitSeed();
  const boards = useQuery(`boards:${visit}`, () => api.listBoards());
  const picks = useMemo(() => mixBoards(boards.data ?? [], visit, 3, 8), [boards.data, visit]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [page, setPage] = useState(0);
  const bannerStep = W * 0.86 + 10;
  const n = items.length;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bodyY = useRef(0); // 종류 아이콘·결과가 들어 있는 아래 영역의 위치
  const resultY = useRef<number | null>(null); // '검색 결과' 구역의 위치(아래 영역 안 기준)
  const wantScroll = useRef(false); // 결과가 새로 생기면 한 번 보이게 이동

  const goResults = () => {
    if (!q.trim() && !cat) return true; // 결과 구역이 없으면 키보드만 닫습니다
    if (resultY.current === null) return false;
    scrollRef.current?.scrollTo({ y: Math.max(0, bodyY.current + resultY.current - 8), animated: true });
    return true;
  };
  // 글자를 치는 동안에는 화면을 옮기지 않는다: 검색창 바로 아래 '추가하기'가 계속 보이게 (결과 이동은 '검색' 키를 눌렀을 때만)
  const onChangeQ = (v: string) => setQ(v);
  // 검색어 그대로 새 백미 기록을 시작한다 (기록 화면에서 같은 상호로 식당을 바로 찾음)
  const addFromSearch = () => {
    const t = q.trim();
    Keyboard.dismiss();
    router.push(t ? { pathname: '/record', params: { q: t } } : '/record');
    setQ('');
    setCat('');
    resultY.current = null;
  };
  const onSubmitQ = () => {
    Keyboard.dismiss();
    if (!goResults()) wantScroll.current = true;
  };

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t && !cat) return null;
    return items.map((it, i) => ({ it, i })).filter(({ it }) => (!cat || it.cat === cat) && (!t || [it.name, it.area, it.menu, it.review].some((f) => (f ?? '').toLowerCase().includes(t))));
  }, [items, q, cat]);

  const share = async () => {
    const nick = profile.data?.nick || '나';
    const lines = items.slice(0, 10).map((x, i) => `${i + 1}. ${x.name}${x.area ? ` (${x.area})` : ''}${x.review ? ` — ${x.review}` : ''}`);
    await Share.share({ message: `${nick}의 백미 ${n}/100\n${lines.join('\n')}${n > 10 ? `\n…외 ${n - 10}곳` : ''}` }).catch(() => {});
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 110 }} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={false} onRefresh={reshuffle} />}>
        {/* 노란 머리띠: 왼쪽 위에는 '백미'만 */}
        <View style={{ backgroundColor: T.sun, paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 26, fontWeight: '900', color: T.ink, letterSpacing: -1.4 }} accessibilityRole="header">
              백미
            </Text>
            <ProfileButton onSun />
          </View>
          <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, letterSpacing: -1, lineHeight: 32, marginTop: 12 }}>{n ? `${n}곳의 맛을 골랐어요` : '나만의 백미를 시작해요'}</Text>
          <Text style={{ fontSize: 14, fontWeight: '500', color: T.ink, opacity: 0.75, marginTop: 4, marginBottom: 14 }}>{n >= MAX ? '100칸을 다 채웠어요! 이제 새 맛집은 겨뤄서 들어와요' : `평생 단 100곳, 백미판에 ${MAX - n}칸이 남았어요`}</Text>
          <Progress n={n} onSun />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 14, height: 48, paddingHorizontal: 14, marginTop: 16, ...SHADOW_SOFT }}>
            <Icon name="search" color={T.ink} size={20} />
            <TextInput value={q} onChangeText={onChangeQ} onSubmitEditing={onSubmitQ} placeholder="내 백미 찾기 · 새 식당 추가하기" placeholderTextColor={T.mute} style={{ flex: 1, fontSize: 15, color: T.ink, height: 46 }} returnKeyType="search" />
          </View>
          {/* 검색창 바로 아래: 검색어로 새 식당 추가 */}
          {q.trim() ? (
            <Pressable onPress={addFromSearch} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, borderRadius: 14, backgroundColor: '#fff', paddingVertical: 12, paddingHorizontal: 14, opacity: pressed ? 0.8 : 1, ...SHADOW_SOFT })}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: T.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" color={T.sun} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }} numberOfLines={1}>
                  &lsquo;{q.trim()}&rsquo; {n >= MAX ? '새 맛집으로 겨루기' : '내 백미에 추가할까요?'}
                </Text>
                <Muted style={{ marginTop: 2 }}>식당을 찾아서 바로 기록해요</Muted>
              </View>
              <Text style={{ fontSize: 18, color: T.sub }}>›</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: 20 }} onLayout={(e) => (bodyY.current = e.nativeEvent.layout.y)}>
          {/* 종류 아이콘 */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 24, rowGap: 18 }}>
            {HOME_CATS.map((c, i) => (
              <Pressable key={c} onPress={() => setCat(cat === c ? '' : c)} style={{ width: '20%', alignItems: 'center', gap: 7 }} accessibilityRole="button" accessibilityState={{ selected: cat === c }}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: PASTEL[i], alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: cat === c ? T.ink : 'transparent' }}>
                  <Icon name={c as IconName} size={28} />
                </View>
                <Text style={{ fontSize: 13, fontWeight: cat === c ? '800' : '600', color: T.ink, letterSpacing: -0.3 }}>{c}</Text>
              </Pressable>
            ))}
          </View>

          {filtered ? (
            <View
              onLayout={(e) => {
                resultY.current = e.nativeEvent.layout.y;
                if (wantScroll.current) {
                  wantScroll.current = false;
                  goResults();
                }
              }}
            >
              <Section right="필터 지우기" onRight={() => (setQ(''), setCat(''), (resultY.current = null))}>
                {cat || '검색 결과'}
              </Section>
              {filtered.length ? filtered.map(({ it, i }) => <ItemRow key={it.id} it={it} n={i + 1} />) : <Muted style={{ textAlign: 'center', paddingVertical: 24 }}>{q.trim() ? '내 백미에는 아직 없는 곳이에요. 검색창 바로 아래에서 추가해 보세요.' : '내 백미에 맞는 곳이 없어요.'}</Muted>}
            </View>
          ) : (
            <>
              {/* 배너 */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={bannerStep}
                decelerationRate="fast"
                scrollEventThrottle={16}
                onScroll={(e) => setPage(Math.max(0, Math.min(BANNERS - 1, Math.round(e.nativeEvent.contentOffset.x / bannerStep))))}
                style={{ marginHorizontal: -20, marginTop: 26 }}
                contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}
              >
                <Banner color="#fff1c4" title="백미판 100칸 보기" sub={`${n}칸 채움 · 순위를 한눈에`} onPress={() => router.push('/board')} width={W * 0.86}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 88, gap: 2 }}>
                    {Array.from({ length: 100 }, (_, i) => (
                      <View key={i} style={{ width: 6.8, height: 6.8, borderRadius: 2, backgroundColor: i < n ? T.ink : 'rgba(0,0,0,0.1)' }} />
                    ))}
                  </View>
                </Banner>
                <Banner color="#e3f0ff" title="다른 사람의 백미 구경하기" sub="마음에 드는 곳엔 ♥와 댓글, 찜까지" onPress={() => router.push('/explore')} width={W * 0.86}>
                  <Icon name="compass" size={52} sw={1.4} />
                </Banner>
                <Banner color="#ffe8dc" title="카톡으로 내 백미 자랑하기" sub="TOP 10을 메시지로 보내요" onPress={share} width={W * 0.86}>
                  <Icon name="heart" size={50} sw={1.4} />
                </Banner>
              </ScrollView>
              {/* 배너 점(몇 번째 배너인지) */}
              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: 10 }} accessibilityLabel={`배너 ${BANNERS}개 중 ${page + 1}번째`}>
                {Array.from({ length: BANNERS }, (_, i) => (
                  <View key={i} style={{ width: i === page ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? T.ink : T.soft }} />
                ))}
              </View>

              {/* 남의 백미 구경하기: 앱을 열면 먼저 보이게 TOP 10보다 위에 둔다 */}
              {picks.length > 0 && (
                <>
                  <Section right="더 보기" onRight={() => router.push('/explore')}>
                    남의 백미 구경하기
                  </Section>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 2, paddingBottom: 12, gap: 12 }}>
                    {picks.map((b) => (
                      <Pressable key={b.userId} onPress={() => router.push({ pathname: '/board/[userId]', params: { userId: b.userId } })} style={{ width: 200, backgroundColor: T.bg, borderWidth: 1, borderColor: T.line, borderRadius: R.lg, padding: 10, ...SHADOW_SOFT }} accessibilityRole="button">
                        <View style={{ flexDirection: 'row', gap: 4, height: 120 }}>
                          <Photo uri={b.top[0]?.photos[0]} label={b.top[0]?.name} cat={b.top[0]?.cat} radius={12} style={{ flex: 2, height: 120 }} />
                          <View style={{ flex: 1, gap: 4 }}>
                            <Photo uri={b.top[1]?.photos[0]} label={b.top[1]?.name ?? ' '} cat={b.top[1]?.cat} radius={12} style={{ flex: 1 }} />
                            <Photo uri={b.top[2]?.photos[0]} label={b.top[2]?.name ?? ' '} cat={b.top[2]?.cat} radius={12} style={{ flex: 1 }} />
                          </View>
                        </View>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, letterSpacing: -0.4, marginTop: 10 }} numberOfLines={1}>
                          {b.nick}의 백미
                        </Text>
                        <Muted style={{ marginTop: 2 }}>
                          {b.count}/100 · ♥ {b.likes}
                        </Muted>
                      </Pressable>
                    ))}
                  </ScrollView>
                </>
              )}

              {/* TOP 10 */}
              <Section right={n ? '100칸 전체' : undefined} onRight={() => router.push('/board')}>
                나의 TOP 10
              </Section>
              {n === 0 ? (
                <Pressable onPress={() => router.push('/record')} accessibilityRole="button" style={{ borderRadius: R.xl, backgroundColor: T.sunSoft, padding: 22, gap: 6 }}>
                  <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink }}>첫 번째 백미를 골라 보세요</Text>
                  <Muted style={{ fontSize: 14, color: T.sub }}>상호만 넣으면 식당을 찾아 줘요. 네이버지도·카카오맵에서 &apos;공유 → 백미&apos;로 바로 보낼 수도 있어요.</Muted>
                  <Text style={{ marginTop: 8, fontWeight: '700', color: T.sunDeep }}>＋ 백미 채우기</Text>
                </Pressable>
              ) : (
                <>
                  <BigCard it={top10[0]} r={rx.data?.[top10[0].id]} />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 16, marginTop: 16 }}>
                    {top10.slice(1).map((it, i) => (
                      <GridCard key={it.id} it={it} n={i + 2} r={rx.data?.[it.id]} width={card} />
                    ))}
                    {n < 10 && <EmptySlot n={n + 1} width={card} onPress={() => router.push('/record')} />}
                  </View>
                </>
              )}
            </>
          )}
        </View>
      </ScrollView>
      <RecordFab count={n} />
    </View>
  );
}

// 배달 앱처럼 은은한 그림자(검색창·카드 공용)
const SHADOW_SOFT = { elevation: 2, shadowColor: '#14142a', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } };

// 섹션 제목: 왼쪽은 굵고 또렷하게, 오른쪽 '더 보기'는 작고 차분하게
function Section({ children, right, onRight }: { children: React.ReactNode; right?: string; onRight?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 32, marginBottom: 14 }}>
      <Text style={{ color: T.ink, fontSize: 20, fontWeight: '900', letterSpacing: -0.8 }} accessibilityRole="header">
        {children}
      </Text>
      {right ? (
        <Pressable onPress={onRight} hitSlop={10} accessibilityRole="button">
          <Text style={{ color: T.sub, fontSize: 13, fontWeight: '600' }}>{right} ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Banner({ color, title, sub, onPress, width, children }: { color: string; title: string; sub: string; onPress: () => void; width: number; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ width, minHeight: 112, borderRadius: R.lg, backgroundColor: color, paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 12, overflow: 'hidden' }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 18, fontWeight: '900', color: T.ink, letterSpacing: -0.7 }} numberOfLines={2}>
          {title}
        </Text>
        <Text style={{ fontSize: 13, fontWeight: '500', color: T.ink, opacity: 0.7, marginTop: 5 }} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      {children}
    </Pressable>
  );
}
