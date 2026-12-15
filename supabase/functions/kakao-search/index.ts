// 카카오 로컬 '키워드로 장소 검색' 중계 함수
// 앱 안에 카카오 키를 넣지 않기 위해 서버에서 대신 호출한다.
// 응답은 그대로 돌려줄 뿐 저장하지 않는다 (카카오 이용정책: 실시간 호출만 허용).
// 배포: supabase functions deploy kakao-search
// 비밀값: supabase secrets set KAKAO_REST_KEY=xxxx

import { createClient } from 'npm:@supabase/supabase-js@2';

const KEY = Deno.env.get('KAKAO_REST_KEY') ?? '';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  if (!KEY) return Response.json({ error: 'kakao_key_missing' }, { status: 500 });
  // 로그인한 사람만: 앱에 들어 있는 공개 키만으로는 못 쓰게 해 카카오 무료 사용량을 지킨다
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: who } = await sb.auth.getUser();
  if (!who?.user || who.user.is_anonymous) return Response.json({ error: 'not_authenticated' }, { status: 401 });
  let query = '';
  try {
    const body = await req.json();
    query = String(body?.query ?? '').trim().slice(0, 60);
  } catch {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }
  if (!query) return Response.json({ documents: [] });

  const url = `https://dapi.kakao.com/v2/local/search/keyword.json?size=15&query=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Authorization: `KakaoAK ${KEY}` } });
  if (res.status === 429) return Response.json({ error: 'quota' }, { status: 429 });
  if (!res.ok) return Response.json({ error: 'kakao_failed' }, { status: 502 });
  const json = await res.json();
  const documents = (json.documents ?? []).map((d: Record<string, string>) => ({
    id: d.id,
    place_name: d.place_name,
    category_name: d.category_name,
    address_name: d.address_name,
    road_address_name: d.road_address_name,
    place_url: d.place_url,
  }));
  return Response.json({ documents });
});
