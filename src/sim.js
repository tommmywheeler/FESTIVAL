// ===================== PLANNING SIM (no DOM in here) =====================
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v, sum=a=>a.reduce((x,y)=>x+y,0), lerp=(a,b,t)=>a+(b-a)*t;
let S=null; // the save
function rnd(){let t=S.seed=(S.seed+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,1|t);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)), pick=a=>a[Math.floor(rnd()*a.length)], chance=p=>rnd()<p;
const nice=v=>{if(v<100)return Math.round(v/5)*5;const p=Math.pow(10,Math.floor(Math.log10(v))-1);return Math.round(v/p)*p};
const MONTHS=['September','October','November','December','January','February','March','April','May','June','July','August'];
const WEEKS=48, FEST=47; // the festival opens at the end of week index 47
const GRID=30;
const traderById=Object.fromEntries(TRADERS.map(t=>[t.id,t])), attrById=Object.fromEntries(ATTR.map(t=>[t.id,t])), teamById=Object.fromEntries(TEAM.map(t=>[t.id,t]));

function actFee(f){return 25*Math.pow(10,f/21)}
function actFans(f){return 12*Math.pow(10,f/25)}
function mkAct(id,a){return{id,n:a[0],g:a[1],f:a[2],t:a[3],tr:a[4],m:a[5],b:a[6],rel:0,mom:(a[4]=='riser'?4:a[4]=='fading'?-3:0),seen:0}}
function newGame(o){
 S={v:1,seed:(o.seed??(Math.random()*1e9))|0,name:o.name||'Little Field',year:1,week:0,cash:{easy:7000,normal:4500,hard:2600}[o.diff||'normal'],diff:o.diff||'normal',loan:o.diff=='hard'?1500:0,rep:22,trust:55,target:o.target||['kids'],
  loyal:[0,0,0,0,0,0],lsat:[50,50,50,50,50,50],aw:[46,42,38,42,42,22],lic:0,licPend:0,
  plots:{4:{own:false,paid:1}},objs:[],nid:1,acts:[],naid:1,book:{},offers:[],slots:{},
  traders:{},attr:{},pol:{days:'1',curfew:'23',age:'all',alcohol:'beer',byo:'camp',bar:'fair',search:'spot',drugs:'zero',water:'free',plastic:'ok',pitch:'std',dogs:'no'},
  tix:{price:15,early:20,camp:0,vip:0,park:0,on:false,sold:[0,0,0,0,0,0],vipSold:0,rev:0,hist:[]},
  crew:{guard:1,medic:1,clean:1,steward:1,tech:1},team:{},mkt:{},spons:[],sponOff:[],hype:5,annW:-9,ann:{},letters:[],usedL:{},log:[],hist:[],miles:{},flags:{},rivals:RIVALS.map(r=>({n:r[0],a:r[1],s:r[2]})),ledger:[],ins:false,fc:null,phase:'plan'};
 S.sc=o.sc||'field';
 if(S.sc=='quarry'){S.plots={2:{own:false,paid:1}};S.cash=5200;S.rep=20;S.trust=38;S.target=o.target||['rave','kids'];S.aw=[50,80,40,16,10,16]}
 if(S.sc=='manor'){S.plots={7:{own:false,paid:1}};S.cash=8500;S.rep=24;S.trust=42;S.strict=1.7;S.target=o.target||['glam','fam'];S.aw=[20,14,10,50,62,74]}
 if(S.sc=='sandbox'){S.plots={4:{own:true},1:{own:true},3:{own:true},5:{own:true},7:{own:true}};S.cash=2e6;S.rep=60;S.trust=70;S.lic=3;S.aw=S.aw.map(v=>v*30)}
 for(const t of o.target||[]) S.aw[TI[t]]*=1.6;
 for(const a of ACTS){const x=mkAct(S.naid++,a);x.f=clamp(Math.round(x.f+ri(-2,2)),4,99);S.acts.push(x)}
 S.perks={};rollWeather();makeSponsors();rollChal();
 say('Welcome to '+S.name+'. You have an empty field and '+money(S.cash)+'.');
 return S}
const money=v=>{const a=Math.abs(v),s=v<0?'−£':'£';return a>=1e7?s+(a/1e6).toFixed(1)+'m':a>=1e6?s+(a/1e6).toFixed(2)+'m':s+Math.round(a).toLocaleString('en-GB')};
const num=v=>Math.round(v).toLocaleString('en-GB');
function say(t,k=''){S.log.unshift({t,k,w:S.week,y:S.year});if(S.log.length>60)S.log.pop();if(typeof onSay=='function')onSay(t,k)}
function spend(v,what){S.cash-=v;S.ledger.push([what,-v]);return true}
const canPay=v=>S.cash>=v;
const tier=()=>S.lic, L=()=>LIC[S.lic];
const days=()=>Math.min(+S.pol.days,L().days);

// ---- catalogue lookups: object kinds are 'pallet', 'T:chip', 'A:hare'
function kind(k){if(k[1]==':'){const o=k[0]=='T'?traderById[k.slice(2)]:attrById[k.slice(2)];return k[0]=='T'?{...o,cat:'food'}:{...o,cat:o.type}}return BUILD[k]}
const rkc={};
// the same thing, turned a quarter: footprint swapped, front facing right instead of left
function kd(o){const k=kind(o.k);if(!(o.r&1))return k;return rkc[o.k]||(rkc[o.k]={...k,w:k.d,d:k.w})}
const isStage=o=>BUILD[o.k]?.cat=='stage';
const plotOf=(x,y)=>Math.floor(y/10)*3+Math.floor(x/10);
// gates, lights and flags stand happily on top of a path
const overPath=k=>kind(k).cat=='gate'||['festoon','lamp','flags','arch','totem','sign'].includes(k);
// anything solid can be built straight on top of a path, and one kind of path over another: the old path goes
const flatten=(k,o)=>kind(o.k).cat=='path'&&(kind(k).cat=='path'?o.k!=k:!overPath(k));
const under=(k,x,y,r,skip)=>{const d=kd({k,r});return S.objs.filter(o=>o.id!==skip&&flatten(k,o)&&o.x>=x&&o.x<x+d.w&&o.y>=y&&o.y<y+d.d)};
function clearUnder(o){let v=0;const l=under(o.k,o.x,o.y,o.r,o.id);for(const q of l)v+=sell(q.id);return{l,v}}
function canPlace(k,x,y,skip,r){const d=kd({k,r});if(x<0||y<0||x+d.w>GRID||y+d.d>GRID)return 'Off the edge of the map';
 for(let i=0;i<d.w;i++)for(let j=0;j<d.d;j++)if(!S.plots[plotOf(x+i,y+j)])return 'You have not rented that land';
 for(const o of S.objs){if(o.id===skip||flatten(k,o))continue;const e=kd(o);if((d.cat=='path')!=(e.cat=='path')&&overPath(d.cat=='path'?o.k:k))continue;if(x<o.x+e.w&&x+d.w>o.x&&y<o.y+e.d&&y+d.d>o.y)return 'Something is already there'}
 return ''}
