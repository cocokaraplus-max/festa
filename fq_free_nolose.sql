-- ============================================================
-- fq_free_nolose.sql ［SupabaseのSQL・福祉クエスト］
-- fq-free-nolose-v1 — おたのしみガチャを ハズレなし にする（2026-12-12）
--
--  ・おたのしみガチャ（景品なし）のハズレの割合を、だれでも 0% にする
--    （前は 本部の free_lose 30% ＋ 台ごとの上げ下げ。fq_free_table.sql）
--  ・遊ぶたびに、まだ持っていない なかま か 福祉モンスターが 必ず1体 出る
--  ・景品のガチャ（1回目・2回目）の当たりやすさは 変えない
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ TASUKARU の Supabase ではありません。福祉クエストは Supabase が1つだけです
-- 【消すもの】ありません。2回流しても大丈夫です
-- 【もとに戻すとき】fq_free_table.sql をもう一度流す
-- ============================================================

create or replace function fq_free_lose_rate(p_recog text)
returns numeric
language sql stable security definer set search_path = public as $$
  select 0::numeric;   -- fq-free-nolose-v1: ハズレなし
$$;
revoke all on function fq_free_lose_rate(text) from public;

-- たしかめ（0 が出ればOK）
-- select fq_free_lose_rate('0001');   → 0
