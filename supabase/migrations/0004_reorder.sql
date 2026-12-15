-- 내 백미 순위 직접 바꾸기
-- 앱의 '순위 바꾸기'에서 정한 순서(1위부터 id 목록)대로 rank를 다시 매긴다.
-- 본인 항목만 바뀌고(auth.uid()), 목록에 빠진 항목이 있어도 마지막에 0부터 빈틈없이 다시 번호를 매긴다.
create or replace function public.reorder_items(p_ids uuid[])
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update items i set rank = t.ord - 1, updated_at = now()
  from unnest(p_ids) with ordinality as t(id, ord)
  where i.id = t.id and i.user_id = auth.uid();

  update items i set rank = t.ord - 1
  from (select id, row_number() over (order by rank, created_at) as ord from items where user_id = auth.uid()) t
  where i.id = t.id;
end;
$$;

revoke all on function public.reorder_items(uuid[]) from public, anon;
grant execute on function public.reorder_items(uuid[]) to authenticated;