const pk=k=>S.perks?.[k]?1:0;const siteDisc=()=>(S.team.site?.85:1)*(pk('thrift')?.85:1);
const costOf=k=>k[1]==':'?0:Math.round(BUILD[k].cost*siteDisc());
function place(k,x,y,r){const e=canPlace(k,x,y,0,r);if(e)return e;const c=costOf(k);if(!canPay(c))return 'Not enough cash';
 if(c)spend(c,'Building');const o={id:S.nid++,k,x,y,yr:S.year,c};if(r)o.r=r&3;S.objs.push(o);place.under=clearUnder(o);return o}
function sell(id){const i=S.objs.findIndex(o=>o.id==id),o=S.objs[i];if(!o)return 0;const v=o.k[1]==':'?0:Math.round((o.c||0)*(o.yr==S.year?.9:.45));
 S.objs.splice(i,1);S.cash+=v;if(v)S.ledger.push(['Sold equipment',v]);for(const s in S.slots)if(s.startsWith(id+'|'))delete S.slots[s];return v}
function autoSpot(k,r){const d=kd({k,r});let best=null,bs=-1e9;
 for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){if(canPlace(k,x,y,0,r))continue;let s=-Math.hypot(x-14.5,y-14.5)*.25+((x*7+y*13)%5)*.05;
  for(const o of S.objs){const e=kd(o),dx=Math.max(o.x-(x+d.w),x-(o.x+e.w),0),dy=Math.max(o.y-(y+d.d),y-(o.y+e.d),0),g=Math.max(dx,dy);if(flatten(k,o)&&x<o.x+e.w&&x+d.w>o.x&&y<o.y+e.d&&y+d.d>o.y)s-=60;
   if(e.cat=='stage'){const z=pit(o);if(x<z.x+z.w&&x+d.w>z.x&&y<z.y+z.d&&y+d.d>z.y)s-=14;if(d.cat=='stage')s+=Math.min(g,7)*1.8;if((d.cat=='camp'||d.cat=='vip')&&g<5)s-=3+(5-g)*2}
   if(d.cat=='stage'&&(e.cat=='camp'||e.cat=='vip')&&g<4)s-=8;
   if((d.cat=='food'&&e.cat=='loo')||(d.cat=='loo'&&e.cat=='food'))if(g<2)s-=5;
   if(d.cat=='loo'&&e.cat=='loo')s+=Math.min(g,5)*.4;
   if(g==0)s-=.8}
  if(d.cat=='stage'){const z=pit({k,x,y,r});for(const o of S.objs){const e=kd(o);if(e.cat!='path'&&o.x<z.x+z.w&&o.x+e.w>z.x&&o.y<z.y+z.d&&o.y+e.d>z.y)s-=3}if(z.x<0||z.y<0||z.x+z.w>GRID||z.y+z.d>GRID||!S.plots[plotOf(clamp(x,0,29),clamp(z.y+2,0,29))])s-=9}
  if(s>bs){bs=s;best=[x,y]}}
 return best}
// crowd area in front of a stage (stages face +y)
function pit(o){const d=kd(o);const n=Math.max(3,o.r&1?d.w:d.d);if(o.r==2)return{x:o.x-1,y:o.y-n,w:d.w+2,d:n};if(o.r==3)return{x:o.x-n,y:o.y-1,w:n,d:d.d+2};if(o.r)return{x:o.x+d.w,y:o.y-1,w:n,d:d.d+2};return{x:o.x-1,y:o.y+d.d,w:d.w+2,d:Math.max(3,d.d)}}
function pitRoom(o){const z=pit(o);let free=0,n=0;for(let y=z.y;y<z.y+z.d;y++)for(let x=z.x;x<z.x+z.w;x++){n++;if(x<0||y<0||x>=GRID||y>=GRID||!S.plots[plotOf(x,y)])continue;
  if(!S.objs.some(q=>{const e=kd(q);return e.cat!='path'&&x>=q.x&&x<q.x+e.w&&y>=q.y&&y<q.y+e.d}))free++}return free/n}
const dist=(a,b)=>{const p=kd(a),q=kd(b);return Math.max(a.x-(b.x+q.w),b.x-(a.x+p.w),a.y-(b.y+q.d),b.y-(a.y+p.d),0)};

function site(){const c={loo:0,looQ:0,water:0,bar:0,camp:0,vip:0,shower:0,med:0,welfare:0,power:0,need:0,bin:0,gate:0,food:0,stage:0,beauty:0,shop:0,track:0,fun:0,arts:0,up:0,green:0,free:0};
 for(const o of S.objs){const d=kind(o.k);if(d.cat=='loo'){c.loo+=d.cap;c.looQ+=d.cap*d.q}else if(d.cat=='path')c.track++;else if(d.cat=='decor')c.beauty+=d.beauty;else if(d.cat=='ent'||d.cat=='art'){c.fun+=d.cap;c.beauty+=d.cat=='art'?6:2;if(d.cat=='art')c.arts++}
  else if(d.cat=='power')c.power+=d.cap;else if(c[d.cat]!=null)c[d.cat]+=d.cap;c.need+=d.pw||0;c.up+=d.up||0;if(d.green)c.green++}
 c.looQ=c.loo?c.looQ/c.loo:0;c.up=Math.round(c.up*siteDisc());if(pk('green'))c.beauty*=1.35;return c}
function issues(){const r=[];const seen={};const add=(k,t,id)=>{if(!seen[k]){seen[k]=1;r.push({t,id})}};
 const st=S.objs.filter(isStage);
 for(const a of st){const p=pitRoom(a);if(p<.7)add('pit'+a.id,kind(a.k).n+' has little room for a crowd in front of it',a.id);for(const b of st)if(b.id>a.id&&dist(a,b)<5)add('bleed','Two stages are so close their sound will clash',a.id)}
 for(const a of S.objs){const d=kind(a.k);
 }
 for(const i of layIssues().slice(0,3))add('l'+i.id,i.t,i.id);return r}

