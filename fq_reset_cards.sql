-- ============================================================
-- fq_reset_cards.sql ［SupabaseのSQL・福祉クエスト］
-- fq-reset-cards-v1 — 大会リセットで、スタンプカード・記録をもどすQR・取り消しの記録も消す（2026-12-08）
--
--  困りごと：大会リセットは認識番号を 0001 から付け直すのに、スタンプカード（fq_cards）が残っていた
--            → リハーサルで作ったカード（例：0005）が、当日アプリで 0005 になった人とかぶってしまう
--  やること：リセットのときに、次の3つも一緒に消す
--            ・fq_cards（スタンプカードの番号）
--            ・fq_restore（記録をもどすQR。前の認識番号のもの）
--            ・fq_hand_undo_log（「渡したのを取り消す」の記録）
--  ★それ以外は今の大会リセットとまったく同じ（受付の端末・景品・8か所・笑顔の番号は消さない、在庫は元に戻す）
--  ★このSQLを流しただけでは何も消えません。消えるのは、本部の画面で「大会リセット」を押したときです
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ TASUKARU の Supabase ではありません。福祉クエストは Supabase が1つだけです
-- 【2回流しても】大丈夫です
-- ============================================================
create or replace function fq_reset(p_pass text)
returns json
language plpgsql security definer set search_path = public as $$

declare ok boolean; np integer; nd integer; nz integer; ng integer; nv integer; ns integer; nt integer;
begin
  select (value = p_pass) into ok from fq_admin where key = 'reset_pass';
  if coalesce(ok, false) is not true then
    perform pg_sleep(1);
    return json_build_object('ok', false, 'message', '合言葉が違います');
  end if;

  select count(*) into np from participants;
  select count(*) into nd from draws;
  select count(*) into nz from zukan_owned;
  select count(*) into ng from logpose_goal;
  select count(*) into nv from fq_vouchers;
  select count(*) into ns from fq_smile_votes;
  select count(*) into nt from fq_tickets;          -- fq-gacha2-v1

  delete from draws where true;
  delete from participants where true;
  delete from zukan_owned where true;
  delete from zukan_scans where true;
  delete from logpose_goal where true;
  delete from fq_vouchers where true;
  delete from fq_draw_log where true;
  delete from fq_earned where true;
  delete from fq_devices where true;
  delete from fq_grand_winners where true;
  delete from fq_smile_votes where true;
  delete from fq_tickets where true;        -- fq-gacha2-v1
  delete from fq_team_members where true;   -- fq-gacha2-v1
  delete from fq_teams where true;          -- fq-gacha2-v1
  delete from fq_rewards where true;        -- fq-rewards-v1: ステッカー・似顔絵の権利
  delete from fq_mon_owned where true;      -- fq-rewards-v1: 福祉モンスター
  delete from fq_cards where true;          -- fq-reset-cards-v1: スタンプカードの番号（認識番号を1から付け直すので、前のカードを残すと番号がかぶる）
  delete from fq_restore where true;        -- fq-reset-cards-v1: 記録をもどすQR（前の認識番号のもの）
  delete from fq_hand_undo_log where true;  -- fq-reset-cards-v1: 「渡したのを取り消す」の記録（リハーサルの分）
  -- ★受付の端末（fq_staff_tokens）は消さない。前日に準備した端末を当日もそのまま使うため
  execute 'alter sequence recog_seq restart with 1';
  update prizes set stock = initial_stock
   where stock is distinct from initial_stock;
  update fq_shops set pin_fails = 0, locked_until = null where pin_fails <> 0 or locked_until is not null;
  update fq_staff_guard set fails = 0, locked_until = null where id = 1;

  insert into fq_reset_log (participants_deleted, draws_deleted, note)
    values (np, nd, 'fq_reset (図鑑 ' || nz || ' / ゴール ' || ng || ' / 引換券 ' || nv
                    || ' / 大抽選会 / 笑顔の投票 ' || ns || ' / ガチャ券 ' || nt || ' も削除)');

  return json_build_object('ok', true, 'participants', np, 'draws', nd,
                           'zukan', nz, 'goal', ng, 'vouchers', nv, 'smile_votes', ns, 'tickets', nt);
end; 
$$;
revoke all on function fq_reset(text) from public;
grant execute on function fq_reset(text) to anon, authenticated;

-- 確かめ（下の1行だけ をコピーして、SQL Editor を空にしてから貼って Run）
-- select position('fq-reset-cards-v1' in prosrc) > 0 from pg_proc where proname = 'fq_reset';
--   → true と出ればOK
