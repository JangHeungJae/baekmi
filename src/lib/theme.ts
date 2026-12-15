/** 밝은 단일 테마: 흰 바탕, 해바라기 노랑 하나, 파스텔 보조색 */
export const T = {
  bg: '#ffffff',
  ink: '#1c1c21',
  sub: '#45474d',
  mute: '#8b8d94',
  plane: '#f5f6f8',
  line: '#eceef2',
  soft: '#d9dbe0',
  sun: '#ffcf33',
  sunSoft: '#fff6d6',
  sunDeep: '#8a6a00',
  heart: '#e5533c',
  warn: '#e5533c',
  onInk: '#ffffff',
};
export type Theme = typeof T;
export const useTheme = () => T;
export const R = { sm: 10, md: 14, lg: 18, xl: 22 };
