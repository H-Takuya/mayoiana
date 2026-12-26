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
for(const k in T){for(let n=0;n<40;n++)T[k]();console.log('ok',k);}
for(let s=1;s<=300;s++){const S=E.create(s*31);S.floor=1+s%9;S.p.x=S.stairs.x;S.p.y=S.stairs.y;E.act(S,{a:'stairs'});const f=S.floor;let n=0;
  for(;n<3000&&!S.over&&S.floor===f;n++){S.mons=S.mons.filter(m=>m.k==='keeper');S.traps=[];S.p.hp=S.p.mhp;S.p.food=100;const r=E.explore(S);if(r.d==null){A(r.done,'探索が途中で止まる '+s);break;}A(E.act(S,{a:'move',d:r.d}));}
  A(n<3000,'探索が終わらない '+s);if(!S.over){A.deepEqual([S.p.x,S.p.y],[S.stairs.x,S.stairs.y]);S.map.forEach((t,i)=>A(!t||S.seen[i],'未踏が残る '+s));A.equal(E.unpaid(S),0);}}
console.log('ok 自動探索で全域を回り階段に着く');
// でたらめな操作。店の中から始める
let r=7;const R=n=>(r=(Math.imul(r,1103515245)+12345)>>>0,Math.floor(r/65536)%n),seen={};
for(let g=0;g<400;g++){const S=shop();S.p.inv=S.p.inv.concat(['swap','away','warp','haste','feast','sleepy','bolt','call','arrow'].map(i=>({id:i,n:5})));stand(S,goods(S)[0]);S.p.gold=R(300);
  for(let t=0;t<120&&!S.over;t++){const w=R(20),i=R(S.p.inv.length||1),d=R(8);
    const o=w<8?{a:'move',d}:w<11?{a:'take'}:w<12?{a:'buy'}:w<13?{a:'pay'}:w<14?{a:'sell',i}:w<16?{a:'use',i,d,j:R(9)}:w<18?{a:'throw',i,d}:w<19?{a:'drop',i}:{a:'hit',d};
    if(E.act(S,o))seen[o.a]=(seen[o.a]||0)+1;if(S.shop?.mad)seen['泥棒・敵対']=(seen['泥棒・敵対']||0)+1;
    const at=`g${g} t${t} ${JSON.stringify(o)}`,pos=new Set([id(S.p.x,S.p.y)]);
    for(const m of S.mons){const c=id(m.x,m.y);A(S.map[c]&&!pos.has(c),'重なり '+at);pos.add(c);}
    A(S.p.gold>=0&&Number.isInteger(S.p.gold)&&Number.isInteger(S.p.due)&&S.p.inv.length<=20,'数値 '+at);
    if(!S.over&&(!S.shop||S.shop.mad||E.roomOf(S,S.p.x,S.p.y)!==S.shop.room))A.equal(E.unpaid(S),0,'店外の未払い '+at);
  }}
console.log('ok でたらめ操作',seen);
