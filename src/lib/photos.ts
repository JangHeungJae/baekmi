/**
 * [백미] src/lib/photos.ts
 * 사진 고르기·찍기와 줄이기. 올리기 전에 원본 1280px·미리보기 480px JPEG로 다시 저장해 용량을 줄인다.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** 사진은 사용자가 직접 고르거나 찍은 것만 쓴다. 긴 변 1280px JPEG로 줄인 임시 파일 주소를 돌려준다. */
async function resize(uri: string, max: number, compress: number): Promise<string> {
  if (Platform.OS === 'web') return uri;
  const ctx = ImageManipulator.manipulate(uri, { maxWidth: max, maxHeight: max } as never);
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress, format: SaveFormat.JPEG });
  return out.uri;
}
/** 원본: 휴대폰 화면에서 충분히 선명한 1280px · 압축 0.75 (보통 150~300KB) */
const shrink = (uri: string) => resize(uri, 1280, 0.75);
/** 미리보기: 목록·카드용 480px · 압축 0.7 (보통 25~50KB) */
export const makeThumb = (uri: string) => resize(uri, 480, 0.7);

export type Picked = { uris: string[]; error?: string };

export async function pickImages(limit: number, how: 'lib' | 'cam'): Promise<Picked> {
  if (limit <= 0) return { uris: [], error: '사진은 한 곳에 6장까지 올릴 수 있어요.' };
  let res: ImagePicker.ImagePickerResult;
  if (how === 'cam') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { uris: [], error: '카메라 권한이 없어요. 휴대폰 설정에서 허용해 주세요.' };
    res = await ImagePicker.launchCameraAsync({ quality: 1 });
  } else {
    res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: limit, quality: 1 });
  }
  if (res.canceled) return { uris: [] };
  const uris: string[] = [];
  let error: string | undefined;
  for (const a of res.assets.slice(0, limit)) {
    try {
      uris.push(await shrink(a.uri));
    } catch {
      error = '일부 사진을 처리하지 못했어요.';
    }
  }
  return { uris, error };
}
