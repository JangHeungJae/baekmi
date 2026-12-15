/**
 * [백미] src/components/ReportSheet.tsx
 * 신고 사유를 고르는 아래쪽 창. 안드로이드 기본 알림창은 버튼이 3개까지라 직접 만들었다.
 */
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from '@/lib/theme';
import { REPORT_REASONS, sendReport, setReportHost, type ReportTarget } from './report';
import { Button, Muted } from './ui';

/** 신고 사유 고르기 창. 앱 맨 바깥(_layout)에 한 번만 둔다. 바깥을 누르거나 뒤로 가기·취소로 닫힌다. */
export function ReportSheet() {
  const [target, setTarget] = useState<ReportTarget | null>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    setReportHost(setTarget);
    return () => setReportHost(null);
  }, []);
  const close = () => setTarget(null);
  const pick = (reason: string) => {
    const t = target;
    close();
    if (t) void sendReport(t, reason);
  };

  return (
    <Modal visible={!!target} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable onPress={close} accessibilityLabel="닫기" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: T.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20 + insets.bottom }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>신고하기</Text>
          <Muted style={{ marginTop: 4, marginBottom: 8 }}>신고 사유를 골라 주세요. 운영자가 확인 후 조치해요.</Muted>
          {REPORT_REASONS.map((r) => (
            <Pressable key={r} onPress={() => pick(r)} accessibilityRole="button" style={({ pressed }) => ({ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: T.line, opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontSize: 16, color: T.ink }}>{r}</Text>
            </Pressable>
          ))}
          <View style={{ marginTop: 14 }}>
            <Button title="취소" kind="line" onPress={close} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
