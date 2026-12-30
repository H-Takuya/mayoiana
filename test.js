// 店の規則と、でたらめな操作への耐性を検査する: node test.js
require('./engine.js');const E=globalThis.Engine,{ITEMS,DIRS,id}=E,A=require('assert');
let seed=1;
function shop(){for(;;seed++){const S=E.create(seed);S.floor=2+seed%7;const p=S.p;
  // 本物の階段移動で次の階を作る
  p.x=S.stairs.x;p.y=S.stairs.y;E.act(S,{a:'stairs'});if(!S.shop)continue;seed++;S.mons=S.mons.filter(m=>m.k==='keeper');p.hp=p.mhp=500;return S;}}
const goods=S=>S.items.filter(o=>o.it.debt),stand=(S,o)=>{S.p.x=o.x;S.p.y=o.y;},ix=(S,f)=>S.p.inv.findIndex(f);
const T={
  買う(){const S=shop(),o=goods(S)[0],c=o.it.debt;stand(S,o);S.p.gold=c-1;A(!E.act(S,{a:'buy'}));S.p.gold=c+5;A(E.act(S,{a:'buy'}));A.equal(S.p.gold,5);A.equal(E.unpaid(S),0);},
  歩いただけでは拾わない(){const S=shop(),o=goods(S)[0],d=[0,2,4,6].find(d=>E.pass(S,o.x,o.y,d)&&!E.monAt(S,o.x+DIRS[d][0],o.y+DIRS[d][1])),n=S.p.inv.length;S.p.x=o.x+DIRS[d][0];S.p.y=o.y+DIRS[d][1];E.act(S,{a:'move',d:(d+4)%8});A.equal(S.p.inv.length,n);A(E.itemAt(S,o.x,o.y));},
  未払いなら出口をふさぎ_返せばどく(){const S=shop(),o=goods(S)[0],k=E.keeper(S),{post,side}=S.shop;stand(S,o);A(E.act(S,{a:'take'}));A.deepEqual([k.x,k.y],[post.x,post.y]);A(E.act(S,{a:'drop',i:S.p.inv.length-1}));A.equal(E.unpaid(S),0);A(E.itemAt(S,o.x,o.y).it.debt);A.deepEqual([k.x,k.y],[side.x,side.y]);},
  未払いを使うと請求が残る(){const S=shop(),o=goods(S)[0];o.it={id:'bread',debt:40};stand(S,o);E.act(S,{a:'take'});E.act(S,{a:'use',i:S.p.inv.length-1});A.equal(E.unpaid(S),40);S.p.gold=39;A(!E.act(S,{a:'pay'}));S.p.gold=50;A(E.act(S,{a:'pay'}));A.equal(S.p.gold,10);A.equal(E.unpaid(S),0);},
  売り物の矢は撃った分だけ請求(){const S=shop(),o=goods(S)[0];o.it={id:'arrow',n:10,debt:50};stand(S,o);E.act(S,{a:'take'});const i=ix(S,t=>t.debt);A(i>=0);const d=[0,2,4,6].find(d=>{let x=o.x,y=o.y;while(E.pass(S,x,y,d)){x+=DIRS[d][0];y+=DIRS[d][1];}return E.roomOf(S,x,y)===S.shop.room&&!S.mons.some(m=>m.x===o.x||m.y===o.y);})??0;E.act(S,{a:'use',i,d});A(S.shop.mad||E.unpaid(S)+goods(S).filter(q=>q.it.id==='arrow'&&q.it.n===1).reduce((a,q)=>a+q.it.debt,0)>=50);},
  売る(){const S=shop();stand(S,goods(S)[0]);const i=ix(S,t=>t.id==='bread'),c=E.sellPrice(S.p.inv[i]),n=S.p.inv.length;A(E.act(S,{a:'sell',i}));A.equal(S.p.gold,c);A.equal(S.p.inv.length,n-1);A(!E.act(S,{a:'sell',i:0}),'装備中は売れない');A(c<ITEMS.bread.p);},
  未払いで外へ出ると泥棒(){const S=shop(),o=goods(S)[0];stand(S,o);E.act(S,{a:'take'});S.p.x=S.shop.door.x;S.p.y=S.shop.door.y;const n=S.p.inv.length;E.act(S,{a:'wait'});A(S.shop.mad);A.equal(E.unpaid(S),0);A.equal(S.p.inv.length,n);A(!E.trading(S));},
  店主と入れ替わって抜けられる(){const S=shop(),o=goods(S)[0],{post,door}=S.shop,d=E.dirTo(door,post);stand(S,o);E.act(S,{a:'take'});S.p.x=post.x+DIRS[d][0];S.p.y=post.y+DIRS[d][1];S.items=S.items.filter(q=>q.x!==S.p.x||q.y!==S.p.y);S.p.inv.push({id:'swap',n:3});E.act(S,{a:'use',i:S.p.inv.length-1,d:(d+4)%8});A.deepEqual([S.p.x,S.p.y],[post.x,post.y]);A(!S.shop.mad);E.act(S,{a:'move',d:(d+4)%8});A(S.shop.mad);},
  攻撃は一度警告(){const S=shop(),k=E.keeper(S),{post}=S.shop;S.p.x=post.x;S.p.y=post.y;const d=E.dirTo(post,k);A(!E.act(S,{a:'move',d}));A(!E.act(S,{a:'hit',d}));A(!S.shop.mad);let n=0;while(!S.shop.mad&&n++<9)E.act(S,{a:'hit',d});A(S.shop.mad);},
  歩く経路は店主をよける(){const S=shop(),k=E.keeper(S),{door,post}=S.shop;S.seen.fill(1);for(const o of goods(S)){stand(S,o);for(let n=0;n<40&&(S.p.x!==door.x||S.p.y!==door.y);n++){const d=E.route(S,door.x,door.y);A(d>=0);S.p.x+=DIRS[d][0];S.p.y+=DIRS[d][1];A(S.p.x!==k.x||S.p.y!==k.y);}A.deepEqual([S.p.x,S.p.y],[door.x,door.y]);}},
  階を下りると精算は消える(){const S=shop(),o=goods(S)[0];stand(S,o);E.act(S,{a:'take'});S.p.x=S.stairs.x;S.p.y=S.stairs.y;E.act(S,{a:'stairs'});A.equal(E.unpaid(S),0);}
};
// 自動照準。何もない広間で確かめる
function hall(...ms){const S=E.create(1);S.map.fill(0);S.rooms=[{x:1,y:1,w:20,h:20}];for(let y=1;y<21;y++)for(let x=1;x<21;x++)S.map[id(x,y)]=1;S.items=[];S.traps=[];S.stairs={x:-1,y:-1};S.shop=null;S.p.x=S.p.y=5;
  S.mons=ms.map(([x,y,k='golem',sleep=0],u)=>({u:u+1,k,x,y,hp:52,mhp:52,sleep,conf:0,slow:0,dir:4}));return S;}
