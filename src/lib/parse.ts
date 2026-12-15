/**
 * 네이버지도·카카오맵 등에서 '공유'하거나 복사한 글을 읽어 상호·주소·지도 링크를 뽑는다.
 * 지도 사이트의 페이지를 열어 내용을 긁어오지 않는다(약관상 금지). 사용자가 넘겨준 글만 읽는다.
 */
export type ParsedShare = {
  name: string;
  address: string;
  area: string;
  mapUrl: string | null;
  kakaoId: string | null;
  source: 'naver' | 'kakao' | 'other' | null;
};

const URL_RE = /https?:\/\/[^\s<>"']+/gi;

export function areaOf(address: string): string {
  const words = address.split(/\s+/).filter(Boolean);
  const dong = words.find((w) => /[가-힣0-9]+(동|읍|면|가)$/.test(w) && !/(시|군|구)$/.test(w));
  if (dong) return dong.replace(/\d+가$/, (m) => m);
  const road = words.find((w) => /[가-힣]+(로|길)$/.test(w));
  const gu = words.find((w) => /[가-힣]+(구|군)$/.test(w));
  return gu ?? road ?? words[1] ?? '';
}

export function parseShared(text: string, resolvedUrl?: string | null): ParsedShare {
  const raw = (text ?? '').slice(0, 2000);
  const urls = [...raw.matchAll(URL_RE)].map((m) => m[0].replace(/[),.]+$/, ''));
  const allUrls = resolvedUrl ? [resolvedUrl, ...urls] : urls;
  let mapUrl: string | null = null;
  let kakaoId: string | null = null;
  let source: ParsedShare['source'] = null;
  for (const u of allUrls) {
    const k = u.match(/^https?:\/\/place\.map\.kakao\.com\/(?:m\/)?(\d+)/);
    if (k) {
      kakaoId = k[1];
      mapUrl = `https://place.map.kakao.com/${k[1]}`;
      source = 'kakao';
      break;
    }
    if (/^https?:\/\/(kko\.to|kko\.kakao\.com|map\.kakao\.com)\//.test(u)) {
      mapUrl = u.replace(/^http:/, 'https:');
      source = 'kakao';
    } else if (/^https?:\/\/(naver\.me|map\.naver\.com|m\.place\.naver\.com|place\.map\.naver\.com)\//.test(u)) {
      mapUrl = mapUrl ?? u.replace(/^http:/, 'https:');
      source = source ?? 'naver';
    }
  }
  if (!mapUrl && allUrls[0]) {
    mapUrl = allUrls[0].startsWith('https://') ? allUrls[0] : null;
    source = source ?? 'other';
  }
  const lines = raw
    .replace(URL_RE, ' ')
    .split(/\n|\r/)
    .map((l) => l.replace(/^\s*\[(네이버\s*지도|카카오맵|카카오 맵|Naver Map|KakaoMap)\]\s*/i, '').trim())
    .filter((l) => l && !/^(네이버\s*지도|카카오맵|지도에서 보기|길찾기)$/.test(l));
  const isAddr = (l: string) => /(시|도|군|구)\s/.test(l) && /(로|길|동|읍|면|리)\s*\d|(로|길)\s|\d+-?\d*$/.test(l);
  const address = lines.find(isAddr) ?? '';
  const name = (lines.find((l) => l !== address && l.length <= 40 && !/^\d/.test(l)) ?? '').replace(/\s{2,}/g, ' ');
  return { name, address, area: address ? areaOf(address) : '', mapUrl, kakaoId, source };
}

/** 이름이 얼마나 비슷한지 (0~1): 공유 글의 상호와 공공데이터 상호를 맞출 때 쓴다 */
export function nameScore(a: string, b: string): number {
  const n = (s: string) => s.replace(/\s|\(주\)|주식회사|점$/g, '').toLowerCase();
  const x = n(a);
  const y = n(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.includes(y) || y.includes(x)) return 0.8;
  const grams = (s: string) => new Set(Array.from({ length: Math.max(1, s.length - 1) }, (_, i) => s.slice(i, i + 2)));
  const gx = grams(x);
  const gy = grams(y);
  let hit = 0;
  gx.forEach((g) => gy.has(g) && hit++);
  return (2 * hit) / (gx.size + gy.size);
}
