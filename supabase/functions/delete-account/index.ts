// 회원 탈퇴: 사진 파일을 지우고 계정을 삭제한다.
// 계정이 지워지면 프로필·백미·댓글·반응·찜이 연결 규칙(on delete cascade)으로 함께 지워진다.
// 배포: supabase functions deploy delete-account
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  const auth = req.headers.get('Authorization') ?? '';
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const asUser = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: who, error } = await asUser.auth.getUser();
  if (error || !who.user) return Response.json({ error: 'not_authenticated' }, { status: 401 });
  const uid = who.user.id;

  const admin = createClient(url, service);
  // 사진 파일 지우기 (photos/<uid>/...)
  for (;;) {
    const { data: files } = await admin.storage.from('photos').list(uid, { limit: 100 });
    if (!files || files.length === 0) break;
    await admin.storage.from('photos').remove(files.map((f) => `${uid}/${f.name}`));
    if (files.length < 100) break;
  }
  const { error: delErr } = await admin.auth.admin.deleteUser(uid);
  if (delErr) return Response.json({ error: 'delete_failed' }, { status: 500 });
  return Response.json({ ok: true });
});
