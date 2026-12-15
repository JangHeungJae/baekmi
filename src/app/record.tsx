/**
 * [백미] src/app/record.tsx
 * 백미 채우기(기록) 화면. 식당 찾기 → 사진·한줄평 → 백미/진미/일미 고르기 → 같은 등급끼리 비교해 순위를 정한다. 수정·관리자 고치기·남의 가게 복사도 이 화면을 쓴다.
 */
import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Button, Chip, ChipRow, Field, Icon, Label, Muted, Photo, tap } from '@/components/ui';
import { api } from '@/lib/api';
import { CATS, GRADES, GRADE_KEYS, MAX, MAX_PHOTOS } from '@/lib/constants';
import { refreshAll, useQuery } from '@/lib/data';
import { useMyItems } from '@/lib/hooks';
import { nameScore, parseShared } from '@/lib/parse';
import { pickImages } from '@/lib/photos';
import { answer, globalPos, isDone, josa, midOf, remaining, startSearch, type Search } from '@/lib/rank';
import { R, T } from '@/lib/theme';
import type { Grade, ItemDraft, PlaceHit } from '@/lib/types';

type Step = 'info' | 'grade' | 'vs' | 'saving' | 'done' | 'lost';
const CAT_GUESS: [RegExp, string][] = [
  [/국밥|해장|탕|순대/, '국밥·탕'], [/고기|갈비|삼겹|육류|구이/, '고기'], [/국수|면|칼국수|냉면|우동|라멘/, '면'], [/횟집|회|해물|수산|생선|조개/, '해산물'],
  [/분식|떡볶이|김밥/, '분식'], [/중국|중식|짬뽕|짜장/, '중식'], [/일식|초밥|스시|돈까스|돈가스/, '일식'], [/경양식|양식|파스타|피자|이탈리/, '양식'],
  [/커피|카페|다방|찻집/, '카페'], [/제과|베이커리|빵/, '빵집'], [/호프|주점|술집|이자카야/, '술집'], [/한식|백반/, '한식'],
];
const guessCat = (s: string) => CAT_GUESS.find(([re]) => re.test(s))?.[1];

