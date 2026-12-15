/**
 * [백미] src/lib/api/supabase.ts
 * 실서버(Supabase) API. 로그인, 백미 기록·사진, 순위 저장, 반응·댓글, 신고·차단, 공유 코드, 탈퇴를 서버와 주고받는다.
 */
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeThumb } from '@/lib/photos';
import { storagePaths } from '@/lib/photoUrl';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { AppState, Platform } from 'react-native';
import { isExampleBoard } from '../constants';
import { areaOf } from '../parse';
import type { BoardSummary, Comment, Grade, Item, ItemDraft, PlaceHit, Reaction, Want } from '../types';
import type { Api, Provider } from './types';

WebBrowser.maybeCompleteAuthSession();

type ItemRow = {
  id: string; user_id: string; grade: Grade; rank: number; name: string; area: string; cat: string; menu: string; review: string;
  photos: string[] | null; place_id: number | null; kakao_id: string | null; map_url: string | null; created_at: string;
};
const toItem = (r: ItemRow): Item => ({
  id: r.id, userId: r.user_id, grade: r.grade, rank: r.rank, name: r.name, area: r.area ?? '', cat: r.cat ?? '', menu: r.menu ?? '',
  review: r.review ?? '', photos: r.photos ?? [], placeId: r.place_id, kakaoId: r.kakao_id, mapUrl: r.map_url, createdAt: r.created_at,
});
const ITEM_COLS = 'id,user_id,grade,rank,name,area,cat,menu,review,photos,place_id,kakao_id,map_url,created_at';

function fail(e: { message?: string } | null, fallback = '서버와 통신하지 못했어요.'): never {
  throw new Error(e?.message === 'board_full' ? '백미판이 가득 찼어요.' : fallback);
}

/** 닉네임 중복 안내 (데모 모드와 같은 문구) */
export const NICK_TAKEN = '이미 다른 분이 쓰는 닉네임이에요. 다른 닉네임으로 정해 주세요.';
/** 닉네임 중복(유일 인덱스 profiles_nick_unique 위반)인지 */
const isNickTaken = (e: { code?: string; message?: string } | null) => e?.code === '23505' && (e.message ?? '').includes('profiles_nick_unique');

/** 서버가 멈췄거나 연결이 안 될 때 이용자에게 보여 줄 안내 (한 곳에서만 고친다) */
export const SERVER_RESTING = '지금 서버가 잠시 쉬고 있어요. 잠시 후 다시 시도해 주세요.';

/** 카카오 로그인 실패 안내 (확정 문구) */
const KAKAO_FAIL = '카카오 로그인을 마치지 못했어요. 잠시 후 다시 시도하시거나 이메일로 시작해 주세요.';

/** 연결 실패(0), 5xx, 540(멈춘 프로젝트)은 모두 '서버가 쉬는 중'으로 본다 */
const isServerDown = (status?: number) => status === 0 || (status !== undefined && status >= 500);

/**
 * 서버 상태를 가볍게 확인한다. 공개 anon 키만 붙이고 이용자 정보는 담지 않는다.
 * 'ok' 정상 / 'down' 멈춤(연결 실패, 5xx, 540) / 'unclear' 애매함(시간 초과, 그 밖의 응답)
 */
