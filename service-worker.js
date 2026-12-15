/* FUKUSHI QUEST PWA service worker
   fq-sw-v3 (2026-08-24)
   fq-sw-nocache-v1 (2026-10-05) 画面はブラウザの控えを使わず毎回確かめる
   ------------------------------------------------------------------
   ★v2までの問題：すべての GET を「キャッシュ優先」で返していたため、
     1) Supabase の ranking / prizes 取得（GET）が最初の1回で固定され、
        ランキングも在庫連動も二度と更新されなかった。
     2) index.html も更新が届かず、当日の朝に直しても前日に開いた人には
        古い画面が出続けた。
   ★v3 の方針：
     - 別ドメイン（Supabase / CDN / Google Fonts）は一切さわらない＝素通し。
     - 同一オリジンの HTML と config.js は「ネットワーク優先」。
       つながらない時だけキャッシュを出す（＝オフラインでも開ける）。
     - アイコン・manifest だけ「キャッシュ優先」（変わらないので速さ優先）。
   ------------------------------------------------------------------ */
const CACHE = 'fq326-v127';  // fq-event-end-v1: 終わったら「終了しました」
// (旧) const CACHE = 'fq326-v126';  // fq-preflight-v1: 当日前の総点検の小さな直し
// (旧) const CACHE = 'fq326-v125';  // fq-cd-end-v1: 当日は本日開催中・終わったらお礼
// (旧) const CACHE = 'fq326-v124';  // fq-atari-fxunder-v1: あたり速報の花火は文字のうしろ
// (旧) const CACHE = 'fq326-v123';  // fq-fx-under-v1: スマホの花火は文字のうしろ
// (旧) const CACHE = 'fq326-v122';  // fq-atari-fwpos-v1: あたり速報の花火が切れない
// (旧) const CACHE = 'fq326-v121';  // fq-qrprint-layout-v1: QRカードの印刷 長い名前・レイアウト
// (旧) const CACHE = 'fq326-v120';  // fq-print-nolive-v1: 印刷するQRに本番用と書かない
// (旧) const CACHE = 'fq326-v119';  // fq-orgs-pamph-v1: 実行委員をパンフレットに合わせる
// (旧) const CACHE = 'fq326-v118';  // fq-nishi-rc-v1: フッターに協力・協賛 豊田西ロータリークラブ
// (旧) const CACHE = 'fq326-v117';  // fq-smile-print294-v1: 投票のQRの印刷に294くん・294ちゃん
// (旧) const CACHE = 'fq326-v116';  // fq-smile-title-v1: 笑顔コンテストの番号の画面に294くん・294ちゃん
// (旧) const CACHE = 'fq326-v115';  // fq-smile-thanks-v1: 笑顔コンテストの投票のお礼と発表のお知らせ
// (旧) const CACHE = 'fq326-v114';  // fq-smile-entry-v1: 笑顔コンテストは投票のQR1枚＋番号
// (旧) const CACHE = 'fq326-v113';  // fq-sponsor-pamph-v1: ふりなす（3万）・日伸（1万）を追加、スギヤマ・かずえの郷のロゴ
// (旧) const CACHE = 'fq326-v112';  // fq-sponsor-url3-v1: 金山建設・パナソニックリビング中部のリンク
// (旧) const CACHE = 'fq326-v111';  // fq-card-tablet-v1: スタンプカードの欄だけをタブレットに
// (旧) const CACHE = 'fq326-v110';  // fq-sponsor-logo2-v1: 三井ホーム・金山建設のロゴ、さくら病院のリンク
// (旧) const CACHE = 'fq326-v109';  // fq-goods-kona-v1: 協賛品にくつろぎのカフェKONA
// (旧) const CACHE = 'fq326-v108';  // fq-orgs-add-v1: 実行委員を6団体追加・アルバとさくら病院のロゴ
// (旧) const CACHE = 'fq326-v107';  // fq-card-v2: カードの番号＝認識番号
// (旧) const CACHE = 'fq326-v106';  // fq-sponsor-ribbon-name-v1: 帯にロゴがまだの企業は名前
// (旧) const CACHE = 'fq326-v105';  // fq-sponsor-s-side-v1: 3万円はロゴを名前の横に
// (旧) const CACHE = 'fq326-v104';  // fq-sponsor-noarrow2-v1: 協賛の名前の札の矢印をなくす
// (旧) const CACHE = 'fq326-v103';  // fq-sponsor-tier-v1: 協賛を金額で分けて表示
// (旧) const CACHE = 'fq326-v102';  // fq-smile-live-v1: 笑顔コンテストのQRだけ本番用
// (旧) const CACHE = 'fq326-v101';  // fq-result-fit-v1: 結果の「閉じる」が隠れないように
// (旧) const CACHE = 'fq326-v100';  // fq-atari-tidy-v1: 景品モニターを1行でスッキリ
// (旧) const CACHE = 'fq326-v99';  // fq-atari-handed-v1: 景品モニターに渡し済み
// (旧) const CACHE = 'fq326-v98';  // fq-atari-scroll-v1: 景品モニターの一覧をスクロール
// (旧) const CACHE = 'fq326-v97';  // fq-photo-qr-v1: 写真からQR（オンの端末だけ）
// (旧) const CACHE = 'fq326-v96';  // fq-card-v1: 紙のスタンプカード
// (旧) const CACHE = 'fq326-v95';  // fq-restore-v1: 記録をもとに戻す（引きつぎ）
// (旧) const CACHE = 'fq326-v94';  // fq-play-resume-v1: リロードしてもガチャのつづきから
// (旧) const CACHE = 'fq326-v93';  // fq-lp-guide-v2: 8か所めぐりの説明の直し
// (旧) const CACHE = 'fq326-v92';  // fq-zk-quiet-v1: ハズレのあとに前の回のゲットが出ないように
// (旧) const CACHE = 'fq326-v91';  // fq-lp-guide-v1: 8か所めぐりの説明・ゴールしたら まずステッカー
// (旧) const CACHE = 'fq326-v90';  // fq-slot-stop-v2: 右のリールが勝手に止まらないように
// (旧) const CACHE = 'fq326-v89';  // fq-free-auto-v1: おたのしみガチャにオート
// (旧) const CACHE = 'fq326-v88';  // fq-slot-stop-v1: スロットを自分で止める・スロットの音
// (旧) const CACHE = 'fq326-v87';  // fq-fx-phone-v1: 当たりのときスマホにも景品の演出（花火など）
// (旧) const CACHE = 'fq326-v86';  // fq-gc-bubble-v1: ガチャの箱の吹き出しが文字にかぶらないように
// (旧) const CACHE = 'fq326-v85';  // fq-floor-v1: 会場のページにフロアガイド
// (旧) const CACHE = 'fq326-v84';  // fq-smile-cam-v1: 笑顔コンテストにカメラのボタン・あなたの1票
// (旧) const CACHE = 'fq326-v83';  // fq-smile-change-v1: 笑顔コンテストは1人1票・変更は確認してから
// (旧) const CACHE = 'fq326-v82';  // fq-nogrand-text-v1: 「大抽選会の対象」の文を消した
// (旧) const CACHE = 'fq326-v81';  // fq-tote-v1: コンプリートは「326さん直筆の似顔絵入りトートバッグ」
// (旧) const CACHE = 'fq326-v80';  // fq-sponsor-matsumoto-v1: 協賛に 松本産業株式会社
// (旧) const CACHE = 'fq326-v79';  // fq-rw-text-v1: 似顔絵の案内の文字をきれいに改行
// (旧) const CACHE = 'fq326-v78';  // fq-rewards-v1: ステッカー・326さんの似顔絵の権利
// (旧) const CACHE = 'fq326-v77';  // fq-free-nodup-v1: おたのしみガチャは かぶりなし
// (旧) const CACHE = 'fq326-v76';  // fq-free-text-v1: おたのしみガチャの文字をきれいに改行
// (旧) const CACHE = 'fq326-v75';  // fq-zkbig-v2: 大きく出したキャラを まん中に
// (旧) const CACHE = 'fq326-v74';  // fq-zkbig-v1: 図鑑のキャラを大きく・おたのしみガチャにハズレ
// (旧) const CACHE = 'fq326-v73';  // fq-goal-nocam-v1: ゴールした人には「QRを読む」を出さない
// (旧) const CACHE = 'fq326-v72';  // fq-goal-free-v1: ゴールのあと おたのしみガチャへ・294くん/294ちゃんに ふりがな
// (旧) const CACHE = 'fq326-v71';  // fq-uke-cam-v1: 受付の画面に「受け取りのQRを読む」
// (旧) const CACHE = 'fq326-v70';  // fq-bd-num-v1: 診断の生年月日を数字でも入れられる
// (旧) const CACHE = 'fq326-v69';  // fq-booth-fix-v1: ブースはいつもサーバーに確かめる・古いガチャの箱を隠す
// (旧) const CACHE = 'fq326-v68';  // fq-team-poll-v1: チームのときは6秒ごとに行き先を確かめる
// (旧) const CACHE = 'fq326-v67';  // fq-cat-align-v1: 体験・話を聞く・知るの文字をまん中に
// (旧) const CACHE = 'fq326-v66';  // fq-no-floor-v1: 「○階で読んだ！」を消した
// (旧) const CACHE = 'fq326-v65';  // fq-booth-lock-v1: ブースは行き先のところだけ・済のはんこ
// (旧) const CACHE = 'fq326-v64';  // fq-slot-only-v1: 演出はスロットだけ。揃った なかまが図鑑に入る
// (旧) const CACHE = 'fq326-v63';  // fq-team-ux-v1: チームはえらんでから作る・すぐ戻れる
// (旧) const CACHE = 'fq326-v62';  // fq-spot-lock-v1: 8か所めぐりはガチャ2回のあと
// (旧) const CACHE = 'fq326-v61';  // fq-spot-order-v1: 図鑑はログポースが指した場所だけ
// (旧) const CACHE = 'fq326-v60';  // fq-shiru-v1: 「見る」→「知る」
// (旧) const CACHE = 'fq326-v59';  // fq-shindan-quest-v1: 診断の結果の下に「クエストをはじめる」
// (旧) const CACHE = 'fq326-v58';  // fq-team-names-v1: チームの仲間の なまえ を出す
// (旧) const CACHE = 'fq326-v57';  // fq-qrcam-v1: クエストの中でQRを読むカメラ（lib/jsQR.min.js）
// (旧) const CACHE = 'fq326-v56';  // fq-marche-ig-v3: マルシェの Instagram の札を目立たせる
// (旧) const CACHE = 'fq326-v55';  // fq-marche-ig-v2: マルシェの Instagram のマークを揺らす
// (旧) const CACHE = 'fq326-v54';  // fq-marche-ig-v1: マルシェの看板に Instagram の札
// (旧) const CACHE = 'fq326-v53';  // fq-fx10-v1: 演出を10段階に。1等・特賞はスマホにも花火
// (旧) const CACHE = 'fq326-v52';  // fq-atari-v2: 景品モニターに鐘と花火、なまえと景品番号
// (旧) const CACHE = 'fq326-v51';  // fq-qr-label-v1: QRのテスト用・本番用を色で分けて出す
// (旧) const CACHE = 'fq326-v50';  // fq-self-draw-v1: ガチャは自分のスマホで。受付は当たりの受け取りだけ
// (旧) const CACHE = 'fq326-v49';  // fq-qr-remake-v2: 本番用QRの作り直しは2回確かめる
// (旧) const CACHE = 'fq326-v48';  // fq-qr-remake-v1: QRをテスト用と本番用に分けた
// (旧) const CACHE = 'fq326-v47';  // fq-zukan86-v1: 図鑑の絵を86体に入れかえた
// (旧) const CACHE = 'fq326-v21';  // fq-voucher-v1: lib/qrcode.min.js を足した
// (旧) const CACHE = 'fq326-v20';  // fq-mon7-v1: mon_1〜mon_7 を切り抜き直したので版を上げる
// ★名前を変えずに絵の中身だけ差し替えたときは、必ずここを上げること。
//   上げないと、端末に残った古い絵（白い丸の「日」）が出続ける。
//   ★名前が新しい絵（time.png / time_note.png）は、上げなくても出る。
// ★画像は下で「キャッシュ優先」にしている。版を上げないと、
//   一度端末に取り込まれた古い絵がいつまでも出続ける。
//   ★img/ の絵を差し替えたら、必ずここの数字を上げること。
const ASSETS = ['./', './index.html', './quest.html', './config.js', './manifest.webmanifest',  // fq-swap-home-v1: quest.html も先に保存する
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png',
  /* == fq-newcast-v1 ==
     アプリの絵。quest.html の中に埋め込んでいたのを、ファイルに出した。
     ★HTML は毎回ネットから取り直すので、絵を埋め込んだままだと
       1500人ぶんの通信がとんでもない量になる。
     ★ここに書いておくと、最初の1回でまとめて端末に保存される。
     ★絵を差し替えたら、上の CACHE の版を必ず上げること。 */
  './img/app/brand.png', './img/app/gacha.png', './img/app/prize.png',
  './img/app/next.png',
  './img/app/m_jigyosho.png', './img/app/m_talk.png',
  './img/app/m_check.png', './img/app/m_event.png',
  './img/app/sw1.png', './img/app/sw2.png', './img/app/sw3.png',
  './img/app/sw4.png', './img/app/sw5.png', './img/app/sw6.png',
  './lib/qrcode.min.js', './lib/jsQR.min.js', './shop.html'];  // fq-voucher-v1

self.addEventListener('install', e => {
  // 1つでも落ちると全部入らないので、個別に入れて失敗は無視する
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ASSETS.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (_) { return; }

  // ★別ドメインは素通し（Supabase API・supabase-js CDN・Google Fonts）
  if (url.origin !== self.location.origin) return;

  const isShell =
    req.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('config.js');

  if (isShell) {
    // ネットワーク優先：新しいのが取れたらそれを出し、控えも更新する
    e.respondWith(
      // ★fq-sw-nocache-v1: ブラウザの控え（最大10分）を使わず、毎回サーバーに確かめる
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => {
          if (res && res.ok) {
            const cp = res.clone();
            caches.open(CACHE).then(c => c.put(req, cp)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // アイコン等：キャッシュ優先
  e.respondWith(
    caches.match(req).then(r => r || fetch(req).then(res => {
      if (res && res.ok) {
        const cp = res.clone();
        caches.open(CACHE).then(c => c.put(req, cp)).catch(() => {});
      }
      return res;
    }))
  );
});

// 「今すぐ新しい版に切り替える」用（ページ側から postMessage で呼べる）
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
