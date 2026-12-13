-- ============================================================
-- fq_portrait_close.sql ［SupabaseのSQL・福祉クエスト］
-- fq-portrait-close-v1 — 326さんの似顔絵トートバッグを 15:30 で締め切る（2026-12-13）
--
--  ・326さんの時間に合わせる（14時→15:30に変更）。12/13 15:30（日本時間）より後に 図鑑コンプリートした人には、
--    トートバッグの権利（受け取りのQR）を出さない
--  ・15:30 より前に権利が出た人は、そのまま（QRも消えない。受付で渡せる）
--  ・アプリには「15:30で終了しました」と出す（portrait_closed を足した）
--  ・ステッカー・おたのしみガチャは 変わらない
--  ・中身は fq_rewards.sql の fq_reward_state に、時刻の決まりを足しただけ
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ TASUKARU の Supabase ではありません。福祉クエストは Supabase が1つだけです
-- 【消すもの】ありません。2回流しても大丈夫です
-- 【時刻を変えるとき】下の  timestamptz '2026-12-13 15:30:00+09'  を書きかえて、もう一度流す
-- 【もとに戻すとき】fq_rewards.sql の fq_reward_state の部分を、もう一度流す
-- ============================================================

create or replace function fq_reward_state(p_recog text, p_secret text)
returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_goal boolean; v_comp boolean; v_lim int; v_cnt int; st fq_rewards; pt fq_rewards; v_full boolean := false;
        v_closed boolean := now() >= timestamptz '2026-12-13 15:30:00+09';   -- fq-portrait-close-v1
begin
  if not fq_auth(p_recog, p_secret) then return json_build_object('ok', false, 'reason', 'auth'); end if;
  v_goal := exists (select 1 from logpose_goal where recog_no = p_recog);
  v_comp := fq_is_complete(p_recog);
  v_lim  := fq_setting('portrait_limit', 10);
  if v_goal then
    insert into fq_rewards (recog_no, kind, token)
         values (p_recog, 'sticker', 'st.' || encode(gen_random_bytes(9), 'hex')) on conflict do nothing;
  end if;
  if v_comp and not v_closed and not exists (select 1 from fq_rewards where recog_no = p_recog and kind = 'portrait') then
    lock table fq_rewards in share row exclusive mode;   -- 先着の数えまちがいを防ぐ
    select count(*) into v_cnt from fq_rewards where kind = 'portrait';
    if v_cnt < v_lim then
      insert into fq_rewards (recog_no, kind, token)
           values (p_recog, 'portrait', 'pt.' || encode(gen_random_bytes(9), 'hex')) on conflict do nothing;
    else
      v_full := true;
    end if;
  end if;
  select * into st from fq_rewards where recog_no = p_recog and kind = 'sticker';
  select * into pt from fq_rewards where recog_no = p_recog and kind = 'portrait';
  select count(*) into v_cnt from fq_rewards where kind = 'portrait';
  return json_build_object('ok', true, 'goal', v_goal, 'complete', v_comp,
    'sticker',  case when st.token is null then null else json_build_object('token', st.token, 'handed', st.handed_at is not null) end,
    'portrait', case when pt.token is null then null else json_build_object('token', pt.token, 'handed', pt.handed_at is not null) end,
    'portrait_full', (pt.token is null and (v_cnt >= v_lim or v_closed)),
    'portrait_closed', v_closed,
    'portrait_limit', v_lim, 'portrait_left', case when v_closed then 0 else greatest(0, v_lim - v_cnt) end,
    'mons', coalesce((select json_agg(mon order by mon) from fq_mon_owned where recog_no = p_recog), '[]'::json));
end; $$;

revoke all on function fq_reward_state(text, text) from public;
grant execute on function fq_reward_state(text, text) to anon, authenticated;

-- 確かめ（下の1行だけ をコピーして、SQL Editor を空にしてから貼って Run）
-- select position('fq-portrait-close-v1' in prosrc) > 0 from pg_proc where proname = 'fq_reward_state';
--   → true と出ればOK
