-- 2026-11-29 나그네 마을: 공동 궤 크기를 개인 궤와 같게 — 궤 하나에 25칸, 한 칸에 55개
-- (전에는 27가지 × 가지마다 231개). 이미 들어 있는 것은 그대로 두고, 넣을 때만 막는다. 다시 실행해도 안전.
create or replace function public.ark_frontier_stock(p_slot integer,p_item integer,p_delta integer,p_op uuid default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare stock_actor uuid:=auth.uid(); current_amount integer; old_op public.ark_frontier_stock_ops%rowtype; contents jsonb;
begin
  if stock_actor is null or not public.can_play_ark() then return jsonb_build_object('error','denied'); end if;
  perform pg_advisory_xact_lock(1924,20);
  if p_delta<>0 and p_op is not null then
    select * into old_op from public.ark_frontier_stock_ops o where o.actor=stock_actor and o.op=p_op;
    if found then
      if old_op.slot=p_slot and old_op.item=p_item and old_op.delta=p_delta then return jsonb_build_object('ok',true); end if;
      return jsonb_build_object('error','duplicate');
    end if;
  end if;
  if not public._ark_frontier_permission(p_slot,true) then return jsonb_build_object('error','denied'); end if;
  if p_delta=0 then
    select coalesce(jsonb_object_agg(i.item,i.amount),'{}'::jsonb) into contents from public.ark_frontier_stock_items i where i.slot=p_slot;
    return jsonb_build_object('items',contents);
  end if;
  if p_op is null or p_delta not in (-1,1) or p_item in (0,24) or not public._ark_block_ok(p_item) then
    return jsonb_build_object('error','item');
  end if;
  select coalesce((select i.amount from public.ark_frontier_stock_items i where i.slot=p_slot and i.item=p_item),0) into current_amount;
  -- 궤 하나에 25칸, 한 칸에 55개(2026-11-29): 넣을 때 칸 수가 25를 넘으면 막는다. 꺼내기는 늘 된다.
  if current_amount+p_delta<0 or (p_delta=1 and
    (select coalesce(sum(ceil(i.amount/55.0)),0) from public.ark_frontier_stock_items i where i.slot=p_slot)
      - ceil(current_amount/55.0) + ceil((current_amount+1)/55.0) > 25) then
    return jsonb_build_object('error','limit');
  end if;
  if current_amount+p_delta=0 then
    delete from public.ark_frontier_stock_items i where i.slot=p_slot and i.item=p_item;
  else
    insert into public.ark_frontier_stock_items(slot,item,amount) values(p_slot,p_item,current_amount+p_delta)
    on conflict(slot,item) do update set amount=excluded.amount;
  end if;
  insert into public.ark_frontier_stock_ops(actor,op,slot,item,delta) values(stock_actor,p_op,p_slot,p_item,p_delta);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.ark_frontier_stock(integer,integer,integer,uuid) from public,anon;
grant execute on function public.ark_frontier_stock(integer,integer,integer,uuid) to authenticated;