// ---- acts
const comfort=()=>31+S.lic*11+S.rep*.12+pk('famous')*6;
function actStatus(a){if(S.book[a.id])return 'booked';if(S.offers.some(o=>o.a==a.id))return 'waiting';if(a.gone==S.year)return 'gone';if(a.f>comfort()+9&&a.rel<25)return 'toobig';return 'free'}
function askFee(a){let f=actFee(a.f);const over=a.f-comfort();if(over>0)f*=1+over*.1;f*=1-clamp(a.rel,-20,60)*.005;if(a.tr=='cult')f*=.8;if(a.tr=='fading')f*=.8;if(a.tr=='diva')f*=1.12;if(S.team.booker)f*=.9;if(pk('haggle'))f*=.9;
 f*=S.week<16?.92:S.week>38?.72:1;return nice(Math.max(40,f))}
function offerOdds(a,lv){let p={low:.32,ask:.8,high:.97}[lv];p+=clamp(a.rel,-30,50)*.005+(S.rep-40)*.002-(a.f>comfort()?.15:0)+(S.team.booker?.12:0)+(a.tr=='diva'?-.08:0);if(a.tr=='local')p+=.1;return clamp(p,.05,.99)}
const lvMul={low:.75,ask:1,high:1.25};
const LVI={low:0,ask:1,high:2};
const refused=a=>a.noY===S.year?a.no:-1; // the best offer they have already turned down this year
function bookAct(a,fee){const dep=Math.round(fee/2);spend(dep,'Performer deposits');S.book[a.id]={fee,paid:dep};S.hype=Math.min(100,S.hype+a.f/14);if(a.f>=85)S.flags.star=1;if(a.f<50){S.flags.early=S.flags.early||{};S.flags.early[a.id]=1}}
// artists answer on the spot. Returns a problem as text, or {ok,t}
function makeOffer(id,lv){const a=S.acts.find(x=>x.id==id);if(actStatus(a)!='free')return 'They are not available';if(LVI[lv]<=refused(a))return 'They already said no to that';const fee=nice(askFee(a)*lvMul[lv]);if(!canPay(Math.round(fee/2)))return 'You need the 50% deposit in the bank';
 if(rnd()<offerOdds(a,lv)){bookAct(a,fee);if(lv=='high')a.rel+=5;say(a.n+' said yes! '+money(fee/2)+' deposit paid.','good');return{ok:1,t:pick(['Yes! Count us in.','Go on then. See you in August.','We thought you would never ask.','Deal. Is there a dressing room?'])}}
 a.no=LVI[lv];a.noY=S.year;a.rel-=lv=='low'?3:1;if(lv=='high'||lv=='ask'&&chance(.3)){a.gone=S.year;say(a.n+' said no.','bad');return{ok:0,t:'Sorry, not this summer.'}}
 say(a.n+' said no to that offer.','bad');return{ok:0,t:lv=='low'?'Is that a joke? Try again with real money.':'Close, but no. Make it worth our while.'}}
// a few people always turn up and pay on the gate
function walkups(){const d=demand(),room=Math.max(0,sellCap()-soldN());let want=d.t.map((x,i)=>Math.max(0,x.want-S.tix.sold[i])*.22+x.want*.03);const t=sum(want),least=Math.min(room,Math.round(L().cap*.06));const n=Math.min(room,Math.max(least,Math.round(t)));if(t<=0)want=[1,1,1,1,1,1];const T=sum(want);const out=want.map(v=>Math.floor(v/T*n));out[want.indexOf(Math.max(...want))]+=n-sum(out);return{n,out}}
function sellGate(){const w=walkups();if(!S.tix.on){S.tix.on=true;S.tix.onW=S.week}w.out.forEach((v,i)=>S.tix.sold[i]+=v);S.tix.rev+=w.n*S.tix.price;S.tix.gate=w.n;return w.n}
function resolveOffers(){for(const o of S.offers.filter(o=>o.due<=S.week)){const a=S.acts.find(x=>x.id==o.a);S.offers.splice(S.offers.indexOf(o),1);
  if(rnd()<o.p){const dep=Math.round(o.fee/2);if(!canPay(dep)){say(a.n+' said yes, but the deposit bounced. Embarrassing.','bad');a.rel-=8;a.gone=S.year;continue}
   spend(dep,'Performer deposits');S.book[a.id]={fee:o.fee,paid:dep};a.rel+=o.lv=='high'?5:0;S.hype=Math.min(100,S.hype+(a.f/14));say(a.n+' said yes! '+money(dep)+' deposit paid.','good');if(a.f>=85)S.flags.star=1;if(a.f<50){S.flags.early=S.flags.early||{};S.flags.early[a.id]=1}}
  else{a.rel-=o.lv=='low'?4:1;if(o.lv=='low'&&chance(.6))say(a.n+' turned down your low offer. You can try again.','bad');else{if(chance(.45))a.gone=S.year;say(a.n+(a.gone==S.year?' signed elsewhere for the summer.':' said not at that price.'),'bad')}}}}
function cancelAct(id){const a=S.acts.find(x=>x.id==id);delete S.book[id];delete S.ann[id];for(const s in S.slots)if(S.slots[s]==id)delete S.slots[s];a.rel-=15;a.gone=S.year;say('You cancelled '+a.n+'. The deposit is gone.','bad')}
// Slots count back from the headliner, who is always number 3, so old saves still line up. Bigger stages open earlier and fit more sets.
function slotTime(k,i){const n=k.slots,p=i-4+n,s0=n>7?690:n>5?720:780,gap=(1215-s0)/(n-1),st=p==n-1?1215:Math.round((s0+p*gap)/5)*5;return{st,len:p==n-1?120:clamp(Math.round(gap*.7/5)*5,40,95),gap:p==n-1?999:gap,at:(st/60|0)+':'+String(st%60).padStart(2,'0')}}
function slotList(){const r=[];const st=S.objs.filter(isStage).sort((a,b)=>kind(b.k).cap-kind(a.k).cap);for(let d=0;d<days();d++)for(const o of st){const k=kind(o.k);for(let i=4-k.slots;i<4;i++)r.push({key:o.id+'|'+d+'|'+i,o,d,i,tm:slotTime(k,i),rank:((i-4+k.slots)/(k.slots-1))*.55+Math.min(1,Math.log10(k.cap)/4.8)*.45+(d==days()-1?.03:0)})}return r}
function cleanSlots(){const ok=new Set(slotList().map(s=>s.key));for(const s in S.slots)if(!ok.has(s)||(S.slots[s]!='L'&&!S.book[S.slots[s]]))delete S.slots[s]}
const slotOf=id=>Object.keys(S.slots).find(s=>S.slots[s]==id);
function autoSlots(){cleanSlots();for(const s in S.slots)delete S.slots[s];const sl=slotList().sort((a,b)=>b.i-a.i||kind(b.o.k).cap-kind(a.o.k).cap||b.d-a.d);
 const acts=Object.keys(S.book).map(i=>S.acts.find(a=>a.id==i)).sort((a,b)=>b.f-a.f);
 for(const a of acts){let s=sl.findIndex(x=>kind(x.o.k).genre==a.g&&x.i>1);if(s<0||s>3)s=0;if(!sl.length)break;const z=sl.splice(s,1)[0];S.slots[z.key]=a.id}
 const by={};for(const s of slotList())if(S.slots[s.key])(by[s.o.id+'|'+s.d]??=[]).push(s);
 for(const k in by){const l=by[k].sort((a,b)=>a.i-b.i),n=l.map(s=>S.slots[s.key]).sort((a,b)=>S.acts.find(x=>x.id==a).f-S.acts.find(x=>x.id==b).f);l.forEach((s,i)=>S.slots[s.key]=n[i])}
 }
