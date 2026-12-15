/**
 * [백미] src/lib/api/index.ts
 * 서버 주소와 키가 있으면 실서버(Supabase) API, 없으면 체험 모드 API를 고른다.
 */
import { createDemoApi } from './demo';
import { createSupabaseApi } from './supabase';
import type { Api } from './types';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const ANON = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Supabase 주소와 공개 키가 설정돼 있으면 실제 서버, 없으면 체험 모드 */
export const api: Api = URL && ANON ? createSupabaseApi(URL, ANON) : createDemoApi();
export type { Api, Provider } from './types';
