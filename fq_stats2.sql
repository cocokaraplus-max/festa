-- ============================================================
-- fq_stats2.sql ［SupabaseのSQL・福祉クエスト］
-- fq-stats2-v1 — 本部の管理画面「📊 いまの数」（2026-12-13）
--
--  出すもの（数だけ。なまえや番号は出さない）
--   ・アプリを開いた人 … 認識番号をもらったスマホの数（スタンプカードは入れない）
--   ・クエストに参加した人 … QRを1つ以上読んだか、なまえを入れた人（アプリ）
--   ・スタンプカードの人 … ガチャを1回以上まわしたカード
--   ・8か所めぐりゴール
--   ・ガチャをまわした回数（1回目・2回目・アプリ・カード・当たり）
--   ※お楽しみガチャ（ゴールのあと）は記録を残していないので数えられない
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ TASUKARU の Supabase ではありません
-- 【消すもの】ありません。読むだけの関数を1つ足します。2回流しても大丈夫です
-- ============================================================

create or replace function fq_stats2()
returns json
language sql security definer set search_path = public as $$
  with card as (select recog_no from fq_cards where recog_no is not null),
       t as (select t.round, t.is_win, (t.recog_no in (select recog_no from card)) as is_card
               from fq_tickets t where t.drawn_at is not null)
  select json_build_object(
    'app_open',     (select count(*) from fq_devices d where d.recog_no not in (select recog_no from card)),
    'app_quest',    (select count(*) from participants p where p.recog_no not in (select recog_no from card)),
    'card_people',  (select count(*) from card),
    'goal',         (select count(*) from logpose_goal),
    'gacha',        (select count(*) from t),
    'gacha_r1',     (select count(*) from t where round = 1),
    'gacha_r2',     (select count(*) from t where round = 2),
    'gacha_app',    (select count(*) from t where not is_card),
    'gacha_card',   (select count(*) from t where is_card),
    'gacha_win',    (select count(*) from t where is_win),
    'gacha_people', (select count(distinct recog_no) from fq_tickets where drawn_at is not null),
    'at',           to_char(now() at time zone 'Asia/Tokyo', 'HH24:MI')
  );
$$;

revoke all on function fq_stats2() from public;
grant execute on function fq_stats2() to anon, authenticated;

-- 確かめ（Run のあと、下の1行だけ選んで Run。--は付けない）
-- select fq_stats2();
