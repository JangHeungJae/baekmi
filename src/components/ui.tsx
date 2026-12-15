/**
 * [백미] src/components/ui.tsx
 * 공용 화면 부품(버튼, 입력칸, 사진, 순위 배지, 등급 표시 등).
 */
import { useState } from 'react';
import { Image } from 'expo-image';
import { thumbOf } from '@/lib/photoUrl';
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { GRADES, HOME_CATS, PASTEL } from '@/lib/constants';
import { R, T } from '@/lib/theme';
import type { Grade } from '@/lib/types';

export const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

/** 기본은 작은 미리보기 사진을 불러오고, full이면 원본. 미리보기가 없으면(예전 사진) 원본으로 대신한다. */
/**
 * 사진이 없으면 그 식당 종류(cat)의 우리 앱 아이콘을 파스텔 배경에 보여 준다 (저작권 걱정 없는 기본 그림).
 * 아이콘이 없는 종류(양식·아시아·술집·기타)는 파스텔 배경에 이름 첫 글자를 보여 준다.
 */
const EXTRA_PASTEL: Record<string, string> = { 양식: '#ffe8dc', 아시아: '#dcf3fb', 술집: '#eee8ff', 기타: '#fff1c4' };
export function Photo({ uri, label, size, radius = R.md, style, children, full, cat }: { uri?: string | null; label?: string; size?: number; radius?: number; style?: StyleProp<ViewStyle>; children?: ReactNode; full?: boolean; cat?: string }) {
  const [broken, setBroken] = useState(false);
  const src = uri ? (full || broken ? uri : thumbOf(uri)) : undefined;
  const ci = cat ? HOME_CATS.indexOf(cat) : -1;
  const bg = !src && cat ? (ci >= 0 ? PASTEL[ci] : (EXTRA_PASTEL[cat] ?? T.plane)) : T.plane;
  const box: ViewStyle = { width: size, height: size, borderRadius: radius, backgroundColor: bg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' };
  return (
    <View style={[box, style]}>
      {src ? (
        <Image
          source={{ uri: src }}
          recyclingKey={src}
          cachePolicy="memory-disk"
          onError={() => !broken && src !== uri && setBroken(true)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      ) : ci >= 0 ? (
        <Icon name={cat as IconName} size={size ? Math.max(18, size * 0.45) : full ? 84 : 48} sw={1.6} />
      ) : (
        <Text style={{ color: cat ? T.ink : T.soft, opacity: cat ? 0.45 : 1, fontSize: size ? size * 0.36 : 30, fontWeight: '800' }}>{(label ?? '?').trim().slice(0, 1)}</Text>
      )}
      {children}
    </View>
  );
}

/** 사진 왼쪽 위의 순위 배지 (등급별 색) */
export function RankBadge({ n, grade, big }: { n: number; grade: Grade; big?: boolean }) {
  const s = big ? 36 : 30;
  return (
    <View style={{ position: 'absolute', top: big ? 14 : 10, left: big ? 14 : 10, minWidth: s, height: s, paddingHorizontal: 8, borderRadius: 99, backgroundColor: GRADES[grade].color, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
      <Text style={{ color: T.ink, fontWeight: '800', fontSize: big ? 18 : 15 }}>{n}</Text>
    </View>
  );
}

export function GradeTag({ grade, style }: { grade: Grade; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ alignSelf: 'flex-start', backgroundColor: GRADES[grade].color, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2 }, style]}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: T.ink }}>{GRADES[grade].label}</Text>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={{ borderWidth: 1, borderColor: on ? T.ink : T.line, backgroundColor: on ? T.ink : T.bg, borderRadius: 99, paddingHorizontal: 14, height: 38, justifyContent: 'center' }}
    >
      <Text style={{ color: on ? T.onInk : T.ink, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

type BtnKind = 'main' | 'dark' | 'plain' | 'line' | 'warn';
export function Button({ title, onPress, kind = 'plain', style, small, disabled, busy }: { title: string; onPress: () => void; kind?: BtnKind; style?: StyleProp<ViewStyle>; small?: boolean; disabled?: boolean; busy?: boolean }) {
  const bg = { main: T.sun, dark: T.ink, plain: T.plane, line: T.bg, warn: T.warn }[kind];
  const fg = kind === 'dark' || kind === 'warn' ? '#fff' : T.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      style={({ pressed }) => [
        { backgroundColor: bg, borderRadius: small ? R.sm : R.md, minHeight: small ? 36 : 50, paddingHorizontal: small ? 12 : 18, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        kind === 'line' && { borderWidth: 1, borderColor: T.line },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 16 }}>{title}</Text>}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string; hint?: string }) {
  const { label, hint, style, ...rest } = props;
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={{ color: T.ink, fontSize: 14, fontWeight: '700', marginBottom: 6 }}>
        {label}
        {hint ? <Text style={{ color: T.mute, fontWeight: '400' }}> {hint}</Text> : null}
      </Text>
      <TextInput
        placeholderTextColor={T.mute}
        style={[{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: T.line, backgroundColor: T.bg, paddingHorizontal: 13, paddingVertical: 11, fontSize: 16, color: T.ink }, style]}
        {...rest}
      />
    </View>
  );
}

export function Label({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <Text style={{ color: T.ink, fontSize: 14, fontWeight: '700', marginTop: 18, marginBottom: 8 }}>
      {children}
      {hint ? <Text style={{ color: T.mute, fontWeight: '400' }}> {hint}</Text> : null}
    </Text>
  );
}

export function H2({ children, right, onRight, style }: { children: ReactNode; right?: string; onRight?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 30, marginBottom: 12 }, style]}>
      <Text style={{ color: T.ink, fontSize: 19, fontWeight: '800', letterSpacing: -0.6 }}>{children}</Text>
      {right ? (
        <Pressable onPress={onRight} hitSlop={10} accessibilityRole="button">
          <Text style={{ color: T.mute, fontSize: 13 }}>{right} ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Muted({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text style={[{ color: T.mute, fontSize: 13 }, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function ChipRow({ children, wrap }: { children: ReactNode; wrap?: boolean }) {
  return <View style={{ flexDirection: 'row', flexWrap: wrap ? 'wrap' : 'nowrap', gap: 6 }}>{children}</View>;
}

export function Loading() {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <ActivityIndicator color={T.mute} />
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ padding: 24, alignItems: 'center', gap: 12 }}>
      <Muted style={{ textAlign: 'center', fontSize: 14 }}>{message}</Muted>
      {onRetry ? <Button title="다시 시도" small onPress={onRetry} /> : null}
    </View>
  );
}

/* 직접 그린 단순 아이콘 (외부 아이콘 세트를 쓰지 않아 라이선스 걱정이 없다) */
export type IconName = 'home' | 'grid' | 'compass' | 'heart' | 'heartFill' | 'user' | 'plus' | 'camera' | 'image' | 'close' | 'search' | 'link' | 'paste' | 'flag' | 'check' |
  '한식' | '국밥·탕' | '고기' | '면' | '해산물' | '분식' | '중식' | '일식' | '카페' | '빵집';
export function Icon({ name, color = T.ink, size = 22, sw = 1.9 }: { name: IconName; color?: string; size?: number; sw?: number }) {
  const p = { stroke: color, strokeWidth: sw, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const big = ['한식', '국밥·탕', '고기', '면', '해산물', '분식', '중식', '일식', '카페', '빵집'].includes(name);
  return (
    <Svg width={size} height={size} viewBox={big ? '0 0 32 32' : '0 0 24 24'}>
      {name === 'home' && <Path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" {...p} />}
      {name === 'grid' && (
        <>
          <Rect x="3" y="3" width="7.5" height="7.5" rx="1.5" {...p} />
          <Rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" {...p} />
          <Rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" {...p} />
          <Rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" {...p} />
        </>
      )}
      {name === 'compass' && (
        <>
          <Circle cx="12" cy="12" r="8" {...p} />
          <Path d="M15.5 8.5l-2 5-5 2 2-5z" {...p} />
        </>
      )}
      {name === 'heart' && <Path d="M12 20s-7-4.3-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.7 12 20 12 20z" {...p} />}
      {name === 'heartFill' && <Path d="M12 20s-7-4.3-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.7 12 20 12 20z" {...p} fill={color} />}
      {name === 'user' && (
        <>
          <Circle cx="12" cy="8" r="4" {...p} />
          <Path d="M4 20c1.2-4 4.3-6 8-6s6.8 2 8 6" {...p} />
        </>
      )}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} strokeWidth={2.2} />}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...p} strokeWidth={2} />}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} strokeWidth={2.2} />}
      {name === 'camera' && (
        <>
          <Path d="M4 8h3l2-3h6l2 3h3v11H4z" {...p} />
          <Circle cx="12" cy="13" r="3.5" {...p} />
        </>
      )}
      {name === 'image' && (
        <>
          <Rect x="3" y="4" width="18" height="16" rx="2" {...p} />
          <Path d="M3 16l5-5 4 4 3-3 6 6" {...p} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="6.5" {...p} />
          <Path d="M16 16l4.5 4.5" {...p} />
        </>
      )}
      {name === 'link' && <Path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" {...p} />}
      {name === 'paste' && (
        <>
          <Rect x="6" y="4" width="12" height="17" rx="2" {...p} />
          <Path d="M9 4V3h6v1M9 10h6M9 14h6" {...p} />
        </>
      )}
      {name === 'flag' && <Path d="M6 21V4M6 4h11l-2 4 2 4H6" {...p} />}
      {name === '한식' && (
        <>
          <Path d="M5 15h22a11 9 0 0 1-22 0z" {...p} />
          <Path d="M8.5 15c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5M12 27h8" {...p} />
        </>
      )}
      {name === '국밥·탕' && (
        <>
          <Path d="M6 14h20v6a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6zM3 14h26" {...p} />
          <Path d="M12 10c-1-2 1-3 0-5M17 10c-1-2 1-3 0-5M22 10c-1-2 1-3 0-5" {...p} />
        </>
      )}
      {name === '고기' && (
        <>
          <Path d="M7 8h18l-2 16H9zM7 8l2-3h14l2 3" {...p} />
          <Path d="M11 14c3 1 7 1 10 0M12 19c2.5.8 5.5.8 8 0" {...p} />
        </>
      )}
      {name === '면' && (
        <>
          <Path d="M5 17h22a11 8 0 0 1-22 0z" {...p} />
          <Path d="M11 17c0-3 1.5-5 1.5-8M15.5 17c0-3 1-6 1-9M21 4l-6 13M26 5l-8 12" {...p} />
        </>
      )}
      {name === '해산물' && (
        <>
          <Path d="M4 16c4-6 13-8 19 0-6 8-15 6-19 0zM23 16l5-5v10z" {...p} />
          <Circle cx="10" cy="15" r="1.2" fill={color} />
        </>
      )}
      {name === '분식' && (
        <>
          <Path d="M6 26L26 6" {...p} />
          <Rect x="9" y="15" width="8" height="5" rx="2.5" transform="rotate(-45 13 17.5)" {...p} />
          <Rect x="14.5" y="9.5" width="8" height="5" rx="2.5" transform="rotate(-45 18.5 12)" {...p} />
        </>
      )}
      {name === '중식' && (
        <>
          <Path d="M3 17h20a10 7 0 0 1-20 0zM23 17.5l6-3.5" {...p} />
          <Circle cx="9" cy="11" r="1.3" {...p} />
          <Circle cx="14" cy="8" r="1.3" {...p} />
          <Circle cx="19" cy="11" r="1.3" {...p} />
        </>
      )}
      {name === '일식' && (
        <>
          <Rect x="6" y="15.5" width="20" height="8" rx="4" {...p} />
          <Path d="M5.5 15.5c1-4 5-6.5 10.5-6.5s9.5 2.5 10.5 6.5z" {...p} />
          <Path d="M12 11l1.5 4M17.5 10l1.5 5" {...p} />
        </>
      )}
      {name === '카페' && (
        <>
          <Path d="M6 12h16v8a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM22 14h2a3 3 0 0 1 0 6h-2" {...p} />
          <Path d="M11 8c-1-2 1-3 0-4M16 8c-1-2 1-3 0-4" {...p} />
        </>
      )}
      {name === '빵집' && (
        <>
          <Path d="M6 25V15a5 5 0 0 1 2-9h16a5 5 0 0 1 2 9v10z" {...p} />
          <Path d="M12 12l2 2M17 11l2 2" {...p} />
        </>
      )}
    </Svg>
  );
}