const aims=(S,r=10)=>E.targets(S,r).map(t=>[t.d,t.m.u]);
Object.assign(T,{
  照準は一直線だけで_眠る敵も含む(){A.deepEqual(aims(hall([9,5],[8,6])),[[2,1]]);A.deepEqual(aims(hall([8,8,'golem',999])),[[3,1]]);A.deepEqual(aims(hall([8,6])),[]);A.deepEqual(aims(hall([9,5],[5,2])),[[0,2],[2,1]]);},
  照準は手前の敵で止まり_射程を守る(){A.deepEqual(aims(hall([9,5],[7,5])),[[2,2]]);A.deepEqual(aims(hall([15,5])),[[2,1]]);A.deepEqual(aims(hall([16,5])),[]);A.deepEqual(aims(hall([17,5]),12),[[2,1]]);A.deepEqual(aims(hall([18,5]),12),[]);},
  照準は壁と角を通らず_見えない敵を教えない(){let S=hall([9,5]);S.map[id(7,5)]=0;A.deepEqual(aims(S),[]);S=hall([8,8]);S.map[id(6,5)]=0;A.deepEqual(aims(S),[]);S=hall([9,5]);S.rooms=[];A.deepEqual(aims(S),[]);},
  照準は平常の店主を数えず_後ろの敵にも届かない(){const S=hall([7,5,'keeper'],[9,5]);S.shop={room:0,mad:0};A.deepEqual(aims(S),[]);S.shop.mad=1;A.deepEqual(aims(S),[[2,1]]);},
  照準は状態を変えず_実際に当たる敵と一致する(){let n=0;for(let s=1;s<30;s++)for(const it of [{id:'zap',n:5},{id:'arrow',n:5}]){const S=E.create(s);S.mons.forEach((m,i)=>{const r=S.rooms[E.roomOf(S,S.p.x,S.p.y)],x=r.x+i%r.w,y=r.y+(i*3)%r.h;if(!E.monAt(S,x,y)&&(x!==S.p.x||y!==S.p.y)){m.x=x;m.y=y;m.hp=m.mhp=99;}});S.p.inv=[it];
    const b=JSON.stringify(S),ts=E.targets(S,it.id==='zap'?12:10);A.equal(JSON.stringify(S),b);
    for(let d=0;d<8;d++){const Q=JSON.parse(b),t=ts.find(t=>t.d===d);E.act(Q,{a:'use',i:0,d});const f=Q.ev.find(e=>e.t==='fly'),m=E.monAt(S,f.b.x,f.b.y);A.equal(m?.u,t?.m.u);if(t)n++;}}A(n>50);}
});
// 壺。敵とわなを除いた階で試す
const calmFloor=()=>{const S=E.create(seed++);S.mons=[];S.traps=[];S.items=[];return S;},pot=(id,n=4)=>({id,n,in:[]}),last=S=>S.log.slice(-6).map(l=>l.t).join();
const give=(S,...a)=>a.map(t=>(S.p.inv.push(t),t)),use=(S,p,t)=>E.act(S,{a:'use',i:S.p.inv.indexOf(p),...(t&&{j:S.p.inv.indexOf(t)})}),smash=(S,p,d=2)=>E.act(S,{a:'throw',i:S.p.inv.indexOf(p),d});
Object.assign(T,{
  壺_保存は出し入れできる(){const S=calmFloor(),[k,h]=give(S,pot('keep'),{id:'heal'}),a=S.p.inv.find(t=>t.id==='arrow'),n=S.p.inv.length;
    A(E.itemName(S,k).endsWith('[4]')&&!E.known(S,k));const before=JSON.stringify(S);A.equal(use(S,k),'pick');S.ev=JSON.parse(before).ev;A.equal(JSON.stringify(S),before,'選ぶだけでは何も変わらない');
    A(use(S,k,h));A(E.known(S,k));A(use(S,k,a));A.equal(k.n,2);A.equal(S.p.inv.length,n-2);A.deepEqual(k.in.map(t=>t.id),['heal','arrow']);
    give(S,{id:'arrow',n:3});A(E.act(S,{a:'out',i:S.p.inv.indexOf(k),j:1}));A.equal(S.p.inv.filter(t=>t.id==='arrow').length,1);A.equal(S.p.inv.find(t=>t.id==='arrow').n,13);A.equal(k.n,3);
    while(S.p.inv.length<20)give(S,{id:'bread'});A(!E.act(S,{a:'out',i:S.p.inv.indexOf(k),j:0}));A.equal(k.in.length,1);},
  壺_入れられない物(){const S=calmFloor(),[k,m]=give(S,pot('keep',1),pot('merge')),t=S.turn;A(!use(S,k,m));A(!use(S,k,k));A(!use(S,k,S.p.inv[0]));A(last(S).includes('先に外そう'));A.equal(S.turn,t);A.equal(k.n,1);A(!E.known(S,k));A(use(S,k,S.p.inv.find(t=>t.id==='bread')));A(!use(S,k));A(!use(S,k,S.p.inv.find(t=>t.id==='arrow')));A.equal(k.n,0);},
  壺_合成(){const S=calmFloor(),[m,a,b,c,d]=give(S,pot('merge',5),{id:'sword',plus:2},{id:'wood',plus:-1},{id:'knife',plus:3},{id:'iron',plus:2});for(const t of[a,b,c,d])A(use(S,m,t));A.deepEqual(m.in.map(t=>[t.id,t.plus]),[['sword',5],['wood',1]]);A.equal(m.n,1);A(!E.act(S,{a:'out',i:S.p.inv.indexOf(m),j:0}));
    A(smash(S,m));A.equal(S.items.find(o=>o.it.id==='sword').it.plus,5);A.equal(S.items.length,2);
    const[q,x,y]=give(S,pot('merge'),{id:'knife',plus:-2},{id:'knife',plus:-2});use(S,q,x);use(S,q,y);A.equal(x.plus,-2,'強さは0より下がらない');},
  壺_見分け(){const S=calmFloor(),[m,h]=give(S,pot('appraise'),{id:'warp'});A(use(S,m,h));A(S.ident.warp);A(!E.act(S,{a:'out',i:S.p.inv.indexOf(m),j:0}));},
  壺_変化(){const S=calmFloor(),[m,...a]=give(S,pot('change',5),{id:'heal'},{id:'heal'},{id:'heal'},{id:'heal'},{id:'heal'});for(const h of a)A(use(S,m,h));A.equal(m.in.length,5);for(const t of m.in)A(t.id!=='heal'&&ITEMS[t.id].w&&ITEMS[t.id].k!=='pot');},
  壺_割ると中身が全部出る(){const S=calmFloor(),k=pot('keep',0);k.in=['heal','bread','ward','zap','arrow'].map(i=>({id:i,n:5}));give(S,k);A(smash(S,k,seed%8));A(!S.p.inv.includes(k));A.deepEqual(S.items.map(o=>o.it.id).sort(),['arrow','bread','heal','ward','zap']);},
  壺_敵に当てる(){const S=calmFloor(),d=[0,2,4,6].find(d=>E.pass(S,S.p.x,S.p.y,d)),k=pot('keep');k.in=[{id:'heal'}];give(S,k);S.mons=[{u:99,k:'golem',x:S.p.x+DIRS[d][0],y:S.p.y+DIRS[d][1],hp:52,mhp:52,sleep:0,conf:0,slow:0,dir:4}];smash(S,k,d);A(S.mons[0].hp===48||last(S).includes('かわされた'));A(S.items.some(o=>o.it.id==='heal'));},
  壺_置き場がなければ消えたと伝える(){const S=calmFloor(),k=pot('keep');k.in=[{id:'bread'}];give(S,k);S.map.forEach((t,i)=>t&&S.items.push({x:i%E.W,y:(i/E.W)|0,it:{id:'heal'}}));smash(S,k);A(last(S).includes('パンは消えてしまった'));},
  壺_パンにすると中身はこぼれる(){const S=calmFloor(),k=pot('merge',2),f={id:'feast'};k.in=[{id:'sword',plus:3}];give(S,k,f);A(use(S,f,k));A.equal(S.items.length,1);A.equal(S.items[0].it.plus,3);A(S.p.inv.some(t=>t.id==='bigbread')&&!S.p.inv.includes(k));},
  壺の中の手紙はヤギに食べられない(){const S=calmFloor(),k=pot('keep');k.in=[{id:'edge'}];give(S,k);const d=[0,2,4,6].find(d=>E.pass(S,S.p.x,S.p.y,d));S.p.hp=S.p.mhp=9999;S.mons=[{u:99,k:'goat',x:S.p.x+DIRS[d][0],y:S.p.y+DIRS[d][1],hp:14,mhp:14,sleep:0,conf:0,slow:0,dir:4}];for(let n=0;n<20;n++)E.act(S,{a:'wait'});A.equal(k.in.length,1);A(!S.log.some(l=>l.t.includes('食べて')));},
  店_商品を壺に隠せない(){const S=shop(),o=goods(S)[0],k=pot('keep');give(S,k);o.it={id:'heal',debt:60};stand(S,o);E.act(S,{a:'take'});A(use(S,k,S.p.inv.at(-1)));A.equal(E.unpaid(S),60);A(!k.in[0].debt);A(last(S).includes('60枚が未払い'));
    A(E.act(S,{a:'out',i:S.p.inv.indexOf(k),j:0}));A(E.act(S,{a:'drop',i:S.p.inv.length-1}));A.equal(E.unpaid(S),60,'出して置いても請求は残る');S.p.gold=60;A(E.act(S,{a:'pay'}));A.equal(E.unpaid(S),0);A.equal(S.p.gold,0);},
  店_売り物の壺を使う(){const S=shop(),o=goods(S)[0],k=o.it={...pot('keep'),debt:200};stand(S,o);E.act(S,{a:'take'});A.equal(use(S,k),'pick');A.equal(S.p.due,0);A(use(S,k,S.p.inv.find(t=>t.id==='bread')));A(!k.debt);A.equal(E.unpaid(S),200);
    A(E.act(S,{a:'drop',i:S.p.inv.indexOf(k)}));A.equal(E.unpaid(S),200,'返したことにはならない');A.equal(k.in.length,1);S.p.gold=200;A(E.act(S,{a:'pay'}));A(!k.debt);},
  店_売り物の壺を割る(){const S=shop(),o=goods(S)[0],k=o.it={...pot('keep'),debt:200};stand(S,o);E.act(S,{a:'take'});S.mons[0].hp=S.mons[0].mhp=9999;smash(S,k,seed%8);A(S.shop.mad||E.unpaid(S)===200);A(!S.items.some(q=>q.it===k));},
  店_中身入りの壺は売れない(){const S=shop(),k=pot('keep',3);k.in=[{id:'heal'}];give(S,k);stand(S,goods(S)[0]);const i=S.p.inv.indexOf(k);A(!E.act(S,{a:'sell',i}));A(last(S).includes('売れない'));k.in=[];k.n=4;A(E.act(S,{a:'sell',i}));A.equal(S.p.gold,80);},
  壺がない古い保存データ(){const S=E.create(seed++),old={...S.fake};for(const i in ITEMS)if(ITEMS[i].k==='pot')delete S.fake[i];const c=JSON.parse(JSON.stringify(S));E.fillFake(S);E.fillFake(c);A.deepEqual(S,c,'補い方も再現できる');
    for(const i in old){A(S.fake[i]);if(ITEMS[i].k!=='pot')A.equal(S.fake[i],old[i]);}A.equal(new Set(Object.values(S.fake)).size,Object.keys(old).length);A(!E.itemName(S,pot('keep')).includes('undefined'));const r=S.r;E.fillFake(S);A.equal(S.r,r);}
});
for(const k in T){for(let n=0;n<40;n++)T[k]();console.log('ok',k);}
for(let s=1;s<=300;s++){const S=E.create(s*31);S.floor=1+s%9;S.p.x=S.stairs.x;S.p.y=S.stairs.y;E.act(S,{a:'stairs'});const f=S.floor;let n=0;
  for(;n<3000&&!S.over&&S.floor===f;n++){S.mons=S.mons.filter(m=>m.k==='keeper');S.traps=[];S.p.hp=S.p.mhp;S.p.food=100;const r=E.explore(S);if(r.d==null){A(r.done,'探索が途中で止まる '+s);break;}A(E.act(S,{a:'move',d:r.d}));}
  A(n<3000,'探索が終わらない '+s);if(!S.over){if(f<10)A.deepEqual([S.p.x,S.p.y],[S.stairs.x,S.stairs.y]);S.map.forEach((t,i)=>A(!t||S.seen[i],'未踏が残る '+s));A.equal(E.unpaid(S),0);}}
