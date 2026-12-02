/* Moteur d'interprétation : scores (Sommeil, Énergie, Dépense), charge d'entraînement, références personnelles,
   moniteur de santé et bilan. Que des calculs : rien ici ne touche à l'écran. */
import {num,addD,has,avg,sdv,iso,clamp,fmtSl,r0,hhmm,sg,fx,today,f2} from './utils.js';
import {S,H,sessOn,memo,hLast,hKeys,trackProt,dayIt,sum,kcalOf,trackMu} from './etat.js';
import {WT} from './constants.js';

/* Repères tirés des recommandations et des grandes études de cohorte ; ce sont des estimations, pas un diagnostic. */
/* Âge en années révolues à la date d, d'après la date de naissance complète (AAAA-MM-JJ).
   Une ancienne saisie (l'année seule) reste approchée, le temps que la date soit complétée dans Réglages. */
export const birthISO=()=>{const b=String(S.set.birth||'');return /^\d{4}-\d{2}-\d{2}$/.test(b)?b:null};
export const ageAt=(d=today())=>{const b=birthISO();if(b){const a=Number(d.slice(0,4))-Number(b.slice(0,4))-(d.slice(5)<b.slice(5)?1:0);return a>0?a:null}
 const y=num(S.set.birth);return y>1900?Number(d.slice(0,4))-y:null};
export const ageOf=()=>ageAt(today());
export function vals(k,d,n,off=1){const v=[];for(let i=off;i<off+n;i++){const x=H(addD(d,-i))[k];if(has(x)&&(k==='tp'||num(x)>0))v.push(num(x))}return v}
export function base(k,d,n=30){const v=vals(k,d,n);return v.length>=3?avg(v):null}
export function winAvg(k,d,n){const v=vals(k,d,n,0);return avg(v)}
/* VFC des scores : toujours celle de la nuit (au calme, comparable d'un jour à l'autre). La moyenne de la journée d'Apple
   mélange effort, stress et digestion : elle est montrée pour comparer avec l'app Santé, jamais comptée. */
export const hvm=()=>S.set.hvm==='rmssd'?'rmssd':'sdnn';
export const useRm=()=>hvm()==='rmssd'&&!!S.health.rm;
export const nhrv=d=>{const h=H(d);return useRm()?(num(h.nrm)||null):(num(h.nhv)||null)};
export const hvVal=p=>useRm()&&p[2]?p[2]:p[1];
export const hvLab=()=>useRm()?'RMSSD':'SDNN';
export function nhrvBase(d){const v=[];for(let i=1;i<=30;i++){const x=nhrv(addD(d,-i));if(x)v.push(x)}return v.length>=7?{m:avg(v),s:sdv(v)}:null}
export function weights(){const m={};for(const [d,o] of Object.entries(S.health.d))if(num(o.bw)>0)m[d]=num(o.bw);for(const [d,o] of Object.entries(S.days))if(num(o.bw)>0)m[d]=num(o.bw);return m}
export function wAvg(W,d){const v=[];for(let i=0;i<7;i++){const x=W[addD(d,-i)];if(x)v.push(x)}return avg(v)}
export const isStr=w=>/StrengthTraining|CoreTraining/.test(w.ty);
/* Une séance notée dans Arden et l'entraînement que la montre a enregistré pendant ce temps sont le même effort :
   on les rapproche pour que la séance soit complétée par la montre (durée, FC, calories, zones) et que l'effort
   ne soit compté qu'une fois.
   1) par l'heure (séances de muscu, chronométrées en direct) : elles se chevauchent (10 min, ou un tiers d'un entraînement court),
      quel que soit le type choisi sur la montre (Musculation, Entraînement croisé, Autre…) ;
   2) sinon, pour une séance notée après coup, le même jour, par type compatible, l'entraînement le plus proche.
   Chaque entraînement ne sert qu'à une séance : deux séances le même jour gardent chacune le leur. */
export const MU_LIKE=/StrengthTraining|CoreTraining|CrossTraining|HighIntensityIntervalTraining|MixedCardio|Other/;
export const sessWin=(s,d)=>{if(!s.t)return null;const a=new Date(s.t);if(iso(a)!==d)return null;const m=a.getHours()*60+a.getMinutes();return[m,m+(num(s.dur||s.min)||60)]};
export function pairDay(d,mu,sp,wks){const pair=new Map(),used=new Set(),all=[...mu,...sp];
 const ov=(s,w)=>{const x=sessWin(s,d);if(!x||!has(w.st))return 0;return Math.max(0,Math.min(x[1],w.st+num(w.min))-Math.max(x[0],w.st))};
 const cand=[];for(const s of mu)for(const w of wks){const o=ov(s,w);if(o>0&&o>=Math.min(10,num(w.min)/3))cand.push([o,s,w])}
 cand.sort((a,b)=>b[0]-a[0]);for(const [,s,w] of cand)if(!pair.has(s.id)&&!used.has(w)){pair.set(s.id,w);used.add(w)}
 for(const s of all){if(pair.has(s.id))continue;const x=sessWin(s,d);
  const c=wks.filter(w=>!used.has(w)&&(s.kind==='sport'?(WT[w.ty]||'')===s.type:MU_LIKE.test(w.ty)));if(!c.length)continue;
  const w=x?c.slice().sort((a,b)=>Math.abs((has(a.st)?a.st:x[0])-x[0])-Math.abs((has(b.st)?b.st:x[0])-x[0]))[0]:c[0];pair.set(s.id,w);used.add(w)}
 return{pair,used}}