function fillLocal(){for(const s of slotList())if(!S.slots[s.key])S.slots[s.key]='L'}
const localFee=()=>40+S.lic*45;
const targetFit=a=>{const w=S.target.map(t=>AFF[a.g][TI[t]]);return clamp(Math.max(...w)*.8+.2*sum(w)/w.length+(a.tr=='cult'?.1:0))};

// ---- demand
function polOpinion(){const r=[0,0,0,0,0,0];for(const p in POL){const o=POL[p].o.find(x=>x[0]==S.pol[p]);if(o)o[3].forEach((v,i)=>r[i]+=v)}for(const n of S.spons){const z=SPONS[n.i];z[3].forEach((v,i)=>r[i]+=v*.6)}return r}
function lineupStats(onlyAnn){const ids=Object.keys(S.book).filter(i=>!onlyAnn||S.ann[i]);const acts=ids.map(i=>S.acts.find(a=>a.id==i)).filter(Boolean).sort((a,b)=>b.f-a.f);
 const need=4+days()*3;const w=i=>1/(1+i*.18);let h=0,W=0;for(let i=0;i<need;i++){W+=w(i);if(acts[i])h+=acts[i].f*w(i)}h/=W;
 const fit=TRIBES.map((t,ti)=>{const v=acts.map(a=>{let x=AFF[a.g][ti]*(.45+.55*a.t/100);if(a.tr=='cult')x*=1.35;if(a.tr=='pleaser')x+=.1;if(a.tr=='green'&&t.id=='folk')x*=1.2;return[x,Math.pow(actFans(a.f),.35)]}).sort((p,q)=>q[0]-p[0]);const n=Math.max(1,Math.ceil(v.length*.6));const top=v.slice(0,n);return acts.length?clamp(sum(top.map(p=>p[0]*p[1]))/sum(top.map(p=>p[1]))*clamp(.55+acts.length/need*.45,.55,1)):0});
 return{acts,h,fit}}
function attrLike(){return TRIBES.map((t,i)=>{let v=0;const n=Math.max(60,L().cap);for(const k in S.attr){const a=attrById[k];if(S.objs.some(o=>o.k=='A:'+k))v+=a.likes[i]/3*a.fun/100*clamp(a.cap/n*2.2,.12,1)}for(const k in S.roam||{})v+=roamById[k].likes[i]/3*.24;let f=0;for(const k in S.traders){const a=traderById[k];if(S.objs.some(o=>o.k=='T:'+k))f+=a.likes[i]/3*a.q/100}return{fun:1-Math.exp(-v*.75),food:1-Math.exp(-f*.35)}})}
function fairPrice(ls,al){const d=days(),h=ls.h;return(6+5.5*d+165*Math.pow(h/90,1.75)*[0,.6,.84,1][d]+26*(sum(al.map(a=>a.fun))/6)*(.35+S.lic*.13)+S.rep*.07)*(.78+.45*S.rep/100)}
function ageMul(i){const a=S.pol.age;return a=='all'?1:TRIBES[i].id=='fam'?(a=='16'?.35:.06):1}
function demand(){const ls=lineupStats(true),all=lineupStats(false),al=attrLike(),op=polOpinion();const fair=fairPrice(all,al);
 const early=1-S.tix.early/100*.35, eff=(S.tix.price*early+(days()>1?S.tix.camp*.55:0)+S.tix.park*.25);
 const c=site(),campFrac=days()>1?clamp(.3+.7*(c.camp+c.vip)/Math.max(1,L().cap*.7),.3,1):1;
 const fans=[0,0,0,0,0,0];ls.acts.forEach((a,i)=>{const s=sum(AFF[a.g]);AFF[a.g].forEach((v,t)=>fans[t]+=actFans(a.f)*(a.tr=='cult'?1.7:1)/(1+i*.4)*v/s)});
 const t=TRIBES.map((T,i)=>{let P=S.aw[i]+S.loyal[i]*1.15+fans[i]*.45;P=T.m*(1-Math.exp(-P/T.m));
  const fit=ls.acts.length?ls.fit[i]:.16;const offer=clamp(.45+al[i].fun*.35+al[i].food*.2+op[i]*.03,0,1);
  let ap=.04+.46*fit+.2*(S.lsat[i]/100)+.22*offer+.12*S.rep/100;ap=clamp(ap*(ls.acts.length<3?.3+.22*ls.acts.length:1)*ageMul(i)*(S.target.includes(T.id)?1.08:1));
  const p=eff/(fair*T.w),pf=clamp(1.45/(1+Math.pow(p/.98,4.2)),0,1.25);
  return{pool:P,ap,pf,fit,offer,p,op:op[i],want:P*ap*pf*campFrac*(.85+S.hype/100*.35)}});
 return{t,total:sum(t.map(x=>x.want)),fair,eff,campFrac,ls:all}}
