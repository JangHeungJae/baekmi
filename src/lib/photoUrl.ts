/**
 * 사진 주소 규칙 (전송량 = 서버비를 줄이기 위해)
 *   원본:     .../photos/<uid>/<id>.jpg     긴 변 1280px — 상세 화면에서만
 *   미리보기: .../photos/<uid>/<id>_t.jpg   긴 변 480px  — 목록·카드·백미판 칸
 */
const MARK = '/storage/v1/object/public/photos/';

export function isServerPhoto(url?: string | null): url is string {
  return !!url && url.includes(MARK) && /\.jpg$/i.test(url);
}

export function thumbOf(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (!isServerPhoto(url) || /_t\.jpg$/i.test(url)) return url;
  return url.replace(/\.jpg$/i, '_t.jpg');
}

/** 공개 주소 → 저장소 경로(원본+미리보기) */
export function storagePaths(url: string): string[] {
  if (!isServerPhoto(url)) return [];
  const p = decodeURIComponent(url.split(MARK)[1].split('?')[0]);
  return [p, p.replace(/\.jpg$/i, '_t.jpg')];
}
