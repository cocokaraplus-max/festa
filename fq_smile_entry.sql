-- ============================================================
-- fq_smile_entry.sql ［SupabaseのSQL・福祉クエスト］
-- fq-smile-entry-v1 — 笑顔コンテストを「QRは1枚だけ。読んだら写真の番号を入れて投票」にする（2026-12-04）
--
--  ・会場に貼るQRは1枚（投票のQR）。お客さんが読むと、スマホに「何番に投票する？」が出る
--  ・番号を入れると、その番号に1票。1人1票・ちがう番号なら「変更しますか？」・はじめての投票で なかま1体
--    （ここは今までの番号ごとのQRと まったく同じ決まり。中で同じ関数を使っている）
--  ・今までの番号ごとのQRも、そのまま使える（もう印刷してあっても大丈夫）
--  ・投票のQRの記号は、本部の「本番用のQRを作る（作り直す）」で一緒に作り直す
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ TASUKARU の Supabase ではありません。福祉クエストは Supabase が1つだけです
-- 【消すもの】ありません。票も番号も消えません
-- 【2回流しても】大丈夫です（投票のQRの記号は、1回目に作ったものを使い続けます）
-- ============================================================

-- 投票のQRの記号（家から打ちこめないように、ランダムな8文字）
insert into fq_admin (key, value) values ('smile_entry_code', '') on conflict (key) do nothing;
update fq_admin set value = 'all-' || encode(extensions.gen_random_bytes(4), 'hex'), updated_at = now()
 where key = 'smile_entry_code' and coalesce(value, '') = '';

create or replace function fq_smile_entry() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select value from fq_admin where key = 'smile_entry_code'), '');
$$;
revoke all on function fq_smile_entry() from public;

-- ------------------------------------------------------------
-- アプリ：QRを読んだ（番号ごとのQR／投票のQR）
--   投票のQRなら、票は入れずに「番号を聞いて」と返す（reason = 'need_no'）
-- ------------------------------------------------------------
create or replace function fq_smile_vote_code(p_recog text, p_secret text, p_code text, p_change boolean default false)
returns json
language plpgsql security definer set search_path = public as $$
declare s fq_smiles; v_prev integer; v_z json := null;
begin
  if not fq_auth(p_recog, p_secret) then
    perform pg_sleep(0.3);
    return json_build_object('ok', false, 'reason', 'auth');
  end if;
  -- fq-smile-entry-v1: 投票のQR（1枚）
  if fq_smile_entry() <> '' and btrim(coalesce(p_code, '')) = fq_smile_entry() then
    if fq_setting('smile_open', 0) <> 1 then
      return json_build_object('ok', false, 'reason', 'closed');
    end if;
    select x.no into v_prev from fq_smile_votes v join fq_smiles x on x.id = v.smile_id where v.recog_no = p_recog and x.active;
    return json_build_object('ok', false, 'reason', 'need_no',
                             'count', (select count(*) from fq_smiles where active),
                             'max',   (select max(no) from fq_smiles where active),
                             'mine_no', v_prev);
  end if;
  select * into s from fq_smiles where code = btrim(coalesce(p_code, '')) and active;
  if s.id is null then
    perform pg_sleep(0.3);
    return json_build_object('ok', false, 'reason', 'not_found');
  end if;
  if fq_setting('smile_open', 0) <> 1 then
    return json_build_object('ok', false, 'reason', 'closed', 'no', s.no);
  end if;
  select x.no into v_prev from fq_smile_votes v join fq_smiles x on x.id = v.smile_id where v.recog_no = p_recog;
  if v_prev is not null and v_prev = s.no then
    return json_build_object('ok', false, 'reason', 'already', 'no', s.no);              -- 同じ番号
  end if;
  if v_prev is not null and not coalesce(p_change, false) then
    return json_build_object('ok', false, 'reason', 'confirm', 'no', s.no, 'prev_no', v_prev);   -- 変えるか聞く
  end if;
  insert into fq_smile_votes (recog_no, smile_id) values (p_recog, s.id)
    on conflict (recog_no) do update set smile_id = excluded.smile_id, voted_at = now();
  -- はじめての投票なら、図鑑の なかまを1体
  if v_prev is null then v_z := zukan_give(p_recog); end if;
  return json_build_object('ok', true, 'no', s.no, 'prev_no', v_prev, 'zukan', v_z);
end; $$;
revoke all on function fq_smile_vote_code(text, text, text, boolean) from public;
grant execute on function fq_smile_vote_code(text, text, text, boolean) to anon, authenticated;