const soldN=()=>sum(S.tix.sold);
function forecast(){const d=demand();return Math.round(Math.min(sellCap(),Math.max(soldN(),d.total*(S.tix.on?1:.95))))}
function vipCap(){return Math.min(site().vip,Math.round(L().cap*.12))}
// ---- roaming entertainers
const roamMax=()=>2+S.lic,roamFee=d=>nice(d.fee*Math.pow(TSC[S.lic],.88)),roamTix=d=>Math.round(d.tix*Math.pow(L().cap/150,.6));
function guests(){let n=0;for(const k in S.roam||{})n+=S.roam[k].tix||0;return n}
const sellCap=()=>L().cap-guests();
function hireRoam(id,pay){const d=roamById[id];S.roam??={};if(S.roam[id])return'Already coming';if(d.tier>S.lic)return'They want a bigger festival';if(Object.keys(S.roam).length>=roamMax())return'You have room for '+roamMax()+' this year';if(pay=='tix'){const n=roamTix(d);if(soldN()+n>sellCap())return'Not enough tickets left to give away';S.roam[id]={tix:n}}else{const c=roamFee(d);if(!canPay(c))return'Not enough cash';spend(c,'Art & entertainment');S.roam[id]={fee:c}}return''}
function dropRoam(id){const r=S.roam?.[id];if(!r)return;if(r.fee){const v=Math.round(r.fee/2);S.cash+=v;S.ledger.push(['Cancelled entertainers',v])}delete S.roam[id]}
function sellWeek(){if(!S.tix.on)return;const d=demand(),left=FEST-S.week,cap=sellCap();let r=.05+.1*S.hype/100+(left<8?.13:0)+(left<3?.22:0)+(S.week-S.tix.onW<3?.06*(1+S.tix.early/20):0);
 let room=cap-soldN(),n=0,want=d.t.map((x,i)=>Math.max(0,x.want-S.tix.sold[i])*r*(.75+rnd()*.5));const tw=sum(want);if(tw>room)want=want.map(v=>v*room/tw);
 const e=S.week-S.tix.onW<8?1-S.tix.early/100:1;
 want.forEach((v,i)=>{let k=Math.floor(v)+(rnd()<v%1?1:0);k=Math.min(k,cap-soldN());S.tix.sold[i]+=k;n+=k});
 S.tix.rev+=n*S.tix.price*e;
 if(S.tix.vip&&days()){const vf=d.fair*2.1,q=clamp(1.3/(1+Math.pow(S.tix.vip/vf,4)))*.5;const want=n*q*.35*((d.t[5].want*2.2+d.t[0].want*.3)/(d.total+1));const k=Math.min(vipCap()-S.tix.vipSold,Math.floor(want+rnd()));if(k>0){S.tix.vipSold+=k;S.tix.rev+=k*Math.max(0,S.tix.vip-S.tix.price*e)}}
 S.tix.hist.push(soldN());if(n&&soldN()>=cap&&!S.tix.out){S.tix.out=1;say('Sold out! Every ticket your licence allows has gone.','good');S.hype=Math.min(100,S.hype+15)}
 return n}
function announce(){const fresh=Object.keys(S.book).filter(i=>!S.ann[i]);if(!fresh.length)return 'There is nobody new to announce';const f=fresh.map(i=>S.acts.find(a=>a.id==i));let p=sum(f.map(a=>Math.pow(a.f/Math.max(25,comfort()),1.4)*7));const gap=S.week-S.annW;p*=gap<4?.45:1;p=Math.min(45,p);
 S.hype=Math.min(100,S.hype+p);S.annW=S.week;fresh.forEach(i=>S.ann[i]=1);f.sort((a,b)=>b.f-a.f);say('Line-up announced: '+f.slice(0,3).map(a=>a.n).join(', ')+(f.length>3?' and '+(f.length-3)+' more':'')+'.','good');return ''}
const mktCost=m=>nice(m.cost);
function runMkt(id){const m=MKT.find(x=>x.id==id),u=S.mkt[id]||{n:0,w:-9};if(S.week-u.w<4)return 'Give it a few weeks before repeating';if(!canPay(m.cost))return 'Not enough cash';if(m.cost)spend(m.cost,'Marketing');
 const e=Math.pow(.62,u.n)*(S.team.promo?1.3:1)*(pk('mouth')?1.25:1)*(.7+.3*S.hype/50);m.r.forEach((v,i)=>S.aw[i]+=v*e*(S.target.includes(TRIBES[i].id)?1.25:1));S.hype=Math.min(100,S.hype+m.h*Math.pow(.7,u.n));S.mkt[id]={n:u.n+1,w:S.week};say(m.n+' is out there.');return ''}

// ---- traders, attractions, sponsors
const pitchMul=()=>({low:.55,std:1,high:1.7})[S.pol.pitch];
function hireTrader(id){const t=traderById[id];if(t.tier>S.lic)return 'They want a bigger festival';if(S.traders[id])return 'Already booked';if(t.q>85&&S.rep<35)return 'They have not heard good things yet';S.traders[id]={y:S.year};return ''}
function hireAttr(id){const a=attrById[id],dep=Math.round(a.fee/2);if(a.tier>S.lic)return 'They want a bigger festival';if(S.attr[id])return 'Already booked';if(!canPay(dep))return 'You need the 50% deposit in the bank';spend(dep,'Art & entertainment');S.attr[id]={y:S.year,paid:dep};return ''}
function dropRef(k){const id=k.slice(2);if(k[0]=='T')delete S.traders[id];else delete S.attr[id];S.objs=S.objs.filter(o=>o.k!=k)}
function makeSponsors(){const n=2+Math.min(3,S.lic);const idx=SPONS.map((_,i)=>i).sort(()=>rnd()-.5).slice(0,n);S.sponOff=idx.map(i=>({i,v:nice(SPONS[i][2]*L().cap*(1.5+S.lic*.62)*(.6+S.rep/100)*(.85+rnd()*.3))}))}
const sponMax=()=>1+Math.floor(S.lic/2);
function rentPlot(i,buy){const p=PLOTS[i],h=S.plots[i];const c=buy?p.buy:p.rent;if(!canPay(c))return 'Not enough cash';spend(c,'Land');if(buy)S.plots[i]={own:true};else S.plots[i]={own:false,paid:S.year};say((buy?'You own ':'You have rented ')+p.n+'.','good');return ''}
const adj=i=>{const x=i%3,y=(i/3)|0;return[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>x+a>=0&&x+a<3&&y+b>=0&&y+b<3&&S.plots[(y+b)*3+x+a])};
const yrsHere=()=>S.hist.filter(h=>h.cap==L().cap).length;
function licCheck(){const n=LIC[S.lic+1];if(!n)return 'You hold the biggest licence there is';if(S.licPend)return 'Application is with the council';if(S.rep<n.rep)return 'Reputation must be '+n.rep;if(S.trust<n.trust)return 'Council trust must be '+n.trust;{const r=n.yrs-yrsHere();if(r>0)return r==1?'Run one '+(yrsHere()?'more ':'')+'festival at this size first':'Run '+r+' festivals at this size first'}if(S.week>38)return 'Too late in the year. Apply after this festival';if(!canPay(n.fee))return 'You need '+money(n.fee);return ''}
function applyLic(){const e=licCheck();if(e)return e;spend(LIC[S.lic+1].fee,'Licence');S.licPend=S.week+3;say('Licence application sent. The council meets in three weeks.');return ''}
const loanMax=()=>nice(2000+(S.hist.length?S.hist[S.hist.length-1].rev*.4:0));
function takeLoan(v){v=Math.min(v,loanMax()-S.loan);if(v<=0)return;S.loan+=v;S.cash+=v}
function payLoan(v){v=Math.min(v,S.loan,Math.max(0,S.cash));S.loan-=v;S.cash-=v}
const teamPay=()=>TEAMPAY[S.lic];

