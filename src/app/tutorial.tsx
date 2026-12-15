/**
 * [백미] src/app/tutorial.tsx
 * 처음 쓰는 사람에게 보여 주는 사용법 안내(몇 장짜리 설명 화면).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, Muted, tap, type IconName } from '@/components/ui';
import { GRADES, GRADE_KEYS, HOME_CATS, PASTEL } from '@/lib/constants';
import { R, T } from '@/lib/theme';
import { markTutorialSeen } from '@/lib/tutorial';

/** 처음 실행할 때 보여 주는 사용법 4장. 설정의 '사용법 다시 보기'로도 연다(again=1). */
const PAGES: { title: string; body: string; art: 'board' | 'grade' | 'add' | 'explore' }[] = [
  { title: '평생 단 100곳,\n나만의 백미판', body: '정말 다시 가고 싶은 맛집만 100칸에 모아요.\n칸이 다 차면 새 맛집은 겨뤄서 들어와요.', art: 'board' },
  { title: '백미·진미·일미로\n맛을 매겨요', body: '어떤 맛이었는지 고른 뒤 "어디가 더 좋았나요?"에\n답하면 순위가 저절로 정해져요.', art: 'grade' },
  { title: '검색창에 상호만\n넣으면 추가돼요', body: '홈 검색창에 식당 이름을 쓰고 바로 아래\n"내 백미에 추가할까요?"를 누르세요.\n지도 앱에서 \'공유 → 백미\'로 보내도 돼요.', art: 'add' },
  { title: '다른 사람의 백미도\n구경해요', body: '마음에 드는 곳엔 ♥와 댓글을 남기고,\n가 보고 싶은 곳은 찜해 두세요.', art: 'explore' },
];

export default function Tutorial() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const p = useLocalSearchParams<{ again?: string }>();
  const [i, setI] = useState(0);
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const last = i === PAGES.length - 1;

  const finish = async () => {
    tap();
    await markTutorialSeen();
    if (p.again && router.canGoBack()) router.back();
    else router.replace('/');
  };
  const go = (n: number) => {
    setI(n);
    ref.current?.scrollTo({ x: n * width, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.sun, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, paddingTop: 10, height: 44 }}>
        {!last && (
          <Pressable onPress={finish} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: T.ink, opacity: 0.7, fontSize: 15, fontWeight: '600' }}>건너뛰기</Text>
          </Pressable>
        )}
      </View>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ flex: 1 }}
      >
        {PAGES.map((pg) => (
          <View key={pg.art} style={{ width, paddingHorizontal: 28, justifyContent: 'center' }}>
            <View style={{ alignItems: 'center', marginBottom: 36 }}>
              <Art kind={pg.art} />
            </View>
            <Text style={{ fontSize: 28, fontWeight: '900', color: T.ink, letterSpacing: -1.2, lineHeight: 36 }}>{pg.title}</Text>
            <Text style={{ fontSize: 16, color: T.ink, opacity: 0.78, lineHeight: 24, marginTop: 14 }}>{pg.body}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 28, paddingBottom: 24 }}>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 20 }} accessibilityLabel={`${PAGES.length}장 중 ${i + 1}번째`}>
          {PAGES.map((pg, k) => (
            <View key={pg.art} style={{ width: k === i ? 18 : 7, height: 7, borderRadius: 4, backgroundColor: k === i ? T.ink : 'rgba(0,0,0,0.18)' }} />
          ))}
        </View>
        <Button title={last ? '백미 시작하기' : '다음'} kind="dark" onPress={() => (last ? finish() : go(i + 1))} />
      </View>
    </View>
  );
}

/** 장마다 앱 자체 그림(아이콘·도형)만 쓴다 — 외부 이미지 없음 */
function Art({ kind }: { kind: 'board' | 'grade' | 'add' | 'explore' }) {
  const card = { backgroundColor: '#fff', borderRadius: R.xl, padding: 18, elevation: 3, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } };
  if (kind === 'board')
    return (
      <View style={[card, { flexDirection: 'row', flexWrap: 'wrap', width: 208, gap: 4 }]}>
        {Array.from({ length: 100 }, (_, k) => (
          <View key={k} style={{ width: 13.6, height: 13.6, borderRadius: 3, backgroundColor: k < 37 ? T.ink : 'rgba(0,0,0,0.08)' }} />
        ))}
      </View>
    );
  if (kind === 'grade')
    return (
      <View style={[card, { gap: 10, width: 240 }]}>
        {GRADE_KEYS.map((g) => (
          <View key={g} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: GRADES[g].soft, borderRadius: R.md, padding: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '900', color: T.ink }}>{GRADES[g].label}</Text>
            <Muted style={{ flex: 1 }} numberOfLines={1}>
              {GRADES[g].sub}
            </Muted>
          </View>
        ))}
      </View>
    );
  if (kind === 'add')
    return (
      <View style={{ width: 260, gap: 8 }}>
        <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }]}>
          <Icon name="search" size={20} />
          <Text style={{ fontSize: 15, color: T.ink }}>신포순대</Text>
        </View>
        <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }]}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: T.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" color={T.sun} size={18} />
          </View>
          <Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>&lsquo;신포순대&rsquo; 내 백미에 추가할까요?</Text>
        </View>
      </View>
    );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 220, gap: 10, justifyContent: 'center' }}>
      {HOME_CATS.slice(0, 6).map((c, k) => (
        <View key={c} style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: PASTEL[k], alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={c as IconName} size={32} />
        </View>
      ))}
      <View style={{ position: 'absolute', right: -6, bottom: -10, backgroundColor: '#fff', borderRadius: 20, padding: 8, elevation: 3 }}>
        <Icon name="heartFill" color="#ff5a5f" size={22} />
      </View>
    </View>
  );
}