console.log('ok 自動探索で全域を回り階段に着く');
// 番人・長居・手紙・わな・店の救済
const deep=(n=10)=>{const S=E.create(seed++);while(S.floor<n){S.p.x=S.stairs.x;S.p.y=S.stairs.y;S.p.hp=S.p.mhp=9999;E.act(S,{a:'stairs'});}S.p.hp=S.p.mhp=9999;return S;};
const U={
  番人が小包を守る(){const S=deep(),w=S.mons.find(m=>m.k==='warden');A(w.sleep>100);A(!S.items.some(o=>o.it.id==='parcel'));S.mons=[w];S.traps=[];S.items=[];
    const d=[0,1,2,3,4,5,6,7].find(d=>E.pass(S,w.x,w.y,d));S.p.x=w.x+DIRS[d][0];S.p.y=w.y+DIRS[d][1];S.p.str=99;let n=0;while(S.mons.includes(w)&&n++<99)E.act(S,{a:'hit',d:(d+4)%8});A(S.items.some(o=>o.it.id==='parcel'));
    const o=S.items.find(o=>o.it.id==='parcel');S.mons=[];n=0;while(!S.got&&n++<20)E.act(S,{a:'move',d:E.route(S,o.x,o.y)});A(!S.over);A(S.got);A.equal(E.act(S,{a:'stairs'}),'gate');E.act(S,{a:'stairs',go:'home'});A.equal(S.over,'clear');},
  番人の大振りは離れれば空振り(){for(const far of[0,1]){const S=hall([9,5,'warden']),w=S.mons[0];w.hp=w.mhp=170;S.p.hp=S.p.mhp=999;S.p.x=far?7:8;w.cd=9;w.wind=1;E.act(S,{a:'wait'});A.equal(S.p.hp<999,!far);A.equal(w.wind,far?2:0);if(far){const x=w.x;E.act(S,{a:'wait'});A.equal(w.x,x);}}},
  小包を拾った瞬間は敵が動かない(){const S=hall([5,5,'golem']);S.floor=10;S.p.hp=1;S.p.x=6;S.p.y=5;S.items=[{x:7,y:5,it:{id:'parcel'}}];E.act(S,{a:'move',d:2});A(!S.over);A.equal(S.p.hp,1);A(S.ev.some(e=>e.t==='gate'));E.act(S,{a:'stairs',go:'deeper'});A.equal(S.floor,11);},
  出口は15_20_25階だけ(){for(const f of[11,14,15,16,25,29]){const S=hall();S.floor=f;S.stairs={x:S.p.x,y:S.p.y};const r=E.act(S,{a:'stairs'});A.equal(r,f%5?true:'gate');A.equal(S.floor,f%5?f+1:f);}},
  鏡の番人は構えている間はね返す(){const S=hall([8,5,'mirror']),m=S.mons[0];S.floor=20;S.p.x=7;S.p.y=5;S.p.hp=S.p.mhp=999;m.cd=0;E.act(S,{a:'wait'});A.equal(m.guard,3);const h=m.hp;const me=()=>S.ev.some(e=>e.t==='num'&&e.me);let back=0;for(let i=0;i<9&&!back;i++){m.guard=3;E.act(S,{a:'hit',d:2});back=me();}A(back);A.equal(m.hp,h);m.guard=1;E.act(S,{a:'wait'});A.equal(m.guard,0);for(let i=0;i<9&&m.hp===h;i++){m.cd=9;E.act(S,{a:'hit',d:2});}A(m.hp<h);},
  鏡の番人を倒すと階段が出る(){const S=hall([8,5,'mirror']);S.floor=20;S.stairs={x:-1,y:-1};S.p.x=7;S.p.y=5;S.p.str=99;S.p.hp=999;S.mons[0].hp=1;for(let i=0;i<20&&S.mons.length;i++)E.act(S,{a:'hit',d:2});A(S.map[id(S.stairs.x,S.stairs.y)]&&!E.itemAt(S,S.stairs.x,S.stairs.y));A(S.items.some(o=>o.it.id==='seal'));},
  主の光線は線を外れれば当たらない(){for(const on of[1,0]){const S=hall([9,5,'lord']),m=S.mons[0];S.floor=30;S.p.hp=S.p.mhp=999;S.p.x=7;S.p.y=on?5:4;m.wind=1;A.equal(E.zone(S,m).some(t=>t.x===S.p.x&&t.y===S.p.y),!!on);E.act(S,{a:'wait'});A.equal(S.p.hp<999,!!on);A.equal(m.wind,2);}},
  消印を拾うと完全踏破(){const S=hall();S.floor=30;S.items=[{x:S.p.x+1,y:S.p.y,it:{id:'crown'}}];E.act(S,{a:'move',d:2});A.equal(S.over,'clear');},
  さび止めと火よけは合成と引き継ぎで残る(){const S=hall();S.p.inv=[{id:'steel',plus:1,eq:1},{id:'fireg',plus:0},{id:'iron',plus:1,coat:1},{id:'merge',n:5,in:[]}];S.ident.merge=1;A.deepEqual(E.fusion(S,S.p.inv[3]).out,[{id:'steel',plus:2,coat:1,fire:1}]);A(E.act(S,{a:'fuse',i:3}));const s=E.eq(S,'shield');A(s.coat&&s.fire&&s.plus===2);S.traps=[];for(let i=0;i<12;i++){S.traps=[{x:S.p.x+1,y:S.p.y,t:'rust',seen:0}];E.act(S,{a:'move',d:2});E.act(S,{a:'move',d:6});}A.equal(s.plus,2);const g=E.heirloom(S).gear[0],N=E.create(3,E.heirloom(S));A(g.coat&&g.fire);A(E.eq(N,'shield').coat);},
  火よけは炎を半分にする(){const f=fire=>{let mx=0;for(let n=0;n<60;n++){const S=hall([9,5,'drake']);S.floor=20;S.p.hp=S.p.mhp=999;S.p.x=6;S.p.y=5;S.p.inv=[{id:fire?'fireg':'steel',plus:0,eq:1}];S.r=n*77;E.act(S,{a:'wait'});if(S.ev.some(e=>e.k==='fire'))mx=Math.max(mx,999-S.p.hp);}return mx;};A(f(1)<=f(0)/2+1&&f(1)>0);},
  鴉から取り返せる(){let ok=0;for(let n=0;n<40&&!ok;n++){const S=hall([8,5,'crow']);S.r=n;S.floor=12;S.p.x=7;S.p.y=5;S.p.hp=S.p.mhp=999;S.p.inv=[{id:'full'}];E.act(S,{a:'wait'});const m=S.mons[0];if(!m.loot)continue;A.equal(S.p.inv.length,0);S.p.x=m.x-1;S.p.y=m.y;if(!S.map[id(S.p.x,S.p.y)])continue;m.hp=1;S.p.str=99;for(let i=0;i<9&&S.mons.length;i++){m.x=S.p.x+1;m.y=S.p.y;E.act(S,{a:'hit',d:2});}ok=S.items.some(o=>o.it.id==='full');}A(ok);},
  騎士は矢を弾く(){const S=hall([9,5,'knight']),m=S.mons[0],h=m.hp;S.p.hp=S.p.mhp=999;S.p.x=5;S.p.y=5;S.p.inv=[{id:'arrow',n:9}];for(let i=0;i<3;i++)E.act(S,{a:'use',i:0,d:2});A.equal(m.hp,h);},
  だるまは隣で倒すと爆発(){for(const far of[0,1]){const S=hall([8,5,'bomb'],[9,5,'bomb']);S.mons[0].hp=1;S.p.lv=40;S.p.hp=S.p.mhp=999;S.p.str=99;S.p.x=far?4:7;S.p.y=5;S.p.inv=[{id:'arrow',n:30}];S.mons[1].sleep=999;S.mons[1].hp=S.mons[1].mhp=500;let hp;for(let i=0;i<20&&S.mons.length===2;i++){S.mons[0].x=8;S.mons[0].y=5;S.mons[0].slow=1;hp=S.p.hp=999;E.act(S,far?{a:'use',i:0,d:2}:{a:'hit',d:2});}A.equal(S.mons.length,1);if(!far)A(S.p.hp<=989);A(S.mons[0].hp<=480);}},
  眠っていても殴られれば目が覚め_続けて眠らされない(){for(let n=0;n<60;n++){const S=hall([6,5,'owl'],[4,5,'wolf'],[5,4,'wolf']);S.r=n*91;S.p.hp=S.p.mhp=900;S.p.sleep=n%2?4:0;const t=S.turn;E.act(S,{a:'wait'});A(S.turn-t<=4,'長すぎる '+(S.turn-t));const hits=S.ev.filter(e=>e.t==='num'&&e.me).length;A(hits<=10,'1回の操作で'+hits+'回');}
    const S=hall([6,5,'owl']);S.p.hp=S.p.mhp=900;S.p.alert=1e9;for(let i=0;i<60;i++){E.act(S,{a:'wait'});A(!S.p.sleep);}},
  番人には転送とのろまが効かない(){const S=hall([9,5,'warden']),w=S.mons[0];w.hp=w.mhp=170;w.cd=99;S.p.hp=S.p.mhp=999;S.p.inv=[{id:'slow',n:5},{id:'away',n:5},{id:'sleepy'}];E.act(S,{a:'use',i:0,d:2});A(!w.slow);E.act(S,{a:'use',i:1,d:2});A(E.dist(w,S.p)<=4);},
  立入禁止は攻撃で破れる(){const S=hall([6,5,'golem']);S.p.hp=S.p.mhp=999;S.p.inv=[{id:'ward'}];E.act(S,{a:'drop',i:0});E.act(S,{a:'wait'});A.equal(S.p.hp,999);A.equal(S.items.length,1);const m=S.mons[0];m.sleep=999;m.x=6;m.y=5;E.act(S,{a:'hit',d:2});A.equal(S.items.length,0);},
  長居すると見回りが来る(){const S=deep(4);S.since=799;S.mons=[];E.act(S,{a:'wait'});const m=S.mons.find(m=>m.hunt);A(m);const e=S.p.exp,far=E.flow(S,S.p.x,S.p.y)[id(m.x,m.y)];m.slow=0;for(let i=0;i<5;i++)E.act(S,{a:'wait'});A(E.flow(S,S.p.x,S.p.y)[id(m.x,m.y)]<far||m.conf);A.equal(S.p.exp,e);},
  壺_まとめて入れて割って取り出す(){const S=calmFloor(),[m,a,b]=give(S,pot('merge',5),{id:'knife',plus:3},{id:'sword',plus:1}),i=S.p.inv.indexOf(m);S.ident.merge=1;const eqk=S.p.inv[0],t=S.turn;
    A(E.act(S,{a:'use',i,j:[S.p.inv.indexOf(a),S.p.inv.indexOf(b),0]}));A.equal(S.turn,t+1);A.deepEqual(m.in.map(x=>[x.id,x.plus]),[['sword',4]]);A(!S.p.inv.includes(eqk));
    A(E.act(S,{a:'empty',i:S.p.inv.indexOf(m)}));A(!S.p.inv.includes(m));A.equal(S.items.length,0);A.equal(E.eq(S,'weapon'),b);A(!('wore' in b));},
  壺_保存から全部出す(){const S=calmFloor(),[k]=give(S,pot('keep',5));S.ident.keep=1;const n=S.p.inv.length;A(E.act(S,{a:'use',i:n-1,j:[1,2,3]}));A(!E.eq(S,'shield'));A(E.act(S,{a:'empty',i:S.p.inv.indexOf(k)}));A.equal(S.p.inv.length,n);A.equal(k.n,5);A(E.eq(S,'shield'));A(!E.act(S,{a:'empty',i:S.p.inv.indexOf(k)}));
    k.in=[{id:'heal'},{id:'heal'}];k.n=3;while(S.p.inv.length<19)give(S,{id:'bread'});A(E.act(S,{a:'empty',i:S.p.inv.indexOf(k)}));A.equal(k.in.length,1);A.equal(k.n,4);},
  壺_一度に合成(){const S=calmFloor();S.p.inv=[{id:'sword',plus:-1,eq:1},{id:'scale',plus:1},{id:'iron',plus:2,eq:1},{id:'knife',plus:3},{id:'wood',plus:0},pot('merge',5)];const m=S.p.inv.at(-1);A(!E.fusion(S,m),'正体不明の間は出ない');S.ident.merge=1;
    const f=E.fusion(S,m),t=S.turn,n=S.p.inv.length;A.deepEqual(f.out.map(o=>[o.id,o.plus]).sort(),[['scale',3],['sword',2]]);A(E.act(S,{a:'fuse',i:n-1}));A.equal(S.turn,t+1);A(!S.p.inv.includes(m));A.equal(E.eq(S,'weapon').id,'sword');A.equal(E.eq(S,'weapon').plus,2);A.equal(E.eq(S,'shield').id,'scale');A.equal(E.eq(S,'shield').plus,3);A.equal(S.p.inv.length,n-3);
    const Q=calmFloor(),[q]=give(Q,pot('merge',5));Q.ident.merge=1;A(!E.fusion(Q,q),'得がなければ出ない');A(!E.act(Q,{a:'fuse',i:Q.p.inv.indexOf(q)}));},
  壺_割って入りきらない物は足もとへ(){const S=calmFloor(),[k]=give(S,pot('appraise',0));k.in=[{id:'heal'},{id:'heal'},{id:'heal'}];while(S.p.inv.length<20)give(S,{id:'bread'});A(E.act(S,{a:'empty',i:S.p.inv.indexOf(k)}));A.equal(S.p.inv.length,20);A.equal(S.items.length,2);},
  強くてニューゲームは武器と盾だけ引き継ぐ(){const S=E.create(seed++);S.p.lv=15;S.p.gold=900;S.p.inv=[{id:'shears',plus:3,eq:1},{id:'sword',plus:1},{id:'heal'},{id:'scale',plus:2,eq:1},{id:'iron',plus:0,debt:400},{id:'merge',n:1,in:[{id:'wood',plus:4}]}];
    const h=E.heirloom(S),N=E.create(seed++,h);A.equal(N.loop,2);A.equal(E.heirloom(N).loop,3);A.equal(N.p.lv,1);A.equal(N.p.gold,0);A.deepEqual(N.p.inv.map(i=>i.id),['shears','scale','sword','wood','arrow','bread']);A.equal(E.eq(N,'weapon').plus,3);A.equal(E.eq(N,'shield').plus,2);
    const M=E.create(seed++,{loop:2,gear:[{id:'sword',plus:0,eq:0}]});A.deepEqual(M.p.inv.map(i=>[i.id,!!i.eq]),[['sword',true],['bagsh',true],['arrow',false],['bread',false]]);
    S.p.inv=Array.from({length:20},()=>({id:'sword',plus:0}));A(E.create(1,E.heirloom(S)).p.inv.length<=E.BAG);},
  手紙は最初から正体がわかる(){const S=E.create(seed++);for(const k in ITEMS)if(ITEMS[k].k==='letter'){A(E.known(S,{id:k}));A.equal(E.itemName(S,{id:k}),ITEMS[k].name);}A(!E.known(S,{id:'heal'})&&!E.known(S,{id:'zap'}));},
  投げた物と置いた物は探索で拾わない(){const S=hall([9,9,'slug']);S.mons=[];const p=S.p;p.inv=[{id:'heal'},{id:'poison'},{id:'arrow',n:5}];const at=k=>S.items.find(o=>o.it.id===k);
    A(E.act(S,{a:'throw',i:0,d:2}));A(at('heal').left);A(E.act(S,{a:'drop',i:0}));A(E.act(S,{a:'use',i:0,d:4}));A(at('arrow'));
    for(let n=0;n<300;n++){S.mons=[];const r=E.explore(S);if(r.d==null)break;E.act(S,{a:'move',d:r.d,auto:1});}
    A(at('heal')&&at('poison'));A(!at('arrow'));A.equal(p.inv.length,1);
    for(const k of['heal','poison']){const o=at(k);p.x=o.x-1;p.y=o.y;A(E.act(S,{a:'move',d:2,auto:1}));A(at(k));p.x=o.x-1;A(E.act(S,{a:'move',d:2}));A(!at(k));}},
  わなの上から歩ける(){const S=deep(3);S.seen.fill(1);S.mons=[];const t=S.traps[0];t.seen=1;S.p.x=t.x;S.p.y=t.y;S.traps=[t];const r=S.rooms.find((r,i)=>i!==E.roomOf(S,t.x,t.y));A(E.route(S,r.x,r.y)>=0);},
  強さの表示(){const S=E.create(1);A.deepEqual(E.power(S,{id:'sword',plus:2}),{n:9,diff:7});A.equal(E.power(S,{id:'heal'}),null);}
};
for(const k in U){for(let n=0;n<20;n++)U[k]();console.log('ok',k);}
{let have=0,run=0,worst=0;for(let s=0;s<200;s++){const S=E.create(5000+s);let gap=0,any=0;while(S.floor<9){S.p.x=S.stairs.x;S.p.y=S.stairs.y;S.p.hp=S.p.mhp=999;E.act(S,{a:'stairs'});if(S.shop){any++;gap=0;}else worst=Math.max(worst,++gap);}have+=any>0;run+=any;}
console.log('ok 店: 1軒以上',have/2+'%','平均',run/200,'最長の空き',worst);A(have>=190);}
// でたらめな操作。店の中から始める
let r=7;const R=n=>(r=(Math.imul(r,1103515245)+12345)>>>0,Math.floor(r/65536)%n),seen={};
for(let g=0;g<400;g++){const S=shop();S.p.inv=S.p.inv.concat(['swap','away','warp','haste','feast','sleepy','bolt','call','arrow','sword','iron'].map(i=>({id:i,n:5,...(ITEMS[i].v&&{plus:R(5)-2})})),['keep','merge','appraise','change'].map(i=>pot(i,3+R(3))));stand(S,goods(S)[0]);S.p.gold=R(300);
  for(let t=0;t<120&&!S.over;t++){const w=R(31),i=R(S.p.inv.length||1),d=R(8),pi=ix(S,t=>t.in&&t.id===['keep','merge','appraise','change'][t%4]),j=R(S.p.inv.length||1);
    const o=w<8?{a:'move',d}:w<11?{a:'take'}:w<12?{a:'buy'}:w<13?{a:'pay'}:w<14?{a:'sell',i}:w<16?{a:'use',i,d,j:R(9)}:w<18?{a:'throw',i,d}:w<19?{a:'drop',i}:w<20?{a:'hit',d}:w<24?{a:'use',i:pi<0?i:pi,j,d}:w<26?{a:'out',i:pi<0?i:pi,j:R(4)}:w<28?{a:'use',i:pi<0?i:pi,j:[j,R(20),R(20)]}:w<30?{a:'empty',i:pi<0?i:pi}:{a:'fuse',i:ix(S,t=>t.id==='merge')};if(w===30&&R(2))S.ident.merge=1;
    const count=()=>[...S.p.inv,...S.items.map(o=>o.it)].reduce((a,t)=>a+1+(t.in?.length||0),0),potUse=(o.a==='use'&&!Array.isArray(o.j)||o.a==='out')&&S.p.inv[o.i]?.in,c0=count(),f0=S.floor,kills=S.kills,nm=S.p.inv.filter(t=>ITEMS[t.id].k==='letter').length,mg=potUse&&S.p.inv[o.i].id==='merge';
    const t0=S.turn,ok=E.act(S,o),key=potUse?'壺'+o.a:o.a;if(ok)seen[key]=(seen[key]||0)+1;if(S.shop?.mad)seen['泥棒・敵対']=(seen['泥棒・敵対']||0)+1;
    const at=`g${g} t${t} ${JSON.stringify(o)}`,pos=new Set([id(S.p.x,S.p.y)]);
    for(const m of S.mons){const c=id(m.x,m.y);A(S.map[c]&&!pos.has(c),'重なり '+at);pos.add(c);}
    A(S.p.gold>=0&&Number.isInteger(S.p.gold)&&Number.isInteger(S.p.due)&&S.p.inv.length<=20,'数値 '+at);
    if(potUse&&ok&&ok!=='pick'&&S.floor===f0&&S.kills===kills&&S.p.inv.filter(t=>ITEMS[t.id].k==='letter').length>=nm-1&&!S.log.some(l=>l.n>=t0&&/食べて逃げた/.test(l.t))){const c=count();A(c===c0||c===c0-1&&(mg||o.a==='out'),`道具の総数 ${c0}→${c} `+at);} // 減るのは合成と矢の束ねだけ
    for(const q of[...S.p.inv,...S.items.map(o=>o.it)]){if(q.plus!=null)A(Number.isInteger(q.plus));if(q.in){A(q.n>=0&&q.n+q.in.length<=5&&(q.id==='merge'||q.n+q.in.length>=3),'容量 '+at);A(!q.debt||!q.in.length,'中身入りの商品 '+at);for(const t of q.in)A(!t.debt&&!t.eq&&!t.in&&!(t.plus<-ITEMS[t.id].v),'壺の中身 '+at);}}
    if(ok&&o.a==='empty'&&S.floor===f0&&S.kills===kills&&!S.log.some(l=>l.n>=t0&&/食べて逃げた|消えて/.test(l.t))){const c=count();A(c<=c0&&c>=c0-2,`全部出す ${c0}→${c} `+at);} // 減るのは割れた壺と矢の束ねだけ
    A([...S.p.inv,...S.items.map(o=>o.it)].every(q=>!q.wore)&&['weapon','shield'].every(k=>S.p.inv.filter(q=>q.eq&&ITEMS[q.id].k===k).length<2),'装備 '+at);
    A(!/undefined|NaN/.test(S.log.map(l=>l.t).join()+S.p.inv.map(t=>E.itemName(S,t)).join()),'名前 '+at);
    if(!S.over&&(!S.shop||S.shop.mad||E.roomOf(S,S.p.x,S.p.y)!==S.shop.room))A.equal(E.unpaid(S),0,'店外の未払い '+at);
  }}