export function dayTrain_(d){
 const ss=sessOn(d),mu=ss.filter(s=>s.kind!=='sport'),sp=ss.filter(s=>s.kind==='sport'),wks=H(d).wk||[];
 const {pair,used}=pairDay(d,mu,sp,wks),att=wks.filter(w=>used.has(w)),ap=wks.filter(w=>!used.has(w));
 const muAtt=new Set(mu.filter(s=>pair.has(s.id)).map(s=>s.id)),spAtt=new Set(sp.filter(s=>pair.has(s.id)).map(s=>s.id));
 const mm=mu.reduce((a,s)=>a+(num(s.dur)||num(pair.get(s.id)?.min)),0);
 const min=mm+sp.reduce((a,s)=>a+num(s.min),0)+ap.reduce((a,w)=>a+num(w.min),0);
 const manual=mu.filter(s=>!muAtt.has(s.id)).reduce((a,s)=>a+(num(s.dur)||60)*(num(s.rpe)||7)/3,0)+sp.filter(s=>!spAtt.has(s.id)).reduce((a,s)=>a+num(s.min)*(num(s.rpe)||6)/3,0);
 const wtr=wks.reduce((a,w)=>a+num(w.tr),0);
 const load=wtr+manual+(wks.length?0:0);
 return{mu,sp,ap,att,pair,min,load,manual,wtr}}
export const dayTrain=memo(dayTrain_);
export function loadOf_(d){const h=H(d),m=dayTrain(d).manual;return has(h.tr)?Math.max(num(h.tr),m):m}
export function effortOf_(d){const h=H(d),t=dayTrain(d);if(!has(h.tr)&&!t.manual&&!t.mu.length&&!t.sp.length)return null;return Math.round(100*(1-Math.exp(-loadOf(d)/110)))}
export function loadSum(d,n){let s=0;for(let i=0;i<n;i++)s+=loadOf(addD(d,-i));return s}
export function acwr(d){const a=loadSum(d,7),c=loadSum(d,28)/4;let n=0;for(let i=0;i<28;i++){const k=addD(d,-i);if(has(H(k).tr)||dayTrain(k).manual)n++}return{a,c,r:c>0&&n>=21?a/c:null,n}}
export function needOf_(d){const T=num(S.set.sleep);let debt=0;for(let i=1;i<=7;i++){const x=num(H(addD(d,-i)).sl);if(x)debt+=Math.max(0,T-x)}const e=effortOf(addD(d,-1))||0;return{T,debt:Math.round(Math.min(60,debt*0.2)),eff:Math.round(e/100*30),need:Math.round(T+Math.min(60,debt*0.2)+e/100*30)}}
export function sleepScore_(d){const h=H(d);if(!h.sl)return null;const c=[],nd=needOf(d);
 c.push(['Durée',clamp(h.sl/nd.need*100,0,100),.4,`${fmtSl(h.sl)} pour un besoin de ${fmtSl(nd.need)}`]);
 const win=has(h.sw)&&has(h.sb)?((h.sw-h.sb+1440)%1440):null,eff=num(h.ef)||(win?h.sl/win:null);
 if(eff)c.push(['Efficacité',clamp((eff-0.70)/0.22*100,0,100),.15,`${r0(eff*100)} % du temps ${h.lat!=null?'au lit':'entre endormissement et réveil'} passé à dormir`]);
 if(h.sd||h.sr){const rp=(num(h.sd)+num(h.sr))/h.sl;c.push(['Récupératrice',clamp((rp-0.15)/0.23*100,0,100),.2,`${r0(rp*100)} % en profond + paradoxal (repère adulte : 35 à 45 %, moins avec l'âge)`])}
 const bt=vals('sb',d,14);if(has(h.sb)&&bt.length>=4){const dv=Math.abs(h.sb-avg(bt));c.push(['Régularité',clamp(100-dv*0.9,0,100),.15,`coucher à ${hhmm(h.sb)}, ${r0(dv)} min de ta moyenne`])}
 if(has(h.wu))c.push(['Continuité',clamp(100-Math.max(0,num(h.wu)-2)*15,0,100),.1,`${h.wu} réveil${h.wu>1?'s':''} dans la nuit${num(h.wu)<=2?' (normal)':''}`]);
 const W=c.reduce((a,x)=>a+x[2],0);return{s:Math.round(c.reduce((a,x)=>a+x[1]*x[2],0)/W),c,nd}}
export function zb(f,d,n=30,minN=7){const b=[];for(let i=1;i<=n;i++){const x=f(addD(d,-i));if(x!=null&&x>0)b.push(x)}return b.length>=minN?{m:avg(b),s:sdv(b),n:b.length}:{n:b.length}}
export function calib(d){return zb(nhrv,d).n}
export function recovery_(d){const h=H(d),c=[];
 const v=nhrv(d),lb=zb(x=>{const y=nhrv(x);return y?Math.log(y):null},d);
 if(v&&lb.m!=null){const z=(Math.log(v)-lb.m)/Math.max(lb.s,0.05);c.push(['VFC nocturne',clamp(65+z*15,0,100),.45,`${r0(v)} ms, normale ${r0(Math.exp(lb.m))} ms (${sg(Math.round(z*10)/10)} écart-type)`])}
 const rk=h.nmin?'nmin':'rhr',rv=num(h[rk]),rb=zb(x=>num(H(x)[rk])||null,d);if(rv&&rb.m!=null){const z=(rb.m-rv)/Math.max(rb.s,1.5);c.push([rk==='nmin'?'FC min. nocturne':'FC au repos',clamp(65+z*12,0,100),.2,`${r0(rv)} bpm, normale ${r0(rb.m)} bpm`])}
 const sl=sleepScore(d);if(sl)c.push(['Sommeil',sl.s,.25,`score de sommeil ${sl.s}`]);
 const rrb=base('rr',d);if(h.rr&&rrb){const dv=h.rr-rrb;c.push(['Respiration',clamp(85-Math.abs(dv)*35,0,100),.05,`${fx(h.rr)} /min (${sg(Math.round(dv*10)/10)})`])}
 const tb=base('tp',d);if(has(h.tp)&&tb!=null){const dv=num(h.tp)-tb;c.push(['Température',clamp(dv<=0.3?85:85-(dv-0.3)*160,0,100),.05,`${f2(h.tp)} °C, ${sg(Math.round(dv*100)/100)} °C vs normale`])}
 if(!c.some(x=>/VFC|FC/.test(x[0])))return null;
 const W=c.reduce((a,x)=>a+x[2],0);return{s:Math.round(c.reduce((a,x)=>a+x[1]*x[2],0)/W),c}}
