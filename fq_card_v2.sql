-- ============================================================
-- fq_card_v2.sql ［SupabaseのSQL・福祉クエスト］
-- fq-card-v2 — スタンプカードの番号を「認識番号」と同じにする（2026-11-30）
--  ・はじめての方は、アプリの人と同じ番号の列から番号をもらう → アプリの人と重ならない
--  ・カードの裏に書く番号 ＝ 景品モニターに出る番号（「スタンプカード」と出る）
--  ・2回目は、カードに書いた番号（0123 でも 123 でも）を入れる
--  ・大会リセットのあとは、リハーサルのカードの番号は使えない（新しく「はじめての方」から）
--  ・先に fq_card.sql を流してあること
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ TASUKARU の Supabase ではありません。福祉クエストは Supabase が1つだけです
-- 【消すもの】ありません。2回流しても大丈夫です
-- ============================================================

create or replace function fq_card_state(p_staff text, p_no int)
returns json
language plpgsql security definer set search_path = public as $$
declare c fq_cards;
begin
  if fq_staff_ok(p_staff) is null then perform pg_sleep(0.5); return json_build_object('ok', false, 'reason', 'staff'); end if;
  -- fq-card-v2: カードの番号 ＝ 認識番号（アプリの人と重ならない）
  select * into c from fq_cards
   where recog_no = (case when length(p_no::text) < 4 then lpad(p_no::text, 4, '0') else p_no::text end)
     and exists (select 1 from fq_devices d where d.recog_no = fq_cards.recog_no);
  if c.code is null then perform pg_sleep(0.3); return json_build_object('ok', false, 'reason', 'bad_card'); end if;
  return json_build_object('ok', true, 'no', c.recog_no, 'recog', c.recog_no, 'max', 2,
    'list', coalesce((select json_agg(json_build_object('token', t.token, 'round', t.round, 'is_win', t.is_win,
                        'prize_no', t.prize_no, 'prize_name', t.prize_name, 'drawn_at', t.drawn_at,
                        'handed_at', t.handed_at, 'handed_by', t.handed_by) order by t.round)
                        from fq_tickets t where t.recog_no = c.recog_no and t.drawn_at is not null
                          and exists (select 1 from fq_devices d where d.recog_no = c.recog_no)), '[]'::json));
end; $$;

-- 受付：カードでガチャをまわす（中身は fq_g2_draw と同じ選び方）
create or replace function fq_card_draw(p_staff text, p_no int)
returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_who text; c fq_cards; v_r text; v_round int; t fq_tickets;
        v_lose int; v_stock int; v_x double precision; v_acc int := 0; p record; won prizes;
begin
  v_who := fq_staff_ok(p_staff);
  if v_who is null then perform pg_sleep(0.5); return json_build_object('ok', false, 'reason', 'staff'); end if;
  if coalesce(p_no, 0) = 0 then
    -- はじめての方：アプリの人と同じ番号の列から 認識番号を1つもらう → それがカードの番号（重ならない）
    v_r := lpad(nextval('recog_seq')::text, 4, '0');
    insert into fq_devices (recog_no, secret_hash) values (v_r, encode(extensions.gen_random_bytes(32), 'hex'));   -- 鍵は使わない（スマホでは開けない）
    insert into fq_cards (code, no, recog_no) values (encode(extensions.gen_random_bytes(8), 'hex'), v_r::int, v_r)
    on conflict (no) do update set code = excluded.code, recog_no = excluded.recog_no, made_at = now()   -- リセット前の古いカードの番号は上書き
    returning * into c;
    insert into participants (recog_no, nickname, points) values (v_r, 'スタンプカード', 0) on conflict (recog_no) do nothing;   -- 景品モニターに「スタンプカード」と出す
  else
    select * into c from fq_cards
     where recog_no = (case when length(p_no::text) < 4 then lpad(p_no::text, 4, '0') else p_no::text end) for update;
    if c.code is null or not exists (select 1 from fq_devices d where d.recog_no = c.recog_no) then
      perform pg_sleep(0.3); return json_build_object('ok', false, 'reason', 'bad_card');
    end if;
    v_r := c.recog_no;
  end if;

  perform pg_advisory_xact_lock(hashtext('fq_g2_draw:' || v_r));

  if exists (select 1 from fq_tickets where recog_no = v_r and is_win and handed_at is null) then
    return json_build_object('ok', false, 'reason', 'claim_first');
  end if;
  select count(*) + 1 into v_round from fq_tickets where recog_no = v_r and drawn_at is not null;
  if v_round > 2 then return json_build_object('ok', false, 'reason', 'done'); end if;

  insert into fq_tickets (token, recog_no, round, status, unlocked_at, unlocked_by)
       values (encode(extensions.gen_random_bytes(16), 'hex'), v_r, v_round, 'unlocked', now(), v_who || '（カード）')
  returning * into t;

  perform 1 from prizes where stock > 0 for update;
  select coalesce(sum(stock), 0) into v_stock from prizes where stock > 0;
  v_lose := greatest(0, fq_setting('lose_weight', 3000));
  v_x := random() * (v_stock + v_lose);
  if v_stock > 0 and v_x < v_stock then
    for p in select * from prizes where stock > 0 order by sort asc, created_at asc loop
      v_acc := v_acc + p.stock;
      if v_x < v_acc then
        update prizes set stock = stock - 1 where id = p.id returning * into won;
        exit;
      end if;
    end loop;
  end if;

  update fq_tickets set status = 'drawn', drawn_at = now(), is_win = (won.id is not null),
                        prize_id = won.id, prize_no = won.sort, prize_name = won.name, rarity = won.rarity
   where token = t.token returning * into t;
  insert into fq_draw_log (recog_no, cost, is_win, token) values (v_r, 0, t.is_win, t.token);
  insert into draws (recog_no, rarity, is_win, prize_id, prize_name)
       values (v_r, coalesce(won.rarity, 0), t.is_win, won.id, won.name);

  return json_build_object('ok', true, 'no', v_r, 'recog', v_r, 'win', t.is_win, 'round', t.round,
                           'prize_no', t.prize_no, 'prize_name', t.prize_name, 'rarity', coalesce(t.rarity, 0),
                           'token', t.token);
end; $$;

revoke all on function fq_card_state(text, int) from public;
revoke all on function fq_card_draw(text, int) from public;
grant execute on function fq_card_state(text, int) to anon, authenticated;
grant execute on function fq_card_draw(text, int) to anon, authenticated;

-- 確かめ（下の1行だけ をコピーして、SQL Editor を空にしてから貼って Run）
-- select position('fq-card-v2' in prosrc) > 0 from pg_proc where proname = 'fq_card_state';
--   → true と出ればOK
