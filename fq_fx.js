/* == fq-fx-phone-v1 : 当たったとき、お客さんのスマホにも 景品の「演出」（1〜10）の演出を出す ==
   ・中身は atari.html（受付の景品モニター）の演出と同じもの（紙ふぶき・鐘・太鼓・拍手・歓声・光・花火・ファンファーレ）
   ・gacha_play.html が読みこんで、当たりの結果を出すときに window.fqCelebrate(段階) を呼ぶ
   ・サーバーには何もしない。音は SPIN を押したときに用意する */
(function(){
  'use strict';
  /* ---- 紙ふぶき ---- */
  var cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000;';
  document.body.appendChild(cv);
  var cx = cv.getContext('2d'), parts = [], raf = 0;
  /* fq-fx-under-v1: window.FQ_FX_HOST（結果の画面）があれば、その中のいちばん下に置く＝文字や絵のうしろ */
  function place(c){ var h = window.FQ_FX_HOST; if (!c || !h) return; if (c.parentNode !== h || h.firstChild !== c) h.insertBefore(c, h.firstChild); c.style.zIndex = '0'; }
  function fit(){ cv.width = innerWidth; cv.height = innerHeight; }
  addEventListener('resize', fit); fit();
  function confetti(n, rainbow){
    var cols = rainbow ? ['#ff5e5e','#ffd84a','#5eff8a','#5ec8ff','#b45eff'] : ['#ffd84a','#fff7e0','#ff5ea8','#ffb347'];
    for (var i = 0; i < n; i++) parts.push({ x: Math.random()*cv.width, y: -20 - Math.random()*cv.height*.3, vx: (Math.random()-.5)*3,
      vy: 2 + Math.random()*4, r: 4 + Math.random()*7, a: Math.random()*6, va: (Math.random()-.5)*.3, c: cols[i % cols.length] });
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick(){
    cx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(function(p){ return p.y < cv.height + 30; });
    parts.forEach(function(p){ p.x += p.vx; p.y += p.vy; p.a += p.va; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a);
      cx.fillStyle = p.c; cx.fillRect(-p.r/2, -p.r/4, p.r, p.r/2); cx.restore(); });
    raf = parts.length ? requestAnimationFrame(tick) : 0;
  }

  /* ---- 音（押すまで出ない） ---- */
  var ac = null, sound = false;
  /* 音はスマホの決まりで「さわったとき」にしか始められない。SPIN を押したときに用意しておく */
  function unlock(){
    try{ if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); }catch(e){}
    try{ var b = ac.createBuffer(1, 1, 22050), s0 = ac.createBufferSource(); s0.buffer = b; s0.connect(ac.destination); s0.start(0); }catch(e){}
  }
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('touchend', unlock, true);
  sound = true;
  /* == fq-atari-v2 : 鐘（カランカラン）・ファンファーレ・花火。素材は使わず、その場で作る == */
  var NB = null;
  function aud(){
    if (!sound || !ac) return null;
    try { if (ac.state === 'suspended') ac.resume(); } catch(e) {}
    if (!NB) { NB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = NB.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return ac;
  }
  function hit(a, t, vol, len, freq, type){
    var s = a.createBufferSource(); s.buffer = NB;
    var f = a.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
    var g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
  }
  /* == お祭り・福引きの音（fq-atari-v2）== */
  /* 福引きの手振り鐘「ガランガラン」：低めの真ちゅうの鐘。舌（ぜつ）が当たる「ガッ」と、うなる余韻 */
  /* 鐘の響き：広い場所で鳴らしたような残響（その場で作る） */
  var BELLBUS = null;
  function bellBus(a){
    if (BELLBUS && BELLBUS.ctx === a) return BELLBUS.inp;
    var inp = a.createGain(), dry = a.createGain(), wet = a.createGain(), cv = a.createConvolver();
    var len = Math.floor(a.sampleRate * 2.4), ir = a.createBuffer(2, len, a.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    cv.buffer = ir; dry.gain.value = 0.85; wet.gain.value = 0.4;
    inp.connect(dry); dry.connect(a.destination); inp.connect(cv); cv.connect(wet); wet.connect(a.destination);
    BELLBUS = { ctx: a, inp: inp }; return inp;
  }
  function bellStrike(a, t, f0, vol){
    var bus = bellBus(a);
    /* [倍音, 大きさ, 鳴りつづける秒]：明るく聞こえるよう、倍音を長調（ド・ミ・ソ）にそろえ、高めの音を長く残す */
    [[1, 1, 2.8], [1.003, .6, 2.6], [2, .55, 2.0], [2.52, .42, 1.6], [3, .3, 1.2], [4, .18, .8], [5.04, .1, .5], [6, .06, .35]].forEach(function(p){
      var o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f0 * p[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * p[1], t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + p[2] + 0.05);
    });
    hit(a, t, vol * 0.8, 0.04, 3000);          // ガッ
    hit(a, t + 0.012, vol * 0.35, 0.05, 1700); // ガラッ（舌が2回当たる）
  }
  function bell(n){
    var a = aud(); if (!a || !n) return; var t = a.currentTime + 0.03;
    for (var i = 0; i < n; i++) {
      var sw = i % 2, tt = t + i * 0.18 + (sw ? 0.03 : 0) + Math.random() * 0.02;   // 手で振るので少しゆらぐ
      bellStrike(a, tt, sw ? 1318.5 : 1046.5, 0.12 * (0.85 + Math.random() * 0.3));   // カランカラン（ド・ミの明るい2音）
    }
  }
  /* 太鼓：「ドン」1発／「ドンドン」／「ドドドド…ドン！」 */
  /* 和太鼓：皮の振動（丸い膜の鳴り方の比 1 : 1.59 : 2.14 : 2.30 : 2.65）を重ね、
     バチが当たった瞬間の「ドッ」と、胴の中で鳴る低い響き、ホールの残響を足す */
  var ROOM = null;
  function roomBus(a){
    if (ROOM && ROOM.ctx === a) return ROOM.inp;
    var inp = a.createGain(), dry = a.createGain(), wet = a.createGain(), cv = a.createConvolver();
    var len = Math.floor(a.sampleRate * 1.8), ir = a.createBuffer(2, len, a.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    cv.buffer = ir; dry.gain.value = 0.9; wet.gain.value = 0.38;
    inp.connect(dry); dry.connect(a.destination); inp.connect(cv); cv.connect(wet); wet.connect(a.destination);
    ROOM = { ctx: a, inp: inp }; return inp;
  }
  function taikoHit(a, t, vol){
    var bus = roomBus(a), f0 = 92 + Math.random() * 8;
    [[1, 1, .95], [1.59, .42, .5], [2.14, .26, .32], [2.30, .2, .28], [2.65, .12, .2]].forEach(function(m){
      var o = a.createOscillator(), g = a.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(f0 * m[0] * 1.14, t); o.frequency.exponentialRampToValueAtTime(f0 * m[0], t + 0.07);   // たたいた瞬間は皮が張って少し高い
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * m[1] * 0.8, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + m[2]);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + m[2] + 0.05);
    });
    var lo = a.createOscillator(), lg = a.createGain(); lo.type = 'sine';                 // 胴の中の低い「ドーン」
    lo.frequency.setValueAtTime(62, t); lo.frequency.exponentialRampToValueAtTime(46, t + 0.5);
    lg.gain.setValueAtTime(0.0001, t); lg.gain.exponentialRampToValueAtTime(vol * 0.7, t + 0.01); lg.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    lo.connect(lg); lg.connect(bus); lo.start(t); lo.stop(t + 0.75);
    var s = a.createBufferSource(); s.buffer = NB;                                     // バチの「ドッ」
    var f1 = a.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = 1400;
    var f2 = a.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 320; f2.gain.value = 10;
    var ng = a.createGain(); ng.gain.setValueAtTime(vol * 0.9, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    s.connect(f1); f1.connect(f2); f2.connect(ng); ng.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + 0.1);
  }
  function taiko(kind){
    var a = aud(); if (!a) return; var t = a.currentTime + 0.02;
    if (kind === 'don') taikoHit(a, t, 0.9);
    else if (kind === 'dondon') { taikoHit(a, t, 0.85); taikoHit(a, t + 0.32, 0.95); }
    else {                                               // 左右のバチで連打（だんだん強く）→ 最後に大きく「ドン！」
      var n = kind === 'long' ? 24 : 14, tt = t;
      for (var i = 0; i < n; i++) {
        taikoHit(a, tt, (0.3 + 0.5 * i / n) * (i % 2 ? 0.88 : 1) * (0.92 + Math.random() * 0.16));
        tt += 0.1 - 0.03 * i / n + (Math.random() - 0.5) * 0.012;   // 人がたたくので少しゆらぐ
      }
      taikoHit(a, tt + 0.16, 1.0);
      if (kind === 'long') taikoHit(a, tt + 0.5, 1.0);   // 特賞は「ドドン！」
    }
  }
  /* 拍手：短い「パチ」をたくさん重ねる。人数（dens）と長さ（sec） */
  function clap(sec, dens){
    var a = aud(); if (!a || !sec) return; var t0 = a.currentTime + 0.05, n = Math.round(sec * dens);
    for (var i = 0; i < n; i++) {
      var u = Math.random(), tt = t0 + u * sec, fade = 1 - Math.pow(u, 3) * 0.8;
      hit(a, tt, (0.05 + Math.random() * 0.07) * fade, 0.018 + Math.random() * 0.02, 1100 + Math.random() * 1700);
    }
  }
  /* 歓声「わーっ！」：たくさんの声（のこぎり波）を口の形のフィルターに通して、ふくらませて消す */
  function cheer(sec, vol){
    var a = aud(); if (!a || !sec) return; var t = a.currentTime + 0.05;
    var out = a.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(vol, t + 0.35);
    out.gain.setValueAtTime(vol, t + sec * 0.55); out.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    var f1 = a.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 820; f1.Q.value = 2.2;    // 「あ」の口
    var f2 = a.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1250; f2.Q.value = 2.5;
    f1.connect(out); f2.connect(out); out.connect(a.destination);
    for (var i = 0; i < 14; i++) {
      var o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
      var base = 190 + Math.random() * 230; o.type = 'sawtooth';
      o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * (1.15 + Math.random() * 0.15), t + 0.4);
      o.frequency.linearRampToValueAtTime(base * (0.95 + Math.random() * 0.1), t + sec);
      lfo.frequency.value = 4 + Math.random() * 3; lg.gain.value = base * 0.02; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.value = 0.05; o.connect(g); g.connect(f1); g.connect(f2);
      var st = t + Math.random() * 0.25; o.start(st); lfo.start(st); o.stop(t + sec + 0.05); lfo.stop(t + sec + 0.05);
    }
    var s = a.createBufferSource(); s.buffer = NB; s.loop = true;              // ざわざわ
    var nf = a.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = 0.6;
    var ng = a.createGain(); ng.gain.value = 0.25; s.connect(nf); nf.connect(ng); ng.connect(out); s.start(t); s.stop(t + sec + 0.05);
  }
  function brass(a, t, fq, len, vol){
    [1, 1.004].forEach(function(det){
      var o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
      o.type = 'sawtooth'; o.frequency.value = fq * det;
      f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(3200, t + 0.06); f.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
      g.gain.setValueAtTime(vol, t + Math.max(0.04, len - 0.08)); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      o.connect(f); f.connect(g); g.connect(a.destination); o.start(t); o.stop(t + len + 0.05);
    });
  }
  function fanfare(){
    var a = aud(); if (!a) return; var t = a.currentTime + 0.02;
    hit(a, t, 0.9, 2.6, 6000, 'highpass'); hit(a, t, 0.7, 0.4, 180, 'lowpass');
    var C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, G4 = 392.0, D5 = 587.33, F5 = 698.46;
    [[G4,.10,.13],[G4,.26,.13],[G4,.42,.13],[C5,.58,.45],[E5,1.08,.13],[D5,1.24,.13],[E5,1.40,.13],[G5,1.56,.40],
     [F5,2.00,.13],[E5,2.16,.13],[D5,2.32,.13],[C6,2.48,1.60]].forEach(function(n){ brass(a, t + n[1], n[0], n[2], 0.11); });
    [C5, E5, G5].forEach(function(fq){ brass(a, t + 2.48, fq, 1.60, 0.06); });
    hit(a, t + 2.48, 0.8, 2.8, 6000, 'highpass'); hit(a, t + 2.48, 0.6, 0.5, 160, 'lowpass');
  }
  /* 花火（大抽選会の画面と同じもの） */
  var FW = { cv: null, ctx: null, shells: [], parts: [], glows: [], on: false, until: 0, big: false };
  var FW_COLORS = [['#ffd36b', '#fff2c4'], ['#ff5a4f', '#ffc2a8'], ['#5fe08f', '#d6ffe2'], ['#5fb8ff', '#d9f0ff'],
                   ['#c98bff', '#f0dcff'], ['#ffffff', '#fff6d8'], ['#ff8ad0', '#ffe0f2']];
  function fwCanvas(){
    if (FW.cv) return;
    var c = document.createElement('canvas');
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000;';
    document.body.appendChild(c);
    FW.cv = c; FW.ctx = c.getContext('2d');
    place(c);   /* fq-fx-under-v1 */
    function fitFw(){ var r = window.devicePixelRatio || 1; c.width = innerWidth * r; c.height = innerHeight * r; FW.ctx.setTransform(r, 0, 0, r, 0, 0); }
    fitFw(); window.addEventListener('resize', fitFw);
  }
  function fwSound(kind){
    var a = aud(); if (!a) return; var t = a.currentTime;
    if (kind === 'launch') {
      var o = a.createOscillator(), g = a.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(1800, t + 1.0);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 1.1);
    } else if (kind === 'boom') {
      hit(a, t, 0.95, 1.6, 110, 'lowpass'); hit(a, t, 0.5, 0.5, 400, 'lowpass');
      for (var i = 0; i < 20; i++) hit(a, t + 0.35 + Math.random() * 1.2, 0.05 + Math.random() * 0.08, 0.03, 3000 + Math.random() * 3000);
    }
  }
  function fwLaunch(delay){
    setTimeout(function(){
      if (!FW.on) return;
      var W = innerWidth, H = innerHeight;
      var x = W * (0.1 + Math.random() * 0.8), ty = H * (0.1 + Math.random() * 0.38);
      FW.shells.push({ x: x, y: H + 10, vx: (Math.random() - 0.5) * 1.2, vy: -Math.sqrt(2 * 0.13 * (H - ty)), trail: [],
                       col: FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)],
                       type: ['peony', 'peony', 'willow', 'ring', 'double'][Math.floor(Math.random() * 5)] });
      fwSound('launch');
    }, delay);
  }
  function fwBurst(s){
    var n = s.type === 'ring' ? 120 : 210, base = Math.min(innerWidth, innerHeight) / 68 * (FW.big ? 1.35 : 1), tilt = Math.random() * Math.PI;
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2, sp = base * (0.55 + Math.random() * 0.55);
      if (s.type === 'ring') { ang = (i / n) * Math.PI * 2; sp = base; }
      var vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp; if (s.type === 'ring') vy *= Math.cos(tilt);
      var willow = s.type === 'willow';
      FW.parts.push({ x: s.x, y: s.y, vx: vx, vy: vy, life: 1, decay: willow ? 0.0055 : 0.010 + Math.random() * 0.007,
                      col: willow ? '#ffcf6b' : (i % 3 === 0 ? s.col[1] : s.col[0]), trail: [], tl: willow ? 14 : 6,
                      drag: willow ? 0.965 : 0.955, g: willow ? 0.045 : 0.06, glitter: Math.random() < 0.3 });
    }
    if (s.type === 'double') {
      var c2 = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)][0];
      for (var j = 0; j < 70; j++) {
        var a2 = Math.random() * Math.PI * 2, sp2 = base * 0.45 * (0.6 + Math.random() * 0.4);
        FW.parts.push({ x: s.x, y: s.y, vx: Math.cos(a2) * sp2, vy: Math.sin(a2) * sp2, life: 1, decay: 0.014, col: c2, trail: [], tl: 5, drag: 0.95, g: 0.06, glitter: false });
      }
    }
    FW.glows.push({ x: s.x, y: s.y, r: base * 9, life: 1, col: s.col[0] });
    fwSound('boom');
  }
  function fwFrame(){
    var c = FW.ctx, W = innerWidth, H = innerHeight;
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (var i = FW.shells.length - 1; i >= 0; i--) {
      var s = FW.shells[i];
      s.trail.push([s.x, s.y]); if (s.trail.length > 10) s.trail.shift();
      s.x += s.vx; s.y += s.vy; s.vy += 0.13;
      c.strokeStyle = 'rgba(255,220,160,.8)'; c.lineWidth = 2.2; c.beginPath();
      c.moveTo(s.trail[0][0], s.trail[0][1]); for (var k = 1; k < s.trail.length; k++) c.lineTo(s.trail[k][0], s.trail[k][1]); c.lineTo(s.x, s.y); c.stroke();
      if (s.vy >= -0.5) { fwBurst(s); FW.shells.splice(i, 1); }
    }
    for (var p = FW.parts.length - 1; p >= 0; p--) {
      var q = FW.parts[p];
      q.trail.push([q.x, q.y]); if (q.trail.length > q.tl) q.trail.shift();
      q.vx *= q.drag; q.vy = q.vy * q.drag + q.g; q.x += q.vx; q.y += q.vy; q.life -= q.decay;
      if (q.life <= 0) { FW.parts.splice(p, 1); continue; }
      c.globalAlpha = Math.max(0, q.life) * (q.glitter && Math.random() < 0.35 ? 0.25 : 1); c.strokeStyle = q.col; c.lineWidth = 3.2 * Math.max(0.45, q.life);
      c.beginPath(); c.moveTo(q.trail[0][0], q.trail[0][1]); for (var m = 1; m < q.trail.length; m++) c.lineTo(q.trail[m][0], q.trail[m][1]); c.lineTo(q.x, q.y); c.stroke();
    }
    for (var gI = FW.glows.length - 1; gI >= 0; gI--) {
      var gw = FW.glows[gI]; gw.life -= 0.06; if (gw.life <= 0) { FW.glows.splice(gI, 1); continue; }
      var grd = c.createRadialGradient(gw.x, gw.y, 0, gw.x, gw.y, gw.r); grd.addColorStop(0, gw.col); grd.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = gw.life * 0.45; c.fillStyle = grd; c.beginPath(); c.arc(gw.x, gw.y, gw.r, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    if (FW.on || FW.shells.length || FW.parts.length || FW.glows.length) requestAnimationFrame(fwFrame); else c.clearRect(0, 0, W, H);
  }
  function fireworks(sec, big){
    fwCanvas(); FW.big = !!big;
    var wasOn = FW.on; FW.on = true; FW.until = Date.now() + sec * 1000;
    var t = 0;
    if (big) {                    // 2〜3発ずつ、間をあけずに。最後に12発の連発
      while (t < sec * 1000 - 2200) { fwLaunch(t); fwLaunch(t + 140); if (Math.random() < 0.6) fwLaunch(t + 300); t += 380 + Math.random() * 320; }
      for (var f2 = 0; f2 < 12; f2++) fwLaunch(sec * 1000 - 2100 + f2 * 110);
    } else if (sec <= 3) {        // 小さく3発
      fwLaunch(0); fwLaunch(500); fwLaunch(1000);
    } else {
      while (t < sec * 1000 - 1500) { fwLaunch(t); if (Math.random() < 0.45) fwLaunch(t + 120); t += 450 + Math.random() * 450; }
      for (var f = 0; f < 5; f++) fwLaunch(sec * 1000 - 1400 + f * 90);
    }
    setTimeout(function(){ if (Date.now() >= FW.until) FW.on = false; }, sec * 1000);
    if (!wasOn) requestAnimationFrame(fwFrame);
  }
  /* 画面がピカッと光る */
  function flash(times){
    var d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483001;pointer-events:none;background:#fff;opacity:0;transition:opacity .12s;';
    document.body.appendChild(d);
    var n = 0;
    (function one(){ d.style.opacity = '.85'; setTimeout(function(){ d.style.opacity = '0'; if (++n < times) setTimeout(one, 180); else setTimeout(function(){ d.remove(); }, 300); }, 110); })();
  }
  /* == 演出の10段階（景品の「演出」の番号）==
     見た目：c=紙ふぶき rb=虹色の紙ふぶき fl=光る回数 fw=花火の秒 big=大玉 hold=表示する秒
     音（お祭り・福引き）：b=鐘の回数 tk=太鼓 cl=拍手の秒 cd=拍手の人数 ch=歓声の秒 ff=ファンファーレ（1等・特賞だけ） */
  var LV = {
    1:  { b: 2,  c: 0,                        hold: 6,  name: 'ふつう' },
    2:  { b: 4,  c: 60,                       hold: 6,  name: 'ガランガラン' },
    3:  { b: 6,  c: 110, cl: 1.5, cd: 25,      hold: 6,  name: '紙ふぶき・拍手' },
    4:  { b: 6,  c: 160, cl: 2,   cd: 40,      hold: 6,  name: '金のふち' },
    5:  { b: 8,  c: 180, cl: 2.5, cd: 50, tk: 'don',    fl: 1,         hold: 7,  name: 'ピカッ・ドン' },
    6:  { b: 8,  c: 180, cl: 2.5, cd: 60, tk: 'dondon', fl: 1, fw: 3, ch: 1.6,  hold: 8,  name: '小さな花火・歓声' },
    7:  { b: 10, c: 200, cl: 3,   cd: 70, tk: 'dondon', fl: 2, fw: 7, ch: 2,    hold: 10, name: '花火' },
    8:  { b: 12, c: 220, rb: 1, cl: 3.5, cd: 90, tk: 'roll', fl: 2, fw: 10, ch: 2.4, hold: 12, name: '虹・太鼓の連打' },
    9:  { b: 16, c: 260, rb: 1, cl: 4,   cd: 110, tk: 'roll', fl: 3, fw: 12, big: 1, ch: 3, ff: 1, hold: 14, name: '1等（ファンファーレ）' },
    10: { b: 24, c: 260, rb: 1, cl: 5,   cd: 130, tk: 'long', fl: 3, fw: 16, big: 1, ch: 3.5, ff: 1, hold: 18, name: '特賞（ファンファーレ）' }
  };
  function lvOf(w){ return Math.max(1, Math.min(10, (w && w.rarity) | 0 || 1)); }
  function lvClass(L){ return L >= 8 ? 4 : L >= 6 ? 3 : L >= 4 ? 2 : 1; }   // ふちの色（1＝ふつう 2＝金 3＝オレンジ 4＝虹）
  function celebrate(w){
    var L = lvOf(w), s = LV[L];
    place(cv); if (FW.cv) place(FW.cv);   /* fq-fx-under-v1 */
    if (s.c) confetti(s.c, !!s.rb);
    if (s.tk) taiko(s.tk);                                      // ドン！
    bell(s.b);                                                  // ガランガラン！
    if (s.fl) flash(s.fl);
    if (s.cl) setTimeout(function(){ clap(s.cl, s.cd); }, 350); // 拍手
    if (s.ch) setTimeout(function(){ cheer(s.ch, 0.5); }, 250); // わーっ！
    if (s.ff) setTimeout(fanfare, s.tk === 'long' ? 2200 : 1700);   // 1等・特賞はファンファーレ
    if (s.fw) fireworks(s.fw, !!s.big);
    if (L >= 9) setTimeout(function(){ confetti(220, true); clap(3, 90); }, 2600);   // もう一度
  }
  window.fqCelebrate = function(L){ try{ celebrate({ rarity: L }); }catch(e){} };
})();