export default function Record() {
  const p = useLocalSearchParams<{ id?: string; mode?: 'edit' | 'regrade'; want?: string; wantName?: string; wantArea?: string; shared?: string; sharedUrl?: string; q?: string; from?: string }>();
  const { items, uid } = useMyItems();
  const mineItem = p.id ? items.find((x) => x.id === p.id) : undefined;
  // 관리자가 다른 사람 백미를 고칠 때는 그 백미를 따로 불러온다 (고치기만 되고 다시 평가는 안 됨)
  const other = useQuery(`item:${p.id}`, () => api.getItem(p.id!), !!p.id && p.mode === 'edit' && !mineItem);
  const existing = mineItem ?? (p.mode === 'edit' ? (other.data ?? undefined) : undefined);
  const adminEdit = !!existing && !!uid && existing.userId !== uid;

  const [d, setD] = useState<ItemDraft>({ name: p.wantName ?? p.q?.trim() ?? '', area: p.wantArea ?? '', cat: '한식', menu: '', review: '', photos: [], placeId: null, kakaoId: null, mapUrl: null });
  const [step, setStep] = useState<Step>(p.mode === 'regrade' ? 'grade' : 'info');
  const [q, setQ] = useState<Search | null>(null);
  const [result, setResult] = useState<{ id: string; rank: number; dropped: string | null } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (existing && !loaded.current) {
      loaded.current = true;
      setD({ name: existing.name, area: existing.area, cat: existing.cat || '한식', menu: existing.menu, review: existing.review, photos: [...existing.photos], placeId: existing.placeId, kakaoId: existing.kakaoId, mapUrl: existing.mapUrl });
    }
  }, [existing]);

  // 다른 사람의 백미에서 '내 백미에 넣기'로 왔을 때: 가게 정보(이름·동네·종류·메뉴·지도 연결)만 가져온다.
  // 사진과 한줄평은 그 사람의 것이라 가져오지 않고, 내가 직접 남긴다.
  const src = useQuery(`item:${p.from}`, () => api.getItem(p.from!), !!p.from && !p.id);
  const [copiedFrom, setCopiedFrom] = useState<string | null>(null);
  if (src.data && copiedFrom !== src.data.id) {
    const s = src.data;
    setCopiedFrom(s.id);
    setD((o) => ({ ...o, name: s.name, area: s.area, cat: s.cat || o.cat, menu: s.menu, placeId: s.placeId, kakaoId: s.kakaoId, mapUrl: s.mapUrl }));
  }

  const patch = (x: Partial<ItemDraft>) => setD((o) => ({ ...o, ...x }));

  /* 공유받은 글이나 복사한 글로 채우기 */
  const fillFromText = async (text: string, resolved?: string | null) => {
    const s = parseShared(text, resolved);
    if (!s.name && !s.mapUrl) {
      setErr('지도 앱에서 복사한 장소가 아니에요. 상호를 직접 입력해 주세요.');
      return;
    }
    setErr('');
    patch({ name: s.name || d.name, area: s.area || d.area, mapUrl: s.mapUrl, kakaoId: s.kakaoId });
    if (s.name) {
      const hits = await api.searchPublicPlaces(s.name).catch(() => []);
      const best = hits.map((h) => ({ h, sc: nameScore(s.name, h.name) + (s.area && h.address.includes(s.area) ? 0.3 : 0) })).sort((a, b) => b.sc - a.sc)[0];
      if (best && best.sc >= 0.9) patch({ name: best.h.name, area: best.h.area || s.area, placeId: best.h.placeId, cat: guessCat(best.h.kind) ?? d.cat });
    }
  };
  useEffect(() => {
    // 공유받은 글이 있을 때만 한 번 채우는 비동기 함수라 효과 안 호출을 피하기 어려워 규칙을 이 줄에서만 끕니다(대표님 결정 필요).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p.shared || p.sharedUrl) fillFromText(p.shared ?? '', p.sharedUrl ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.shared, p.sharedUrl]);

  const paste = async () => {
    const text = await Clipboard.getStringAsync().catch(() => '');
    if (!text) return setErr('복사한 내용이 없어요. 지도 앱에서 장소 링크를 복사해 오세요.');
    fillFromText(text);
  };

  const addPhotos = async (how: 'lib' | 'cam') => {
    const r = await pickImages(MAX_PHOTOS - d.photos.length, how);
    if (r.uris.length) setD((o) => ({ ...o, photos: [...o.photos, ...r.uris].slice(0, MAX_PHOTOS) }));
    if (r.error) setErr(r.error);
  };

  const uploadAll = async (photos: string[]) => {
    const out: string[] = [];
    for (const u of photos) out.push(/^https?:\/\//.test(u) ? u : await api.uploadPhoto(u));
    return out;
  };

  const next = async () => {
    const name = d.name.trim();
    if (!name) return setErr('식당 이름을 적어 주세요.');
    const clean = { ...d, name, area: d.area.trim(), menu: d.menu.trim(), review: d.review.trim() };
    setD(clean);
    setErr('');
    if (p.mode === 'edit' && existing) {
      setBusy(true);
      try {
        await api.updateItem(existing.id, { ...clean, photos: await uploadAll(clean.photos) });
        refreshAll();
        router.back();
      } catch (e) {
        setErr(e instanceof Error ? e.message : '저장하지 못했어요.');
      } finally {
        setBusy(false);
      }
      return;
    }
    setStep('grade');
  };

  const chooseGrade = (g: Grade) => {
    tap();
    const s = startSearch(items, g, existing?.id);
    if (isDone(s)) return finish(s);
    setQ(s);
    setStep('vs');
  };
  const choose = (a: 'new' | 'old' | 'same' | 'skip') => {
    if (!q) return;
    tap();
    const nq = answer(q, a);
    if (isDone(nq)) return finish(nq);
    setQ(nq);
  };

  const finish = async (s: Search) => {
    const pos = globalPos(s);
    const isNew = !existing;
    if (isNew && items.length >= MAX && pos >= MAX) return setStep('lost');
    setStep('saving');
    try {
      const photos = await uploadAll(d.photos);
      const res = await api.placeItem({ ...d, photos }, s.grade, pos, existing?.id);
      if (res.dropped) await api.addWant({ name: res.dropped.name, area: res.dropped.area, from: '백미에서 밀려난 곳' });
      if (p.want) await api.removeWant(p.want);
      setResult({ id: res.id, rank: pos + 1, dropped: res.dropped?.name ?? null });
      setStep('done');
      refreshAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '저장하지 못했어요.');
      setStep('grade');
    }
  };

  const keepAsWant = async () => {
    if (!p.want) await api.addWant({ name: d.name, area: d.area, from: '100위 밖, 다음에 다시 겨루기' });
    refreshAll();
    router.back();
  };

  const title = { info: p.mode === 'edit' ? '기록 고치기' : items.length >= MAX ? '백미에 도전할 새 맛집' : `${items.length + 1}번째 백미`, grade: `${josa(d.name || '이곳', '은', '는')} 어떤 맛인가요?`, vs: '어디가 더 좋았나요?', saving: '저장하는 중', done: '백미에 들어왔어요', lost: '아쉽지만 100위 밖이에요' }[step];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: T.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {step === 'info' && (
          <>
            {adminEdit ? (
              <View style={{ backgroundColor: T.plane, borderRadius: R.md, padding: 12, marginBottom: 12 }}>
                <Text style={{ color: T.ink, fontSize: 14, lineHeight: 20 }}>관리자로 다른 사람의 백미를 고치는 중이에요. 저장하면 바로 모두에게 보여요.</Text>
              </View>
            ) : null}
            {copiedFrom ? (
              <View style={{ backgroundColor: T.sunSoft, borderRadius: R.md, padding: 12, marginBottom: 12 }}>
                <Text style={{ color: T.ink, fontSize: 14, lineHeight: 20 }}>다른 사람의 백미에서 가게 정보를 가져왔어요. 사진과 한줄평은 내 것으로 남겨 주세요.</Text>
              </View>
            ) : null}
            {p.mode !== 'edit' && <PlaceFinder draft={d} onPick={patch} onPaste={paste} initialTerm={p.q} />}

            <Label hint="(직접 찍은 사진 · 최대 6장)">사진</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {d.photos.map((u) => (
                <View key={u}>
                  <Photo uri={u} size={96} />
                  <Pressable onPress={() => patch({ photos: d.photos.filter((x) => x !== u) })} accessibilityLabel="사진 빼기" hitSlop={8} style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="close" color="#fff" size={14} />
                  </Pressable>
                </View>
              ))}
              {d.photos.length < MAX_PHOTOS && (
                <>
                  <AddTile icon="image" label="앨범에서" onPress={() => addPhotos('lib')} />
                  {Platform.OS !== 'web' && <AddTile icon="camera" label="사진 찍기" onPress={() => addPhotos('cam')} />}
                </>
              )}
            </ScrollView>

            <Field label="식당 이름" value={d.name} onChangeText={(v) => patch({ name: v })} maxLength={40} placeholder="예: 마당 순두부" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field label="동네" value={d.area} onChangeText={(v) => patch({ area: v })} maxLength={20} placeholder="예: 주안동" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="대표 메뉴" value={d.menu} onChangeText={(v) => patch({ menu: v })} maxLength={40} placeholder="예: 들기름 순두부" />
              </View>
            </View>
            <Label>종류</Label>
            <ChipRow wrap>
              {CATS.map((c) => (
                <Chip key={c} label={c} on={d.cat === c} onPress={() => patch({ cat: c })} />
              ))}
            </ChipRow>
            <Field label="한줄평" hint="(다른 사람에게도 보여요)" value={d.review} onChangeText={(v) => patch({ review: v })} maxLength={200} multiline placeholder="왜 여기가 내 백미인지 한마디" style={{ minHeight: 84, textAlignVertical: 'top' }} />
            {!!err && <Text style={{ color: T.warn, marginTop: 10, fontSize: 13 }}>{err}</Text>}
            <Button title={p.mode === 'edit' ? '저장' : '다음 · 평가하기'} kind="main" style={{ marginTop: 20 }} onPress={next} busy={busy} />
          </>
        )}

        {step === 'grade' && (
          <View style={{ gap: 10 }}>
            {GRADE_KEYS.map((g) => (
              <Pressable key={g} onPress={() => chooseGrade(g)} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 80, borderRadius: 20, backgroundColor: GRADES[g].soft, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: pressed ? 0.8 : 1 })}>
                <View>
                  <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink, letterSpacing: -0.8 }}>{GRADES[g].label}</Text>
                  <Text style={{ fontSize: 13, color: T.ink, opacity: 0.75 }}>{GRADES[g].sub}</Text>
                </View>
                <Text style={{ fontSize: 26, fontWeight: '700', color: T.ink, opacity: 0.3 }}>{GRADES[g].hanja}</Text>
              </Pressable>
            ))}
            {!!err && <Text style={{ color: T.warn, fontSize: 13 }}>{err}</Text>}
            <Muted style={{ marginTop: 4 }}>같은 평가끼리 &quot;어디가 더 좋았나요?&quot;로 비교해 순위를 정해요. 백미 → 진미 → 일미 순으로 백미판에 놓여요.</Muted>
          </View>
        )}

        {step === 'vs' && q && <VsStep q={q} name={d.name} photo={d.photos[0]} items={items} onAnswer={choose} />}

        {step === 'saving' && (
          <View style={{ alignItems: 'center', paddingVertical: 60, gap: 12 }}>
            <ActivityIndicator color={T.ink} />
            <Muted>사진을 올리고 백미판에 넣는 중이에요…</Muted>
          </View>
        )}

        {step === 'done' && result && (
          <View style={{ alignItems: 'center', paddingTop: 8 }}>
            <Photo uri={d.photos[0]} label={d.name} cat={d.cat} size={120} radius={24} />
            <Text style={{ fontSize: 16, color: T.ink, marginTop: 14 }}>{josa(d.name, '이', '가')}</Text>
            <Text style={{ fontSize: 56, fontWeight: '800', color: T.ink, marginVertical: 4 }}>No.{result.rank}</Text>
            <Text style={{ fontSize: 16, color: T.ink }}>{existing ? '순위를 다시 정했어요' : '나의 백미판에 들어왔어요'}</Text>
            {result.dropped && <Muted style={{ marginTop: 8, textAlign: 'center' }}>{josa(result.dropped, '이', '가')} 100위 밖으로 밀려나 &apos;찜&apos; 목록으로 옮겨졌어요.</Muted>}
            <Button title="확인" kind="main" style={{ marginTop: 24, alignSelf: 'stretch' }} onPress={() => router.back()} />
          </View>
        )}

        {step === 'lost' && (
          <View style={{ alignItems: 'center', paddingTop: 8 }}>
            <Photo uri={d.photos[0]} label={d.name} cat={d.cat} size={120} radius={24} />
            <Text style={{ fontSize: 16, color: T.ink, marginTop: 14, textAlign: 'center' }}>{josa(d.name, '은', '는')} 지금 백미 100곳보다 앞서지 못했어요.</Text>
            <Muted style={{ marginTop: 6 }}>찜 목록에 남겨 두고 나중에 다시 겨룰 수 있어요.</Muted>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 24, alignSelf: 'stretch' }}>
              <Button title="그냥 닫기" kind="line" style={{ flex: 1 }} onPress={() => router.back()} />
              <Button title="찜에 남기기" kind="main" style={{ flex: 1 }} onPress={keepAsWant} />
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function AddTile({ icon, label, onPress }: { icon: 'image' | 'camera'; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ width: 96, height: 96, borderRadius: R.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: T.soft, backgroundColor: T.plane, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      <Icon name={icon} color={T.mute} />
      <Text style={{ color: T.mute, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
}

/** 상호로 식당 찾기 + 지도 앱에서 복사한 장소 붙여넣기 */
function PlaceFinder({ draft, onPick, onPaste, initialTerm }: { draft: ItemDraft; onPick: (x: Partial<ItemDraft>) => void; onPaste: () => void; initialTerm?: string }) {
  // 홈 검색창에서 넘어오면 그 검색어로 바로 식당을 찾는다
  const [term, setTerm] = useState(initialTerm?.trim() ?? '');
  const [hits, setHits] = useState<PlaceHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [kakaoTried, setKakaoTried] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cache = useRef(new Map<string, PlaceHit[]>());

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const t = term.trim();
    // 두 글자부터, 입력을 멈춘 뒤 0.4초에 한 번만 찾는다 (서버 부담 = 서버비 절약)
    if (t.length < 2) return;
    timer.current = setTimeout(async () => {
      const hit = cache.current.get(t);
      if (hit) return setHits(hit);
      setLoading(true);
      const r = await api.searchPublicPlaces(t).catch(() => []);
      cache.current.set(t, r);
      setHits(r);
      setLoading(false);
    }, 400);
  }, [term]);

  /* 입력창 글자가 바뀔 때: 카카오 더 찾기 표시를 되돌리고, 두 글자 미만이면 목록을 비운다 */
  const changeTerm = (v: string) => {
    setTerm(v);
    setKakaoTried(false);
    if (v.trim().length < 2) setHits([]);
  };

  const moreKakao = async () => {
    setLoading(true);
    const k = await api.searchKakao(term).catch(() => []);
    setHits((h) => [...h, ...k]);
    setKakaoTried(true);
    setLoading(false);
  };

  const pick = (h: PlaceHit) => {
    tap();
    if (h.source === 'public') onPick({ name: h.name, area: h.area, placeId: h.placeId, kakaoId: null, mapUrl: draft.mapUrl, cat: guessCat(h.kind) ?? draft.cat });
    // 카카오 결과는 이용정책상 장소 ID·링크만 저장한다. 이름은 사용자가 입력한 검색어를 쓴다.
    else onPick({ name: draft.name || term.trim(), kakaoId: h.kakaoId, mapUrl: h.kakaoUrl, placeId: null });
    changeTerm('');
    setHits([]);
  };

  const linked = draft.placeId || draft.kakaoId || draft.mapUrl;
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: T.plane, borderRadius: R.md, height: 50, paddingHorizontal: 14 }}>
        <Icon name="search" color={T.mute} size={20} />
        <TextInput value={term} onChangeText={changeTerm} placeholder="상호로 식당 찾기" placeholderTextColor={T.mute} style={{ flex: 1, fontSize: 16, color: T.ink, height: 48 }} returnKeyType="search" />
        {loading && <ActivityIndicator color={T.mute} />}
      </View>
      <Pressable onPress={onPaste} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
        <Icon name="paste" color={T.sub} size={18} />
        <Text style={{ color: T.sub, fontSize: 14, textDecorationLine: 'underline' }}>네이버지도·카카오맵에서 복사한 장소 붙여넣기</Text>
      </Pressable>

      {hits.length > 0 && (
        <View style={{ marginTop: 10, borderWidth: 1, borderColor: T.line, borderRadius: R.md }}>
          {hits.map((h) => (
            <Pressable key={h.key} onPress={() => pick(h)} style={({ pressed }) => ({ padding: 12, borderBottomWidth: 1, borderBottomColor: T.line, opacity: pressed ? 0.6 : 1 })} accessibilityRole="button">
              <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{h.name}</Text>
              <Muted numberOfLines={1}>
                {[h.address, h.kind].filter(Boolean).join(' · ')}
                {h.source === 'kakao' ? ' · 카카오맵' : ''}
              </Muted>
            </Pressable>
          ))}
        </View>
      )}
      {term.trim().length > 0 && !loading && api.mode === 'supabase' && !kakaoTried && (
        <Pressable onPress={moreKakao} style={{ paddingVertical: 10 }} accessibilityRole="button">
          <Text style={{ color: T.sub, fontSize: 14 }}>찾는 곳이 없나요? 카카오맵에서 더 찾기 ›</Text>
        </Pressable>
      )}
      {term.trim().length > 0 && !loading && hits.length === 0 && <Muted style={{ marginTop: 8 }}>찾은 곳이 없어요. 아래에 직접 적어도 돼요.</Muted>}

      {linked ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, backgroundColor: T.sunSoft, borderRadius: R.md, padding: 12 }}>
          <Icon name="check" color={T.sunDeep} size={18} />
          <Text style={{ flex: 1, color: T.ink, fontSize: 14 }} numberOfLines={2}>
            {draft.placeId ? '식당 정보와 연결됐어요' : '지도 링크와 연결됐어요'}
            {draft.name ? ` · ${draft.name}` : ''}
          </Text>
          <Pressable onPress={() => onPick({ placeId: null, kakaoId: null, mapUrl: null })} hitSlop={8} accessibilityLabel="연결 해제">
            <Icon name="close" color={T.mute} size={16} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function VsStep({ q, name, photo, items, onAnswer }: { q: Search; name: string; photo?: string; items: { id: string }[]; onAnswer: (a: 'new' | 'old' | 'same' | 'skip') => void }) {
  const other = q.list[midOf(q)];
  if (!other) return null;
  const rank = items.findIndex((x) => x.id === other.id) + 1;
  const card = (key: 'new' | 'old', n: string, ph: string | undefined, sub: string) => (
    <Pressable key={key} onPress={() => onAnswer(key)} accessibilityRole="button" accessibilityLabel={`${n}이 더 좋았어요`} style={({ pressed }) => ({ flex: 1, borderRadius: R.lg + 2, borderWidth: 2, borderColor: pressed ? T.sun : T.line, overflow: 'hidden', paddingBottom: 12, backgroundColor: T.bg })}>
      <Photo uri={ph} label={n} radius={0} style={{ width: '100%', aspectRatio: 1 }} />
      <Text style={{ color: T.ink, fontSize: 16, fontWeight: '800', paddingHorizontal: 12, marginTop: 10 }} numberOfLines={2}>
        {n}
      </Text>
      <Muted style={{ paddingHorizontal: 12 }}>{sub}</Muted>
    </Pressable>
  );
  return (
    <View>
      <Muted>
        &apos;{GRADES[q.grade].label}&apos; 안에서 비교 중 · 남은 비교 약 {remaining(q)}번
      </Muted>
      <View style={{ flexDirection: 'row', gap: 10, marginVertical: 14 }}>
        {card('new', name, photo, '새로 고른 곳')}
        {card('old', other.name, other.photos[0], `지금 ${rank}위`)}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title="비슷해요" kind="line" style={{ flex: 1 }} onPress={() => onAnswer('same')} />
        <Button title="그만 비교하기" kind="line" style={{ flex: 1 }} onPress={() => onAnswer('skip')} />
      </View>
    </View>
  );
}