export const loadOf=memo(loadOf_),effortOf=memo(effortOf_),needOf=memo(needOf_),sleepScore=memo(sleepScore_),recovery=memo(recovery_);
export const recLab=s=>s>=67?['Élevée','var(--rec)']:s>=34?['Moyenne','var(--str)']:['Basse','var(--bad)'];
export const effTarget=r=>r==null?null:r>=67?[60,85]:r>=34?[40,65]:[10,40];
export const stressLab=s=>s<10?'Faible':s<20?'Modéré':s<35?'Élevé':'Très élevé';
/* heure de lever : celle réglée par toi (réveil fixe), sinon la moyenne de tes 14 dernières nuits ; en heure « relative » (midi = 0) */
export function wakeAvg(d){if(has(S.set.wake)&&/^\d\d:\d\d$/.test(S.set.wake)){const [h,m]=S.set.wake.split(':').map(Number);return h*60+m-720}const v=vals('sw',d,14,0);return v.length?avg(v):null}
export const MON=[['hrv','VFC nocturne','ms',d=>nhrv(d),.05,1],['nmin','FC la plus basse la nuit','bpm',d=>num(H(d).nmin)||null,1.5,-1],['rhr','FC au repos','bpm',d=>num(H(d).rhr)||null,1.5,-1],['dip','Baisse de FC nocturne','%',d=>has(H(d).dip)?num(H(d).dip):null,2,1],['rr','Fréquence respiratoire','/min',d=>num(H(d).rr)||null,.4,0],['o2','Saturation en oxygène','%',d=>num(H(d).o2)||null,.6,1],['tp','Température au poignet','°C',d=>has(H(d).tp)?num(H(d).tp):null,.15,-2]];
export function monitor(d){const out=[];for(const [k,l,u,f,fl,dir] of MON){const v=f(d);if(v==null)continue;const b=[];for(let i=1;i<=30;i++){const x=f(addD(d,-i));if(x!=null)b.push(x)}if(b.length<7)continue;
 const m=avg(b),sd=Math.max(sdv(b),k==='hrv'?m*fl:fl),z=(v-m)/sd,az=Math.abs(z);let lab,col;
 if(az<1.5){lab='Dans ta normale';col='var(--rec)'}else if(dir!==0&&dir!==-2&&z*dir>0){lab=dir>0?'Plus haut que d\'habitude':'Plus bas que d\'habitude';col='var(--trn)'}else if(dir===-2&&z<0){lab='Plus bas que d\'habitude';col='var(--mute)'}else{lab=az<2.5?'Inhabituel':'Très inhabituel';col=az<2.5?'var(--str)':'var(--bad)'}
 out.push({k,l,u,v,m,sd,z,lab,col,warn:az>=1.5&&col!=='var(--trn)'&&col!=='var(--mute)'})}return out}
