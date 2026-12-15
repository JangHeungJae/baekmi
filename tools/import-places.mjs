#!/usr/bin/env node
/**
 * 공공데이터포털 '전국일반음식점표준데이터'(및 휴게음식점·제과점영업) CSV를 Supabase places 테이블에 넣는다.
 *
 * 사용법:
 *   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... \
 *   node tools/import-places.mjs ./일반음식점.csv [--sido 인천] [--dry]
 *
 * - CP949/UTF-8 자동 판별, 열 이름은 자동으로 찾는다(파일마다 조금씩 다름).
 * - '영업/정상' 상태만 넣고, 좌표(EPSG:5174, 중부원점 TM)를 위경도로 바꾼다.
 * - 같은 파일을 다시 넣어도 src_key(자치단체코드+관리번호)로 덮어쓰므로 중복되지 않는다.
 * - service_role 키는 관리자 키예요. 내 컴퓨터에서만 쓰고 앱이나 깃허브에 절대 넣지 마세요.
 */
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import iconv from 'iconv-lite';
import proj4 from 'proj4';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const sidoFilter = args.includes('--sido') ? args[args.indexOf('--sido') + 1] : null;
const dry = args.includes('--dry');
if (!file) {
  console.error('CSV 파일 경로를 넣어 주세요. 예) node tools/import-places.mjs ./일반음식점.csv --sido 인천');
  process.exit(1);
}
const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!dry && (!URL_ || !KEY)) {
  console.error('SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 환경변수를 넣어 주세요. (확인만 하려면 --dry)');
  process.exit(1);
}

// ── 1. 읽기 (인코딩 자동 판별)
const buf = readFileSync(file);
let text = buf.toString('utf8');
if (text.includes('�') || !/[가-힣]/.test(text.slice(0, 5000))) text = iconv.decode(buf, 'cp949');
text = text.replace(/^﻿/, '');
const rows = parse(text, { columns: true, skip_empty_lines: true, relax_column_count: true, relax_quotes: true });
if (!rows.length) {
  console.error('읽은 줄이 없어요. 파일을 확인해 주세요.');
  process.exit(1);
}

// ── 2. 열 이름 찾기
const cols = Object.keys(rows[0]);
const find = (...cands) => cols.find((c) => cands.some((k) => c.replace(/\s/g, '').includes(k)));
const C = {
  name: find('사업장명'),
  status: find('영업상태명', '상세영업상태명'),
  road: find('도로명전체주소', '소재지도로명주소', '도로명주소'),
  jibun: find('소재지전체주소', '소재지지번주소', '지번주소'),
  x: find('좌표정보(x)', '좌표정보x', '좌표정보(X)', 'X좌표'),
  y: find('좌표정보(y)', '좌표정보y', '좌표정보(Y)', 'Y좌표'),
  biz: find('업태구분명', '위생업태명'),
  gov: find('개방자치단체코드', '개방자치단체'),
  no: find('관리번호'),
  kind: find('개방서비스명'),
};
for (const k of ['name', 'status', 'no']) {
  if (!C[k]) {
    console.error(`필수 열(${k})을 찾지 못했어요. 열 목록:`, cols.join(', '));
    process.exit(1);
  }
}

// ── 3. 좌표 변환 (EPSG:5174 → WGS84)
proj4.defs('EPSG:5174', '+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +no_defs +towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43');
const toLL = (x, y) => {
  const fx = parseFloat(x);
  const fy = parseFloat(y);
  if (!isFinite(fx) || !isFinite(fy) || fx === 0) return [null, null];
  const [lng, lat] = proj4('EPSG:5174', 'WGS84', [fx, fy]);
  if (lat < 32 || lat > 39.5 || lng < 124 || lng > 132) return [null, null];
  return [Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6];
};

const kindOf = (r) => {
  const s = (C.kind && r[C.kind]) || file;
  if (s.includes('휴게')) return '휴게음식점';
  if (s.includes('제과')) return '제과점';
  return '일반음식점';
};
const splitAddr = (a) => {
  const p = (a || '').trim().split(/\s+/);
  const sido = p[0] || null;
  const sigungu = p[1] ? (p[2] && /[구군]$/.test(p[2]) && /시$/.test(p[1]) ? `${p[1]} ${p[2]}` : p[1]) : null;
  const dongM = (a || '').match(/\(([^,()]*?(?:동|읍|면|가|리))[,)]/) || (a || '').match(/\s([가-힣0-9]+(?:동|읍|면|가))\s/);
  return { sido, sigungu, dong: dongM ? dongM[1] : null };
};

// ── 4. 거르고 바꾸기
const out = [];
let skipped = 0;
for (const r of rows) {
  const st = r[C.status] || '';
  if (!/영업|정상/.test(st) || /폐업|휴업|취소/.test(st)) { skipped++; continue; }
  const name = (r[C.name] || '').trim();
  if (!name) { skipped++; continue; }
  const road = C.road ? (r[C.road] || '').trim() : '';
  const jibun = C.jibun ? (r[C.jibun] || '').trim() : '';
  const addr = road || jibun;
  const { sido, sigungu, dong } = splitAddr(addr);
  if (sidoFilter && !(sido || '').startsWith(sidoFilter)) continue;
  const [lat, lng] = C.x && C.y ? toLL(r[C.x], r[C.y]) : [null, null];
  out.push({
    src_key: `${(C.gov && r[C.gov]) || ''}-${r[C.no]}`,
    name: name.slice(0, 100),
    kind: kindOf(r),
    biz_type: C.biz ? (r[C.biz] || '').trim() || null : null,
    road_addr: road || null,
    jibun_addr: jibun || null,
    sido, sigungu, dong, lat, lng,
  });
}
// 같은 키가 파일 안에 두 번 있으면 마지막 것만
const uniq = [...new Map(out.map((o) => [o.src_key, o])).values()];
console.log(`읽음 ${rows.length.toLocaleString()}줄 · 넣을 곳 ${uniq.length.toLocaleString()}곳 · 제외 ${skipped.toLocaleString()}곳${sidoFilter ? ` · 지역: ${sidoFilter}` : ''}`);
if (dry) {
  console.log('미리보기:', uniq.slice(0, 3));
  process.exit(0);
}

// ── 5. 1000개씩 업서트
const BATCH = 1000;
for (let i = 0; i < uniq.length; i += BATCH) {
  const chunk = uniq.slice(i, i + BATCH);
  for (let tries = 0; ; tries++) {
    const res = await fetch(`${URL_}/rest/v1/places?on_conflict=src_key`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(chunk),
    });
    if (res.ok) break;
    const msg = await res.text();
    if (tries >= 2) {
      console.error(`\n${i}번째부터 넣기 실패:`, res.status, msg.slice(0, 300));
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 2000 * (tries + 1)));
  }
  process.stdout.write(`\r${Math.min(i + BATCH, uniq.length).toLocaleString()} / ${uniq.length.toLocaleString()}`);
}
console.log('\n완료!');
