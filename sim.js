// 自動プレイで難易度と不変条件を測る: node sim.js [回数] [開始シード] [装備の+の数]
// 3つ目を付けると、小包を回収した直後の状態から11階以降を最後まで上る
require('./engine.js'); const E=globalThis.Engine,{ITEMS,DIRS,id,W}=E;
function bot(S){
  if(S.got&&S.floor===E.GOAL&&DEEP==null)return{a:'stairs',go:'home'};
  const p=S.p,inv=p.inv,f=E.foes(S),awake=f.filter(m=>!m.sleep),K=i=>ITEMS[i.id].k,ix=t=>inv.findIndex(t);let i;
  if(p.food<30&&(i=ix(t=>K(t)==='food'))>=0)return{a:'use',i};
  for(const k of['weapon','shield']){const c=E.eq(S,k),v=t=>t?ITEMS[t.id].v+t.plus:-9;i=ix(t=>K(t)===k&&v(t)>v(c));if(i>=0&&!awake.length)return{a:'use',i};}
  if(p.hp<p.mhp*.4&&awake.length){
    if((i=ix(t=>['heal','full'].includes(t.id)&&E.known(S,t)))>=0)return{a:'use',i};
    const m=awake.sort((a,b)=>E.dist(a,p)-E.dist(b,p))[0],dx=m.x-p.x,dy=m.y-p.y;
    if((!dx||!dy||Math.abs(dx)===Math.abs(dy))&&(i=ix(t=>K(t)==='staff'&&t.n>0))>=0)return{a:'use',i,d:E.dirTo(p,m)};
    if((i=ix(t=>['bolt','lull'].includes(t.id)&&E.known(S,t)))>=0)return{a:'use',i};
    if((i=ix(t=>K(t)==='herb'&&!E.known(S,t)))>=0)return{a:'use',i};
  }
  if(!awake.length&&(i=ix(t=>['letter','herb'].includes(K(t))&&(!E.known(S,t)||['edge','guard','seal','light','power','life','wise'].includes(t.id))))>=0)return{a:'use',i,j:0};
  if(!awake.length&&p.hp<p.mhp*.7&&p.food>25)return{a:'wait'};
  const wd0=awake.find(m=>m.k==='warden'&&m.wind===1&&E.dist(m,p)<=1);
  const red=awake.flatMap(m=>m.k==='lord'?E.zone(S,m):[]),on=(x,y)=>red.some(t=>t.x===x&&t.y===y);
  if(on(p.x,p.y))for(let d=0;d<8;d++)if(E.pass(S,p.x,p.y,d)){const x=p.x+DIRS[d][0],y=p.y+DIRS[d][1];if(!E.monAt(S,x,y)&&!on(x,y))return{a:'move',d};}
  if(awake.some(m=>m.guard)&&!awake.some(m=>!m.guard&&E.dist(m,p)<=1))return{a:'wait'};
  if(wd0)for(let d=0;d<8;d++)if(E.pass(S,p.x,p.y,d)){const x=p.x+DIRS[d][0],y=p.y+DIRS[d][1];if(!E.monAt(S,x,y)&&E.dist({x,y},wd0)>1)return{a:'move',d};}
  const n=awake.sort((a,b)=>E.dist(a,p)-E.dist(b,p))[0];
  if(n){const d=E.dirTo(p,n);if(E.dist(n,p)===1&&E.pass(S,p.x,p.y,d))return{a:'move',d};
    const dx=n.x-p.x,dy=n.y-p.y;if((!dx||!dy||Math.abs(dx)===Math.abs(dy))&&(i=ix(t=>t.id==='arrow'))>=0)return{a:'use',i,d};
    const r=E.route(S,n.x,n.y);if(r>=0)return{a:'move',d:r};}
  // ボットは壺を使いこなせないので、かばんを埋めないよう投げて割る
  if(!awake.length&&(i=ix(t=>K(t)==='pot'&&!t.debt))>=0)return{a:'throw',i,d:0};
  // 店: 装備の更新・回復・食料・正体不明の草を、手持ちの範囲で買う
  const want=t=>{const k=K(t);if(k==='weapon'||k==='shield'){const c=E.eq(S,k);return ITEMS[t.id].v+t.plus>(c?ITEMS[c.id].v+c.plus:0);}return k==='food'||['heal','full'].includes(t.id)||k==='herb'&&!E.known(S,t);};
  const o0=E.itemAt(S,p.x,p.y);if(o0&&o0.it.debt&&o0.it.debt<=p.gold&&want(o0.it)&&inv.length<20&&E.trading(S)){stat.buy++;return{a:'buy'};}
  // 拾う→未踏→階段
  const F=E.flow(S,p.x,p.y,c=>S.seen[c]);let b=null,bd=1e9;
  for(const o of S.items)if(!(o.it.debt&&(o.it.debt>p.gold||!want(o.it)||!E.trading(S)&&S.shop.met))&&S.seen[id(o.x,o.y)]&&F[id(o.x,o.y)]>0&&(inv.length<20||o.it.id==='parcel')&&F[id(o.x,o.y)]<bd){bd=F[id(o.x,o.y)];b=o;}
  if(!b)for(let c=0;c<F.length;c++)if(F[c]>0&&F[c]<bd){const x=c%W,y=(c/W)|0;if(DIRS.some(([a,e])=>E.open(S,x+a,y+e)&&!S.seen[id(x+a,y+e)])){bd=F[c];b={x,y};}}
  if(!b&&S.stairs.x>=0){if(p.x===S.stairs.x&&p.y===S.stairs.y)return{a:'stairs',go:'deeper'};b=S.stairs;}
  if(!b)b=S.mons.find(m=>E.MONS[m.k].boss); // 階段が出ていない階では番人へ向かう
  if(b){const r=E.route(S,b.x,b.y);if(r>=0)return{a:'move',d:r};
    // わなで塞がれていたら踏んで通る
    const kp=E.keeper(S),G=E.flow(S,b.x,b.y,c=>!(kp&&c===id(kp.x,kp.y)&&E.calm(S,kp))),c=G[id(p.x,p.y)];for(let d=0;d<8;d++)if(E.pass(S,p.x,p.y,d)&&G[id(p.x+DIRS[d][0],p.y+DIRS[d][1])]===c-1)return{a:'move',d};}
  return{a:'move',d:(S.turn*5+S.p.x)%8};
}
const stat={buy:0,shops:0,gold:0};
const DEEP=process.argv[4]==null?null:+process.argv[4];
const N=+process.argv[2]||60,FROM=+process.argv[3]||1,end={},causes={};let clear=0,stuck=0,turns=0,lv={};
for(let s=FROM;s<FROM+N;s++){const S=E.create(s*7919);if(DEEP!=null){const p=S.p;S.floor=10;S.got=1;p.inv=[{id:DEEP>4?'shears':'sword',plus:DEEP,eq:1},{id:DEEP>4?'scale':'iron',plus:DEEP,eq:1},{id:'arrow',n:30},{id:'bigbread'},...['heal','heal','heal','full','lull','bolt'].map(id=>({id})),{id:'zap',n:5}];for(const i of p.inv)S.ident[i.id]=1;while(p.lv<14){p.lv++;p.mhp+=5;}p.exp=E.NEED[14];p.hp=p.mhp+=8;S.stairs={x:p.x,y:p.y};E.act(S,{a:'stairs',go:'deeper'});}let n=0,idle=0,fl=0;
  while(!S.over&&n++<(DEEP==null?8000:20000)){
    if(S.floor!==fl){fl=S.floor;const F=E.flow(S,S.p.x,S.p.y);S.map.forEach((t,c)=>{if(t&&F[c]<0)throw Error('不通 seed '+s+' F'+fl)});(lv[fl]??=[]).push(S.p.lv);if(S.shop)stat.shops++;}
    // 何もできない手を3回続けて選んだら、向きを順に試して抜け出す
    const t0=S.turn;E.act(S,idle<3?bot(S):{a:'move',d:n%8});idle=S.turn>t0||S.floor!==fl?0:idle+1;
    const pos=new Set([id(S.p.x,S.p.y)]);for(const m of S.mons){const c=id(m.x,m.y);if(pos.has(c)||!S.map[c])throw Error('重なり seed '+s+' turn '+S.turn);pos.add(c);}
    if(S.p.inv.length>20||[S.p.hp,S.p.food,S.p.exp].some(Number.isNaN))throw Error('異常 '+s);
  }
  stat.gold+=S.p.gold;turns+=S.turn;if(!S.over){stuck++;console.log('stuck',s,'F'+S.floor,'turn',S.turn,JSON.stringify(bot(S)),S.log.at(-1).t);}else if(S.over==='clear')clear++;else{end[S.floor]=(end[S.floor]||0)+1;causes[S.cause]=(causes[S.cause]||0)+1;}}
console.log({N,...stat,clear,stuck,avgTurn:Math.round(turns/N),diedAt:end,lvAt:Object.fromEntries(Object.entries(lv).map(([k,v])=>[k,(v.reduce((a,b)=>a+b)/v.length).toFixed(1)]))});
console.log(Object.entries(causes).sort((a,b)=>b[1]-a[1]).slice(0,10));
if(stuck)process.exitCode=1; // 自動テストで気づけるよう、失敗として終わる