export const monFmt=(x,v)=>x.k==='tp'?sg(Math.round((v-x.m)*100)/100)+' °C':x.k==='rr'||x.k==='o2'?fx(v)+' '+x.u:r0(v)+' '+x.u;
export function markers(){const L=hLast()||today(),out=[],age=ageOf(),sex=S.set.sex,hgt=num(S.set.height),W=weights(),wk=Object.keys(W).sort(),wt=wk.length?wAvg(W,wk[wk.length-1]):null;
 const M=(t,v,st,p)=>out.push({t,v,st,p}),OK=['Optimal','var(--rec)'],GD=['Bon','var(--rec)'],MID=['À améliorer','var(--str)'],BAD=['À surveiller','var(--bad)'],NA=['À compléter','var(--mute)'];
 const rhr=winAvg('rhr',L,30);if(rhr)M('FC au repos',r0(rhr)+' bpm',rhr<55?['Athlétique','var(--rec)']:rhr<65?GD:rhr<75?['Correcte','var(--rec)']:rhr<90?MID:BAD,'Chez l\'adulte, 60 à 100 bpm au repos est considéré comme normal ; les sportifs d\'endurance descendent souvent sous 60. Les grandes études de suivi associent une FC de repos plus basse à un meilleur pronostic cardiovasculaire. Une hausse de 5 bpm ou plus pendant plusieurs jours accompagne souvent fatigue, maladie, alcool ou stress.');
 const vo=hKeys().filter(d=>H(d).vo2).map(d=>H(d).vo2);if(vo.length){const v=vo[vo.length-1];if(age&&sex){
  /* percentiles 25, 50, 75 et 90 de la VO2 max mesurée sur tapis, par âge et par sexe (grande base de données d'épreuves d'effort) */
  const VT=sex==='f'?{20:[30.5,37.6,44.7,51.3],30:[25.3,30.2,36.1,41.4],40:[22.1,26.7,32.4,38.4],50:[19.9,23.4,27.6,32.0],60:[17.2,20.0,23.8,27.0],70:[15.6,18.3,20.8,23.1]}:{20:[40.1,48.0,55.2,61.8],30:[35.9,42.4,49.2,56.5],40:[31.9,37.8,45.0,52.1],50:[27.1,32.6,39.7,45.6],60:[23.7,28.2,34.5,40.3],70:[20.4,24.4,30.4,36.6]};
  const th=VT[clamp(Math.floor(age/10)*10,20,70)];const c=v<th[0]?['Sous la moyenne','var(--str)']:v<th[1]?['Moyenne','var(--str)']:v<th[2]?['Bonne','var(--rec)']:v<th[3]?['Très bonne','var(--rec)']:['Excellente','var(--rec)'];
  M('VO2 max',fx(v)+' ml/kg/min',c,`Parmi ${sex==='f'?'les femmes':'les hommes'} de ton âge testés sur tapis, la moitié dépasse ${fx(th[1])} et 10 % dépassent ${fx(th[3])} ml/kg/min. La capacité cardio-respiratoire est l'un des facteurs les plus fortement liés à l'espérance de vie ; elle progresse avec l'endurance facile et le fractionné. La montre l'estime avec une marge d'erreur de plusieurs points.`)}else M('VO2 max',fx(v)+' ml/kg/min',NA,'Renseigne ton année de naissance et ton sexe (Plus → Réglages) pour situer ta valeur par rapport aux personnes de ton âge.')}
 const nv=[];for(let i=0;i<90;i++){const x=nhrv(addD(L,-i));if(x)nv.push([i,x])}if(nv.length>=20){const a=avg(nv.filter(x=>x[0]<14).map(x=>x[1])),b=avg(nv.filter(x=>x[0]>=14).map(x=>x[1]));if(a&&b){const pc=Math.round((a/b-1)*100);M('Tendance de la VFC',`${r0(a)} ms (${pc>0?'+':''}${pc} %)`,pc>=-5?(pc>=5?['En hausse','var(--rec)']:['Stable','var(--rec)']):pc>=-12?MID:BAD,`Tes 14 dernières nuits comparées aux 2 mois et demi précédents (${hvLab()}). La VFC varie énormément d'une personne à l'autre et baisse avec l'âge : il n'existe pas de bonne valeur universelle, c'est ta tendance qui compte. Une baisse de plusieurs semaines accompagne souvent un stress, un manque de sommeil ou une récupération insuffisante ; une hausse progressive, une meilleure forme.`)}}
 const sl=winAvg('sl',L,30);if(sl)M('Sommeil moyen',fmtSl(sl),sl>=420&&sl<=540?OK:sl>=360?MID:BAD,'Il est recommandé de dormir au moins 7 h par nuit (7 à 9 h chez l\'adulte). Moins de 7 h de façon habituelle est associé à une moins bonne récupération, à un risque cardiométabolique plus élevé et à une humeur dégradée ; plus de 9 h de façon habituelle peut signaler un sommeil de mauvaise qualité ou un problème de santé.');
 const bt=vals('sb',L,30,0);if(bt.length>=10){const v=sdv(bt);M('Régularité du coucher',`± ${r0(v)} min`,v<30?OK:v<60?MID:BAD,'Écart-type de ton heure d\'endormissement. Des horaires réguliers (± 30 min) améliorent la qualité du sommeil et la récupération, même à durée égale.')}
 const st=winAvg('st',L,30);if(st){const old=age!=null&&age>=60,g1=old?6000:8000,g0=old?4000:5000;M('Pas par jour',r0(st),st>=g1?OK:st>=g0?MID:BAD,`Le risque de mortalité baisse nettement quand on marche davantage, jusqu'à environ ${old?'6 000 à 8 000':'8 000 à 10 000'} pas par jour ${old?'après':'avant'} 60 ans ; au-delà, le bénéfice se stabilise. Chaque tranche de 1 000 pas en plus compte, même en partant de peu, et la marche rapide apporte un bénéfice supplémentaire.`)}
 const exs=vals('ex',L,28,0);if(exs.length>=14){const wkm=exs.reduce((a,b)=>a+b,0)/4;M('Activité par semaine',r0(wkm)+' min',wkm>=300?['Excellent','var(--rec)']:wkm>=150?GD:wkm>=75?MID:BAD,'L\'OMS recommande au moins 150 à 300 min d\'activité d\'intensité modérée par semaine (ou 75 à 150 min d\'intensité soutenue), plus au moins 2 séances de renforcement musculaire. Mesuré ici par les minutes d\'exercice de la montre (marche rapide et plus).')}
 if(wt){if(hgt>100){const bmi=wt/(hgt/100)**2;M('IMC',fx(bmi),bmi>=18.5&&bmi<25?GD:bmi<30?MID:BAD,`${fx(wt)} kg pour ${hgt} cm. Chez un pratiquant de musculation, l'IMC surestime souvent l'excès de poids : regarde plutôt ton tour de taille.`)}else M('IMC','–',NA,'Renseigne ta taille (Plus → Réglages) pour calculer ton IMC et ton rapport tour de taille / taille.')}
 const ms=Object.keys(S.days).filter(d=>S.days[d].m&&S.days[d].m.taille).sort();if(ms.length&&hgt>100){const w=S.days[ms[ms.length-1]].m.taille,r=w/hgt;M('Tour de taille / taille',f2(r),r<0.5?OK:r<0.6?MID:BAD,`${fx(w)} cm de tour de taille. Sous 0,5, le risque cardiométabolique est faible ; c'est un meilleur indicateur que l'IMC pour la graisse abdominale.`)}
 const bf=hKeys().filter(d=>H(d).bf).map(d=>H(d).bf);if(bf.length&&sex){const v=bf[bf.length-1],a=age==null?30:age,
  /* plages selon l'âge et le sexe : [bas, haut de la plage saine, début de l'obésité] */
  r=sex==='f'?(a<40?[21,32,39]:a<60?[23,33,40]:[24,35,42]):(a<40?[8,19,25]:a<60?[11,21,28]:[13,24,30]);
  M('Masse grasse',fx(v)+' %',v<r[0]?['Basse','var(--str)']:v<=r[1]?GD:v<r[2]?['Élevée','var(--str)']:BAD,`Plage habituellement considérée comme saine pour ${sex==='f'?'une femme':'un homme'} de ${age==null?'20 à 39':a<40?'20 à 39':a<60?'40 à 59':'60 ans et plus'}${age==null?' ans (renseigne ton année de naissance pour affiner)':a<60?' ans':''} : ${r[0]} à ${r[1]} %. Les balances à impédance ont une marge d'erreur de 3 à 5 points : suis surtout la tendance.`)}
 const pr=[];for(let i=0;i<14;i++){const d=addD(today(),-i);if(dayIt(d).length)pr.push(sum(dayIt(d),'p'))}if(pr.length>=5&&wt&&trackProt()){const gk=avg(pr)/wt;M('Protéines par kg',fx(gk)+' g/kg',gk>=1.6?OK:gk>=1.2?MID:gk>=0.8?['Minimum','var(--str)']:BAD,`${r0(avg(pr))} g par jour en moyenne pour ${fx(wt)} kg. Avec de la musculation, environ 1,6 g/kg par jour suffit à la plupart des gens pour garder ou développer du muscle (jusqu'à 2,2 g/kg en déficit calorique) ; au-delà, le bénéfice est faible. Le minimum pour la santé générale est de 0,8 g/kg.`)}
 const o2=winAvg('o2',L,30);if(o2)M('Saturation nocturne',fx(o2)+' %',o2>=95?OK:o2>=92?MID:BAD,'Au repos, 95 à 100 % est normal, et de brèves baisses la nuit sont fréquentes. Une moyenne nocturne habituellement sous 92-93 %, surtout avec des ronflements ou de la fatigue au réveil, mérite d\'en parler à un médecin (apnées du sommeil). La mesure au poignet est moins précise qu\'un oxymètre au doigt.');
 const rr=winAvg('rr',L,30);if(rr)M('Respiration nocturne',fx(rr)+' /min',rr>=12&&rr<=20?OK:MID,'Chez l\'adulte au repos, 12 à 20 respirations par minute est la norme. Ce qui compte surtout, ce sont les hausses brusques par rapport à ta propre moyenne : elles accompagnent souvent une infection.');
 const dp=winAvg('dip',L,14);if(dp)M('Baisse de FC la nuit',r0(dp)+' %',dp>=10?OK:dp>=5?MID:BAD,'Chez la plupart des gens, la FC baisse d\'environ 10 à 20 % pendant le sommeil par rapport à la journée. Une baisse faible et durable est associée à un moins bon profil cardiovasculaire ; ponctuellement, un repas copieux, l\'alcool, un entraînement tardif ou le stress la réduisent.');
 return out}
