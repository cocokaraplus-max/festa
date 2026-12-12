-- ============================================================
-- fq_wins_rewards.sql ［SupabaseのSQL・福祉クエスト］
-- fq-atari-rewards-v1 — 景品モニターに「8か所クリアのステッカー」「326さんの似顔絵トートバッグ」をもらえる人も出す（2026-12-12）
--
--  ・fq_staff_wins（景品モニターが読む関数）の一覧に、fq_rewards の行もまぜて返す
--      ステッカー（sticker）… 8か所ぜんぶ まわった人
--      トートバッグ（portrait）… 図鑑コンプリート（先着）
--  ・時刻は「もらえるようになった時刻」（fq_rewards.created_at）。渡したら ✅ 渡し済み（handed_at）
--  ・見分けるために kind を足した：'prize'（ガチャの当たり）/ 'sticker' / 'portrait'
--  ・「これまでの当たり ○本」（total）は、今までどおりガチャの当たりだけを数える
--  ・中身は fq_wins_more.sql の fq_staff_wins に、ごほうびの行を足しただけ
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ TASUKARU の Supabase ではありません。福祉クエストは Supabase が1つだけです
-- 【消すもの】ありません。2回流しても大丈夫です
-- 【もとに戻すとき】fq_wins_more.sql をもう一度流す
-- ============================================================

create or replace function fq_staff_wins(p_staff text, p_after timestamptz)
returns json
language plpgsql security definer set search_path = public as $$
begin
  -- fq-wins-more-v1, fq-atari-rewards-v1
  if fq_staff_ok(p_staff) is null then
    perform pg_sleep(0.5);
    return json_build_object('ok', false, 'reason', 'staff');
  end if;
  return json_build_object('ok', true,
    'total', (select count(*) from fq_tickets where is_win),
    'list', coalesce((
      select json_agg(json_build_object('recog_no', x.recog_no, 'nickname', x.nickname, 'prize_no', x.prize_no,
                                        'prize_name', x.prize_name, 'rarity', x.rarity, 'drawn_at', x.drawn_at,
                                        'handed', x.handed, 'kind', x.kind) order by x.drawn_at)
        from (select y.* from (
                select t.recog_no, coalesce(p.nickname, '') as nickname, t.prize_no, t.prize_name,
                       coalesce(t.rarity, 1) as rarity, t.drawn_at, t.handed_at is not null as handed, 'prize'::text as kind
                  from fq_tickets t left join participants p on p.recog_no = t.recog_no
                 where t.is_win and (p_after is null or t.drawn_at > p_after)
                union all
                select r.recog_no, coalesce(p.nickname, '') as nickname, null::int as prize_no,
                       case when r.kind = 'sticker' then '8か所クリア ステッカー' else '326さんの似顔絵トートバッグ' end as prize_name,
                       case when r.kind = 'sticker' then 5 else 9 end as rarity,
                       r.created_at as drawn_at, r.handed_at is not null as handed, r.kind
                  from fq_rewards r left join participants p on p.recog_no = r.recog_no
                 where (p_after is null or r.created_at > p_after)
              ) y
               order by y.drawn_at desc
               limit case when p_after is null then 100 else 30 end) x), '[]'::json));
end; $$;

revoke all on function fq_staff_wins(text, timestamptz) from public;
grant execute on function fq_staff_wins(text, timestamptz) to anon, authenticated;

-- 確かめ（下の1行だけ をコピーして、SQL Editor を空にしてから貼って Run）
-- select position('fq-atari-rewards-v1' in prosrc) > 0 from pg_proc where proname = 'fq_staff_wins';
--   → true と出ればOK