console.log('ok でたらめ操作',seen);
// 地下11〜30階: 生成とでたらめな操作で壊れないか。階段は番人を倒すまで出ず、出口の階だけ選択になる
{const kinds={};for(let g=0;g<160;g++){const S=E.create(70000+g),f=11+g%20;S.floor=f-1;S.got=1;S.stairs={x:S.p.x,y:S.p.y};E.act(S,{a:'stairs',go:'deeper'});A.equal(S.floor,f);
  const boss=S.mons.filter(m=>E.MONS[m.k].boss);A.equal(boss.length,f%10?0:1);A.equal(S.stairs.x<0,!(f%10));A(!S.shop||f%10);A(!(f%5)?!S.traps.some(t=>t.t==='pit'):1);
  S.p.hp=S.p.mhp=400;S.p.lv=20;S.p.inv.push(...['seal','ward','bolt','call','warp','sleepy'].map(id=>({id})),{id:'zap',n:7},{id:'blow',n:7},{id:'fireg',plus:0},{id:'steel',plus:1},{id:'merge',n:5,in:[]},{id:'arrow',n:30});
  for(let t=0;t<250&&!S.over;t++){const w=R(20),i=R(S.p.inv.length||1),d=R(8);if(t%60===0&&boss[0]?.hp>0){const c=[0,1,2,3,4,5,6,7].find(d=>E.pass(S,boss[0].x,boss[0].y,d)&&!E.monAt(S,boss[0].x+DIRS[d][0],boss[0].y+DIRS[d][1]));if(c!=null){S.p.x=boss[0].x+DIRS[c][0];S.p.y=boss[0].y+DIRS[c][1];}if(t>120)boss[0].hp=1;}
    if(t%50===0)S.p.hp=S.p.mhp;const near=S.mons.find(m=>E.dist(m,S.p)===1);
    E.act(S,w<7?{a:'move',d}:w<12?{a:'hit',d:near?E.dirTo(S.p,near):d}:w<15?{a:'use',i,d,j:R(9)}:w<17?{a:'throw',i,d}:w<18?{a:'fuse',i}:w<19?{a:'stairs',go:'deeper'}:{a:'wait'});
    const at=`g${g} t${t} F${S.floor}`,pos=new Set([id(S.p.x,S.p.y)]);for(const m of S.mons){kinds[m.k]=1;const c=id(m.x,m.y);A(S.map[c]&&!pos.has(c),'重なり '+at);pos.add(c);A(Number.isFinite(m.hp)&&m.hp<=m.mhp,'敵HP '+at);}
    A(Number.isFinite(S.p.hp)&&S.p.inv.length<=20&&S.floor<=30,'数値 '+at);A(!/undefined|NaN/.test(S.log.map(l=>l.t).join()+S.p.inv.map(t=>E.itemName(S,t)).join()),'名前 '+at);JSON.parse(JSON.stringify(S));}}
A.deepEqual(['crow','knight','lamp','bomb','ogre','drake','mirror','lord'].filter(k=>!kinds[k]),[]);console.log('ok 深層のでたらめ操作');}
