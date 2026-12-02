/* Graphiques SVG dessinés à la main : courbes et barres (avec lecture au doigt), jauges en arc de 270°, hypnogramme, zones cardiaques. */
import {$,has,fx,avg,sdv,dShort,iso,esc,dLong,clamp,hm,hhmm,fmtSl,r0} from './utils.js';
import {buzz} from './haptique.js';
import {hKeys,S} from './etat.js';
import {hvVal,hvLab} from './moteur.js';
import {ZC} from './constants.js';
import {ICO,icoCol} from './icones.js';

export const ro=new ResizeObserver(es=>es.forEach(e=>drawFig(e.target)));
/* VoiceOver : un graphique se lit par la conclusion de sa carte (la phrase .vd), écrite juste après le dessin. */
export function setFig(sel,cfg){const f=$(sel);f._d=cfg;if(!f._o){ro.observe(f);f._o=1}drawFig(f);markLeg(f,cfg.marks);
 queueMicrotask(()=>{const p=f.closest('.panel,.ms,.sheet'),vd=p&&p.querySelector('.vd');f.setAttribute('role','img');f.setAttribute('aria-label',cfg.alt||(vd&&vd.textContent.trim())||'Graphique')})}
/* légende des repères d'une courbe, juste sous elle : une icône par sorte de repère présente (Séance, Alcool, Nuit courte…) */
function markLeg(f,M){let l=f.nextElementSibling;const has2=l&&l.classList.contains('mlg');if(!M){if(has2)l.hidden=true;return}
 const seen=new Map();for(const a of Object.values(M))for(const m of a)if(!seen.has(m.g))seen.set(m.g,m.k);
 if(!has2){l=document.createElement('div');l.className='lg mlg';f.after(l)}
 l.innerHTML=[...seen].slice(0,6).map(([g,k])=>`<span><svg class="tic" viewBox="0 0 24 24" aria-hidden="true" style="color:${icoCol(k)}">${(ICO[k]||[''])[0]}</svg>${esc(g)}</span>`).join('');l.hidden=!seen.size}