export function tdeeEst(){const e=today(),ds=[];for(let i=1;i<=21;i++){const d=addD(e,-i);if(dayIt(d).length)ds.push(d)}if(ds.length<10)return null;const W=weights(),wp=[];for(let i=1;i<=21;i++){const d=addD(e,-i);if(W[d])wp.push([-i,W[d]])}if(wp.length<6)return null;
 const mx=avg(wp.map(p=>p[0])),my=avg(wp.map(p=>p[1])),sxx=wp.reduce((a,p)=>a+(p[0]-mx)**2,0);if(!sxx)return null;const rate=wp.reduce((a,p)=>a+(p[0]-mx)*(p[1]-my),0)/sxx;
 const intake=avg(ds.map(d=>dayIt(d).reduce((s,x)=>s+kcalOf(x),0)));return{t:Math.round(intake-rate*7700),intake:Math.round(intake),wk:rate*7,n:ds.length}}
/* « Calculer pour moi » : les objectifs nutrition tirés de ce qu'Arden sait de toi, du plus fiable au plus approché :
   dépense réelle (repas + pente du poids), métabolisme de base + calories actives de la montre, dépense Apple,
   métabolisme de base × 1,45. Puis −450 kcal pour perdre (≈ 0,4 kg par semaine) ou +300 pour prendre, vers le poids visé.
   Protéines : 1,6 g par kg, le repère des études pour qui fait de la musculation. */
export function nutriCalc(){const W=weights(),wk=Object.keys(W).sort(),wt=wk.length?wAvg(W,wk[wk.length-1]):null,b=bmrInfo(),td=tdeeEst(),gw=num(S.set.goalw);
 const ac=[],ap=[];for(let i=1;i<=14;i++){const h=H(addD(today(),-i));if(num(h.ac)>0)ac.push(num(h.ac));if(num(h.bs)>0&&num(h.ac)>0)ap.push(num(h.bs)+num(h.ac))}
 const pa=b.v&&ac.length>=5?[b.v+avg(ac),`ton métabolisme de base (${r0(b.v)} kcal) et tes calories actives des 14 derniers jours (${r0(avg(ac))} kcal en moyenne)`]:ap.length>=5?[avg(ap),`ta dépense des 14 derniers jours selon la montre (${r0(avg(ap))} kcal en moyenne)`]:b.v?[b.v*1.45,`ton métabolisme de base (${r0(b.v)} kcal), pour une activité modérée`]:null;
 /* la dépense réelle n'est fiable que si tout est noté : on ne la garde que si elle concorde avec le corps (± 20 %) */
 const [m,how]=td&&(!pa||Math.abs(td.t-pa[0])/pa[0]<=.2)?[td.t,`ta dépense réelle, mesurée sur 3 semaines à partir de tes repas et de ton poids (${r0(td.t)} kcal par jour)`]:pa||[null,''];
 if(!m)return{miss:b.miss&&b.miss.length?b.miss:['ton poids']};
 const dir=gw&&wt?(gw<wt-0.5?-1:gw>wt+0.5?1:0):0,raw=m+(dir<0?-450:dir>0?300:0),floor=b.v||(S.set.sex==='f'?1200:1500);
 return{kcal:Math.round(Math.max(raw,floor)/50)*50,floor:raw<floor,pf:trackMu()||S.set.goal==='muscle'?1.6:1.2,prot:wt&&trackProt()?Math.round(wt*(trackMu()||S.set.goal==='muscle'?1.6:1.2)/5)*5:null,how,dir,wt,gw}}