-- ------------------------------------------------------------
-- アプリ：投票のQRを読んだあと、番号を入れて投票する
--   投票のQRの記号を持っている人だけ（会場で読んだ人だけ）。中身は番号ごとのQRと同じ
-- ------------------------------------------------------------
create or replace function fq_smile_vote_no(p_recog text, p_secret text, p_entry text, p_no integer, p_change boolean default false)
returns json
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not fq_auth(p_recog, p_secret) then
    perform pg_sleep(0.3);
    return json_build_object('ok', false, 'reason', 'auth');
  end if;
  if fq_smile_entry() = '' or btrim(coalesce(p_entry, '')) <> fq_smile_entry() then
    perform pg_sleep(0.3);
    return json_build_object('ok', false, 'reason', 'not_found');
  end if;
  select code into v_code from fq_smiles where no = p_no and active;
  if v_code is null then
    return json_build_object('ok', false, 'reason', 'bad_no', 'no', p_no,
                             'max', (select max(no) from fq_smiles where active));
  end if;
  return fq_smile_vote_code(p_recog, p_secret, v_code, p_change);
end; $$;
revoke all on function fq_smile_vote_no(text, text, text, integer, boolean) from public;
grant execute on function fq_smile_vote_no(text, text, text, integer, boolean) to anon, authenticated;

-- ------------------------------------------------------------
-- 本部：集計に「投票のQRの記号」を足す（中身は fq_smile_qr.sql と同じ）
-- ------------------------------------------------------------
create or replace function fq_admin_smile_list(p_pass text)
returns json
language plpgsql security definer set search_path = public as $$
begin
  if not fq_admin_ok(p_pass) then
    perform pg_sleep(1);
    return json_build_object('ok', false, 'message', '合言葉が違います');
  end if;
  return json_build_object(
    'ok', true,
    'open', (fq_setting('smile_open', 0) = 1),
    'entry', fq_smile_entry(),                                    -- fq-smile-entry-v1
    'count', (select count(*) from fq_smiles where active),
    'total_votes', (select count(*) from fq_smile_votes v join fq_smiles s on s.id = v.smile_id where s.active),
    'voters',      (select count(distinct v.recog_no) from fq_smile_votes v join fq_smiles s on s.id = v.smile_id where s.active),
    'rows', coalesce((
      select json_agg(json_build_object(
               'id', t.id, 'no', t.no, 'code', t.code, 'title', t.title, 'img', t.img_url,
               'active', t.active, 'votes', t.votes, 'rank', t.rnk, 'tie', t.tie)
             order by t.no)
      from (
        select s.id, s.no, s.code, s.title, s.img_url, s.active,
               count(v.recog_no)::int as votes,
               rank() over (order by count(v.recog_no) desc)::int as rnk,
               (count(*) over (partition by count(v.recog_no)) > 1) as tie
          from fq_smiles s
          left join fq_smile_votes v on v.smile_id = s.id
         where s.active
         group by s.id, s.no, s.code, s.title, s.img_url, s.active
      ) t), '[]'::json));
end; $$;
revoke all on function fq_admin_smile_list(text) from public;
grant execute on function fq_admin_smile_list(text) to anon, authenticated;

-- ------------------------------------------------------------
-- 本部：「本番用のQRを作る」で、投票のQRの記号も一緒に作り直す（中身は fq_smile_live.sql と同じ＋1行）
-- ------------------------------------------------------------
create or replace function fq_admin_smile_qr_live(p_pass text)
returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_votes int; v_at text;
begin
  if not fq_admin_ok(p_pass) then
    perform pg_sleep(1);
    return json_build_object('ok', false, 'message', '合言葉が違います');
  end if;
  select count(*) into v_votes from fq_smile_votes;
  if coalesce((select value from fq_admin where key = 'qr_mode'), '') = 'live' and v_votes > 0 then
    return json_build_object('ok', false, 'message', 'ほかのQRが本番用になっていて、票が ' || v_votes || ' 票 入っています。当日の票を守るため、作り直せません。');
  end if;
  delete from fq_smile_votes where true;   -- テストの票
  update fq_smiles
     set code = no || '-' || substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 6)
   where true;
  update fq_admin set value = 'all-' || encode(extensions.gen_random_bytes(4), 'hex'), updated_at = now()
   where key = 'smile_entry_code';   -- fq-smile-entry-v1
  v_at := to_char(now() at time zone 'Asia/Tokyo', 'MM/DD HH24:MI');
  update fq_admin set value = 'live', updated_at = now() where key = 'smile_qr_mode';
  update fq_admin set value = v_at,   updated_at = now() where key = 'smile_qr_made_at';
  return json_build_object('ok', true, 'made_at', v_at, 'votes_deleted', v_votes);
end; $$;
revoke all on function fq_admin_smile_qr_live(text) from public;
grant execute on function fq_admin_smile_qr_live(text) to anon, authenticated;

-- 確かめ（下の1行だけ をコピーして、SQL Editor を空にしてから貼って Run）
-- select count(*) from pg_proc where proname in ('fq_smile_entry', 'fq_smile_vote_no');
--   → 2 と出ればOK