export function drawFig(f){const c=f._d;if(!c)return;if(c.type==='day')return drawDay(f);if(c.type==='hyp')return drawHyp(f);if(c.type==='wk')return drawWk(f);const s=f.querySelector('svg');
 const all=c.series.flatMap(x=>x.pts);f.classList.toggle('nodata',all.length<2);const W=f.clientWidth,H2=f.clientHeight;if(!W)return;
 if(all.length<2){f._g=null;s.innerHTML='';f.dataset.empty=c.empty||'Pas encore assez de données';return}
 const span=(Math.max(...all.map(p=>Date.parse(p.x)))-Math.min(...all.map(p=>Date.parse(p.x))))/864e5,hw=c.hw||(span>60?7:3);
 const bands=c.series.filter(se=>se.avg&&se.pts.length>=3).map(se=>({se,b:se.pts.map(q=>{const t=Date.parse(q.x),w=se.pts.filter(z=>Math.abs(Date.parse(z.x)-t)<=hw*864e5+1).map(z=>z.y),m=avg(w),sd=w.length>2?sdv(w):0;return{x:q.x,m,lo:m-sd,hi:m+sd}})}));
 const MK=c.marks&&Object.keys(c.marks).length?c.marks:null,nar=W<520,pl=(nar?34:44)+(c.pl||0),pr=nar?46:56,pt=14,pb=MK?44:24,xs=all.map(p=>Date.parse(p.x));let ys=all.map(p=>p.y);for(const B of bands)for(const q of B.b)ys.push(q.lo,q.hi);if(has(c.hline))ys=ys.concat(+c.hline);if(c.ymin!=null)ys.push(c.ymin);if(c.ymax!=null)ys.push(c.ymax);if(c.band)ys.push(c.band[0],c.band[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs);let y0=Math.min(...ys),y1=Math.max(...ys);const pad=c.ymin!=null?0:(y1-y0)*.15||Math.max(.5,Math.abs(y1)*.05);y0=c.zero?0:y0-pad;y1+=c.ymax!=null?0:pad;
 const Xf=v=>pl+(v-x0)/((x1-x0)||1)*(W-pl-pr),Y=v=>pt+(1-(v-y0)/((y1-y0)||1))*(H2-pt-pb),fm=c.fmt||(y1>=10000?v=>fx(v/1000)+' k':fx);
 const step=Math.pow(10,Math.floor(Math.log10(((y1-y0)||1)/4))),st=c.step?(Math.ceil((y1-y0)/5/c.step)*c.step):([1,2,2.5,5,10].map(m=>m*step).find(m=>(y1-y0)/m<=5)||step*10);
 let g='';if(c.band)g+=`<rect x="${pl}" width="${W-pl-pr}" y="${Y(c.band[1])}" height="${Math.max(0,Y(c.band[0])-Y(c.band[1]))}" fill="var(--ink)" opacity=".06" rx="4"/><line x1="${pl}" x2="${W-pr}" y1="${Y(c.band[0])}" y2="${Y(c.band[0])}" stroke="var(--mute)" stroke-dasharray="3 4"/><line x1="${pl}" x2="${W-pr}" y1="${Y(c.band[1])}" y2="${Y(c.band[1])}" stroke="var(--mute)" stroke-dasharray="3 4"/>`;
 for(let v=Math.ceil(y0/st)*st;v<=y1+1e-9;v+=st)g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pl-8}" y="${Y(v)+4}" text-anchor="end">${fm(Math.round(v*1000)/1000)}</text>`;
 const xl=[[x0,'start'],[x1,'end']];if(!nar)xl.push([(x0+x1)/2,'middle']);
 for(const [v,a] of xl)g+=`<text x="${Xf(v)}" y="${H2-4}" text-anchor="${a}">${dShort(iso(new Date(v)))}</text>`;
 if(has(c.hline))g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(+c.hline)}" y2="${Y(+c.hline)}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".45"/>`;
 const avgs=[];
 const smooth=P=>{if(P.length<2)return'';let d=`M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;for(let i=0;i<P.length-1;i++){const p0=P[i-1]||P[i],p1=P[i],p2=P[i+1],p3=P[i+2]||p2;d+=` C${(p1[0]+(p2[0]-p0[0])/6).toFixed(1)} ${(p1[1]+(p2[1]-p0[1])/6).toFixed(1)} ${(p2[0]-(p3[0]-p1[0])/6).toFixed(1)} ${(p2[1]-(p3[1]-p1[1])/6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`}return d};
 for(const {se,b} of bands){avgs.push([se,avg(se.pts.map(p=>p.y)),b]);const up=b.map(q=>[Xf(Date.parse(q.x)),Y(q.hi)]),dn=b.map(q=>[Xf(Date.parse(q.x)),Y(q.lo)]).reverse(),mid=b.map(q=>[Xf(Date.parse(q.x)),Y(q.m)]);
  g+=`<path d="${smooth(up)} L${dn[0][0].toFixed(1)} ${dn[0][1].toFixed(1)} ${smooth(dn).replace(/^M[^C]*/,'')} Z" fill="${se.col}" opacity=".14"/><path d="${smooth(mid)}" fill="none" stroke="${se.col}" stroke-width="${nar?7:10}" stroke-linecap="round" opacity=".16"/><path d="${smooth(mid)}" fill="none" stroke="${se.col}" stroke-width="1.5" opacity=".45"/>`}
 const lastY=[];
 for(const se of c.series){if(!se.pts.length)continue;const px=se.pts.map(p=>[Xf(Date.parse(p.x)),Y(p.y)]);
  if(se.bars){const bw=Math.max(2,(W-pl-pr)/Math.max(1,(x1-x0)/864e5+1)*.7);g+=px.map(([a,b])=>`<rect x="${(a-bw/2).toFixed(1)}" y="${b.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0,Y(Math.max(y0,0))-b).toFixed(1)}" rx="${Math.min(3,bw/2)}" fill="${se.col}" opacity="${se.op||.85}"/>`).join('')}
  if(se.dots)g+=px.map(([a,b])=>`<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${se.r||3}" fill="${se.col}" opacity="${se.op||1}"/>`).join('');
  if(!se.bars&&se.line!==false&&px.length>1)g+=`<path d="${px.map((p,i)=>(i&&Date.parse(se.pts[i].x)-Date.parse(se.pts[i-1].x)<2.5*864e5?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('')}" fill="none" stroke="${se.col}" stroke-width="${se.w||2.5}" stroke-linejoin="round" stroke-linecap="round"${se.dash?' stroke-dasharray="5 4"':''}/>`;
  /* Au bout de la courbe : la moyenne de la période pour une mesure suivie au jour le jour (avec sa plage habituelle),
     sur une ligne discrète à sa hauteur ; la dernière valeur pour une progression (1RM, VO2 max, masse grasse, charge). */
  const av=se.avg&&avgs.find(z=>z[0]===se);
  if(se.last&&av){const m=av[1],ym=Y(m);let ty=ym+1;for(const o of lastY)if(Math.abs(o-ty)<26)ty=o+(ty>=o?26:-26);lastY.push(ty);
   g+=`<line x1="${pl}" x2="${W-pr+2}" y1="${ym.toFixed(1)}" y2="${ym.toFixed(1)}" stroke="${se.col}" stroke-width="1.25" opacity=".5"/><line x1="${W-pr-6}" x2="${W-pr+2}" y1="${ym.toFixed(1)}" y2="${ym.toFixed(1)}" stroke="${se.col}" stroke-width="3" stroke-linecap="round"/><text class="lab" x="${W-pr+7}" y="${ty.toFixed(1)}">${fm(m)}</text><text class="lab2" x="${W-pr+7}" y="${(ty+12).toFixed(1)}">moy.</text>`}
  else if(se.last){const [a,b]=px[px.length-1],l=se.pts[se.pts.length-1];let ty=b+5;for(const o of lastY)if(Math.abs(o-ty)<15)ty=o+(ty>=o?15:-15);lastY.push(ty);g+=`<circle cx="${a}" cy="${b}" r="4.5" fill="${se.col}"/><text class="lab" x="${a+8}" y="${ty}">${fm(l.y)}</text>`}}
 /* repères du jour sous la courbe (séance, étiquettes du check-in, nuit courte) : une icône par jour, ou un point si les jours sont serrés */
 if(MK){const per=(W-pl-pr)/Math.max(1,(x1-x0)/864e5),yc=H2-pb+20;for(const [dt,a] of Object.entries(MK)){const t=Date.parse(dt);if(t<x0-432e5||t>x1+432e5||!a.length)continue;const X=Xf(t),k=a[0].k,col=icoCol(k);
   g+=per<9?`<circle cx="${X.toFixed(1)}" cy="${yc}" r="${Math.max(2.8,Math.min(4,per*.45)).toFixed(1)}" fill="${col}"/>`:`<g class="fmk" style="color:${col}" transform="translate(${(X-6.5).toFixed(1)} ${yc-6.5}) scale(${13/24})">${(ICO[k]||[''])[0]}</g>${a.length>1&&per>=16?`<circle cx="${(X+7).toFixed(1)}" cy="${yc-6}" r="1.8" fill="${col}"/>`:''}`}}
 s.innerHTML=g;
 const maps=c.series.map(se=>new Map(se.pts.map(p=>[p.x,p.y]))),dates=[...new Set(all.map(p=>p.x))].sort(),dx=dates.map(x=>Xf(Date.parse(x))),tfd=c.tf||(v=>fm(v)+(c.unit?' '+c.unit:''));
 f._g={hit:x=>{let bi=-1,bd=Infinity;for(let i=0;i<dx.length;i++){const q=Math.abs(dx[i]-x);if(q<bd){bd=q;bi=i}}if(bi<0||bd>40)return null;const dt=dates[bi],gx=dx[bi],rows=[],mk=[];
  c.series.forEach((se,i)=>{const v=maps[i].get(dt);if(v==null)return;mk.push([gx,Y(v),se.col]);rows.push(`<div><i class="sw" style="background:${se.col}"></i>${se.name?esc(se.name)+' : ':''}<b>${esc((se.tf||tfd)(v))}</b></div>`)});
  if(!rows.length)return null;const key=dt;for(const [se,m,b] of avgs){const q=b.find(z=>z.x===dt),tf2=se.tf||tfd;if(q)rows.push(`<div class="d">Plage habituelle (±${hw} j) : ${esc(tf2(q.lo))} à ${esc(tf2(q.hi))}</div>`);const v=maps[c.series.indexOf(se)].get(dt);if(v!=null)rows.push(`<div class="d">${esc(se.name||'')} vs moyenne de la période (${esc((se.tf||tfd)(m))}) : <b>${v-m>0?'+':''}${esc((se.df||c.df||se.tf||tfd)(Math.abs(v-m))).replace(/^/,v-m<0?'−':'')}</b></div>`)}return{key,gx,mk,html:`<div class="d">${esc(dLong(dt))}</div>${rows.join('')}${MK&&MK[dt]?MK[dt].map(m=>`<div class="d"><svg class="tic" viewBox="0 0 24 24" style="color:${icoCol(m.k)}">${(ICO[m.k]||[''])[0]}</svg>${esc(m.t)}</div>`).join(''):''}${c.band?`<div class="d">ta normale : ${esc(fm(c.band[0]))} à ${esc(fm(c.band[1]))}</div>`:''}`}}};
 interact(f)}
