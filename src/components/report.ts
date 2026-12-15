/**
 * [백미] src/components/report.ts
 * 신고 사유 목록과 신고 보내기. 신고 창은 ReportSheet가 띄운다.
 */
import { Alert } from 'react-native';
import { api } from '@/lib/api';

export const REPORT_REASONS = ['욕설·비방', '음란·불쾌한 사진', '광고·홍보', '거짓 정보', '기타'];

export type ReportTarget = { type: 'item' | 'comment' | 'user'; id: string };

// 안드로이드 기본 알림창은 버튼을 3개까지만 보여 줘서 사유 5개 + 취소가 다 안 나온다.
// 그래서 사유 고르기는 화면 아래에서 올라오는 창(ReportSheet)으로 띄운다.
let show: ((t: ReportTarget) => void) | null = null;
export function setReportHost(fn: ((t: ReportTarget) => void) | null) {
  show = fn;
}

export async function sendReport(t: ReportTarget, reason: string) {
  try {
    await api.report(t.type, t.id, reason);
    Alert.alert('신고했어요', '확인 후 조치할게요. 알려 주셔서 감사해요.');
  } catch (e) {
    Alert.alert('신고', e instanceof Error ? e.message : '신고를 보내지 못했어요.');
  }
}

export function askReport(type: ReportTarget['type'], id: string) {
  if (show) return show({ type, id });
  // 창이 아직 준비되지 않았을 때만: 버튼 3개 안에서 '기타'로 받는다
  Alert.alert('신고하기', '운영자가 확인 후 조치해요.', [
    { text: '취소', style: 'cancel' },
    { text: '신고하기', style: 'destructive', onPress: () => void sendReport({ type, id }, '기타') },
  ]);
}
