-- ============================================================
-- fq_report.sql ［SupabaseのSQL・福祉クエスト］
-- fq-report-v1 — つながるフェスタ 2026 の集計（提出用）（2026-12-13）
--
--  読むだけ。何も変えない・消さない。なまえは出さない（数だけ）
--  結果は「区分・項目・数」の1つの表で出る → 右上の Export から CSV で保存して渡す
--
-- 【どこに流すか】Supabase（FUKUSHI QUEST のプロジェクト）の SQL Editor
--   ※ 全部を選んで（または何も選ばずに）Run
-- ============================================================

with card as (select recog_no from fq_cards where recog_no is not null),
     app  as (select recog_no from fq_devices where recog_no not in (select recog_no from card)),
     t    as (select t.*, (t.recog_no in (select recog_no from card)) as is_card
                from fq_tickets t where t.drawn_at is not null),
     rows as (
  -- 1. 人数
  select 1 as o, '1 人数' as kubun, 'アプリを開いた人（認識番号をもらったスマホ）' as koumoku, (select count(*) from app)::bigint as kazu
  union all select 2, '1 人数', 'クエストに参加した人（アプリ・QRを1つ以上読んだ／なまえを入れた）',
         (select count(*) from participants where recog_no in (select recog_no from app))
  union all select 3, '1 人数', '会場のQRを1つ以上読んだ人（アプリ）',
         (select count(distinct recog_no) from fq_earned where recog_no in (select recog_no from app))
  union all select 4, '1 人数', 'スタンプカードの人（ガチャをまわしたカード）', (select count(*) from card)
  union all select 5, '1 人数', 'アプリ＋スタンプカード 合計',
         (select count(*) from participants where recog_no in (select recog_no from app)) + (select count(*) from card)
  union all select 6, '1 人数', 'チームで回った人', (select count(*) from fq_team_members)
  union all select 7, '1 人数', 'チームの数（2人以上）',
         (select count(*) from (select team_id from fq_team_members group by team_id having count(*) >= 2) x)

  -- 2. 8か所めぐり・図鑑
  union all select 10, '2 8か所めぐり・図鑑', '8か所めぐりを始めた人（1か所以上）', (select count(distinct recog_no) from zukan_scans)
  union all select 11, '2 8か所めぐり・図鑑', '8か所めぐりゴールした人', (select count(*) from logpose_goal)
  union all select 12, '2 8か所めぐり・図鑑', 'ステッカーを受け取った人', (select count(*) from fq_rewards where kind = 'sticker' and handed_at is not null)
  union all select 13, '2 8か所めぐり・図鑑', '図柄コンプリートした人', (select count(*) from participants p where fq_is_complete(p.recog_no))
  union all select 14, '2 8か所めぐり・図鑑', '326さんの似顔絵トートバッグを受け取った人', (select count(*) from fq_rewards where kind = 'portrait' and handed_at is not null)
  union all select 15, '2 8か所めぐり・図鑑', '図鑑で集めたなかま（のべ）', (select count(*) from zukan_owned)

  -- 3. ガチャ
  union all select 20, '3 ガチャ', 'ガチャをまわした回数（合計）', (select count(*) from t)
  union all select 21, '3 ガチャ', '　1回目', (select count(*) from t where round = 1)
  union all select 22, '3 ガチャ', '　2回目', (select count(*) from t where round = 2)
  union all select 23, '3 ガチャ', '　アプリ', (select count(*) from t where not is_card)
  union all select 24, '3 ガチャ', '　スタンプカード', (select count(*) from t where is_card)
  union all select 25, '3 ガチャ', 'ガチャをまわした人', (select count(distinct recog_no) from t)
  union all select 26, '3 ガチャ', '景品を渡した数', (select count(*) from t where is_win and handed_at is not null)
  union all select 27, '3 ガチャ', '当たったがまだ渡していない数', (select count(*) from t where is_win and handed_at is null)

  -- 4. 笑顔コンテスト
  union all select 30, '4 笑顔コンテスト', '投票した人', (select count(*) from fq_smile_votes)
  union all select 31, '4 笑顔コンテスト', '大抽選会の当選者（欠席をのぞく）', (select count(*) from fq_grand_winners where status = 'won')

  -- 5. 景品ごと（番号・名前：渡した数 ／ 用意した数）
  union all select 100 + coalesce(p.sort, 0), '5 景品ごと（出た数）',
         coalesce(p.sort::text, '-') || '番 ' || p.name || '（用意 ' || p.initial_stock || '・残り ' || p.stock || '）',
         (select count(*) from t where t.prize_id = p.id)
    from prizes p

  -- 6. 会場のQR（ブース）ごとの読まれた人数
  union all select 300, '6 会場のQRごとの人数', coalesce(nullif(c.label, ''), c.base), count(distinct e.recog_no)
    from fq_earned e join fq_codes c on c.code = e.code
   group by c.base, c.label

  -- 7. 8か所めぐりの場所ごとの人数
  union all select 400 + coalesce(s.ord, 0), '7 8か所めぐりの場所ごと', coalesce(s.ord::text, '-') || ' ' || coalesce(nullif(s.name, ''), z.spot), count(*)
    from zukan_scans z left join logpose_spots s on s.spot = z.spot
   group by z.spot, s.ord, s.name

  -- 8. 時間ごとのガチャの回数
  union all select 500 + extract(hour from drawn_at at time zone 'Asia/Tokyo')::int, '8 時間ごとのガチャ',
         extract(hour from drawn_at at time zone 'Asia/Tokyo')::int || '時台', count(*)
    from t group by extract(hour from drawn_at at time zone 'Asia/Tokyo')::int

  -- 9. 笑顔コンテスト 番号ごとの票（写真の番号だけ）
  union all select 600 + s.no, '9 笑顔コンテストの票', s.no || '番', count(v.recog_no)
    from fq_smiles s left join fq_smile_votes v on v.smile_id = s.id
   where s.active group by s.no
)
select kubun as "区分", koumoku as "項目", kazu as "数",
       to_char(now() at time zone 'Asia/Tokyo', 'MM/DD HH24:MI') as "集計時刻"
  from rows order by o, koumoku;