/* bords visibles autour d'un graphique : entre la barre du haut et la barre d'onglets, et dans la feuille ou la zone qui défile qui le contient */
function clipOf(f){let t=0,b=innerHeight;const ab=document.querySelector('#appbar'),q=ab&&ab.getBoundingClientRect(),tb=document.querySelector('#tabs'),u=tb&&tb.getBoundingClientRect();if(q&&q.height)t=q.bottom;if(u&&u.height&&u.top>innerHeight/2)b=u.top;
 for(let p=f.parentElement;p&&p!==document.body;p=p.parentElement){if(getComputedStyle(p).overflowY!=='visible'){const r=p.getBoundingClientRect();t=Math.max(t,r.top);b=Math.min(b,r.bottom);break}}return[t,b]}
export function interact(f){if(f._i)return;f._i=1;const ov=document.createElement('div');ov.className='ov';f.appendChild(ov);
 const hide=()=>{ov.innerHTML='';if(f._lk!=null){f._lk=null;if(f._d&&f._d.onScrub)f._d.onScrub(null)}};
 const move=e=>{const g=f._g;if(!g)return hide();const r=f.getBoundingClientRect(),x=e.clientX-r.left,res=g.hit(x,e.clientY-r.top);if(!res)return hide();
  if(res.key!==f._lk){f._lk=res.key;if(e.pointerType!=='mouse')buzz();if(f._d&&f._d.onScrub)f._d.onScrub(res.key)}
  ov.innerHTML=(res.gx!=null?`<i class="guide" style="left:${res.gx}px"></i>`:'')+(res.mk||[]).map(m=>`<i class="mk" style="left:${m[0]}px;top:${m[1]}px;background:${m[2]}"></i>`).join('')+`<div class="tip">${res.html}</div>`;
  const t=ov.querySelector('.tip'),tw=t.offsetWidth,th=t.offsetHeight,ax=res.gx??x;
  /* La bulle sort du graphique pour ne rien cacher : au-dessus, centrée sur le curseur ; dessous (sur la légende) quand
     la barre du haut ou le bord de la feuille qui défile la couperait. */
  const [cT,cB]=clipOf(f),up=r.top-th-8>=cT+4||r.top-cT>cB-r.bottom;
  t.style.left=clamp(ax-tw/2,0,Math.max(0,r.width-tw))+'px';t.style.top=(up?-th-8:r.height+8)+'px'};
 f.addEventListener('pointermove',move);f.addEventListener('pointerdown',move);f.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hide()});f.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')hide()});f.addEventListener('pointercancel',hide);
 /* Au doigt, comme dans Santé : le premier mouvement décide. De côté (ou après un appui d'un instant), on parcourt le
    graphique et la page ne défile plus jusqu'à ce qu'on lève le doigt, même si le doigt monte ou descend ensuite ;
    vers le haut ou le bas d'abord, la page défile normalement. */
 let t0=null,lock=null;
 f.addEventListener('touchstart',e=>{if(e.touches.length!==1){lock='page';return}const t=e.touches[0];t0={x:t.clientX,y:t.clientY,at:performance.now()};lock=null},{passive:true});
 f.addEventListener('touchmove',e=>{if(!t0||lock==='page')return;
  if(!lock){const t=e.touches[0],dx=Math.abs(t.clientX-t0.x),dy=Math.abs(t.clientY-t0.y);
   if((dx>=6&&dx>=dy*.8)||(performance.now()-t0.at>220&&dx+dy<14))lock='fig';else if(dy>=6){lock='page';hide();return}else return}
  if(e.cancelable)e.preventDefault()},{passive:false});
 const end=()=>{t0=null;lock=null};f.addEventListener('touchend',end);f.addEventListener('touchcancel',end)}
