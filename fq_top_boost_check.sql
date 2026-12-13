-- fq-top-boost-v1 — 流す前の確かめ：いま動いているガチャが、元に戻す SQL と同じ中身か
-- 2行とも same が true ならOK（fq_top_boost_undo.sql で、ちゃんと今の中身に戻せる）
select proname,
       md5(prosrc) = case proname when 'fq_g2_draw'   then '5ef56d06b2d8a980a5663705613a26fc'
                                  when 'fq_card_draw' then '4af8740332090d053c8f4c8ebfbfc346' end as same
  from pg_proc where proname in ('fq_g2_draw', 'fq_card_draw');