// ---- crew
const heads=()=>{const s=soldN(),left=FEST-S.week;return left<3?Math.max(s,20):Math.max(20,forecast())};
function crewNeed(r,n=heads()){if(r=='tech')return Math.max(1,sum(S.objs.filter(isStage).map(o=>Math.ceil(kind(o.k).pw*1.1))));return Math.max(1,Math.ceil(n/CREW[r].per))}
const crewN=(r,n)=>Math.round(crewNeed(r,n)*S.crew[r]);
const crewCost=n=>sum(Object.keys(CREW).map(r=>crewN(r,n)*CREW[r].pay*(.4+.6*days())))*(S.lic?1:.55);
const barPer=()=>({none:0,beer:5.4,full:7.6})[S.pol.alcohol]*({cheap:.62,fair:1,steep:1.45})[S.pol.bar]*({no:1.08,camp:.92,yes:.5})[S.pol.byo];
function projection(){const n=heads(),c=site(),d=days();const r={inn:[],out:[]};const sold=soldN(),rest=Math.max(0,n-sold);
 r.inn.push(['Tickets',S.tix.rev+rest*S.tix.price]);if(d>1&&S.tix.camp)r.inn.push(['Camping pitches',Math.min(c.camp,n*.75)*S.tix.camp]);if(S.tix.park)r.inn.push(['Parking',n*.38*S.tix.park]);
 r.inn.push(['Bars',Math.min(n,c.bar*1.15)*barPer()*(.35+.65*d)*.75]);if(c.shop)r.inn.push(['Merchandise',Math.min(n,c.shop*1.5)*.32*9]);if(S.pol.water=='sell')r.inn.push(['Bottled water',n*1.3*d]);
 r.inn.push(['Trader pitches',sum(Object.keys(S.traders).filter(k=>S.objs.some(o=>o.k=='T:'+k)).map(k=>traderById[k].pays))*pitchMul()*(.6+.4*d)]);
 if(S.spons.length)r.inn.push(['Sponsors',sum(S.spons.map(s=>s.v))]);
 r.out.push(['Performer balances',sum(Object.values(S.book).map(b=>b.fee-b.paid))+Object.values(S.slots).filter(s=>s=='L').length*localFee()]);
 r.out.push(['Art & entertainment',sum(Object.keys(S.attr).map(k=>attrById[k].fee-(S.attr[k].paid||0)))]);
 r.out.push(['Crew',crewCost(n)]);r.out.push(['Site upkeep',c.up]);r.out.push(['Insurance, policing, clean-up',n*(L().head+(S.pol.plastic=='ban'?.6:0))*(.5+.5*d/L().days)]);
 if(S.ins)r.out.push(['Weather cover',insCost()]);
 const rent=sum(Object.keys(S.plots).filter(i=>!S.plots[i].own&&S.plots[i].paid!=S.year).map(i=>PLOTS[i].rent));if(rent)r.out.push(['Land rent',rent]);
 if(S.loan)r.out.push(['Loan interest',S.loan*.09]);
 r.inT=sum(r.inn.map(x=>x[1]));r.outT=sum(r.out.map(x=>x[1]));r.net=r.inT-r.outT;return r}
const insCost=()=>nice(120+heads()*S.tix.price*.03);

// ---- weather
const WX={sun:'Sunny',heat:'Heatwave',cloud:'Cloudy',shower:'Showers',storm:'Storm'};
function rollWeather(){S.wx=[0,1,2].map(()=>{const r=rnd();return r<.34?'sun':r<.44?'heat':r<.7?'cloud':r<.9?'shower':'storm'});S.fc=S.wx.map(w=>rnd()<.72?w:pick(['sun','cloud','shower']))}

// ---- the week tick
function apply(fx){const K=TSC[S.lic];if(fx.c)spend(-fx.c*K,'Letters & favours');if(fx.trust)S.trust=clamp(S.trust+fx.trust,0,100);if(fx.hype)S.hype=clamp(S.hype+fx.hype,0,100);
 if(fx.aw)for(let i=0;i<fx.aw.length;i+=2)S.aw[TI[fx.aw[i]]]+=fx.aw[i+1]*K*.7;if(fx.loy)for(let i=0;i<fx.loy.length;i+=2){const t=TI[fx.loy[i]];S.lsat[t]=clamp(S.lsat[t]+fx.loy[i+1],0,100)}if(fx.flag)S.flags[fx.flag]=S.year}
const has=f=>S.flags[f]===S.year;
const ltxt=s=>s.replace(/£\{(\d+)\}/g,(_,n)=>money(n*TSC[S.lic]));
function nextWeek(){if(S.week>=FEST)return 'fest';S.week++;const w=S.week;let stop=null;
 resolveOffers();
 S.hype=Math.max(0,S.hype*.955);
 if(w%4==0){const n=Object.keys(S.team).length;if(n)spend(n*teamPay(),'Wages');if(S.team.liaison)S.trust=Math.min(100,S.trust+1.6)}
 // other promoters sign people
 for(const a of S.acts)if(actStatus(a)=='free'&&w>6&&chance((.004+a.f*.00012)*(w>30?1.5:1)))a.gone=S.year;
 for(const id in S.book){const a=S.acts.find(x=>x.id==id);if(a.tr=='tabloid'&&chance(.03)){const g=chance(.6);S.hype=clamp(S.hype+(g?6:-3),0,100);say(a.n+(g?' is all over the papers. Ticket enquiries are up.':' insulted a national treasure on air. Awkward.'),g?'good':'bad')}
  else if(chance(.0016)){const f=S.book[id];S.cash+=f.paid;delete S.book[id];delete S.ann[id];for(const s in S.slots)if(S.slots[s]==id)delete S.slots[s];a.gone=S.year;say(a.n+' pulled out with a throat infection. Deposit refunded.','bad');stop='pull'}}
 if(S.licPend&&w>=S.licPend){S.licPend=0;S.lic++;say('Licence granted: '+L().n+', up to '+num(L().cap)+' people.','good');if(typeof onLicence=='function')onLicence();makeSponsors();stop='lic'}
 if(w==24)makeSponsors();
 sellWeek();
 if(w%12==5&&w<44&&chance(.9)){const pool=LETTERS.filter(l=>!l.dyn&&!S.usedL[l.id]&&(l.min||0)<=S.lic&&(!l.sale||S.tix.on));if(!pool.length)S.usedL={};else{const l=pick(pool);S.usedL[l.id]=1;S.letters.push({id:l.id});stop='letter'}}
 if(w>16&&w<41&&w%6==1&&chance(.2)){const c=Object.keys(S.book).map(i=>S.acts.find(a=>a.id==i)).filter(a=>a&&a.f>22&&a.rel<40);if(c.length){const a=pick(c);S.letters.push({id:'poach',a:a.id,v:nice(S.book[a.id].fee*.25)});stop='letter'}}
 if(w%7==5&&chance(.6))say(pick(NEWS),'news');
 if(w==38&&!S.tix.on)say('Tickets are still not on sale. Open the box office.','bad');
 if(w==43)say('Four weeks to go. The first weather forecast is in.');
 if(w>=FEST)return 'fest';return stop}