export function drawDay(f){const s=f.querySelector('svg'),c=f._d,W=f.clientWidth,H2=f.clientHeight;if(!W)return;const h=c.h||[];const pts=h.map((v,i)=>v?[i*15+7.5,v]:null).filter(Boolean);f.classList.toggle('nodata',pts.length<4);
 if(pts.length<4){f._g=null;s.innerHTML='';f.dataset.empty=hKeys().length?'Pas de courbe cardiaque pour ce jour. Le détail minute par minute est gardé pour les 35 derniers jours.':'Pas encore de fréquence cardiaque';return}
 const pl=34,pr=10,pt=10,pb=22,ys=pts.map(p=>p[1]),y0=Math.min(...ys)-5,y1=Math.max(...ys)+5,Xf=m=>pl+m/1440*(W-pl-pr),Y=v=>pt+(1-(v-y0)/(y1-y0))*(H2-pt-pb);
 let g='';for(const [a,b] of c.sleep||[])g+=`<rect x="${Xf(a)}" y="${pt}" width="${Math.max(1,Xf(b)-Xf(a))}" height="${H2-pt-pb}" fill="var(--slp)" opacity=".13" rx="6"/>`;
 (c.stress||[]).forEach((v,i)=>{if(v>=30)g+=`<rect x="${Xf(i*60)}" y="${H2-pb-6}" width="${Xf(60)-Xf(0)-1}" height="6" fill="var(--str)" opacity="${clamp(v/100,.3,1)}" rx="2"/>`});
 for(const [a,b] of c.wk||[])g+=`<rect x="${Xf(a)}" y="${pt}" width="${Math.max(2,Xf(b)-Xf(a))}" height="${H2-pt-pb}" fill="var(--eff)" opacity=".18" rx="6"/>`;
 const st=y1-y0>60?20:10;for(let v=Math.ceil(y0/st)*st;v<=y1;v+=st)g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pl-6}" y="${Y(v)+4}" text-anchor="end">${v}</text>`;
 for(let hh=0;hh<=24;hh+=W<520?6:3)g+=`<text x="${Xf(hh*60)}" y="${H2-4}" text-anchor="${hh===0?'start':hh===24?'end':'middle'}">${hh}h</text>`;
 let p='',prev=-99;for(const [m,v] of pts){p+=(m-prev>46?'M':'L')+Xf(m).toFixed(1)+' '+Y(v).toFixed(1);prev=m}
 g+=`<path d="${p}" fill="none" stroke="var(--hrt)" stroke-width="2" stroke-linejoin="round"/>`;
 const mx=pts.reduce((a,b)=>b[1]>a[1]?b:a),mn=pts.reduce((a,b)=>b[1]<a[1]?b:a);
 g+=`<circle cx="${Xf(mx[0])}" cy="${Y(mx[1])}" r="4" fill="var(--hrt)"/><text class="lab" x="${Xf(mx[0])}" y="${Y(mx[1])-8}" text-anchor="middle">${mx[1]}</text><text class="lab" x="${Xf(mn[0])}" y="${Y(mn[1])+16}" text-anchor="middle">${mn[1]}</text>`;
 s.innerHTML=g;
 f._g={hit:x=>{const m=clamp((x-pl)/(W-pl-pr)*1440,0,1439);let i=Math.floor(m/15),v=h[i];for(let k=1;k<=2&&!v;k++){if(h[i-k]){i-=k;v=h[i]}else if(h[i+k]){i+=k;v=h[i]}}
  const inS=(c.sleep||[]).some(([a,b])=>m>=a&&m<b),inW=(c.wk||[]).some(([a,b])=>m>=a&&m<b),hh=Math.floor(m/60),sv=(c.stress||[])[hh];if(!v&&!inS&&!inW)return null;
  return{key:i,gx:Xf(i*15+7.5),mk:v?[[Xf(i*15+7.5),Y(v),'var(--hrt)']]:[],html:`<div class="d">${hm(i*15)} – ${hm(i*15+15)}</div>${v?`<div><i class="sw" style="background:var(--hrt)"></i>FC moyenne : <b>${v} bpm</b></div>`:''}${inS?'<div><i class="sw" style="background:var(--slp)"></i>Sommeil</div>':''}${inW?'<div><i class="sw" style="background:var(--eff)"></i>Entraînement</div>':''}${sv?`<div><i class="sw" style="background:var(--str)"></i>Stress entre ${hh}h et ${hh+1}h : <b>${sv} / 100</b></div>`:''}`}}};
 interact(f)}
