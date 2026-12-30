/* 迷いビルの郵便屋: ゲームロジック(描画・DOM 非依存)
   状態 S は素の JSON。act(S, 行動) が唯一の更新口で、乱数も S.r に持つため再現できる。
   バランス調整は ITEMS / MONS / 定数だけで済むようにしてある。 */
(function (root) {
  const W = 46, H = 31, CW = 15, CH = 10, GOAL = 10, LAST = 30, BAG = 20;
  const BOSS = { 10: 'warden', 20: 'mirror', 30: 'lord' }, GATES = [10, 15, 20, 25]; // 番人のいる階 / 帰るか進むかを選べる階
  const DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

  // k: 種類 / p: 店での値段(切手の枚数) / w: 出現の重み / v: 強さ
  const ITEMS = {
    knife: { k: 'weapon', name: 'ペーパーナイフ', p: 60, v: 2, w: 5, max: 10, d: '封筒を開けるための小刀。ないよりはまし。' },
    baton: { k: 'weapon', name: '樫の警棒', p: 160, v: 4, w: 5, max: 10, d: 'よくしなる棒。' },
    sword: { k: 'weapon', name: '鉄の剣', p: 400, v: 7, w: 3, min: 3, d: '頼りになる剣。' },
    shears: { k: 'weapon', name: '大裁ちばさみ', p: 800, v: 10, w: 1, min: 5, d: '荷ひもも鎧も断つ。' },
    cutter: { k: 'weapon', name: '封切りの大剣', p: 1500, v: 14, w: 2, min: 11, d: 'どんな封も断ち切る大剣。11階から先にだけある。' },
    bagsh: { k: 'shield', name: '革かばんの盾', p: 60, v: 2, w: 5, max: 10, d: 'かばんのふたを腕に巻いたもの。' },
    wood: { k: 'shield', name: '木箱の盾', p: 160, v: 4, w: 5, max: 10, d: '小包の木箱を割って作った盾。' },
    iron: { k: 'shield', name: '鉄の盾', p: 400, v: 7, w: 3, min: 3, d: '重いが固い。' },
    scale: { k: 'shield', name: '鱗の盾', p: 800, v: 10, w: 1, min: 5, d: '大トカゲの鱗を重ねた盾。' },
    fireg: { k: 'shield', name: '火よけの盾', p: 1300, v: 11, w: 3, min: 11, fire: 1, d: '火と爆発のダメージを半分にする。合成の壺でほかの盾に足すと、その効果も移る。' },
    steel: { k: 'shield', name: '鋼の盾', p: 1600, v: 14, w: 2, min: 16, d: '曇りのない鋼の盾。16階から先にだけある。' },
    heal: { k: 'herb', name: 'いやし草', p: 60, w: 16, d: 'HPを30回復。満タンなら最大HP+2。' },
    full: { k: 'herb', name: '特効草', p: 150, w: 6, d: 'HPを全回復。満タンなら最大HP+4。' },
    power: { k: 'herb', name: 'ちから草', p: 240, w: 4, d: 'ちからが1上がる。' },
    life: { k: 'herb', name: 'いのち草', p: 240, w: 3, d: '最大HPが6上がる。' },
    wise: { k: 'herb', name: 'ひらめき草', p: 400, w: 2, d: 'レベルが1上がる。' },
    haste: { k: 'herb', name: '俊足草', p: 90, w: 4, d: 'しばらく2倍の速さで動ける。' },
    warp: { k: 'herb', name: '飛び草', p: 90, w: 5, d: 'フロアのどこかへ飛ぶ。投げれば敵を飛ばせる。' },
    poison: { k: 'herb', name: 'どく草', p: 60, w: 5, d: '飲むと5ダメージ、ちから-1。投げれば敵を弱らせる。' },
    sleepy: { k: 'herb', name: 'ねむり草', p: 70, w: 4, d: '飲むと眠る。敵に投げるのが正しい使い方。' },
    dizzy: { k: 'herb', name: 'めまい草', p: 50, w: 4, d: '飲むと混乱する。投げれば敵が混乱する。' },
    ident: { k: 'letter', name: '鑑定の手紙', p: 60, w: 9, pick: 1, d: '持ち物をひとつ見分ける。' },
    edge: { k: 'letter', name: '剣みがきの手紙', p: 180, w: 7, d: '装備中の武器が+1。' },
    guard: { k: 'letter', name: '盾みがきの手紙', p: 180, w: 7, d: '装備中の盾が+1。' },
    seal: { k: 'letter', name: 'さび止めの手紙', p: 400, w: 5, min: 11, d: '装備中の盾が、二度とさびなくなる。引き継いだ後も続く。' },
    light: { k: 'letter', name: '見取り図の手紙', p: 80, w: 6, d: 'フロアの地図がわかる。' },
    bolt: { k: 'letter', name: 'いかずちの手紙', p: 150, w: 5, d: '見えている敵すべてに25ダメージ。' },
    lull: { k: 'letter', name: '子守唄の手紙', p: 120, w: 5, d: '見えている敵すべてを眠らせる。' },
    ward: { k: 'letter', name: '立入禁止の手紙', p: 300, w: 3, d: '足もとへ置くと、その上にいる間は直接攻撃されない。上から攻撃すると破れる。' },
    feast: { k: 'letter', name: 'ごちそうの手紙', p: 120, w: 3, pick: 1, d: '持ち物ひとつを大きなパンに変える。' },
    call: { k: 'letter', name: '呼び出し状', p: 40, w: 3, d: 'まわりに敵が集まってくる。' },
    blow: { k: 'staff', name: '突風の杖', p: 120, w: 5, d: '敵を吹き飛ばして5ダメージ。' },
    swap: { k: 'staff', name: '入れ替えの杖', p: 150, w: 4, d: '敵と自分の場所を入れ替える。' },
    slow: { k: 'staff', name: 'のろまの杖', p: 130, w: 4, d: '敵の動きを半分の速さにする。' },
    away: { k: 'staff', name: '転送の杖', p: 170, w: 4, d: '敵をフロアのどこかへ飛ばす。' },
    zap: { k: 'staff', name: 'いなずまの杖', p: 190, w: 4, d: '敵に20ダメージ。' },
    keep: { k: 'pot', name: '保存の壺', p: 200, w: 4, d: '入れた物を後で取り出せる。割っても中身は無事。' },
    merge: { k: 'pot', name: '合成の壺', p: 500, w: 2, d: '武器同士、盾同士を入れると、最初の物に修正値が足されて1つになる。割って取り出す。' },
    appraise: { k: 'pot', name: '見分けの壺', p: 160, w: 3, d: '入れた物の正体がわかる。割って取り出す。' },
    change: { k: 'pot', name: '変化の壺', p: 250, w: 2, d: '入れた物が別の道具に変わる。割って取り出す。' },
    arrow: { k: 'arrow', name: '木の矢', p: 5, w: 14, d: '離れた敵を撃てる。' },
    bread: { k: 'food', name: 'パン', p: 40, v: 50, w: 12, d: '満腹度が50回復。' },
    bigbread: { k: 'food', name: '大きなパン', p: 80, v: 100, w: 4, d: '満腹度が100回復。' },
    stamp: { k: 'money', name: '切手', w: 0, d: '' },
    parcel: { k: 'goal', name: '宛先不明の小包', w: 0, d: '' },
    crown: { k: 'goal', name: 'はじまりの消印', w: 0, d: '' }
  };
  // 正体不明の間の名前。手紙は読む以外の選択がなく、不明でも迷いどころにならないので最初から本当の名前で出す
  const FAKE = {
    herb: ['赤い草', '青い草', '白い草', '黄色い草', '黒い草', 'まだらの草', '丸い草', 'とがった草', 'しおれた草', 'におう草', 'ちぢれた草', '光る草'],
    staff: ['樫の杖', '竹の杖', '骨の杖', '真鍮の杖', '曲がった杖', 'ガラスの杖'],
    pot: ['素焼きの壺', '青磁の壺', '黒い壺', 'ひび入りの壺', 'しま模様の壺', 'ふたつきの壺']
  };
  // sp: 1ターンの行動回数 / f: 出現階 [最小, 最大] / deep: 11階から先の出現階(上るほど強くなる)
  const MONS = {
    slug: { name: 'ヌメコロ', hp: 6, atk: 3, def: 0, exp: 3, f: [1, 3] },
    bat: { name: 'よいどれコウモリ', hp: 5, atk: 4, def: 1, exp: 4, f: [1, 4], ab: 'erratic', d: 'ふらふら飛ぶ' },
    shroom: { name: 'カビ茸', hp: 11, atk: 5, def: 2, exp: 8, f: [2, 5], ab: 'weaken', d: 'ちからを下げる胞子' },
    goat: { name: '手紙くいヤギ', hp: 14, atk: 5, def: 3, exp: 12, f: [3, 7], ab: 'eat', d: '手紙を食べて逃げる' },
    weasel: { name: '矢いたち', hp: 14, atk: 6, def: 3, exp: 14, f: [3, 7], ab: 'shoot', d: '遠くから矢を撃つ' },
    jelly: { name: 'ちぎれゼリー', hp: 18, atk: 6, def: 1, exp: 12, f: [4, 7], ab: 'split', d: '殴ると分裂する' },
    imp: { name: 'さび小僧', hp: 19, atk: 7, def: 5, exp: 18, f: [4, 8], deep: [11, 24], ab: 'rust', d: '盾をさびさせる' },
    crab: { name: 'よろいガニ', hp: 20, atk: 10, def: 14, exp: 28, f: [5, 9], d: 'とにかく固い' },
    owl: { name: 'ねむりフクロウ', hp: 25, atk: 9, def: 6, exp: 32, f: [6, 9], deep: [11, 20], ab: 'sleep', d: '眠りをさそう' },
    wolf: { name: 'はやて狼', hp: 26, atk: 9, def: 6, exp: 38, f: [6, 10], deep: [11, 22], sp: 2, d: '2回行動' },
    lizard: { name: '火ふきトカゲ', hp: 42, atk: 14, def: 9, exp: 60, f: [8, 10], deep: [11, 17], ab: 'fire', fire: [10, 15], d: '遠くから火をふく' },
    golem: { name: '石の番人', hp: 52, atk: 17, def: 11, exp: 75, f: [8, 10], deep: [11, 17], d: '一撃が重い' },
    crow: { name: '荷ぬすみ鴉', hp: 38, atk: 18, def: 10, exp: 110, f: [99, 99], deep: [11, 22], ab: 'steal', d: '道具を盗んで逃げる。倒せば取り返せる' },
    knight: { name: '封蝋の騎士', hp: 55, atk: 23, def: 13, exp: 170, f: [99, 99], deep: [13, 30], ab: 'parry', d: '矢を弾く' },
    lamp: { name: '呼び子ランプ', hp: 36, atk: 16, def: 9, exp: 140, f: [99, 99], deep: [12, 30], ab: 'call', d: '仲間を呼ぶ。先に倒す' },
    bomb: { name: '爆弾だるま', hp: 45, atk: 19, def: 10, exp: 130, f: [99, 99], deep: [14, 30], ab: 'burst', d: '倒すと爆発する。離れて倒す' },
    ogre: { name: '鬼がわら', hp: 80, atk: 32, def: 12, exp: 230, f: [99, 99], deep: [17, 30], d: '一撃がとても重い' },
    drake: { name: '大火竜', hp: 90, atk: 29, def: 14, exp: 300, f: [99, 99], deep: [19, 30], ab: 'fire', fire: [22, 30], d: '離れていると強い火をふく' },
    warden: { boss: 1, name: '管理人', hp: 150, atk: 20, def: 9, exp: 0, f: [99, 99], d: '腕を振り上げたら離れる' },
    mirror: { boss: 1, name: '鏡の警備員', hp: 250, atk: 34, def: 13, exp: 0, f: [99, 99], d: '鏡を構えている間は攻撃しない' },
    lord: { boss: 1, name: 'ビルの主', hp: 300, atk: 36, def: 15, exp: 0, f: [99, 99], d: '赤い線の上から外れる' },
    keeper: { name: '店主', hp: 160, atk: 32, def: 13, exp: 300, f: [99, 99], sp: 2, d: '怒らせてはいけない' }
  };
  const TRAPS = { pit: '暴走エレベーター', mine: '地雷', dart: '矢のわな', spin: '回転床', gas: '眠りガス', warp: 'ワープ床', rust: 'さび水' };
  const NEED = [0, 0, 10, 26, 52, 92, 150, 235, 350, 500, 690, 930, 1230, 1600, 2050, 2600, 3300, 4200, 5300, 6700, 8500], MAXLV = 40;
  for (let n = 21; n <= MAXLV; n++) NEED[n] = Math.round(NEED[n - 1] + 1800 * Math.pow(1.12, n - 20));

  /* ---- 乱数と小物 ---- */
  function rnd(S) {
    S.r = (S.r + 0x6D2B79F5) | 0;
    let t = Math.imul(S.r ^ (S.r >>> 15), 1 | S.r);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ri = (S, a, b) => a + Math.floor(rnd(S) * (b - a + 1));
  const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
  function shuffle(S, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(S, 0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const id = (x, y) => y * W + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const open = (S, x, y) => inside(x, y) && S.map[id(x, y)] > 0;
  const say = (S, t, c) => { S.log.push({ n: S.turn, t, c }); if (S.log.length > 80) S.log.shift(); };
  const monAt = (S, x, y) => S.mons.find(m => m.hp > 0 && m.x === x && m.y === y);
  const itemAt = (S, x, y) => S.items.find(o => o.x === x && o.y === y);
  const trapAt = (S, x, y) => S.traps.find(o => o.x === x && o.y === y);
  const roomOf = (S, x, y) => S.rooms.findIndex(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
  const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  // 壁の角をはさんだ斜め移動・攻撃は不可
  const pass = (S, x, y, d) => { const [dx, dy] = DIRS[d]; return open(S, x + dx, y + dy) && (!(dx && dy) || (open(S, x + dx, y) && open(S, x, y + dy))); };
  const dirTo = (a, b) => { const x = Math.sign(b.x - a.x), y = Math.sign(b.y - a.y); return DIRS.findIndex(d => d[0] === x && d[1] === y); };
  const eq = (S, k) => S.p.inv.find(i => i.eq && ITEMS[i.id].k === k);
  const known = (S, it) => !FAKE[ITEMS[it.id].k] || S.ident[it.id];

  function itemName(S, it) {
    const d = ITEMS[it.id];
    if (d.k === 'money') return `${d.name} ${it.n}枚`;
    if (d.k === 'arrow') return `${d.name} ${it.n}本`;
    if (!known(S, it)) return S.fake[it.id] + (d.k === 'pot' ? `[${it.n}]` : '');
    if (d.k === 'weapon' || d.k === 'shield') return d.name + (it.plus ? (it.plus > 0 ? '+' : '') + it.plus : '') + (it.coat || it.fire ? `(${[it.coat && 'さびない', it.fire && '火よけ'].filter(Boolean).join('・')})` : '');
    if (d.k === 'staff' || d.k === 'pot') return `${d.name}[${it.n}]`;
    return d.name;
  }

  // 武器と盾の強さと、今の装備との差。ほかの道具は null
  function power(S, it) {
    const k = ITEMS[it.id].k; if (k !== 'weapon' && k !== 'shield') return null;
    const v = i => i ? ITEMS[i.id].v + i.plus : 0;
    return { n: v(it), diff: v(it) - v(eq(S, k)) };
  }

  function visible(S, from) {
    const p = from || S.p, v = new Uint8Array(W * H), r = S.rooms[roomOf(S, p.x, p.y)];
    let x0 = p.x - 1, y0 = p.y - 1, x1 = p.x + 1, y1 = p.y + 1;
    if (r) { x0 = r.x - 1; y0 = r.y - 1; x1 = r.x + r.w; y1 = r.y + r.h; }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y)) v[id(x, y)] = 1;
    return v;
  }
  function look(S) { const v = visible(S); for (let i = 0; i < v.length; i++) if (v[i]) S.seen[i] = 1; }

  // 目的地からの距離表。ok(i) が偽のマスは通らない。
  // 地形は階の間変わらないので、隣接表と ok なしの結果は地形ごとに覚えておく
  const memo = new WeakMap();
  function flow(S, tx, ty, ok) {
    let M = memo.get(S.map);
    if (!M) {
      M = { nb: S.map.map((t, i) => { const a = []; if (t) for (let d = 0; d < 8; d++) if (pass(S, i % W, (i / W) | 0, d)) a.push(i + DIRS[d][0] + DIRS[d][1] * W); return a; }), D: new Map() };
      memo.set(S.map, M);
    }
    const s = id(tx, ty); if (!ok && M.D.has(s)) return M.D.get(s);
    const D = new Int16Array(W * H).fill(-1), q = [s]; D[s] = 0;
    for (let h = 0; h < q.length; h++) for (const n of M.nb[q[h]]) if (D[n] < 0 && (!ok || ok(n))) { D[n] = D[q[h]] + 1; q.push(n); }
    if (!ok) M.D.set(s, D);
    return D;
  }

  /* ---- 生成 ---- */
  function newItem(S, only) {
    const pool = Object.entries(ITEMS).filter(([, d]) => d.w && (!d.min || S.floor >= d.min) && (!d.max || S.floor <= d.max) && (!only || only.includes(d.k)));
    let t = rnd(S) * pool.reduce((a, [, d]) => a + d.w, 0), key = pool[0][0];
    for (const [k, d] of pool) { t -= d.w; if (t < 0) { key = k; break; } }
    return makeItem(S, key);
  }
  function makeItem(S, key) {
    const k = ITEMS[key].k, it = { id: key };
    if (k === 'weapon' || k === 'shield') { it.plus = rnd(S) < .45 ? ri(S, -1, 2) : 0; if (S.floor > GOAL) it.plus += ri(S, 0, 1 + ((S.floor - GOAL) / 5 | 0)); } // 上の階ほど良い物が落ちている
    if (k === 'staff') it.n = ri(S, 4, 7);
    if (k === 'arrow') it.n = ri(S, 10, 20);
    if (k === 'pot') { it.n = ri(S, 3, 5); it.in = []; } // n: 残り容量
    return it;
  }
  const kinds = f => Object.keys(MONS).filter(k => { const r = f > GOAL ? MONS[k].deep : MONS[k].f; return r && f >= r[0] && f <= r[1]; });
  function newMon(S, x, y, kind, floor = S.floor) {
    if (!kind) kind = pick(S, kinds(floor));
    const K = MONS[kind], up = floor > GOAL && K.deep ? floor - K.deep[0] + 1 : 0, hp = Math.round(K.hp * (1 + up * .04)); // 11階から先は1階ごとに強くなる
    const m = { u: S.uid++, k: kind, x, y, hp, mhp: hp, sleep: 0, conf: 0, slow: 0, dir: 4 }; if (up) m.up = up;
    S.mons.push(m); return m;
  }
  function freeTile(S, test) {
    for (let n = 0; n < 500; n++) {
      const r = pick(S, S.rooms), x = ri(S, r.x, r.x + r.w - 1), y = ri(S, r.y, r.y + r.h - 1);
      if (S.p.x === x && S.p.y === y || monAt(S, x, y) || itemAt(S, x, y) || trapAt(S, x, y) || S.stairs.x === x && S.stairs.y === y) continue;
      if (S.shop && S.rooms[S.shop.room] === r) continue; // 店の中には何も湧かず、飛ばされもしない
      if (!test || test(x, y)) return { x, y };
    }
    return null;
  }
  function genFloor(S) {
    S.map = new Array(W * H).fill(0); S.seen = new Array(W * H).fill(0);
    S.rooms = []; S.items = []; S.traps = []; S.mons = []; S.stairs = { x: -1, y: -1 }; S.house = -1; S.since = 0; S.shop = null; clearDebt(S);
    const dig = (x, y, t) => { if (!S.map[id(x, y)]) S.map[id(x, y)] = t; };
    const cells = [], joints = shuffle(S, [0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, ri(S, 0, 2));
    for (let c = 0; c < 9; c++) {
      const cx = (c % 3) * CW, cy = ((c / 3) | 0) * CH;
      if (joints.includes(c)) { const o = { x: cx + ri(S, 5, 9), y: cy + ri(S, 3, 6), w: 1, h: 1 }; dig(o.x, o.y, 2); cells.push(o); continue; }
      const w = ri(S, 5, 11), h = ri(S, 4, 6), o = { x: cx + ri(S, 2, 13 - w), y: cy + ri(S, 2, 8 - h), w, h };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dig(o.x + x, o.y + y, 1);
      cells.push(o); S.rooms.push(o);
    }
    // 全域木 + 余分な通路少々 = 必ず全室つながる
    const edges = [];
    for (let c = 0; c < 9; c++) { if (c % 3 < 2) edges.push([c, c + 1]); if (c < 6) edges.push([c, c + 3]); }
    const g = cells.map((_, i) => i), find = i => g[i] === i ? i : find(g[i]);
    for (const [a, b] of shuffle(S, edges)) {
      const A = find(a), B = find(b);
      if (A === B && rnd(S) > .35) continue;
      g[A] = B;
      const p = cells[a], q = cells[b];
      if (b === a + 1) {
        const y1 = ri(S, p.y, p.y + p.h - 1), y2 = ri(S, q.y, q.y + q.h - 1), m = (b % 3) * CW;
        for (let x = p.x + p.w; x <= m; x++) dig(x, y1, 2);
        for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) dig(m, y, 2);
        for (let x = m; x < q.x; x++) dig(x, y2, 2);
      } else {
        const x1 = ri(S, p.x, p.x + p.w - 1), x2 = ri(S, q.x, q.x + q.w - 1), m = ((b / 3) | 0) * CH;
        for (let y = p.y + p.h; y <= m; y++) dig(x1, y, 2);
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) dig(x, m, 2);
        for (let y = m; y < q.y; y++) dig(x2, y, 2);
      }
    }
    if (S.floor >= 2 && !BOSS[S.floor]) { // 4階続けて店がなければ、次は必ず開こうとする
      if (rnd(S) < SHOP_RATE || (S.noshop || 0) >= 4) openShop(S);
      S.noshop = S.shop ? 0 : (S.noshop || 0) + 1;
    }
    Object.assign(S.p, freeTile(S));
    const home = roomOf(S, S.p.x, S.p.y), far = (x, y) => roomOf(S, x, y) !== home;
    const st = freeTile(S, far);
    if (!BOSS[S.floor]) S.stairs = st; else newMon(S, st.x, st.y, BOSS[S.floor]).sleep = 999; // 小包も、先へ進む階段も、番人を倒すまで出ない
    for (let n = ri(S, 5, 8), it; n > 0;) { const t = freeTile(S); it = newItem(S); if (t) S.items.push({ ...t, it }); if (ITEMS[it.id].k !== 'pot') n--; } // 壺は個数に数えない(ほかの道具を減らさない)
    for (let n = ri(S, 2, 4); n--;) { const t = freeTile(S); if (t) S.items.push({ ...t, it: stamps(S) }); }
    // 食料の救済: 3階続けて出なければ必ず置く
    S.nofood = S.items.some(o => ITEMS[o.it.id].k === 'food') ? 0 : S.nofood + 1;
    if (S.nofood >= 2) { const t = freeTile(S); if (t) S.items.push({ ...t, it: makeItem(S, 'bread') }); S.nofood = 0; }
    for (let n = ri(S, 1, 2 + (Math.min(S.floor, 14) >> 1)); n--;) { const t = freeTile(S); if (t) S.traps.push({ ...t, t: pick(S, Object.keys(TRAPS).filter(k => k !== 'pit' || !BOSS[S.floor] && !GATES.includes(S.floor))), seen: 0 }); }
    for (let n = ri(S, 4, 5 + (Math.min(S.floor, 16) >> 2)); n--;) { const t = freeTile(S, far); if (t) newMon(S, t.x, t.y).sleep = rnd(S) < .45 ? 999 : 0; }
    if (S.floor >= 3 && rnd(S) < .18) {
      const c = S.rooms.map((_, i) => i).filter(i => i !== home && !(S.shop && S.shop.room === i) && !S.mons.some(m => MONS[m.k].boss && roomOf(S, m.x, m.y) === i));
      S.house = pick(S, c); const inH = (x, y) => roomOf(S, x, y) === S.house;
      for (let n = 8; n--;) { const t = freeTile(S, inH); if (t) newMon(S, t.x, t.y).sleep = 999; }
      for (let n = 5; n--;) { const t = freeTile(S, inH); if (t) S.items.push({ ...t, it: newItem(S) }); }
    }
    look(S);
  }

  /* ---- 店 ----
     商品は it.debt(値段)が付いた道具。手に取ると debt ごとかばんに入り、使うと S.p.due に移る。
     壺に入れた商品と、物を入れた売り物の壺も due に移るので、壺の中に debt は残らない。
     未払い = かばん内の debt + due。未払いのまま店の部屋を出ると泥棒になる */
  const SHOP_RATE = .3; // 条件を満たす部屋がある階で店が開く確率
  const stamps = S => ({ id: 'stamp', n: ri(S, 12, 30) + S.floor * 7 });
  function price(it) {
    const d = ITEMS[it.id], n = it.id === 'arrow' ? it.n : 1;
    return Math.max(1, Math.round(d.p * n * (it.plus ? Math.max(.3, 1 + it.plus * .15) : 1) * (d.k === 'staff' ? .4 + it.n * .1 : d.k === 'pot' ? .6 + it.n * .1 : 1)));
  }
  const sellPrice = it => Math.max(1, Math.floor(price(it) * .4));
  const unpaid = S => S.p.due + S.p.inv.reduce((a, i) => a + (i.debt || 0), 0);
  const keeper = S => S.mons.find(m => m.k === 'keeper');
  const calm = (S, m) => m.k === 'keeper' && !!S.shop && !S.shop.mad;
  // 店主と取引できる状態か
  const trading = S => { const k = keeper(S); return !!(S.shop && !S.shop.mad && k && !k.sleep && !k.conf && roomOf(S, S.p.x, S.p.y) === S.shop.room); };
  function clearDebt(S) { S.p.due = 0; for (const i of S.p.inv) delete i.debt; for (const o of S.items) delete o.it.debt; }
  const charge = (S, it) => { if (it.debt) { S.p.due += it.debt; delete it.debt; } };
  function openShop(S) { // 出入口がちょうど1つの部屋だけが店になれる
    const c = [];
    S.rooms.forEach((r, n) => {
      const ex = [];
      for (let x = r.x; x < r.x + r.w; x++) for (const [y, py] of [[r.y - 1, r.y], [r.y + r.h, r.y + r.h - 1]]) if (open(S, x, y)) ex.push({ door: { x, y }, post: { x, y: py }, alt: [[x + 1, py], [x - 1, py]] });
      for (let y = r.y; y < r.y + r.h; y++) for (const [x, px] of [[r.x - 1, r.x], [r.x + r.w, r.x + r.w - 1]]) if (open(S, x, y)) ex.push({ door: { x, y }, post: { x: px, y }, alt: [[px, y + 1], [px, y - 1]] });
      if (ex.length === 1) c.push({ room: n, ...ex[0] });
    });
    if (!c.length) return;
    const s = pick(S, c), r = S.rooms[s.room], [sx, sy] = s.alt.find(([x, y]) => roomOf(S, x, y) === s.room);
    S.shop = { room: s.room, door: s.door, post: s.post, side: { x: sx, y: sy }, mad: 0, warn: -9, met: 0 };
    newMon(S, sx, sy, 'keeper');
    const spots = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (dist({ x, y }, s.post) >= 2) spots.push({ x, y });
    for (const t of shuffle(S, spots).slice(0, ri(S, 6, 9))) { const it = newItem(S); it.debt = price(it); S.items.push({ ...t, it }); }
  }
  function enrage(S, why) {
    if (!S.shop || S.shop.mad) return;
    S.shop.mad = 1; clearDebt(S); const k = keeper(S); if (k) k.sleep = 0;
    say(S, why, 'bad'); S.ev.push({ t: 'house' });
  }
  function checkTheft(S) { if (S.shop && !S.shop.mad && unpaid(S) > 0 && roomOf(S, S.p.x, S.p.y) !== S.shop.room) enrage(S, '「どろぼう!」店主が追いかけてくる!'); }
  function settle(S) { // 全額を支払う
    const n = unpaid(S); if (!n || !trading(S)) return false;
    if (S.p.gold < n) { say(S, `切手が${n - S.p.gold}枚足りない。商品を置いて返すか、持ち物を売ろう。`, 'bad'); return false; }
    S.p.gold -= n; S.p.due = 0; const inv = S.p.inv; for (const i of inv) delete i.debt;
    const a = inv.filter(i => i.id === 'arrow'); a.slice(1).forEach(i => { a[0].n += i.n; inv.splice(inv.indexOf(i), 1); });
    say(S, `切手${n}枚を支払った。「まいどあり!」`, 'good'); S.ev.push({ t: 'pay' }); return true;
  }
  function keeperAct(S, m) { // 未払いがあれば出口をふさぎ、なければ脇へよける
    const t = unpaid(S) > 0 ? S.shop.post : S.shop.side; if (m.x === t.x && m.y === t.y) return;
    const D = flow(S, t.x, t.y), c = D[id(m.x, m.y)];
    for (let i = 0; i < 8; i++) if (pass(S, m.x, m.y, i)) {
      const x = m.x + DIRS[i][0], y = m.y + DIRS[i][1]; if (D[id(x, y)] !== c - 1) continue;
      const o = monAt(S, x, y); if (o) { o.x = m.x; o.y = m.y; m.x = x; m.y = y; m.dir = i; return; } // 魔物は押しのける
      if (monStep(S, m, i)) return;
    }
  }

  // 仮の名前を割り当てる。道具が増える前の保存データには、足りない分だけ補う
  function fillFake(S) {
    for (const k in FAKE) {
      const ids = Object.keys(ITEMS).filter(i => ITEMS[i].k === k && !S.fake[i]); if (!ids.length) continue;
      const used = Object.values(S.fake), f = shuffle(S, FAKE[k].filter(n => !used.includes(n))); ids.forEach((i, n) => S.fake[i] = f[n]);
    }
  }
  // クリア後に次の冒険へ持っていく武器と盾。装備中の物が先頭。壺の中の物も含み、未払いの品は除く
  function heirloom(S) {
    const L = S.p.inv.flatMap(i => i.debt ? [] : [i, ...(i.in || [])]).filter(i => ['weapon', 'shield'].includes(ITEMS[i.id].k));
    return { loop: (S.loop || 1) + 1, gear: L.sort((a, b) => !!b.eq - !!a.eq || ITEMS[b.id].v + b.plus - ITEMS[a.id].v - a.plus).slice(0, BAG - 4).map(i => ({ id: i.id, plus: i.plus, eq: i.eq ? 1 : 0, ...(i.coat && { coat: 1 }), ...(i.fire && { fire: 1 }) })) };
  }
  function create(seed, from) { // from: heirloom の値。強くてニューゲーム
    const S = {
      v: 1, seed, r: seed | 0, floor: 1, shop: null, items: [], turn: 0, uid: 1, nofood: 0, over: null, cause: '', log: [], ident: {}, fake: {}, ev: [], kills: 0,
      p: { x: 0, y: 0, dir: 4, hp: 28, mhp: 28, lv: 1, exp: 0, str: 0, food: 100, reg: 0, sleep: 0, conf: 0, haste: 0, half: 0, gold: 0, due: 0, inv: [] }
    };
    fillFake(S);
    S.p.inv = [{ id: 'knife', plus: 0, eq: 1 }, { id: 'bagsh', plus: 0, eq: 1 }, { id: 'arrow', n: 10 }, { id: 'bread' }];
    if (from) { // 引き継いだ種類は初期装備と入れ替える
      const has = k => from.gear.some(i => ITEMS[i.id].k === k), g = from.gear.map(i => ({ ...i }));
      for (const k of ['weapon', 'shield']) if (has(k) && !g.some(i => i.eq && ITEMS[i.id].k === k)) g.find(i => ITEMS[i.id].k === k).eq = 1;
      S.loop = from.loop; S.p.inv = [...g, ...S.p.inv.filter(i => !has(ITEMS[i.id].k))];
    }
    genFloor(S);
    say(S, `${GOAL}階で管理人が預かっている「宛先不明の小包」を回収しよう。`, 'good');
    return S;
  }

  /* ---- 戦闘 ---- */
  const hurt = (S, atk, def) => Math.max(1, Math.round(atk * Math.pow(15 / 16, def) * (112 + rnd(S) * 32) / 128));
  const pAtk = S => { const w = eq(S, 'weapon'); return 4 + S.p.lv * 1.1 + S.p.str + (w ? ITEMS[w.id].v + w.plus : 0); };
  const pDef = S => { const s = eq(S, 'shield'); return s ? ITEMS[s.id].v + s.plus : 0; };
  function die(S, cause) { if (!S.over) { S.p.hp = 0; S.over = 'dead'; S.cause = cause; say(S, `${cause}、郵便屋は力尽きた。`, 'bad'); } }
  function harm(S, n, cause) {
    S.p.hp -= n; S.ev.push({ t: 'num', x: S.p.x, y: S.p.y, n, me: 1 });
    if (S.p.hp <= 0) return die(S, cause);
    if (S.p.sleep > 0 && cause !== '空腹で') { S.p.sleep = 0; S.p.alert = S.turn + 10; say(S, '痛みで目が覚めた。'); } // 眠ったまま殴られ続けない。その後しばらくは眠らされない
  }
  function levelUp(S) { const p = S.p; p.lv++; const g = ri(S, 4, 6); p.mhp += g; p.hp += g; say(S, `レベルが${p.lv}に上がった!`, 'good'); S.ev.push({ t: 'lv', x: p.x, y: p.y }); }
  function gain(S, e) { S.p.exp += e; while (S.p.lv < MAXLV && S.p.exp >= NEED[S.p.lv + 1]) levelUp(S); }
  function hit(S, m, n) {
    if (calm(S, m)) enrage(S, '店主が怒った!');
    if (m.guard && !m.sleep) { const r = Math.ceil(n * .6); say(S, `鏡にはね返されて${r}ダメージ!`, 'bad'); harm(S, r, '鏡の警備員にはね返され'); return; }
    m.hp -= n; if (m.sleep) m.sleep = 0;
    S.ev.push({ t: 'num', x: m.x, y: m.y, n });
    const D = MONS[m.k];
    if (m.hp <= 0) {
      S.ev.push({ t: 'poof', x: m.x, y: m.y }); say(S, `${D.name}に${n}ダメージ。倒した!`);
      S.mons = S.mons.filter(o => o !== m); S.kills++; if (!m.hunt) gain(S, Math.round(D.exp * (1 + (m.up || 0) * .08)));
      if (m.loot) { place(S, m.x, m.y, m.loot); say(S, `${itemName(S, m.loot)}を取り返した。`, 'good'); }
      if (D.ab === 'burst') { S.ev.push({ t: 'flash' }); say(S, `${D.name}が爆発した!`, 'bad'); S.mons.filter(o => dist(o, m) <= 1).forEach(o => hit(S, o, 20)); if (dist(m, S.p) <= 1) harm(S, burn(S, ri(S, 20, 27)), `${D.name}の爆発に巻きこまれ`); }
      if (m.k === 'mirror') { // 倒した所に階段が開く
        const t = spot(S, m.x, m.y) || S.p; S.stairs = { x: t.x, y: t.y }; S.seen[id(t.x, t.y)] = 1; say(S, '鏡が割れ、階段が現れた!', 'good');
        for (const k of ['seal', 'steel']) place(S, m.x, m.y, makeItem(S, k)); return;
      }
      if (D.boss) { const it = { id: m.k === 'lord' ? 'crown' : 'parcel' }; if (!place(S, m.x, m.y, it)) S.items.unshift({ x: m.x, y: m.y, it }); say(S, m.k === 'lord' ? '主が「はじまりの消印」を落とした!' : '管理人が小包を落とした!', 'good'); return; }
      if (m.k === 'keeper') S.shop = null;
      if (m.hunt) return; // 見回りは稼ぎにならない
      if (rnd(S) < .1) place(S, m.x, m.y, newItem(S)); else if (rnd(S) < .12) place(S, m.x, m.y, stamps(S));
      return;
    }
    say(S, `${D.name}に${n}ダメージ。`);
    if (D.ab === 'split' && m.hp > 1 && S.mons.length < 30) {
      const t = near(S, m.x, m.y);
      if (t) { const c = newMon(S, t.x, t.y, m.k); c.hp = Math.ceil(m.hp / 2); m.hp = c.hp; say(S, `${D.name}はちぎれて増えた!`, 'bad'); }
    }
  }
  const burn = (S, n) => { const s = eq(S, 'shield'); return s && (s.fire || ITEMS[s.id].fire) ? Math.ceil(n / 2) : n; }; // 火と爆発。火よけの盾だけが効く
  function spot(S, x, y) { // 階段を置ける、近い床
    for (let r = 0; r < 6; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && open(S, x + i, y + j) && !itemAt(S, x + i, y + j) && !trapAt(S, x + i, y + j)) return { x: x + i, y: y + j };
    return null;
  }
  function near(S, x, y) { // 隣の空きマス
    for (const d of shuffle(S, [0, 1, 2, 3, 4, 5, 6, 7])) if (pass(S, x, y, d)) {
      const t = { x: x + DIRS[d][0], y: y + DIRS[d][1] };
      if (!monAt(S, t.x, t.y) && !(S.p.x === t.x && S.p.y === t.y)) return t;
    }
    return null;
  }
  function place(S, x, y, it, left) { // 近い空き床に落とす。left: 自分で手放した物(自動探索は拾わない)
    for (let r = 0; r < 4; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const X = x + i, Y = y + j;
      if (open(S, X, Y) && !itemAt(S, X, Y) && !(S.stairs.x === X && S.stairs.y === Y) && !trapAt(S, X, Y)) { S.items.push(left ? { x: X, y: Y, it, left: 1 } : { x: X, y: Y, it }); return true; }
    }
    return false;
  }
  function warpTo(S, o) { const t = freeTile(S, (x, y) => roomOf(S, x, y) !== roomOf(S, o.x, o.y)); if (t) { o.x = t.x; o.y = t.y; S.ev.push({ t: 'jump', u: o.u || 0 }); } }

  // 直線に飛ぶもの。当たった敵か、落ちる地点を返す
  function fly(S, d, range, kind) {
    let { x, y } = S.p, m = null; const a = { x, y };
    for (let n = 0; n < range; n++) {
      if (!pass(S, x, y, d)) break;
      x += DIRS[d][0]; y += DIRS[d][1]; if ((m = monAt(S, x, y))) break;
    }
    S.ev.push({ t: 'fly', a, b: { x, y }, k: kind });
    return { x, y, m };
  }
  // fly で当てられる、見えている敵の一覧 [{d,m}]。状態は変えない
  function targets(S, range) {
    const v = visible(S), a = [];
    for (let d = 0; d < 8; d++) {
      let { x, y } = S.p, m = null;
      for (let n = 0; n < range && !m && pass(S, x, y, d); n++) { x += DIRS[d][0]; y += DIRS[d][1]; m = monAt(S, x, y); }
      if (m && v[id(x, y)] && !calm(S, m)) a.push({ d, m });
    }
    return a;
  }

  /* ---- 道具 ---- */
  function learn(S, it) { if (!known(S, it)) { S.ident[it.id] = 1; say(S, `${S.fake[it.id]}は「${ITEMS[it.id].name}」だった。`, 'good'); } }
  function heal(S, n, up) { const p = S.p; if (p.hp >= p.mhp) { p.mhp += up; p.hp = p.mhp; say(S, `最大HPが${up}上がった。`, 'good'); } else { p.hp = Math.min(p.mhp, p.hp + n); say(S, 'HPが回復した。', 'good'); } }
  function drink(S, it) {
    const p = S.p; p.food = Math.min(100, p.food + 5);
    switch (it.id) {
      case 'heal': heal(S, 30, 2); break;
      case 'full': heal(S, 999, 4); break;
      case 'power': p.str++; say(S, 'ちからが1上がった。', 'good'); break;
      case 'life': p.mhp += 6; p.hp += 6; say(S, '最大HPが6上がった。', 'good'); break;
      case 'wise': p.exp = Math.max(p.exp, NEED[Math.min(MAXLV, p.lv + 1)]); levelUp(S); break;
      case 'haste': p.haste = 30; say(S, '足が軽くなった!', 'good'); break;
      case 'warp': warpTo(S, p); say(S, '別の場所へ飛んだ。'); break;
      case 'poison': p.str = Math.max(-3, p.str - 1); say(S, '体がしびれる。ちからが1下がった。', 'bad'); harm(S, 5, 'どく草にあたり'); break;
      case 'sleepy': p.sleep = 5; say(S, '眠ってしまった……', 'bad'); break;
      case 'dizzy': p.conf = 10; say(S, '目がまわる!', 'bad'); break;
    }
  }
  // 番人は眠りと混乱が短く、のろま・転送は効かない
  const tough = (S, m) => { if (!MONS[m.k].boss) return false; say(S, `${MONS[m.k].name}には効かない!`, 'bad'); return true; };
  const span = (m, n) => MONS[m.k].boss ? 4 : n;
  // 立入禁止の手紙は、上に立ったまま攻撃すると破れる
  function tear(S) { if (!warded(S)) return; S.items = S.items.filter(o => o !== itemAt(S, S.p.x, S.p.y)); say(S, '攻撃したので、足もとの「立入禁止の手紙」が破れた。', 'bad'); }
  function splash(S, it, m) { // 草を敵に当てた
    const n = MONS[m.k].name;
    switch (it.id) {
      case 'heal': case 'full': case 'life': m.hp = m.mhp; say(S, `${n}は元気になった。`, 'bad'); break;
      case 'poison': m.weak = 1; if (!MONS[m.k].boss) m.slow = 1; say(S, `${n}は弱った。`, 'good'); break;
      case 'sleepy': m.sleep = span(m, 15); say(S, `${n}は眠った。`, 'good'); break;
      case 'dizzy': m.conf = span(m, 15); say(S, `${n}は混乱した。`, 'good'); break;
      case 'warp': if (tough(S, m)) break; warpTo(S, m); say(S, `${n}はどこかへ飛んでいった。`, 'good'); break;
      default: hit(S, m, 2); return;
    }
    learn(S, it);
  }
  const foes = S => { const v = visible(S); return S.mons.filter(m => v[id(m.x, m.y)] && !calm(S, m)); };
  function read(S, it, target) {
    switch (it.id) {
      case 'ident': if (target) { if (known(S, target)) say(S, `${itemName(S, target)}だ。もう知っている。`); else learn(S, target); } break;
      case 'feast': if (target) { say(S, `${itemName(S, target)}は大きなパンになった。`, 'good'); charge(S, target); const i = S.p.inv.indexOf(target); S.p.inv[i] = { id: 'bigbread' }; if (target.in?.length) { say(S, '中身は足もとにこぼれた。'); spill(S, S.p.x, S.p.y, target); } } break;
      case 'edge': case 'guard': {
        const e = eq(S, it.id === 'edge' ? 'weapon' : 'shield');
        if (e) { e.plus++; say(S, `${itemName(S, e)}になった。`, 'good'); } else say(S, '装備していないので何も起きなかった。'); break;
      }
      case 'seal': { const e = eq(S, 'shield'); if (e) { e.coat = 1; say(S, `${itemName(S, e)}になった。`, 'good'); } else say(S, '盾を装備していないので何も起きなかった。'); break; }
      case 'light': S.seen.fill(1); say(S, 'フロアの見取り図が頭に入った。', 'good'); break;
      case 'bolt': say(S, 'いかずちが走る!'); S.ev.push({ t: 'flash' }); if (foes(S).length) tear(S); foes(S).forEach(m => hit(S, m, 25)); break;
      case 'lull': foes(S).forEach(m => m.sleep = span(m, 15)); say(S, 'やさしい歌が聞こえる……', 'good'); break;
      case 'ward': say(S, '「立入禁止」と書いてある。置いて使うものらしい。'); break;
      case 'call': for (let n = 3; n--;) { const t = near(S, S.p.x, S.p.y); if (t) newMon(S, t.x, t.y); } say(S, '敵が集まってきた!', 'bad'); break;
    }
  }
  function zap(S, it, d) {
    if (it.n <= 0) { say(S, '杖を振った。しかし何も起きなかった。'); return; }
    it.n--; if (it.debt) { const c = Math.min(it.debt - 1, 12); it.debt -= c; S.p.due += c; } // 売り物の杖は振った分だけ請求
    const { m } = fly(S, d, 12, 'zap');
    if (!m) { say(S, '魔法の弾は壁に当たって消えた。'); return; }
    const n = MONS[m.k].name; if (!calm(S, m)) tear(S);
    switch (it.id) {
      case 'blow': {
        for (let i = 0; i < 8; i++) { if (!pass(S, m.x, m.y, d)) break; const x = m.x + DIRS[d][0], y = m.y + DIRS[d][1]; if (monAt(S, x, y)) break; m.x = x; m.y = y; }
        say(S, `${n}を吹き飛ばした!`); hit(S, m, 5); break;
      }
      case 'swap': { const { x, y } = S.p; S.p.x = m.x; S.p.y = m.y; m.x = x; m.y = y; say(S, `${n}と入れ替わった。`); break; }
      case 'slow': if (tough(S, m)) break; m.slow = 1; say(S, `${n}の動きがのろくなった。`, 'good'); break;
      case 'away': if (tough(S, m)) break; warpTo(S, m); say(S, `${n}はどこかへ飛んでいった。`, 'good'); break;
      case 'zap': hit(S, m, 20); break;
    }
    learn(S, it);
  }
  function spill(S, x, y, pot) { for (const t of pot.in) if (delete t.wore, !place(S, x, y, t)) say(S, `${itemName(S, t)}は消えてしまった。`, 'bad'); pot.in = []; }
  // 装備中の物は、合成などの後に装備し直せる壺だけに入れられる(変化の壺と正体不明の壺は不可)
  const canPut = (S, pot, t) => t !== pot && ITEMS[t.id].k !== 'pot' && !(t.eq && (!known(S, pot) || pot.id === 'change'));
  // かばんに戻す。入れる前に装備していた物は装備し直す。満杯なら false
  function stow(S, t) {
    const st = t.id === 'arrow' && S.p.inv.find(i => i.id === 'arrow' && !i.debt); if (!st && S.p.inv.length >= BAG) return false;
    if (st) st.n += t.n; else S.p.inv.push(t);
    if (t.wore && !eq(S, ITEMS[t.id].k)) t.eq = 1; delete t.wore; return true;
  }
  function empty(S, pot) { // 保存の壺は全部出す。ほかの壺は割って、中身をかばんへ
    const all = pot.in.map(t => itemName(S, t)); if (!all.length) { say(S, '壺は空だ。'); return false; }
    if (pot.id === 'keep') {
      let c = 0; while (pot.in.length && stow(S, pot.in[0])) { pot.in.shift(); pot.n++; c++; }
      say(S, c ? `${all.slice(0, c).join('、')}を取り出した。${pot.in.length ? '残りはかばんに入らない。' : ''}` : 'かばんがいっぱいで取り出せない。', c ? '' : 'bad'); return c > 0;
    }
    S.p.inv.splice(S.p.inv.indexOf(pot), 1); charge(S, pot); S.ev.push({ t: 'smash' }); say(S, `壺を割って${all.join('、')}を取り出した。`);
    const rest = pot.in.filter(t => !stow(S, t)); if (rest.length) { say(S, 'かばんに入らない物は足もとに落ちた。', 'bad'); spill(S, S.p.x, S.p.y, { in: rest }); }
    pot.in = []; return true;
  }
  const traits = (o, i) => { if (i.coat) o.coat = 1; if ((i.fire || ITEMS[i.id].fire) && !ITEMS[o.id].fire) o.fire = 1; }; // i の効果を o に移す
  /* 合成の壺で一度に作れる物。一番強い武器(盾)を土台に、修正値がプラスの余りを足す。
     use: 入れる物(土台が先)  out: できあがり。得がなければ null */
  function fusion(S, pot) {
    if (pot.id !== 'merge' || !known(S, pot) || pot.in.length) return null;
    const sets = ['weapon', 'shield'].map(k => {
      const L = S.p.inv.filter(i => ITEMS[i.id].k === k && !i.debt), worth = i => ITEMS[i.id].v + Math.min(0, i.plus);
      const base = L.sort((a, b) => worth(b) - worth(a) || !!b.eq - !!a.eq)[0];
      const gives = i => i.coat && !base.coat || (i.fire || ITEMS[i.id].fire) && !(base.fire || ITEMS[base.id].fire); // さびない、火よけの効果も移せる
      return { base, add: L.filter(i => i !== base && (i.plus > 0 || i.plus === 0 && gives(i))).sort((a, b) => b.plus - a.plus) };
    }).filter(s => s.add.length).sort((a, b) => b.add[0].plus - a.add[0].plus);
    const use = [], out = []; let n = pot.n;
    for (const { base, add } of sets) { if (n < 2) break; const a = add.slice(0, n - 1); n -= a.length + 1; use.push(base, ...a); { const o = { id: base.id, plus: a.reduce((s, i) => s + i.plus, base.plus) }; for (const i of [base, ...a]) traits(o, i); out.push(o); } }
    return use.length ? { use, out } : null;
  }
  function put(S, pot, t) { // 壺に入れる。入れられなければ理由を出して false
    const no = pot.n <= 0 ? 'この壺はもういっぱいだ。' : !t ? '入れる物がない。' : ITEMS[t.id].k === 'pot' ? '壺の中に壺は入れられない。' : !canPut(S, pot, t) ? '装備中の物は入れられない。先に外そう。' : '';
    if (no) { say(S, no, 'bad'); return false; }
    const due = S.p.due; charge(S, pot); charge(S, t); if (t.eq) { t.eq = 0; t.wore = 1; }
    S.p.inv.splice(S.p.inv.indexOf(t), 1); pot.n--; say(S, `${itemName(S, t)}を${itemName(S, pot)}に入れた。`); learn(S, pot);
    const d = ITEMS[t.id], base = pot.id === 'merge' && (d.k === 'weapon' || d.k === 'shield') && pot.in.find(i => ITEMS[i.id].k === d.k);
    if (base) { if (t.wore) base.wore = 1; base.plus = Math.max(-ITEMS[base.id].v, base.plus + t.plus); traits(base, t); say(S, `合成されて${itemName(S, base)}になった。`, 'good'); }
    else if (pot.id === 'change') {
      let c; do c = newItem(S, ['weapon', 'shield', 'herb', 'letter', 'staff', 'arrow', 'food']); while (c.id === t.id);
      pot.in.push(c); say(S, `中で${itemName(S, c)}に変わった。`, 'good');
    } else { pot.in.push(t); if (pot.id === 'appraise') learn(S, t); }
    if (S.p.due > due) say(S, `代金の切手${S.p.due - due}枚が未払いに加わった。`, 'bad');
    return true;
  }
  function takeOut(S, pot, j) { // 保存の壺から1つ取り出す
    const t = pot.id === 'keep' && pot.in[j]; if (!t) return false; const name = itemName(S, t);
    if (!stow(S, t)) { say(S, `かばんがいっぱいで${name}を取り出せない。`, 'bad'); return false; }
    pot.in.splice(j, 1); pot.n++; say(S, `${name}を取り出した。`); return true;
  }
  function takeOne(S, i) { const it = S.p.inv[i]; if (it.id === 'arrow' && it.n > 1) { const o = { id: 'arrow', n: 1 }; if (it.debt) { o.debt = Math.ceil(it.debt / it.n); it.debt -= o.debt; } it.n--; return o; } S.p.inv.splice(i, 1); return it; }
  function throwItem(S, i, d) {
    const all = S.p.inv[i], it = takeOne(S, i), k = ITEMS[it.id].k; it.eq = 0;
    const { x, y, m } = fly(S, d, 10, it.id); if (m && !calm(S, m)) tear(S);
    if (k === 'pot') { // 当たっても外れても割れる
      charge(S, it); if (m) { if (rnd(S) < .1) say(S, `${MONS[m.k].name}にかわされた。`); else hit(S, m, 4); }
      S.ev.push({ t: 'smash' });
      say(S, `${itemName(S, it)}は割れた。${it.in.length ? '中身が散らばった。' : ''}`); spill(S, x, y, it); return;
    }
    if (m && calm(S, m) && k === 'arrow') { charge(S, it); hit(S, m, 1); return; }
    if (!S.shop || roomOf(S, x, y) !== S.shop.room) charge(S, it); // 店の外へ投げた商品は買い取り扱い
    const left = k !== 'arrow'; // 外れた矢は撃ち直すので、探索で回収する
    if (!m) { if (!place(S, x, y, it, left)) { charge(S, it); say(S, `${itemName(S, all)}は消えてしまった。`); } return; }
    if (rnd(S) < .1) { say(S, `${MONS[m.k].name}にかわされた。`); if (!place(S, x, y, it, left)) charge(S, it); return; }
    if (k === 'arrow' && MONS[m.k].ab === 'parry' && !m.sleep) { say(S, `${MONS[m.k].name}は矢を弾いた。近づいて戦おう。`, 'bad'); if (!place(S, x, y, it)) charge(S, it); return; }
    charge(S, it);
    if (k === 'herb') splash(S, it, m);
    else if (k === 'arrow') hit(S, m, hurt(S, 6 + S.p.lv * .8 + S.p.str * .5, MONS[m.k].def));
    else if (k === 'weapon') hit(S, m, hurt(S, 3 + ITEMS[it.id].v + it.plus, MONS[m.k].def));
    else hit(S, m, 1);
  }
  function pickUp(S, take, auto) {
    const o = itemAt(S, S.p.x, S.p.y); if (!o || auto && (o.left || o.set)) return; // 自動で歩いている間は、手放した物をまたぐ
    if (o.it.id === 'stamp') { S.p.gold += o.it.n; S.items = S.items.filter(q => q !== o); say(S, `${itemName(S, o.it)}を拾った。`); S.ev.push({ t: 'got' }); return; }
    if (o.it.debt && !take) { say(S, `${itemName(S, o.it)}、切手${o.it.debt}枚。`); return; } // 商品は勝手に拾わない
    if (o.it.id === 'parcel') { S.items = S.items.filter(q => q !== o); S.got = 1; S.stairs = { x: S.p.x, y: S.p.y }; say(S, '「宛先不明の小包」を回収した! そばに、さらに上への階段がある。', 'good'); S.ev.push({ t: 'gate' }); return; }
    if (o.it.id === 'crown') { S.items = S.items.filter(q => q !== o); S.over = 'clear'; S.cause = '最上階までたどり着いた'; say(S, '「はじまりの消印」を手に入れた!', 'good'); return; }
    if (o.it.id === 'ward' && o.set) return;
    const st = o.it.id === 'arrow' && !o.it.debt && S.p.inv.find(i => i.id === 'arrow' && !i.debt);
    if (st) st.n += o.it.n;
    else if (S.p.inv.length >= BAG) { say(S, `かばんがいっぱいで${itemName(S, o.it)}を持てない。`, 'bad'); return; }
    else S.p.inv.push(o.it);
    S.items = S.items.filter(q => q !== o); say(S, `${itemName(S, o.it)}を${take ? '手に取った' : '拾った'}。`); S.ev.push({ t: 'got' }); return true;
  }
  function descend(S) { S.floor++; S.p.half = 0; genFloor(S); say(S, `${S.floor}階に上った。`); S.ev.push({ t: 'floor' }); }
  function rustShield(S, why) { const s = eq(S, 'shield'); if (s?.coat) { say(S, `${why}さび止めのおかげで盾は無事だった。`, 'good'); return; } if (s && ITEMS[s.id].v + s.plus > 0) { s.plus--; say(S, `${why}盾がさびて${itemName(S, s)}になった。`, 'bad'); } else say(S, `${why}しかし盾は無事だった。`); }
  function spring(S, t) {
    t.seen = 1; const p = S.p; say(S, `${TRAPS[t.t]}${t.t === 'pit' ? 'に乗ってしまった' : 'を踏んだ'}!`, 'bad'); S.ev.push({ t: 'trap' });
    if (rnd(S) < .15) { say(S, 'しかしわなは動かなかった。'); return; }
    switch (t.t) {
      case 'pit': descend(S); S.p.hp > 0 && harm(S, 4, '急上昇したエレベーターで頭を打ち'); return 'moved';
      case 'mine': S.ev.push({ t: 'flash' }); harm(S, Math.max(1, Math.floor(p.hp / 2)), '地雷を踏み'); S.mons.filter(m => dist(m, p) <= 1).forEach(m => hit(S, m, 20)); break;
      case 'dart': harm(S, ri(S, 4, 7), '矢のわなにかかり'); break;
      case 'spin': p.conf = 8; break;
      case 'gas': p.sleep = 4; break;
      case 'warp': warpTo(S, p); break;
      case 'rust': rustShield(S, ''); break;
    }
  }

  /* ---- 敵の行動 ---- */
  const warded = S => { const o = itemAt(S, S.p.x, S.p.y); return !!(o && o.it.id === 'ward' && o.set); };
  function line(S, m) { // 8方向の一直線に見えているか
    const dx = S.p.x - m.x, dy = S.p.y - m.y; if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return -1;
    const d = dirTo(m, S.p); let x = m.x, y = m.y;
    while (x !== S.p.x || y !== S.p.y) { if (!pass(S, x, y, d)) return -1; x += DIRS[d][0]; y += DIRS[d][1]; if (monAt(S, x, y)) return -1; }
    return d;
  }
  function monStep(S, m, d) {
    if (d < 0 || !pass(S, m.x, m.y, d)) return false;
    const x = m.x + DIRS[d][0], y = m.y + DIRS[d][1];
    if (monAt(S, x, y) || S.p.x === x && S.p.y === y) return false;
    m.x = x; m.y = y; m.dir = d; return true;
  }
  /* 番人の大振り: 腕を上げた次の番に、隣のマスへ強打。1歩離れれば空振りして1回休む。
     m.wind: 1=振り上げ中 / 2=空振り後のすき  m.cd: 次の大振りまでの番数 */
  function smash(S, m, sees) {
    const p = S.p, by = sees && dist(m, p) <= 1;
    if (m.wind === 1) {
      S.ev.push({ t: 'smash' }); m.cd = 4;
      if (by) { m.wind = 0; const h = hurt(S, MONS.warden.atk * 2 * (m.weak ? .5 : 1), pDef(S)); say(S, `管理人の大振りで${h}ダメージ!`, 'bad'); harm(S, h, '管理人に叩きつぶされ'); }
      else { m.wind = 2; say(S, '管理人の大振りは空を切った。すきだらけだ!', 'good'); }
      return true;
    }
    if (m.wind === 2) { m.wind = 0; return true; }
    if (m.cd > 0) m.cd--;
    else if (by) { m.wind = 1; say(S, '管理人が腕を振り上げた! 赤いマスから離れよう!', 'bad'); S.ev.push({ t: 'house' }); return true; }
    return false;
  }
  // 番人が次に攻撃する範囲(赤いマス)。大振りは隣の8マス、主の光線は8方向の直線
  function zone(S, m) {
    const a = []; if (m.wind !== 1 || m.sleep) return a;
    for (let d = 0; d < 8; d++) { let { x, y } = m; for (let n = m.k === 'lord' ? 9 : 1; n--;) { if (m.k === 'lord' ? !pass(S, x, y, d) : !open(S, x + DIRS[d][0], y + DIRS[d][1])) break; x += DIRS[d][0]; y += DIRS[d][1]; a.push({ x, y }); } }
    return a;
  }
  /* 鏡の警備員: 3ターン鏡を構え(m.guard)、その間は攻撃をはね返す。次の構えまで m.cd ターン */
  function guard(S, m, sees) {
    if (m.guard) { if (!--m.guard) { m.cd = 4; say(S, '鏡の警備員が鏡を下ろした。今だ!', 'good'); } return true; }
    if (m.cd > 0) { m.cd--; return false; }
    if (!sees) return false;
    m.guard = 3; say(S, '鏡の警備員が鏡を構えた! 攻撃するとはね返される!', 'bad'); S.ev.push({ t: 'house' }); return true;
  }
  /* ビルの主: 8方向へ光線。線から外れれば当たらず、撃った後は1回休む。HPが半分を切ると一度だけ仲間を呼ぶ */
  function beam(S, m, sees) {
    const p = S.p;
    if (m.wind === 1) {
      const on = zone(S, m).some(t => t.x === p.x && t.y === p.y); m.wind = 2; m.cd = 4; S.ev.push({ t: 'flash' });
      if (on) { const h = burn(S, ri(S, 42, 54)); say(S, `主の光線で${h}ダメージ!`, 'bad'); harm(S, h, 'ビルの主に焼かれ'); } else say(S, '光線をかわした。すきだらけだ!', 'good');
      return true;
    }
    if (m.wind === 2) { m.wind = 0; return true; }
    if (!m.called && m.hp < m.mhp / 2) { m.called = 1; for (let n = 2; n--;) { const t = near(S, m.x, m.y); if (t) newMon(S, t.x, t.y); } say(S, '主が吠え、魔物が集まってきた!', 'bad'); S.ev.push({ t: 'house' }); return true; }
    if (m.cd > 0) { m.cd--; return false; }
    if (!sees) return false;
    m.wind = 1; say(S, '主の目が光った! 赤い線の上から外れよう!', 'bad'); S.ev.push({ t: 'house' }); return true;
  }
  function monAct(S, m, D) {
    const K = MONS[m.k], p = S.p, n = K.name;
    if (m.sleep > 0) {
      m.sleep--; const r = roomOf(S, m.x, m.y);
      if (m.sleep > 100 && r !== S.house && (dist(m, p) <= 1 || r >= 0 && r === roomOf(S, p.x, p.y)) && rnd(S) < .12) m.sleep = 0;
      return;
    }
    if (m.conf > 0) { m.conf--; monStep(S, m, ri(S, 0, 7)); return; }
    if (calm(S, m)) { keeperAct(S, m); return; }
    if (K.ab === 'erratic' && !m.hunt && rnd(S) < .45) { monStep(S, m, ri(S, 0, 7)); return; }
    const far = D[id(m.x, m.y)], room = roomOf(S, m.x, m.y), sees = room >= 0 && room === roomOf(S, p.x, p.y) || far >= 0 && (far <= 3 || m.k === 'keeper' || m.hunt);
    if (K.boss && ({ warden: smash, mirror: guard, lord: beam })[m.k](S, m, sees)) return;
    const atk = K.atk * (1 + (m.up || 0) * .025) * (m.weak ? .5 : 1);
    if (K.ab === 'call' && sees && far > 1 && (m.calls || 0) < 3 && S.mons.length < 14 && rnd(S) < .25) { const t = near(S, m.x, m.y); if (t) { m.calls = (m.calls || 0) + 1; newMon(S, t.x, t.y); say(S, `${n}が光り、仲間を呼んだ!`, 'bad'); return; } }
    if (sees) {
      const d = dirTo(m, p);
      if (dist(m, p) === 1 && pass(S, m.x, m.y, d)) {
        if (warded(S)) { monStep(S, m, ri(S, 0, 7)); return; }
        m.dir = d; S.ev.push({ t: 'lunge', u: m.u, d });
        if (K.ab === 'eat') { const L = p.inv.filter(i => ITEMS[i.id].k === 'letter'); if (L.length && rnd(S) < .5) { const it = pick(S, L); say(S, `${n}は${itemName(S, it)}を食べて逃げた!`, 'bad'); charge(S, it); p.inv.splice(p.inv.indexOf(it), 1); warpTo(S, m); return; } }
        if (K.ab === 'steal' && !m.loot && rnd(S) < .4) { const L = p.inv.filter(i => !i.eq); if (L.length) { const it = pick(S, L); say(S, `${n}が${itemName(S, it)}を盗んで逃げた!`, 'bad'); charge(S, it); p.inv.splice(p.inv.indexOf(it), 1); m.loot = it; warpTo(S, m); return; } }
        if (K.ab === 'sleep' && rnd(S) < .3 && !p.sleep && S.turn >= (p.alert || 0)) { say(S, `${n}の目を見て眠ってしまった……`, 'bad'); p.sleep = Math.max(p.sleep, 3); return; }
        if (K.ab === 'rust' && rnd(S) < .35) { rustShield(S, `${n}がさび粉をまいた。`); return; }
        if (rnd(S) < .1) { say(S, `${n}の攻撃をかわした。`); return; }
        const h = hurt(S, atk, pDef(S)); say(S, `${n}から${h}ダメージ。`, 'bad'); harm(S, h, `${n}に襲われ`);
        if (K.ab === 'weaken' && rnd(S) < .25 && p.str > -3 && !S.over) { p.str--; say(S, '胞子でちからが1下がった。', 'bad'); }
        return;
      }
      if ((K.ab === 'shoot' || K.ab === 'fire') && dist(m, p) <= 8 && rnd(S) < .45 && line(S, m) >= 0) {
        const fire = K.ab === 'fire', h = fire ? burn(S, Math.round(ri(S, ...K.fire) * (1 + (m.up || 0) * .025))) : hurt(S, 7, pDef(S)); m.dir = d;
        S.ev.push({ t: 'fly', a: { x: m.x, y: m.y }, b: { x: p.x, y: p.y }, k: fire ? 'fire' : 'arrow' });
        if (!fire && rnd(S) < .2) { say(S, `${n}の矢が外れた。`); return; }
        say(S, `${n}の${fire ? '火' : '矢'}で${h}ダメージ。`, 'bad'); harm(S, h, `${n}に${fire ? '焼かれ' : '射られ'}`); return;
      }
      m.goal = { x: p.x, y: p.y };
      let best = -1, bd = far; // 空いていて最も近づけるマス。混んでいれば横にも回る
      for (let i = 0; i < 8; i++) if (pass(S, m.x, m.y, i)) { const x = m.x + DIRS[i][0], y = m.y + DIRS[i][1], c = D[id(x, y)]; if (!monAt(S, x, y) && c >= 0 && (c < bd || c === bd && best < 0)) { bd = c; best = i; } }
      if (best >= 0) monStep(S, m, best);
      return;
    }
    if (!m.goal || m.x === m.goal.x && m.y === m.goal.y) { const r = pick(S, S.rooms); m.goal = { x: ri(S, r.x, r.x + r.w - 1), y: ri(S, r.y, r.y + r.h - 1) }; }
    const F = flow(S, m.goal.x, m.goal.y), c = F[id(m.x, m.y)], opts = [];
    for (let i = 0; i < 8; i++) if (pass(S, m.x, m.y, i) && F[id(m.x + DIRS[i][0], m.y + DIRS[i][1])] === c - 1) opts.push(i);
    if (!opts.length || !monStep(S, m, pick(S, opts))) { m.stuck = (m.stuck || 0) + 1; if (m.stuck > 3) { m.goal = null; m.stuck = 0; } }
  }

  const HUNGER = 8, STAY = 800; // 満腹度が1減るターン数 / 見回りが来るまでのターン数
  function world(S) { // 自分以外の1ターン
    const p = S.p; S.turn++; S.since++;
    if (p.conf) p.conf--;
    if (S.turn % HUNGER === 0 && p.food > 0) { p.food--; if (p.food === 20) say(S, 'おなかが減ってきた。', 'bad'); if (!p.food) say(S, 'もう歩けない……何か食べないと!', 'bad'); }
    if (p.food > 0) { p.reg += p.mhp / 100; if (p.reg >= 1) { const g = Math.floor(p.reg); p.reg -= g; p.hp = Math.min(p.mhp, p.hp + g); } }
    else harm(S, 1, '空腹で');
    const D = flow(S, p.x, p.y);
    for (const m of S.mons.slice()) {
      if (m.slow && S.turn % 2) continue;
      for (let n = MONS[m.k].sp || 1; n-- && !S.over && m.hp > 0;) monAct(S, m, D);
      if (S.over) return;
    }
    if (S.since === STAY - 100) say(S, '長居しすぎた。遠くから足音が聞こえる……', 'bad');
    if (S.since >= STAY && (S.since - STAY) % 50 === 0 && S.mons.length < 14) { // 3階ぶん強い敵が、まっすぐ追ってくる
      const v = visible(S), f = Math.min(S.floor > GOAL ? LAST : GOAL, S.floor + 3), t = freeTile(S, (x, y) => !v[id(x, y)]);
      if (t) { newMon(S, t.x, t.y, null, f).hunt = 1; say(S, '見回りの魔物がやってきた!', 'bad'); }
    }
    if (S.since % 45 === 0 && S.mons.length < 14) { const v = visible(S), t = freeTile(S, (x, y) => !v[id(x, y)]); if (t) newMon(S, t.x, t.y); }
  }
  function endTurn(S) {
    if (S.over || S.ev.some(e => e.t === 'gate')) return; // 小包を拾った瞬間は敵が動かない
    const p = S.p; checkTheft(S);
    if (p.haste > 0) { p.haste--; if (!p.haste) say(S, '足の速さがもとに戻った。'); p.half ^= 1; if (p.half && !p.sleep) return; }
    world(S);
    for (let g = 0; p.sleep > 0 && !S.over && g < 40; g++) { const left = --p.sleep; world(S); if (!left && !p.sleep && !S.over) say(S, '目が覚めた。'); }
  }
  function arrive(S, auto) {
    const p = S.p;
    if (roomOf(S, p.x, p.y) === S.house && S.house >= 0) { const h = S.house; S.house = -1; say(S, '魔物の巣だ!', 'bad'); S.ev.push({ t: 'house' }); S.mons.filter(m => roomOf(S, m.x, m.y) === h).forEach(m => m.sleep = ri(S, 1, 4)); }
    const w = S.mons.find(m => MONS[m.k].boss && m.sleep > 100);
    if (w && roomOf(S, p.x, p.y) === roomOf(S, w.x, w.y)) { w.sleep = 0; w.cd = 2; say(S, { warden: '「宛先のない荷物は、渡せない」管理人が動き出した!', mirror: '「己の力に打たれるがいい」鏡の警備員が動き出した!', lord: '「ここが、すべての手紙の行き着く先」ビルの主が目を覚ました!' }[w.k], 'bad'); S.ev.push({ t: 'house' }); }
    if (S.shop && !S.shop.met && roomOf(S, p.x, p.y) === S.shop.room) { S.shop.met = 1; say(S, S.shop.mad ? '荒らされた店だ。' : '「いらっしゃい!」切手で買い物ができる。', 'good'); }
    pickUp(S, false, auto); if (S.over) return;
    if (S.stairs.x === p.x && S.stairs.y === p.y) say(S, '上り階段がある。');
    const t = trapAt(S, p.x, p.y); if (t && spring(S, t) === 'moved') return 'moved';
  }

  /* 行動: {a:'move',d} {a:'hit',d} {a:'wait'} {a:'use',i,d,j} {a:'out',i,j}=保存の壺の j 番目を取り出す {a:'throw',i,d} {a:'drop',i} {a:'stairs',go} {a:'turn',d}
     店の中: {a:'buy'}=足もとの商品を買う {a:'take'}=未払いで手に取る {a:'pay'}=未払いを精算 {a:'sell',i}
     出口の階(GATES)の階段では go が必要: 'home'=帰ってクリア / 'deeper'=上る。なければ 'gate' を返す
     戻り値: true=ターン消費 / false=無効 / 'pick'=対象の道具が必要(j を付けて再実行) */
  function act(S, o) {
    S.ev = []; if (S.over) return false;
    const p = S.p; let d = o.d;
    if (d != null && o.a !== 'turn' && p.conf) d = ri(S, 0, 7);
    if (d != null) p.dir = d;
    const it = o.i != null ? p.inv[o.i] : null;
    if (o.i != null && !it) return false;
    switch (o.a) {
      case 'turn': return false;
      case 'wait': break;
      case 'move': {
        const x = p.x + DIRS[d][0], y = p.y + DIRS[d][1];
        if (!pass(S, p.x, p.y, d)) { if (p.conf) break; return false; }
        const mk = monAt(S, x, y);
        if (mk && calm(S, mk) && !p.conf) { say(S, mk.sleep ? '店主は眠っている。' : unpaid(S) ? `「お代は切手${unpaid(S)}枚だよ」` : '「ゆっくり見ていってね」'); return false; }
        if (mk) return act2hit(S, d);
        p.x = x; p.y = y; if (arrive(S, o.auto) === 'moved') { look(S); return true; }
        break;
      }
      case 'hit': return act2hit(S, d == null ? p.dir : d);
      case 'buy': {
        const g = itemAt(S, p.x, p.y); if (!g || !g.it.debt || !trading(S)) return false;
        const c = g.it.debt; if (p.gold < c) { say(S, `切手が${c - p.gold}枚足りない。`, 'bad'); return false; }
        delete g.it.debt; if (!pickUp(S)) { g.it.debt = c; return false; }
        p.gold -= c; say(S, `切手${c}枚を支払った。「まいどあり!」`, 'good'); S.ev.push({ t: 'pay' }); break;
      }
      case 'take': { const g = itemAt(S, p.x, p.y); if (!g || !g.it.debt || !pickUp(S, true)) return false; break; }
      case 'pay': if (!settle(S)) return false; break;
      case 'sell': {
        if (!trading(S) || it.debt || it.eq) return false;
        if (it.in?.length) { say(S, '中身の入った壺は売れない。', 'bad'); return false; }
        const c = sellPrice(it); p.inv.splice(o.i, 1); p.gold += c; say(S, `${itemName(S, it)}を切手${c}枚で売った。`, 'good'); break;
      }
      case 'stairs': if (S.stairs.x !== p.x || S.stairs.y !== p.y) return false;
        if (GATES.includes(S.floor) && o.go !== 'deeper') { if (o.go !== 'home') return 'gate'; S.over = 'clear'; S.cause = `小包を持って、${S.floor}階から帰った`; say(S, '無事に帰り着いた!', 'good'); return true; }
        descend(S); return true;
      case 'use': {
        const k = ITEMS[it.id].k;
        if (k === 'weapon' || k === 'shield') { const c = eq(S, k); if (c) c.eq = 0; if (c !== it) { it.eq = 1; say(S, `${itemName(S, it)}を装備した。`); } else say(S, `${itemName(S, it)}を外した。`); }
        else if (k === 'food') { p.inv.splice(o.i, 1); charge(S, it); p.food = Math.min(100, p.food + ITEMS[it.id].v); say(S, `${ITEMS[it.id].name}を食べた。おなかがふくれた。`, 'good'); }
        else if (k === 'herb') { p.inv.splice(o.i, 1); charge(S, it); learn(S, it); drink(S, it); }
        else if (k === 'letter') {
          learn(S, it);
          if (ITEMS[it.id].pick && o.j == null && p.inv.length > 1) return 'pick';
          const t = o.j != null && o.j !== o.i ? p.inv[o.j] : null; p.inv.splice(o.i, 1); charge(S, it); read(S, it, t);
        }
        else if (k === 'pot') {
          if (o.j == null && it.n > 0 && p.inv.length > 1) return 'pick'; // まだ何も消費しない
          if (!Array.isArray(o.j)) { if (!put(S, it, p.inv[o.j])) return false; break; }
          const v = t => ITEMS[t.id].v && t.plus != null ? ITEMS[t.id].v : 0; // まとめて入れる。武器と盾は強い物を先に入れて土台にする
          const L = [...new Set(o.j)].map(j => p.inv[j]).filter(Boolean).sort((a, b) => v(b) - v(a)); let c = 0;
          for (const t of L) if (put(S, it, t)) c++; else break;
          if (!c) return false;
        }
        else if (d == null) return false;
        else if (k === 'staff') zap(S, it, d);
        else throwItem(S, o.i, d);
        break;
      }
      case 'empty': if (!it?.in || !empty(S, it)) return false; break;
      case 'fuse': { const f = it && fusion(S, it); if (!f) return false; for (const t of f.use) put(S, it, t); empty(S, it); break; }
      case 'out': if (!it?.in || !takeOut(S, it, o.j)) return false; break;
      case 'throw': if (d == null) return false; throwItem(S, o.i, d); break;
      case 'drop': {
        if (itemAt(S, p.x, p.y) || S.stairs.x === p.x && S.stairs.y === p.y || trapAt(S, p.x, p.y)) { say(S, 'ここには置けない。'); return false; }
        p.inv.splice(o.i, 1); it.eq = 0; S.items.push({ x: p.x, y: p.y, it, set: 1 });
        say(S, `${itemName(S, it)}を置いた。`); if (it.id === 'ward') learn(S, it); break;
      }
      default: return false;
    }
    endTurn(S); look(S); return true;
  }
  function act2hit(S, d) {
    const p = S.p, x = p.x + DIRS[d][0], y = p.y + DIRS[d][1]; S.ev.push({ t: 'lunge', u: 0, d });
    if (pass(S, p.x, p.y, d)) {
      const m = monAt(S, x, y), t = trapAt(S, x, y);
      if (m && calm(S, m) && S.turn - S.shop.warn > 3) { S.shop.warn = S.turn; S.ev = []; say(S, '店主だ。もう一度攻撃すると敵にまわる。', 'bad'); return false; }
      if (m && !calm(S, m)) tear(S);
      if (m) { if (rnd(S) < .08) say(S, `${MONS[m.k].name}にかわされた。`); else hit(S, m, hurt(S, pAtk(S), MONS[m.k].def)); }
      else if (t && !t.seen) { t.seen = 1; say(S, `${TRAPS[t.t]}を見つけた。`, 'good'); }
    }
    endTurn(S); look(S); return true;
  }

  // 見たことのある床だけを通る最短路の次の一歩。見えているわなは避ける
  function route(S, tx, ty) {
    const tr = new Set(S.traps.filter(t => t.seen).map(t => id(t.x, t.y)));
    const k = keeper(S); if (k && calm(S, k) && (k.x !== tx || k.y !== ty)) tr.add(id(k.x, k.y)); // 店主はよけて歩く
    const F = flow(S, tx, ty, n => S.seen[n] && !tr.has(n) || n === id(S.p.x, S.p.y)), c = F[id(S.p.x, S.p.y)]; if (c <= 0) return -1;
    let b = -1; for (const d of [0, 2, 4, 6, 1, 3, 5, 7]) if (pass(S, S.p.x, S.p.y, d) && F[id(S.p.x + DIRS[d][0], S.p.y + DIRS[d][1])] === c - 1) { b = d; break; }
    return b;
  }

  /* 自動探索の次の一歩。拾える道具と未踏の場所を近い順に回り、なくなれば階段へ向かう。
     戻り値: {d,to} / {done:true}=やることがない / {stuck:true}=敵かわなで先へ進めない */
  function explore(S) {
    const p = S.p, v = visible(S), no = new Set(S.traps.filter(t => t.seen).map(t => id(t.x, t.y)));
    for (const m of S.mons) if (v[id(m.x, m.y)]) no.add(id(m.x, m.y));
    const goals = new Map(), full = p.inv.length >= BAG;
    for (const o of S.items) {
      const k = o.it.id; if (!S.seen[id(o.x, o.y)] || o.it.debt || o.set || o.left) continue;
      if (!full || k === 'stamp' || k === 'parcel' || k === 'arrow' && p.inv.some(i => i.id === 'arrow' && !i.debt)) goals.set(id(o.x, o.y), 'item');
    }
    for (let i = 0; i < W * H; i++) if (S.seen[i] && S.map[i] && !goals.has(i)) for (const [dx, dy] of DIRS) {
      const x = i % W + dx, y = ((i / W) | 0) + dy; if (open(S, x, y) && !S.seen[id(x, y)]) { goals.set(i, 'new'); break; }
    }
    const here = id(p.x, p.y), D = flow(S, p.x, p.y, n => S.seen[n] && !no.has(n));
    let g = -1; for (const i of goals.keys()) if (D[i] > 0 && (g < 0 || D[i] < D[g])) g = i;
    let to = goals.get(g);
    if (g < 0) {
      goals.delete(here); if (goals.size) return { stuck: true };
      const s = S.stairs, i = id(s.x, s.y); if (s.x < 0 || !S.seen[i] || i === here) return { done: true };
      if (D[i] < 0) return { stuck: true }; g = i; to = 'stairs';
    }
    const F = flow(S, g % W, (g / W) | 0, n => S.seen[n] && !no.has(n) || n === here), c = F[here];
    for (const d of [0, 2, 4, 6, 1, 3, 5, 7]) if (pass(S, p.x, p.y, d) && F[id(p.x + DIRS[d][0], p.y + DIRS[d][1])] === c - 1) return { d, to };
    return { stuck: true };
  }

  root.Engine = { LAST, BOSS, GATES, zone, canPut, fusion, heirloom, power, fillFake, explore, targets, price, sellPrice, unpaid, trading, calm, keeper, W, H, GOAL, BAG, DIRS, ITEMS, MONS, TRAPS, NEED, create, act, visible, route, flow, pass, open, roomOf, itemName, known, itemAt, monAt, trapAt, foes, pAtk, pDef, eq, dirTo, dist, id };
})(typeof window === 'undefined' ? globalThis : window);
