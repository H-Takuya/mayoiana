/* 画面と入力。ゲームの規則は engine.js 側にだけ置く */
{
  const E = window.Engine, { W, H, DIRS, ITEMS, MONS, id } = E, $ = i => document.getElementById(i);
  const cv = $('cv'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('mayoiana.' + k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('mayoiana.' + k) : localStorage.setItem('mayoiana.' + k, JSON.stringify(v)); } catch { } } };
  let S, vis, view = new Map(), cam = { x: 0, y: 0 }, fx = [], sel = -1, pickFor = -1, slotFor = -1, picks = [], shown = -1, aim = null, marks = [], trip = null, T = 48, vw = 0, vh = 0, playing = false, last = 0, dirty = true, gate = false;

  /* ---- 状態の反映 ---- */
  const valid = s => s && s.v === 1 && s.map?.length === W * H && !s.over;
  function load(s) {
    S = s; S.p.gold ??= 0; S.p.due ??= 0; S.shop ??= null; E.fillFake(S); // 店や壺ができる前のキャッシュも続きから遊べる
    view.clear(); fx = []; sel = pickFor = -1; aim = trip = null; openGate(false); vis = E.visible(S); cam = { x: S.p.x, y: S.p.y }; sync(); }
  function save() { store.set('save', S.over ? null : S); }
  function run(o) {
    const fl = S.floor, r = E.act(S, o);
    vis = E.visible(S); if (S.floor !== fl) { view.clear(); cam = { x: S.p.x, y: S.p.y }; trip = null; }
    const t = performance.now(); let lag = 0;
    for (const e of S.ev) {
      if (e.t === 'fly') { fx.push({ ...e, s: t + lag, d: 60 + 28 * E.dist(e.a, e.b) }); lag += 60; }
      else if (e.t === 'jump') view.delete(e.u);
      else fx.push({ ...e, dir: e.d, s: t + lag, d: e.t === 'lunge' ? 130 : e.t === 'poof' ? 350 : 650 });
    }
    // 出来事と効果音の対応。同じ音は1回だけ、起きた順に少しずらす
    const SE = { poof: 'kill', lv: 'lv', fly: 'fly', flash: 'flash', got: 'got', floor: 'floor', house: 'warn', trap: 'warn', pay: 'pay', smash: 'kill' };
    [...new Set([...S.ev.map(e => e.t === 'num' ? e.me ? 'hurt' : 'hit' : SE[e.t]), S.over])].filter(Boolean).forEach((n, i) => Sound.play(n, i * .07));
    if (S.ev.some(e => e.t === 'num' && e.me || e.t === 'house' || e.t === 'jump')) trip = null;
    sync(); save(); if (S.over) finish(); else if (r === 'gate' || S.ev.some(e => e.t === 'gate')) openGate(true);
    return r;
  }
  function sync() {
    const p = S.p; dirty = true;
    $('fl').textContent = `${S.loop > 1 ? `${S.loop}周目 ` : ''}地下${S.floor}階`; $('lv').textContent = `Lv${p.lv}`; $('hp').textContent = `HP ${p.hp}/${p.mhp}`; $('hpb').style.width = Math.max(0, p.hp / p.mhp * 100) + '%';
    $('hpb').style.background = p.hp < p.mhp * .3 ? '#ffd66b' : '#fff'; $('food').textContent = `満腹 ${p.food}%`;
    $('st').textContent = [`切手 ${p.gold}枚`, `攻${Math.round(E.pAtk(S))} 守${E.pDef(S)}`, p.str ? `ちから${p.str > 0 ? '+' : ''}${p.str}` : '', p.conf ? '混乱' : '', p.haste ? '俊足' : ''].filter(Boolean).join(' ');
    $('log').innerHTML = S.log.slice(-4).map(l => `<li class="${l.c || ''} ${l.n < S.turn - 1 ? 'old' : ''}">${l.t}</li>`).join('');
    $('bSt').textContent = p.x === S.stairs.x && p.y === S.stairs.y ? E.GATES.includes(S.floor) ? '出口' : '下りる' : '階段へ'; const w = plan(), n = S.p.inv[arrows()]?.n; $('bHit').innerHTML = w.a === 'use' ? `撃つ<small>矢 ${n}本</small>` : `攻撃<small>${n ? '長押しで矢' : '矢なし'}</small>`; bag(); slots(); shopBar();
  }
  const might = it => { const w = E.power(S, it); return !w ? '' : `${ITEMS[it.id].k === 'weapon' ? '攻' : '守'}${w.n}${it.eq ? '' : `(今より${w.diff > 0 ? '+' : ''}${w.diff})`}`; };
  function shopBar() { // 商品の上、または未払いがあるときだけ出す
    const it = E.itemAt(S, S.p.x, S.p.y)?.it, on = !!it?.debt, due = E.unpaid(S), ok = E.trading(S);
    $('shop').hidden = !on && !due; $('shopt').textContent = [on ? `${E.itemName(S, it)} ${might(it)} 切手${it.debt}枚` : '', due ? `未払い ${due}枚` : ''].filter(Boolean).join(' / ');
    $('sBuy').hidden = !on || !ok; $('sBuy').disabled = on && it.debt > S.p.gold; $('sTake').hidden = !on; $('sPay').hidden = !due || !ok; $('sPay').disabled = due > S.p.gold;
  }
  const verb = k => ({ weapon: '装備', shield: '装備', herb: '飲む', letter: '読む', staff: '振る', arrow: '撃つ', food: '食べる', pot: '入れる' })[k];
  const potPick = () => pickFor >= 0 && ITEMS[S.p.inv[pickFor]?.id]?.k === 'pot';
  const fuse = it => it.in ? E.fusion(S, it) : null;
  // スマホでは操作ボタンをかばんの下端に固定し、選んだ行が隠れないようにずらす。PCでは行のすぐ下に開く
  function dock() {
    const L = $('list'), m = L.querySelector('.more'), row = L.querySelector('[aria-expanded=true]'), fix = m && getComputedStyle(m).position === 'absolute';
    $('bag').classList.toggle('act', !!fix); L.style.paddingBottom = fix ? m.offsetHeight + 'px' : ''; if (sel === shown) return; shown = sel; if (!row || !m) return;
    if (!fix) return m.scrollIntoView({ block: 'nearest' });
    const r = row.getBoundingClientRect(), top = L.getBoundingClientRect().top, low = m.getBoundingClientRect().top;
    if (r.bottom > low - 4) L.scrollTop += r.bottom - low + 4; else if (r.top < top) L.scrollTop -= top - r.top;
  }
  function bag() {
    const inv = S.p.inv; if (!potPick()) picks = []; $('cnt').textContent = slotFor >= 0 ? '枠に入れる道具を選ぶ' : potPick() ? `入れる物を選ぶ ${picks.length}/${inv[pickFor].n}` : pickFor >= 0 ? '対象を選ぶ' : `${inv.length}/${E.BAG}`; if (sel >= inv.length) sel = -1;
    $('bag').classList.toggle('pick', potPick()); $('close').textContent = potPick() ? 'やめる' : '閉じる';
    const focus = document.activeElement?.closest?.('#list') && document.activeElement.dataset.f;
    $('list').innerHTML = inv.map((it, i) => {
      const d = ITEMS[it.id], kn = E.known(S, it);
      return `<button class="it" data-i="${i}" data-f="i${i}" aria-expanded="${i === sel}"${slotFor >= 0 && !canSlot(it) || potPick() && !E.canPut(S, inv[pickFor], it) ? ' disabled' : ''}>${svgSprite(d.k)}<span class="${kn ? '' : 'un'}">${E.itemName(S, it)}${might(it) ? ` <small>${might(it)}</small>` : ''}</span>${picks.includes(i) ? `<em class="no">${picks.indexOf(i) + 1}</em>` : ''}${it.debt ? `<em class="debt">未払い ${it.debt}枚</em>` : ''}${it.eq || i === arrows() && !S.p.nobow ? '<em>装備中</em>' : ''}</button>` +
        (i === sel ? `<div class="more"><p>${kn ? d.d : d.k === 'pot' ? 'まだ正体がわからない。何か入れるとわかる。' : 'まだ正体がわからない。'}${fuse(it) ? `<br><b>${fuse(it).out.map(t => E.itemName(S, t)).join('、')}ができる。</b>` : ''}</p>${it.in?.length ? `<ul>${it.in.map((t, j) => `<li><span>${E.itemName(S, t)}</span>${it.id === 'keep' ? `<button data-a="out" data-j="${j}" data-f="out${j}">取り出す</button>` : ''}</li>`).join('')}</ul>` : ''}<div>${[...(it.id === 'ward' ? [] : d.k === 'pot' ? [...(fuse(it) ? [['fuse', '合成する']] : []), ...(it.n > 0 ? [['use', '入れる']] : []), ...(it.in.length ? [['empty', it.id === 'keep' ? '全部出す' : '割って取り出す']] : [])] : [['use', it.eq ? '外す' : verb(d.k)]]), ...(i === arrows() ? [['bow', S.p.nobow ? '装備' : '外す']] : []), ...(L => it.id === 'ward' ? L.reverse() : L)([['throw', '投げる'], ['drop', it.debt ? '置いて返す' : '置く']]), ...(E.trading(S) && !it.debt && !it.eq ? [['sell', it.in?.length ? '売る' : `売る ${E.sellPrice(it)}枚`]] : [])].map(([a, t]) => `<button data-a="${a}" data-f="${a}">${t}</button>`).join('')}</div></div>` : '');
    }).join('') + (potPick() ? `<div class="more"><div><button data-a="put" data-f="put"${picks.length ? '' : ' disabled'}>${picks.length ? `${picks.length}個入れる` : '入れる物を選ぼう'}</button></div></div>` : '');
    dock();
    if (focus) $('list').querySelector(`[data-f="${focus}"]`)?.focus();
  }
  const openBag = v => { $('bag').classList.toggle('open', v); if (!v) slotFor = -1; if (!v && potPick()) pickFor = -1; if (!v && pickFor >= 0) { const i = pickFor; pickFor = -1; run({ a: 'use', i, j: i }); } if (!v) { sel = -1; bag(); document.activeElement?.blur(); } };
  /* ---- 道具の枠(スマホ) ----
     S.p.quick に道具の種類を3つまで覚える。1回の冒険ごとに空から始める(次の冒険へ持ち越すと、名前の組み合わせから正体がわかってしまう) */
  const canSlot = it => ['herb', 'letter', 'staff', 'food'].includes(ITEMS[it.id].k);
  // 飲むと損な草は投げる。立入禁止の手紙は置く。正体がわかるまでは普通に使う
  const slotAct = it => !E.known(S, it) ? 'use' : ['poison', 'sleepy', 'dizzy'].includes(it.id) ? 'throw' : it.id === 'ward' ? 'drop' : 'use';
  const slotItem = n => { const L = S.p.inv.filter(t => t.id === S.p.quick?.[n] && !t.debt && !(ITEMS[t.id].k === 'staff' && E.known(S, t) && t.n < 1)); return L[0]; };
  function slots() {
    $('slots').querySelectorAll('[data-q]').forEach((b, n) => {
      const k = S.p.quick?.[n], it = slotItem(n); b.classList.toggle('none', !it);
      if (!k) { b.innerHTML = '<b>+</b><span>道具の枠</span>'; b.setAttribute('aria-label', `道具の枠${n + 1}。空き`); return; }
      const c = S.p.inv.filter(t => t.id === k && !t.debt).length, name = it ? E.itemName(S, it) : E.known(S, { id: k }) ? ITEMS[k].name : S.fake[k];
      const what = it ? { use: verb(ITEMS[k].k), throw: '投げる', drop: '置く' }[slotAct(it)] + (c > 1 ? ` ×${c}` : '') : 'なし';
      b.innerHTML = `<i>${svgSprite(ITEMS[k].k)}<small>${what}</small></i><span>${name}</span>`; b.setAttribute('aria-label', `${name} ${what}`);
    });
  }
  function choose(n) { if (blocked()) return; trip = null; unaim(); if (!S.p.inv.some(canSlot)) return tell('枠に入れられる道具がない。草、手紙、杖、パンを入れられる。'); openBag(true); slotFor = n; sel = -1; bag(); }
  function quick(n) { if (blocked()) return; const it = slotItem(n); if (!it) return choose(n); trip = null; unaim(); spend(slotAct(it), S.p.inv.indexOf(it)); }
  function spend(a, i) { // 使う・投げる・置く。方向や対象が要るときは続けて聞く
    const k = ITEMS[S.p.inv[i].id].k;
    if (a === 'throw' || a === 'use' && (k === 'staff' || k === 'arrow')) { openBag(false); fire(a, i); return; }
    if (run({ a, i }) === 'pick') { pickFor = i; sel = -1; picks = []; $('bag').classList.add('open'); bag(); $('list').querySelector('button:enabled')?.focus(); return; }
    openBag(false);
  }
  $('list').onclick = e => {
    const b = e.target.closest('button'); if (!b || !playing) return; trip = null;
    if (b.dataset.i) {
      const i = +b.dataset.i;
      if (slotFor >= 0) { const q = S.p.quick ||= [], k = S.p.inv[i].id, o = q.indexOf(k); if (o >= 0) q[o] = null; q[slotFor] = k; openBag(false); slots(); save(); return; }
      if (potPick()) { const at = picks.indexOf(i); if (at >= 0) picks.splice(at, 1); else if (picks.length < S.p.inv[pickFor].n) picks.push(i); bag(); return; }
      if (pickFor >= 0) { if (i === pickFor) return; const k = pickFor; pickFor = -1; run({ a: 'use', i: k, j: i }); openBag(false); return; }
      sel = sel === i ? -1 : i; bag(); return;
    }
    const i = sel, a = b.dataset.a;
    if (a === 'put') { const k = pickFor, j = picks; pickFor = -1; run({ a: 'use', i: k, j }); openBag(false); return; }
    if (a === 'bow') { S.p.nobow = S.p.nobow ? 0 : 1; tell(S.p.nobow ? '矢を外した。攻撃ボタンでは撃たない。' : '矢を装備した。離れた敵は攻撃ボタンで撃てる。'); save(); return; }
    if (b.dataset.j) { run({ a, i, j: +b.dataset.j }); openBag(false); return; }
    spend(a, i);
  };
  // 当たる敵が1体だけならすぐ使い、それ以外は方向を選ぶ。射程は engine.js の zap と throwItem に合わせる
  function fire(a, i) {
    marks = S.p.conf ? [] : E.targets(S, a === 'use' && ITEMS[S.p.inv[i].id].k === 'staff' ? 12 : 10);
    if (marks.length === 1) { run({ a, i, d: marks[0].d }); return; }
    aim = { a, i }; $('aimt').textContent = `${E.itemName(S, S.p.inv[i])}: 方向を選ぶ`; $('aim').hidden = false; dirty = true;
  }
  const unaim = () => { aim = null; $('aim').hidden = true; dirty = true; };
  $('aimx').onclick = unaim; $('close').onclick = () => openBag(false);

  function mute(v) { Sound.muted = v; store.set('mute', v); $('snd').textContent = v ? '音なし' : '音あり'; $('snd').setAttribute('aria-pressed', !v); }
  const flipMute = () => { mute(!Sound.muted); Sound.play('got'); };
  mute(!!store.get('mute')); $('snd').onclick = e => { flipMute(); if (e.detail) e.currentTarget.blur(); };

  /* ---- 移動 ---- */
  const danger = () => E.foes(S).some(m => m.sleep < 1);
  const blocked = () => !playing || gate || pickFor >= 0 || slotFor >= 0;
  function go(d) { if (blocked()) return; trip = null; if (aim) { const o = { ...aim, d }; unaim(); run(o); return; } run({ a: 'move', d }); }
  function travel(x, y) { if (blocked()) return; if (E.route(S, x, y) < 0) return; trip = { x, y, first: true }; }
  function dash(d) { if (blocked()) return; if (aim) return go(d); trip = { d, first: true, room: E.roomOf(S, S.p.x, S.p.y) }; }
  const tell = t => { S.log.push({ n: S.turn, t }); sync(); };
  // 方向ボタン: 目の前に何かあるか敵がいれば1歩、それ以外は走る
  function pad(d) {
    if (blocked()) return; const x = S.p.x + DIRS[d][0], y = S.p.y + DIRS[d][1];
    if (aim || S.p.conf || danger() || E.monAt(S, x, y) || E.trapAt(S, x, y)?.seen) go(d); else dash(d);
  }
  function explore() {
    if (blocked()) return; if (trip && !trip.rest) { trip = null; return; } trip = null; unaim();
    if (danger()) return tell('敵がいる間は、自動では歩けない。');
    trip = { auto: true, first: true, saw: new Set(E.foes(S).map(m => m.u)) };
  }
  // HPが満タンになるまで足踏みを続ける。長押しで繰り返してよいときだけ偽を返す
  const canRest = () => S.p.hp < S.p.mhp && !S.p.conf && !danger();
  function rest() {
    if (blocked()) return true; if (trip?.rest) { trip = null; return true; } trip = null; unaim();
    if (danger()) { tell('敵がいる間は休めない。'); return true; }
    if (!canRest()) { act('wait'); return false; }
    if (!S.p.food) { tell('空腹でHPが回復しない。休む前に何か食べよう。'); return true; }
    trip = { rest: true, first: true, saw: new Set(E.foes(S).map(m => m.u)) }; return true;
  }
  function restStep(t) {
    const p = S.p, food = p.food; t.first = false;
    if (!run({ a: 'wait' }) || !canRest() || p.food !== food && (p.food === 20 || !p.food) || E.foes(S).some(m => !t.saw.has(m.u))) trip = null;
  }
  function autoStep(t) {
    const p = S.p, r = E.explore(S);
    if (r.d == null) { trip = null; if (t.first || r.stuck) tell(r.stuck ? '敵かわなが道をふさいでいる。自分で進もう。' : noStairs() ? `この階は探索しつくした。${noStairs()}` : 'この階は探索しつくした。「下りる」で次の階へ。'); return; }
    const met = S.shop?.met, food = p.food, fl = S.floor; t.first = false;
    if (!run({ a: 'move', d: r.d, auto: 1 }) || p.conf || S.floor !== fl || S.shop?.met !== met || p.food !== food && (p.food === 20 || !p.food)) { trip = null; return; }
    if (E.foes(S).some(m => !t.saw.has(m.u))) trip = null; // 眠っている敵でも、初めて見たら止まる
  }
  function stepTrip() {
    const p = S.p; if (S.over || !trip) return; const t = trip;
    if (!t.first && danger()) { trip = null; return; }
    if (t.auto) return autoStep(t); if (t.rest) return restStep(t);
    let d = t.d;
    if (d == null) { d = E.route(S, t.x, t.y); if (d < 0) { trip = null; return; } }
    else if (!t.first) {
      const room = E.roomOf(S, p.x, p.y); if (room !== t.room || p.x === S.stairs.x && p.y === S.stairs.y) { trip = null; return; }
      if (room >= 0 && [(d + 2) % 8, (d + 6) % 8].some(i => d % 2 === 0 && E.pass(S, p.x, p.y, i) && E.roomOf(S, p.x + DIRS[i][0], p.y + DIRS[i][1]) < 0)) { trip = null; return; } // 横に出口
      if (room < 0) { // 通路は道なりに曲がり、分かれ道で止まる
        const back = (d + 4) % 8, ways = [0, 2, 4, 6].filter(i => i !== back && E.pass(S, p.x, p.y, i));
        if (ways.length !== 1) { trip = null; return; } d = t.d = ways[0];
      }
    }
    const x = p.x + DIRS[d][0], y = p.y + DIRS[d][1], tr = E.trapAt(S, x, y);
    if (E.monAt(S, x, y) && !(t.first && t.d == null) || tr && tr.seen) { trip = null; return; }
    t.first = false; const n = p.inv.length;
    if (!run({ a: 'move', d, auto: t.d == null && (x !== t.x || y !== t.y) }) || p.conf || t.d != null && (p.inv.length !== n || S.ev.some(e => e.t === 'got'))) trip = null;
  }
  const noStairs = () => S.stairs.x >= 0 ? '' : S.mons.some(m => MONS[m.k].boss) ? { 10: '小包は番人が持っている。', 20: '階段は鏡の番人が守っている。', 30: '主を倒そう。' }[S.floor] : '番人が落とした物を拾おう。';
  // 出口の階で、帰るか進むかを選ぶ
  function openGate(on) {
    gate = on; $('gate').hidden = !on; if (!on) return; trip = null; unaim(); openBag(false);
    const L = E.heirloom(S).gear.length, next = E.GATES.find(f => f > S.floor);
    $('gt').innerHTML = `<b>${S.floor === E.GOAL ? '小包を回収した' : `地下${S.floor}階の出口`}</b><br>帰れば、武器と盾(${L}個)を次の冒険へ引き継げる。<br>進むと、${next ? `次に帰れるのは地下${next}階` : `地下${E.LAST}階まで出口はない`}。倒れると全部失う。`;
    $('gStay').focus({ preventScroll: true }); // 連打で決めてしまわないよう、害のない「まだ残る」を選んでおく
  }
  const leave = go => { openGate(false); document.activeElement?.blur(); if (go) run({ a: 'stairs', go }); };
  $('gHome').onclick = () => leave('home'); $('gDeep').onclick = () => leave('deeper'); $('gStay').onclick = () => leave();
  const stairs = () => { if (blocked()) return; const { x, y } = S.stairs; if (S.p.x === x && S.p.y === y) run({ a: 'stairs' }); else if (x >= 0 && S.seen[id(x, y)]) travel(x, y); else { S.log.push({ n: S.turn, t: noStairs() || '階段はまだ見つけていない。' }); sync(); } };
  const deal = a => { if (blocked()) return; trip = null; unaim(); run({ a }); document.activeElement?.blur(); };
  $('sBuy').onclick = () => deal('buy'); $('sTake').onclick = () => deal('take'); $('sPay').onclick = () => deal('pay');
  const act = a => { if (blocked()) return; trip = null; unaim(); run({ a }); };
  const arrows = () => S.p.inv.findIndex(t => t.id === 'arrow' && !t.debt);
  const near = L => L.sort((a, b) => !!a.m.sleep - !!b.m.sleep || E.dist(a.m, S.p) - E.dist(b.m, S.p) || a.m.hp - b.m.hp)[0]; // 起きている敵、近い敵の順
  function shoot() { // 当たる敵がいれば最も近い敵へ。いなければ方向を選ぶ(暗い通路の奥へ撃つとき用)
    if (blocked()) return; trip = null; unaim(); const i = arrows();
    if (i < 0) return tell(S.p.inv.some(t => t.id === 'arrow') ? '未払いの矢しかない。撃つならかばんから選ぼう。' : '木の矢を持っていない。');
    const t = !S.p.conf && near(E.targets(S, 10)); if (t) run({ a: 'use', i, d: t.d }); else fire('use', i);
  }
  /* 攻撃ボタンが次に何をするか。隣の敵を殴る > 装備中の矢で撃つ > 正面を攻撃(わな調べ)
     S.p.nobow が真なら矢を外している */
  function plan() {
    const p = S.p; if (p.conf) return { a: 'hit' };
    const by = E.foes(S).map(m => ({ m, d: E.dirTo(p, m) })).filter(t => E.dist(t.m, p) === 1 && E.pass(S, p.x, p.y, t.d));
    if (by.length) return { a: 'hit', d: (by.find(t => t.d === p.dir) || near(by)).d };
    const i = p.nobow ? -1 : arrows(), t = i >= 0 && near(E.targets(S, 10).filter(({ m }) => m.sleep || MONS[m.k].ab !== 'parry' && !m.guard)); // 弾かれる相手には撃たない
    return t ? { a: 'use', i, d: t.d } : { a: 'hit' };
  }
  function strike() { if (blocked()) return; trip = null; unaim(); run(plan()); }

  // 指: 払えばその方向へ移動、離すまで動かなければタップ。マウス: 押した時点でタップ
  let swipe = null;
  cv.onpointerdown = e => {
    if (e.pointerType === 'mouse') { if (!e.button) tap(e); return; }
    if (swipe || blocked()) return; swipe = { i: e.pointerId, x: e.clientX, y: e.clientY, was: !!trip }; trip = null; // 歩いている間に触れたら止まる
  };
  cv.onpointermove = e => {
    if (swipe?.i !== e.pointerId || swipe.done) return; const x = e.clientX - swipe.x, y = e.clientY - swipe.y; if (Math.hypot(x, y) < 26) return;
    swipe.done = true; // 通路は縦横なので、斜めは45度の前後17度だけに絞る
    const q = Math.atan2(y, x) * 180 / Math.PI + 90, a = (q + 360) % 90, base = Math.floor(((q + 360) % 360) / 90) * 2;
    pad((base + (a < 28 ? 0 : a > 62 ? 2 : 1)) % 8);
  };
  cv.onpointerup = e => { if (swipe?.i !== e.pointerId) return; const s = swipe; swipe = null; if (!s.done && !s.was) tap(e); };
  cv.onpointercancel = e => { if (swipe?.i === e.pointerId) swipe = null; };
  function tap(e) {
    if (blocked()) return; const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - vw / 2) / T + cam.x + .5), y = Math.floor((e.clientY - r.top - vh / 2) / T + cam.y + .5), dx = x - S.p.x, dy = y - S.p.y;
    if (trip) { trip = null; return; }
    const mx = (e.clientX - r.left - MX) / MS, my = (e.clientY - r.top - 10) / MS;
    if (!aim && mx >= -1 && my >= -1 && mx <= W && my <= H + 1) { // ミニマップ: いちばん近い既知の床へ
      let b = -1, bd = 36; for (let i = 0; i < W * H; i++) if (S.seen[i] && S.map[i]) { const q = (i % W + .5 - mx) ** 2 + (((i / W) | 0) + .5 - my) ** 2; if (q < bd) { bd = q; b = i; } }
      if (b >= 0) travel(b % W, (b / W) | 0); return;
    }
    if (!dx && !dy) { if (aim) return; if (x === S.stairs.x && y === S.stairs.y) stairs(); else act('wait'); return; }
    if (aim) return go((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 10) % 8);
    const far = !S.p.nobow && !S.p.conf && Math.max(Math.abs(dx), Math.abs(dy)) > 1 && arrows() >= 0 && E.targets(S, 10).find(t => t.m.x === x && t.m.y === y);
    if (far) { run({ a: 'use', i: arrows(), d: far.d }); return; } // 離れた敵をタップ = 撃つ
    if (Math.max(Math.abs(dx), Math.abs(dy)) === 1) return go(E.dirTo(S.p, { x, y }));
    if (x >= 0 && y >= 0 && x < W && y < H && S.seen[id(x, y)]) travel(x, y);
  }
  // 長押しで繰り返すボタン。f が真を返したら繰り返さない
  function hold(b, f) {
    let t = 0; const stop = () => { clearTimeout(t); t = 0; };
    b.onpointerdown = e => { e.preventDefault(); stop(); if (f()) return; const again = () => { if (danger()) return stop(); if (!trip && f()) return stop(); t = setTimeout(again, 95); }; t = setTimeout(again, 320); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.onclick = e => { if (!e.detail) f(); }; b.oncontextmenu = e => e.preventDefault();
  }
  const names = ['上', '右上', '右', '右下', '下', '左下', '左', '左上'];
  $('dirs').innerHTML = [7, 0, 1, 6, -1, 2, 5, 4, 3].map(d => d < 0 ? '<span></span>' : `<button data-d="${d}" aria-label="${names[d]}"><svg viewBox="0 0 20 20"><path d="M10 2l7 13H3z" fill="currentColor" transform="rotate(${d * 45} 10 10)"/></svg></button>`).join('');
  $('dirs').querySelectorAll('button').forEach(b => hold(b, () => pad(+b.dataset.d)));
  hold($('bWait'), () => danger() ? act('wait') : rest());
  function press(b, short, long) { // 短押しと長押しで別の動き
    let t = 0, did = false; const stop = () => clearTimeout(t);
    b.onpointerdown = () => { stop(); did = false; t = setTimeout(() => { did = true; long(); }, 400); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.onclick = e => { if (!e.detail || !did) short(); }; b.oncontextmenu = e => e.preventDefault();
  }
  press($('bHit'), strike, shoot); // 長押しで矢を1本撃つ
  $('slots').querySelectorAll('[data-q]').forEach((b, n) => press(b, () => quick(n), () => choose(n))); // 長押しで入れ替え
  // 画面の好み。冒険とは別にブラウザに残す
  const OPT = { dirs: ['oDirs', '方向ボタンを出す', '方向ボタンを隠す'], flip: ['oFlip', '左手用の配置にする', '右手用の配置にする'] };
  for (const k in OPT) {
    const [b, off, on] = OPT[k], show = v => { document.body.classList.toggle(k, v); $(b).textContent = v ? on : off; };
    show(!!store.get(k)); $(b).onclick = () => { const v = !store.get(k); store.set(k, v || null); show(v); };
  }
  $('bSt').onclick = stairs; $('bEx').onclick = explore; $('bBag').onclick = () => { trip = null; openBag(true); };
  const KEY = { ArrowUp: 0, ArrowRight: 2, ArrowDown: 4, ArrowLeft: 6, Numpad8: 0, Numpad9: 1, Numpad6: 2, Numpad3: 3, Numpad2: 4, Numpad1: 5, Numpad4: 6, Numpad7: 7, KeyK: 0, KeyU: 1, KeyL: 2, KeyN: 3, KeyJ: 4, KeyB: 5, KeyH: 6, KeyY: 7 };
  const RING = { KeyW: 0, KeyE: 1, KeyD: 2, KeyC: 3, KeyX: 4, KeyZ: 5, KeyA: 6, KeyQ: 7 }; // S を囲む8キー。Shift と同時なら移動、方向選択中はそのまま方向
  function step(box, n) { const a = [...box.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled), i = a.indexOf(document.activeElement); a[i < 0 ? 0 : (i + n + a.length) % a.length]?.focus(); }

  /* ---- コントローラー ----
     ボタン番号は標準配列(位置で決まる)。Switch Proコントローラーでは 0=B 1=A 2=Y 3=X */
  const PAD = { 0: 'back', 1: 'ok', 2: 'explore', 3: 'bag', 4: 'wait', 5: 'shoot', 6: 'stairs', 8: 'mute', 9: 'take' };
  let held = new Set(), stick = -1, stickAt = 0, moved = false, nextAt = 0, padOn = false, repeat = true;
  function padDir(p) {
    const b = i => !!p.buttons[i]?.pressed; let x = b(15) - b(14), y = b(13) - b(12);
    if (!x && !y) { const [u = 0, v = 0] = p.axes; if (Math.hypot(u, v) > .55) return (Math.round(Math.atan2(v, u) / (Math.PI / 4)) + 10) % 8; }
    return x || y ? E.dirTo({ x: 0, y: 0 }, { x, y }) : -1;
  }
  function padMove(d, one) { // 真を返したら押し続けても繰り返さない
    if (!$('over').hidden) { step($('go'), d > 0 && d < 5 ? 1 : -1); return true; }
    if (gate) { step($('gate'), d > 0 && d < 5 ? 1 : -1); return true; }
    const box = $('bag').classList.contains('open') || document.activeElement?.closest?.('#bag');
    if (box) { if (d % 4 === 0) step($('bag'), d === 0 ? -1 : 1); else if (d % 4 === 2) step($('bag'), d === 6 ? -1 : 1); return false; }
    if (aim) { go(d); return true; }
    if (danger() || one) { go(d); return danger(); }
    if (!trip) pad(d); return false;
  }
  function padPress(n) {
    const f = document.activeElement, on = PAD[n]; if (!on) return;
    if (!$('over').hidden) { if (on === 'ok') (f?.closest?.('#go button') || $($('plus').hidden ? 'neww' : 'plus')).click(); return; }
    if (gate) { if (on === 'back') leave(); else if (on === 'ok') (f?.closest?.('#gate button') || $('gStay')).click(); return; }
    const inBag = $('bag').classList.contains('open') || f?.closest?.('#bag');
    if (on === 'back') { if (trip) trip = null; else if (aim) unaim(); else if (inBag) openBag(false); else rest(); return; }
    if (inBag) { if (on === 'ok') { if (f?.closest?.('#bag')) { f.click(); if (f.dataset.i && sel >= 0) $('list').querySelector('.more [data-a]')?.focus(); } else step($('bag'), 0); if ($('bag').classList.contains('open') && !document.activeElement?.closest?.('#bag')) step($('bag'), 0); } else if (on === 'bag') openBag(false); return; }
    const p = S.p;
    if (on === 'ok') { if (aim) return; if (!$('sBuy').hidden && !$('shop').hidden) { if (!$('sBuy').disabled) deal('buy'); else tell('切手が足りない。'); } else if (!$('sPay').hidden && !$('shop').hidden && !$('sPay').disabled) deal('pay'); else if (p.x === S.stairs.x && p.y === S.stairs.y && !danger()) stairs(); else strike(); }
    else if (on === 'explore') explore(); else if (on === 'wait') act('wait'); else if (on === 'shoot') shoot(); else if (on === 'stairs') stairs(); else if (on === 'mute') flipMute();
    else if (on === 'take') { if (!$('shop').hidden && !$('sTake').hidden) deal('take'); }
    else if (on === 'bag') { trip = null; unaim(); openBag(true); $('list').querySelector('button')?.focus(); }
  }
  function pollPad(now) {
    let ps = []; try { ps = [...(navigator.getGamepads?.() || [])]; } catch { return; } // 使えない環境では何もしない
    const p = ps.find(q => q?.connected && q.buttons.length > 9); if (!p) { if (padOn) { padOn = false; held.clear(); document.body.classList.remove('padon'); } return; }
    if (!padOn) { padOn = true; held = new Set(p.buttons.flatMap((b, i) => b.pressed ? [i] : [])); document.body.classList.add('padon'); if (playing) tell('コントローラーがつながった。'); return; }
    p.buttons.forEach((b, i) => { if (b.pressed && !held.has(i)) { held.add(i); padPress(i); } else if (!b.pressed) held.delete(i); });
    // 斜めは2方向の同時押しなので、向きが 45ms 続いてから動く
    const d = padDir(p); if (d !== stick) { if (d < 0 && !moved && stick >= 0) padMove(stick, !!p.buttons[7]?.pressed); stick = d; // 45ms 未満の素早い入力も拾う
      stickAt = now; moved = false; repeat = true; }
    if (d < 0 || now - stickAt < 45) return;
    if (!moved) { moved = true; repeat = !padMove(d, !!p.buttons[7]?.pressed); nextAt = now + 320; }
    else if (repeat && now >= nextAt) { repeat = !padMove(d, !!p.buttons[7]?.pressed); nextAt = now + 110; }
  }
  // かばんをマウスで操作した後も、左手のキーを探索や攻撃に使えるようにする(キーで開いたときだけ、かばん用のキーになる)
  addEventListener('click', e => { if (e.detail && document.activeElement?.closest?.('#bag')) document.activeElement.blur(); });
  addEventListener('keydown', e => {
    if (!playing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM') { if (!e.repeat) flipMute(); return; }
    if (gate) {
      if (e.key === 'Escape') { e.preventDefault(); leave(); } else if (/^Arrow/.test(e.key) || e.code === 'KeyW' || e.code === 'KeyS') { e.preventDefault(); step($('gate'), /Up|Left/.test(e.key) || e.code === 'KeyW' ? -1 : 1); }
      else if (e.code === 'KeyF' && !e.repeat) { e.preventDefault(); document.activeElement?.closest?.('#gate button')?.click(); } return;
    }
    const inBag = document.activeElement?.closest?.('#bag');
    if (e.key === 'Escape') { trip = null; if (aim) unaim(); else openBag(false); return; }
    if (inBag) {
      if (e.code === 'KeyI' || e.code === 'KeyQ') { e.preventDefault(); document.activeElement.blur(); return openBag(false); }
      if (/^Arrow/.test(e.key) || e.code === 'KeyW' || e.code === 'KeyS') { step($('bag'), /Up|Left/.test(e.key) || e.code === 'KeyW' ? -1 : 1); e.preventDefault(); }
      if (e.code === 'KeyF' && !e.repeat) { e.preventDefault(); document.activeElement.click(); if (sel >= 0 && !document.activeElement?.closest?.('.more')) $('list').querySelector('.more button')?.focus(); }
      return;
    }
    const w = RING[e.code];
    if (w != null && (aim || e.shiftKey)) { e.preventDefault(); if (aim) { if (!e.repeat) go(w); } else if (!trip && !(e.repeat && danger())) pad(w); return; }
    const d = KEY[e.code];
    if (d != null) { e.preventDefault(); if (e.repeat && danger()) return; e.shiftKey ? !e.repeat && dash(d) : go(d); return; }
    if (e.key === '>' || e.code === 'KeyA') { if (!e.repeat) stairs(); return; }
    if (e.code === 'KeyO' || e.code === 'KeyD') { if (!e.repeat) explore(); return; }
    if (e.code === 'KeyR') { if (!e.repeat) rest(); return; }
    if (e.code === 'KeyF') { if (!e.repeat) strike(); return; }
    if (e.code === 'KeyE') { if (!e.repeat) shoot(); return; }
    if (e.code === 'KeyT' && !e.repeat || e.key === 'Enter' && !document.activeElement?.closest?.('button')) { const b = [$('sBuy'), $('sPay')].find(b => b.offsetParent && !b.disabled); if (b) { e.preventDefault(); b.click(); } return; }
    if (e.code === 'KeyG') return $('sTake').offsetParent && deal('take');
    if (e.code === 'KeyI' || e.code === 'KeyQ') { e.preventDefault(); openBag(true); $('list').querySelector('button')?.focus(); return; }
    if (e.key === '.' || e.code === 'Numpad5' || e.code === 'KeyS') { if (!(e.repeat && danger())) act('wait'); return; }
    if (e.key === ' ' && !e.repeat && !document.activeElement?.closest?.('button')) { e.preventDefault(); strike(); } // ボタンが選ばれていれば、標準どおりそのボタンを押す
  });

  /* ---- 描画 ---- */
  function size() { const r = cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1); vw = r.width; vh = r.height; cv.width = vw * q; cv.height = vh * q; g.setTransform(q, 0, 0, q, 0, 0); T = Math.round(Math.max(34, Math.min(64, vw / 11, Math.max(vh / 8, vw / 15)))); dirty = true; }
  // 壁の色: 地下1階から / 11階から / 21階から
  const WALL = [['#1c5558', '#3d8682', '#5fa79f', '#2b6b69', '#174a4d', '#7fb069'], ['#3a3560', '#625a96', '#8b82c2', '#4d4679', '#2f2b50', '#b08bd0'], ['#5a2a2c', '#96504a', '#c67b66', '#74393a', '#4a2224', '#e0a04c']];
  const hash = i => ((i * 2654435761) >>> 0) % 97;
  function tile(i, x, y, px, py) {
    const t = S.map[i], h = hash(i), C = WALL[S.floor > 20 ? 2 : S.floor > E.GOAL ? 1 : 0];
    if (t) {
      g.fillStyle = t === 1 ? (h % 5 ? '#e0c390' : '#d8b981') : '#b08e5e'; g.fillRect(px, py, T + 1, T + 1);
      g.fillStyle = t === 1 ? '#c9a86f' : '#94744a'; g.fillRect(px, py + T - 2, T + 1, 2); g.fillRect(px + (y % 2 ? T * .5 : 0), py, 2, T);
      if (h < 12) { g.fillStyle = 'rgba(90,60,30,.25)'; g.fillRect(px + T * .3, py + T * .4, T * .14, T * .09); g.fillRect(px + T * .55, py + T * .62, T * .09, T * .07); }
      if (y > 0 && !S.map[i - W]) { g.fillStyle = 'rgba(50,30,20,.3)'; g.fillRect(px, py, T + 1, T * .16); }
    } else {
      const face = y < H - 1 && S.map[i + W];
      g.fillStyle = C[0]; g.fillRect(px, py, T + 1, T + 1);
      if (face) {
        g.fillStyle = C[1]; g.fillRect(px, py + T * .32, T + 1, T * .68 + 1); g.fillStyle = C[2]; g.fillRect(px, py + T * .32, T + 1, 3);
        g.fillStyle = C[3]; g.fillRect(px, py + T * .64, T + 1, 2); g.fillRect(px + T * .3, py + T * .35, 2, T * .3); g.fillRect(px + T * .72, py + T * .66, 2, T * .34);
        if (h < 14) { g.fillStyle = C[5]; g.fillRect(px + T * .1, py + T * .32, T * .5, T * .1); g.fillRect(px + T * .2, py + T * .4, T * .12, T * .14); }
      } else if (h < 30) { g.fillStyle = C[4]; g.fillRect(px + T * .2, py + T * .3, T * .4, T * .2); }
    }
  }
  function stairsAt(px, py) { for (let n = 0; n < 5; n++) { g.fillStyle = ['#7d8f8c', '#637573', '#495b5a', '#304241', '#182827'][n]; g.fillRect(px + T * (.12 + n * .03), py + T * (.12 + n * .155), T * (.76 - n * .06), T * .155); } g.strokeStyle = '#17282b'; g.lineWidth = 3; g.strokeRect(px + T * .1, py + T * .1, T * .8, T * .8); }
  function trapMark(k, px, py) {
    const c = T / 2; g.save(); g.translate(px + c, py + c); g.lineWidth = 2.5; g.strokeStyle = '#17282b'; g.fillStyle = { pit: '#17282b', mine: '#4b5355', dart: '#a5682f', spin: '#6a4a86', gas: '#5b8f6a', warp: '#3f87a0', rust: '#c8662f' }[k];
    g.beginPath(); g.ellipse(0, 0, T * .36, T * .3, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${T * .34}px "M PLUS Rounded 1c",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText({ pit: '穴', mine: '爆', dart: '矢', spin: '回', gas: '眠', warp: '飛', rust: '錆' }[k], 0, 1); g.restore();
  }
  function glide(u, o, dt) { let v = view.get(u); if (!v) view.set(u, v = { x: o.x, y: o.y, f: false }); const k = calm ? 1 : 1 - Math.exp(-dt / 38); v.x += (o.x - v.x) * k; v.y += (o.y - v.y) * k; if (Math.abs(o.x - v.x) + Math.abs(o.y - v.y) < .01) { v.x = o.x; v.y = o.y; } else dirty = true; const dx = DIRS[o.dir][0]; if (dx) v.f = dx < 0; return v; }
  function body(u, name, o, now, dt, X, Y) {
    const v = glide(u, o, dt); let x = v.x, y = v.y;
    for (const e of fx) if (e.t === 'lunge' && e.u === u && now > e.s) { const k = Math.sin(Math.min(1, (now - e.s) / e.d) * Math.PI) * .35; const D = DIRS[e.dir]; x += D[0] * k; y += D[1] * k; }
    const bob = calm || o.sleep ? 0 : Math.sin(now / 260 + u) * T * .02, big = !!MONS[name]?.boss, s = T * (big ? 1.5 : 1.08);
    drawSprite(g, name, X(x) - T * (big ? .25 : .04), Y(y) - T * (big ? .6 : .18) - (o.wind === 1 ? T * .12 : 0) + bob, s, v.f); return [X(x), Y(y)];
  }
  function frame(now) {
    requestAnimationFrame(frame); if (S) pollPad(now); if (!S || !vw || !playing && !dirty) return;
    const dt = Math.min(60, now - last); if (dt < 15) return; last = now;
    if (trip && playing && now - (frame.t || 0) > 45) { frame.t = now; stepTrip(); }
    const wt = trip?.rest ? '止める' : canRest() ? '休む' : '足踏み'; if ($('bWait').textContent !== wt) $('bWait').textContent = wt;
    dirty = false; fx = fx.filter(e => now < e.s + e.d);
    const p = S.p, me = glide(0, p, dt), ck = calm ? 1 : 1 - Math.exp(-dt / 70); cam.x += (me.x - cam.x) * ck; cam.y += (me.y - cam.y) * ck;
    const X = x => Math.round((x - cam.x - .5) * T + vw / 2), Y = y => Math.round((y - cam.y - .5) * T + vh / 2);
    g.fillStyle = '#0b2628'; g.fillRect(0, 0, vw, vh);
    const x0 = Math.max(0, Math.floor(cam.x - vw / T / 2 - 1)), x1 = Math.min(W - 1, Math.ceil(cam.x + vw / T / 2 + 1)), y0 = Math.max(0, Math.floor(cam.y - vh / T / 2 - 1)), y1 = Math.min(H - 1, Math.ceil(cam.y + vh / T / 2 + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = id(x, y); if (S.seen[i]) tile(i, x, y, X(x), Y(y)); }
    if (S.shop) { // 店の敷物
      const r = S.rooms[S.shop.room], m = T * .14; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (S.seen[id(x, y)]) { g.fillStyle = (x + y) % 2 ? '#a83a35' : '#96302d'; g.fillRect(X(x), Y(y), T + 1, T + 1); }
      if (S.seen[id(r.x, r.y)]) { g.strokeStyle = '#ffd66b'; g.lineWidth = 3; g.strokeRect(X(r.x) + m, Y(r.y) + m, r.w * T - m * 2, r.h * T - m * 2); }
    }
    if (S.stairs.x >= 0 && S.seen[id(S.stairs.x, S.stairs.y)]) stairsAt(X(S.stairs.x), Y(S.stairs.y));
    for (const t of S.traps) if (t.seen && S.seen[id(t.x, t.y)]) trapMark(t.t, X(t.x), Y(t.y));
    for (const o of S.items) if (S.seen[id(o.x, o.y)]) drawSprite(g, ITEMS[o.it.id].k, X(o.x) + T * .2, Y(o.y) + (o.it.debt ? T * .06 : T * .2), T * .6);
    for (const o of S.items) if (o.it.debt && S.seen[id(o.x, o.y)]) label(o.it.debt, X(o.x) + T / 2, Y(o.y) + T * .83, '#ffe9a8', Math.max(13, T * .27));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = id(x, y); if (S.seen[i] && !vis[i]) { g.fillStyle = 'rgba(11,38,40,.52)'; g.fillRect(X(x), Y(y), T + 1, T + 1); } }
    // 向いている方向
    if (aim) { g.fillStyle = 'rgba(216,53,42,.5)'; for (let d = 0; d < 8; d++) if (E.pass(S, p.x, p.y, d)) { g.beginPath(); g.arc(X(p.x + DIRS[d][0]) + T / 2, Y(p.y + DIRS[d][1]) + T / 2, T * .3, 0, 7); g.fill(); } }
    else { g.save(); g.translate(X(me.x) + T / 2, Y(me.y) + T / 2); g.rotate(p.dir * Math.PI / 4); g.fillStyle = '#d8352a'; g.beginPath(); g.moveTo(0, -T * .74); g.lineTo(T * .11, -T * .58); g.lineTo(-T * .11, -T * .58); g.fill(); g.restore(); }
    for (const m of S.mons) if (vis[id(m.x, m.y)]) for (const { x, y } of E.zone(S, m)) { g.fillStyle = 'rgba(216,53,42,.42)'; g.fillRect(X(x) + 2, Y(y) + 2, T - 4, T - 4); } // 番人の攻撃が届く範囲
    const all = S.mons.filter(m => vis[id(m.x, m.y)]).map(m => ({ u: m.u, n: m.k, o: m })); all.push({ u: 0, n: 'hero', o: p }); all.sort((a, b) => a.o.y - b.o.y);
    for (const m of S.mons) if (!vis[id(m.x, m.y)]) view.delete(m.u);
    for (const a of all) {
      const [x, y] = body(a.u, a.n, a.o, now, dt, X, Y), m = a.o;
      if (a.u && m.hp < m.mhp) { g.fillStyle = '#17282b'; g.fillRect(x + T * .14, y + T * .96, T * .72, 6); g.fillStyle = '#d8352a'; g.fillRect(x + T * .14 + 1, y + T * .96 + 1, (T * .72 - 2) * m.hp / m.mhp, 4); }
      const tag = m.sleep ? 'Zz' : m.guard ? '鏡' : m.conf ? '?' : a.u && m.slow ? '…' : ''; if (tag) label(tag, x + T * .85, y - T * .02, '#fff', T * .32);
    }
    if (aim) for (const { m } of marks) { g.strokeStyle = '#17282b'; g.lineWidth = 7; g.beginPath(); g.arc(X(m.x) + T / 2, Y(m.y) + T / 2, T * .56, 0, 7); g.stroke(); g.strokeStyle = '#ffd66b'; g.lineWidth = 4; g.stroke(); } // 当たる敵
    // 灯り
    const L = g.createRadialGradient(vw / 2, vh / 2, T * 2.5, vw / 2, vh / 2, Math.max(vw, vh) * .7); L.addColorStop(0, 'rgba(255,214,107,.10)'); L.addColorStop(.35, 'rgba(11,38,40,0)'); L.addColorStop(1, 'rgba(11,38,40,.55)'); g.fillStyle = L; g.fillRect(0, 0, vw, vh);
    for (const e of fx) {
      const k = (now - e.s) / e.d; if (k < 0) continue;
      if (e.t === 'num') label(e.n, X(e.x) + T / 2, Y(e.y) + T * .1 - k * T * .5, e.me ? '#ffab98' : '#fff', T * .46);
      if (e.t === 'lv') label('レベルアップ', X(e.x) + T / 2, Y(e.y) - T * .3 - k * T * .4, '#ffd66b', T * .36);
      if (e.t === 'poof') { g.fillStyle = `rgba(248,237,214,${1 - k})`; for (let n = 0; n < 6; n++) { g.beginPath(); g.arc(X(e.x) + T / 2 + Math.cos(n) * k * T * .6, Y(e.y) + T / 2 + Math.sin(n * 1.05) * k * T * .6, T * .16 * (1 - k * .6), 0, 7); g.fill(); } }
      if (e.t === 'fly') { const x = X(e.a.x + (e.b.x - e.a.x) * k) + T / 2, y = Y(e.a.y + (e.b.y - e.a.y) * k) + T / 2, n = SPRITES[e.k] ? e.k : ITEMS[e.k].k, a = Math.atan2(e.b.y - e.a.y, e.b.x - e.a.x) + (n === 'arrow' ? Math.PI / 4 : 0); g.save(); g.translate(x, y); g.rotate(a); drawSprite(g, n, -T * .3, -T * .3, T * .6); g.restore(); }
      if (e.t === 'flash' && !calm) { g.fillStyle = `rgba(255,255,255,${.4 * (1 - k)})`; g.fillRect(0, 0, vw, vh); }
      if (e.t === 'floor') { g.fillStyle = `rgba(11,38,40,${1 - k})`; g.fillRect(0, 0, vw, vh); }
    }
    mini();
  }
  function label(t, x, y, c, s) { g.font = `400 ${s}px "Dela Gothic One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#17282b'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); }
  let MX = 0, MS = 3; // ミニマップの左端と1マスの大きさ
  function mini() {
    const s = MS = vw > 700 ? 4 : 3, ox = MX = vw - W * s - 10, oy = 10, dot = (x, y, c, e = 0) => { g.fillStyle = c; g.fillRect(ox + x * s - e, oy + y * s - e, s + e * 2, s + e * 2); };
    g.fillStyle = 'rgba(11,38,40,.72)'; g.fillRect(ox - 4, oy - 4, W * s + 8, H * s + 8);
    for (let i = 0; i < W * H; i++) if (S.map[i] && S.seen[i]) dot(i % W, (i / W) | 0, S.map[i] === 1 ? '#5fa79f' : '#3d8682');
    for (const o of S.items) if (S.seen[id(o.x, o.y)]) dot(o.x, o.y, '#fff');
    if (S.stairs.x >= 0 && S.seen[id(S.stairs.x, S.stairs.y)]) dot(S.stairs.x, S.stairs.y, '#ffd66b', 1);
    for (const m of S.mons) if (vis[id(m.x, m.y)]) dot(m.x, m.y, E.calm(S, m) ? '#8fe0c0' : '#ff7a5c', 1);
    dot(S.p.x, S.p.y, '#fff', 1); g.strokeStyle = '#d8352a'; g.lineWidth = 2; g.strokeRect(ox + S.p.x * s - 2, oy + S.p.y * s - 2, s + 4, s + 4);
  }

  /* ---- 表紙と結果 ---- */
  let scene = 'start';
  function art() {
    const c = $('art'); if ($('over').hidden) return; const r = c.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1), w = r.width, h = r.height; if (!w || !h) return; c.width = w * q; c.height = h * q; const a = c.getContext('2d'); a.scale(q, q);
    const dead = scene === 'dead', win = scene === 'clear', m = w / 2, u = Math.min(h, w * .62);
    const sky = a.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, dead ? '#12393c' : '#2f8a8a'); sky.addColorStop(1, dead ? '#1c5558' : '#bfe0c4'); a.fillStyle = sky; a.fillRect(0, 0, w, h);
    const hill = (y, k, f, n) => { a.fillStyle = f; a.beginPath(); a.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) a.lineTo(x, h * y - Math.sin(x / w * 6 * k + n) * h * .07 - Math.sin(x / w * 13 + n) * h * .025); a.lineTo(w, h); a.fill(); };
    hill(.42, .8, dead ? '#1a4a4d' : '#7fbfae', 1); hill(.56, 1, dead ? '#174246' : '#4c9a8e', 3);
    a.fillStyle = dead ? '#0f3336' : '#1c5558'; a.beginPath(); a.ellipse(m, h * 1.02, Math.max(w * .42, u * .85), h * .9, 0, Math.PI, 0); a.fill();
    a.fillStyle = dead ? '#174246' : '#3d8682'; a.beginPath(); a.ellipse(m - u * .06, h * 1.02, u * .72, h * .8, 0, Math.PI, 0); a.fill();
    a.fillStyle = '#0b2628'; a.beginPath(); a.ellipse(m, h, u * .6, h * .7, 0, Math.PI, 0); a.fill();
    a.fillStyle = dead ? '#7d6a4a' : '#e0c390'; a.beginPath(); a.ellipse(m, h * 1.06, Math.max(w * .6, u), h * .2, 0, Math.PI, 0); a.fill();
    const gl = a.createRadialGradient(m, h * .7, 0, m, h * .7, u * .55); gl.addColorStop(0, 'rgba(255,214,107,.6)'); gl.addColorStop(1, 'rgba(255,214,107,0)'); a.fillStyle = gl; a.fillRect(m - u, 0, u * 2, h);
    const D = (n, x, y, s, f) => drawSprite(a, n, m + u * x - u * s / 2, h - u * (y + s), u * s, f);
    D('bat', -.3, .4, .2); D('owl', .34, .12, .25, 1); D('goat', -.42, .07, .28); D('jelly', .52, .01, .22, 1); D('slug', -.66, .0, .17);
    if (dead) { D('letter', .06, .03, .16); D('weapon', -.12, .05, .2); } else { D('hero', 0, .03, .52); if (win) D('goal', .24, .02, .26); }
  }
  function records() { const r = store.get('rec') || []; $('rec').innerHTML = r.length ? '<li><b>これまでの記録</b></li>' + r.slice(0, 3).map((q, i) => `<li>${i + 1}位 ${q.ok ? +q.f >= E.LAST ? '完全踏破' : +q.f > E.GOAL ? `地下${+q.f}階から帰還` : '回収成功' : `地下${+q.f}階`} Lv${+q.lv} ${+q.t}ターン${q.loop > 1 ? ` (${+q.loop}周目)` : ''}</li>`).join('') : ''; }
  function cover(kind) {
    scene = kind; playing = false; trip = null; $('over').hidden = false; 
    $('neww').textContent = kind === 'start' ? '出発する' : 'もう一度出発する'; $('how').hidden = kind !== 'start';
    { if (kind === 'start') $('ot').textContent = '迷い穴の郵便屋'; if (kind === 'start') $('op').textContent = '入るたびに形が変わる地下迷宮。地下10階で番人が守る「宛先不明の小包」を回収してください。その先は、帰るか、さらに深く潜るかを選べます。'; }
    const c = heir(); $('plus').hidden = $('gear').hidden = !c; $('neww').classList.toggle('sub', !!c);
    if (c) { $('plus').textContent = `強くてニューゲーム(${c.loop}周目)`; $('neww').textContent = '初期装備で出発する'; $('gear').textContent = `引き継ぐ装備: ${c.gear.map(i => E.itemName(S, i)).join('、')}。使えるのは1回で、倒れると失います。`; }
    records(); $('over').scrollTop = 0; art(); $(c ? 'plus' : 'neww').focus({ preventScroll: true });
  }
  const heir = () => { const c = store.get('carry'), g = c?.gear?.filter?.(i => ['weapon', 'shield'].includes(ITEMS[i?.id]?.k) && Number.isFinite(i.plus)); return g?.length ? { loop: +c.loop || 2, gear: g } : null; };
  function finish() {
    const ok = S.over === 'clear', r = store.get('rec') || []; r.push({ ok, f: S.floor, lv: S.p.lv, t: S.turn, ...(S.loop > 1 && { loop: S.loop }) }); if (ok) store.set('carry', E.heirloom(S));
    r.sort((a, b) => b.f - a.f || b.ok - a.ok || (a.ok ? a.t - b.t : b.lv - a.lv)); store.set('rec', r.slice(0, 10)); playing = false; trip = null;
    $('ot').textContent = ok ? S.floor >= E.LAST ? '迷い穴、完全踏破' : S.floor > E.GOAL ? `地下${S.floor}階から帰還` : '小包、回収完了' : `地下${S.floor}階で力尽きた`;
    $('op').textContent = `${S.cause}${ok ? '' : '、力尽きた'}。Lv${S.p.lv}、${S.turn}ターン、倒した敵${S.kills}体。`;
    const mine = S; setTimeout(() => { if (S === mine) cover(ok ? 'clear' : 'dead'); }, 900);
  }
  function start(s) { openBagClosed(); load(s); $('over').hidden = true; playing = true; document.activeElement?.blur(); size(); save();
    if (!store.get('tip') && $('slots').offsetParent) { store.set('tip', 1); tell('盤面を指で払うと、その方向へ動く。「+」にはよく使う道具を入れられる。'); } }
  function openBagClosed() { $('bag').classList.remove('open'); $('aim').hidden = true; pickFor = slotFor = sel = -1; }
  let sure = 0; // 2回押しで確定
  $('reset').onclick = e => { if (!playing) return; if (sure) { sure = 0; e.target.textContent = '最初からやり直す'; store.set('save', null); start(E.create((Math.random() * 2 ** 31) | 0)); } else { e.target.textContent = 'もう一度押すと今の冒険を捨てます'; sure = setTimeout(() => { sure = 0; e.target.textContent = '最初からやり直す'; }, 3000); } };
  $('plus').onclick = () => { const c = heir(); if (!c) return; store.set('carry', null); start(E.create((Math.random() * 2 ** 31) | 0, c)); };
  $('neww').onclick = () => start(E.create((Math.random() * 2 ** 31) | 0));
  const ro = new ResizeObserver(() => { size(); art(); }); ro.observe($('stage')); ro.observe($('over'));
  document.fonts?.ready.then(() => { dirty = true; });

  function boot(d) {
    // セーブ操作はない。途中のキャッシュがあれば、そのまま続きから始める
    const s = valid(d?.S) && d.playing ? d.S : store.get('save');
    if (valid(s)) start(s); else { load(E.create((Math.random() * 2 ** 31) | 0)); cover('start'); } requestAnimationFrame(frame);
  }
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ S, playing })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
  window.game = { get S() { return S; }, run, load, start }; // 開発用: コンソールから状態を見る
}
