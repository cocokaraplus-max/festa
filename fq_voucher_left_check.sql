-- ［SupabaseのSQL・福祉クエスト］読むだけ（データは作らない・変えない）
-- 一時停止の前の確認：協力店で まだ使える引換券が残っているか
--   有効期限が今日以降、または期限なしで、まだ使っていない券を お店ごとに数える
select coalesce(shop_name, '(お店なし)') as お店,
       count(*) as まだ使える枚数,
       max(expires_on) as いちばん遅い期限,
       count(*) filter (where expires_on is null) as 期限なし
from fq_vouchers
where used_at is null
  and (expires_on is null or expires_on >= current_date)
group by shop_name
order by 2 desc;