export function drawHyp(f){const s=f.querySelector('svg'),c=f._d,W=f.clientWidth,H2=f.clientHeight;if(!W)return;const sg2=c.segs||[];f.classList.toggle('nodata',!sg2.length);
 if(!sg2.length){f._g=null;s.innerHTML='';f.dataset.empty=c.empty||'Pas de détail pour cette nuit';return}
 const a0=Math.min(...sg2.map(x=>x[0]))-10,a1=Math.max(...sg2.map(x=>x[1]))+10,pl=nar(W)?60:72,pr=nar(W)?36:46,Xf=m=>pl+(m-a0)/(a1-a0)*(W-pl-pr);
 const lanes=[['Éveil','var(--awake)'],['Paradoxal','var(--rem)'],['Léger','var(--core)'],['Profond','var(--deep)']],top=8,lh=Math.min(34,(H2*.5-top)/4),code2lane={0:0,1:1,2:2,3:3,4:2};
 let g='';lanes.forEach(([n],i)=>g+=`<text x="${pl-8}" y="${top+i*lh+lh/2+4}" text-anchor="end">${n}</text><line x1="${pl}" x2="${W-pr}" y1="${top+i*lh+lh/2}" y2="${top+i*lh+lh/2}" stroke="var(--line)" stroke-dasharray="2 4"/>`);
 const sorted=sg2.slice().sort((x,y)=>x[0]-y[0]);let prevL=null,prevX=null;
 for(const [a,b,cd] of sorted){const L=code2lane[cd]??2,y=top+L*lh+4,col=cd===4?'color-mix(in srgb,var(--slp) 45%,var(--field))':lanes[L][1];
  if(prevL!=null&&Math.abs(Xf(a)-prevX)<3)g+=`<line x1="${Xf(a)}" x2="${Xf(a)}" y1="${top+Math.min(prevL,L)*lh+lh/2}" y2="${top+Math.max(prevL,L)*lh+lh/2}" stroke="var(--line)" stroke-width="1.5"/>`;
  g+=`<rect x="${Xf(a).toFixed(1)}" y="${y}" width="${Math.max(1.5,Xf(b)-Xf(a)).toFixed(1)}" height="${lh-8}" rx="4" fill="${col}"/>`;prevL=L;prevX=Xf(b)}
 const b0=top+4*lh+18,b1=H2-22;
 const nh=c.nh||[],hp=nh.map((v,i)=>v?[c.nh0+i*5+2.5,v]:null).filter(Boolean).filter(p=>p[0]>=a0&&p[0]<=a1),nv=(c.nv||[]).filter(p=>p[0]>=a0&&p[0]<=a1).map(p=>[p[0],hvVal(p)]);
 if(hp.length>1){const ys=hp.map(p=>p[1]),y0=Math.min(...ys)-3,y1=Math.max(...ys)+3,Y=v=>b0+(1-(v-y0)/(y1-y0))*(b1-b0);
  g+=`<text x="${pl-8}" y="${b0+8}" text-anchor="end" style="fill:var(--hrt)">${Math.round(y1)}</text><text x="${pl-8}" y="${b1}" text-anchor="end" style="fill:var(--hrt)">${Math.round(y0)}</text>`;
  let p='',pv=-99;for(const [m,v] of hp){p+=(m-pv>16?'M':'L')+Xf(m).toFixed(1)+' '+Y(v).toFixed(1);pv=m}g+=`<path d="${p}" fill="none" stroke="var(--hrt)" stroke-width="2" stroke-linejoin="round"/>`;
  const mn=hp.reduce((x,y)=>y[1]<x[1]?y:x);g+=`<circle cx="${Xf(mn[0])}" cy="${Y(mn[1])}" r="4" fill="var(--hrt)"/>`}
 if(nv.length){const vs=nv.map(p=>p[1]),v0=Math.min(...vs)*.85,v1=Math.max(...vs)*1.1,Y=v=>b0+(1-(v-v0)/((v1-v0)||1))*(b1-b0);
  g+=`<text x="${W-pr+6}" y="${b0+8}" style="fill:var(--mind)">${Math.round(v1)}</text><text x="${W-pr+6}" y="${b1}" style="fill:var(--mind)">${Math.round(v0)}</text>`;
  g+=nv.map(([m,v])=>`<circle cx="${Xf(m).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="5" fill="var(--mind)" stroke="var(--panel)" stroke-width="2"/>`+(nv.length<=12?`<text class="lab" x="${Xf(m).toFixed(1)}" y="${(Y(v)-9).toFixed(1)}" text-anchor="middle" style="fill:var(--mind)">${Math.round(v)}</text>`:'')).join('')}
 /* unités des deux axes : FC en bpm à gauche, VFC en ms à droite */
 g+=`<text x="${pl-8}" y="${(b0+b1)/2-2}" text-anchor="end">FC</text><text x="${pl-8}" y="${(b0+b1)/2+11}" text-anchor="end">bpm</text>`+(nv.length?`<text x="${W-pr+6}" y="${(b0+b1)/2-2}" style="fill:var(--mind)">VFC</text><text x="${W-pr+6}" y="${(b0+b1)/2+11}" style="fill:var(--mind)">ms</text>`:'')+`<line x1="${pl}" x2="${W-pr}" y1="${b0-8}" y2="${b0-8}" stroke="var(--line)"/>`;
 const step=(a1-a0)>540||nar(W)?120:60;for(let m=Math.ceil(a0/step)*step;m<=a1;m+=step)g+=`<text x="${Xf(m)}" y="${H2-4}" text-anchor="middle">${hhmm(m)}</text>`;
 s.innerHTML=g;
 const SN=['Éveil','Paradoxal (REM)','Léger','Profond','Endormi (phase non détaillée)'],SC=['var(--awake)','var(--rem)','var(--core)','var(--deep)','var(--slp)'];
 f._g={hit:x=>{const m=a0+(x-pl)/(W-pl-pr)*(a1-a0);if(m<a0||m>a1)return null;const inn=sorted.filter(([a,b])=>m>=a&&m<b),sx=inn.find(q=>q[2]===0)||inn[0];
  const hv=(c.nh||[])[Math.round((m-c.nh0-2.5)/5)];let pv=null,bd=21;for(const p of nv){const q=Math.abs(p[0]-m);if(q<bd){bd=q;pv=p}}if(!sx&&!hv&&!pv)return null;
  return{key:Math.round(m),gx:Xf(m),mk:[],html:`<div class="d">${hhmm(m)}</div>${sx?`<div><i class="sw" style="background:${SC[sx[2]]}"></i>${SN[sx[2]]} : <b>${hhmm(sx[0])} – ${hhmm(sx[1])}</b> (${fmtSl(sx[1]-sx[0])})</div>`:''}${hv?`<div><i class="sw" style="background:var(--hrt)"></i>FC : <b>${hv} bpm</b></div>`:''}${pv?`<div><i class="sw" style="background:var(--mind)"></i>VFC ${hvLab()} à ${hhmm(pv[0])} : <b>${r0(pv[1])} ms</b></div>`:''}`}}};
 interact(f)}
