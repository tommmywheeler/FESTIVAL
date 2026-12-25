// ===================== LAYOUT: where things go matters (no DOM in here) =====================
const SEATS=['bench','picnic','bales'],LIGHTS=['lamp','festoon','campfire'];
const rgc={};
function rg(k){if(rgc[k])return rgc[k];const c=kind(k).cat;return rgc[k]=c=='vip'?'camp':SEATS.includes(k)?'seat':LIGHTS.includes(k)?'light':c=='decor'?'pretty':c}
// w: what it likes close by [who, how many squares away, how much it matters]. x: what it cannot stand
const camping=()=>days()>1;
const RULE={
 stage:{w:[['loo',6,1.1],['bar',6,1],['food',6,1],['water',7,.8],['med',9,.6]],x:[['stage',6,1.1],['camp',6,1]]},
 food:{w:[['seat',3,1.2],['bin',3,1],['stage|camp',6,1.3],['loo',8,.6]],x:[['loo',3,1.3],['power',2,.6]]},
 bar:{w:[['stage',6,1.2],['loo',6,1],['bin',3,.8],['seat',4,.8]],x:[['camp',3,.6]]},
 loo:{w:[['stage|bar',5,1.4],['light',4,.3],['camp',7,.9,camping]],x:[['food',3,1.3],['water',2,.6],['seat',2,.7]]},
 water:{w:[['stage',6,1.2],['camp',7,.9,camping]],x:[['loo',2,.8]]},
 shop:{w:[['stage|gate',5,1.2],['path',1,.4]],x:[]},
 camp:{w:[['loo',6,1.3],['water',7,1],['food|bar',9,.5],['light',4,.6],['bin',4,.6],['shower',8,.6,()=>S.lic>0]],x:[['stage',6,1.6],['power',3,.8],['bar',3,.6]]},
 shower:{w:[['camp',5,1.4],['path',1,.3]],x:[['food',2,.4]]},
 med:{w:[['stage',7,1.3],['bar',9,.6]],x:[]},
 welfare:{w:[['bar',7,1],['med',5,.7]],x:[]},
 gate:{w:[['path',1,1],['loo',9,.5],['pretty|light',3,.5],['bin',4,.4]],x:[['stage',4,1],['food',1.5,.4]]},
 power:{w:[['stage',9,1]],x:[['camp',4,1],['food',2,.6],['seat',2,.6]]},
 bin:{w:[['food|bar|seat',3,1.3],['stage|camp|gate',5,.6]],x:[]},
 ent:{w:[['food',8,.8],['loo',8,.8],['path|seat',2,.6]],x:[['camp',3,.7]]},
 art:{w:[['path|seat|light',3,1],['stage|food|gate|ent|camp',9,.6]],x:[['loo',2,.7]]},
 seat:{w:[['food|bar',3,1.3],['bin',4,.7]],x:[['loo',2,1],['power',2,.8]]},
 light:{w:[['camp|loo|food|seat|path|gate|bar',3,1]],x:[]},
 pretty:{w:[['stage|food|gate|seat|path|camp|ent|art|bar',3,1]],x:[]}};