const optsOf=l=>{const d=LETTERS.find(x=>x.id==l.id);return d.dyn?d.o(l):d.o};
function answer(i,oi){const l=S.letters[i],fx=optsOf(l)[oi][1];if(fx.c&&!canPay(-fx.c*TSC[S.lic]))return 'Not enough cash';if(fx.c1&&!canPay(fx.c1))return 'Not enough cash';apply(fx);
 if(l.a){const a=S.acts.find(a=>a.id==l.a),b=S.book[l.a];if(a&&b){const go=(comp)=>{S.cash+=b.paid*comp;S.ledger.push(['Performer deposits',b.paid*comp]);delete S.book[l.a];delete S.ann[l.a];for(const s in S.slots)if(S.slots[s]==l.a)delete S.slots[s];a.gone=S.year};
  if(fx.c1){spend(fx.c1,'Performer deposits');b.fee+=fx.c1;b.paid+=fx.c1;a.rel+=fx.rel;say(a.n+' is staying put.','good')}else if(fx.gamble){if(rnd()<fx.gamble+a.rel*.005){a.rel-=4;say(a.n+' grumbled, but is staying.','good')}else{go(1);say(a.n+' walked out. You got the deposit back.','bad')}}else if(fx.leave){go(1.6);say(a.n+' has gone, with compensation for you.')}}}
S.letters.splice(i,1);return ''}

const planFor=()=>S.tix.on&&FEST-S.week<20?heads():Math.max(heads(),Math.round(L().cap*.7));
function readiness(){const n=planFor(),c=site(),d=days(),r=[];const st=S.objs.filter(isStage);
 const cov=(k,n0,v,need,fix)=>r.push({k,n:n0,v,need,p:need?v/need:1,fix});
 cov('stage','Stage capacity',sum(st.map(o=>kind(o.k).cap)),Math.round(n*.75),'stage');cov('loo','Loos',c.loo,n,'loo');cov('water','Drinking water',c.water,n,'water');
 cov('food','Food',c.food,n,'food');if(S.pol.alcohol!='none')cov('bar','Bars',c.bar,Math.round(n*.8),'bar');if(d>1)cov('camp','Camping spots',c.camp+c.vip,Math.round(n*.75),'camp');
 cov('med','First aid',c.med,n,'safe');cov('gate','Gate',c.gate,Math.round(n/({none:1.3,spot:1,full:.72,air:.5})[S.pol.search]),'safe');cov('bin','Bins',c.bin,n,'kit');cov('power','Power',c.power,c.need,'kit');
 const sl=slotList(),filled=sl.filter(s=>S.slots[s.key]).length;r.push({k:'slots',n:'Stage slots filled',v:filled,need:sl.length,p:sl.length?filled/sl.length:0,fix:'lineup'});return r}
const unplaced=()=>[...Object.keys(S.traders).map(k=>'T:'+k),...Object.keys(S.attr).map(k=>'A:'+k)].filter(k=>!S.objs.some(o=>o.k==k));

// ---- after the festival
function settle(R){ // R from Live.result()
 const n=R.n,d=days(),c=site(),inn=[],out=[];const add=(l,a,b)=>{b=Math.round(b);if(b)l.push([a,b])};
 add(inn,'Tickets',S.tix.rev);if(d>1)add(inn,'Camping pitches',Math.min(c.camp,n*.75)*S.tix.camp);add(inn,'Parking',n*.38*S.tix.park);add(inn,'Bars',R.bar);add(inn,'Bottled water',R.water);add(inn,'Merchandise',R.merch||0);
 add(inn,'Trader pitches',R.pitch);add(inn,'Sponsors',sum(S.spons.map(s=>s.v)));add(inn,'Weather cover payout',R.insPay||0);
 add(out,'Performer balances',sum(Object.values(S.book).map(b=>b.fee-b.paid))+Object.values(S.slots).filter(s=>s=='L').length*localFee());
 add(out,'Art & entertainment',sum(Object.keys(S.attr).map(k=>attrById[k].fee-(S.attr[k].paid||0))));add(out,'Crew',crewCost(n));add(out,'Site upkeep',c.up*(has('scaff')?1.3:1));
 add(out,'Insurance, policing, clean-up',n*(L().head+(S.pol.plastic=='ban'?.6:0))*(.5+.5*d/L().days)*(1+Math.max(0,R.dirt-35)/110));if(S.ins)add(out,'Weather cover',insCost());add(out,'Weekend decisions',R.spent);add(out,'Refunds',R.refunds);
 const rent=sum(Object.keys(S.plots).filter(i=>!S.plots[i].own&&S.plots[i].paid!=S.year).map(i=>PLOTS[i].rent));add(out,'Land rent',rent);add(out,'Loan interest',S.loan*.09);
 const rev=sum(inn.map(x=>x[1])),cost=sum(out.map(x=>x[1]));
 const led={};for(const[a,b]of S.ledger)led[a]=(led[a]||0)+b;const pre=sum(Object.values(led));
 S.cash+=rev-cost;
 const o={inn,out,rev,cost,pre,led,profit:rev-cost+pre};
 // reputation, loyalty, awareness
 const rep0=S.rep,trust0=S.trust;const vis=n/L().cap;S.roamN=R.roam||null;S.objs.forEach(q=>{if(R.use?.[q.id])q.u=R.use[q.id]});{let g=clamp((R.lay.v-60)*.06,-1.5,2)+(R.sat-58)*(R.sat<58?.42:.33)*(.55+.45*vis)+(R.critic||0);if(g>0)g*=clamp(1.12-S.rep/115,.28,1);S.rep=clamp(S.rep+g,2,99)}
 S.trust=clamp(S.trust+(55-S.trust)*.3+(R.safe-78)*.3-(R.noise-14)*.3*(1+S.lic*.12)-(R.dirt-22)*.12+(S.team.safety?3:0)+(S.pol.drugs=='zero'?2:-1),2,100);
 R.t.forEach((t,i)=>{S.aw[i]=S.aw[i]*.5+18*TSC[S.lic]**.6;if(t.n){S.lsat[i]=lerp(S.lsat[i],t.sat,.65);const w=clamp((t.sat-34)/30,0,1.75);S.loyal[i]=S.loyal[i]*.3+t.n*w*(pk('loyal')?.98:.8);S.aw[i]+=t.n*clamp((t.sat-50)/28,0,1.3)*.45}else{S.loyal[i]*=.7;S.lsat[i]=lerp(S.lsat[i],50,.2)}});
 // acts
 o.acts=[];for(const p of R.acts){const a=S.acts.find(x=>x.id==p.id);if(!a)continue;const df=clamp((p.q-60)*.07+(a.t-a.f)*.03+(p.crowd-.5)*2,-3,5);a.mom=a.mom*.4+df;a.rel=clamp(a.rel+(p.crowd>.4?6:-3)+(p.fair?4:-9),-50,80);a.seen++;o.acts.push({id:a.id,n:a.n,q:p.q,crowd:p.crowd,fair:p.fair})}
 for(const id in S.book)if(!R.acts.some(p=>p.id==id)){const a=S.acts.find(x=>x.id==id);if(a)a.rel-=20}
 for(const id in S.traders){const t=traderById[id],s=R.sales[id];if(s!=null&&s<.22&&chance(.6)){dropRef('T:'+id);o.lost=(o.lost||[]);o.lost.push(t.n)}}
 const arts=site().arts;const h={y:S.year,n,sold:n,cap:L().cap,sat:R.sat,rev,cost,profit:o.profit,rep:S.rep,dirt:R.dirt,lay:R.lay.v,arts,best:R.best,top:lineupStats().acts.slice(0,3).map(a=>a.n),t:R.t.map(t=>t.n)};S.hist.push(h);
 // chart
 for(const r of S.rivals){r.a=Math.round(clamp(r.a*(.96+rnd()*.1),150,125000));r.s=clamp(r.s+ri(-4,4),40,92)}
 o.chart=chart();o.rank=o.chart.findIndex(x=>x.me)+1;h.rank=o.rank;if(o.rank==1)S.flags.top=1;
 o.rep0=rep0;o.trust0=trust0;
 // over the edge?
 if(S.cash<0){const room=loanMax()-S.loan;if(-S.cash<=room+500){S.loan+=Math.ceil(-S.cash);o.bail=Math.ceil(-S.cash);S.cash=0}else o.bust=true}
 // milestones
 o.ch=(S.chal||[]).map(c=>{const ok=!!CHAL[c.k].ok(R,o,c.v);if(ok){S.cash+=c.r;S.rep=Math.min(99,S.rep+.4)}return{t:CHAL[c.k].t(c.v),ok,r:c.r}});o.fixed=R.fixed||0;o.missed=R.missed||0;
 o.miles=[];for(const m of MILES)if(!S.miles[m[0]]&&m[3](S)){S.miles[m[0]]=S.year;S.cash+=m[4];o.miles.push(m[0])}
 return o}
