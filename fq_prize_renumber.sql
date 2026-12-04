-- ============================================================
-- fq_prize_renumber.sql ［SupabaseのSQL・福祉クエスト］
-- fq-prize-renumber-v1 — 景品の番号を、演出の派手さの順に 1番から付け直す（2026-12-04）
--
--  ・演出がいちばん派手（10）の景品が 1番。演出が同じ景品どうしは、今の番号の順のまま
--  ・景品の一覧（管理画面・景品モニター）は番号の順にならぶので、並びも同じになる
--  ・もう出ている当たり（受付の「○番」の表示）も、新しい番号に合わせる
--  ★景品に番号の札を貼ってあるときは、貼り直しが要ります
--  ★あとで景品を足したら、その景品は自分で番号を入れるか、この SQL をもう一度流してください
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ TASUKARU の Supabase ではありません。福祉クエストは Supabase が1つだけです
-- 【消すもの】ありません（番号だけ変わります）
-- 【2回流しても】大丈夫です（同じ番号になります）
-- ============================================================

with n as (
  select id, row_number() over (order by rarity desc, sort asc, created_at asc, id) as new_no
    from prizes
)
update prizes p set sort = n.new_no from n where p.id = n.id;

update fq_tickets t set prize_no = p.sort
  from prizes p
 where t.prize_id = p.id and t.prize_no is distinct from p.sort;

-- 新しい番号の一覧（Run のあと、下に出ます）
select sort as 番号, rarity as 演出, name as 景品, stock as 残り from prizes order by sort;
