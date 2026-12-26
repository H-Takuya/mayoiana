/* 効果音。音声ファイルは使わず、Web Audio でその場で合成する。どの出来事で鳴らすかは ui.js の run() で決める */
{
  // 1音 = [波形, 始めの高さHz, 終わりの高さHz, 開始秒, 長さ秒, 音量]。noise は高さを中心にした雑音
  const N = 'noise', R = 'triangle', I = 'sine';
  const SE = {
    hit: [[N, 1100, 500, 0, .07, .3], [R, 300, 150, 0, .09, .13]],
    kill: [[R, 420, 130, 0, .2, .17], [N, 700, 250, .02, .16, .22]],
    hurt: [[R, 260, 120, 0, .18, .2], [N, 500, 250, 0, .1, .28]],
    got: [[I, 660, 660, 0, .06, .11], [I, 990, 990, .05, .1, .11]],
    lv: [[R, 523, 523, 0, .1, .13], [R, 659, 659, .08, .1, .13], [R, 784, 784, .16, .1, .13], [R, 1047, 1047, .24, .2, .13]],
    fly: [[N, 1500, 600, 0, .15, .3]],
    flash: [[N, 1600, 200, 0, .3, .32], [R, 200, 80, 0, .25, .14]],
    floor: [[R, 330, 310, 0, .09, .16], [R, 262, 245, .09, .09, .16], [R, 208, 190, .18, .12, .16]],
    warn: [[R, 440, 440, 0, .08, .18], [R, 330, 330, .08, .08, .18], [R, 440, 440, .16, .1, .18]],
    pay: [[I, 880, 880, 0, .06, .11], [I, 1175, 1175, .06, .16, .11]],
    clear: [[R, 523, 523, 0, .14, .13], [R, 659, 659, .12, .14, .13], [R, 784, 784, .24, .14, .13], [R, 1047, 1047, .36, .5, .13], [I, 659, 659, .36, .5, .07]],
    dead: [[R, 330, 325, 0, .2, .17], [R, 262, 257, .18, .2, .17], [R, 196, 160, .36, .45, .18]]
  };
  const GAP = { got: .25 }, MAX = 4; // 同じ音の最短間隔(秒。ほかは .08)と、同時に鳴らす数
  let ctx = null, master, noise, muted = false, live = [], last = {};

  // ブラウザの制限で、音は利用者の操作の中でしか始められない
  function wake() {
    if (muted || document.hidden) return;
    try {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        const c = new C(); master = c.createGain(); master.connect(c.destination);
        noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate); const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
        ctx = c;
      }
      ctx.resume()?.catch?.(() => { });
    } catch { }
  }
  function tone(out, t, [w, f, f2, at, len, vol]) {
    const s = t + at, e = s + len, v = ctx.createGain(); let o, p;
    if (w === N) { o = ctx.createBufferSource(); o.buffer = noise; const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = .8; p = b.frequency; o.connect(b).connect(v); }
    else { o = ctx.createOscillator(); o.type = w; p = o.frequency; o.connect(v); }
    p.setValueAtTime(f, s); p.exponentialRampToValueAtTime(f2, e);
    v.gain.setValueAtTime(0, s); v.gain.linearRampToValueAtTime(vol, s + .005); v.gain.exponentialRampToValueAtTime(.001, e);
    v.connect(out); o.start(s); o.stop(e);
  }
  function play(name, delay = 0) {
    if (muted || !ctx || !SE[name]) return;
    try {
      const t = ctx.currentTime + .01 + delay; if (t - last[name] < (GAP[name] || .08)) return; last[name] = t;
      live = live.filter(v => v.end > t); if (live.length >= MAX) live.shift().out.gain.setTargetAtTime(0, t, .008); // 古い音から消す
      const out = ctx.createGain(); out.connect(master); SE[name].forEach(n => tone(out, t, n));
      live.push({ out, end: t + Math.max(...SE[name].map(n => n[3] + n[4])) });
    } catch { }
  }
  // 指で触れたときは、離した時点で初めて許可が下りるので pointerup も見る
  for (const k of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(k, wake, true);
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) try { ctx.suspend()?.catch?.(() => { }); } catch { } else wake(); });

  window.Sound = { play, get muted() { return muted; }, set muted(v) { if (muted === !!v) return; muted = !!v; if (ctx) master.gain.value = muted ? 0 : 1; wake(); } };
}