export function zones28(){const Z=[0,0,0,0,0];for(let i=0;i<28;i++)for(const w of H(addD(today(),-i)).wk||[])(w.z||[]).forEach((m,j)=>Z[j]+=m);return Z}
export function monotony(d){const L=[];for(let i=0;i<7;i++)L.push(loadOf(addD(d,-i)));const m=avg(L);if(m<5)return null;const s=Math.max(sdv(L),m*0.1);return{mono:m/s,strain:L.reduce((a,b)=>a+b,0)*m/s}}
export function dailyPts(f,from,to){const o=[];for(let k=from;k<=to;k=addD(k,1)){const v=f(k);if(v!=null&&isFinite(v))o.push({x:k,y:Math.round(v*100)/100})}return o}
/* Métabolisme de base par la formule de Mifflin-St Jeor (la plus fiable chez l'adulte selon les études
   comparatives) : poids moyen des 7 dernières pesées, taille, âge, sexe. Sans profil complet, on se rabat
   sur l'énergie au repos d'Apple Santé. */
export function bmrInfo(){const W=weights(),wk=Object.keys(W).sort(),wt=wk.length?wAvg(W,wk[wk.length-1]):null,ht=num(S.set.height),a=ageOf(),sx=S.set.sex;
 if(!wt||!(ht>100)||a==null)return{miss:[!wt&&'ton poids',!(ht>100)&&'ta taille',a==null&&'ton année de naissance'].filter(Boolean)};
 const b=10*wt+6.25*ht-5*a;return{v:Math.round(sx==='h'?b+5:sx==='f'?b-161:b-78),wt,ht,a,sx}}

/* ---------- récupération cardiaque ----------
   FC à la fin de l'effort moins FC une minute plus tard (estimée à l'import, entraînement par entraînement).
   Repères courants : sous 12 bpm, récupération lente ; 12 à 20, correcte ; 20 à 30, bonne ; au-delà de 30, excellente. */
export const hrrLab=v=>v<12?['Lente','var(--str)']:v<20?['Correcte','var(--rec)']:v<30?['Bonne','var(--rec)']:['Excellente','var(--rec)'];
/* fin d'entraînement assez intense pour que la récupération soit comparable (≥ 60 % de la réserve cardiaque) */
export const hrrVig=(w,d)=>{const rest=num(H(d).rhr)||60,mx=num(S.health.hrmax)||190;return num(w.he)>=rest+.6*(mx-rest)};
/* récupérations des `n` derniers jours avant L (exclu : `skip`) : du même type d'entraînement, ou de tous les entraînements soutenus */
export function hrrHist(L,n=90,skip=null,ty=null){const o=[];for(let i=0;i<n;i++){const d=addD(L,-i);for(const w of H(d).wk||[])if(w!==skip&&w.rc!=null&&(ty?w.ty===ty:hrrVig(w,d)))o.push(w.rc)}return o}
/* ---------- âge de forme ----------
   Chaque repère donne un écart en années par rapport à l'âge réel :
   - VO2 max et VFC : l'âge auquel la personne médiane du même sexe a cette valeur (normes de population) ;
   - les autres : la hausse ou la baisse de risque observée dans les grandes études de suivi, convertie en années
     (chez l'adulte, le risque de mortalité double environ tous les 8 ans d'âge : risque relatif R ≈ 8 × log2(R) ans).
   Moyenne pondérée par l'importance du repère et la qualité de ses mesures, tirée vers l'âge réel quand les données
   manquent (poids 1 pour « ton âge »). La confiance dit quelle part du modèle complet est soutenue par des mesures
   nombreuses et récentes. Une estimation à partir de moyennes de population, pas un diagnostic. */
/* médianes de VO2 max sur tapis par âge (registre FRIEND, mêmes données que le bilan santé) */
const VO2MED={h:[[25,48.0],[35,42.4],[45,37.8],[55,32.6],[65,28.2],[75,24.4]],f:[[25,37.6],[35,30.2],[45,26.7],[55,23.4],[65,20.0],[75,18.3]]};
/* VFC (SDNN des mesures de la montre) : médianes approximatives par âge, qui baissent régulièrement avec les années */
/* âge auquel une courbe de médianes (décroissante avec l'âge) vaut v ; prolongée en ligne droite aux deux bouts */
const eqAge=(c,v)=>{let i=0;if(v<c[c.length-1][1])i=c.length-2;else while(i<c.length-2&&v<c[i+1][1])i++;
 const [a0,v0]=c[i],[a1,v1]=c[i+1];return clamp(a0+(v-v0)*(a1-a0)/(v1-v0),18,90)};
const daysAgo=(d,L)=>Math.round((new Date(L+'T12:00')-new Date(d+'T12:00'))/864e5);
const fresh=g=>g<=30?1:g<=90?.6:g<=180?.3:0;
/* les repères du modèle complet et leur poids (le VO2 max compte le plus) */
/* pas de VFC : son niveau varie du simple au double entre personnes du même âge (génétique) et ne dit rien de la forme ;
   elle ne sert qu'à l'Énergie, comparée à ta propre normale */