const chartScore=(a,s)=>Math.log10(Math.max(10,a))*18+s*.42;
function chart(){const h=S.hist[S.hist.length-1];const r=S.rivals.map(x=>({n:x.n,a:x.a,s:x.s,v:chartScore(x.a,x.s)}));if(h)r.push({n:S.name,a:h.sold,s:Math.round(h.sat),v:chartScore(h.sold,h.sat),me:1});return r.sort((a,b)=>b.v-a.v)}
function rollChal(){const ks=Object.keys(CHAL).filter(k=>!CHAL[k].if||CHAL[k].if()).sort(()=>rnd()-.5).slice(0,3);S.chal=ks.map(k=>({k,v:CHAL[k].v(),r:nice(180*TSC[S.lic]*(.8+rnd()*.5))}))}
const perkPick=()=>PERKS.filter(p=>!pk(p[0])).sort(()=>rnd()-.5).slice(0,3).map(p=>p[0]);
function newYear(){if(!S.lic&&S.cash<1500&&S.cash>=0){S.cash+=700;say('Keith found £700 behind the tractor seat. "For the festival," he says.','good')}S.perkDue=perkPick();S.year++;S.week=0;S.phase='plan';S.book={};S.offers=[];S.slots={};S.ann={};S.annW=-9;S.mkt={};S.ledger=[];S.spons=[];S.letters=[];S.hype=clamp((S.hist[S.hist.length-1].sat-40)*.5,2,30);S.usedL={};S.roamL=S.roamN||null;S.roam={};
 S.tix={...S.tix,on:false,sold:[0,0,0,0,0,0],vipSold:0,rev:0,hist:[],out:0};for(const k in S.attr)S.attr[k].paid=0;
 const moved=[];for(const a of S.acts){const o=a.f;a.mom=a.mom*.7+(a.tr=='riser'?2.4:a.tr=='fading'?-1.8:0)+(rnd()-.5)*4+(a.t-a.f>25?1.2:0);a.f=clamp(Math.round(a.f+a.mom),4,99);if(a.f>70&&a.tr=='riser')a.tr='none';a.rel*=.85;if(Math.abs(a.f-o)>=6)moved.push([a.n,a.f-o]);if(o<50&&a.f>=50&&S.flags.early?.[a.id]&&a.seen){S.flags.spot=1;say('You booked '+a.n+' before anyone. Now everyone wants them.','good');a.rel+=20}}
 // retirements and new faces
 for(let i=S.acts.length-1;i>=0;i--)if((S.acts[i].tr=='fading'&&chance(.12))||chance(.012)){if(S.acts[i].f>35)say(S.acts[i].n+(S.acts[i].m>1?' have split up.':' has retired to raise alpacas.'),'news');S.acts.splice(i,1)}
 for(let i=0;i<5+(S.acts.length<55?5:0);i++){const solo=chance(.45),g=pick(Object.keys(GENRES));let n,t=0;do n=solo?pick(NG.f)+' '+pick(NG.l):(chance(.4)?'The ':'')+pick(NG.a)+' '+pick(NG.b);while(S.acts.some(a=>a.n==n)&&t++<9);
  const f=chance(.75)?ri(6,34):ri(35,72);S.acts.push(mkAct(S.naid++,[n,g,f,ri(45,92),pick(['none','riser','riser','cult','pleaser','late','green','pyro','diva','local','rain']),solo?1:ri(2,6),pick(BLURBS)]))}
 rollWeather();makeSponsors();rollChal();moved.sort((a,b)=>b[1]-a[1]).slice(0,2).forEach(m=>m[1]>0&&say(m[0]+' had a huge year. Fees to match.','news'));say('A new year begins. The field is quiet again.')}
