/** 다른 앱에서 공유로 들어오면 공유 처리 화면으로, 백미판 링크(baekmi://board/<id>)는 그대로 연다 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (new URL(path).hostname === 'expo-sharing') return '/handle-share';
    return path;
  } catch {
    return path.startsWith('/') ? path : '/';
  }
}