export const FA_W={vo2:3,rhr:1,hrr:1,st:.8,ex:.8,sl:.6,reg:.5,body:1};
const FA_TOT=Object.values(FA_W).reduce((a,b)=>a+b,0);
export function fitAge(L=hLast()||today()){
 const age=ageAt(L),sex=S.set.sex==='f'?'f':S.set.sex?'h':'';
 if(age==null||!sex)return{need:'profil'};
 const it=[];
 const add=(k,t,v,d,q,n,why)=>{if(q>0&&isFinite(d))it.push({k,t,v,d:clamp(d,-20,20),w:FA_W[k],q:clamp(q,0,1),n,why})};
 const series=(k,n)=>{const o=[];for(let i=0;i<n;i++){const d=addD(L,-i),x=H(d)[k];if(has(x)&&num(x)>0)o.push([d,num(x)])}return o};
 const who=(a)=>`${sex==='f'?'une femme':'un homme'} de ${Math.round(a)} ans`;
 // VO2 max : moyenne des 3 dernières estimations des 6 derniers mois
 {const s=series('vo2',180);if(s.length){const v=avg(s.slice(0,3).map(x=>x[1])),e=eqAge(VO2MED[sex],v);
  add('vo2','VO2 max',fx(v)+' ml/kg/min',e-age,Math.min(1,s.length/3)*fresh(daysAgo(s[0][0],L)),s.length,`Comme ${who(e)} en moyenne.`)}}
 // FC au repos : environ 1,7 an de plus par tranche de 10 bpm au-dessus de 62 (risque +16 % par 10 bpm)
 {const s=series('rhr',90);if(s.length>=5){const v=avg(s.slice(0,30).map(x=>x[1]));
  add('rhr','FC au repos',r0(v)+' bpm',clamp((v-62)*.17,-3,6),Math.min(1,s.length/30)*fresh(daysAgo(s[0][0],L)),s.length,v<62?'Plus basse que la moyenne : un cœur entraîné bat moins vite au repos.':'Plus haute que la moyenne : l\'endurance la fait baisser en quelques mois.')}}
 // récupération cardiaque à 1 min : sous 12 bpm, le risque double environ ; au-delà de 30, c'est un bon signe
 // mesures d'Apple Santé d'abord ; sinon celles qu'Arden estime à la fin des entraînements soutenus (FC minute par minute)
 {const s0=series('hrr',90),ap=s0.filter(x=>!H(x[0]).hrrE),est=!ap.length,s=est?s0:ap;if(s.length){const v=avg(s.slice(0,5).map(x=>x[1]));
  add('hrr','Récupération cardiaque',r0(v)+' bpm',v<=12?8:clamp((25-v)*.45,-3,6),Math.min(1,s.length/3)*fresh(daysAgo(s[0][0],L)),s.length,(v>=25?'Ton cœur ralentit vite après l\'effort : un signe de bonne forme.':'Ton cœur ralentit lentement après l\'effort ; ça s\'améliore avec l\'endurance.')+(est?' Estimée par Arden à la fin de tes entraînements.':''))}}
 // pas : environ 1,2 an de moins par tranche de 1 000 pas au-dessus de 7 000, sans bénéfice en plus après 10 000
 {const s=series('st',30);if(s.length>=7){const v=avg(s.map(x=>x[1]));
  add('st','Pas par jour',r0(v),clamp(-(Math.min(v,10000)-7000)/1000*1.2,-3.6,6),Math.min(1,s.length/30)*fresh(daysAgo(s[0][0],L)),s.length,v>=8000?'Bien au-dessus du seuil où le bénéfice pour la santé est net.':'Chaque tranche de 1 000 pas en plus compte, même en partant de peu.')}}
 // activité : 150 min par semaine (OMS) = référence ; inactif ≈ +4 ans ; jusqu'à −2,5 ans au-delà de 300 min
 {const s=vals('ex',L,28,0);if(s.length>=14){const v=s.reduce((a,b)=>a+b,0)/4;
  add('ex','Activité par semaine',r0(v)+' min',v<150?4*(1-v/150):-Math.min(2.5,(v-150)/150*2),Math.min(1,s.length/28),s.length,v>=150?'Au-dessus des 150 min recommandées par l\'OMS.':'Sous les 150 min recommandées par l\'OMS : marche rapide comprise.')}}
 {const s=series('sl',30);if(s.length>=7){const v=avg(s.map(x=>x[1]));
  add('sl','Sommeil moyen',fmtSl(v),v<300?3:v<360?1.5:v<420?.5:v<=540?0:2.5,Math.min(1,s.length/20)*fresh(daysAgo(s[0][0],L)),s.length,v>=420&&v<=540?'Dans les 7 à 9 h recommandées.':v<420?'Sous les 7 h recommandées.':'Au-delà de 9 h de façon habituelle.')}}
 {const s=vals('sb',L,30,0);if(s.length>=10){const v=sdv(s);
  add('reg','Régularité du coucher','± '+r0(v)+' min',v<30?-.5:v<60?1:2.5,Math.min(1,s.length/20),s.length,v<30?'Des horaires réguliers : ton horloge interne te dit merci.':'Des horaires qui varient : se coucher à heure fixe aide autant que dormir plus.')}}
 // corps : tour de taille / taille d'abord (le meilleur repère), sinon masse grasse, sinon IMC
 {const hgt=num(S.set.height),ms=Object.keys(S.days).filter(d=>d<=L&&S.days[d].m&&num(S.days[d].m.taille)>0).sort(),bf=series('bf',180),W=weights(),wk=Object.keys(W).filter(d=>d<=L).sort();
  if(ms.length&&hgt>100){const d=ms[ms.length-1],r=num(S.days[d].m.taille)/hgt;add('body','Tour de taille / taille',f2(r),clamp((r-.5)*40,-2,8),fresh(daysAgo(d,L)),ms.length,r<.5?'Sous 0,5 : peu de graisse autour du ventre.':'Au-dessus de 0,5 : c\'est la graisse du ventre qui pèse le plus sur la santé.')}
  else if(bf.length){const v=bf[0][1],r=sex==='f'?(age<40?[21,32,39]:age<60?[23,33,40]:[24,35,42]):(age<40?[8,19,25]:age<60?[11,21,28]:[13,24,30]);
   add('body','Masse grasse',fx(v)+' %',v<r[0]?1:v<=r[1]?0:clamp((v-r[1])/(r[2]-r[1])*3,0,6),fresh(daysAgo(bf[0][0],L))*.8,bf.length,v<=r[1]&&v>=r[0]?'Dans la plage saine pour ton âge.':'En dehors de la plage saine pour ton âge.')}
  else if(wk.length&&hgt>100){const d=wk[wk.length-1],bmi=wAvg(W,d)/(hgt/100)**2;
   add('body','IMC',fx(bmi),bmi<18.5?2:bmi<25?0:bmi<30?(bmi-25)*.4:clamp(2+(bmi-30)*.6,2,6),fresh(daysAgo(d,L))*.6,wk.length,'L\'IMC ignore les muscles : ton tour de taille serait plus juste.')}}
 const ws=it.reduce((a,x)=>a+x.w*x.q,0);
 for(const x of it)x.c=x.w*x.q*x.d/(ws+1);
 const delta=it.reduce((a,x)=>a+x.c,0),hasVo2=it.some(x=>x.k==='vo2'&&x.q>=.5);
 let conf=ws/FA_TOT;if(!hasVo2)conf=Math.min(conf,.55);
 const missing=Object.keys(FA_W).filter(k=>!it.some(x=>x.k===k&&x.q>=.5));
 return{age,sex,fa:Math.round(age+delta),delta,conf,spread:Math.round(1.5+(1-conf)*6),items:it.sort((a,b)=>Math.abs(b.c)-Math.abs(a.c)),missing,enough:ws>=1.5}}