async function checkServer(url: string, anonKey: string, timeoutMs = 3000): Promise<'ok' | 'down' | 'unclear'> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/health`, { method: 'GET', headers: { apikey: anonKey }, signal: ctrl.signal });
    if (res.ok) return 'ok';
    return isServerDown(res.status) ? 'down' : 'unclear';
  } catch {
    // 시간 초과는 느린 망일 수도 있어 애매함으로, 그 밖의 연결 실패는 멈춤으로 본다
    return ctrl.signal.aborted ? 'unclear' : 'down';
  } finally {
    clearTimeout(timer);
  }
}

/** Supabase 인증 오류를 쉬운 우리말로 */
function authFail(e: { message?: string; code?: string; status?: number; name?: string } | null, fallback = '잠시 후 다시 시도해 주세요.'): never {
  if (e?.name === 'AuthRetryableFetchError' || isServerDown(e?.status)) throw new Error(SERVER_RESTING);
  const m = `${e?.code ?? ''} ${e?.message ?? ''}`.toLowerCase();
  if (m.includes('invalid_credentials') || m.includes('invalid login')) throw new Error('이메일 또는 비밀번호가 맞지 않아요.');
  if (m.includes('email_not_confirmed') || m.includes('not confirmed')) throw new Error('NOT_CONFIRMED');
  if (m.includes('user_already_exists') || m.includes('already registered')) throw new Error('이미 가입된 이메일이에요. 로그인해 주세요.');
  if (m.includes('weak_password') || m.includes('password should')) throw new Error('비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요.');
  if (m.includes('otp_expired') || m.includes('expired') || m.includes('invalid otp') || m.includes('token has')) throw new Error('인증 숫자가 맞지 않거나 시간이 지났어요. 메일을 다시 받아 주세요.');
  if (m.includes('rate') || m.includes('security purposes') || e?.status === 429) throw new Error('요청이 너무 잦아요. 1분쯤 뒤에 다시 해 주세요.');
  if (m.includes('email_address_invalid') || m.includes('invalid format') || m.includes('unable to validate email')) throw new Error('이메일 주소를 다시 확인해 주세요.');
  if (m.includes('same_password')) throw new Error('예전과 다른 비밀번호로 정해 주세요.');
  if (m.includes('not authorized')) {
    // 운영자 확인 방법은 SETUP.md 4-1(메일 설정). 화면에는 쉬운 안내만, 원인은 개발자 기록으로
    console.warn('[인증 오류]', e?.code, e?.message, '메일을 보낼 수 없어요. 운영자 메일 설정(SMTP)을 확인해 주세요.');
    throw new Error('지금은 메일을 보낼 수 없어요. 잠시 후 다시 시도해 주세요.');
  }
  console.warn('[인증 오류]', e?.code, e?.message);
  throw new Error(fallback);
}

export function createSupabaseApi(url: string, anonKey: string): Api {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce' },
  });
  let session: Session | null = null;
  const listeners = new Set<(uid: string | null) => void>();
  const emit = () => listeners.forEach((l) => l(session?.user.id ?? null));

  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (s) => (s === 'active' ? sb.auth.startAutoRefresh() : sb.auth.stopAutoRefresh()));
  }
  sb.auth.onAuthStateChange((_e, s) => {
    session = s;
    emit();
  });

  // 카카오 로그인에서 돌아온 주소(baekmi://auth/callback?code=...)로 로그인을 마친다.
  // 브라우저 결과와 앱 화면(auth/callback) 양쪽에서 불릴 수 있어 같은 code는 한 번만 처리한다.
  const usedCodes = new Set<string>();
  async function completeOAuth(url: string) {
    const u = new URL(url);
    const params = new URLSearchParams(u.search);
    new URLSearchParams(u.hash.replace(/^#/, '')).forEach((v, k) => params.set(k, v));
    const desc = params.get('error_description') || params.get('error');
    if (desc) {
      if (/email/i.test(desc)) {
        console.warn('[인증 오류]', desc, '운영자: Supabase Kakao 설정의 "Allow users without an email"을 켜 주세요');
        throw new Error(KAKAO_FAIL);
      }
      if (/access_denied|cancel/i.test(desc)) return;
      console.warn('[인증 오류]', desc);
      throw new Error(KAKAO_FAIL);
    }
    const code = params.get('code');
    if (code) {
      if (usedCodes.has(code) || session) return;
      usedCodes.add(code);
      const { error: ex } = await sb.auth.exchangeCodeForSession(code);
      if (ex && !session) {
        // 서버가 멈춘 경우만 따로 안내하고, 그 밖의 실패는 카카오 확정 문구로 (원인은 개발자 기록으로)
        if (ex.name === 'AuthRetryableFetchError' || isServerDown(ex.status)) throw new Error(SERVER_RESTING);
        console.warn('[인증 오류]', ex.code, ex.message);
        throw new Error(KAKAO_FAIL);
      }
    } else if (params.get('access_token') && params.get('refresh_token')) {
      await sb.auth.setSession({ access_token: params.get('access_token')!, refresh_token: params.get('refresh_token')! });
    }
  }
  async function photosOf(id: string): Promise<string[]> {
    const { data } = await sb.from('items').select('photos').eq('id', id).maybeSingle();
    return ((data as { photos?: string[] } | null)?.photos ?? []) as string[];
  }
  // anyOwner: 관리자가 다른 사람 백미를 고칠 때도 빠진 사진을 지운다 (권한은 저장소 정책이 따져 막는다)
  async function removeFiles(urls: string[], anyOwner = false) {
    const paths = urls.flatMap(storagePaths).filter((p) => anyOwner || p.startsWith(`${session?.user.id}/`));
    if (paths.length) await sb.storage.from('photos').remove(paths).catch(() => {});
  }
  const me = () => {
    const id = session?.user.id;
    if (!id) throw new Error('로그인이 필요해요.');
    return id;
  };

  return {
    mode: 'supabase',
    userId: () => session?.user.id ?? null,
    onAuth(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async init() {
      const { data } = await sb.auth.getSession();
      session = data.session;
      emit();
    },

    async signIn(provider: Provider) {
      // 브라우저를 열기 전에 서버가 깨어 있는지 먼저 본다. 확실히 멈췄을 때만 막고, 애매하면 원래대로 진행한다.
      if ((await checkServer(url, anonKey)) === 'down') throw new Error(SERVER_RESTING);
      const redirectTo = Linking.createURL('auth/callback');
      const { data, error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
      if (error || !data?.url) fail(error, '로그인을 시작하지 못했어요.');
      const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (res.type !== 'success') return; // 사용자가 닫았거나, 앱 쪽 auth/callback 화면이 이어서 처리
      await completeOAuth(res.url);
    },
    async completeOAuth(url: string) {
      await completeOAuth(url);
    },
    async emailSignUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email: email.trim().toLowerCase(), password });
      if (error) authFail(error, '가입하지 못했어요.');
      // 이미 가입된 이메일이면 Supabase는 오류 대신 빈 사용자를 돌려준다(가입 여부 노출 방지)
      if (data.user && (data.user.identities?.length ?? 0) === 0) throw new Error('이미 가입된 이메일이에요. 로그인해 주세요.');
      return data.session ? 'done' : 'verify';
    },
    async emailSignIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) authFail(error, '로그인하지 못했어요.');
    },
    async emailVerify(email, code, purpose) {
      const e = email.trim().toLowerCase();
      const token = code.replace(/\D/g, '');
      if (purpose === 'recovery') {
        const { error } = await sb.auth.verifyOtp({ email: e, token, type: 'recovery' });
        if (error) authFail(error, '인증하지 못했어요.');
        return;
      }
      // 가입 인증 숫자는 'email' 형식으로 확인하는 것이 Supabase 권장 방식('signup'은 예전 방식) — 실패하면 예전 방식으로 한 번 더
      const first = await sb.auth.verifyOtp({ email: e, token, type: 'email' });
      if (!first.error) return;
      const second = await sb.auth.verifyOtp({ email: e, token, type: 'signup' });
      if (second.error) authFail(first.error, '인증하지 못했어요.');
    },
    async emailResend(email, purpose) {
      const e = email.trim().toLowerCase();
      const { error } = purpose === 'signup' ? await sb.auth.resend({ type: 'signup', email: e }) : await sb.auth.resetPasswordForEmail(e);
      if (error) authFail(error, '메일을 다시 보내지 못했어요.');
    },
    async emailResetStart(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase());
      if (error) authFail(error, '메일을 보내지 못했어요.');
    },
    async setPassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) authFail(error, '비밀번호를 바꾸지 못했어요.');
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async deleteAccount() {
      const { error } = await sb.functions.invoke('delete-account', { method: 'POST' });
      if (error) fail(error, '탈퇴 처리에 실패했어요. 잠시 후 다시 시도해 주세요.');
      await sb.auth.signOut();
    },

    async getProfile(uid) {
      const { data, error } = await sb.from('profiles').select('id,nick,intro,visibility,allow_comments').eq('id', uid).maybeSingle();
      if (error) fail(error);
      return data ? { id: data.id, nick: data.nick, intro: data.intro, visibility: data.visibility, allowComments: data.allow_comments } : null;
    },
    async saveProfile(p) {
      const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (p.nick !== undefined) row.nick = p.nick;
      if (p.intro !== undefined) row.intro = p.intro;
      if (p.visibility !== undefined) row.visibility = p.visibility;
      if (p.allowComments !== undefined) row.allow_comments = p.allowComments;
      const { data, error } = await sb.from('profiles').update(row).eq('id', me()).select('id');
      if (isNickTaken(error)) throw new Error(NICK_TAKEN);
      if (error) fail(error, '저장하지 못했어요.');
      // 프로필 줄이 없으면(드문 경우) 새로 만든다
      if (!data?.length) {
        const { error: insErr } = await sb.from('profiles').insert({ id: me(), ...row });
        if (isNickTaken(insErr)) throw new Error(NICK_TAKEN);
        if (insErr) fail(insErr, '저장하지 못했어요.');
      }
    },

    async listItems(uid) {
      const { data, error } = await sb.from('items').select(ITEM_COLS).eq('user_id', uid).order('rank').limit(100);
      if (error) fail(error);
      return (data as ItemRow[]).map(toItem);
    },
    async getItem(id) {
      const { data, error } = await sb.from('items').select(ITEM_COLS).eq('id', id).maybeSingle();
      if (error) fail(error);
      return data ? toItem(data as ItemRow) : null;
    },
    async placeItem(d: ItemDraft, grade, pos, id) {
      const before = id ? await photosOf(id) : [];
      const { data, error } = await sb.rpc('place_item', {
        p_id: id ?? null, p_grade: grade, p_pos: pos, p_name: d.name, p_area: d.area, p_cat: d.cat, p_menu: d.menu, p_review: d.review,
        p_photos: d.photos, p_place_id: d.placeId, p_kakao_id: d.kakaoId, p_map_url: d.mapUrl,
      });
      if (error) fail(error, '저장하지 못했어요.');
      const res = data as { id: string; dropped: ItemRow | null };
      const dropped = res.dropped ? toItem(res.dropped) : null;
      // 100칸에서 밀려난 곳의 사진, 다시 평가하며 뺀 사진은 저장소에서도 지운다 (찜에는 이름만 남음)
      void removeFiles([...(dropped?.photos ?? []), ...before.filter((u) => !d.photos.includes(u))]);
      return { id: res.id, dropped };
    },
    async updateItem(id, p) {
      const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
      const map: Record<string, string> = { name: 'name', area: 'area', cat: 'cat', menu: 'menu', review: 'review', photos: 'photos', placeId: 'place_id', kakaoId: 'kakao_id', mapUrl: 'map_url' };
      for (const [k, v] of Object.entries(p)) if (map[k]) row[map[k]] = v;
      me();
      const before = p.photos ? await photosOf(id) : [];
      // 내 백미는 누구나, 다른 사람 백미는 관리자만 고칠 수 있다 (서버 정책 items_update / items_update_admin)
      const { data, error } = await sb.from('items').update(row).eq('id', id).select('id');
      if (error) fail(error, '저장하지 못했어요.');
      if (!data?.length) throw new Error('이 백미를 고칠 권한이 없어요.');
      if (p.photos) void removeFiles(before.filter((u) => !p.photos!.includes(u)), true);
    },
    async isAdmin() {
      if (!session) return false;
      const { data, error } = await sb.rpc('is_admin');
      return !error && data === true;
    },
    async openBoard(userId, code) {
      const { data, error } = await sb.rpc('open_board', { p_owner: userId, p_code: code });
      return !error && data === true;
    },
    async myShareCode() {
      const { data, error } = await sb.rpc('my_share_code');
      return error ? null : ((data as string | null) ?? null);
    },
    async reorderItems(ids) {
      const { error } = await sb.rpc('reorder_items', { p_ids: ids });
      if (error) fail(error, '순위를 저장하지 못했어요.');
    },
    async deleteItem(id) {
      const before = await photosOf(id);
      const { error } = await sb.from('items').delete().eq('id', id).eq('user_id', me());
      if (error) fail(error, '지우지 못했어요.');
      void removeFiles(before);
    },
    async uploadPhoto(localUri) {
      const base = `${me()}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const bytes = async (u: string) => (await fetch(u)).arrayBuffer();
      // 한 번 올린 사진은 바뀌지 않으므로 1년 캐시: 휴대폰·CDN이 다시 받지 않아 전송량이 줄어든다
      const opt = { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' };
      const thumb = await makeThumb(localUri).catch(() => localUri);
      const [a, b] = await Promise.all([
        sb.storage.from('photos').upload(`${base}.jpg`, await bytes(localUri), opt),
        sb.storage.from('photos').upload(`${base}_t.jpg`, await bytes(thumb), opt),
      ]);
      if (a.error) {
        void sb.storage.from('photos').remove([`${base}_t.jpg`]);
        fail(a.error, '사진을 올리지 못했어요.');
      }
      if (b.error) console.warn('미리보기 사진 업로드 실패 — 원본으로 대신 표시', b.error.message);
      return sb.storage.from('photos').getPublicUrl(`${base}.jpg`).data.publicUrl;
    },

    async listBoards() {
      const { data, error } = await sb.rpc('list_public_boards', { lim: 30 });
      if (error) fail(error);
      const rows = (data ?? []) as { user_id: string; nick: string; intro: string; item_count: number; likes: number }[];
      if (!rows.length) return [];
      // 홈·둘러보기 추천에서 접속할 때마다 다른 식당을 보여 주도록 후보를 받아 둔다.
      // 보통 백미판은 순위 위쪽 20곳, 미리 채운 백미판(순서가 지역순)은 100곳 전부에서 고른다.
      const ids = rows.map((r) => r.user_id);
      const normal = ids.filter((x) => !isExampleBoard(x));
      const examples = ids.filter(isExampleBoard);
      const [a, b] = await Promise.all([
        normal.length ? sb.from('items').select(ITEM_COLS).in('user_id', normal).lt('rank', 20).order('rank') : Promise.resolve({ data: [] }),
        examples.length ? sb.from('items').select(ITEM_COLS).in('user_id', examples).order('rank').limit(examples.length * 100) : Promise.resolve({ data: [] }),
      ]);
      const byUser: Record<string, Item[]> = {};
      [...((a.data ?? []) as ItemRow[]), ...((b.data ?? []) as ItemRow[])].forEach((r) => (byUser[r.user_id] ??= []).push(toItem(r)));
      return rows.map<BoardSummary>((r) => {
        const pool = byUser[r.user_id] ?? [];
        return { userId: r.user_id, nick: r.nick, intro: r.intro, count: r.item_count, likes: r.likes, top: pool.slice(0, 4), pool };
      });
    },
    async reactions(ids) {
      const out: Record<string, Reaction> = {};
      ids.forEach((i) => (out[i] = { like: 0, been: 0, mineLike: false, mineBeen: false, comments: 0 }));
      if (!ids.length) return out;
      const uid = session?.user.id;
      const [{ data: rs }, { data: cs }] = await Promise.all([
        sb.from('reactions').select('item_id,kind,user_id').in('item_id', ids),
        sb.from('comments').select('item_id').in('item_id', ids),
      ]);
      (rs ?? []).forEach((r: { item_id: string; kind: string; user_id: string }) => {
        const o = out[r.item_id];
        if (!o) return;
        if (r.kind === 'like') {
          o.like++;
          if (r.user_id === uid) o.mineLike = true;
        } else {
          o.been++;
          if (r.user_id === uid) o.mineBeen = true;
        }
      });
      (cs ?? []).forEach((c: { item_id: string }) => out[c.item_id] && out[c.item_id].comments++);
      return out;
    },
    async toggleReaction(itemId, kind) {
      const uid = me();
      const { data } = await sb.from('reactions').select('item_id').eq('user_id', uid).eq('item_id', itemId).eq('kind', kind).maybeSingle();
      const { error } = data
        ? await sb.from('reactions').delete().eq('user_id', uid).eq('item_id', itemId).eq('kind', kind)
        : await sb.from('reactions').insert({ user_id: uid, item_id: itemId, kind });
      if (error) fail(error);
    },
    async comments(itemId) {
      const { data, error } = await sb.from('comments').select('id,item_id,author_id,body,created_at,profiles(nick)').eq('item_id', itemId).order('created_at').limit(200);
      if (error) fail(error);
      return (data ?? []).map((c: Record<string, unknown>) => ({
        id: c.id as string, itemId: c.item_id as string, authorId: c.author_id as string, body: c.body as string, createdAt: c.created_at as string,
        authorNick: ((c.profiles as { nick?: string } | null)?.nick || '백미 사용자') as string,
      })) as Comment[];
    },
    async addComment(itemId, body) {
      const { error } = await sb.from('comments').insert({ item_id: itemId, author_id: me(), body });
      if (error) fail(error, '댓글을 남기지 못했어요.');
    },
    async deleteComment(id) {
      const { error } = await sb.from('comments').delete().eq('id', id);
      if (error) fail(error, '댓글을 지우지 못했어요.');
    },
    async report(type, id, reason) {
      const { error } = await sb.from('reports').insert({ reporter_id: me(), target_type: type, target_id: id, reason });
      if (error) fail(error, '신고를 보내지 못했어요.');
    },
    async blocks() {
      const { data } = await sb.from('blocks').select('blocked_id').eq('blocker_id', me());
      return (data ?? []).map((b: { blocked_id: string }) => b.blocked_id);
    },
    async block(uid) {
      const { error } = await sb.from('blocks').insert({ blocker_id: me(), blocked_id: uid });
      if (error) fail(error, '차단하지 못했어요.');
    },
    async unblock(uid) {
      await sb.from('blocks').delete().eq('blocker_id', me()).eq('blocked_id', uid);
    },

    async wants() {
      const { data, error } = await sb.from('wants').select('id,name,area,from_text,created_at').eq('user_id', me()).order('created_at', { ascending: false });
      if (error) fail(error);
      return (data ?? []).map((w: Record<string, string>) => ({ id: w.id, name: w.name, area: w.area, from: w.from_text, createdAt: w.created_at })) as Want[];
    },
    async addWant(w) {
      const { error } = await sb.from('wants').insert({ user_id: me(), name: w.name.slice(0, 40), area: w.area.slice(0, 20), from_text: w.from.slice(0, 60) });
      if (error) fail(error, '찜하지 못했어요.');
    },
    async removeWant(id) {
      await sb.from('wants').delete().eq('id', id).eq('user_id', me());
    },

    async searchPublicPlaces(q) {
      if (!q.trim()) return [];
      const { data, error } = await sb.rpc('search_places', { q, lim: 15 });
      if (error) return [];
      return (data ?? []).map((p: Record<string, string | number>) => {
        const address = String(p.road_addr || p.jibun_addr || '');
        return { source: 'public', key: `p${p.id}`, name: String(p.name), address, area: String(p.dong || '') || areaOf(address), kind: String(p.biz_type || p.kind || ''), placeId: Number(p.id), kakaoId: null, kakaoUrl: null } as PlaceHit;
      });
    },
    async searchKakao(q) {
      if (!q.trim()) return [];
      const { data, error } = await sb.functions.invoke('kakao-search', { body: { query: q } });
      if (error) return [];
      return ((data?.documents ?? []) as Record<string, string>[]).map((d) => {
        const address = d.road_address_name || d.address_name || '';
        return { source: 'kakao', key: `k${d.id}`, name: d.place_name, address, area: areaOf(d.address_name || address), kind: (d.category_name || '').split(' > ').pop() || '', placeId: null, kakaoId: d.id, kakaoUrl: d.place_url?.replace(/^http:/, 'https:') ?? null } as PlaceHit;
      });
    },
  };
}