export const nar=W=>W<520;
/* Jauges d'Arden : arc ouvert de 270° (ouverture en bas), dégradé du ton profond au ton clair dessiné
   en petits segments, curseur clair au bout ; remplissage animé quand la valeur change. */
export let ringN=0;
export const ringSeen=new Map();
/* identifiant unique pour les dégradés et masques des SVG */
export const uid=p=>p+(++ringN);
export const GA0=Math.PI*.75,GSPAN=Math.PI*1.5;
export const arcPath=(cx,cy,r,b0,b1)=>{const P=a=>[cx+r*Math.cos(a),cy+r*Math.sin(a)],[x0,y0]=P(b0),[x1,y1]=P(b1);return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b1-b0>Math.PI?1:0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`};
export function arcRing(cx,cy,r,w,p,col,id,shadow=true,a0=-Math.PI/2,span=2*Math.PI){if(!(p>0))return'';p=Math.min(p,0.9995);
 const a1=a0+p*span,N=Math.max(2,Math.ceil(p*(r>20?90:36))),dk=`color-mix(in oklab, ${col} 82%, #000)`,lt=`color-mix(in oklab, ${col} 66%, #fff)`,
  mix=t=>`color-mix(in oklab, ${dk} ${Math.round((1-t)*100)}%, ${lt})`,P=a=>[cx+r*Math.cos(a),cy+r*Math.sin(a)],f=v=>v.toFixed(2);
 let g='';for(let k=0;k<N;k++){const s0=a0+(a1-a0)*k/N,s1=Math.min(a1,a0+(a1-a0)*(k+1)/N+0.01),[x0,y0]=P(s0),[x1,y1]=P(s1);g+=`<path d="M${f(x0)} ${f(y0)}A${r} ${r} 0 0 1 ${f(x1)} ${f(y1)}" style="stroke:${mix((k+.5)/N*p)}" stroke-width="${w}" fill="none"/>`}
 const [sx,sy]=P(a0),[ex,ey]=P(a1),dx=Math.cos(a1+Math.PI/2)*w*.22,dy=Math.sin(a1+Math.PI/2)*w*.22;
 return `<circle cx="${f(sx)}" cy="${f(sy)}" r="${w/2}" style="fill:${mix(0)}"/>${g}${shadow&&p>.04?`<circle cx="${f(ex+dx)}" cy="${f(ey+dy)}" r="${w/2}" fill="#000" opacity=".3" filter="url(#${id}b)"/>`:''}<circle cx="${f(ex)}" cy="${f(ey)}" r="${w/2}" style="fill:${mix(p)}"/>${shadow?`<circle cx="${f(ex)}" cy="${f(ey)}" r="${(w*.2).toFixed(2)}" fill="#fff" opacity=".92"/>`:''}`}
export function gaugeSVG(v,col,unit,max=100,key,zone){const r=56,w=10,cy=74,p=v==null?0:clamp(v/max,0,1),id=uid('rg');
 const an=!!key&&p>0&&ringSeen.get(key)!==p&&!matchMedia('(prefers-reduced-motion: reduce)').matches;if(key)ringSeen.set(key,p);
 const tick=a=>{const c=Math.cos(a),s=Math.sin(a);return `<line x1="${(70+(r-w/2-5)*c).toFixed(2)}" y1="${(cy+(r-w/2-5)*s).toFixed(2)}" x2="${(70+(r-w/2-2)*c).toFixed(2)}" y2="${(cy+(r-w/2-2)*s).toFixed(2)}" stroke="${col}" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round"/>`};
 return `<svg viewBox="0 0 140 142" aria-hidden="true"><defs><linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="gw0"/><stop offset="1" class="gw1"/></linearGradient><filter id="${id}b" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2"/></filter>${an?`<mask id="${id}m"><path class="ringgrow" d="${arcPath(70,cy,r,GA0-.2,GA0+GSPAN+.2)}" fill="none" stroke="#fff" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="100"/></mask>`:''}</defs><circle class="gw" cx="70" cy="${cy}" r="67" fill="url(#${id}w)"/><path d="${arcPath(70,cy,r,GA0,GA0+GSPAN)}" fill="none" stroke="${col}" stroke-opacity=".15" stroke-width="${w}" stroke-linecap="round"/>${zone?zoneArc(70,cy,r,w,zone,col,max):[.25,.5,.75].map(t=>tick(GA0+GSPAN*t)).join('')}<g${an?` mask="url(#${id}m)"`:''}>${arcRing(70,cy,r,w,p,col,id,true,GA0,GSPAN)}</g><text class="gv${an?' cnt':''}" x="70" y="${cy+11}" text-anchor="middle"${an?` data-to="${Math.round(v)}"`:''}>${v==null?'–':an?0:Math.round(v)}</text>${unit?`<text class="gu" x="70" y="${cy+r*.71+4}" text-anchor="middle">${unit}</text>`:''}</svg>`}
/* zone conseillée : bande plus soutenue sur la piste, bornée par deux traits */
export function zoneArc(cx,cy,r,w,[lo,hi],col,max=100){const b0=GA0+GSPAN*lo/max,b1=GA0+GSPAN*hi/max,edge=a=>{const c=Math.cos(a),s=Math.sin(a);return `<line x1="${(cx+(r-w/2-1)*c).toFixed(2)}" y1="${(cy+(r-w/2-1)*s).toFixed(2)}" x2="${(cx+(r+w/2+1)*c).toFixed(2)}" y2="${(cy+(r+w/2+1)*s).toFixed(2)}" stroke="${col}" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>`};
 return `<path class="gz" d="${arcPath(cx,cy,r,b0,b1)}" fill="none" stroke="${col}" stroke-opacity=".32" stroke-width="${w}"/>${edge(b0)}${edge(b1)}`}
/* Le chiffre est dessiné dans le SVG (caché à VoiceOver) : l'étiquette le redit en clair. */
const gaugeLab=(v,label,sub,unit)=>`${label} : ${v==null?'pas encore de valeur':Math.round(v)+(unit==='%'?' %':unit?' sur 100':'')}${sub?', '+String(sub).replace(/<[^>]*>/g,'').trim():''}`;
export function gauge(v,col,label,sub,link,unit='%',big,zone){return `<${link?'button':'div'} class="gauge${big?' big':''}"${link?` data-go="${link}"`:` role="img"`} aria-label="${esc(gaugeLab(v,label,sub,unit))}">${gaugeSVG(v,col,unit,100,label+'|'+S.day+(big?'|b':''),zone)}<b>${label}</b><span>${sub||''}</span></${link?'button':'div'}>`}
export const zbar=z=>{const t=(z||[]).reduce((a,b)=>a+b,0);return t?`<div class="zb">${z.map((m,i)=>m?`<i style="width:${m/t*100}%;background:${ZC[i]}"></i>`:'').join('')}</div>`:''};
export const zleg=z=>`<div class="zl">${(z||[]).map((m,i)=>m?`<span><i style="--c:${ZC[i]}"></i>Z${i+1} ${m} min</span>`:'').join('')}</div>`;
/* Un entraînement : FC minute par minute (de 2 min avant le début à quelques minutes après la fin), zones en fond,
   la fin marquée, et la récupération cardiaque (FC à la fin, puis une minute plus tard). */
export function drawWk(f){const s=f.querySelector('svg'),c=f._d,W=f.clientWidth,H2=f.clientHeight;if(!W)return;const h=c.h||[];
 const pts=h.map((v,i)=>v?[i-2,v]:null).filter(Boolean);f.classList.toggle('nodata',pts.length<4);
 if(pts.length<4){f._g=null;s.innerHTML='';f.dataset.empty=c.empty||'Pas de courbe cardiaque pour cet entraînement';return}
 const x0=-2,x1=Math.max(h.length-3,c.min+1),ys=pts.map(p=>p[1]),hmx=c.hmax||190,y0=Math.min(...ys)-6,y1=Math.max(...ys)+8,nr=W<520;
 const pl=34,pr=10,pt=12,pb=22,Xf=m=>pl+(m-x0)/((x1-x0)||1)*(W-pl-pr),Y=v=>pt+(1-(v-y0)/((y1-y0)||1))*(H2-pt-pb);
 const th=[.5,.6,.7,.8,.9,1.5].map(p=>p*hmx);let g='';
 for(let i=0;i<5;i++){const a=Math.max(th[i],y0),b=Math.min(th[i+1],y1);if(b>a)g+=`<rect x="${pl}" width="${W-pl-pr}" y="${Y(b).toFixed(1)}" height="${(Y(a)-Y(b)).toFixed(1)}" fill="${ZC[i]}" opacity=".1"/>`}
 const st=y1-y0>70?20:10;for(let v=Math.ceil(y0/st)*st;v<=y1;v+=st)g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pl-6}" y="${Y(v)+4}" text-anchor="end">${v}</text>`;
 const tk=[[0,'start'],[c.min,'end']];if(!nr&&c.min>=20)tk.push([Math.round(c.min/2),'middle']);
 for(const [m,a] of tk)g+=`<text x="${Xf(m)}" y="${H2-4}" text-anchor="${a}">${hm(c.st+m)}</text>`;
 g+=`<rect x="${Xf(c.min)}" y="${pt}" width="${Math.max(0,Xf(x1)-Xf(c.min))}" height="${H2-pt-pb}" fill="var(--rec)" opacity=".12" rx="4"/><line x1="${Xf(c.min)}" x2="${Xf(c.min)}" y1="${pt}" y2="${H2-pb}" stroke="var(--mute)" stroke-dasharray="3 4"/>`;
 const path=P=>{let d='',pv=-99;for(const [m,v] of P){d+=(m-pv>3?'M':'L')+Xf(m).toFixed(1)+' '+Y(v).toFixed(1);pv=m}return d},post=pts.filter(x=>x[0]>=c.min-1);
 if(post.length>1)g+=`<path d="${path(post)}" fill="none" stroke="var(--rec)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
 g+=`<path d="${path(pts.filter(x=>x[0]<c.min))}" fill="none" stroke="var(--hrt)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
 const inW=pts.filter(x=>x[0]>=0&&x[0]<c.min),mx=(inW.length?inW:pts).reduce((a,b)=>b[1]>a[1]?b:a);
 g+=`<circle cx="${Xf(mx[0])}" cy="${Y(mx[1])}" r="4" fill="var(--hrt)"/><text class="lab" x="${Xf(mx[0])}" y="${Y(mx[1])-8}" text-anchor="${mx[0]>c.min*.85?'end':'middle'}">${mx[1]}</text>`;
 if(c.rc!=null&&c.he){const a=Xf(c.min),b=Xf(c.min+1),ya=Y(c.he),yb=Y(c.he-c.rc);
  g+=`<circle cx="${a}" cy="${ya}" r="4" fill="var(--hrt)"/><circle cx="${b}" cy="${yb}" r="4.5" fill="var(--rec)"/><text class="lab" x="${b+7}" y="${yb+4}" style="fill:var(--rec)">−${c.rc}</text>`}
 s.innerHTML=g;
 const zi=v=>{const p=v/hmx;return p<.5?-1:p<.6?0:p<.7?1:p<.8?2:p<.9?3:4};
 f._g={hit:x=>{const m=Math.round(x0+(x-pl)/(W-pl-pr)*(x1-x0));let i=m+2,v=h[i];for(let k=1;k<=2&&!v;k++){if(h[i-k]){i-=k;v=h[i]}else if(h[i+k]){i+=k;v=h[i]}}if(!v)return null;
  const mm=i-2,z=zi(v),aft=mm>=c.min;
  return{key:i,gx:Xf(mm),mk:[[Xf(mm),Y(v),aft?'var(--rec)':'var(--hrt)']],html:`<div class="d">${hm(c.st+mm)} · ${mm<0?'avant le début':aft?`${mm-c.min+1} min après la fin`:`${mm+1}e minute`}</div><div><i class="sw" style="background:${aft?'var(--rec)':'var(--hrt)'}"></i>FC : <b>${Math.round(v)} bpm</b></div>${z>=0&&!aft&&mm>=0?`<div class="d">Zone ${z+1}</div>`:''}`}}};
 interact(f)}