/* Repères d'un aliment pour la portion choisie : ✓ ce qui va bien, ↓ ce qui tire vers le bas, → un conseil.
   Seuils pour 100 g : allégations du règlement européen (« source » / « riche en » protéines : 12 / 20 % des calories ;
   fibres : 3 / 6 g) et seuils « élevés » de l'étiquetage à feux (sucres 22,5 g, graisses saturées 5 g, sel 1,5 g).
   Jamais plus de trois puces, et jamais de jugement sur la personne. */
export const FH_WHY='Ces repères se lisent pour 100 g, avec les seuils de l\'étiquetage européen : « riche en protéines » quand elles apportent au moins 20 % des calories, « riche en fibres » à partir de 6 g ; « assez sucré » au-delà de 22,5 g de sucres, « assez salé » au-delà de 1,5 g de sel, « riche en graisses saturées » au-delà de 5 g. Un aliment n\'est ni bon ni mauvais en soi : c\'est l\'ensemble de la journée qui compte.';
export function foodHints(f,q,meal){const k=num(f.k),r=num(q)/100,ok=[],dn=[],go=[],v=x=>has(x)?num(x):null;
 const p=v(f.p),sg=v(f.sg),fi=v(f.fi),sa=v(f.sa),sf=v(f.sf),pe=k>0&&p!=null?p*4/k:null,main=meal==='Déjeuner'||meal==='Dîner';
 if(pe!=null&&pe>=.2&&p*r>=3)ok.push(`Riche en protéines : ${fx(p*r)} g dans ta portion`);
 else if(pe!=null&&pe>=.12&&p*r>=3)ok.push(`Source de protéines : ${fx(p*r)} g dans ta portion`);
 if(fi!=null&&fi>=6)ok.push('Riche en fibres : elles aident à tenir jusqu\'au prochain repas');
 else if(fi!=null&&fi>=3)ok.push('Source de fibres');
 if(sg!=null&&sg>22.5)dn.push(`Assez sucré : ${fx(sg*r)} g de sucres dans ta portion`);
 if(sa!=null&&sa>1.5)dn.push(`Assez salé : ${fx(sa*r)} g de sel dans ta portion`);
 if(sf!=null&&sf>5)dn.push(`Riche en graisses saturées : ${fx(sf*r)} g dans ta portion`);
 if(!ok.length&&!dn.length&&sg!=null&&sg<=5&&k>0&&k<=150)ok.push('Peu sucré');
 if(dn.length&&sg!=null&&sg>22.5)go.push('Avec des protéines ou des fibres à côté, il calera mieux et plus longtemps.');
 else if(trackProt()&&main&&pe!=null&&pe<.12&&k*r>=150)go.push('Ajoute une source de protéines (œuf, poisson, yaourt, légumineuses) pour tenir jusqu\'au prochain repas.');
 const out=[...ok.slice(0,1).map(t=>['ok',t]),...dn.slice(0,1).map(t=>['dn',t]),...go.map(t=>['go',t])];
 for(const t of [...dn.slice(1),...ok.slice(1)]){if(out.length>=3)break;out.push([dn.includes(t)?'dn':'ok',t])}
 const ord={ok:0,dn:1,go:2};return out.slice(0,3).sort((a,b)=>ord[a[0]]-ord[b[0]])}