const WICON={loo:'compost',bar:'trestle',food:'T:burger',med:'aid',stage:'pallet',gate:'fieldgate',camp:'camp',bin:'bins',seat:'picnic',light:'campfire',water:'tap',path:'gravel',shower:'showers',power:'gen',pretty:'flowers',ent:'A:slide',art:'A:hare'};
const WNAME={loo:'loos',bar:'a bar',food:'food',med:'first aid',stage:'a stage',gate:'the gate',camp:'the tents',bin:'bins',seat:'seats',light:'lights',water:'water',path:'a path',shower:'showers',power:'a generator',pretty:'decoration',ent:'fun',art:'art'};
const LAYW={stage:3,camp:3,food:2,bar:2,loo:2.5,gate:1.5,med:1.5,water:1.5,ent:1.2,art:.8,power:1,shower:1,welfare:1,shop:1,bin:.7,light:.3,seat:.5,pretty:.25};
let layC={};
// one index of the site, rebuilt only when something moves
function layIdx(){let sig=S.lic+'/'+S.pol.days+'/';for(const o of S.objs)sig+=o.id+','+o.x+','+o.y+(o.r||'')+';';if(layC.sig===sig)return layC;const by={};for(const o of S.objs){const d=kd(o);(by[rg(o.k)]??=[]).push({o,x:o.x,y:o.y,X:o.x+d.w,Y:o.y+d.d})}return layC={sig,by,sp:{},heat:{}}}
const gapTo=(x,y,X,Y,b)=>Math.hypot(Math.max(b.x-X,x-b.X,0),Math.max(b.y-Y,y-b.Y,0));
function nearestOf(L,roles,x,y,X,Y,id){let b=null,bd=1e9,br=null;for(const r of roles)for(const q of L.by[r]||[]){if(q.o.id===id)continue;const g=gapTo(x,y,X,Y,q);if(g<bd){bd=g;b=q;br=r}}return{q:b,d:bd,r:br}}
const splitC={};const rsp=s=>splitC[s]||(splitC[s]=s.split('|'));
// how good is this spot? s 0..1, star when everything it wants is there and nothing bothers it
function spotAt(k,x,y,r,id){const R=RULE[rg(k)];if(!R)return{s:1,w:[],x:[],star:false,none:1};const L=layIdx(),d=kd({k,r}),X=x+d.w,Y=y+d.d;let a=0,b=0,all=true;const w=[],bad=[];
 for(const[ro,D,wt,on]of R.w){if(on&&!on())continue;const rs=rsp(ro),n=nearestOf(L,rs,x,y,X,Y,id),v=n.d<=D?1:n.d<D*2?1-(n.d-D)/D:0;a+=wt*(v==1?1-.16*n.d/D:v*.84);b+=wt;if(v<1)all=false;w.push({r:n.r||rs[0],v,q:n.q,ro,D,d:n.d,wt})}
 let pen=0;for(const[ro,D,wt]of R.x){const n=nearestOf(L,rsp(ro),x,y,X,Y,id);if(n.d<D){pen+=wt*(1-n.d/D*.75);bad.push({r:n.r,q:n.q,p:1-n.d/D,D,d:n.d})}}
 let s=(b?Math.min(1,a/b*1.09):1)-pen*.42;let rm=1;if(d.cat=='stage'){rm=pitRoom({k,x,y,r});if(rm<.95){s-=(1-rm)*.5;all=false}}
 return{rm,s:clamp(s),w,x:bad,star:all&&!bad.length}}
function spot(o){const L=layIdx();return L.sp[o.id]||(L.sp[o.id]=spotAt(o.k,o.x,o.y,o.r,o.id))}
// every free square, scored, for the coloured map you see while placing
function heatFor(k,r,id){const L=layIdx(),key=k+(r?'r'+r:'')+(id||'')+Object.keys(S.plots);if(L.heat[key])return L.heat[key];const d=kd({k,r}),v=new Float32Array(900).fill(-1);let lo=9,hi=-1;const ox=Math.floor(d.w/2),oy=Math.floor(d.d/2);
 for(let y=0;y<30;y++)for(let x=0;x<30;x++){if(!S.plots[plotOf(x,y)]||canPlace(k,x-ox,y-oy,id,r))continue;const s=spotAt(k,x-ox,y-oy,r,id).s;v[y*30+x]=s;if(s<lo)lo=s;if(s>hi)hi=s}
 L.heat={};return L.heat[key]={v,lo,hi}}
// the same thing in plain words, worst first
const cap1=s=>s[0].toUpperCase()+s.slice(1),sq=n=>{const v=Math.max(0,Math.round(n));return v==1?'1 square':v+' squares'};
function spotWhy(k,p){const r=[],me=rg(k);for(const b of[...p.x].sort((a,b)=>b.p-a.p))r.push({bad:1,t:'Too close to '+(b.r==me?'another one':WNAME[b.r])+': '+(b.d<.5?'right beside it':sq(b.d)+' away')+', keep '+Math.ceil(b.D)});
 if(p.rm<.95)r.push({bad:1,t:'Needs open space in front'});
 for(const w of[...p.w].sort((a,b)=>b.wt*(1-b.v)-a.wt*(1-a.v)))if(w.v<1)r.push({t:w.q?cap1(WNAME[w.r].replace(/^a |^the /,''))+' too far: '+sq(w.d)+' away, needs '+w.D+' or less':'Needs '+WNAME[w.r]+' nearby'});return r}
function layScore(){let a=0,b=0,stars=0;for(const o of S.objs){const g=rg(o.k),w=LAYW[g];if(!w)continue;const p=spot(o);a+=w*(p.star?1:p.s*.92);b+=w;if(p.star)stars++}return{v:b?Math.round(a/b*100):0,stars,n:b}}
// what a stall pays for its pitch depends on how good the pitch is
const pitchAt=p=>.45+.7*p.s+(p.star?.15:0);
function layIssues(){const r=[];for(const o of S.objs){const g=rg(o.k);if((LAYW[g]||0)<1)continue;const p=spot(o),n=kind(o.k).n;for(const b of p.x)r.push({t:n+(b.r==g?': too close to another one':' is too close to '+WNAME[b.r].replace(/^a /,'the ')),id:o.id,p:b.p*LAYW[g]+1.5});const m=p.w.filter(w=>!w.v&&w.q);if(m.length&&p.s<.5)r.push({t:n+' is far from '+WNAME[m[0].r],id:o.id,p:LAYW[g]*(1-p.s)})}return r.sort((a,b)=>b.p-a.p)}
