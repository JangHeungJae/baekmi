/**
 * [백미] src/lib/backup.ts
 * "내 기록 보관": 내 백미 기록과 사진을 ZIP 파일 하나로 묶어 내보낸다.
 */
import { zipSync, strToU8, type Zippable } from 'fflate';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { api } from '@/lib/api';
import type { Item } from '@/lib/types';

export type BackupResult = {
  /** 담은 기록 수 */
  items: number;
  /** 담은 사진 수 */
  photos: number;
  /** 담지 못한 사진 수 */
  skipped: number;
  /** 저장·공유 창을 열었는지 */
  shared: boolean;
};

/** 화면에 그대로 보여 줘도 되는 한글 안내용 오류 */
export class BackupError extends Error {}

const GRADE_LABEL: Record<Item['grade'], string> = { baek: '백미', jin: '진미', il: '일미' };

/** 파일 이름으로 못 쓰는 글자를 지운다 */
const safe = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().slice(0, 30) || '이름없음';

const extOf = (uri: string) => {
  const m = /\.(jpe?g|png|webp|gif|heic)(?:\?|#|$)/i.exec(uri);
  return m ? m[1].toLowerCase() : 'jpg';
};

/** 사진 한 장을 읽는다. 서버 모드는 공개 주소(내려받기), 체험 모드는 기기 안 파일 주소(바로 읽기) */
async function readPhoto(uri: string, tmp: Directory, n: number): Promise<Uint8Array> {
  if (/^https?:\/\//i.test(uri)) {
    const dest = new File(tmp, `p${n}.${extOf(uri)}`);
    try {
      const got = await File.downloadFileAsync(uri, dest, { idempotent: true });
      return await got.bytes();
    } finally {
      try {
        if (dest.exists) dest.delete();
      } catch {}
    }
  }
  return await new File(uri).bytes();
}

/** 내 기록(글+사진)을 .zip 하나로 묶어 저장·공유 창을 연다. 찜 목록·이메일·내부 ID는 담지 않는다 */
export async function backupToZip(): Promise<BackupResult> {
  const uid = api.userId();
  if (!uid) throw new BackupError('로그인한 뒤에 저장할 수 있어요.');
  const items = await api.listItems(uid);
  if (items.length === 0) throw new BackupError('아직 저장할 기록이 없어요.');

  const tmp = new Directory(Paths.cache, 'backup-tmp');
  tmp.create({ intermediates: true, idempotent: true });

  const files: Zippable = {};
  const records: Record<string, unknown>[] = [];
  const lines: string[] = [];
  let photos = 0;
  let skipped = 0;
  let n = 0;

  for (const it of items) {
    const base = `${String(it.rank + 1).padStart(3, '0')}_${safe(it.name)}`;
    const photoNames: string[] = [];
    for (const uri of it.photos) {
      n += 1;
      try {
        const bytes = await readPhoto(uri, tmp, n);
        const name = `${base}_${photoNames.length + 1}.${extOf(uri)}`;
        files[`사진/${name}`] = [bytes, { level: 0 }]; // 사진은 이미 줄어 있어 그대로 담는다
        photoNames.push(name);
        photos += 1;
      } catch {
        skipped += 1;
      }
    }
    records.push({
      이름: it.name,
      동네: it.area,
      종류: it.cat,
      메뉴: it.menu,
      후기: it.review,
      등급: GRADE_LABEL[it.grade] ?? it.grade,
      순위: it.rank + 1,
      지도링크: it.mapUrl,
      기록한날: it.createdAt,
      사진: photoNames,
    });
    lines.push(
      `${it.rank + 1}. ${it.name} (${GRADE_LABEL[it.grade] ?? it.grade})`,
      `   동네: ${it.area}  종류: ${it.cat}  메뉴: ${it.menu}`,
      `   후기: ${it.review}`,
      ...(it.mapUrl ? [`   지도: ${it.mapUrl}`] : []),
      `   기록한 날: ${it.createdAt}`,
      '',
    );
  }

  files['기록.json'] = strToU8(JSON.stringify(records, null, 2));
  files['기록.txt'] = strToU8(`나만의 백 곳\n\n${lines.join('\n')}`);

  const stamp = new Date().toISOString().slice(0, 10);
  const out = new File(Paths.cache, `백미-내기록-${stamp}.zip`);
  try {
    out.create({ overwrite: true });
    await out.write(zipSync(files));
  } finally {
    try {
      tmp.delete();
    } catch {}
  }

  const can = await Sharing.isAvailableAsync();
  if (can) {
    await Sharing.shareAsync(out.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: '내 기록 저장하기' });
  }
  return { items: items.length, photos, skipped, shared: can };
}
