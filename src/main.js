/* Arden : logique de l'application (état, moteur d'interprétation, vues, import, événements). */
// Police : SF Pro (police système) sur les appareils Apple ; ailleurs Inter, intégrée à l'appli
// (aucun appel à un service de polices). Chargée seulement si SF Pro est absent.
import '@fontsource-variable/inter/opsz.css'; // graisse + taille optique (comme SF Pro Text / Display)
import {$,$$,esc,clone,iso,today,addD,dShort,dLong,dWk,num,has,fx,f2,r0,sg,clamp,nid,norm,plain,e1,sortDesc,setTxt,fmtSl,hhmm,hm,avg,sdv} from './utils.js';
import {BASE_EX,SPORTS,MEALS,WT,MG,SCALES,MEAS,ZC,ZN,IC,DEF} from './constants.js';
import {readHealth} from './health-import.js';
import {loadCiqual,loadProduits,searchFoods,searchOFF,forGrams,lookupOFF,validCode,startScanner,foodFam,thumbOf,pkGrams} from './foods.js';
import {demoHealthXML,demoManual,DEMO_PROFILE} from './demo.js';
import {hasHealthKit,authorizeHealth,readHealthKit,useHealthProvider,startLiveHealth,hasNotify,notifyAuthorize,notifySchedule,printNative,widgetUpdate,watchConfig,watchStatus} from './healthkit.js';
import {Capacitor} from '@capacitor/core';
import {kcalOf,sum,dayIt,S,J,getDay,hLast,hKeys,X,H,done,trackProt,trackMu,GOALS,bump,upsert,LS,pend} from './etat.js';
import {birthISO,dailyPts,monotony,loadOf,effortOf,needOf,sleepScore,recovery,base,vals,zb,nhrv,useRm,hvm,dayTrain,zones28,nutriCalc,tdeeEst,weights,bmrInfo,ageOf,wAvg,markers,hvLab,winAvg,monFmt,monitor,wakeAvg,stressLab,effTarget,recLab,calib,acwr,isStr,nhrvBase,fitAge,FA_W,sessWin,hrrLab,hrrVig,hrrHist,foodHints,FH_WHY} from './moteur.js';
import {GLSEL,GLOSS} from './glossaire.js';
import {buzz} from './haptique.js';
import {ICO,ico,icoCol,pill,stIco,icFor,sportIc,tagIc} from './icones.js';
import {uid,zleg,zbar,gauge,gaugeSVG,arcPath,GA0,GSPAN,drawFig,setFig} from './graphiques.js';

let mode='load',resumed=false,histN=6,sv,tt,startMode='mu',medFlt='Tout',psub='',sleepTrend='sl',sleepPer=30;
/* Appli iOS : Apple Santé est lu directement (HealthKit) au lieu d'un fichier d'export. */
let HKN=false,hkBusy=false;const IMP=(web,ios)=>HKN?ios:web;

/* ---------- mouvement : transitions entre écrans, chiffres qui défilent ---------- */
/* Les écrans glissent dans le sens du geste (jour suivant, précédent), se fondent d'un onglet à l'autre,
   et une jauge touchée s'agrandit jusqu'à sa page. Rien de tout cela avec « Réduire les animations ». */
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let zoomFrom=null;
let vtNow=null;
function vt(update,dir='tab'){const r=document.documentElement;
 if(vtNow){try{vtNow.skipTransition()}catch(e){/* déjà finie */}vtNow=null;update();zoomFrom=null;return}
 if(!document.startViewTransition||calm()||document.visibilityState!=='visible'){update();zoomFrom=null;return}
 r.dataset.vt=dir;const src=zoomFrom;zoomFrom=null;if(src)src.style.viewTransitionName='gz';
 const t=document.startViewTransition(()=>{if(src)src.style.viewTransitionName='';update();
  if(src){const big=$('.view:not([hidden]) .gauge.big svg');if(big)big.style.viewTransitionName='gz'}});
 vtNow=t;t.ready.catch(()=>{/* transition sautée : pas une erreur */});t.finished.catch(()=>{}).finally(()=>{if(vtNow===t)vtNow=null;if(r.dataset.vt===dir)r.dataset.vt='';$$('[style*="view-transition-name"]').forEach(e=>{if(e.id!=='tabs')e.style.viewTransitionName=''})})}
function goDay(n){if(n>0&&S.day>=today())return;pageTo(addD(S.day,n))}
/* Changer de jour comme on tourne une page : la page part du côté où l'on glisse (en gardant l'élan du doigt),
   le nouveau jour arrive de l'autre côté avec un ressort. Seulement transform et opacité : fluide sur iPhone. */
let paging=false;
function pageTo(t,{dx=0,v=0}={}){const w=$('#sc>.wrap');if(!t||t===S.day||t>today())return;const dir=t>S.day?1:-1,W=innerWidth;
 buzz();w.getAnimations().forEach(a=>a.cancel());w.style.transform='';w.style.opacity='';
 if(calm()||!w.animate){S.day=t;renderView(cur());return}
 paging=true;const end=-dir*W*.42,dur=clamp(Math.abs(end-dx)/Math.max(1,Math.abs(v)),90,200);
 const a=w.animate([{transform:`translate3d(${dx}px,0,0)`,opacity:1},{transform:`translate3d(${end}px,0,0)`,opacity:0}],{duration:dur,easing:'cubic-bezier(.3,0,.8,.4)',fill:'forwards'});
 a.finished.then(()=>{S.day=t;renderView(cur());
  w.animate([{transform:`translate3d(${dir*W*.3}px,0,0)`,opacity:0},{transform:'translate3d(0,0,0)',opacity:1}],{duration:460,easing:'cubic-bezier(.2,1,.3,1)'});a.cancel();paging=false}).catch(()=>{paging=false})}
/* Chiffres des jauges : ils défilent de 0 à leur valeur pendant que l'arc se remplit. */
function countUp(){if(calm())return;$$('.cnt:not([data-done])').forEach(el=>{el.dataset.done='1';const to=+el.dataset.to,t0=performance.now(),D=950;
 const f=t=>{const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);el.textContent=Math.round(to*e);if(k<1&&el.isConnected)requestAnimationFrame(f)};requestAnimationFrame(f)})}
new MutationObserver(()=>{if(document.querySelector('.cnt:not([data-done])'))requestAnimationFrame(countUp)}).observe(document.documentElement,{childList:true,subtree:true});

/* ---------- Dynamic Type ---------- */
/* Sur iPhone et iPad, la taille de texte choisie dans Réglages (Luminosité et affichage → Taille du texte,
   ou Accessibilité → Affichage et taille du texte → Police plus grande) est celle de la police système
   « -apple-system-body » : 17 pt par défaut. Toutes les tailles de texte de l'appli sont en rem : on règle
   la racine sur ce rapport (16 px × taille choisie / 17), relu à chaque retour sur l'appli. Ailleurs, c'est
   la taille de police du navigateur qui s'applique. ?dt=1.3 force un rapport (simulateur, tests). */
const isIOS=()=>Capacitor.getPlatform()==='ios'||/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function sysBody(){const p=document.createElement('span');p.style.cssText='font:-apple-system-body;position:absolute;visibility:hidden';p.textContent='x';document.body.appendChild(p);const px=parseFloat(getComputedStyle(p).fontSize);p.parentNode.removeChild(p);return px}
function dynType(){const r=document.documentElement,q=parseFloat(new URLSearchParams(location.search).get('dt'));let k=null;
 if(q>0)k=q;else if(isIOS()){const px=sysBody();if(px>0)k=px/17}
 if(k==null){r.style.fontSize='';r.dataset.dt='';return}
 k=clamp(k,.82,1.6);const fs=(16*k).toFixed(2)+'px';if(r.style.fontSize===fs)return;
 r.style.fontSize=fs;r.dataset.dt=k<.97?'sm':k>1.3?'xxl':k>1.1?'xl':'';
 setTimeout(()=>$$('.fig').forEach(f=>f._d&&drawFig(f)),50)}
dynType();addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')dynType()});

/* ---------- stockage ---------- */
function status(k){const m={load:'Chargement…',local:'Sauvegarde locale',err:'Problème de sauvegarde'};const e=$('#st');e.textContent=m[k];e.className='pill '+k}
function lsSave(){if(mode==='wiped')return;try{localStorage.setItem(LS,JSON.stringify({set:S.set,sessions:S.sessions,days:S.days,health:S.health,med:S.med,detail:S.detail}));if(mode!=='load')status('local')}catch(e){console.warn(e);status('err');toast('Stockage plein : supprime des données anciennes ou exporte une sauvegarde.')}}
function lsLoad(){try{const d=JSON.parse(localStorage.getItem(LS)||'null');if(!d)return;if(d.health&&d.health.d)S.health=d.health;if(d.detail&&d.detail.d)S.detail=d.detail;if(Array.isArray(d.med))S.med=d.med;S.set={...clone(DEF),...d.set};const ids=new Set((d.sessions||[]).map(s=>s.id));S.sessions=[...(d.sessions||[]),...S.sessions.filter(s=>!ids.has(s.id))];S.days={...(d.days||{}),...S.days}}catch(e){}}
let saveT=0;
const P=fn=>{if(mode==='load')pend.push(fn);else fn()};
/* Toutes les écritures passent par localStorage, regroupées sur une frame. */
const save=()=>P(()=>{if(saveT)return;saveT=requestAnimationFrame(()=>{saveT=0;lsSave();remSoon()})});
/* l'appli fermée ou rechargée juste après un toucher : l'écriture en attente part tout de suite */
const flushSave=()=>{if(saveT){cancelAnimationFrame(saveT);saveT=0;lsSave()}};addEventListener('pagehide',flushSave);addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushSave()});
const put={set:save,sess:save,delSess:save,med:save,delMed:save,health:save,detail:save,day:save};
for(const k in put){const f=put[k];put[k]=(...a)=>{bump();return f(...a)}}
function applyTrack(){const r=document.documentElement;for(const [g] of GOALS)r.classList.toggle('goal-'+g,S.set.goal===g);r.classList.toggle('no-mu',!trackMu());r.classList.toggle('no-prot',!trackProt())}

/* Ailleurs : l'état et les données (etat.js), les scores, le moniteur et le bilan (moteur.js),
   les graphiques SVG (graphiques.js), le mini-lexique (glossaire.js), les retours haptiques (haptique.js). */

/* ---------- la voix d'Arden : titre du jour, plan, ciel ---------- */
/* Dépense : minutes d'effort modéré (≈ 1,5 de charge cardiaque par minute, comme un footing en zone 2) pour entrer dans la zone */
function effGap(d,tg){if(!tg)return null;const need=-110*Math.log(1-tg[0]/100),dl=need-loadOf(d);return dl<=0?0:Math.max(10,Math.round(dl/1.5/5)*5)}
const fmtMin=m=>m>=90?'plus d\'1 h 30':m>=60?`${Math.floor(m/60)} h ${String(m%60).padStart(2,'0')}`:m+' min';
const effSub=(d,ef,tg)=>!tg?'charge du jour':ef!=null&&ef>tg[1]?'au-delà de ta zone':ef!=null&&ef>=tg[0]?'dans ta zone':d===today()?`vise ${tg[0]}–${tg[1]}`:`zone ${tg[0]}–${tg[1]}`;
/* ---------- rappels (appli iOS) : notifications locales, recalculées après chaque changement ----------
   Coucher (30 min avant l'heure conseillée), check-in du soir, pesée du lundi, dossier médical. Tout est éteint
   au départ ; le ton reste celui d'Arden : une invitation, jamais un reproche. */
let remT=0,remLast='';
/* widget de l'appli iOS : les trois jauges et le titre du jour, envoyés quand ils changent */
let wgT=0,wgLast='';
/* + le bilan calorique du moment (mangé − dépensé, même sans repas noté), dès que la dépense est connue (profil) ;
   arrondi à 10 kcal, avec l'heure du calcul. Le widget le recalcule ensuite seul toutes les 5 min, appli fermée :
   d'où ce qu'il lui faut (k : mangé, bd : métabolisme de base sur 24 h, ac : calories actives, ts : heure, dk : jour). */
function widgetSoon(){if(!hasHealthKit())return;clearTimeout(wgT);wgT=setTimeout(()=>{const d=today(),st=dayStory(d),rc=recovery(d),sl=sleepScore(d),ef=effortOf(d),x=burnOf(d),it=dayIt(d),
  b=x?Math.round((it.reduce((a,y)=>a+kcalOf(y),0)-x.total)/10)*10:undefined,n=new Date(),
  o={day:dLong(d),title:st.t,e:ef??undefined,r:rc?rc.s:undefined,s:sl?sl.s:undefined,b,bt:b==null?'':hm(n.getHours()*60+n.getMinutes()),
   dk:d,k:Math.round(it.reduce((a,y)=>a+kcalOf(y),0)),bd:x&&x.fr>0?Math.round(x.basal/x.fr):undefined,ac:x?Math.round(x.active):undefined,ts:Math.floor(n.getTime()/1000)},k=JSON.stringify({...o,bt:'',ts:0});if(k===wgLast)return;wgLast=k;widgetUpdate(o)},800)}
function remSoon(){clearTimeout(remT);remT=setTimeout(scheduleRem,1200)}
/* un emoji en tête de chaque notification, pour la reconnaître d'un coup d'œil sur l'écran verrouillé */
const MEDE={'Rendez-vous':'🩺','Vaccin':'💉','Analyse':'🧪','Blessure':'🩹','Note':'📋'};
const medEmo=m=>/dent/i.test(m.title)?'🦷':/ophtalm|lunette|\byeux\b/i.test(m.title)?'👓':/sang|sanguin/i.test(m.title)?'🩸':MEDE[m.type]||'🩺';
function remPlan(){const R=S.set.rem||{},out=[],now=Date.now(),t=today();
 const at=(d,min)=>new Date(d+'T00:00').getTime()/1000+min*60,add=(id,d,min,title,body)=>{const a=at(d,min);if(a*1000>now+60e3)out.push({id,at:a,title,body})};
 if(R.bed){const b=bedOf(t);if(b){const bm=((b.bed+720)%1440+1440)%1440,m=bm-30;
  /* coucher après minuit : le rappel tombe le lendemain (0 h – 12 h), sinon le soir même */
  for(let i=0;i<7;i++){const d=addD(t,i);add('bed-'+d,m>=0&&m<720?addD(d,1):d,(m+1440)%1440,'🌙 Au lit dans 30 min',`Vers ${hhmm(b.bed)}, pour ${fmtSl(b.need)} de sommeil et un réveil à ${hhmm(b.wake)}. Lumière douce, écrans de côté.`)}}}
 if(R.ci){const j=J(t),dn=!!(j.mood||j.energy||j.stress||j.sore);for(let i=dn?1:0;i<7;i++)add('ci-'+addD(t,i),addD(t,i),1230,'🙂 Ton check-in du soir','Humeur, vitalité, stress : 20 secondes, et Arden les croise avec ton sommeil.')}
 if(R.bw)for(let i=0;i<14;i++){const d=addD(t,i);if(new Date(d+'T12:00').getDay()===1&&!(i===0&&has(S.days[d]&&S.days[d].bw)))add('bw-'+d,d,450,'⚖️ Pesée du lundi','À jeun, avant le petit-déjeuner : le chiffre le plus comparable d\'une semaine à l\'autre.')}
 if(R.med)for(const m of S.med){const lieu=m.who?' · '+m.who:'';
  if(m.date>=t)add('med-'+m.id,addD(m.date,-1),1080,medEmo(m)+' Demain : '+m.title,(m.type==='Rendez-vous'?'Rendez-vous':m.type)+lieu+(m.note?'. '+m.note:''));
  if(m.next&&m.next>=t){const d7=addD(m.next,-7);if(d7>t)add('nx7-'+m.id,d7,600,medEmo(m)+' Dans 7 jours : '+m.title,`Rappel ${m.type.toLowerCase()} prévu le ${dLong(m.next)}${lieu}.`);else add('nx-'+m.id,addD(m.next,-1),1080,medEmo(m)+' Demain : '+m.title,`Rappel ${m.type.toLowerCase()}${lieu}.`)}}
 return out.sort((a,b)=>a.at-b.at).slice(0,60)}
/* entraînement en cours détecté par l'iPhone, appli fermée (WorkoutWatcher, en natif) : allumé par défaut ;
   on lui dit si une séance Arden tourne déjà, et jusqu'où « Pas maintenant » a été touché */
let wcLast='';
async function liveCfg(){if(!hasNotify())return;const on=(S.set.rem||{}).live!==false,o={on,cur:!!(S.cur&&!S.cur.edit),no:num(S.set.wkLiveNo)},k=JSON.stringify(o);
 if(k!==wcLast){wcLast=k;watchConfig(o)}
 /* la notification a besoin de l'accord d'iOS : demandé une fois, quand Apple Santé est connecté */
 if(on&&!S.set.liveAsk&&S.health.src==='hk'&&!S.set.demo){S.set.liveAsk=1;put.set();try{await notifyAuthorize()}catch(e){/* refusé : rien de plus */}}}
async function scheduleRem(){if(!hasNotify())return;liveCfg();const R=S.set.rem||{};if(!['bed','ci','bw','med'].some(k=>R[k])&&!remLast)return;
 const items=remPlan(),key=JSON.stringify(items);if(key===remLast)return;remLast=key;try{await notifySchedule(items)}catch(e){console.warn('rappels',e)}}
function bedOf(d){const nd=needOf(addD(d,1)),wa=wakeAvg(d);return wa==null?null:{need:nd.need,wake:wa,bed:wa-nd.need-15}}
/* minutes avant l'heure de coucher conseillée (heure « relative » des données : minuit = 720) */
function bedIn(d){const b=bedOf(d);if(!b||d!==today())return null;const n=new Date(),now=n.getHours()*60+n.getMinutes(),bed=((b.bed+720)%1440+1440)%1440;let m=bed-now;if(m<-240)m+=1440;return m}
/* Le titre du jour : une conclusion en quelques mots, puis une phrase qui dit quoi faire. */
function dayStory(d){const h=H(d),rc=recovery(d),sl=sleepScore(d),ef=effortOf(d),tg=effTarget(rc&&rc.s),isT=d===today(),warn=monitor(d).filter(x=>x.warn),bi=bedIn(d);
 /* k : la jauge dont parle déjà la phrase (sa ligne disparaît du plan, pour ne pas le dire deux fois) */
 const S1=(t,l,tone,k)=>({t,l,tone,k});
 if(!hKeys().length)return S1(isT?'Ta journée commence ici':'Pas de mesure ce jour',S.set.nowatch?'Note tes repas, ton poids, tes séances et ton humeur : Arden en tire ta journée et ta semaine.':IMP('Note ton check-in, tes séances et tes repas. Importe Apple Santé pour que je calcule aussi ta dépense, ton énergie et ton sommeil.','Note ton check-in, tes séances et tes repas. Connecte Apple Santé pour que je calcule aussi ta dépense, ton énergie et ton sommeil.'),'none');
 if(!rc&&!sl){const cb=calib(d);return cb<7&&cb>0?S1('Arden apprend à te connaître',`Encore ${7-cb} nuit${7-cb>1?'s':''} pour établir ta normale ; ton énergie s'affichera ensuite chaque matin.`,'none'):S1(isT?'En attente de ta nuit':'Pas de nuit ce jour',isT?IMP('Réimporte ton export Apple Santé pour obtenir tes scores du jour.','Synchronise Apple Santé pour obtenir tes scores du jour.'):'Aucune mesure de sommeil ni de VFC pour cette date.','none')}
 if(warn.length>=2)return S1('Écoute ton corps',`Plusieurs signaux inhabituels cette nuit (${warn.map(x=>x.l.toLowerCase()).join(', ')}) : journée légère, hydrate-toi et surveille ton ressenti.`,'warn');
 if(bi!=null&&bi<=120&&new Date().getHours()>=18){const b=bedOf(d);return S1(bi<=10?'C\'est l\'heure':'Prépare ta nuit',bi<=10?`Pour tes ${fmtSl(b.need)} de sommeil, c'est maintenant : lumière douce, écrans de côté.`:`Au lit dans ${fmtSl(bi)} : commence à ralentir, lumière douce et écrans de côté.`,'eve','slp')}
 if(ef!=null&&tg&&ef>tg[1]+5)return S1('Grosse journée',`Dépense de ${ef}, au-delà de ce que ton énergie conseillait : mise sur un vrai repas et une nuit plus longue.`,'mid','eff');
 if(isT&&ef!=null&&tg&&ef>=tg[0])return S1('Mission accomplie',`Ta dépense (${ef}) est dans ta zone : la suite de la journée, c'est de la récupération.`,'go','eff');
 if(rc){const s=rc.s;
  if(s>=67)return sl&&sl.s>=75?S1(trackMu()?'Journée de force':'Grosse forme','Énergie haute et nuit réparatrice : c\'est le jour pour une séance exigeante.','go'):S1('Pleine énergie','Ton corps a bien récupéré malgré une nuit moyenne : fonce, puis couche-toi tôt.','go');
  if(s>=34)return sl&&sl.s<60?S1('Journée en douceur','Nuit un peu courte : garde une intensité modérée et offre-toi une meilleure nuit ce soir.','mid'):S1('Rythme de croisière','Tes indicateurs sont proches de ta normale : entraîne-toi normalement, sans viser ton maximum.','mid');
  return S1('Journée de récupération','Tes indicateurs sont sous ta normale : marche, mobilité ou repos, et une nuit plus longue ce soir.','low')}
 return sl.s>=80?S1('Belle nuit',`${fmtSl(h.sl)} de sommeil réparateur : ta journée part sur de bonnes bases.`,'go'):sl.s>=60?S1('Nuit correcte',`${fmtSl(h.sl)} de sommeil : une journée normale t'attend.`,'mid'):S1('Nuit courte',`${fmtSl(h.sl)} de sommeil seulement : vas-y doucement et vise une meilleure nuit.`,'low')}
/* Le plan du jour : trois ou quatre lignes, chacune une action concrète. */
const ARC='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.1 11.9A5.5 5.5 0 1 1 11.9 11.9"/><circle cx="11.9" cy="11.9" r="1.6"/></svg>';
function planItems(d){const out=[],P=(c,html)=>out.push([c,html]),h=H(d),D=S.days[d]||{},isT=d===today(),hr=new Date().getHours(),rc=recovery(d),ef=effortOf(d),tg=effTarget(rc&&rc.s);
 if(tg){if(ef!=null&&ef>tg[1])P('var(--eff)',`Dépense <b>${ef}</b>, au-delà de ta zone (${tg[0]}–${tg[1]}) : récupère ce soir.`);
  else if(ef!=null&&ef>=tg[0])P('var(--eff)',`Dépense <b>${ef}</b> : tu es dans ta zone (${tg[0]}–${tg[1]}).`);
  else if(isT&&hr>=20)P('var(--eff)',`Dépense de <b>${ef??0}</b> aujourd'hui : trop tard pour une séance, la récupération compte aussi.`);
  else if(isT){const g=effGap(d,tg);P('var(--eff)',`Bouge : vise une dépense de <b>${tg[0]}–${tg[1]}</b>, soit environ <b>${fmtMin(g)}</b> d'effort modéré (footing, vélo, marche rapide).`)}
  else P('var(--eff)',`Dépense de ${ef??0}, sous la zone conseillée (${tg[0]}–${tg[1]}).`)}
 if(rc&&!rc.partial){const low=rc.c.filter(x=>x[1]<45).map(x=>x[0].toLowerCase());if(low.length)P('var(--rec)',`Ce qui freine ton énergie : <b>${low.join(', ')}</b>.`)}
 if(isT||d===hLast()){const b=bedOf(d);if(b)P('var(--slp)',`Ce soir : <b>${fmtSl(b.need)}</b> de sommeil, au lit vers <b>${hhmm(b.bed)}</b>.`)}
 if(has(h.tp)){const tb=base('tp',d);if(tb!=null&&h.tp-tb>=0.5)P('var(--hrt)','<b>Température au poignet en hausse</b> : peut précéder une infection, ou venir de l\'alcool ou d\'une chambre chaude.')}
 if(num(h.stz)>=30)P('var(--str)','<b>Journée stressante</b> : quelques minutes de respiration lente aident ta FC à redescendre. <button type="button" class="pbtn" data-act="breath">Respirer 1 min</button>');
 if(isT&&hr>=13&&hr<21&&out.length<4&&trackProt()){const pr=sum(D.items||[],'p'),T=num(S.set.prot);if(T&&(D.items||[]).length&&pr<T*.5)P('var(--nut)',`Protéines : <b>${r0(pr)} g</b> sur ${r0(T)}, pense à en mettre au prochain repas.`)}
 if(!out.length){P('var(--mind)','Fais ton <b>check-in</b> : 20 secondes pour dire comment tu te sens.');P('var(--trn)','Note ta prochaine <b>séance</b> ou ton prochain <b>repas</b>.')}
 if(S.set.goal==='sommeil')out.sort((a,b)=>(b[0]==='var(--slp)')-(a[0]==='var(--slp)'));
 return out.slice(0,4)}
/* le plan sans ce que la phrase du jour vient de dire */
const planFor=(d,st)=>planItems(d).filter(x=>!st.k||x[0]!==`var(--${st.k})`);
const planHTML=items=>items.map(([c,h,cl])=>`<li style="--c:${c}"${cl?` class="${cl}"`:''}>${ARC}<span>${h}</span></li>`).join('');
/* Action principale du moment, puis les autres en capsules grises. */
/* temps écoulé d'une séance en cours : les éléments [data-since] avancent tout seuls (sans redessiner la page) */
const sinceTxt=t=>{const m=Math.max(0,Math.floor((Date.now()-(t||Date.now()))/6e4));return m<1?'à l\'instant':m<60?m+' min':`${Math.floor(m/60)} h ${String(m%60).padStart(2,'0')}`};
setInterval(()=>{for(const e of document.querySelectorAll('[data-since]')){const t=sinceTxt(+e.dataset.since);if(e.textContent!==t)e.textContent=t}},15000);
function heroActs(d){if(d!==today())return'';const j=J(d),ci=!!(j.mood||j.energy||j.stress||j.sore),T=dayTrain(d),act=T.mu.length+T.sp.length+T.ap.length>0||!!S.cur,hr=new Date().getHours();
 const A={ci:['ciopen','','Faire mon check-in','Check-in'],mu:['msopen',`data-m="${trackMu()?'mu':'sp'}"`,S.cur?(S.cur.edit?'Finir de compléter ma séance':`<span class="beat" aria-hidden="true"></span>Séance en cours · <span data-since="${S.cur.t||Date.now()}">${sinceTxt(S.cur.t)}</span>`):'Noter une séance','Séance'],food:['foodadd',`data-m="${mealNow()}"`,'Ajouter un repas','Repas']};
 /* une séance en cours passe avant tout : « ● Séance en cours · 26 min » (elle tourne, elle n'est pas en pause) */
 const first=S.cur?'mu':!ci?'ci':!act&&hr<21?'mu':'food',rest=['ci','mu','food'].filter(k=>k!==first&&!(k==='ci'&&ci)).slice(0,1);
 const b=(k,pri)=>{const [a,x,l,s]=A[k];return `<button type="button" class="btn${pri?' pri':' small'}" data-act="${a}" ${x}>${pri?l:s}</button>`};
 return b(first,true)+rest.map(k=>b(k,false)).join('')}
/* Ciel vivant : la lumière suit l'heure (aube, jour, crépuscule, nuit) et se teinte selon ton état. */
const TONE={go:'var(--rec)',mid:'var(--str)',low:'var(--trn)',warn:'var(--hrt)',eve:'var(--slp)',none:'var(--eff)'};
function skyFor(v,tone){const hr=new Date().getHours();
 if(v==='aujourdhui'){const [a,b]=hr>=5&&hr<10?['#ffb48c','#ffd9a6']:hr>=10&&hr<17?['#ffe1a1','#bfe7df']:hr>=17&&hr<21?['#f59c8e','#c4a7f3']:['#7183e6','#343d86'];return{a,b,c:TONE[tone]||TONE.none,o:1,night:hr>=21||hr<5}}
 const C={sommeil:'var(--slp)',recuperation:'var(--rec)',effort:'var(--eff)',tendances:'var(--trn)',nutrition:'var(--nut)'}[v];
 return C?{a:C,b:C,c:C,o:.55,night:v==='sommeil'}:{a:'transparent',b:'transparent',c:'transparent',o:0}}
/* Étoiles du ciel de nuit : positions fixes (toujours le même ciel), scintillement décalé */
const STARS=Array.from({length:24},(_,i)=>{const r=n=>((Math.sin(i*12.9898+n*78.233)*43758.5453)%1+1)%1;return`<i style="left:${(r(1)*100).toFixed(1)}%;top:${(4+r(2)*44).toFixed(1)}%;--s:${(1+r(3)*1.8).toFixed(1)}px;animation-delay:${(-r(4)*5).toFixed(2)}s;animation-duration:${(2.6+r(5)*3).toFixed(1)}s"></i>`}).join('');
function paintSky(el,k){if(el.id==='sky'){el.classList.toggle('night',!!k.night);if(k.night&&!el.firstChild)el.innerHTML=`<div class="stars">${STARS}</div>`}el.style.setProperty('--sk1',k.a);el.style.setProperty('--sk2',k.b);el.style.setProperty('--sk3',k.c);el.style.setProperty('--sko',k.o)}

/* ---------- vue commune : jour ---------- */
const VT={sommeil:'Sommeil',recuperation:'Énergie',effort:'Dépense',nutrition:'Nutrition'};
const DAYV=['aujourdhui','sommeil','recuperation','effort','nutrition'];
/* Nutrition et Tendances n'ont pas d'onglet sur iPhone : elles s'ouvrent depuis un onglet (Résumé, Plus…), qui reste allumé, et « ‹ » y ramène */
const SUBV=['nutrition','tendances'],TABV=['aujourdhui','effort','recuperation','sommeil','plus'],TABN={aujourdhui:'Résumé',effort:'Dépense',recuperation:'Énergie',sommeil:'Sommeil',plus:'Plus'};let subFrom='plus';
/* Phrase de conclusion de chaque section, sous le grand titre : ce qu'il faut retenir avant les chiffres. */
const SLW={Durée:'un peu courte',Efficacité:'du temps éveillé au lit',Récupératrice:'peu de sommeil profond',Régularité:'un coucher irrégulier',Continuité:'plusieurs réveils'};
function sectionLede(v,d){const h=H(d);
 if(v==='sommeil'){const sl=sleepScore(d);if(!sl)return'';const w=sl.c.filter(c=>c[1]<60).sort((a,b)=>a[1]-b[1]).map(c=>SLW[c[0]]).filter(Boolean);const b=d===today()||d===hLast()?bedOf(d):null;
  return `${sl.s>=80?'Excellente nuit':sl.s>=60?'Nuit correcte':'Nuit insuffisante'} : ${fmtSl(h.sl)} de sommeil${w.length?`, avec ${w.slice(0,2).join(' et ')}`:sl.s>=80?', profonde et régulière':''}.${b?` Ce soir, au lit vers ${hhmm(b.bed)}.`:''}`}
 if(v==='recuperation'){const rc=recovery(d);if(!rc)return'';const [l]=recLab(rc.s),low=rc.c.filter(x=>x[1]<45).map(x=>x[0].toLowerCase());
  return `Énergie ${l.toLowerCase()} (${rc.s} %) : ${rc.s>=67?'ton corps a bien récupéré, tu peux pousser.':rc.s>=34?'proche de ta normale, entraîne-toi sans viser ton maximum.':'sous ta normale, privilégie le repos ou une activité légère.'}${low.length?` Ce qui freine : ${low.join(', ')}.`:''}`}
 if(v==='effort'){const rc=recovery(d),ef=effortOf(d),tg=effTarget(rc&&rc.s);if(ef==null&&!tg)return'';
  if(!tg)return `Dépense de ${ef} aujourd'hui.`;const e=ef??0;
  return e>tg[1]?`Dépense de ${e}, au-delà de la zone conseillée (${tg[0]}–${tg[1]}) : récupère ce soir.`:e>=tg[0]?`Dépense de ${e}, dans ta zone conseillée (${tg[0]}–${tg[1]}). Bien joué.`:d===today()?`Dépense de ${e} pour une zone de ${tg[0]}–${tg[1]} : encore environ ${fmtMin(effGap(d,tg))} d'effort modéré pour l'atteindre.`:`Dépense de ${e}, sous la zone conseillée (${tg[0]}–${tg[1]}).`}
 if(v==='nutrition'){const it=dayIt(d),K=it.reduce((a,x)=>a+kcalOf(x),0),KT=num(S.set.kcal),P=sum(it,'p'),T=num(S.set.prot);
  if(!it.length)return d===today()?'Rien de noté pour l\'instant : commence par ton dernier repas, même approximatif.':'Rien de noté ce jour-là.';
  if(d!==today())return `${r0(K)} kcal et ${r0(P)} g de protéines ce jour-là.`;
  return K>KT?`Objectif dépassé de ${r0(K-KT)} kcal : rien de grave, c'est la moyenne de la semaine qui compte.`:`Il te reste ${r0(KT-K)} kcal${P<T?` et ${r0(T-P)} g de protéines`:', protéines atteintes'}.`}
 return''}
let story=null;
function renderDayNav(){const d=S.day,v0=cur(),rel=d===today()?"Aujourd'hui":d===addD(today(),-1)?'Hier':'',dayv=DAYV.includes(v0);
 story=dayStory(d);
 if(VT[v0]){$('#dtitle').textContent=VT[v0];$('#dsub').textContent=rel||dLong(d)}
 else{$('#dtitle').textContent=story.t;$('#dsub').textContent=rel?`${rel} · ${dLong(d)}`:dLong(d)}
 $('#dlede').innerHTML=!dayv||v0==='aujourdhui'?'':esc(sectionLede(v0,d));
 $('[data-act=dnext]').disabled=d>=today();
 $('#appbar').hidden=!dayv;$('#abback').hidden=v0!=='nutrition';$('#abback').dataset.go=subFrom;$('#abback').setAttribute('aria-label','Retour à '+TABN[subFrom]);if(dayv){$('#abrel').textContent=rel||new Date(d+'T12:00').toLocaleDateString('fr-FR',{weekday:'long'});$('#abday').textContent=new Date(d+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  const L0=hLast(),age=L0?Math.round((new Date(today()+'T12:00')-new Date(L0+'T12:00'))/864e5):null;$('#abdot').className=age==null?'':age<=1?'ok':'old';
  /* le point de la capsule se lit aussi : à jour, en retard, ou pas encore de données */
  $('#absync').setAttribute('aria-label',age==null?IMP('Apple Santé : pas encore importé','Apple Santé : pas encore connecté'):age<=1?IMP('Apple Santé : données à jour','Apple Santé : à jour, toucher pour synchroniser'):`Apple Santé : dernières données il y a ${age} jours`);$('#absync').title=$('#absync').getAttribute('aria-label');
  $('.abdate').setAttribute('aria-expanded',String(!S.set.wkc));$('#wk').classList.toggle('cl',!!S.set.wkc)}
 document.documentElement.classList.toggle('dayv',dayv);$('#dback').hidden=v0!=='tendances';$('#dback').dataset.go=subFrom;$('#dback').textContent='‹ '+TABN[subFrom];$('#dback').setAttribute('aria-label','Retour à '+TABN[subFrom]);
 paintSky($('#sky'),skyFor(v0,story.tone));
 const L=hLast();
 $('#dn').hidden=!dayv;$('#wk').hidden=$('#dn').hidden;if(!$('#wk').hidden)renderWeek(v0);
 /* Nutrition se suffit à elle-même : ni écran « pas encore de données Apple », ni rappel de synchro */
 $('#dnote').innerHTML=!dayv||v0==='nutrition'?'':(!L?emptyHTML(v0):d>L?`<div class="notice">Données Apple jusqu'au ${dShort(L)}. ${IMP('Réimporte ton export','Synchronise Apple Santé')} pour mettre à jour, ou <button class="btn small" data-act="dlast">voir le ${dShort(L)}</button></div>`:'')
}

/* ---------- frise de la semaine : mini-barres par jour (trois sur le résumé, une sur chaque thème) ---------- */
function barsSVG(bars){const sz=34,n=bars.length,w=n>1?5.5:9,gap=n>1?3.5:0,x0=(sz-(n*w+(n-1)*gap))/2,top=3,H=28,id=uid('rw');
 return `<svg viewBox="0 0 ${sz} ${sz}" aria-hidden="true">${bars.map(([v,col],i)=>{const p=v==null?0:clamp(v/100,0,1),x=x0+i*(w+gap),h=p>0?Math.max(w,p*H):0,g=id+'g'+i;
  return `<rect x="${x}" y="${top}" width="${w}" height="${H}" rx="${w/2}" fill="${col}" fill-opacity=".16"/>${h?`<linearGradient id="${g}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:color-mix(in oklab, ${col} 82%, #000)"/><stop offset="1" style="stop-color:color-mix(in oklab, ${col} 70%, #fff)"/></linearGradient><rect x="${x}" y="${(top+H-h).toFixed(2)}" width="${w}" height="${h.toFixed(2)}" rx="${w/2}" fill="url(#${g})"/>`:''}`}).join('')}</svg>`}
/* Frise : un toucher long sur un jour montre ses chiffres dans une bulle, au-dessus du doigt ; relâcher la referme sans changer de jour */
{let lt=0,lp=false,x0=0,y0=0,hideT=0;const T=()=>$('#tip'),wk=$('#wk');
 const show=b=>{const t=T();t.dataset.own='wk';t.textContent=b.dataset.tip;t.hidden=false;const r=b.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight,W=document.documentElement.clientWidth;
  t.style.left=Math.max(8,Math.min(W-w-8,r.left+r.width/2-w/2))+scrollX+'px';t.style.top=r.top+scrollY-h-10+'px'};
 wk.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;const b=e.target.closest('.wd[data-tip]');if(!b)return;clearTimeout(lt);clearTimeout(hideT);lp=false;x0=e.clientX;y0=e.clientY;
  lt=setTimeout(()=>{lp=true;show(b);buzz('light')},420)});
 wk.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x0,e.clientY-y0)>10)clearTimeout(lt)});
 const end=()=>{clearTimeout(lt);if(lp)hideT=setTimeout(()=>{T().hidden=true;T().dataset.own=''},700)};
 wk.addEventListener('pointerup',end);wk.addEventListener('pointercancel',end);
 wk.addEventListener('contextmenu',e=>e.preventDefault());
 wk.addEventListener('click',e=>{if(lp){e.preventDefault();e.stopImmediatePropagation();lp=false}},true)}
function renderWeek(v){const d=S.day,t=today(),wd=(new Date(d+'T12:00').getDay()+6)%7,mon=addD(d,-wd),L='LMMJVSD';
 const val=(f,x)=>{try{const r=f(x);return r==null?null:typeof r==='object'?r.s:r}catch(e){return null}};
 $('#wk').innerHTML=[0,1,2,3,4,5,6].map(i=>{const x=addD(mon,i),fut=x>t;
  const rings=fut?[]:v==='sommeil'?[[val(sleepScore,x),'var(--slp)']]:v==='recuperation'?[[val(recovery,x),'var(--rec)']]:v==='effort'?[[val(effortOf,x),'var(--eff)']]:v==='nutrition'?[[(()=>{const c=dayIt(x).reduce((a,y)=>a+kcalOf(y),0);return c?Math.min(100,c/num(S.set.kcal)*100):null})(),'var(--nut)']]:[[val(effortOf,x),'var(--eff)'],[val(recovery,x),'var(--rec)'],[val(sleepScore,x),'var(--slp)']];
  const lab=fut?'':v==='sommeil'?['Sommeil']:v==='recuperation'?['Énergie']:v==='effort'?['Dépense']:v==='nutrition'?['Calories mangées']:['Dépense','Énergie','Sommeil'];
  const vals=fut?'':v==='nutrition'?(()=>{const c=dayIt(x).reduce((a,y)=>a+kcalOf(y),0);return `Calories mangées ${c?r0(c):'–'}`})():lab.map((l,j)=>{const r=rings[j]&&rings[j][0];return `${l} ${r==null?'–':r0(r)+(l==='Énergie'?' %':'')}`}).join(' · ');
  const tip=fut?'':`${dWk(x).replace(/^./,c=>c.toUpperCase())}\n${vals}`;
  return `<button type="button" class="wd${x===d?' on':''}${x===t?' tod':''}" data-act="dpick" data-d="${x}"${fut?' disabled':''}${tip?` data-tip="${esc(tip)}"`:''} aria-label="${esc(dLong(x)+(vals?' : '+vals:''))}"><span>${L[i]}</span>${fut?'<i class="ph"></i>':barsSVG(rings)}<b>${+x.slice(8)}</b></button>`}).join('')}

/* ---------- état d'attente quand il n'y a pas encore de données Apple Santé ---------- */
const EMPTY={
 aujourdhui:['var(--eff)','<path style="fill:none" d="M6.3 17.7A8 8 0 1 1 17.7 17.7"/><path style="fill:none" d="M9.2 14.8A4 4 0 1 1 14.8 14.8"/>','Ajoute tes données Santé','Chaque matin, Arden calcule ta dépense, ton énergie et ton sommeil à partir des mesures de ton Apple Watch, puis te dit quoi en faire.'],
 sommeil:['var(--slp)','<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>','Pas encore de nuits','Ton score de sommeil, tes phases et ton besoin de sommeil viennent des nuits enregistrées par ta montre.'],
 recuperation:['var(--rec)','<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>','Pas encore d\'énergie','L\'énergie compare chaque nuit ta VFC et ta FC au repos à ta propre normale. Il faut une semaine de nuits pour l\'établir.'],
 tendances:['var(--trn)','<path d="M4 4v16h16M8 15l4-4 3 3 5-6"/>','Pas encore de tendances','Ton bilan santé, ta semaine et ce que révèlent tes données apparaissent après quelques semaines de mesures. Tu peux déjà noter ton poids et tes mensurations.'],
 effort:['var(--eff)','<path d="M12 2.5c.8 3.8 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.2 2.4-6 .9 1.3 1.8 1.9 2.9 2.2-.3-2.5-.6-4.6.2-7.2z"/>','Pas encore de fréquence cardiaque','La dépense du jour, les zones cardiaques et la charge d\'entraînement viennent de ta FC. Tu peux déjà noter tes séances à la main.'],
};
/* sans montre : ces pages disent ce qui marche déjà (l'iPhone compte tes pas, tu notes tes séances), sans proposer la démo */
const EMPTY_NW={
 effort:['Tes séances, sans montre','Note tes séances ci-dessous : elles comptent dans ta semaine. L\'iPhone compte aussi tes pas : connecte Apple Santé pour voir ton activité ici, même sans Apple Watch.'],
 recuperation:['L\'énergie vient de la montre','Elle se calcule avec ta VFC et ta fréquence cardiaque pendant la nuit, que seule une montre mesure. En attendant, ton check-in du soir dit comment tu te sens.'],
 sommeil:['Ton sommeil, sans montre','L\'iPhone peut garder tes horaires de coucher (app Santé → Sommeil). Connecte Apple Santé pour les voir ici ; les phases et le score demandent une montre.'],
};
function emptyHTML(v){if(!EMPTY[v])return'';let [c,ic,t,p]=EMPTY[v];const nw=S.set.nowatch&&EMPTY_NW[v];if(nw)[t,p]=nw;
 /* sans montre : sur le Résumé, une seule ligne discrète au lieu de la grande carte « importe tes données » */
 if(v==='aujourdhui'&&S.set.nowatch)return `<button type="button" class="ritual-link watchl" data-act="watchyes">${ARC}<span>Tu as une Apple Watch ? ${HKN?'Connecte':'Importe'} Apple Santé</span><em>›</em></button>`;
 return `<div class="emptyv" style="--c:${c}"><i><svg viewBox="0 0 24 24">${ic}</svg></i><h3>${t}</h3><p>${p}</p><div class="row">${HKN?'<button type="button" class="btn pri" data-act="hkauth">Connecter Apple Santé</button>':'<button type="button" class="btn pri" data-act="psub" data-s="apple">Importer Apple Santé</button>'}${nw?'':'<button type="button" class="btn" data-act="demoTry">Essayer avec la démo</button>'}</div>${v==='aujourdhui'?'<button type="button" class="btn ghost nowl" data-act="nowatch">Pas de montre ? Commence par tes repas et ton poids</button>':''}</div>`}

/* ---------- calories brûlées : métabolisme de base + calories actives ---------- */
function burnOf(d){const h=H(d),b=bmrInfo(),t=today(),now=new Date(),fr=d===t?(now.getHours()*60+now.getMinutes())/1440:d>t?0:1;
 const basal=b.v?b.v*fr:has(h.bs)?num(h.bs):null,active=num(h.ac);
 if(basal==null&&!active)return null;return{basal:basal||0,active,total:(basal||0)+active,src:b.v?'calc':'apple',fr,b}}
function burnTile(d,tile){const x=burnOf(d),isT=d===today(),hm2=new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
 if(!x)return tile('var(--eff)','Calories brûlées','–',hKeys().length?'renseigne ton poids, ta taille et ton âge':'métabolisme de base + calories actives','','burn');
 const bar=`<div class="burnbar"><i style="flex:${Math.max(1,x.basal)}"></i><i class="ac" style="flex:${Math.max(0,x.active)}"></i></div><div class="burnlg"><span><i></i>${r0(x.basal)} kcal de base</span><span><i class="ac"></i>${r0(x.active)} kcal actives</span></div>`;
 return tile('var(--eff)','Calories brûlées',`${r0(x.total)}<small> kcal</small>`,isT?`depuis minuit, à ${hm2}`:'sur la journée',bar,'burn')}

/* le total avance au fil de la journée : rafraîchi chaque minute sur Aujourd'hui */
setInterval(()=>{if(cur()==='aujourdhui'&&S.day===today()&&!msKind&&document.visibilityState==='visible'&&!document.activeElement?.closest?.('input,textarea,select'))renderView('aujourdhui')},60000);

function upNextHTML(){const up=S.med.filter(m=>(m.date>=today()&&m.date<=addD(today(),14))||(m.next&&m.next>=today()&&m.next<=addD(today(),14)));
 return S.day===today()&&up.length?`<button type="button" class="upnext" data-act="psub" data-s="dossier"><i><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg></i><span>${up.map(m=>{const x=m.date>=today()?m.date:m.next,n=Math.round((new Date(x+'T12:00')-new Date(today()+'T12:00'))/864e5);return `<b>${esc(m.title)}</b> ${n===0?"aujourd'hui":n===1?'demain':'dans '+n+' jours'}`}).join('<br>')}</span><em>›</em></button>`:''}

/* ---------- Résumé façon appli : bilan, moniteur en tuiles, chronologie ---------- */
/* Bilan du jour : dépensé (base + actif) et mangé sur la même échelle, l'écart en grand. */
/* Résumé : la nutrition du jour en une carte. Ce qu'il reste à manger, les protéines, la dépense en regard,
   et le prochain repas à noter en un toucher (« Comme hier » quand c'est possible). */
function balHTML(d){const x=burnOf(d),it=dayIt(d),ate=it.reduce((a,y)=>a+kcalOf(y),0),goal=num(S.set.kcal),T=num(S.set.prot),Pr=sum(it,'p'),isT=d===today();
 if(!x&&!it.length&&!isT)return'';const burn=x?x.total:0,mx=Math.max(burn,ate,goal||0,1),W=v=>clamp(v/mx*100,0,100).toFixed(1)+'%',dl=Math.round(ate-burn),left=goal-ate;
 const big=!goal?r0(ate):ate&&left<0?'+'+r0(-left):r0(Math.max(0,left)),lab=!goal?'mangées':left<0?'au-dessus de ton objectif':isT?'à manger aujourd\'hui':'sous l\'objectif';
 const nx=isT?(()=>{const m0=MEALS.indexOf(mealNow());for(let k=m0;k<MEALS.length;k++){const m=MEALS[k];if(!it.some(y=>y.m===m))return m}return null})():null,ym=nx?dayIt(addD(d,-1)).filter(y=>y.m===nx):[];
 return `<div class="panel balc nutc"><button type="button" class="nuth" data-go="nutrition"><span class="nuk">${kcalArc(ate,goal)}</span><span class="balh"><b>${big}<small> kcal</small></b><span>${lab}</span></span></button>
 ${T&&trackProt()?`<button type="button" class="nupr" data-go="nutrition"><span>Protéines</span><i><b style="width:${clamp(Pr/T*100,0,100).toFixed(1)}%"></b></i><em><b>${r0(Pr)}</b> / ${r0(T)} g</em></button>`:''}
 <button type="button" class="balr" data-go="nutrition" style="--c:var(--nut)"><span class="bl"><i><svg viewBox="0 0 24 24"><path d="M4 11h16a8 8 0 0 1-16 0zM9 7c0-2 1.5-3 3-3s3 1 3 3"/></svg></i>Mangé</span><span class="bt"><i class="b1" style="width:${W(ate)}"></i>${goal?`<u style="left:${W(goal)}"></u>`:''}</span><em>${r0(ate)}</em></button>
 <button type="button" class="balr" data-act="metric" data-k="burn" style="--c:var(--eff)"><span class="bl"><i><svg viewBox="0 0 24 24"><path d="M12 2.5c.8 3.8 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.2 2.4-6 .9 1.3 1.8 1.9 2.9 2.2-.3-2.5-.6-4.6.2-7.2z"/></svg></i>Dépensé</span><span class="bt"><i class="b0" style="width:${W(x?x.basal:0)}"></i><i class="b1" style="width:${W(x?x.active:0)}"></i></span><em>${x?r0(burn):'–'}</em></button>
 ${x?`<p class="balf">${Math.abs(dl)<50?'Tu as mangé à peu près ce que tu as dépensé':`Tu as ${dl<0?'dépensé':'mangé'} <b>${r0(Math.abs(dl))} kcal</b> de plus que tu n'as ${dl<0?'mangé':'dépensé'}`}${isT?' pour l\'instant':''}.</p>`:'<button type="button" class="balf balp" data-act="psub" data-s="reglages">Renseigne ton profil pour voir ta dépense ›</button>'}
 ${nx?`<div class="nuq"><button type="button" class="btn small" data-act="foodadd" data-m="${esc(nx)}">+ ${nx}</button>${ym.length?`<button type="button" class="mchip" data-act="likey" data-m="${esc(nx)}"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg>Comme hier · ${r0(ym.reduce((a,y)=>a+kcalOf(y),0))} kcal</button>`:''}</div>`:''}</div>`}
/* Objectif « Mieux dormir » : la nuit passée en tête du Résumé (durée, score, phases, horaires) et le coucher de ce soir */
function nightHTML(d){const h=H(d);if(!h.sl)return'';const ss=sleepScore(d),tot=num(h.sd)+num(h.sc)+num(h.sr)+num(h.aw);
 const seg=(v,c,l)=>v?`<i style="flex:${v};--c:${c}" title="${l}"></i>`:'';
 return `<button type="button" class="panel nightc" data-go="sommeil"><span class="eyebrow">Ta nuit</span><b class="rt">${fmtSl(h.sl)}${ss?` · ${ss.s}/100`:''}</b>
  ${tot?`<span class="nstk">${seg(num(h.sd),'var(--deep)','Profond')}${seg(num(h.sc),'var(--core)','Léger')}${seg(num(h.sr),'var(--rem)','Paradoxal')}${seg(num(h.aw),'var(--awake)','Éveil')}</span><span class="nlg">Profond ${fmtSl(num(h.sd))} · léger ${fmtSl(num(h.sc))} · paradoxal ${fmtSl(num(h.sr))}</span>`:''}
  <span class="nl">${has(h.sb)?`Endormi à ${hhmm(h.sb)}, réveillé à ${hhmm(h.sw)}`:''}${has(h.wu)?` · ${h.wu} réveil${h.wu>1?'s':''}`:''}</span><span class="go">Voir ta nuit en détail ›</span></button>`}
/* Objectif « Perdre du poids » : le poids juste sous la nutrition, avec sa tendance et ce qu'il reste vers l'objectif */
function weightHTML(d){const W=weights(),wk=Object.keys(W).filter(k=>k<=d).sort();
 if(!wk.length)return `<div class="panel wtc"><span class="eyebrow">Ton poids</span><p class="vd">Pèse-toi le matin, à jeun, pour voir ta courbe se dessiner.</p><button type="button" class="btn small" data-act="qa" data-q="bw">Noter mon poids</button></div>`;
 const now=wAvg(W,wk[wk.length-1]),old=wk.filter(k=>k<=addD(d,-28)),was=old.length?wAvg(W,old[old.length-1]):null,gw=num(S.set.goalw),dv=was!=null?Math.round((now-was)*10)/10:null;
 return `<button type="button" class="panel wtc" data-act="gopoids"><span class="eyebrow">Ton poids</span><b class="rt">${fx(now)} kg</b><span class="nl">moyenne des 7 derniers jours${dv!=null?` · ${dv===0?'stable':sg(dv)+' kg'} en 4 semaines`:''}</span>${gw?`<span class="nl">${Math.abs(now-gw)<0.3?'Objectif atteint : '+fx(gw)+' kg':`Objectif ${fx(gw)} kg : encore ${fx(Math.abs(now-gw))} kg`}</span>`:''}<span class="go">Voir la courbe ›</span></button>`}
/* Résumé : la semaine en cours, qui mène à Tendances */
function weekCardHTML(d){if(d!==today()||!hKeys().length)return'';const w=weekRecap(today());if(!w)return'';
 return `<button type="button" class="panel wkcard" data-go="tendances"><span class="eyebrow">Tes 7 derniers jours</span><b>${esc(w.title)}</b><span class="wkl">${esc(w.line)}</span><span class="go">Voir tes tendances ›</span></button>`}
/* Mini-arc d'Arden pour une mesure : piste, plage normale en couleur, point-curseur sur la valeur. */
function miniArc(p,lo,hi,col){const r=13,c=18,P=t=>{const a=GA0+GSPAN*clamp(t,0,1);return [c+r*Math.cos(a),c+r*Math.sin(a)]},[x,y]=P(p);
 return `<svg class="ma" viewBox="0 0 36 36" aria-hidden="true"><path d="${arcPath(c,c,r,GA0,GA0+GSPAN)}" class="mat"/><path d="${arcPath(c,c,r,GA0+GSPAN*clamp(lo,0,1),GA0+GSPAN*clamp(hi,0,1))}" class="man" style="stroke:${col}"/><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="3.6" class="mad" style="stroke:${col}"/></svg>`}
const VIT={rhr:['FC repos',ICO.heart[0],'metric'],hrv:['VFC',ICO.hrv[0],'metric'],rr:['Respiration',ICO.lungs[0],'metric'],o2:['SpO₂',ICO.drop[0],'metric'],tp:['Température',ICO.thermo[0],'metric'],nmin:['FC nocturne',ICO.pulse[0],'metric']};
const VST=x=>x.lab==='Dans ta normale'?['Normal','ok']:x.lab.startsWith('Plus haut')?['Plus haut','up']:x.lab.startsWith('Plus bas')?['Plus bas','dn']:[x.lab==='Inhabituel'?'Inhabituel':'Très inhabituel','warn'];
const VIC={ok:'<path d="M7.5 12.5l3 3 6-6.5"/>',up:'<path d="M12 17V7M7.5 11.5 12 7l4.5 4.5"/>',dn:'<path d="M12 7v10M7.5 12.5 12 17l4.5-4.5"/>',warn:'<path d="M12 7v6M12 16.6v.1"/>'};
/* Moniteur du Résumé : ce qui sort de ta normale en grande tuile, le reste en une rangée de pastilles cochées
   (tout va bien = une phrase et une rangée, pas cinq grandes tuiles sans rien à faire). */
function vitalsHTML(d){const h=H(d),mo=monitor(d),by=Object.fromEntries(mo.map(x=>[x.k,x])),out=[],okr=[];
 const cell=(k,lab,ic,val,unit,st,arc,tap)=>`<button type="button" class="vit" ${tap}><span class="vk"><svg viewBox="0 0 24 24">${ic}</svg>${lab}</span><span class="vv">${val}<small>${unit}</small></span>${st?`<span class="vs ${st[1]}"><svg viewBox="0 0 24 24">${VIC[st[1]]}</svg>${st[0]}</span>`:'<span class="vs na">pas de normale</span>'}${arc}</button>`;
 const chip=(lab,val,unit,st,tap)=>`<button type="button" class="vchip${st?'':' na'}" ${tap} aria-label="${esc(lab)} : ${esc(String(val).replace(/<[^>]*>/g,''))}${esc(unit)}, ${st?'dans ta normale':'pas encore de normale'}"><svg viewBox="0 0 24 24" aria-hidden="true">${st?VIC.ok:''}</svg>${lab} <b>${val}<small>${unit}</small></b></button>`;
 const put=(k,lab,ic,val,unit,st,arc,tap)=>{if(st&&st[1]!=='ok')out.push(cell(k,lab,ic,val,unit,st,arc,tap));else okr.push(chip(lab,val,unit,st,tap))};
 let n=0;for(const k of ['rhr','hrv','rr','o2','tp','nmin']){if(n>=5)break;const x=by[k],[lab,ic,how]=VIT[k];
  const raw=x?x.v:k==='hrv'?nhrv(d):k==='tp'?null:num(h[k])||null;if(raw==null)continue;n++;
  /* température au poignet : Apple mesure un écart, c'est lui qu'on montre (la valeur mesurée reste dans la page) */
  const val=k==='tp'?(x?sg(Math.round((raw-x.m)*10)/10):f2(raw)):k==='rr'||k==='o2'?fx(raw):r0(raw),unit=k==='tp'?' °C':k==='rr'?' /min':k==='o2'?' %':' '+(x?x.u:k==='hrv'?'ms':'bpm');
  const arc=x?miniArc((x.v-(x.m-3*x.sd))/(6*x.sd),.25,.75,x.col):'';
  put(k,lab,ic,val,unit,x&&VST(x),arc,how?`data-act="metric" data-k="${k}"`:'data-go="recuperation"')}
 if(has(h.stz)){const st=num(h.stz),sv=st<20?['Faible','ok']:st<35?['Élevé','up']:['Très élevé','warn'];
  put('stz','Stress',ICO.stress[0],r0(st),' /100',sv,miniArc(st/60,0,20/60,st<20?'var(--rec)':st<35?'var(--str)':'var(--bad)'),'data-act="metric" data-k="stz"')}
 if(!out.length&&!okr.length)return'';
 const bad=mo.filter(x=>x.warn);
 return `<p class="vd vitd">${!mo.length?'Encore quelques nuits pour établir ta normale.':bad.length?`${bad.length} ${bad.length>1?'signaux inhabituels':'signal inhabituel'} cette nuit : ${bad.map(x=>(VIT[x.k]||[x.l])[0].toLowerCase()).join(', ')}.`:out.length?'Rien d\'inquiétant, mais une mesure s\'écarte de ta normale.':'Tout est dans ta normale cette nuit.'}</p>${out.join('')}${okr.length?`<div class="vrow">${okr.join('')}</div>`:''}`}
/* Chronologie : ce qui s'est passé dans la journée, du plus récent au plus ancien. */
const MEALT={'Petit-déjeuner':480,'Déjeuner':750,'Collation':990,'Dîner':1200};
const MEALI={'Petit-déjeuner':'<path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M9 4c-.6 1 .6 2 0 3M12.5 4c-.6 1 .6 2 0 3"/>','Collation':'<path d="M12 7c-3-2.5-7-.5-7 4 0 4 3 9 5 9 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-5 5-9 0-4.5-4-6.5-7-4zM12 7c0-2 1-3.5 3-4"/>'};
function chronoHTML(d){const h=H(d),T=dayTrain(d),D=S.days[d]||{},it=D.items||[],E=[],j=J(d);
 const ev=(t,lab,c,ic,ti,meta,attr,extra='')=>E.push({t,html:`<button type="button" class="ev" style="--c:${c}" ${attr}><i class="evi"><svg viewBox="0 0 24 24">${ic}</svg></i><span class="evb"><small>${lab}</small><b>${ti}</b>${meta?`<span class="evm">${meta}</span>`:''}${extra}</span><em aria-hidden="true">›</em></button>`});
 const tr=w=>w&&w.tr?`<span><b style="color:var(--eff)">${r0(100*(1-Math.exp(-w.tr/110)))}</b> dépense</span>`:'';
 if(has(h.sw)&&h.sl)ev(h.sw+720,`${has(h.sb)?hhmm(h.sb)+' – ':''}${hhmm(h.sw)}`,'var(--slp)','<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>','Nuit',`<span>${fmtSl(h.sl)}</span>${sleepScore(d)?`<span><b style="color:var(--slp)">${sleepScore(d).s}</b> sommeil</span>`:''}`,'data-go="sommeil"');
 for(const x of D.br||[]){const m=/^(\d+):(\d+)/.exec(x.at||'');ev(m?+m[1]*60+ +m[2]:600,x.at||'Respiration','var(--rec)','<path d="M6.3 17.7A8 8 0 1 1 17.7 17.7"/><path d="M9.2 14.8A4 4 0 1 1 14.8 14.8"/>','Respiration guidée',`<span>${x.min} min</span>`,'data-act="breath"')}
 for(const w of T.ap)ev(has(w.st)?w.st:900,has(w.st)?hm(w.st):'Montre',isStr(w)?'var(--trn)':'var(--eff)',isStr(w)?IC.lift:IC.run,esc(WT[w.ty]||w.ty),`<span>${esc(w.min)} min</span>${w.km?`<span>${fx(w.km)} km</span>`:''}${w.hr?`<span>${esc(w.hr)} bpm</span>`:''}${tr(w)}`,'data-go="effort"',zbar(w.z));
 for(const s of T.mu){const w=T.pair.get(s.id),vol=(s.ex||[]).reduce((a,x)=>a+x.sets.reduce((b,y)=>b+num(y.w)*num(y.r),0),0);
  ev(w&&has(w.st)?w.st:s.t?new Date(s.t).getHours()*60+new Date(s.t).getMinutes():1080,w&&has(w.st)?hm(w.st):'Séance','var(--trn)',IC.lift,esc(s.name),`<span>${(s.ex||[]).length} exercices</span>${vol?`<span>${fx(vol/1000)} t</span>`:''}${(w&&num(w.min))||s.dur?`<span>${esc((w&&num(w.min))||s.dur)} min</span>`:''}${w&&w.hr?`<span>${esc(w.hr)} bpm</span>`:''}${tr(w)}${w?'<span class="wlk">avec la montre</span>':''}`,'data-go="effort"',w?zbar(w.z):'')}
 for(const s of T.sp){const w=T.pair.get(s.id);
  ev(w&&has(w.st)?w.st:1020,w&&has(w.st)?hm(w.st):'Sport','var(--eff)',IC.run,esc(s.type),`<span>${esc(s.min)} min</span>${s.km?`<span>${fx(s.km)} km</span>`:''}${w&&w.hr?`<span>${esc(w.hr)} bpm</span>`:''}${tr(w)}${w?'<span class="wlk">avec la montre</span>':''}`,'data-go="effort"',w?zbar(w.z):'')}
 const meals={};for(const x of it)(meals[x.m||'Repas']=meals[x.m||'Repas']||[]).push(x);
 for(const [m,L] of Object.entries(meals)){const k=L.reduce((a,x)=>a+kcalOf(x),0),p=L.reduce((a,x)=>a+num(x.p),0);
  const t0=L.map(x=>num(x.t)).filter(Boolean).sort()[0],tm=t0?new Date(t0).getHours()*60+new Date(t0).getMinutes():null;
  ev(tm??MEALT[m]??1100,tm!=null?`${hm(tm)} · ${esc(m)}`:esc(m),'var(--nut)',MEALI[m]||'<path d="M4 11h16a8 8 0 0 1-16 0zM9 7c0-2 1.5-3 3-3s3 1 3 3"/>',esc(L.length>2?L.slice(0,2).map(itemName).join(', ')+'…':L.map(itemName).join(', ')),`<span>${r0(k)} kcal</span><span>${r0(p)} g prot.</span>`,`data-act="foodadd" data-m="${esc(m)}"`)}
 if(j.mood||j.energy||j.stress||j.sore){const sc=['','Très bas','Bas','Moyen','Bien','Très bien'];ev(-1,'Ressenti','var(--mind)','<circle cx="12" cy="12" r="8.5"/><path d="M8.7 14s1.2 1.8 3.3 1.8 3.3-1.8 3.3-1.8M9.2 10h.01M14.8 10h.01"/>','Check-in',[j.mood&&`<span>humeur ${sc[j.mood]?.toLowerCase()||j.mood}</span>`,j.energy&&`<span>vitalité ${j.energy}/5</span>`].filter(Boolean).join(''),'data-act="ciopen"')}
 E.sort((a,b)=>b.t-a.t);
 $('#chrn').textContent=E.length?`${E.length} événement${E.length>1?'s':''}`:'';
 return E.length?E.map(e=>e.html).join(''):`<div class="evempty"><p>Rien de noté pour l'instant.</p><button type="button" class="btn small" data-act="sheet">Noter quelque chose</button></div>`}

/* ---------- aujourd'hui ---------- */
const waterLv={};
/* ---------- Résumé personnalisable : sections affichées ou masquées, et leur ordre (sur iPhone) ----------
   Le haut (jauges, plan du jour) et les cartes de circonstance (rituel, séance de la montre) restent en tête. */
const HOME=[['nightc','Ta nuit',()=>[$('#nightc')],()=>S.set.goal==='sommeil'],['upn','Rendez-vous',()=>[$('#upn')]],
 ['vit','Moniteur de santé',()=>[$('#sh-vit'),$('#vitals')]],['nut','Nutrition',()=>[$('#sh-bal'),$('#bal'),$('#tiles')]],
 ['wtc','Ton poids',()=>[$('#wtc')],()=>S.set.goal==='poids'],['wkc','Tes 7 derniers jours',()=>[$('#wkc')]],
 ['day','Ta journée',()=>{const p=$('#v-aujourdhui>.dayp');return[p.previousElementSibling,p]}],['chr','Chronologie',()=>[$('#sh-chr'),$('#chrono')]],['ci','Check-in',()=>[$('#checkin')]]];
const HIC={nightc:'moon',upn:'calendar',vit:'cross',nut:'plate',wtc:'scale',wkc:'trend',day:'sun',chr:'clock',ci:'smile'};
const homeSet=()=>S.set.home||(S.set.home={o:[],h:{}});
function homeOrder(){const o=(S.set.home||{}).o||[],ks=HOME.map(x=>x[0]);return [...o.filter(k=>ks.includes(k)),...ks.filter(k=>!o.includes(k))].map(k=>HOME.find(x=>x[0]===k))}
function applyHome(){const hd=(S.set.home||{}).h||{};homeOrder().forEach(([k,,els],i)=>els().forEach((e,j)=>{if(!e)return;e.style.setProperty('--o',10+i*10+j);e.classList.toggle('hh',!!hd[k])}))}
function renderHome(){const hd=homeSet().h,L=homeOrder().filter(x=>!x[3]||x[3]());
 $('#homeed').innerHTML=`<p class="vd">Choisis ce qui s'affiche sur ton Résumé. Pour changer l'ordre, fais glisser une section par sa poignée. Les jauges et ton plan du jour restent toujours en haut.</p>
  <div class="panel homel">${L.map(([k,l])=>`<div class="hmrow${hd[k]?' off':''}" data-k="${k}">${pill(HIC[k])}<span class="hl">${l}</span><label class="chk"><input type="checkbox" data-hk="${k}" aria-label="Afficher ${l}"${hd[k]?'':' checked'}></label><button type="button" class="hgrip" data-k="${k}" aria-label="Déplacer ${l} (flèches haut et bas)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg></button></div>`).join('')}</div>
  <button type="button" class="btn small homerst" data-act="homereset">Revenir à l'ordre d'origine</button>`}
/* nouvel ordre des sections visibles : les sections propres à un autre objectif gardent leur place */
function homeSave(vis){const all=homeOrder().map(x=>x[0]),shown=homeOrder().filter(x=>!x[3]||x[3]()).map(x=>x[0]);let i=0;
 homeSet().o=all.map(k=>shown.includes(k)?vis[i++]:k);put.set();applyHome()}
/* glisser-déposer par la poignée, comme les listes d'iOS : la ligne suit le doigt, les autres s'écartent */
{let dr=null;const ed=$('#homeed');
 ed.addEventListener('pointerdown',e=>{const g=e.target.closest('.hgrip');if(!g||e.button>0)return;e.preventDefault();
  const row=g.closest('.hmrow'),rows=[...ed.querySelectorAll('.hmrow')],from=rows.indexOf(row),h=row.offsetHeight;
  dr={row,rows,from,to:from,h,y0:e.clientY,id:e.pointerId};g.setPointerCapture(e.pointerId);row.classList.add('drag');ed.classList.add('dragging');buzz('light')});
 ed.addEventListener('pointermove',e=>{if(!dr||e.pointerId!==dr.id)return;const {row,rows,from,h}=dr,dy=clamp(e.clientY-dr.y0,-from*h-h/2,(rows.length-1-from)*h+h/2);
  row.style.transform=`translateY(${dy}px)`;const to=clamp(from+Math.round(dy/h),0,rows.length-1);
  if(to!==dr.to){dr.to=to;buzz('light');rows.forEach((r,i)=>{if(r!==row)r.style.transform=i>from&&i<=to?`translateY(${-h}px)`:i<from&&i>=to?`translateY(${h}px)`:''})}});
 const end=e=>{if(!dr||e.pointerId!==dr.id)return;const {rows,from,to}=dr;dr=null;ed.classList.remove('dragging');
  const ks=rows.map(r=>r.dataset.k);if(to!==from){const [k]=ks.splice(from,1);ks.splice(to,0,k);homeSave(ks)}renderHome()};
 ed.addEventListener('pointerup',end);ed.addEventListener('pointercancel',end);
 /* au clavier (et VoiceOver) : flèches haut et bas sur la poignée */
 ed.addEventListener('keydown',e=>{const g=e.target.closest('.hgrip');if(!g||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();
  const ks=[...ed.querySelectorAll('.hmrow')].map(r=>r.dataset.k),i=ks.indexOf(g.dataset.k),j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=ks.length)return;
  [ks[i],ks[j]]=[ks[j],ks[i]];homeSave(ks);renderHome();$(`#homeed .hgrip[data-k="${g.dataset.k}"]`).focus()})}
$('#homeed').addEventListener('change',ev=>{const k=ev.target.dataset.hk;if(!k)return;const h=homeSet().h;if(ev.target.checked)delete h[k];else h[k]=1;buzz('light');put.set();applyHome();renderHome()});
function renderToday(){const d=S.day,h=H(d),D=S.days[d]||{},it=D.items||[],T=dayTrain(d),set=S.set;
 const rc=recovery(d),sl=sleepScore(d),ef=effortOf(d),tg=effTarget(rc&&rc.s);
 $('#g3').innerHTML=gauge(tg&&ef==null?0:ef,'var(--eff)','Dépense',effSub(d,ef,tg),'effort','/100',false,tg)+gauge(rc&&rc.s,'var(--rec)','Énergie',rc?recLab(rc.s)[0]:(calib(d)<7&&hKeys().length?`calibrage ${calib(d)}/7 nuits`:'en attente de données'),'recuperation')+gauge(sl&&sl.s,'var(--slp)','Sommeil',h.sl?fmtSl(h.sl):'pas de nuit','sommeil','/100');
 {const st=dayStory(d);if(d===today())widgetSoon();$('#plan').innerHTML=planHTML([[TONE[st.tone]||'var(--rec)',esc(st.l),'pday'],...planFor(d,st).slice(0,3)])}$('#heroact').innerHTML=heroActs(d);
 $('#ritual').innerHTML=ritualHTML(d);
 if(d===today()&&tg&&ef!=null&&ef>=tg[0]&&ef<=tg[1]&&S.set.zoneDay!==d&&hKeys().length){S.set.zoneDay=d;put.set();/* pendant le briefing, pas de deuxième fenêtre : le titre du jour le dit déjà */if(!briefDue())setTimeout(()=>{if($('#brief').hidden)celebrate('Dans ta zone',`Dépense de ${ef} : l'objectif du jour est atteint.`)},600)}
 const st=num(h.stz),wat=num(D.w)||num(h.wa),vb=nhrvBase(d);
 /* Une tuile qui contient ses propres boutons (+25 cl…) n'est pas elle-même un bouton pour VoiceOver : c'est son titre qui ouvre le détail. */
 const tile=(c,k,v,s,extra='',mk='')=>{const nest=/<button/.test(extra),a=mk?` role="button" tabindex="0" aria-label="${esc(k)} : voir le détail"`:'';return `<div class="tile${mk?' tap':''}${mk==='burn'?' wide':''}" style="--c:${c}"${mk?` data-act="metric" data-k="${mk}"`:''}${nest?'':a}><span class="k"${nest?a:''}><i></i>${k}</span><span class="v">${v}</span><span class="s">${s}</span>${extra}</div>`};
 $('#tiles').innerHTML=[
  burnTile(d,tile),
  tile('var(--eff)','Pas',h.st?`${r0(h.st)}<small> pas</small>`:'–',[h.ex?h.ex+' min d\'exercice':'',h.km?fx(h.km)+' km':''].filter(Boolean).join(' · ')||(h.ac?r0(h.ac)+' kcal actives':''),'','st'),
  tile('var(--hrt)','FC au repos',h.rhr?`${h.rhr}<small> bpm</small>`:'–',h.nmin?`min. nocturne ${h.nmin} bpm`:'','','rhr'),
  tile('var(--mind)','VFC nocturne',nhrv(d)?`${r0(nhrv(d))}<small> ms</small>`:'–',nhrv(d)&&vb?`normale ${r0(vb.m)} ms`:'pendant ton sommeil','','hrv'),
  tile('var(--str)','Stress estimé',has(h.stz)?`${st}<small> / 100</small>`:'–',has(h.stz)?stressLab(st):hKeys().length?(d===today()?'calculé au fil de la journée':'pas de mesure ce jour'):IMP('après import Apple','après synchro Apple Santé'),'','stz'),
  tile('var(--nut)','Nutrition',`${r0(it.reduce((a,x)=>a+kcalOf(x),0))}<small> kcal</small>`,trackProt()?`${r0(sum(it,'p'))} g de protéines sur ${r0(set.prot)}`:`${r0(sum(it,'p'))} g de protéines`,'','nut'),
  tile('var(--wat)','Hydratation',`${fx(wat/1000)}<small> / ${fx(num(set.water)/1000)} L</small>`,'',`<i class="wave" aria-hidden="true" style="--lv:${waterLv[d]??Math.min(100,wat/num(set.water)*100)}%"><svg viewBox="0 0 120 10" preserveAspectRatio="none"><path d="M0 5Q15 0 30 5T60 5T90 5T120 5V10H0z"/></svg></i><div class="row"><button class="btn small" data-act="water" data-v="250">+25 cl</button><button class="btn small" data-act="water" data-v="500">+50 cl</button></div>`,'wat')
 ].join('');
 {const lv=Math.min(100,wat/num(set.water)*100),w=$('#tiles .wave');if(w&&waterLv[d]!==lv){requestAnimationFrame(()=>requestAnimationFrame(()=>{w.style.setProperty('--lv',lv+'%')}))}waterLv[d]=lv}
 const x=X(d);const sleep=[];if(has(h.sw))sleep.push([0,(h.sw+720)%1440]);const hn=H(addD(d,1));if(has(hn.sb)){const m=(hn.sb+720)%1440;if(m>600)sleep.push([m,1440])}
 const wk=(h.wk||[]).filter(w=>has(w.st)).map(w=>[w.st,w.st+num(w.min)]);
 setFig('#fday',{type:'day',h:x&&x.h,sleep,wk,stress:x&&x.sh});
 /* la légende ne garde que ce qui est dessiné ce jour-là */
 {const lg=[...document.querySelectorAll('.dayp .lg>span')];if(lg.length>=4){lg[1].hidden=!(sleep&&sleep.length);lg[2].hidden=!(wk&&wk.length);lg[3].hidden=!(x&&(Array.isArray(x.sh)?x.sh.some(v=>v):x.sh))}}
 const hs=x&&x.h?x.h.filter(Boolean):[];$('#daysum').textContent=hs.length?`FC ${Math.min(...hs)}–${Math.max(...hs)} bpm${h.hr?' · moyenne '+r0(h.hr):''}`:'';
 $('#acts').innerHTML=actsHTML(d,T)||`<div class="emptyst"><p>Aucune activité ce jour</p><button type="button" class="btn small" data-act="msopen" data-m="mu">Noter une séance</button></div>`;
 const mo=monitor(d),bad=mo.filter(x=>x.warn);
 $('#monmini').innerHTML=mo.length?`<div class="mm" data-go="recuperation"><div><div class="eyebrow">Moniteur de santé</div><b style="font-size:1.0625rem">${bad.length?`${bad.length} ${bad.length>1?'signaux':'signal'} inhabituel${bad.length>1?'s':''} : ${bad.map(x=>x.l).join(', ')}`:'Tous tes signes vitaux sont dans ta normale'}</b></div><div class="dots" style="margin-left:auto">${mo.map(x=>`<i style="--c:${x.col}" data-tip="${esc(x.l+' : '+monFmt(x,x.v)+(x.k==='tp'?` (${f2(x.v)} °C mesurés)`:'')+'\n'+x.lab)}"></i>`).join('')}</div></div>`:'<div class="eyebrow">Moniteur de santé</div><p class="mute small" style="margin:4px 0 0">Il faut au moins 7 nuits importées pour établir ta normale.</p>';
 $('#upn').innerHTML=upNextHTML();$('#wkask').innerHTML=wkaskSlot(d);if(S.cur&&!S.cur.edit&&curWatchEnd())setTimeout(()=>{const w=curWatchEnd();if(w)watchFinish(w)},0);
 applyHome();$('#bal').innerHTML=balHTML(d);$('#nightc').innerHTML=S.set.goal==='sommeil'?nightHTML(d):'';$('#wtc').innerHTML=S.set.goal==='poids'?weightHTML(d):'';$('#wkc').innerHTML=$('#ritual .wkr')?'':weekCardHTML(d);$('#sh-bal').hidden=!$('#bal').innerHTML;$('#vitals').innerHTML=vitalsHTML(d);$('#sh-vit').hidden=!$('#vitals').innerHTML;
 $('#chrono').innerHTML=chronoHTML(d);
 renderCheckin()}
/* Repères des jours sur les courbes : étiquettes du check-in (alcool, malade…), séances, nuits courtes (night) */
function dayMarks(from,to,o={}){const M={},add=(d,k,t,g=t)=>(M[d]||(M[d]=[])).push({k,t,g});
 for(let d=from;d<=to;d=addD(d,1)){for(const tg of J(d).tags||[])add(d,tagIc(tg),tg);
  if(o.train!==false){const T=dayTrain(d);for(const x of T.mu)add(d,'dumbbell','Séance : '+(x.name||'musculation'),'Séance');for(const x of T.sp)add(d,sportIc('',x.type),x.type,'Séance');for(const w of T.ap)add(d,sportIc(w.ty),(WT[w.ty]||w.ty)+(w.min?' '+w.min+' min':''),'Séance')}
  if(o.night){const v=num(H(d).sl);if(v&&v<360)add(d,'moon','Nuit courte ('+fmtSl(v)+')','Nuit courte')}}
 return M}
/* Les explications en puces à icônes : ✓ ce qui va bien, ↓ ce qui tire vers le bas, ! à surveiller, → ce que je conseille ;
   le « pourquoi » reste derrière « Pourquoi ? ». items : [[état, html], …] avec état ok | mid | dn | warn | go */
function bul(items,why){return(items.length?`<ul class="pts">${items.map(([k,h])=>`<li class="${k}">${stIco(k)}<span>${h}</span></li>`).join('')}</ul>`:'')+(why?`<details class="why"><summary>Pourquoi ?</summary><p>${why}</p></details>`:'')}
function coach(d,rc,tg){const out=[];if(!rc||rc.partial)return out;const [l]=recLab(rc.s);
 out.push([rc.s>=67?'ok':rc.s>=34?'mid':'dn',`<b>Énergie ${l.toLowerCase()} (${rc.s} %)</b> : ${rc.s>=67?'tes indicateurs (VFC, FC de repos, sommeil) sont au niveau de ta normale ou au-dessus.':rc.s>=34?'tes indicateurs sont proches de ta normale.':'tes indicateurs sont sous ta normale.'}`]);
 const low=rc.c.filter(x=>x[1]<45).map(x=>x[0]);if(low.length)out.push(['dn',`Ce qui tire vers le bas : ${low.join(', ')}.`]);
 out.push(['go',(rc.s>=67?'Bon jour pour une séance exigeante.':rc.s>=34?'Entraîne-toi normalement, sans forcément viser ton maximum.':'Privilégie une activité légère ou le repos, et dors davantage ce soir.')+(tg?` Dépense conseillée : <b>${tg[0]} à ${tg[1]}</b>.`:'')]);
 return out}
function actsHTML(d,T){T=T||dayTrain(d);const L=[];
 for(const x of (S.days[d]||{}).br||[])L.push(`<div class="act" style="--c:var(--rec)"><div class="ic">${ARC}</div><div><div class="t">Respiration guidée</div><div class="m">${x.min} min · ${esc(x.at||'')}</div></div><div class="e"></div></div>`);
 for(const s of T.mu){const w=T.pair.get(s.id);L.push(`<div class="act" style="--c:var(--trn)"><div class="ic"><svg viewBox="0 0 24 24">${IC.lift}</svg></div><div><div class="t">${esc(s.name)}</div><div class="m">${(s.ex||[]).length} exercices · ${fx((s.ex||[]).reduce((a,x)=>a+x.sets.reduce((b,y)=>b+num(y.w)*num(y.r),0),0)/1000)} t${s.dur?' · '+esc(s.dur)+' min':''}${w&&w.hr?' · '+w.hr+' bpm moy.':''}${w&&w.kcal?' · '+w.kcal+' kcal':''}${w?' · <span class="wlk">avec la montre</span>':''}</div>${w?zbar(w.z)+zleg(w.z):''}</div><div class="e">${w&&w.tr?r0(100*(1-Math.exp(-w.tr/110))):''}<small>${w&&w.tr?'dépense':''}</small></div></div>`)}
 for(const s of T.sp){const w=T.pair.get(s.id);L.push(`<div class="act" style="--c:var(--eff)"><div class="ic"><svg viewBox="0 0 24 24">${ICO[sportIc('',s.type)][0]}</svg></div><div><div class="t">${esc(s.type)}</div><div class="m">${esc(s.min)} min${s.km?' · '+fx(s.km)+' km':''}${s.rpe?' · ressenti '+esc(s.rpe)+'/10':''}${w&&w.hr?' · '+w.hr+' bpm moy.':''}</div>${w?zbar(w.z)+zleg(w.z):''}</div><div class="e">${w&&w.tr?r0(100*(1-Math.exp(-w.tr/110))):''}<small>${w&&w.tr?'dépense':''}</small></div></div>`)}
 for(const w of T.ap)L.push(`<div class="act" style="--c:${isStr(w)?'var(--trn)':'var(--eff)'}"><div class="ic"><svg viewBox="0 0 24 24">${ICO[sportIc(w.ty)][0]}</svg></div><div><div class="t">${esc(WT[w.ty]||w.ty)} <span class="mute small">· montre${has(w.st)?' · '+hm(w.st):''}</span></div><div class="m">${esc(w.min)} min${w.km?' · '+fx(w.km)+' km':''}${w.kcal?' · '+esc(w.kcal)+' kcal':''}${w.hr?' · '+esc(w.hr)+' bpm moy.':''}${w.mx?' · max '+esc(w.mx):''}</div>${zbar(w.z)}${zleg(w.z)}</div><div class="e">${w.tr?r0(100*(1-Math.exp(-w.tr/110))):''}<small>${w.tr?'dépense':''}</small></div></div>`);
 return L.join('')}
const SCC={mood:'var(--mind)',energy:'var(--nut)',stress:'var(--bad)',sore:'var(--eff)'};
function renderCheckin(){const d=S.day,j=J(d),done=!!(j.mood||j.energy||j.stress||j.sore||(j.tags||[]).length||j.note);
 /* pas encore fait aujourd'hui : c'est déjà l'action du plan (en haut du Résumé), la carte ne le redemande pas */
 $('#checkin').classList.toggle('dup',!done&&d===today());
 $('#checkin').innerHTML=`<div class="ph"><h2>Comment tu te sens ?</h2>${done?'<span class="mute small">Enregistré</span>':''}</div>`+(done?
  `<div class="cisum">${SCALES.filter(([k])=>j[k]).map(([k,l])=>`<div class="cis"><span>${l}</span><i style="--c:${SCC[k]}">${[1,2,3,4,5].map(v=>`<b class="${v<=j[k]?'on':''}"></b>`).join('')}</i><em>${j[k]}/5</em></div>`).join('')}</div>${(j.tags||[]).length?`<div class="chips cit">${j.tags.map(t=>`<span class="chip on">${esc(t)}</span>`).join('')}</div>`:''}${j.note?`<p class="cinote">${esc(j.note)}</p>`:''}<div class="row"><button type="button" class="btn small" data-act="ciopen">Modifier</button></div>`
  :`<p class="mute" style="margin:0 0 14px">Humeur, vitalité, stress et courbatures en 20 secondes : Arden les croise ensuite avec ton sommeil et ton énergie.</p><button type="button" class="btn pri" data-act="ciopen">Faire mon check-in</button>`);
 if(document.activeElement&&document.activeElement.id==='jnote')return;
 $('#cibody').innerHTML=`<div class="panel"><div class="ci dials">${SCALES.map(([k,l])=>dialHTML(k,l,j[k])).join('')}</div>
 </div><h3 class="ms-sec">Étiquettes</h3><div class="panel"><div class="chips">${S.set.tags.map(t=>`<button class="chip ${(j.tags||[]).includes(t)?'on':''}" data-act="jtag" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
 <h3 class="ms-sec">Note</h3><div class="panel"><textarea id="jnote" rows="3" placeholder="Douleur, ressenti, événement…">${esc(j.note||'')}</textarea></div>`}
/* Cadran du check-in : un arc de 270° en cinq crans, à tourner du doigt (ou à toucher, ou au clavier). */
const CIW={mood:['mauvaise','bof','correcte','bonne','excellente'],energy:['à plat','faible','moyenne','bonne','au top'],stress:['calme','léger','modéré','élevé','très stressé'],sore:['aucune','légères','modérées','marquées','fortes']};
const DC={x:60,y:58,r:42};
const dialPos=v=>{const a=GA0+GSPAN*(v-1)/4;return[DC.x+DC.r*Math.cos(a),DC.y+DC.r*Math.sin(a)]};
function dialHTML(k,l,v){const c=SCC[k],p=v?(v-1)/4:0;
 return `<div class="dial" data-k="${k}" style="--c:${c}" role="slider" tabindex="0" aria-label="${l}" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${v||''}" aria-valuetext="${v?esc(CIW[k][v-1]):'non renseigné'}">
  <svg viewBox="0 0 120 106"><path class="dt" d="${arcPath(DC.x,DC.y,DC.r,GA0,GA0+GSPAN)}"/><path class="df" pathLength="100" d="${arcPath(DC.x,DC.y,DC.r,GA0,GA0+GSPAN)}" style="stroke-dashoffset:${v?(100-p*100).toFixed(1):100}"/>${[1,2,3,4,5].map(i=>{const [x,y]=dialPos(i);return `<circle class="dd${v&&i<=v?' on':''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"/>`}).join('')}${v?(()=>{const [x,y]=dialPos(v);return `<circle class="dk" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8"/>`})():''}</svg>
  <b class="dv">${v||'–'}</b><span class="dl">${l}</span><small class="dw">${v?esc(CIW[k][v-1]):(()=>{const sc=SCALES.find(x=>x[0]===k);return sc?`${esc(sc[2])} → ${esc(sc[3])}`:'touche ou tourne'})()}</small>
  ${[1,2,3,4,5].map(i=>{const [x,y]=dialPos(i);return `<button type="button" class="dbt" data-act="jset" data-k="${k}" data-v="${i}" style="left:${(x/120*100).toFixed(1)}%;top:${(y/106*100).toFixed(1)}%" aria-label="${l} ${i} sur 5 : ${esc(CIW[k][i-1])}" tabindex="-1"></button>`}).join('')}</div>`}
/* mise à jour en direct pendant le geste, enregistrée au lâcher */
function dialShow(el,v){const k=el.dataset.k,p=(v-1)/4;el.querySelector('.df').style.strokeDashoffset=(100-p*100).toFixed(1);
 el.querySelectorAll('.dd').forEach((c,i)=>c.classList.toggle('on',i<v));let kn=el.querySelector('.dk');if(!kn){kn=document.createElementNS('http://www.w3.org/2000/svg','circle');kn.setAttribute('class','dk');kn.setAttribute('r','8');el.querySelector('svg').appendChild(kn)}
 const [x,y]=dialPos(v);kn.setAttribute('cx',x.toFixed(1));kn.setAttribute('cy',y.toFixed(1));el.querySelector('.dv').textContent=v;el.querySelector('.dw').textContent=CIW[k][v-1];el.setAttribute('aria-valuenow',v);el.setAttribute('aria-valuetext',CIW[k][v-1])}
{let dl=null,dv=0;
 const val=(el,e)=>{const r=el.querySelector('svg').getBoundingClientRect(),x=(e.clientX-r.left)/r.width*120,y=(e.clientY-r.top)/r.height*106;let a=Math.atan2(y-DC.y,x-DC.x)-GA0;a=((a%(2*Math.PI))+2*Math.PI)%(2*Math.PI);if(a>GSPAN)a=a>GSPAN+(2*Math.PI-GSPAN)/2?0:GSPAN;return 1+Math.round(a/GSPAN*4)};
 document.addEventListener('pointerdown',e=>{const el=e.target.closest('.dial');if(!el||e.button>0)return;dl=el;dv=+el.getAttribute('aria-valuenow')||0;el.dataset.moved=''});
 document.addEventListener('pointermove',e=>{if(!dl)return;const v=val(dl,e);if(v!==dv){dv=v;dl.dataset.moved='1';dialShow(dl,v);buzz()}});
 const up=()=>{if(!dl)return;const el=dl;dl=null;if(el.dataset.moved){setJ({[el.dataset.k]:dv});renderCheckin();const n=$(`.dial[data-k=${el.dataset.k}]`);if(n){n.focus({preventScroll:true});n.dataset.drag='1';setTimeout(()=>{delete n.dataset.drag},80)}}};
 document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
 /* un glissé ne doit pas aussi compter comme un toucher sur un cran */
 document.addEventListener('click',e=>{const n=e.target.closest('.dial[data-drag]');if(n){delete n.dataset.drag;e.stopPropagation();e.preventDefault()}},true);
 document.addEventListener('keydown',e=>{const el=e.target.closest&&e.target.closest('.dial');if(!el)return;const v=+el.getAttribute('aria-valuenow')||0,d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();
  const n=clamp((v||3)+(v?d:0),1,5);setJ({[el.dataset.k]:n});buzz();renderCheckin();$(`.dial[data-k=${el.dataset.k}]`)?.focus()},true)}
function setJ(p){const d=S.day,o=getDay(d);o.j={...(o.j||{}),...p};put.day(d)}

/* ---------- sommeil ---------- */
/* composantes d'un score : nom et note sur une ligne, barre pleine largeur (point-curseur au bout, comme la jauge), explication dessous */
function compHTML(c,col){return c.map(([n,v,,t])=>`<div class="cpt" style="--c:${col}"><span>${ico(icFor(n),'ic cri')}${n}</span><b class="num">${Math.round(v)}</b><div class="trk"><i style="width:${clamp(v,0,100)}%"${v<8?' class="sm"':''}></i></div><small>${esc(t)}</small></div>`).join('')}
function renderSleep(){const d=S.day,h=H(d),sl=sleepScore(d),x=X(d),T=num(S.set.sleep);
 $('#gsl').innerHTML=gauge(sl&&sl.s,'var(--slp)','Score de sommeil',h.sl?`nuit du ${dShort(addD(d,-1))} au ${dShort(d)}`:'pas de nuit enregistrée',null,'/100',true);
 $('#slc').innerHTML=sl?compHTML(sl.c,'var(--slp)'):'<p class="mute small">Les composantes apparaissent avec une nuit importée.</p>';
 const win=has(h.sw)&&has(h.sb)?((h.sw-h.sb+1440)%1440):null;
 /* la nuit en listes groupées, comme dans Santé : phases, horaires, signes vitaux */
 /* la nuit en repères : libellé, puis la valeur en chiffres ronds ; groupés comme dans Santé (phases, horaires, signes vitaux) */
 {const row=(l,v,sub)=>v?`<div class="nf"><span>${l}</span><b>${v}</b>${sub?`<em>${sub}</em>`:''}</div>`:'',grp=(t,rows)=>rows.join('')?`<div class="adv-s"><div class="sgh">${t}</div><div class="nfg">${rows.join('')}</div></div>`:'',U=(v,u)=>`${v}<small> ${u}</small>`;
  const aw=win?Math.max(0,win-h.sl):0,und=Math.max(0,h.sl-num(h.sd)-num(h.sr)-num(h.sc)),tot=aw+h.sl;
  const ph=[['Éveil','var(--awake)',aw],['Paradoxal (REM)','var(--rem)',num(h.sr)],['Léger','var(--core)',num(h.sc)],['Profond','var(--deep)',num(h.sd)],['Endormi, non détaillé','color-mix(in srgb,var(--slp) 30%,var(--field))',und>5?und:0]].filter(x=>x[2]>0);
  $('#sls').innerHTML=h.sl?`${ph.length>1?`<div class="sgh">Phases</div><div class="phbar" aria-hidden="true">${ph.map(([,c,m])=>`<i style="flex:${m};background:${c}"></i>`).join('')}</div><div class="nfg ph">${ph.map(([l,c,m])=>`<div class="nf"><span><i class="pdot" style="background:${c}"></i>${l}</span><b>${fmtSl(m)}<small> ${r0(m/tot*100)} %</small></b></div>`).join('')}</div>`:''}`
   +grp('La nuit',[row('Coucher',has(h.sb)?hhmm(h.sb):''),row('Lever',has(h.sw)?hhmm(h.sw):''),row('Temps endormi',fmtSl(h.sl)),row('Temps au lit',win?fmtSl(win):''),row('Pour t\'endormir',has(h.lat)?U(h.lat,'min'):''),row('Réveils',has(h.wu)?String(h.wu):'')])
   +grp('Pendant le sommeil',[row('FC moyenne',h.nhr?U(r0(h.nhr),'bpm'):''),row('FC la plus basse',h.nmin?U(h.nmin,'bpm'):''),row('Baisse de FC',has(h.dip)?U(h.dip,'%'):''),row('VFC',nhrv(d)?U(r0(nhrv(d)),'ms'):'',hvLab()),row('Respiration',h.rr?U(fx(h.rr),'/min'):''),row('Oxygène (SpO₂)',h.o2?U(fx(h.o2),'%'):''),row('Température au poignet',has(h.tp)?U(f2(h.tp),'°C'):'',(()=>{const tb=base('tp',d);return has(h.tp)&&tb!=null?`${sg(Math.round((h.tp-tb)*100)/100).replace('.',',')} °C vs normale`:''})()),row('Battements valides',h.nrq&&useRm()?U(h.nrq,'%'):'','pour la VFC')]):''}
 const cur2=useRm()?'rmssd':'sdnn',hvRows=[['SDNN Apple, moyenne du jour (non utilisée)',h.hrv,`moyenne des ${h.hvn?h.hvn+' ':''}mesures du ${dShort(d)} (minuit à minuit) : la valeur journalière de l'app Santé`],['SDNN Apple pendant le sommeil'+(cur2==='sdnn'?' · utilisée':''),h.nhv,`moyenne des ${h.nhn?h.nhn+' ':''}mesures de la montre entre endormissement et réveil`],['RMSSD pendant le sommeil'+(cur2==='rmssd'?' · utilisée':''),h.nrm,'recalculé battement par battement : une autre mesure de la VFC, plus sensible à la récupération'],['SDNN recalculé (contrôle)',h.nsc,'doit être proche du SDNN Apple de la nuit si les battements sont bien lus']].filter(x=>x[1]);
 const xd=X(d)||{},hl=xd.hl||[],hsn=xd.hs||[],inSl=m=>{if(!has(h.sb)||!has(h.sw))return false;const r=m+720;return r>=Math.max(720,h.sb)&&r<=h.sw};
 const lastTxt=S.health.last?`Ton export s'arrête le ${dShort(S.health.last.slice(0,10))} à ${S.health.last.slice(11,16)}. `:'';
 const srcRows=(h.hvsrc||[]).map(([n,v,c])=>`<tr><td><b>Source : ${esc(n)}</b><br><span class="mute small">${c} mesure${c>1?'s':''} ce jour-là</span></td><td class="num"><b>${v} ms</b></td></tr>`).join('');
 const list=hl.length?`<details class="hvl"><summary>Voir les ${hl.length} mesures du ${dShort(d)} une par une</summary><p class="mute small">Compare avec l'app Santé : Parcourir → Cœur → Variabilité du rythme cardiaque → Afficher toutes les données. Chaque ligne doit s'y retrouver avec la même heure et la même valeur.</p><table><tbody>${hl.map(([m,v,i])=>`<tr${inSl(m)?' class="insl"':''}><td class="num">${hhmm(m-720)}</td><td>${inSl(m)?'<span class="mute small">pendant le sommeil</span>':''}${hsn.length>1?` <span class="mute small">${esc(hsn[i]||'')}</span>`:''}</td><td class="num"><b>${r0(v)} ms</b></td></tr>`).join('')}</tbody></table><p class="mute small">Moyenne de ces ${hl.length} mesures : <b>${r0(avg(hl.map(x=>x[1])))} ms</b>.</p></details>`:(h.hrv?'<p class="mute small">'+IMP('Réimporte ton export','Synchronise Apple Santé')+' pour voir chaque mesure de VFC une par une, avec son heure et sa source.</p>':'');
 $('#hvcmp').innerHTML=hvRows.length?`<details class="disc adv-s"><summary><span>Toutes les mesures de VFC<small>nuit du ${dShort(addD(d,-1))} au ${dShort(d)}</small></span></summary><p class="mute small">Tes scores utilisent la VFC de la nuit : mesurée au calme, elle se compare d'un jour à l'autre. L'app Santé affiche la moyenne de toute la journée, qui mélange effort, stress et digestion : c'est normal qu'elle diffère.</p><p class="mute small">${lastTxt}Si l'app Santé affiche une autre valeur, vérifie d'abord que tu regardes la même date${S.health.last&&S.health.last.slice(0,10)<today()?IMP(' : la nuit dernière n\'est pas dans ton export, réimporte-le',' : la nuit dernière n\'est pas encore synchronisée'):''}.</p><table><tbody>${hvRows.map(([l,v,t])=>`<tr><td><b>${l}</b><br><span class="mute small">${t}</span></td><td class="num"><b>${r0(v)} ms</b></td></tr>`).join('')}${srcRows}</tbody></table>${list}<p class="mute small">RMSSD et SDNN mesurent deux choses différentes et ne se comparent pas entre eux. Choisis celle qui sert à tes scores dans Plus → Réglages.</p></details>`:'';
 const nd=needOf(addD(d,1)),wa=wakeAvg(d);
 {const it=[];if(sl){it.push([sl.s>=80?'ok':sl.s>=60?'mid':'dn',`<b>${sl.s>=80?'Excellente nuit':sl.s>=60?'Nuit correcte':'Nuit insuffisante'}</b> : score de ${sl.s} / 100.`]);
  for(const c of sl.c.filter(c=>c[1]<50)){const t=c[0]==='Durée'?`Il t'a manqué ${fmtSl(Math.max(0,sl.nd.need-h.sl))} par rapport à ton besoin.`:c[0]==='Régularité'?'Ton heure de coucher s\'écarte de ton habitude : la régularité améliore la qualité du sommeil.':c[0]==='Récupératrice'?'Peu de sommeil profond et paradoxal : alcool, repas tardif ou écrans peuvent jouer.':c[0]==='Continuité'?'Nuit fragmentée par plusieurs réveils.':'';if(t)it.push(['dn',t])}
  if(has(h.dip)&&h.dip<10)it.push(['warn',`Ta FC n'a baissé que de ${h.dip} % pendant la nuit (normal : 10 à 20 %) : repas tardif, alcool, stress ou séance du soir peuvent l'expliquer.`]);
  if(has(h.lat)&&h.lat>30)it.push(['warn',`Il t'a fallu ${h.lat} min pour t'endormir : au-delà de 30 min de façon répétée, avance la lumière du matin et réduis les écrans le soir.`])}
 if(wa!=null)it.push(['go',`Besoin pour la prochaine nuit : <b>${fmtSl(nd.need)}</b> (base ${fmtSl(nd.T)}${nd.debt?` + ${nd.debt} min de dette`:''}${nd.eff?` + ${nd.eff} min liés à l'effort`:''}). Pour te lever à ${hhmm(wa)} : au lit à <b>${hhmm(wa-nd.need-15)}</b>, pour t'endormir vers ${hhmm(wa-nd.need)}.`]);
 $('#slcoach').innerHTML=bul(it)}
 $('#vd-hyp').innerHTML=h.sl&&(h.sd||h.sr)?`<b>${fmtSl(num(h.sd))}</b> de sommeil profond et <b>${fmtSl(num(h.sr))}</b> de paradoxal${has(h.wu)?`, ${h.wu} réveil${h.wu>1?'s':''}`:''}${h.nmin?`, FC au plus bas à ${h.nmin} bpm`:''}.`:'';
 $('#hypsub').textContent=x&&x.hy?`${x.hy.length} phases · ${x.nv?x.nv.length:0} mesures de VFC pendant la nuit`:'';
 setFig('#fhyp',{type:'hyp',segs:x&&x.hy,nh:x&&x.nh,nh0:x&&x.nh0,nv:x&&x.nv,empty:h.sl?'Le détail minute par minute est gardé pour les 35 dernières nuits importées. '+IMP('Réimporte ton export','Synchronise Apple Santé')+' pour l\'obtenir.':'Pas de nuit enregistrée pour ce jour'});
 const L=hLast()||today(),N=[];for(let i=13;i>=0;i--){const k=addD(L,-i);N.push({k,h:H(k)})}
 const mx=Math.max(T*1.2,...N.map(x=>num(x.h.sl))),seg=(v,c)=>v>0?`<i style="width:${v/mx*100}%;background:${c}"></i>`:'';
 /* la nuit la plus récente en haut, comme le journal d'entraînement */
 $('#s14').innerHTML=[...N].reverse().map(({k,h})=>{const und=Math.max(0,num(h.sl)-num(h.sd)-num(h.sc)-num(h.sr)),ss=sleepScore(k);const tip=h.sl?[dLong(k),`Endormi ${fmtSl(h.sl)}${has(h.sb)?` (${hhmm(h.sb)} → ${hhmm(h.sw)})`:''}`,h.sd?`Profond ${fmtSl(h.sd)} · paradoxal ${fmtSl(h.sr||0)} · léger ${fmtSl(h.sc||0)}`:'',has(h.wu)?`${h.wu} réveil${h.wu>1?'s':''}`:'',nhrv(k)?`VFC ${hvLab()} ${r0(nhrv(k))} ms`:'',h.nmin?`FC min. ${h.nmin} bpm`:'',ss?`Score ${ss.s} / 100`:''].filter(Boolean).join('\n'):dLong(k)+' : pas de nuit enregistrée';return `<div class="hrow" data-tip="${esc(tip)}"><span>${dWk(k)}</span><div class="stk">${seg(num(h.sd),'var(--deep)')}${seg(num(h.sc),'var(--core)')}${seg(num(h.sr),'var(--rem)')}${seg(und,'color-mix(in srgb,var(--slp) 30%,var(--field))')}<b class="tg" style="left:${T/mx*100}%"></b></div><span class="num">${h.sl?fmtSl(h.sl):'–'}${ss?` · <b style="color:var(--slp)">${ss.s}</b>`:''}</span></div>`}).join('');
 const sl14=N.filter(x=>x.h.sl),bt=sl14.filter(x=>has(x.h.sb)).map(x=>x.h.sb),wt=sl14.filter(x=>has(x.h.sw)).map(x=>x.h.sw),debt=sl14.slice(-7).reduce((a,x)=>a+Math.max(0,T-x.h.sl),0);
 $('#sk').innerHTML=sl14.length?[`<div><b>${fmtSl(avg(sl14.map(x=>x.h.sl)))}</b><span>moyenne 14 nuits</span></div>`,`<div><b class="${debt>120?'dn':''}">${fmtSl(debt)}</b><span>dette sur 7 nuits</span></div>`,bt.length?`<div><b>${hhmm(avg(bt))} → ${hhmm(avg(wt))}</b><span>horaires moyens</span></div>`:'',bt.length>3?`<div><b>± ${r0(sdv(bt))} min</b><span>régularité du coucher</span></div>`:''].join(''):'';
 $('#vd-s14').innerHTML=sl14.length?`Moyenne de <b>${fmtSl(avg(sl14.map(x=>x.h.sl)))}</b> par nuit${debt>=30?`, et <b>${fmtSl(debt)}</b> de dette sur 7 nuits`:', sans dette de sommeil'}.`:'';
 const opts=[['sl','Durée'],['score','Score'],['phases','Phases'],['nhv','VFC'],['nmin','FC nocturne'],['dip','Baisse de FC'],['horaires','Horaires'],['eff','Efficacité'],['wu','Réveils'],['lat','Endormissement']];
 $('#slt').innerHTML=opts.map(([k,l])=>`<button data-act="slt" data-k="${k}" class="${sleepTrend===k?'on':''}">${l}</button>`).join('');
 $('#slpr').innerHTML=[[14,'14 j'],[30,'30 j'],[90,'3 mois'],[182,'6 mois']].map(([n,l])=>`<button data-act="slper" data-n="${n}" class="${sleepPer===n?'on':''}">${l}</button>`).join('');
 const from=addD(L,-(sleepPer-1));const T2=num(S.set.sleep);let cfg,note;
 const pts=f=>dailyPts(f,from,L),big=sleepPer>45,hk=k=>d=>{const x=H(d)[k];return has(x)?num(x):null};
 const barsAvg=(name,p,col,tf)=>[{name,pts:p,col,dots:!big,r:3.5,w:big?1.5:2.2,tf,avg:true,last:true}];
 const lineAvg=(name,p,col,tf)=>[{name,pts:p,col,dots:!big,r:3,w:big?1.5:2,op:.9,tf,avg:true,last:true}];
 switch(sleepTrend){
  case'sl':cfg={series:barsAvg('Durée',pts(d=>H(d).sl?H(d).sl/60:null),'var(--slp)',v=>fmtSl(v*60)),hline:T2/60,step:.5,pl:12,fmt:v=>{const m=Math.round(v*60);return m%60?fmtSl(m):m/60+' h'}};note='Points : durée de chaque nuit. Bande colorée : ta plage habituelle (moyenne ± 1 écart-type des nuits voisines), qui suit l\'évolution de tes données. Ligne fine et chiffre au bout : ta moyenne sur la période. Pointillés : ton objectif.';break;
  case'score':cfg={df:v=>r0(v)+' pts',series:barsAvg('Score',pts(d=>sleepScore(d)?.s??null),'var(--slp)',v=>r0(v)+' / 100'),ymax:100};note='Score de chaque nuit, sur fond de ta plage habituelle.';break;
  case'phases':cfg={zero:true,step:30,pl:12,fmt:v=>{const m=Math.round(v);return m%60?fmtSl(m):m/60+' h'},tf:fmtSl,series:[{name:'Profond',pts:pts(hk('sd')),col:'var(--deep)',avg:true,dots:!big,r:3,w:2,last:true},{name:'Paradoxal (REM)',pts:pts(hk('sr')),col:'var(--rem)',avg:true,dots:!big,r:3,w:2,last:true},{name:'Léger',pts:pts(hk('sc')),col:'var(--core)',avg:true,dots:!big,r:3,w:2,last:true}]};note='Minutes passées dans chaque phase, nuit par nuit. Repères chez l\'adulte jeune : profond 13 à 23 %, paradoxal 20 à 25 % du temps endormi.';break;
  case'nhv':cfg={unit:'ms',series:lineAvg(`VFC ${hvLab()} de la nuit`,pts(nhrv),'var(--mind)')};note=`VFC moyenne de chaque nuit (${hvLab()}).`;break;
  case'nmin':cfg={unit:'bpm',series:[{name:'FC la plus basse',pts:pts(hk('nmin')),col:'var(--trn)',avg:true,dots:!big,r:3,w:2,last:true},{name:'FC moyenne de la nuit',pts:pts(hk('nhr')),col:'var(--hrt)',avg:true,dots:!big,r:3,w:2,last:true}]};note='Fréquence cardiaque la plus basse (moyenne sur 5 min) et moyenne de chaque nuit.';break;
  case'dip':cfg={unit:'%',band:[10,20],series:lineAvg('Baisse de FC',pts(hk('dip')),'var(--hrt)')};note='Baisse de ta FC la nuit par rapport à la journée précédente. Zone grisée : 10 à 20 %, la plage habituelle.';break;
  case'horaires':cfg={step:60,df:v=>r0(v)+' min',fmt:v=>hhmm(v),series:[{name:'Endormissement',pts:pts(hk('sb')),col:'var(--slp)',avg:true,dots:true,r:3,w:2,last:true},{name:'Réveil',pts:pts(hk('sw')),col:'var(--str)',avg:true,dots:true,r:3,w:2,last:true}]};note='Heure d\'endormissement et de réveil de chaque nuit.';break;
  case'eff':cfg={unit:'%',ymax:100,series:barsAvg('Efficacité',pts(d=>H(d).ef?H(d).ef*100:null),'var(--slp)')};note='Part du temps passé à dormir entre l\'endormissement et le réveil. Au-dessus de 85 %, c\'est une bonne nuit.';break;
  case'wu':cfg={zero:true,series:barsAvg('Réveils',pts(hk('wu')),'var(--awake)',v=>r0(v)+(v>1?' réveils':' réveil'))};note='Nombre de réveils (éveil d\'au moins 1 min ou interruption de 5 min) dans chaque nuit.';break;
  case'lat':cfg={zero:true,unit:'min',series:barsAvg('Endormissement',pts(hk('lat')),'var(--slp)')};note='Temps entre ton coucher (mise au lit enregistrée par l\'iPhone ou la montre) et l\'endormissement. Normal : 10 à 20 min.';break}
 cfg.marks=dayMarks(from,L,{train:sleepPer<=30});cfg.empty='Pas de donnée pour cette mesure sur la période ('+IMP('réimporte ton export','synchronise Apple Santé')+' si besoin)';setFig('#fs',cfg);
 const tfk=cfg.tf||(cfg.fmt?cfg.fmt:v=>fx(v)+(cfg.unit?' '+cfg.unit:''));$('#fsk').innerHTML=cfg.series.filter(x=>x.avg&&x.pts.length).map(se=>{const ys=se.pts.map(p=>p.y),tf=se.tf||tfk,mi2=se.pts.reduce((a,b)=>b.y<a.y?b:a),ma2=se.pts.reduce((a,b)=>b.y>a.y?b:a);return `<div class="stat" style="border-left:4px solid ${se.col}"><b>${esc(tf(avg(ys)))}</b><span>${esc(se.name)} · moyenne sur ${se.pts.length} nuit${se.pts.length>1?'s':''}</span><span style="display:block">min. ${esc(tf(mi2.y))} (${dShort(mi2.x)}) · max. ${esc(tf(ma2.y))} (${dShort(ma2.x)})</span></div>`}).join('');$('#fsn').textContent=note+' La bande large représente ta plage habituelle : une valeur qui en sort est inhabituelle pour toi. Survole ou touche le graphique pour la valeur exacte de chaque jour.'}

/* ---------- récupération ---------- */
function renderRec(){const d=S.day,h=H(d),rc=recovery(d);
 const cb=calib(d);$('#grc').innerHTML=gauge(rc&&rc.s,rc?recLab(rc.s)[1]:'var(--rec)','Énergie',rc?recLab(rc.s)[0]:cb<7&&hKeys().length?`calibrage : ${cb} / 7 nuits`:'en attente de données',null,'%',true);
 $('#rcc').innerHTML=rc?compHTML(rc.c,'var(--rec)'):'<p class="mute small">Il faut au moins ta VFC ou ta FC nocturne de ce jour.</p>';
 $('#rccoach').innerHTML=rc&&!rc.partial?bul(coach(d,rc,effTarget(rc.s)),'L\'énergie compare ta VFC et ta FC de la nuit à ta propre normale des 30 derniers jours : c\'est ton évolution qui compte, pas la valeur brute.'):rc?`Énergie de ${rc.s} %, calculée avec une partie seulement de tes mesures.`:'L\'énergie s\'appuie surtout sur la VFC mesurée pendant ton sommeil : '+IMP('importe ton export Apple Santé pour l\'activer.','connecte Apple Santé pour l\'activer.')+'';
 const mo=monitor(d),bad=mo.filter(x=>x.warn);$('#mons').innerHTML=mo.length?(bad.length?`<b>${bad.length} ${bad.length>1?'signaux':'signal'} à surveiller</b> : ${esc(bad.map(x=>x.l.toLowerCase()).join(', '))}.`:'Tous tes signes vitaux sont dans ta normale.'):'';
 $('#mon').innerHTML=mo.length?mo.map(x=>{const lo=x.m-3*x.sd,hi=x.m+3*x.sd,P=v=>clamp((v-lo)/(hi-lo)*100,2,98);return `<div class="mr" data-tip="${esc(`${x.l}\nCette nuit : ${monFmt(x,x.v)}${x.k==='tp'?` (${f2(x.v)} °C mesurés)`:''}\nTa normale : ${x.k==='tp'?'± '+f2(1.5*x.sd)+' °C':monFmt(x,x.m-1.5*x.sd)+' à '+monFmt(x,x.m+1.5*x.sd)}\nÉcart : ${sg(Math.round(x.z*10)/10)} écart-type`)}"><div class="n">${pill(icFor(x.l))}<span class="nl">${x.l}<small>${x.k==='tp'?`mesurée ${f2(x.v)} °C, normale ${f2(x.m)} °C`:'normale '+monFmt(x,x.m)}</small></span></div><div class="rng"><i class="nb" style="left:${P(x.m-1.5*x.sd)}%;right:${100-P(x.m+1.5*x.sd)}%"></i><i class="pt" style="left:${P(x.v)}%;--c:${x.col}"></i></div><div class="v">${monFmt(x,x.v)}<small>${x.lab==='Dans ta normale'?`<span class="st0" role="img" aria-label="Dans ta normale">${stIco('ok')}</span>`:`<span class="st" style="--c:${x.col}">${stIco(VST(x)[1])}${x.lab}</span>`}</small></div></div>`}).join(''):'<p class="mute small">Il faut au moins 7 nuits importées avant ce jour pour établir ta normale.</p>';
 const L=hLast()||today(),from=addD(L,-182),vb=nhrvBase(L),pts=[];for(let k=from;k<=L;k=addD(k,1)){if(!nhrv(k))continue;const v=[];for(let i=0;i<7;i++){const y=nhrv(addD(k,-i));if(y)v.push(y)}pts.push({x:k,y:Math.round(avg(v))})}
 const raw=[];for(let k=from;k<=L;k=addD(k,1))if(nhrv(k))raw.push({x:k,y:nhrv(k)});
 setFig('#fhv',{marks:dayMarks(from,L,{night:1,train:false}),unit:'ms',series:[{name:'VFC de la nuit',avg:true,last:true,pts:raw,col:'var(--mind)',dots:true,r:3,w:1.5,op:.9}],empty:IMP('Réimporte ton export','Synchronise Apple Santé')+' : la VFC nocturne est calculée à partir des mesures prises pendant ton sommeil'});
 const v7=avg(raw.slice(-7).map(p=>p.y));$('#vk2').innerHTML=(hvm()==='rmssd'&&!S.health.rm&&hKeys().length?'<p class="notice" style="width:100%">Ta VFC est encore en SDNN (valeur d\'Apple). '+IMP('Réimporte ton export pour la calculer en RMSSD battement par battement.','Le RMSSD battement par battement n\'est disponible qu\'avec un fichier d\'export Apple Santé (Plus → Apple Santé).')+'</p>':'')+(v7?`<div><b>${r0(v7)} ms</b><span>Ta VFC, moyenne sur 7 nuits</span></div>`+(vb?`<div><b>${r0(vb.m)} ms</b><span>ta normale (30 j)</span></div><div><b class="${v7>=vb.m?'gd':'dn'}">${sg(Math.round((v7/vb.m-1)*100))} %</b><span>écart à ta normale</span></div>`:''):'');
 {const pc=v7&&vb?Math.round((v7/vb.m-1)*100):null;$('#vd-hv').innerHTML=pc==null?'':pc>=5?`VFC des 7 dernières nuits <b>${sg(pc)} %</b> au-dessus de ta normale : bonne récupération.`:pc<=-5?`VFC des 7 dernières nuits <b>${pc} %</b> sous ta normale : pense sommeil, stress et charge d'entraînement.`:'VFC stable, dans ta normale.'}
 const f90=addD(L,-89);setFig('#fnh',{marks:dayMarks(f90,L,{night:1,train:false}),unit:'bpm',series:[{name:'FC min. nocturne',avg:true,pts:dailyPts(d=>num(H(d).nmin)||null,f90,L),col:'var(--trn)',w:1.8,last:true},{name:'FC au repos',avg:true,pts:dailyPts(d=>num(H(d).rhr)||null,f90,L),col:'var(--hrt)',w:1.8,last:true}],empty:'Pas encore de FC nocturne'});
 const nm=winAvg('nmin',L,7),nb=base('nmin',addD(L,-7));{const df=nm&&nb?nm-nb:null;$('#vd-nh').innerHTML=df==null?'':Math.abs(df)<1.5?'FC nocturne stable sur 7 jours.':df<0?`En baisse de <b>${r0(-df)} bpm</b> sur 7 jours : bon signe de récupération.`:`En hausse de <b>${r0(df)} bpm</b> sur 7 jours : fatigue, alcool ou maladie possibles.`}
 $('#nhk').innerHTML=nm?`<div><b>${r0(nm)} bpm</b><span>FC min. nocturne, 7 j${nb?` · <span class="${nm<=nb?'gd':'dn'}">${sg(Math.round(nm-nb))}</span>`:''}</span></div>`:'';
 const x=X(d),sv=num(h.stz);$('#vd-st').innerHTML=has(h.stz)?`<b>${sv<10?'Journée calme':sv<20?'Stress modéré':sv<35?'Journée chargée':'Journée très tendue'}</b> : ${sv} / 100 ce jour, ${r0(winAvg('stz',d,7)||0)} en moyenne sur 7 jours.`:'';$('#stk').innerHTML=has(h.stz)?`<div><b style="color:var(--str)">${sv}</b><span>stress du ${dShort(d)} : ${stressLab(sv).toLowerCase()}</span></div><div><b>${r0(winAvg('stz',d,7)||0)}</b><span>moyenne 7 j</span></div>`:'<p class="mute small">'+(hKeys().length?'Pas encore de stress estimé pour ce jour : il se calcule au fil de la journée, à partir de ta fréquence cardiaque.':IMP('Le stress estimé apparaît après un import Apple Santé.','Le stress estimé apparaît après la synchro Apple Santé.'))+'</p>';
 $('#sth').innerHTML=x&&x.sh?`<div style="display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:2px;align-items:end;height:80px">${x.sh.map((v,i)=>`<i data-tip="${esc(`${i}h – ${i+1}h : stress ${v} / 100`)}" style="display:block;height:${Math.max(4,v)}%;border-radius:3px;background:${v>=50?'var(--str)':v>0?'color-mix(in srgb,var(--str) 45%,var(--field))':'var(--field)'}"></i>`).join('')}</div><div style="display:flex;justify-content:space-between" class="mute small"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>`:'';
 const vk=(key,lab,f,dev)=>{const v=vals(key,L,7,0);if(!v.length)return'';const a=avg(v),b=base(key,addD(L,-7),30);return `<div><b>${dev&&b!=null?sg(Math.round((a-b)*100)/100)+' °C':f(a)}</b><span>${lab}${dev&&b!=null?` vs normale (${f2(a)} °C mesurés)`:''}, 7 j</span></div>`};
 $('#vtk').innerHTML=[vk('o2','SpO2',v=>fx(v)+' %'),vk('rr','respirations / min',fx),vk('tp','température poignet',fx,true),vk('hr','FC moyenne',v=>r0(v)+' bpm'),vk('whr','FC en marchant',v=>r0(v)+' bpm'),vk('hrr','récupération à 1 min',v=>r0(v)+' bpm')].join('')||'<p class="mute small">'+IMP('Réimporte ton export Apple Santé','Synchronise Apple Santé')+' pour ajouter ces mesures.</p>';
 const m=$('#vtm').value,f9=addD(L,-89);let p2;if(m==='tp'){const tb=avg(hKeys().map(k=>H(k).tp).filter(has).map(num));p2=dailyPts(d=>has(H(d).tp)?num(H(d).tp)-(tb||0):null,f9,L)}else p2=dailyPts(d=>num(H(d)[m])||null,f9,L);
 const tb0=m==='tp'?avg(hKeys().map(k=>H(k).tp).filter(has).map(num))||0:0;
 setFig('#fvt',{series:[{name:$('#vtm').selectedOptions[0].textContent,avg:true,last:true,pts:p2,tf:m==='tp'?v=>`${sg(Math.round(v*100)/100)} °C (${f2(v+tb0)} °C mesurés)`:null,col:m==='stz'?'var(--str)':'var(--hrt)',dots:true,r:2.5,w:1.5,op:.8}],hline:m==='tp'?0:null,fmt:m==='tp'?v=>sg(Math.round(v*100)/100):m==='o2'?v=>fx(v)+' %':null,empty:'Pas de données pour cette mesure'})}

/* ---------- effort ---------- */
function renderEffort(){renderSessCard();const d=S.day,h=H(d),rc=recovery(d),ef=effortOf(d),tg=effTarget(rc&&rc.s),T=dayTrain(d);
 $('#gef').innerHTML=gauge(tg&&ef==null?0:ef,'var(--eff)','Dépense du jour',tg?'zone conseillée selon ton énergie':'',null,'/100',true,tg);
 const Z=[0,0,0,0,0];for(const w of h.wk||[])(w.z||[]).forEach((m,i)=>Z[i]+=m);const zt=Z.reduce((a,b)=>a+b,0);
 $('#dz').innerHTML=zt?zbar(Z)+`<div class="comp" style="margin-top:10px">${Z.map((m,i)=>`<div class="cr"><span>${ZN[i]}</span><div class="bar" style="--c:${ZC[i]}"><i style="width:${m/zt*100}%"></i></div><span class="num">${m}′</span></div>`).join('')}</div>`:'<p class="mute small">Pas d\'entraînement enregistré par la montre ce jour.</p>';
 const ac=acwr(d),hmx=num(S.health.hrmax);
 $('#efs').innerHTML=[`<div class="stat adv-s"><b>${r0(loadOf(d))}</b><span>charge cardiaque (TRIMP)</span></div>`,T.min?`<div class="stat"><b>${r0(T.min)} <small>min</small></b><span>Entraînement</span></div>`:'',h.ac?`<div class="stat"><b>${r0(h.ac)} <small>kcal</small></b><span>Calories actives</span></div>`:'',ac.r!=null?`<div class="stat adv-s"><b class="${ac.r>1.5?'dn':''}">${f2(ac.r)}</b><span>ratio de charge 7/28 j</span></div>`:'',hmx?`<div class="stat adv-s"><b>${hmx} <small>bpm</small></b><span>FC max. (déduite)</span></div>`:''].join('');
 $('#efcoach').classList.add('adv-s');$('#efcoach').innerHTML=bul([ef==null?['mid','Aucune dépense mesurée ce jour.']:ef<tg?.[0]?['go',`Dépense de ${ef}, sous la zone conseillée : tu as de la marge pour une activité.`]:tg&&ef>tg[1]?['warn',`Dépense de ${ef}, au-dessus de ce que ton énergie conseillait : prévois du sommeil en plus ce soir.`]:['ok',`Dépense de ${ef}${tg?', dans la zone conseillée':''}.`]],'La dépense est calculée à partir de ta FC minute par minute (méthode TRIMP), sur une échelle de 0 à 100 qui sature : passer de 80 à 90 demande beaucoup plus que de 20 à 30.');
 const e=today(),fr=addD(e,-29),E=[],R=[];for(let k=fr;k<=e;k=addD(k,1)){const a=effortOf(k);if(a!=null)E.push({x:k,y:a});const r=recovery(k);if(r)R.push({x:k,y:r.s})}
 {const ae=avg(E.map(p=>p.y)),ar=avg(R.map(p=>p.y));$('#vd-fer').innerHTML=ae!=null?`Sur 30 jours : dépense moyenne de <b>${r0(ae)}</b>${ar!=null?`, énergie moyenne de <b>${r0(ar)} %</b>`:''}.`:''}
 setFig('#fer',{marks:dayMarks(fr,e,{night:1}),series:[{name:'Dépense',avg:true,pts:E,col:'var(--eff)',bars:true,op:.75},{name:'Énergie',avg:true,df:v=>r0(v)+' pts',tf:v=>r0(v)+' %',pts:R,col:'var(--rec)',last:true}],ymin:0,ymax:100,empty:'Pas encore de données'});
  const Zs=zones28(),zt2=Zs.reduce((a,b)=>a+b,0);if(zt2){const pc=Zs.map(m=>m/zt2*100),low=pc[0]+pc[1],mid=pc[2],hi=pc[3]+pc[4];
  $('#z28').innerHTML=zbar(Zs)+`<div class="comp" style="margin-top:12px">${Zs.map((m,i)=>`<div class="cr"><span>${ZN[i]}</span><div class="bar" style="--c:${ZC[i]}"><i style="width:${pc[i]}%"></i></div><span class="num">${r0(pc[i])} %</span><small>${r0(m)} min sur 28 jours</small></div>`).join('')}</div><div class="coach">${low>=70&&hi>=10?'<b>Répartition polarisée</b> : surtout de la basse intensité et un peu de haute intensité, une répartition que la recherche associe à de bons progrès en endurance et en VO2 max.':mid>=35?'<b>Beaucoup de temps en zone 3</b> (tempo) : c\'est fatigant, et la plupart des programmes d\'endurance conseillent plutôt de rendre les sorties faciles vraiment faciles (zone 2) et les séances dures vraiment dures.':hi<5?'<b>Presque pas de haute intensité</b> : ajoute une séance de fractionné par semaine pour faire progresser ta VO2 max.':low<60?'<b>Peu de basse intensité</b> : ajoute du volume facile en zone 2 (tu peux parler en faisant l\'effort) pour construire ta base aérobie.':'Répartition équilibrée de tes intensités.'} Zones calculées avec ta FC max. de ${S.health.hrmax||'–'} bpm.</div>`}else $('#z28').innerHTML='<p class="mute small">Pas d\'entraînement avec FC enregistré par la montre sur 28 jours.</p>';
 {const co=$('#z28 .coach');$('#vd-z28').innerHTML=co?co.innerHTML:'';if(co)co.remove()}
 renderLoad();renderMG();renderHeat();renderForce();renderRecs();renderHist()}
function lastFor(name,excl){const k=norm(name);if(!k)return null;for(const s of done()){if(s.id===excl||s.kind==='sport')continue;const e=(s.ex||[]).find(e=>norm(e.n)===k&&e.sets.some(x=>num(x.r)>0));if(e)return{s,e}}return null}
function suggest(name,excl){const L=lastFor(name,excl);if(!L)return null;const sets=L.e.sets.filter(x=>num(x.r)>0);const top=Math.max(...sets.map(x=>num(x.w)));const up=top>0&&sets.filter(x=>num(x.w)===top).every(x=>num(x.r)>=S.set.rmax);return{L,sets,top,up,w:up?top+num(S.set.inc):top}}
function bestE1(name,excl){const k=norm(name);let b=0;for(const s of done()){if(s.id===excl)continue;for(const e of s.ex||[])if(norm(e.n)===k)for(const x of e.sets)b=Math.max(b,e1(num(x.w),num(x.r)))}return b}
function prefill(n,excl){const g=suggest(n,excl);if(!g)return[{w:'',r:''}];return g.sets.map(x=>{const atTop=num(x.w)===g.top;return{w:atTop?g.w:num(x.w),r:'',p:atTop&&g.up?S.set.rmin:num(x.r)}})}
/* La date d'une séance : « Aujourd'hui » en une ligne ; un toucher ouvre le calendrier (le vrai champ date est posé dessus, invisible) */
const dayWord=d=>d===today()?'Aujourd\'hui':d===addD(today(),-1)?'Hier':dLong(d).replace(/^./,c=>c.toUpperCase());
const dateRow=(id,v=today())=>`<label class="drow"><span>Date</span><span class="dval">${dayWord(v)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg><input id="${id}" type="date" value="${esc(v)}" max="${today()}" aria-label="Date de la séance"></label>`;
/* L'effort ressenti : dix crans à toucher (le même pour la muscu et le sport), au lieu d'un menu « Ressenti /10 » */
const rpeLab=v=>v<=3?'facile':v<=6?'modéré':v<=8?'dur':'maximal';
const rpeHTML=(id,v)=>{v=num(v);return `<div class="rpe" data-for="${id}"><div class="rph"><span>Effort ressenti</span><b>${v?`${v}/10 · ${rpeLab(v)}`:'touche pour noter'}</b></div><div class="rps" role="radiogroup" aria-label="Effort ressenti, de 1 à 10">${[1,2,3,4,5,6,7,8,9,10].map(i=>`<button type="button" role="radio" aria-checked="${i===v}" aria-label="${i} sur 10, ${rpeLab(i)}" class="${i<=v?'on':''}" data-act="rpe" data-v="${i}" style="--k:${i}"></button>`).join('')}</div><input type="hidden" id="${id}" value="${v||''}"></div>`};
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches&&t.matches('.drow input')){if(!t.value)t.value=today();t.parentElement.querySelector('.dval').textContent=dayWord(t.value)}});
/* Carte compacte « séance à compléter » : pastille, titre, chiffres, un bouton principal et une croix pour refuser. */
const XIC='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 7.5l9 9M16.5 7.5l-9 9"/></svg>';
const wkCard=(ic,title,meta,go,no)=>`<div class="panel wkask">${pill(ic)}<div class="wkt"><b>${title}</b><small>${meta}</small></div><button type="button" class="wkx" ${no[1]} aria-label="${no[0]}">${XIC}</button><button type="button" class="btn pri small wkgo" ${go[1]}>${go[0]}</button></div>`;
const whenS=d=>d===today()?'':d===addD(today(),-1)?'hier':new Date(d+'T12:00').toLocaleDateString('fr-FR',{weekday:'long'});
/* La montre a enregistré une séance de muscu qu'aucune séance notée ne complète : Arden propose d'en noter le détail.
   La séance ouverte reprend l'heure et la durée de la montre, pour que les deux se rapprochent tout seuls. */
let wkFor=null;
const wkKey=(d,w)=>d+'@'+(has(w.st)?w.st:'');
function wkCand(d){if(S.cur||!trackMu()||d<addD(today(),-3))return null;const skip=S.set.wkSkip||{};
 return dayTrain(d).ap.find(w=>isStr(w)&&num(w.min)>=3&&!skip[wkKey(d,w)])||null}
/* sur le jour d'aujourd'hui, on regarde aussi les trois jours d'avant : la séance d'hier soir se note le lendemain matin */
function wkAskHTML(d0){let d=d0,w=null;for(const k of d0===today()?[0,1,2,3]:[0]){d=addD(d0,-k);w=wkCand(d);if(w)break}if(!w)return'';const st=has(w.st)?w.st:'',when=[whenS(d),st?hm(st):''].filter(Boolean).join(', ');
 return wkCard('dumbbell',`Musculation${when?' · '+when:''}`,`Apple Watch · ${esc(w.min)} min${w.kcal?` · ${esc(w.kcal)} kcal`:w.hr?` · ${esc(w.hr)} bpm`:''}`,['Noter mes exercices',`data-act="wknote" data-d="${d}" data-st="${st}" data-min="${num(w.min)}"`],['Non merci',`data-act="wkskip" data-d="${d}" data-st="${st}"`])}
function renderStart(){const seen=new Set(),tpl=[];
 for(const s of done()){if(s.kind==='sport')continue;const k=norm(s.name);if(k&&!seen.has(k)){seen.add(k);tpl.push(s)}if(tpl.length>=8)break}
 const seg=`<div class="seg"><button data-act="smode" data-m="mu" class="${startMode==='mu'?'on':''}">Muscu</button><button data-act="smode" data-m="sp" class="${startMode==='sp'?'on':''}">Autre sport</button></div>`;
 $('#editor').innerHTML=`<div class="panel">${seg}`+(startMode==='mu'?`
 ${wkFor?`<p class="wkfor">${wkFor.live?`<span class="beat" aria-hidden="true"></span> Entraînement en cours sur ta montre depuis ${new Date(wkFor.t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}`:`Séance de la montre · ${esc(dayWord(wkFor.d).toLowerCase())}${wkFor.st!==''?' à '+hm(+wkFor.st):''} · ${wkFor.min} min`}</p>`:''}<div class="grid2"><label>Nom de la séance<input id="nn" placeholder="Push, Pull, Jambes…" autocomplete="off"></label>${wkFor?'':dateRow('nd')}</div>
 <button class="btn pri" data-act="start">Commencer une séance</button>
 ${tpl.length?`<h3>Ou reprendre une séance récente</h3><div class="chips">${tpl.map(s=>`<button class="chip" data-act="tpl" data-id="${esc(s.id)}"><b>${esc(s.name)}</b><span>${dShort(s.date)} · ${(s.ex||[]).length} exos${(()=>{const n=(s.ex||[]).filter(e=>{const g=suggest(e.name);return g&&g.up}).length;return n?` · <em class="up">+${fx(num(S.set.inc))} kg sur ${n} exo${n>1?'s':''}</em>`:''})()}</span></button>`).join('')}</div><p class="mute small">Charges pré-remplies : quand toutes tes séries atteignent ${num(S.set.rmax)} répétitions, Arden ajoute ${fx(num(S.set.inc))} kg à la séance suivante.</p>`:''}`
 :`<form id="spf"><div class="grid3"><label>Sport<select id="spt">${SPORTS.map(x=>`<option>${x}</option>`).join('')}</select></label>${dateRow('spd')}<label>Durée (min)<input id="spm" inputmode="numeric" required></label>
 ${rpeHTML('spr','')}<label>Distance (km, option)<input id="spk" inputmode="decimal"></label><label>Note<input id="spn" placeholder="ex. fractionné 8×400 m"></label></div>
 <button class="btn pri">Enregistrer</button></form>`)+`</div>`;
 const f=$('#spf');if(f)f.addEventListener('submit',ev=>{ev.preventDefault();const m=num($('#spm').value);if(!(m>0))return $('#spm').focus();
  const o={id:nid(),kind:'sport',type:$('#spt').value,date:$('#spd').value||today(),min:Math.round(m),rpe:num($('#spr').value)||'',km:num($('#spk').value)||'',note:$('#spn').value.trim(),t:Date.now()};
  upsert(o);put.sess(o);renderStart();closeSheet();renderEffort();buzz('ok');toast(o.type+' enregistré')})
 if(msKind==='seance')msBar()}
function exHTML(e,i){return `<article class="ex" data-i="${i}"><div class="exh"><input class="exn" data-f="n" value="${esc(e.n)}" list="exlist" placeholder="Nom de l'exercice" aria-label="Exercice ${i+1}"><button class="x" data-act="delEx" aria-label="Supprimer l'exercice">×</button></div>
 <p class="hint" id="h${i}"></p>
 <div class="sets"><div class="set hd"><span></span><div>Charge (kg)</div><div>Reps</div><span></span></div>${e.sets.map((s,j)=>`<div class="set"><span>${j+1}</span><input data-f="w" data-s="${j}" inputmode="decimal" value="${esc(String(s.w??'').replace('.',','))}" placeholder="kg" aria-label="Charge série ${j+1}"><input data-f="r" data-s="${j}" inputmode="numeric" value="${esc(s.r)}" placeholder="${esc(s.p||'reps')}" aria-label="Reps série ${j+1}"><button class="x" data-act="delSet" data-s="${j}" aria-label="Supprimer la série">×</button></div>`).join('')}</div>
 <div class="row"><button class="btn small" data-act="addSet">+ Série</button><button class="btn small ghost" data-act="tstart">Minuteur de repos</button></div></article>`}
function renderEditor(){const c=S.cur;if(!c)return renderStart();
 $('#editor').innerHTML=`<div class="panel">${c.edit?'':`<div class="live" id="live" aria-live="off"><div class="lvt"><span>Séance</span><b id="lvT">0:00</b></div><div class="lvh" id="lvH" hidden><div class="lvn"><i class="beat" aria-hidden="true"></i><b id="lvHr">–</b><small>bpm</small></div><div class="lvs"><span class="lvz" id="lvZ"></span><small class="lvage" id="lvAge"></small></div></div><div class="lvk" id="lvK" hidden><b id="lvKc">0</b><small>kcal</small></div><p class="lvw mute small" id="lvW" hidden></p></div>`}<div class="edh"><input id="cn" class="tin" value="${esc(c.name)}" aria-label="Nom de la séance">${dateRow('cd',c.date)}${rpeHTML('crpe',c.rpe)}</div>
 <p class="mute small" id="svst">Enregistrement automatique</p><div>${c.ex.map(exHTML).join('')}</div>
 <button class="btn wide" data-act="addEx">+ Ajouter un exercice</button>
 <p class="wnote" id="wnote"><span class="beat" aria-hidden="true"></span>Ta montre enregistre cette séance : pour la terminer, arrête l'entraînement sur ta montre. Arden s'arrêtera avec elle, avec ses heures.</p><div class="foot"><button class="btn pri" data-act="finish">${c.edit?'Enregistrer':'Terminer la séance'}</button><button class="btn ghost" data-act="discard">${c.edit?'Supprimer la séance':'Abandonner'}</button></div></div>`;
 c.ex.forEach((e,i)=>updateHint(i));if(msKind==='seance'){msBar();liveStart()}liveTick()}
/* ---------- en direct pendant la séance : chrono, FC et zone, calories actives ----------
   Apple Santé prévient dès qu'une mesure de la montre arrive sur l'iPhone (requête ouverte, pas de relecture en boucle) ;
   chaque seconde, seuls les chiffres du bandeau changent : l'écran n'est jamais redessiné. */
let live=null;
const hrMaxOf=()=>{const a=ageOf();return num(S.health.hrmax)||(a?Math.round(208-0.7*a):190)};
const zoneOf=v=>{const p=v/hrMaxOf();return p<.6?0:p<.7?1:p<.8?2:p<.9?3:4};
/* écoute ouverte 20 min avant le début : un entraînement lancé sur la montre avant la séance Arden (voir wkOverlap) doit aussi la terminer */
function liveStart(){if(live||!S.cur)return;probeStop();const t0=S.cur.t||Date.now();
 live={hr:[],cur:null,last:0,kc:new Map(),t0,stop:null,since:Math.floor(t0/1000),at:Date.now()};live.tick=setInterval(liveTick,1000);
 if(HKN)startLiveHealth(live.since-20*60,onLive).then(st=>{if(live)live.stop=st;else st()}).catch(()=>{})}
function liveStop(){if(!live)return;if(!S.cur&&HKN){S.set.wkLiveNo=Math.floor(Date.now()/1000);put.set()}clearInterval(live.tick);if(live.stop)live.stop();live=null}
function onLive(m){if(!live)return;for(const x of m.samples||[]){
  if(m.k==='hr'){if(x.t<live.since-60)continue;live.hr.push([x.t,x.v]);if(x.t>=live.last){live.last=x.t;live.cur=Math.round(x.v)}}
  else if(m.k==='kcal'&&x.t>=live.since)live.kc.set(x.t+':'+x.e,num(x.v))
  else if(m.k==='wk')watchEnded(x)}
 liveTick()}
/* Un entraînement de la montre vient de se terminer : s'il recouvre la séance en cours, la montre fait foi.
   Arden termine la séance tout de suite, même sans série notée, avec l'heure et la durée de la montre ;
   on la complète ensuite (« Ajouter mes exercices », ou « Modifier » dans le journal). */
const wkOverlap=(c,t,e)=>{const s=(c.t||Date.now())/1000;return e>=s&&t>=s-20*60&&e<=Date.now()/1000+60};
function watchEnded(x){const c=S.cur;if(!c||c.edit||!wkOverlap(c,x.t,x.e))return;watchFinish({t:x.t,e:x.e,ty:x.ty||''})}
/* aussi au retour dans l'appli ou après une synchro, si elle était fermée quand la montre a terminé (pas pour la séance de démo) */
function curWatchEnd(){const c=S.cur;if(!c||c.edit||c.demo)return null;
 const d=c.date||today();for(const w of H(d).wk||[]){if(!has(w.st))continue;const b=new Date(d+'T00:00').getTime()/1000,t=b+w.st*60,e=t+num(w.min)*60;
  if(wkOverlap(c,t,e))return{t,e,ty:w.ty}}return null}
function watchFinish(w){const c=S.cur;if(!c)return;c.t=Math.round(w.t*1000);c.dur=Math.max(1,Math.round((w.e-w.t)/60));c.date=iso(new Date(c.t));
 const hm2=new Date(w.e*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
 finish({watch:true,msg:`Ta montre a terminé l'entraînement à ${hm2} : séance enregistrée (${c.dur} min).`});
 if(HKN&&S.health.src==='hk'&&!S.set.demo)setTimeout(()=>hkSync({quiet:true}),1500)}
/* une séance enregistrée sans exercice (terminée par la montre) : la proposer à compléter */
function todoSess(){return done().find(s=>s.kind!=='sport'&&!(s.ex||[]).length&&s.date>=addD(today(),-2)&&!s.tdis)||null}
function todoHTML(){const s=todoSess();if(!s)return'';
 const h0=s.t?new Date(s.t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'',when=[whenS(s.date),h0].filter(Boolean).join(', ');
 return wkCard('dumbbell',`${esc(s.name||'Séance')}${when?' · '+when:''}`,`${s.dur?esc(s.dur)+' min · ':''}terminée par ta montre`,['Ajouter mes exercices',`data-act="edit" data-id="${esc(s.id)}"`],['Plus tard',`data-act="tdis" data-id="${esc(s.id)}"`])}
/* la montre enregistre la séance : c'est elle qui la terminera ; Arden n'affiche plus son propre « Terminer ».
   Une seule mesure ne suffit pas : hors entraînement, la montre prend aussi le pouls de temps en temps.
   Pendant un entraînement, elle le mesure en continu : au moins 4 mesures distinctes sur les 3 dernières minutes. */
const hrDense=(hr,last,now)=>!!last&&now-last<120&&new Set(hr.filter(([t])=>t>=now-180).map(([t,v])=>t+':'+v)).size>=4;
const watching=()=>!!(S.cur&&!S.cur.edit&&live&&hrDense(live.hr,live.last,Date.now()/1000));
/* Détection (sans séance) : la montre envoie ses mesures à l'iPhone par paquets, souvent avec plusieurs minutes de
   retard pendant un entraînement. La densité se juge donc par rapport à la dernière mesure reçue (4 mesures distinctes
   dans les 3 min qui la précèdent), et cette dernière mesure peut dater de 10 min. */
const hrDenseLate=(hr,last,now)=>!!last&&now-last<600&&new Set(hr.filter(([t])=>t>=last-180).map(([t,v])=>t+':'+v)).size>=4;
/* ---------- un entraînement lancé sur la montre, sans Arden ----------
   Apple Santé n'enregistre l'entraînement qu'à la fin : pendant, seul le pouls arrive sur l'iPhone. Quand il arrive en
   continu (comme pendant un entraînement), Arden propose de noter la séance, qui part de l'heure où le pouls continu a
   commencé ; à la fin, la montre fait foi (heures de début et de fin, voir watchFinish). Ce n'est qu'une supposition :
   Arden demande, il ne lance rien tout seul. */
let probe=null;
/* début du pouls continu : on remonte tant que deux mesures sont à moins de 2 min 30 l'une de l'autre */
const hrRunStart=hr=>{const ts=[...new Set(hr.map(x=>x[0]))].sort((a,b)=>a-b);let t0=ts[ts.length-1];for(let i=ts.length-2;i>=0&&t0-ts[i]<=150;i--)t0=ts[i];return t0};
/* tous les sports (pas seulement la muscu) ; un entraînement déjà terminé et arrivé dans Apple Santé n'est pas reproposé */
function probeStart(){if(probe||!HKN||S.cur||document.visibilityState!=='visible')return;const p=probe={hr:[],last:0,run:null,stop:null,ended:[]};
 p.iv=setInterval(probeCheck,15000);
 startLiveHealth(Math.floor(Date.now()/1000)-3*3600,m=>{if(probe!==p)return;
  if(m.k==='wk'){for(const w of m.samples||[])p.ended.push([w.t,w.e]);return probeCheck()}
  if(m.k!=='hr')return;for(const x of m.samples||[]){p.hr.push([x.t,x.v]);if(x.t>p.last)p.last=x.t}probeCheck()})
  .then(st=>{if(probe===p)p.stop=st;else st()}).catch(()=>{})}
function probeStop(){const p=probe;if(!p)return;probe=null;clearInterval(p.iv);if(p.stop)p.stop();if(p.run)probePaint()}
function probeCheck(){const p=probe;if(!p)return;const now=Date.now()/1000;p.hr=p.hr.filter(([t])=>t>=now-3*3600);let run=null;
 if(hrDenseLate(p.hr,p.last,now)){const t0=hrRunStart(p.hr);
  /* déjà fini : un entraînement de la montre couvre ce pouls (reçu en direct, ou déjà lu dans Apple Santé) */
  const mid=new Date(t0*1000),m0=mid.getHours()*60+mid.getMinutes(),done=p.ended.some(([a,b])=>a<=t0+300&&b>=t0)||(H(today()).wk||[]).some(w=>has(w.st)&&w.st<=m0+5&&w.st+num(w.min)>=m0);
  if(!done&&!(num(S.set.wkLiveNo)&&t0<=num(S.set.wkLiveNo)))run={t0}}
 const was=p.run;p.run=run;if(!!was!==!!run||(was&&run&&Math.abs(was.t0-run.t0)>60))probePaint()}
function probeHTML(){if(!probe||!probe.run||S.cur)return'';const h=new Date(probe.run.t0*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
 return wkCard('pulse','Entraînement en cours sur ta montre',`depuis ${h} · Arden le terminera avec ta montre`,['Noter la séance','data-act="wklive"'],['Pas maintenant','data-act="wkliveno"'])}
const wkaskSlot=d=>(d===today()&&probeHTML())||(d===today()&&!S.cur&&todoSess()?todoHTML():wkAskHTML(d));
function probePaint(){const e=$('#wkask');if(e)e.innerHTML=wkaskSlot(S.day);if(msKind==='seance'&&!S.cur)renderStart()}
/* ce qui écoute Apple Santé : la séance en cours (même feuille fermée, pour voir la montre terminer), sinon la détection */
function liveEnsure(){if(document.visibilityState!=='visible')return;
 if(S.cur&&!S.cur.edit){if(HKN||msKind==='seance'){liveStart();liveTick()}}else if(HKN)probeStart()}
function watchUI(){const w=watching(),e=$('#editor');if(!e||e.classList.contains('watching')===w)return;e.classList.toggle('watching',w);if(msKind==='seance')msBar()}
const setTxt2=(id,t)=>{const e=document.getElementById(id);if(e&&e.textContent!==t)e.textContent=t};
function liveTick(){const c=S.cur;if(!c){liveStop();return}watchUI();if(!$('#live'))return;const s=Math.max(0,Math.floor((Date.now()-(c.t||Date.now()))/1000));
 setTxt2('lvT',s>=3600?`${Math.floor(s/3600)}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`);
 const L=live,H=$('#lvH'),K=$('#lvK'),W=$('#lvW');
 if(L&&L.cur!=null){H.hidden=false;W.hidden=true;setTxt2('lvHr',String(L.cur));const z=zoneOf(L.cur);setTxt2('lvZ',ZN[z]);$('#lvZ').style.setProperty('--c',ZC[z]);
  const age=Math.max(0,Math.round(Date.now()/1000-L.last));setTxt2('lvAge',age<20?'en direct':age<60?`il y a ${age} s`:`il y a ${Math.round(age/60)} min`);H.classList.toggle('stale',age>=90)}
 else if(W){W.hidden=false;setTxt2('lvW',!HKN?'Dans l\'appli iPhone, ta fréquence cardiaque s\'affiche ici pendant la séance.':L&&Date.now()-L.at<8000?'Lecture de ta montre…':s<45?'Lance un entraînement sur ta montre : ta fréquence cardiaque arrive ici.':'En attente de ta montre… Lance « Musculation » dans Exercice.')}
 const kc=L?[...L.kc.values()].reduce((a,v)=>a+v,0):0;if(K){K.hidden=!(kc>=1);setTxt2('lvKc',r0(kc))}}
function updateHint(i){const el=$('#h'+i);if(!el||!S.cur)return;const e=S.cur.ex[i];if(!e||!norm(e.n)){el.textContent='';return}
 const g=suggest(e.n,S.cur.id);if(!g){el.textContent="Nouvel exercice : pas encore d'historique.";return}
 const adv=g.top<=0?'vise +1 rep par série':g.up?`<span class="up">objectif validé, passe à ${fx(g.w)} kg</span>`:`garde ${fx(g.top)} kg et vise +1 rep (jusqu'à ${esc(S.set.rmax)})`;
 const best=bestE1(e.n,S.cur.id),now=Math.max(0,...e.sets.map(s=>e1(num(s.w),num(s.r))));
 el.innerHTML=`Dernière fois (${dShort(g.L.s.date)}) : <b>${esc(g.sets.map(setTxt).join(' · '))}</b> → ${adv}${best&&now>best?'<span class="pr">Record</span>':''}`}
function dirty(){clearTimeout(sv);const e=$('#svst');if(e)e.textContent='Modification…';sv=setTimeout(saveCur,900)}
function saveCur(){if(!S.cur)return;const o=clone(S.cur);upsert(o);put.sess(o);const e=$('#svst');if(e)e.textContent='Enregistré'}
function startSession(tid){const name=($('#nn')?.value||'').trim(),date=$('#nd')?.value||today();let ex=[{n:'',sets:[{w:'',r:''}]}],nm=name;
 if(tid){const t=S.sessions.find(s=>s.id===tid);if(t){nm=name||t.name;ex=(t.ex||[]).map(e=>({n:e.n,sets:prefill(e.n,null)}))}}
 S.cur={id:nid(),name:nm||'Séance',date,ex,open:true,t:Date.now()};
 if(wkFor&&wkFor.live){S.cur.t=wkFor.t;S.cur.date=wkFor.d;wkFor=null}
 if(wkFor){const w=wkFor;wkFor=null;S.cur.date=w.d;if(w.st!==''){const t=new Date(w.d+'T00:00');t.setMinutes(+w.st);S.cur.t=t.getTime()}S.cur.dur=w.min}
 saveCur();renderEditor();if(!tid)$('.exn')?.focus()}
async function finish(opt={}){const c=S.cur;if(!c)return;
 /* la montre enregistre : c'est elle qui termine (sinon deux heures de fin différentes) ; si elle se tait 2 min, « Terminer » revient */
 if(!opt.watch&&!c.edit&&watching()){buzz('warn');return toast('Arrête l\'entraînement sur ta montre : Arden terminera la séance avec elle.')}clearTimeout(sv);const watchOn=!opt.watch&&!c.edit&&!!(live&&live.last&&Date.now()/1000-live.last<180);
 const ex=c.ex.map(e=>({n:e.n.trim(),sets:e.sets.filter(s=>num(s.r)>0).map(s=>({w:num(s.w),r:num(s.r)}))})).filter(e=>e.n&&e.sets.length);
 if(!ex.length&&!opt.watch&&!c.edit){const k=await ask('Aucune série notée','Enregistrer quand même la séance ? Tu pourras ajouter tes exercices plus tard.',[['ok','Enregistrer','pri'],['cancel','Continuer à noter']]);if(k!=='ok'||S.cur!==c)return}
 const el=Math.round((Date.now()-(c.t||Date.now()))/6e4),dur=c.dur||(c.date===today()&&el>=10&&el<=240?el:'');
 const o={id:c.id,name:(c.name||'').trim()||'Séance',date:c.date||today(),ex,t:c.t||Date.now(),dur,rpe:num(c.rpe)||''};
 if(!ex.length)delete o.tdis;upsert(o);put.sess(o);S.cur=null;stopTimer();renderEditor();closeSheet();renderSoft();buzz('ok');if(opt.msg)return toast(opt.msg+(ex.length?'':' Ajoute tes exercices quand tu veux.'));
 const prs=ex.filter(e=>{const b=bestE1(e.n,o.id);return b&&Math.max(...e.sets.map(x=>e1(x.w,x.r)))>b}).map(e=>e.n);
 if(prs.length)celebrate(prs.length>1?'Nouveaux records':'Nouveau record',prs.join(', '));else toast('Séance enregistrée'+(dur?` (${dur} min)`:'')+'. Bien joué.'+(watchOn?' Pense à arrêter l\'entraînement sur ta montre : Arden s\'y rattachera tout seul.':''))}
function discard(){const c=S.cur;if(c&&!c.edit&&watching()){buzz('warn');return toast('Ta montre enregistre cette séance : arrête d\'abord l\'entraînement sur ta montre.')}clearTimeout(sv);S.cur=null;stopTimer();S.sessions=S.sessions.filter(s=>s.id!==c.id);put.delSess(c.id);renderEditor();closeSheet();renderSoft();
 toast('Séance abandonnée',()=>{if(S.cur)return toast("Termine d'abord la séance en cours");S.cur=c;saveCur();renderEditor();renderSoft()})}
function editSess(id){if(S.cur)return toast("Termine d'abord la séance en cours");const s=S.sessions.find(s=>s.id===id);if(!s||s.kind==='sport')return;
 S.cur=clone(s);S.cur.open=true;S.cur.edit=1;delete S.cur.tdis;if(!S.cur.ex.length)S.cur.ex.push({n:'',sets:[{w:'',r:''}]});S.cur.ex.forEach(e=>{if(!e.sets.length)e.sets.push({w:'',r:''})});saveCur();renderEditor();openSheet('seance')}
function delSess(id){const s=S.sessions.find(s=>s.id===id);if(!s)return;S.sessions=S.sessions.filter(x=>x.id!==id);put.delSess(id);renderSoft();toast('Supprimé',()=>{upsert(s);put.sess(s);renderSoft()})}
let tEnd=0,tInt=0,actx=null;
function beep(){try{if(!actx)return;const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g);g.connect(actx.destination);o.start();o.stop(actx.currentTime+.35)}catch(e){}}
function unlockAudio(){try{if(!actx){const A=window.AudioContext||window.webkitAudioContext;if(A)actx=new A()}if(actx&&actx.state==='suspended')actx.resume()}catch(e){}}
let tDur=120000;
function startTimer(sec){unlockAudio();document.body.classList.add('timing');tDur=(sec||num(S.set.rest)||120)*1000;tEnd=Date.now()+tDur;$('#tarc').setAttribute('d',arcPath(18,18,13,GA0,GA0+GSPAN));$('#timer').hidden=false;$('#timer').classList.remove('end');$('#tlab').textContent='Repos';clearInterval(tInt);tInt=setInterval(tick,250);tick()}
function tick(){const r=Math.round((tEnd-Date.now())/1000),el=$('#tval');$('#tarc').style.strokeDashoffset=(100-clamp((tEnd-Date.now())/tDur,0,1)*100).toFixed(1);if(r<=0){el.textContent='0:00';if(!$('#timer').classList.contains('end')){$('#timer').classList.add('end');$('#tlab').textContent='Série suivante';buzz('ok');beep();setTimeout(beep,450);try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}if(r<-20)stopTimer();return}el.textContent=Math.floor(r/60)+':'+String(r%60).padStart(2,'0')}
function stopTimer(){clearInterval(tInt);$('#timer').hidden=true;document.body.classList.remove('timing')}
function renderMG(){const from=addD(today(),-6),cnt={};MG.forEach(([n])=>cnt[n]=0);let other=0;
 for(const s of done())if(s.kind!=='sport'&&s.date>=from)for(const e of s.ex||[]){const p=plain(e.n),k=e.sets.filter(x=>num(x.r)>0).length;let hit=false;for(const [n,re] of MG)if(re.test(p)){cnt[n]+=k;hit=true}if(!hit)other+=k}
 const mx=25;/* les groupes à zéro ne prennent pas une ligne chacun : la phrase du haut les cite, la liste montre ce qui a travaillé */
 $('#mg').innerHTML=(MG.some(([n])=>cnt[n])?MG.filter(([n])=>cnt[n]):MG).map(([n])=>`<div class="hrow" data-tip="${esc(`${n} : ${cnt[n]} séries effectives sur 7 jours\n${cnt[n]<10?'sous':cnt[n]>20?'au-dessus de':'dans'} la zone 10 à 20 séries`)}"><span>${n}</span><div class="bar" style="--c:${cnt[n]>=10?'var(--trn)':'color-mix(in srgb,var(--trn) 45%,var(--field))'}"><b class="band" style="left:${10/mx*100}%;width:${10/mx*100}%"></b><i style="width:${Math.min(100,cnt[n]/mx*100)}%"></i></div><span class="num">${cnt[n]} série${cnt[n]>1?'s':''}</span></div>`).join('')+(other?`<p class="mute small">${other} séries sur des exercices non classés.</p>`:'');
 const tot=Object.values(cnt).reduce((a,b)=>a+b,0)+other,top=MG.map(([n])=>n).filter(n=>cnt[n]>0).sort((a,b)=>cnt[b]-cnt[a]),zero=MG.map(([n])=>n).filter(n=>!cnt[n]);
 $('#vd-mg').innerHTML=tot?`<b>${tot} séries</b> cette semaine, surtout ${esc(top.slice(0,2).join(' et ').toLowerCase())}${zero.length&&zero.length<MG.length?`. Rien encore pour ${esc(zero.slice(0,3).join(', ').toLowerCase())}${zero.length>3?'…':'.'}`:'.'}`:'Pas encore de séance de muscu cette semaine.'}
function renderHeat(){const end=today(),wd=(new Date(end+'T12:00').getDay()+6)%7,start=addD(end,-wd-15*7),cells=[];let act28=0,act=0;
 for(let i=0;i<16*7;i++){const k=addD(start,i);if(k>end){cells.push('<i class="c f"></i>');continue}const t=dayTrain(k),m=t.mu.length>0||t.ap.some(isStr),s=t.sp.length+t.ap.filter(w=>!isStr(w)).length>0;if(m||s)act++;if((m||s)&&k>addD(end,-28))act28++;const lab=[...t.mu.map(x=>x.name),...t.sp.map(x=>x.type+' '+x.min+' min'),...t.ap.map(w=>(WT[w.ty]||w.ty)+' '+w.min+' min')];const ef=effortOf(k);cells.push(`<i class="c ${m&&s?'b':m?'m':s?'s':''}" data-tip="${esc(dLong(k)+'\n'+(lab.join('\n')||'Repos')+(ef!=null?'\nEffort '+ef:''))}"></i>`)}
 /* repères de lecture : les jours de la semaine à gauche (une ligne par jour), le mois au-dessus de sa première semaine */
 const mo=Array.from({length:16},(_,c)=>{const k=addD(start,c*7),p=c?addD(start,c*7-7):null;return !p||k.slice(5,7)!==p.slice(5,7)?new Date(k+'T12:00').toLocaleDateString('fr-FR',{month:'short'}).replace('.',''):''});
 $('#heat').innerHTML=`<div class="hmw"><span></span><div class="hmm">${mo.map(x=>`<span>${x}</span>`).join('')}</div><div class="hmd" aria-hidden="true">${['L','','M','','V','','D'].map(x=>`<span>${x}</span>`).join('')}</div><div class="hm">${cells.join('')}</div></div>`;
 $('#vd-heat').innerHTML=`<b>${act} jour${act>1?'s':''} actif${act>1?'s':''}</b> en 16 semaines, dont ${act28} sur les 4 dernières${act28>=12?' : belle régularité.':act28>=6?'.':' : un peu de mouvement en plus ferait du bien.'}`}
function renderLoad(){const e=today(),from=addD(e,-120),A=[],C=[];for(let d=from;d<=e;d=addD(d,1)){const x=acwr(d);A.push({x:d,y:Math.round(x.a)});C.push({x:d,y:Math.round(x.c)})}
 const x=acwr(e),mo0=monotony(e);$('#vd-ld').innerHTML=x.r==null?'Il faut 3 semaines de suivi pour comparer ta charge à ton habitude.':x.r>1.5?'<b>Hausse brutale de la charge</b> : lève le pied quelques jours pour laisser ton corps suivre.':x.r>1.3?'<b>Charge en hausse</b> : surveille ton énergie et ton sommeil.':x.r>=0.8?'<b>Charge stable</b> : tu progresses sans à-coup.'+(mo0&&mo0.mono>2?' Varie davantage les intensités d\'un jour à l\'autre.':''):'<b>Charge en baisse</b> : tu as de la marge pour augmenter progressivement.';
 $('#lk').innerHTML=`<div><b>${r0(x.a)}</b><span>charge des 7 derniers jours</span></div><div><b>${r0(x.c)}</b><span>moyenne hebdo sur 28 jours</span></div>`+(x.r!=null?`<div><b class="${x.r>1.5?'dn':x.r>=0.8&&x.r<=1.3?'gd':''}">${f2(x.r)}</b><span>ratio aigu / chronique</span></div>`:'')+(()=>{const mo=monotony(e);return mo?`<div><b class="${mo.mono>2?'dn':''}">${f2(mo.mono)}</b><span>monotonie (risque au-delà de 2)</span></div>`:''})();
 setFig('#fl',{series:[{name:'Moyenne hebdo 28 j',pts:C,col:'var(--mute)',w:2,dash:true},{name:'Charge 7 j',pts:A,col:'var(--eff)',last:true}],zero:true,fmt:r0,empty:"Pas encore de charge mesurée"})}
function exNames(){const m=new Map();for(const s of done())for(const e of s.ex||[]){const k=norm(e.n);if(!k)continue;if(!m.has(k))m.set(k,{n:e.n,c:0});m.get(k).c++}return[...m.values()].sort((a,b)=>b.c-a.c)}
function renderForce(){const names=exNames(),sel=$('#pex'),cv=sel.value;
 sel.innerHTML=names.length?names.map(x=>`<option value="${esc(x.n)}">${esc(x.n)} (${x.c} séance${x.c>1?'s':''})</option>`).join(''):"<option value=''>Aucun exercice pour l'instant</option>";
 if(cv&&names.some(x=>x.n===cv))sel.value=cv;
 const k=norm(sel.value),rows=[];
 for(const s of done().slice().reverse()){const e=(s.ex||[]).find(e=>norm(e.n)===k);if(!e)continue;let b=null;for(const x of e.sets){const v=e1(num(x.w),num(x.r));if(!b||v>b.v||(v===b.v&&num(x.r)>num(b.x.r)))b={v,x}}if(b)rows.push({d:s.date,x:b.x,v:b.v})}
 const bodyw=rows.length&&rows.every(r=>!r.v),pts=rows.map(r=>({x:r.d,y:bodyw?num(r.x.r):Math.round(r.v*10)/10})).filter(p=>p.y>0),u=bodyw?' reps':' kg';
 setFig('#f1',{unit:u.trim(),series:[{name:bodyw?'Reps max':'1RM estimé',pts,col:'var(--trn)',dots:pts.length<=40,last:true}],empty:'Encore une séance sur cet exercice et la courbe apparaît'});
 $('#pk').innerHTML=pts.length?`<div><b>${fx(pts[pts.length-1].y)}${u}</b><span>${bodyw?'reps max':'1RM estimé'}, dernière séance</span></div><div><b>${fx(Math.max(...pts.map(p=>p.y)))}${u}</b><span>meilleur</span></div><div><b class="${pts[pts.length-1].y>=pts[0].y?'up':''}">${sg(pts[pts.length-1].y-pts[0].y)}${u}</b><span>depuis le ${dShort(pts[0].x)}</span></div>`:'';
 $('#vd-f1').innerHTML=pts.length>=2?`${esc(sel.value)} : <b>${sg(Math.round((pts[pts.length-1].y-pts[0].y)*10)/10)}${u}</b> ${bodyw?'':'d\'1RM estimé '}depuis le ${dShort(pts[0].x)}.`:'';
 $('#ptab').innerHTML=rows.length?`<table><thead><tr><th>Date</th><th>Meilleure série</th><th class="num">1RM est.</th></tr></thead><tbody>${rows.slice(-6).reverse().map(r=>`<tr><td>${dShort(r.d)}</td><td>${esc(setTxt(r.x))}</td><td class="num">${r.v?fx(r.v)+' kg':'–'}</td></tr>`).join('')}</tbody></table>`:''}
function renderRecs(){const m=new Map();for(const s of done())if(s.kind!=='sport')for(const e of s.ex||[]){const k=norm(e.n);if(!k)continue;const o=m.get(k)||{n:e.n,e1:0,e1d:'',hw:0,hwd:'',hws:null,mr:0};for(const x of e.sets){const v=e1(num(x.w),num(x.r));if(v>o.e1){o.e1=v;o.e1d=s.date}if(num(x.w)>o.hw||(num(x.w)===o.hw&&num(x.r)>num(o.hws&&o.hws.r))){o.hw=num(x.w);o.hwd=s.date;o.hws=x}o.mr=Math.max(o.mr,num(x.r))}m.set(k,o)}
 const L=[...m.values()].sort((a,b)=>b.e1-a.e1),lr=L.filter(o=>o.e1d).sort((a,b)=>b.e1d.localeCompare(a.e1d))[0];
 $('#vd-rec').innerHTML=lr?`Dernier record : <b>${esc(lr.n)}</b>, ${fx(lr.e1)} kg estimés le ${dShort(lr.e1d)}.`:'';
 $('#recs').innerHTML=L.length?`<table><thead><tr><th>Exercice</th><th>Série la plus lourde</th><th class="num">Meilleur 1RM est.</th><th class="num">Date</th></tr></thead><tbody>${L.map(o=>`<tr><td>${esc(o.n)}</td><td>${o.hws?esc(setTxt(o.hws)):'–'}</td><td class="num">${o.e1?fx(o.e1)+' kg':o.mr+' reps'}</td><td class="num">${dShort(o.e1d||o.hwd)}</td></tr>`).join('')}</tbody></table>${L.length>6?`<button type="button" class="btn small mall" data-act="showall" data-t="#recs">Afficher les ${L.length} exercices</button>`:''}`:'<p class="mute empty">Tes records apparaîtront après tes premières séances.</p>'}
/* Journal : du plus récent au plus ancien, à l'heure de début ; chaque ligne ouvre la fiche de l'entraînement */
function histEntries(){const E=[],dates=new Set(done().map(s=>s.date));for(const d of hKeys().slice(-120))if((H(d).wk||[]).length)dates.add(d);
 const t0=(s,w,d)=>{if(w&&has(w.st))return w.st;const x=s&&sessWin(s,d);return x?x[0]:-1};
 for(const d of dates){const t=dayTrain(d),wk=H(d).wk||[];
  for(const s of t.mu){const w=t.pair.get(s.id);E.push({d,k:'mu',s,w,st:t0(s,w,d)})}
  for(const s of t.sp){const w=t.pair.get(s.id);E.push({d,k:'sp',s,w,st:t0(s,w,d)})}
  for(const w of t.ap)E.push({d,k:'ap',w,wi:wk.indexOf(w),st:t0(null,w,d)})}
 return E.sort((a,b)=>b.d.localeCompare(a.d)||b.st-a.st||(b.s?.t||0)-(a.s?.t||0))}
const wkName=e=>e.k==='mu'?e.s.name||'Musculation':e.k==='sp'?e.s.type:(WT[e.w.ty]||e.w.ty);
const wkIc=e=>e.k==='mu'?'dumbbell':sportIc(e.w?.ty||'',e.s?.type||'');
const wkDep=w=>w&&w.tr?r0(100*(1-Math.exp(-w.tr/110))):'';
function renderHist(){const E=histEntries();
 {const w7=E.filter(e=>e.d>addD(today(),-7)),m7=w7.reduce((a,e)=>a+(e.k==='mu'?num(e.s.dur)||num(e.w?.min):e.k==='sp'?num(e.s.min)||num(e.w?.min):num(e.w.min)),0);
  $('#vd-hist').innerHTML=!E.length?'':w7.length?`<b>${w7.length} entraînement${w7.length>1?'s':''}</b> ces 7 derniers jours${m7?`, ${fmtSl(m7)} au total`:''}. Touche une ligne pour tout voir.`:'Rien ces 7 derniers jours : même une marche rapide compte. Touche une ligne pour revoir un entraînement.'}
 if(!E.length){$('#hist').innerHTML='<p class="mute empty">Tes séances et activités apparaîtront ici.</p>';return}
 /* une seule façon de lire chaque ligne : titre (« · montre » si la montre l'a enregistrée), puis heure, durée, distance, FC, dépense */
 const meta=a=>a.filter(Boolean).map(x=>String(x).replace(/ /g,' ')).join(' · '),tag=w=>w?' <span class="mute small">· montre</span>':'';
 $('#hist').innerHTML=E.slice(0,histN).map(e=>{const s=e.s,w=e.w,min=e.k==='mu'?(s.dur||w?.min):e.k==='sp'?(s.min||w?.min):w.min,km=e.k==='sp'?(s.km||w?.km):w?.km;
  const c=e.k==='mu'?'var(--trn)':e.k==='sp'?'var(--eff)':'color-mix(in srgb,var(--eff) 55%,var(--field))';
  const m=meta([e.st>=0?hm(e.st):'',e.k==='mu'?(s.ex||[]).length+' exos':'',min?min+' min':'',km?fx(km)+' km':'',w?.hr?w.hr+' bpm':'',w?.tr?'dépense '+wkDep(w):'',s?.rpe?s.rpe+'/10':'']);
  return `<button type="button" class="je" data-act="wk" data-d="${e.d}"${s?` data-id="${esc(s.id)}"`:` data-wi="${e.wi}"`} style="--c:${c}"><span class="dt">${dShort(e.d)}</span><i class="sic" style="--c:${c}">${ico(wkIc(e))}</i><span class="tl">${esc(wkName(e))}${tag(w)}</span><span class="mt">${esc(m)}</span><em class="cv" aria-hidden="true">›</em></button>`}).join('')
 +(E.length>histN?`<div class="row"><button class="btn small" data-act="more">Voir plus (${E.length-histN})</button></div>`:'')}

/* ---------- fiche d'un entraînement (feuille) : tout ce qu'on sait de la séance et de la montre ---------- */
let wkSel=null;
function openWk(d,id,wi){wkSel={d,id:id||null,wi:wi!=null&&wi!==''?+wi:null};openSheet('wk');renderWk()}
function wkEntry(){if(!wkSel)return null;const {d,id,wi}=wkSel,t=dayTrain(d);
 if(id){const s=S.sessions.find(x=>x.id===id);if(!s)return null;const w=t.pair.get(id)||null;const x=sessWin(s,d);return{d,k:s.kind==='sport'?'sp':'mu',s,w,st:w&&has(w.st)?w.st:x?x[0]:-1}}
 const w=(H(d).wk||[])[wi];return w?{d,k:'ap',w,st:has(w.st)?w.st:-1}:null}
const PACE=/Running|Walking|Hiking/,SPEED=/Cycling/;
function renderWk(){const e=wkEntry(),el=$('#wdet');if(!e){el.innerHTML='<p class="mute empty">Cet entraînement n\'existe plus.</p>';return}
 const {d,k,s,w}=e,min=k==='mu'?num(s.dur)||num(w?.min):k==='sp'?num(s.min)||num(w?.min):num(w.min),km=k==='sp'?num(s.km)||num(w?.km):num(w?.km),ty=w?.ty||'';
 const row=(l,v)=>v?`<div class="mrow"><span>${l}</span><b>${v}</b></div>`:'',U=(v,u)=>`${v}<small> ${u}</small>`;
 const pace=km&&min&&(PACE.test(ty)||/Course|Marche|Randonnée/i.test(s?.type||''))?(()=>{const p=min/km,mm=Math.floor(p),ss=Math.round((p-mm)*60);return U(`${mm}:${String(ss%60).padStart(2,'0')}`,'/km')})():km&&min&&(SPEED.test(ty)||/Vélo/i.test(s?.type||''))?U(fx(km/(min/60)),'km/h'):'';
 const ton=k==='mu'?(s.ex||[]).reduce((a,x)=>a+x.sets.reduce((b,y)=>b+num(y.w)*num(y.r),0),0):0,sets=k==='mu'?(s.ex||[]).reduce((a,x)=>a+x.sets.filter(y=>num(y.r)>0).length,0):0;
 const hd=`<div class="panel whd"><div class="mhead">${pill(wkIc(e),k==='mu'?'var(--trn)':'var(--eff)')}<span class="eyebrow">${esc(dLong(d))}${e.st>=0?' · '+hm(e.st)+(min?' – '+hm(e.st+min):''):''}</span><b class="big">${min?U(r0(min),'min'):esc(wkName(e))}</b><span class="mute small">${w?'Enregistré par la montre':'Noté dans Arden, sans la montre'}${w&&k!=='ap'?' · séance notée dans Arden':''}</span></div>
  <div class="stats">${[w?.hr?['FC moyenne',U(w.hr,'bpm')]:null,w?.mx?['FC max',U(w.mx,'bpm')]:null,w?.kcal?['Calories actives',U(r0(w.kcal),'kcal')]:null,km?['Distance',U(fx(km),'km')]:null,pace?[/km\/h/.test(pace)?'Vitesse':'Allure',pace]:null,w?.tr?['Dépense de la séance',U(wkDep(w),'/100')]:null,w?.rc!=null?['Récupération à 1 min',U('−'+w.rc,'bpm')]:null,k==='mu'&&sets?['Séries',r0(sets)]:null,ton?['Tonnage',U(fx(ton/1000),'t')]:null,s?.rpe?['Effort ressenti',U(s.rpe,'/10')]:null].filter(Boolean).map(([l,v])=>`<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('')}</div></div>`;
 /* fréquence cardiaque : courbe (35 derniers jours) et zones */
 const cv=w&&has(w.st)?((X(d)||{}).wh||[]).find(x=>x[0]===w.st):null,zt=w?.z?w.z.reduce((a,b)=>a+b,0):0;
 const hr=w?`<h3 class="ms-sec">Fréquence cardiaque</h3><div class="panel">${cv?'<div class="fig sm" id="wfig"><svg></svg></div><div class="lg"><span><i style="--c:var(--hrt)"></i>Pendant</span><span><i style="--c:var(--rec)"></i>Après la fin</span></div>':''}
  ${zt?zbar(w.z)+`<div class="comp" style="margin-top:12px">${w.z.map((m,i)=>`<div class="cr"><span>${ZN[i]}</span><div class="bar" style="--c:${ZC[i]}"><i style="width:${m/zt*100}%"></i></div><span class="num">${m}′</span></div>`).join('')}</div>`:'<p class="mute small">Pas de fréquence cardiaque enregistrée pendant cet entraînement.</p>'}
  ${cv?'':`<p class="mute small">${hKeys().length?'La courbe minute par minute est gardée pour les entraînements des 35 derniers jours.':''}</p>`}</div>`:'';
 /* récupération cardiaque */
 let rec='';if(w){const p1=hrrHist(d,90,w,w.ty),same=p1.length>=2,prev=same?p1:hrrHist(d,90,w),pa=avg(prev),vig=hrrVig(w,d),any=Object.values(S.health.d).some(o=>(o.wk||[]).some(x=>'rc' in x));
  if(w.rc!=null){const [lab,col]=hrrLab(w.rc);
   rec=`<h3 class="ms-sec">Récupération cardiaque</h3><div class="panel"><p class="vd"><b style="color:${col}">${lab}</b> : ton cœur est passé de ${w.he} à ${w.he-w.rc} bpm dans la minute qui a suivi la fin, soit <b>${w.rc} battements de moins</b>.</p>
    ${pa!=null&&prev.length>=2?`<p class="small">${w.rc>=pa+3?'Mieux que':w.rc<=pa-3?'Moins bien que':'Comme'} d'habitude : ${r0(pa)} bpm en moyenne ${same?`sur tes ${prev.length} autres séances de ${esc((n=>n===n.toUpperCase()?n:n.toLowerCase())(WT[w.ty]||'ce type'))}`:`après tes ${prev.length} entraînements soutenus`} des 3 derniers mois.</p>`:''}
    ${vig?'':`<p class="small">La fin de l'entraînement était plutôt calme (${w.he} bpm) : après un effort léger, le cœur a moins à redescendre, la récupération paraît donc plus faible. Elle compte surtout après un effort soutenu.</p>`}
    <p class="mute small">Plus le cœur ralentit vite après l'effort, mieux il est entraîné. Repères : moins de 12 bpm, récupération lente ; 12 à 20, correcte ; 20 à 30, bonne ; plus de 30, excellente. Arden l'estime à partir de ta FC minute par minute ; elle progresse avec l'endurance. Une récupération durablement lente mérite d'en parler à ton médecin.</p></div>`}
  else rec=`<h3 class="ms-sec">Récupération cardiaque</h3><div class="panel"><p class="small">${!any&&S.health.src!=='hk'?'Réimporte ton export Apple Santé : Arden calculera la récupération cardiaque de tes entraînements.':cv&&!cv[1].slice(min+2,min+5).some(Boolean)?'La montre n\'a pas mesuré ton pouls dans la minute qui a suivi la fin. La prochaine fois, garde-la au poignet 2 minutes après avoir arrêté l\'entraînement.':w.hr&&w.hr<(num(H(d).rhr)||60)+.4*((num(S.health.hrmax)||190)-(num(H(d).rhr)||60))?'L\'effort était trop léger pour mesurer une récupération : elle se calcule après un effort soutenu.':'Pas assez de mesures du pouls juste après la fin pour la calculer. Garde ta montre au poignet 2 minutes après avoir arrêté l\'entraînement.'}</p></div>`}
 /* contenu noté dans Arden */
 const body=k==='mu'&&(s.ex||[]).length?`<h3 class="ms-sec">Exercices</h3><div class="panel mstats">${s.ex.map(x=>{const t=x.sets.reduce((b,y)=>b+num(y.w)*num(y.r),0);return `<div class="mrow wex"><span><b>${esc(x.n)}</b><small>${esc(x.sets.filter(y=>num(y.r)>0).map(setTxt).join(' · ')||'—')}</small></span><b>${t?U(r0(t),'kg'):''}</b></div>`}).join('')}</div>`:'';
 const note=s?.note?`<h3 class="ms-sec">Note</h3><div class="panel"><p>${esc(s.note)}</p></div>`:'';
 /* comparaison avec l'entraînement précédent du même type */
 let cmp='';{const same=histEntries().filter(x=>x.d<d||(x.d===d&&x.st<e.st&&x.st>=0)).find(x=>x.k===k&&(k==='mu'||wkName(x)===wkName(e)));
  if(same){const sm=same.k==='mu'?num(same.s.dur)||num(same.w?.min):same.k==='sp'?num(same.s.min)||num(same.w?.min):num(same.w.min),sw=same.w,skm=same.k==='sp'?num(same.s.km)||num(sw?.km):num(sw?.km);
   const dl=(a,b,u,inv)=>{if(!a||!b)return'';const x=Math.round((a-b)*10)/10;return x?` <small class="${(inv?x<0:x>0)?'up':'mute'}">${x>0?'+':''}${fx(x)} ${u}</small>`:''};
   const rows=[row('Durée',min&&sm?`${r0(min)} min${dl(min,sm,'min')}`:''),row('Distance',km&&skm?`${fx(km)} km${dl(km,skm,'km')}`:''),row('FC moyenne',w?.hr&&sw?.hr?`${w.hr} bpm${dl(w.hr,sw.hr,'bpm',1)}`:''),row('Récupération',w?.rc!=null&&sw?.rc!=null?`${w.rc} bpm${dl(w.rc,sw.rc,'bpm')}`:''),row('Tonnage',k==='mu'&&ton&&same.s?.ex?(()=>{const t2=same.s.ex.reduce((a,x)=>a+x.sets.reduce((b,y)=>b+num(y.w)*num(y.r),0),0);return t2?`${fx(ton/1000)} t${dl(ton/1000,t2/1000,'t')}`:''})():'')].join('');
   if(rows)cmp=`<h3 class="ms-sec">Par rapport au ${dShort(same.d)}</h3><div class="panel mstats">${rows}</div>`}}
 const acts=s?`<div class="row wact">${k==='mu'?`<button type="button" class="btn small" data-act="edit" data-id="${esc(s.id)}">Modifier</button>`:''}<button type="button" class="btn small ghost" data-act="delSess" data-id="${esc(s.id)}">Supprimer</button></div>`:'<p class="mute small wsrc">Importé d\'Apple Santé.</p>';
 el.innerHTML=hd+hr+rec+body+note+cmp+acts;
 if(cv)setFig('#wfig',{type:'wk',h:cv[1],st:w.st,min:Math.max(1,Math.round(num(w.min))),hmax:num(S.health.hrmax)||190,rc:w.rc,he:w.he});
 if(msKind==='wk')msBar()}

/* ---------- nutrition ---------- */
/* Pensée pour qu'on tienne dans la durée : ce qu'il reste d'abord, les repas ensuite, et tout s'ajoute en un toucher
   (récents, favoris, « comme hier ») ; chercher ou peser n'est jamais obligatoire. */
const MEALC={'Petit-déjeuner':'var(--str)','Déjeuner':'var(--nut)','Collation':'var(--mind)','Dîner':'var(--slp)'};
const MEALIC={'Petit-déjeuner':'<path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M9 4c-.6 1 .6 2 0 3M12.5 4c-.6 1 .6 2 0 3"/>','Déjeuner':'<path d="M4 11h16a8 8 0 0 1-16 0zM9 7c0-2 1.5-3 3-3s3 1 3 3"/>','Collation':'<path d="M12 7c-3-2.5-7-.5-7 4 0 4 3 9 5 9 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-5 5-9 0-4.5-4-6.5-7-4zM12 7c0-2 1-3.5 3-4"/>','Dîner':'<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>'};
const frac=n=>{const r=Math.round(n*4)/4,i=Math.floor(r),f=r-i,F={0:'',0.25:'¼',0.5:'½',0.75:'¾'}[f];return i?(F?i+F:String(i)):F||'0'};
/* « 1 pomme », « 2 × pomme », ou « 150 g » */
function qtyTxt(x){const q=num(x.q);if(!q)return'';if(x.u&&num(x.sv)>0){const c=q/num(x.sv);if(Math.abs(c*4-Math.round(c*4))<.01){const u=String(x.u).replace(/^(1|½|¼|2) (de |d')?/,'');return c===1?x.u:`${frac(c)} × ${u}`}}return fx(q)+(x.ml?' ml':' g')}
const itemName=x=>String(x.n||'Aliment').replace(/ \(\d+([,.]\d+)? g\)$/,'');
/* aliments notés ces 30 derniers jours, du plus récent au plus ancien, sans doublon ; ceux du même repas d'abord */
function recentItems(meal,n=12){const seen=new Set(),A=[],B=[];for(let i=0;i<30;i++){const its=dayIt(addD(today(),-i)).slice().reverse();
  for(const x of its){const k=plain(itemName(x))+'|'+num(x.q);if(seen.has(k))continue;seen.add(k);(x.m===meal?A:B).push(x)}}
 /* au petit-déjeuner, pas de haricots verts : dès qu'il y a 3 récents de ce repas, on ne montre qu'eux */
 return(A.length>=3?A:[...A,...B]).slice(0,n)}
const cleanItem=x=>{const o={n:itemName(x),p:num(x.p),k:Math.round(kcalOf(x))};for(const f of ['g','l','q','sv','ml'])if(num(x[f]))o[f]=num(x[f]);if(x.u)o.u=String(x.u);if(Array.isArray(x.c))o.c=x.c.map(num);if(x.b)o.b=String(x.b);if(/^\d{8,14}$/.test(x.id||''))o.id=String(x.id);return o};
/* « Mes repas » : un repas entier enregistré (plusieurs aliments), à rajouter en un toucher, n'importe quel jour */
const combos=()=>S.set.combos||(S.set.combos=[]);
async function saveCombo(m){const L=dayIt(S.day).filter(x=>x.m===m);if(!L.length)return;
 $$('#dlg .dlgin').forEach(x=>x.remove());
 const p=ask('Enregistrer ce repas',`${L.length} aliment${L.length>1?'s':''} · ${r0(L.reduce((a,x)=>a+kcalOf(x),0))} kcal. Tu le retrouveras dans « Mes repas », à rajouter d'un toucher.`,[['cancel','Annuler'],['ok','Enregistrer','pri']]);
 const w=document.createElement('label');w.className='dlgin dlgtx';w.innerHTML=`<input id="dlgn" enterkeyhint="done" autocomplete="off" maxlength="40" placeholder="Nom du repas" aria-label="Nom du repas" value="${esc('Mon '+m.toLowerCase())}">`;
 $('#dlgm').after(w);const inp=$('#dlgn');inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();closeDlg('ok')}});if(matchMedia('(pointer:fine)').matches)setTimeout(()=>{inp.focus();inp.select()},90);
 const k=await p,n=inp.value.trim();w.remove();if(k!=='ok')return;
 combos().unshift({id:nid(),n:n||m,items:L.map(cleanItem)});put.set();buzz('ok');toast(`« ${n||m} » enregistré dans Mes repas`);renderNutri()}
function pushItem(x,m){const d=S.day,o={...cleanItem(x),m:m||foodMeal||mealNow()};if(d===today())o.t=Date.now();getDay(d).items.push(o);put.day(d);return o}
function quickAdd(x,m){const o=pushItem(x,m),d=S.day,D=getDay(d),k=D.items.length-1;buzz('ok');renderNutri();if(msKind==='food')renderFoodSearch();
 toast(`${o.n} · ${r0(o.k)} kcal`,()=>{const i=D.items.indexOf(o);if(i>=0)D.items.splice(i,1);put.day(d);renderNutri();if(msKind==='food')renderFoodSearch()});return k}
/* arc des calories : mangé sur l'objectif, le reste en grand au centre */
function kcalArc(eat,goal){const r=78,cx=100,cy=100,p=goal?clamp(eat/goal,0,1):0,over=goal&&eat>goal?clamp((eat-goal)/goal,0,.25):0,id=uid('ka');
 return `<svg viewBox="0 0 200 178" class="karc" aria-hidden="true"><defs><linearGradient id="${id}g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" style="stop-color:color-mix(in oklab,var(--nut) 80%,#000)"/><stop offset="1" style="stop-color:color-mix(in oklab,var(--nut) 70%,#fff)"/></linearGradient></defs>
 <path d="${arcPath(cx,cy,r,GA0,GA0+GSPAN)}" fill="none" stroke="var(--nut)" stroke-opacity=".14" stroke-width="16" stroke-linecap="round"/>
 ${p>0?`<path d="${arcPath(cx,cy,r,GA0,GA0+GSPAN)}" fill="none" stroke="url(#${id}g)" stroke-width="16" stroke-linecap="round" class="kfill" pathLength="100" style="--len:${(p*100).toFixed(1)}"/>`:''}
 ${over>0?`<path d="${arcPath(cx,cy,r,GA0,GA0+GSPAN*over)}" fill="none" stroke="var(--str)" stroke-width="16" stroke-linecap="round" opacity=".9"/>`:''}
 ${p>0?(()=>{const a=GA0+GSPAN*(over>0?over:p);return `<circle cx="${(cx+r*Math.cos(a)).toFixed(2)}" cy="${(cy+r*Math.sin(a)).toFixed(2)}" r="3.4" fill="#fff" opacity=".92"/>`})():''}</svg>`}
const MEALDEF=[...MEALS];
function renderNutri(){if(S.day===today())widgetSoon();const d=S.day,D=S.days[d]||{},it=D.items||[],Pr=sum(it,'p'),G=sum(it,'g'),Li=sum(it,'l'),K=it.reduce((a,x)=>a+kcalOf(x),0),T=num(S.set.prot),KT=num(S.set.kcal),isT=d===today();
 const left=KT-K,bn=burnOf(d),rest=Math.max(0,KT-T*4),cRef=rest*.55/4,lRef=rest*.45/9;
 const mbar=(lab,v,ref,c,txt)=>`<div class="mac" style="--c:${c}"><span>${lab}</span><i><b style="width:${ref?clamp(v/ref*100,0,100).toFixed(1):0}%"></b></i><em>${txt}</em></div>`;
 $('#nhero').innerHTML=`<div class="kwrap">${kcalArc(K,KT)}<div class="kmid"><b class="kv">${K&&left<0?'+'+r0(-left):r0(Math.max(0,left))}</b><span>${!KT?'kcal':left<0?'kcal au-dessus':isT?'kcal restantes':'kcal sous l\'objectif'}</span>${bn?`<small class="kburn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.8 3.8 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.2 2.4-6 .9 1.3 1.8 1.9 2.9 2.2-.3-2.5-.6-4.6.2-7.2z"/></svg>${r0(bn.total)} dépensées</small>`:''}</div></div>
  <div class="kst"><div><b>${r0(K)}</b><span>mangé</span></div><div><b>${r0(KT)}</b><span>objectif</span></div><div><b>${bn?(K-bn.total>0?'+':K-bn.total<0?'−':'')+r0(Math.abs(K-bn.total)):'–'}</b><span>bilan</span></div></div>
  <div class="macs">${trackProt()?mbar('Protéines',Pr,T,'var(--nut)',`<b>${r0(Pr)}</b> / ${r0(T)} g`):mbar('Protéines',Pr,KT*.15/4,'var(--nut)',`<b>${r0(Pr)}</b> g`)}${mbar('Glucides',G,cRef,'var(--wat)',`<b>${r0(G)}</b> g`)}${mbar('Lipides',Li,lRef,'var(--str)',`<b>${r0(Li)}</b> g`)}</div>`;
 const byM={};it.forEach((x,k)=>{const m=MEALS.includes(x.m)?x.m:'Collation';(byM[m]||(byM[m]=[])).push([x,k])});
 const y=dayIt(addD(d,-1));
 $('#meals').innerHTML=MEALDEF.map(m=>{const L=byM[m]||[],mk=L.reduce((a,[x])=>a+kcalOf(x),0),mp=L.reduce((a,[x])=>a+num(x.p),0),ym=y.filter(x=>x.m===m);
  const empty=!L.length?`<div class="mempty">${ym.length?`<button type="button" class="mchip" data-act="likey" data-m="${esc(m)}"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg>Comme hier · ${r0(ym.reduce((a,x)=>a+kcalOf(x),0))} kcal</button>`:''}${recentItems(m,6).filter(x=>x.m===m).slice(0,ym.length?2:3).map(x=>`<button type="button" class="mchip" data-act="radd" data-m="${esc(m)}" data-r="${esc(JSON.stringify(cleanItem(x)))}">+ ${esc(itemName(x))}</button>`).join('')}</div>`:'';
  return `<div class="panel meal" style="--c:${MEALC[m]}"><div class="mh2"><i class="mi"><svg viewBox="0 0 24 24">${MEALIC[m]}</svg></i><span><b>${m}</b><small>${L.length?`${r0(mk)} kcal${trackProt()?` · ${r0(mp)} g de protéines`:''}`:'rien de noté'}</small></span><button type="button" class="madd" data-act="foodadd" data-m="${esc(m)}" aria-label="Ajouter au ${esc(m.toLowerCase())}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></div>
   ${L.length?`<ul class="mitems">${L.map(([x,k])=>`<li><button type="button" class="mit" data-act="fedit" data-k="${k}">${thumb(x)}<span><b>${esc(capF(nmBr(x)[0]))}</b><small>${esc([nmBr(x)[1],qtyTxt(x),num(x.p)?fx(num(x.p))+' g de protéines':''].filter(Boolean).join(' · '))}</small></span><em>${r0(kcalOf(x))}</em></button></li>`).join('')}</ul>${L.length>=2&&!combos().some(c=>c.items.length===L.length&&c.items.every((y,i)=>y.n===itemName(L[i][0])))?`<button type="button" class="mchip msave" data-act="cmbsave" data-m="${esc(m)}"><svg viewBox="0 0 24 24"><path d="M6 4h12v16l-6-4-6 4z"/></svg>Enregistrer ce repas</button>`:''}`:empty}</div>`}).join('');
 // eau, compléments, poids
 const wat=num(D.w)||num(H(d).wa),wt=num(S.set.water),tk=D.sup||[];
 $('#nwat').innerHTML=`<div class="wrow"><span class="wl"><i><svg viewBox="0 0 24 24"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg></i><span><b>${fx(wat/1000)} <small>/ ${fx(wt/1000)} L</small></b><small>eau</small></span></span><span class="wbtn"><button type="button" class="btn small" data-act="water" data-v="-250" aria-label="Retirer 25 cl">−</button><button type="button" class="btn small" data-act="water" data-v="250">+25 cl</button><button type="button" class="btn small" data-act="water" data-v="500">+50 cl</button></span></div>
  <div class="bar wb" style="--c:var(--wat)"><i style="width:${Math.min(100,wat/wt*100)}%"></i></div>
  ${S.set.sups.length?`<p class="nsub">Compléments du jour</p><div class="chips sups">${S.set.sups.map(s=>`<button class="chip ${tk.includes(s)?'on':''}" data-act="sup" data-s="${esc(s)}">${tk.includes(s)?'✓ ':''}${esc(s)}</button>`).join('')}</div>`:''}
  <label class="bwrow"><span>Poids du matin</span><span class="bwi"><input id="bw" inputmode="decimal" placeholder="–" aria-label="Poids du matin en kilos"> kg</span></label>`;
 const bw=$('#bw');bw.value=has(D.bw)?String(D.bw).replace('.',','):'';
 // la semaine : régularité d'abord, sans jugement
 const wd=(new Date(d+'T12:00').getDay()+6)%7,mon=addD(d,-wd),days=[0,1,2,3,4,5,6].map(i=>{const k=addD(mon,i),its=dayIt(k);return{k,c:its.reduce((a,x)=>a+kcalOf(x),0),n:its.length,fut:k>today()}});
 let st=0;for(let i=dayIt(today()).length?0:1;i<400;i++){if(dayIt(addD(today(),-i)).length)st++;else break}
 const mx=Math.max(KT*1.3,...days.map(x=>x.c)),noted=days.filter(x=>x.n).length;
 $('#nweek').innerHTML=`<div class="ph"><h2>Cette semaine</h2><span class="mute small">${st>=2?`${st} jours notés d'affilée`:`${noted} jour${noted>1?'s':''} noté${noted>1?'s':''}`}</span></div>
  <div class="wkb">${days.map(x=>`<button type="button" class="wkd${x.k===d?' on':''}" data-act="dpick" data-d="${x.k}"${x.fut?' disabled':''}><i><b style="height:${x.c?clamp(x.c/mx*100,6,100):0}%"></b><u style="bottom:${KT/mx*100}%"></u></i><span>${'LMMJVSD'[(new Date(x.k+'T12:00').getDay()+6)%7]}</span></button>`).join('')}</div>
  <p class="mute small wkt">${(()=>{/* la moyenne ne compte que les journées terminées : aujourd'hui n'est pas fini */const fin=days.filter(x=>x.n&&x.k<today());return fin.length?`Moyenne : ${r0(avg(fin.map(x=>x.c)))} kcal par jour noté (journées terminées). Le trait marque ton objectif.`:noted?'Ta moyenne s\'affichera demain, une fois la journée terminée. Le trait marque ton objectif.':'Note un repas par jour pour voir ta semaine se dessiner.'})()}</p>`;
 // analyse détaillée
 const Wn=weights(),wkk=Object.keys(Wn).sort(),wtn=wkk.length?wAvg(Wn,wkk[wkk.length-1]):null;
 const L=[];for(let i=13;i>=0;i--){const k=addD(d,-i),its=dayIt(k);L.push({k,p:sum(its,'p'),c:its.reduce((a,x)=>a+kcalOf(x),0),has:its.length>0})}
 const hv=L.filter(x=>x.has),mp=Math.max(T*1.25,...L.map(x=>x.p));
 $('#nk').innerHTML=hv.length?`<div><b>${r0(avg(hv.map(x=>x.p)))} g</b><span>protéines / jour</span></div><div><b>${r0(avg(hv.map(x=>x.c)))}</b><span>kcal / jour</span></div><div><b>${hv.filter(x=>x.p>=T).length} / ${hv.length}</b><span>jours à l'objectif</span></div>`:'';
 const td=tdeeEst(),gw=num(S.set.goalw),ab=[];for(let i=1;i<=14;i++){const h2=H(addD(today(),-i));if(h2.bs||h2.ac)ab.push(num(h2.bs)+num(h2.ac))}const apl=avg(ab);
 $('#tdee').innerHTML=td?`<div class="kpis"><div><b>${r0(td.t)} kcal</b><span>besoins réels par jour</span></div><div><b>${r0(td.intake)} kcal</b><span>apport moyen (${td.n} jours notés)</span></div><div><b>${sg(Math.round(td.wk*100)/100)} kg</b><span>par semaine (tendance du poids)</span></div>${apl?`<div><b>${r0(apl)} kcal</b><span>dépense selon la montre</span></div>`:''}</div><p class="small">Calculée à partir de ce que tu manges et de la pente de ton poids sur 3 semaines (1 kg ≈ 7 700 kcal). Fiable seulement si tu notes tout ce que tu manges les jours renseignés.${gw&&wtn?` Pour aller vers ${fx(gw)} kg, vise environ <b>${r0(Math.max(td.t+(gw>wtn?300:-450),bmrInfo().v||1500))} kcal par jour</b>.`:''}${apl&&Math.abs(apl-td.t)>250?` La montre ${apl>td.t?'surestime':'sous-estime'} ta dépense d'environ ${r0(Math.abs(apl-td.t))} kcal.`:''}</p>`:'<p class="mute small">Note tes repas au moins 10 jours sur 3 semaines et pèse-toi régulièrement : l\'appli calculera ta dépense réelle.</p>';
 $('#prot14').innerHTML=L.map(x=>`<div class="hrow ${x.p>=T?'ok':''}" style="--c:var(--nut)" data-tip="${esc(x.has?`${dLong(x.k)}\n${r0(x.p)} g de protéines\n${r0(x.c)} kcal`:dLong(x.k)+' : rien de noté')}"><span>${dWk(x.k)}</span><div class="bar"><i style="width:${x.p/mp*100}%"></i><b class="tg" style="left:${T/mp*100}%"></b></div><span class="num">${x.has?r0(x.p)+' g':'–'}</span></div>`).join('')}
function delFood(k){const d=S.day,D=getDay(d),x=D.items.splice(k,1)[0];put.day(d);renderNutri();buzz('light');toast(`${itemName(x)} retiré`,()=>{getDay(d).items.splice(k,0,x);put.day(d);renderNutri()})}

/* ---------- tendances ---------- */
 /* état d'un repère du bilan en symbole : coche (au vert), trait (moyen, à améliorer), attention */
 const mkSt=st=>st[1]==='var(--rec)'?'ok':st[1]==='var(--bad)'?'warn':st[1]==='var(--str)'?'mid':'';
 function renderMarkers(){const m=markers(),gm=m.filter(x=>x.st[1]==='var(--rec)'),wm=m.filter(x=>x.st[1]==='var(--bad)'||x.st[0]==='À améliorer');$('#vd-mk').innerHTML=m.length?`<b>${gm.length} repère${gm.length>1?'s':''} sur ${m.length}</b> au vert${wm.length?`. À travailler : ${esc(wm.slice(0,2).map(x=>x.t.toLowerCase()).join(', '))}`:''}.`:'';$('#mkrs').innerHTML=m.length?m.map(x=>`<div class="mkr"><div class="t2"><span>${pill(icFor(x.t))}${x.t}</span><span class="st" style="--c:${x.st[1]}">${stIco(mkSt(x.st))}${x.st[0]}</span></div><b>${esc(x.v)}</b><p>${x.p}</p></div>`).join('')+(m.length>4?`<button type="button" class="btn mall" data-act="showall" data-t="#mkrs">Afficher les ${m.length} repères</button>`:''):'<p class="mute small">'+IMP('Importe Apple Santé et note ton poids pour obtenir ton bilan.','Connecte Apple Santé et note ton poids pour obtenir ton bilan.')+'</p>';
 const R14=k=>{let n=0;for(let i=0;i<14;i++)if(k(addD(today(),-i)))n++;return n};let streak=0;for(let i=0;i<400;i++){const d=addD(today(),-i);const j=J(d);if(j.mood||j.energy||j.stress||j.sore)streak++;else if(i>0)break}
 const W=weights(),L=hLast(),rs=[['Nuits suivies',R14(d=>H(d).sl),'montre portée la nuit'],['Repas notés',R14(d=>dayIt(d).length),'jours avec nutrition'],['Check-ins',R14(d=>J(d).mood||J(d).energy),'jours remplis'],['Pesées',R14(d=>W[d]),'jours pesés']];
 $('#rig').innerHTML=rs.map(([t,n,s])=>`<div class="stat"><b style="color:${n>=11?'var(--rec)':n>=6?'var(--str)':'var(--bad)'}">${n} <small>/ 14</small></b><span>${t} · ${s}</span></div>`).join('')+`<div class="stat"><b>${streak} <small>j</small></b><span>série de check-ins en cours</span></div>`+(L?`<div class="stat"><b>${dShort(L)}</b><span>dernières données Apple${today()>addD(L,3)?IMP(' : pense à réimporter',' : synchronise Apple Santé'):''}</span></div>`:'')}
function renderTrends(){renderMarkers();renderFitCard();renderRecap();const e=today(),s0=addD(e,-6),p0=addD(e,-13),p1=addD(e,-7);$('#wkr').textContent=`du ${dShort(s0)} au ${dShort(e)}, vs les 7 jours d'avant`;
 const rng=(a,b)=>{const r=[];for(let d=a;d<=b;d=addD(d,1))r.push(d);return r},A=rng(s0,e),B=rng(p0,p1);
 const hv=(ds,k)=>avg(ds.map(d=>num(H(d)[k])).filter(x=>x>0)),sc=(ds,f)=>avg(ds.map(f).filter(x=>x!=null));
 const nut=(ds,f)=>avg(ds.filter(d=>dayIt(d).length).map(f));
 const tr=ds=>{let n=0,m=0,t=0;for(const d of ds){const x=dayTrain(d);n+=x.mu.length+x.sp.length+x.ap.length;m+=x.min;for(const s of x.mu)t+=(s.ex||[]).reduce((a,y)=>a+y.sets.reduce((b,z)=>b+num(z.w)*num(z.r),0),0)}return{n,m,t}};
 const W=weights(),jm=(ds,k)=>avg(ds.map(d=>J(d)[k]).filter(Boolean)),ta=tr(A),tb=tr(B);
 const rows=[['Énergie',sc(A,d=>recovery(d)?.s),sc(B,d=>recovery(d)?.s),v=>r0(v)+' %',1,3],['Dépense moyenne',sc(A,effortOf),sc(B,effortOf),r0,0,3],['Score de sommeil',sc(A,d=>sleepScore(d)?.s),sc(B,d=>sleepScore(d)?.s),r0,1,3],['Sommeil moyen',hv(A,'sl'),hv(B,'sl'),fmtSl,1,15],['VFC nocturne',avg(A.map(nhrv).filter(Boolean)),avg(B.map(nhrv).filter(Boolean)),v=>r0(v)+' ms',1,2],['FC au repos',hv(A,'rhr'),hv(B,'rhr'),v=>r0(v)+' bpm',-1,1],['Stress estimé',hv(A,'stz'),hv(B,'stz'),r0,-1,5],['Pas par jour',hv(A,'st'),hv(B,'st'),r0,1,500],['Séances',ta.n,tb.n,r0,1,1],['Temps d\'entraînement',ta.m,tb.m,v=>r0(v)+' min',1,20],['Tonnage muscu',trackMu()?ta.t:null,trackMu()?tb.t:null,v=>fx(v/1000)+' t',1,500],['Protéines / jour',trackProt()?nut(A,d=>sum(dayIt(d),'p')):null,trackProt()?nut(B,d=>sum(dayIt(d),'p')):null,v=>r0(v)+' g',1,5],['Calories / jour',nut(A,d=>dayIt(d).reduce((a,x)=>a+kcalOf(x),0)),nut(B,d=>dayIt(d).reduce((a,x)=>a+kcalOf(x),0)),r0,0,100],['Poids (moy. 7 j)',wAvg(W,e),wAvg(W,p1),v=>fx(v)+' kg',0,.2],['Humeur',jm(A,'mood'),jm(B,'mood'),v=>fx(v)+' / 5',1,.3],['Énergie',jm(A,'energy'),jm(B,'energy'),v=>fx(v)+' / 5',1,.3],['Stress ressenti',jm(A,'stress'),jm(B,'stress'),v=>fx(v)+' / 5',-1,.3]];
 $('#week').innerHTML=`<table><thead><tr><th>Mesure</th><th class="num">Cette semaine</th><th class="num">Semaine d'avant</th><th class="num">Évolution</th></tr></thead><tbody>${rows.map((r,i)=>[...r,[0,1,2,3,7,8,9,13].includes(i)]).filter(r=>r[1]!=null||r[2]!=null).map(([l,a,b,f,dir,th,ess])=>{let ev='–';if(a!=null&&b!=null){const df=a-b;ev=Math.abs(df)<th?'stable':`<span class="${dir===0?'':(df*dir>0?'gd':'dn')}">${df>0?'▲':'▼'} ${f(Math.abs(df))}</span>`}return `<tr${ess?'':' class="adv-s"'}><td>${l}</td><td class="num" data-l="Cette semaine">${a!=null?f(a):'–'}</td><td class="num" data-l="Semaine d'avant">${b!=null?f(b):'–'}</td><td class="num" data-l="Évolution">${ev}</td></tr>`}).join('')}</tbody></table>`;
 {const R=rows.filter(r=>r[1]!=null&&r[2]!=null&&r[4]!==0&&Math.abs(r[1]-r[2])>=r[5]),up=R.filter(r=>(r[1]-r[2])*r[4]>0).map(r=>r[0].toLowerCase()),dn=R.filter(r=>(r[1]-r[2])*r[4]<0).map(r=>r[0].toLowerCase()),uq=a=>[...new Set(a)];
  $('#vd-wk').innerHTML=R.length?`Par rapport à la semaine d'avant : <b>${up.length} en progrès</b>${up.length?` (${esc(uq(up).slice(0,3).join(', '))})`:''}${dn.length?`, ${dn.length} en recul (${esc(uq(dn).slice(0,3).join(', '))})`:''}.`:'Pas encore deux semaines à comparer.'}
 const ins=insights();$('#insights').innerHTML=ins.length?ins.map(x=>`<li style="--c:${x.c}"><div><b>${x.t}</b><span>${x.s}</span></div></li>`).join(''):'<li style="--c:var(--line)"><div><b>Pas encore assez de données croisées.</b><span>'+IMP('Importe Apple Santé et remplis ton check-in quelques semaines.','Connecte Apple Santé et remplis ton check-in quelques semaines.')+'</span></div></li>';
 const fr=addD(e,-60),js=k=>{const o=[];for(let d=fr;d<=e;d=addD(d,1)){const v=[];for(let i=0;i<7;i++){const x=J(addD(d,-i))[k];if(x)v.push(x)}if(J(d)[k]&&v.length)o.push({x:d,y:Math.round(avg(v)*100)/100})}return o};
 setFig('#fj',{marks:dayMarks(fr,e,{night:1,train:false}),tf:v=>fx(v)+' / 5',series:[{name:'Humeur',avg:true,pts:js('mood'),col:'var(--mind)',last:true},{name:'Vitalité',avg:true,pts:js('energy'),col:'var(--nut)',last:true},{name:'Stress ressenti',pts:js('stress'),col:'var(--bad)',last:true}],ymin:1,ymax:5,empty:'Remplis ton check-in pour voir cette courbe'});
 renderBody()}
function insights(){const e=hLast()||today(),from=addD(e,-120),out=[],T=num(S.set.sleep),days=[];for(let d=from;d<=e;d=addD(d,1))days.push(d);
 const cmp=(A,B,f)=>{const a=A.map(f).filter(x=>x!=null&&x>0),b=B.map(f).filter(x=>x!=null&&x>0);if(a.length<5||b.length<5)return null;const ma=avg(a),mb=avg(b),se=Math.sqrt(sdv(a)**2/a.length+sdv(b)**2/b.length);return Math.abs(ma-mb)>2*se?{a:ma,b:mb,na:a.length,nb:b.length}:null};
 const pct=(x,y)=>Math.round((x/y-1)*100),hv=nhrv;
 const good=days.filter(d=>num(H(d).sl)>=T),bad=days.filter(d=>H(d).sl&&num(H(d).sl)<T-45);
 let r=cmp(good,bad,hv);if(r&&Math.abs(pct(r.a,r.b))>=5)out.push({c:'var(--mind)',t:`Après une nuit d'au moins ${fmtSl(T)}, ta VFC est ${pct(r.a,r.b)>0?'plus haute':'plus basse'} de ${Math.abs(pct(r.a,r.b))} %.`,s:`${r0(r.a)} contre ${r0(r.b)} ms après les nuits de moins de ${fmtSl(T-45)} (${r.na} et ${r.nb} nuits).`});
 const hi=days.filter(d=>(effortOf(d)||0)>=70),lo=days.filter(d=>{const x=effortOf(d);return x!=null&&x<35});
 r=cmp(hi,lo,d=>recovery(addD(d,1))?.s);if(r&&Math.abs(r.a-r.b)>=4)out.push({c:'var(--eff)',t:`Après une dépense de 70 ou plus, ton énergie du lendemain est ${r.a<r.b?'plus basse':'plus haute'} de ${r0(Math.abs(r.a-r.b))} points.`,s:`${r0(r.a)} % contre ${r0(r.b)} % après les journées calmes (${r.na} et ${r.nb} jours). Prévois une journée plus légère après tes grosses séances.`});
 r=cmp(hi,lo,d=>num(H(addD(d,1)).sl)||null);if(r&&Math.abs(r.a-r.b)>=10)out.push({c:'var(--slp)',t:`Les jours de forte dépense, tu dors ${fmtSl(Math.abs(r.a-r.b))} ${r.a>r.b?'de plus':'de moins'} la nuit suivante.`,s:`${fmtSl(r.a)} contre ${fmtSl(r.b)} (${r.na} et ${r.nb} nuits).`});
 const late=days.filter(d=>has(H(d).sb)&&H(d).sb>=750),early=days.filter(d=>has(H(d).sb)&&H(d).sb<=690);
 r=cmp(late,early,d=>num(H(d).sl)||null);if(r&&Math.abs(r.a-r.b)>=10)out.push({c:'var(--slp)',t:`Te coucher après 00:30 te coûte en moyenne ${fmtSl(Math.abs(r.b-r.a))} de sommeil.`,s:`${fmtSl(r.a)} contre ${fmtSl(r.b)} avant 23:30 (${r.na} et ${r.nb} nuits).`});
 r=cmp(late,early,d=>sleepScore(d)?.s);if(r&&Math.abs(r.a-r.b)>=5)out.push({c:'var(--slp)',t:`Ton score de sommeil perd ${r0(Math.abs(r.b-r.a))} points quand tu te couches tard.`,s:`${r0(r.a)} contre ${r0(r.b)}.`});
 const st=num(S.set.steps),act=days.filter(d=>num(H(d).st)>=st),sed=days.filter(d=>H(d).st&&num(H(d).st)<st*0.6);
 r=cmp(act,sed,d=>sleepScore(addD(d,1))?.s);if(r&&Math.abs(r.a-r.b)>=4)out.push({c:'var(--eff)',t:`Quand tu dépasses ${r0(st)} pas, ton score de sommeil suivant est ${r.a>r.b?'meilleur':'moins bon'} de ${r0(Math.abs(r.a-r.b))} points.`,s:`Comparé aux jours sous ${r0(st*0.6)} pas (${r.na} et ${r.nb} nuits).`});
 const sh=days.filter(d=>num(H(d).stz)>=25),sl2=days.filter(d=>has(H(d).stz)&&num(H(d).stz)<10);
 r=cmp(sh,sl2,d=>hv(addD(d,1)));if(r&&Math.abs(pct(r.a,r.b))>=5)out.push({c:'var(--str)',t:`Après une journée stressante, ta VFC de la nuit est ${pct(r.a,r.b)<0?'plus basse':'plus haute'} de ${Math.abs(pct(r.a,r.b))} %.`,s:`${r0(r.a)} contre ${r0(r.b)} ms (${r.na} et ${r.nb} jours).`});
 for(const tag of S.set.tags){const w=days.filter(d=>(J(d).tags||[]).includes(tag)),wo=days.filter(d=>J(d).mood&&!(J(d).tags||[]).includes(tag));if(w.length<5)continue;
  const t1=cmp(w,wo,d=>hv(addD(d,1))),a=t1&&t1.a,b=t1&&t1.b;
  if(a&&b&&Math.abs(pct(a,b))>=5)out.push({c:'var(--mind)',t:`Les jours « ${esc(tag)} », ta VFC de la nuit suivante est ${pct(a,b)>0?'plus haute':'plus basse'} de ${Math.abs(pct(a,b))} %.`,s:`${r0(a)} contre ${r0(b)} ms (${w.length} jours étiquetés).`});
  const t2=cmp(w,wo,d=>sleepScore(addD(d,1))?.s),sa=t2&&t2.a,sb=t2&&t2.b;if(sa&&sb&&Math.abs(sa-sb)>=5)out.push({c:'var(--slp)',t:`« ${esc(tag)} » ${sa<sb?'abaisse':'améliore'} ton score de sommeil de ${r0(Math.abs(sa-sb))} points en moyenne.`,s:`${r0(sa)} contre ${r0(sb)}.`})}
 const te=cmp(good,bad,d=>J(d).energy||null),ea=te&&te.a,eb=te&&te.b;
 if(ea&&eb&&Math.abs(ea-eb)>=0.3)out.push({c:'var(--nut)',t:`Ta vitalité ressentie est de ${fx(ea)} / 5 après une bonne nuit, contre ${fx(eb)} après une nuit courte.`,s:'D\'après ton check-in.'});
 const n30=[];for(let i=0;i<30;i++){const d=addD(today(),-i);if(dayIt(d).length)n30.push(sum(dayIt(d),'p'))}
 if(n30.length>=5&&trackProt()){const ok=n30.filter(x=>x>=num(S.set.prot)).length;out.push({c:'var(--nut)',t:ok?`Objectif protéines atteint ${ok} jour${ok>1?'s':''} sur ${n30.length} notés ce mois-ci.`:`Protéines : ${r0(avg(n30))} g par jour en moyenne ce mois-ci, pour ${r0(S.set.prot)} g visés.`,s:ok?`Moyenne : ${r0(avg(n30))} g par jour pour ${r0(S.set.prot)} g visés.`:`Une source de protéines à chaque repas (skyr, œufs, poulet, légumineuses) rapproche vite de l'objectif.`})}
 const s7=vals('sl',e,7,0);if(s7.length>=5){const debt=s7.reduce((a,x)=>a+Math.max(0,T-x),0);if(debt>=60)out.push({c:'var(--slp)',t:`Dette de sommeil sur 7 nuits : ${fmtSl(debt)}.`,s:`Une ou deux nuits plus longues aident à la résorber.`})}
 const vb=nhrvBase(e),v3=avg([0,1,2].map(i=>nhrv(addD(e,-i))).filter(Boolean));if(vb&&v3&&v3<vb.m-vb.s)out.push({c:'var(--mind)',t:'Ta VFC nocturne est sous ta normale depuis plusieurs nuits.',s:`${r0(v3)} ms contre ${r0(vb.m)} ms habituellement. Signe de fatigue accumulée : allège l'entraînement et soigne ton sommeil.`});
 const ac=acwr(today());if(ac.r!=null&&(ac.r>1.5||ac.r<0.7))out.push({c:'var(--eff)',t:ac.r>1.5?`Ta charge d'entraînement a bondi : ratio ${f2(ac.r)}.`:`Ta charge d'entraînement est en baisse : ratio ${f2(ac.r)}.`,s:ac.r>1.5?'Une hausse brutale augmente le risque de blessure.':'Normal après une semaine de repos ; sinon, reprends progressivement.'});
 const tb=base('tp',e,30),t3=[0,1,2].map(i=>H(addD(e,-i)).tp).filter(has);if(tb!=null&&t3.length>=2){const dv=avg(t3.map(num))-tb;if(dv>=0.4)out.push({c:'var(--hrt)',t:`Température au poignet en hausse : ${sg(Math.round(dv*100)/100)} °C.`,s:'Peut signaler un début d\'infection, une fatigue ou un repas tardif.'})}
 return out}
function renderBody(){const W=weights(),wk=Object.keys(W).sort(),L=hLast()||today(),gw=num(S.set.goalw);
 setFig('#fw',{unit:'kg',series:[{name:'Pesée',pts:wk.map(x=>({x,y:W[x]})),col:'var(--bod)',dots:true,line:false,r:2.5,op:.4},{name:'Moyenne 7 j',pts:wk.map(x=>({x,y:Math.round(wAvg(W,x)*10)/10})),col:'var(--bod)',last:true}],hline:gw||null,fmt:v=>fx(v),empty:''+IMP('Note ton poids avec le bouton +, ou importe Apple Santé','Note ton poids avec le bouton +, ou connecte Apple Santé')+''});
 $('#vd-bw').innerHTML='';
 if(wk.length){const ld=wk[wk.length-1],a=wAvg(W,ld),b=wAvg(W,addD(ld,-28)),c=wAvg(W,addD(ld,-84)),rate=b?(a-b)/4:null;let proj='';
  if(b)$('#vd-bw').innerHTML=Math.abs(a-b)<0.3?`<b>Poids stable</b> sur 4 semaines, autour de ${fx(a)} kg.`:`${a<b?'En baisse':'En hausse'} de <b>${fx(Math.abs(a-b))} kg</b> en 4 semaines (moyenne sur 7 jours : ${fx(a)} kg).`;
  if(gw&&rate){const left=gw-a;if(Math.abs(left)<0.3)proj=`<div><b class="gd">Atteint</b><span>objectif ${fx(gw)} kg</span></div>`;else if(left*rate>0){const w=left/rate;proj=`<div><b>${w>104?'dans plus de 2 ans':'vers le '+new Date(addD(ld,Math.round(w*7))+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}</b><span>tu atteindrais ${fx(gw)} kg à ce rythme</span></div>`}else proj=`<div><b class="dn">${fx(Math.abs(left))} kg</b><span>de l'objectif, tendance inverse</span></div>`}
  $('#bk').innerHTML=`<div><b>${fx(a)} kg</b><span>moyenne 7 j au ${dShort(ld)}</span></div>`+(b?`<div><b>${sg(a-b)} kg</b><span>4 semaines (${sg(rate)} kg/sem.)</span></div>`:'')+(c?`<div><b>${sg(a-c)} kg</b><span>12 semaines</span></div>`:'')+proj}else $('#bk').innerHTML='';
 const md=$('#mdate');if(!md.value)md.value=today();
 const ms=Object.keys(S.days).filter(d=>S.days[d].m&&Object.keys(S.days[d].m).length).sort().reverse();
 $('#mtab').innerHTML=ms.length?ms.slice(0,8).map((d,i)=>{const m=S.days[d].m,p=ms[i+1]?S.days[ms[i+1]].m:null;return `<li class="mli" data-act="mfedit" data-d="${d}" role="button" tabindex="0" aria-label="Mensurations du ${esc(dLong(d))}. Modifier"><span class="num">${dShort(d)}<br><span class="mute small">${d.slice(0,4)}</span></span><span class="mv">${MEAS.filter(([k])=>m[k]).map(([k,l])=>`<span>${l} <b>${fx(m[k])}</b>${p&&p[k]&&Math.abs(m[k]-p[k])>=0.05?` <small>${sg(m[k]-p[k])}</small>`:''}</span>`).join('')}</span><em aria-hidden="true">›</em></li>`}).join(''):'<li class="mute empty" style="display:block">Tour de taille, bras, cuisses : note-les une fois par mois pour voir ton corps changer.</li>';
 const bf=hKeys().filter(d=>H(d).bf).map(d=>({x:d,y:H(d).bf})),vo=hKeys().filter(d=>H(d).vo2).map(d=>({x:d,y:H(d).vo2}));
 setFig('#fb',{series:[{name:'Masse grasse',pts:bf,col:'var(--bod)',dots:bf.length<=40,last:true}],fmt:v=>fx(v)+' %',empty:'Pas de mesure de masse grasse'});
 $('#fk2').innerHTML=bf.length?`<div><b>${fx(bf[bf.length-1].y)} %</b><span>dernière mesure (${dShort(bf[bf.length-1].x)})</span></div>`+(wk.length?`<div><b>${fx((wAvg(W,bf[bf.length-1].x)||W[wk[wk.length-1]])*(1-bf[bf.length-1].y/100))} kg</b><span>masse maigre estimée</span></div>`:''):'<p class="mute small">Une balance connectée qui écrit dans Apple Santé remplit cette courbe.</p>';
 setFig('#fo',{unit:'ml/kg/min',series:[{name:'VO2 max',pts:vo,col:'var(--hrt)',dots:vo.length<=40,last:true}],empty:'Pas de VO2 max (mesurée en course ou marche extérieure)'});
 $('#vk').innerHTML=vo.length?`<div><b>${fx(vo[vo.length-1].y)}</b><span>ml/kg/min (${dShort(vo[vo.length-1].x)})</span></div>`+(vo.length>1?`<div><b>${sg(vo[vo.length-1].y-vo[0].y)}</b><span>depuis le ${dShort(vo[0].x)}</span></div>`:''):'';
 const m=$('#am').value,tg={st:num(S.set.steps),ex:num(S.set.exmin)}[m];
 const pa=dailyPts(d=>num(H(d)[m])||null,addD(L,-89),L);setFig('#fa',{zero:true,series:[{name:$('#am').selectedOptions[0].textContent,avg:true,last:true,pts:pa,col:'var(--eff)',dots:true,r:2.5,w:1.5}],hline:tg,empty:'Pas de données pour cette mesure'});
 const kk=(key,lab,f)=>{const a=winAvg(key,L,7),b=winAvg(key,L,30);return a==null?'':`<div><b>${f(a)}</b><span>${lab}, 7 j · 30 j : ${f(b)}</span></div>`};
 $('#ak').innerHTML=kk('st','pas / jour',r0)+kk('ac','kcal actives',r0)+kk('ex',"min d'exercice",r0)+kk('km','km / jour',fx)+kk('fl','étages',r0)}

/* ---------- plus ---------- */
const SUBT={forme:'Âge de forme',dossier:'Dossier médical',reglages:'Réglages',apple:'Apple Santé',donnees:'Sauvegarde et confidentialité',aide:'Comment Arden calcule'};
function quick(q){$('#sheet').hidden=true;setTimeout(()=>document.documentElement.style.setProperty('--hh',$('.top').offsetHeight+'px'),0);if(q==='close')return;const go=(h,fn)=>{if(location.hash!=='#'+h)location.hash=h;else route();setTimeout(fn||(()=>{}),150)};
 if(q==='mu'){if(!S.cur){if(!trackMu())startMode='sp';renderStart()}openSheet('seance')}
 else if(q==='food'){S.day=today();openFood(mealNow())}
 else if(q==='meas')go('tendances',()=>openMeas())
 else if(q==='bw')askWeight()
 else if(q==='ci'){S.day=today();renderCheckin();openSheet('checkin')}
 else if(q==='med'){psub='dossier';go('plus',()=>{renderPlus();openMed()})}
}

/* ouvre (ou referme) un formulaire replié derrière son bouton, et place le curseur dans son premier champ */
/* ---------- mensurations et dossier médical : des feuilles, pour noter comme pour modifier ---------- */
let formEdit=null;
const lastMeas=()=>{const ds=Object.keys(S.days).filter(d=>S.days[d].m&&Object.keys(S.days[d].m).length).sort();return ds.length?S.days[ds[ds.length-1]].m:null};
function openMeas(d){formEdit=d||null;const F=$('#mf'),last=lastMeas(),m=d&&S.days[d]&&S.days[d].m||{};F.reset();
 for(const [k] of MEAS){const i=$('#m-'+k);i.placeholder=last&&last[k]?fx(last[k]):'–';i.value=m[k]?fx(m[k]):''}
 $('#mdate').value=d||today();$('#mfdel').hidden=!d;openSheet('meas');if(!d&&matchMedia('(pointer:fine)').matches)$('#m-taille').focus()}
function openMed(id){const m=id&&S.med.find(x=>x.id===id);formEdit=m?id:null;const F=$('#medf');F.reset();
 $('#mt').value=m?m.type:'Rendez-vous';$('#md').value=m?m.date:today();$('#mti').value=m?m.title:'';$('#mw').value=m?m.who||'':'';$('#mn').value=m?m.next||'':'';$('#mno').value=m?m.note||'':'';
 $('#meddel').hidden=!m;$('#medcal').hidden=!(m&&(m.date>=today()||(m.next&&m.next>=today())));openSheet('med');if(!m&&matchMedia('(pointer:fine)').matches)$('#mti').focus()}
/* partager un fichier (feuille de partage d'iOS), sinon le télécharger */
async function shareFile(file,title,msg){
 if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title});return true}catch(e){if(e&&e.name==='AbortError')return false}}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);if(msg)toast(msg);return true}
/* un rendez-vous (ou son rappel) dans le calendrier de l'appareil : un fichier .ics, avec une alerte la veille */
/* Résumé pour le médecin : une page imprimable (ou enregistrée en PDF depuis la feuille d'impression d'iOS).
   Que des moyennes et des faits notés : pas d'interprétation, pas de score maison. */
function doctorHTML(){const t=today(),from=addD(t,-90),ks=hKeys().filter(d=>d>=from&&d<=t),A=k=>{const v=ks.map(d=>num(H(d)[k])).filter(x=>x>0);return v.length?avg(v):null};
 const W=weights(),wd=Object.keys(W).filter(d=>d>=from).sort(),age=ageOf(),sx={h:'homme',f:'femme'}[S.set.sex]||'';
 const row=(l,v,n)=>v==null?'':`<tr><td>${l}</td><td><b>${v}</b></td><td>${n||''}</td></tr>`;
 const sl=A('sl'),rhr=A('rhr'),hv=(()=>{const v=ks.map(d=>nhrv(d)).filter(Boolean);return v.length?avg(v):null})(),o2=A('o2'),rr=A('rr'),st=A('st'),ex=A('ex'),vo=A('vo2');
 const med=S.med.slice().sort((a,b)=>b.date.localeCompare(a.date)),mi=m=>`<tr><td>${dShort(m.date)}/${m.date.slice(0,4)}</td><td>${esc(m.type)}</td><td><b>${esc(m.title)}</b>${m.who?' · '+esc(m.who):''}${m.note?`<br><small>${esc(m.note)}</small>`:''}</td></tr>`;
 const tags={};for(let d=from;d<=t;d=addD(d,1))for(const g of (J(d).tags||[]))tags[g]=(tags[g]||0)+1;
 return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Résumé santé · ${dLong(t)}</title><style>
 @page{margin:16mm}body{font:11pt/1.4 -apple-system,'Helvetica Neue',Arial,sans-serif;color:#1b1813;margin:0}h1{font-size:18pt;margin:0 0 2pt}h2{font-size:12pt;margin:16pt 0 6pt;border-bottom:1px solid #ccc;padding-bottom:3pt}
 .m{color:#6c645a}table{width:100%;border-collapse:collapse}td{padding:4pt 6pt 4pt 0;vertical-align:top;border-bottom:1px solid #eee}td:first-child{width:38%}small{color:#6c645a}footer{margin-top:18pt;font-size:9pt;color:#6c645a}</style></head><body>
 <h1>Résumé santé</h1><p class="m">Du ${dLong(from)} au ${dLong(t)} · ${[age?age+' ans':'',sx,S.set.height?S.set.height+' cm':''].filter(Boolean).join(' · ')||'profil non renseigné'}</p>
 <h2>Repères (moyennes sur 90 jours)</h2><table>${row('FC au repos',rhr&&r0(rhr)+' bpm')}${row('VFC nocturne ('+hvLab()+')',hv&&r0(hv)+' ms')}${row('Saturation en oxygène (nuit)',o2&&fx(o2)+' %')}${row('Fréquence respiratoire (nuit)',rr&&fx(rr)+' /min')}${row('VO2 max (estimation de la montre)',vo&&fx(vo)+' ml/kg/min')}${row('Sommeil',sl&&fmtSl(sl)+' par nuit',ks.filter(d=>H(d).sl).length+' nuits mesurées')}${row('Pas',st&&r0(st)+' par jour')}${row('Exercice',ex&&r0(ex)+' min par jour')}</table>
 ${wd.length?`<h2>Poids</h2><table>${row('Dernière pesée',fx(W[wd[wd.length-1]])+' kg','le '+dShort(wd[wd.length-1]))}${wd.length>1?row('Il y a 3 mois',fx(W[wd[0]])+' kg','le '+dShort(wd[0])):''}</table>`:''}
 ${Object.keys(tags).length?`<h2>Noté au quotidien</h2><p>${Object.entries(tags).sort((a,b)=>b[1]-a[1]).map(([g,n])=>`${esc(g)} : ${n} jour${n>1?'s':''}`).join(' · ')}</p>`:''}
 ${med.length?`<h2>Dossier</h2><table>${med.map(mi).join('')}</table>`:''}
 <footer>Données mesurées par une montre connectée et notées par la personne, réunies par l'appli Arden. Ce sont des repères, pas un diagnostic.</footer></body></html>`}
async function doctorPrint(){const html=doctorHTML();
 if(hasHealthKit()){try{await printNative(html);return}catch(e){console.warn('impression',e)}}
 /* navigateur : la feuille d'impression du système, qui propose aussi « Enregistrer en PDF » */
 const f=document.createElement('iframe');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';f.srcdoc=html;document.body.appendChild(f);
 f.onload=()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){shareFile(new File([html],'arden-resume-sante.html',{type:'text/html'}),'Résumé santé')}setTimeout(()=>f.remove(),60000)}}
function medICS(m){const day=m.date>=today()?m.date:m.next,ie=s=>String(s||'').replace(/[\\;,]/g,c=>'\\'+c).replace(/\n/g,'\\n'),c=s=>s.replace(/-/g,'');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Arden//FR','BEGIN:VEVENT','UID:'+m.id+'-'+c(day)+'@arden','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART;VALUE=DATE:'+c(day),'DTEND;VALUE=DATE:'+c(addD(day,1)),
  'SUMMARY:'+ie((day!==m.date?'Rappel : ':'')+m.title),m.who?'LOCATION:'+ie(m.who):'',m.note?'DESCRIPTION:'+ie(m.note):'','BEGIN:VALARM','TRIGGER:-PT15H','ACTION:DISPLAY','DESCRIPTION:'+ie(m.title),'END:VALARM','END:VEVENT','END:VCALENDAR'].filter(Boolean).join('\r\n')}
/* Apple Santé et la sauvegarde sont rangées dans les Réglages : leur « ‹ » y ramène */
const PSUBUP={apple:'reglages',donnees:'reglages'};
function renderPlus(){setTimeout(syncNav,0);{const up=PSUBUP[psub]||'';$('#subback').dataset.s=up;$('#subback').textContent='‹ '+(up?SUBT[up]:'Plus');$('#subback').setAttribute('aria-label','Retour à '+(up?SUBT[up]:'Plus'))}$('#hub').hidden=!!psub;$('#subbar').hidden=!psub;$('#subadd').hidden=psub!=='dossier';$('#subt').textContent=SUBT[psub]||'';$$('[data-sub]').forEach(x=>x.hidden=x.dataset.sub!==psub);
 const L=hLast();$('#hubapple').textContent=S.set.demo?"Données de démo pour l'instant":HKN?(S.health.src==='hk'?'Connecté · '+syncWhen():'Connecter Apple Santé'):L?`Données jusqu'au ${dShort(L)}${today()>addD(L,3)?' : pense à réimporter':''}`:'Importer tes données (pas encore fait)';
 if(psub==='dossier')renderMed();else if(psub==='forme')renderFitAge();else if(psub)renderSettings()}
/* ---------- âge de forme : l'âge du corps d'après le cœur, le souffle, le corps et le mode de vie ---------- */
const yrs=n=>{const a=Math.abs(n),t=a<10?fx(a):r0(a);return t+(a>=2?' ans':' an')};
const confLab=c=>c>=.7?'élevée':c>=.45?'moyenne':'faible';
/* ce qu'il faut pour affiner, repère par repère : une action concrète */
const FA_HOW={vo2:['VO2 max','Marche vite ou cours 20 min en extérieur avec l\'app Exercice de ta montre : elle estimera ta VO2 max, le repère qui pèse le plus.'],
 rhr:['FC au repos','Porte ta montre la nuit et la journée : elle mesure ta FC au repos.'],
 hrr:['Récupération cardiaque','Termine un entraînement soutenu (course, vélo, fractionné) avec l\'app Exercice et garde ta montre au poignet 2 min après : Arden calcule de combien ton cœur ralentit en une minute.'],
 st:['Pas','Garde ta montre ou ton iPhone sur toi dans la journée.'],ex:['Activité','Porte ta montre dans la journée : elle compte tes minutes d\'exercice.'],
 sl:['Sommeil','Porte ta montre la nuit pour suivre ton sommeil.'],reg:['Régularité du coucher','Porte ta montre la nuit pour suivre tes heures de coucher.'],
 body:['Corps','Note ton tour de taille (bouton + → Mensurations) et ta taille (Réglages) : c\'est le repère le plus juste pour le corps.']};
function faVerdict(r){const d=r.fa-r.age;
 return d<=-1?`Ton corps fonctionne comme celui d'une personne de ${r.fa} ans : ${yrs(-d)} de moins que ton âge.`
  :d>=1?`Ton corps fonctionne comme celui d'une personne de ${r.fa} ans, ${yrs(d)} de plus que ton âge. Ce sont des repères qui bougent vite avec l'entraînement.`
  :`Ton corps a ton âge : ${r.fa} ans, pile dans la moyenne.`}
function renderFitCard(){const el=$('#fa-card');if(!el)return;const r=fitAge();
 if(r.need||!r.enough){el.hidden=true;return}el.hidden=false;
 el.innerHTML=`<div class="ph"><h2>Âge de forme</h2><span class="mute small">confiance ${confLab(r.conf)}</span></div><p class="vd">${faVerdict(r)}</p><div class="row"><button type="button" class="btn small" data-act="psub" data-s="forme">Voir le détail ›</button></div>`}
function renderFitAge(){const el=$('#fage'),r=fitAge();
 if(r.need){el.innerHTML=`<div class="panel"><p class="vd">Pour estimer ton âge de forme, Arden a besoin de ton année de naissance et de ton sexe : les repères se comparent aux personnes de ton âge.</p><div class="row"><button type="button" class="btn pri small" data-act="psub" data-s="reglages">Compléter mon profil</button></div></div>`;return}
 const pc=Math.round(r.conf*100),lo=r.fa-r.spread,hi=r.fa+r.spread;
 if(!r.enough){el.innerHTML=`<div class="panel"><p class="vd">Pas encore assez de données pour estimer ton âge de forme sans dire n'importe quoi.</p><p class="mute small">Il faut au moins quelques repères mesurés par ta montre. Voici ce qui aidera le plus :</p>${faHowHTML(r)}</div>`;return}
 // la règle : de 20 à 80 ans, ta fourchette, ton âge réel (trait) et ton âge de forme (point)
 const A=Math.max(20,Math.min(r.age,lo)-6),B=Math.min(90,Math.max(r.age,hi)+6),X=a=>((clamp(a,A,B)-A)/(B-A)*100).toFixed(1)+'%';
 const past=(()=>{const L=hLast();if(!L)return'';const p=fitAge(addD(L,-90));return p.enough&&p.conf>=.4&&!p.need?`Il y a 3 mois : ${p.fa} ans.`:''})();
 const mx=Math.max(3,...r.items.map(x=>Math.abs(x.d))),wl=w=>w>=2?'compte beaucoup':w>=.9?'compte':'compte peu';
 el.innerHTML=`<div class="panel fah"><span class="eyebrow">Ton âge de forme</span>
  <div class="fan"><b>${r.fa}</b><small>ans</small><span class="fdl" style="--c:${r.fa<r.age?'var(--rec)':r.fa>r.age?'var(--str)':'var(--mute)'}">${r.fa===r.age?'ton âge':(r.fa<r.age?'−':'+')+yrs(Math.abs(r.fa-r.age))}</span></div>
  <p class="vd">${faVerdict(r)}</p>
  <div class="far" aria-hidden="true"><i class="fab" style="left:${X(lo)};right:calc(100% - ${X(hi)})"></i><i class="fat" style="left:${X(r.age)}"></i><i class="fap" style="left:${X(r.fa)}"></i><span style="left:0">${A}</span><span style="left:${X(r.age)}">${r.age} ans</span><span style="right:0">${B}</span></div>
  <div class="fcf"><div class="fcb"><i style="width:${pc}%"></i></div><span>Confiance ${confLab(r.conf)} · ${pc} %</span></div>
  <p class="mute small">Probablement entre ${lo} et ${hi} ans. ${past}</p></div>
 <div class="panel"><h2>Ce qui joue</h2><p class="vd">${faLever(r)}</p><div class="fai-l">${r.items.map(x=>{const w=(Math.abs(x.d)/mx*50).toFixed(1);
  return `<div class="fai"><div class="fit"><b>${esc(x.t)}</b><span>${esc(x.v)}</span></div><div class="fdv" aria-hidden="true"><i style="${x.d<0?'right:50%':'left:50%'};width:${w}%;--c:${x.d<0?'var(--rec)':'var(--str)'}"></i></div><em style="--c:${x.d<=-.25?'var(--rec)':x.d>=.25?'var(--str)':'var(--mute)'}">${Math.abs(x.d)<.25?'±0':(x.d<0?'−':'+')+yrs(Math.round(Math.abs(x.d)*10)/10)}</em><p>${esc(x.why)} <span class="mute">${x.n} mesure${x.n>1?'s':''} · ${wl(x.w)}${x.q<.5?' · peu fiable pour l\'instant':''}.</span></p></div>`}).join('')}</div>
  <p class="mute small">Chaque repère dit à lui seul combien d'années il te donne ou te retire : vers la gauche, il te rajeunit ; vers la droite, il te vieillit. Ton âge de forme en est la moyenne, où la VO2 max compte le plus, ramenée vers ton âge réel quand les mesures manquent.</p></div>
 ${r.missing.length?`<div class="panel"><h2>Pour affiner</h2><p class="vd">${r.conf>=.7?'Ton estimation est déjà solide.':'Plus de repères, c\'est une estimation plus juste.'} Ce qui aidera le plus :</p>${faHowHTML(r)}</div>`:''}
 <p class="mute small fa-note">Estimation à partir de moyennes de population et des grandes études de suivi (VO2 max, FC au repos, récupération cardiaque, pas, activité, sommeil, tour de taille), appliquées à tes mesures. Ce n'est pas un diagnostic médical ; les mesures de la montre ont leur marge d'erreur.</p>`}
function faHowHTML(r){const ks=r.missing.slice().sort((a,b)=>FA_W[b]-FA_W[a]),seen=new Set(),out=[];
 for(const k of ks){const [t,h]=FA_HOW[k];if(seen.has(h))continue;seen.add(h);out.push(`<li><b>${esc(t)}</b><span>${esc(h)}</span></li>`)}
 return `<ul class="fhow">${out.slice(0,4).join('')}</ul>`}
/* « VO2 max », « FC au repos » et « VFC » gardent leurs majuscules */
const lc=t=>/^[A-Z0-9]{2}/.test(t)?t:t[0].toLowerCase()+t.slice(1);
function faLever(r){const up=r.items.filter(x=>x.d>=.5).sort((a,b)=>b.c-a.c),dn=r.items.filter(x=>x.d<=-.5).sort((a,b)=>a.c-b.c);
 if(up.length)return `Ton meilleur levier : ${lc(up[0].t)}${dn.length?`. Ton point fort : ${lc(dn[0].t)}`:''}.`;
 if(dn.length)return `Ton point fort : ${lc(dn[0].t)}${dn[1]?`, puis ${lc(dn[1].t)}`:''}.`;
 return 'Aucun repère ne s\'écarte vraiment de la moyenne de ton âge.'}
function renderMed(){const t=today(),L=S.med.slice().sort((a,b)=>b.date.localeCompare(a.date)),types=['Tout','Rendez-vous','Vaccin','Analyse','Blessure','Note'];
 if(!$('#md').value)$('#md').value=t;
 const li=(m,u)=>{const rp=u&&m.date<t,dd=rp?m.next:m.date;return `<li class="medli" data-act="medit" data-id="${esc(m.id)}" role="button" tabindex="0" aria-label="${esc(m.type+' : '+m.title+', le '+dLong(dd))}. Modifier"><span class="num" style="text-align:left">${dShort(dd)}<br><span class="mute small">${dd.slice(0,4)}</span></span><span><span class="tag">${rp?'Rappel · ':''}${esc(m.type)}</span><b>${esc(m.title)}</b>${m.who?` · <span class="mute">${esc(m.who)}</span>`:''}${m.note?`<span class="ml">${esc(m.note)}</span>`:''}${rp?`<span class="ml">Dernière fois : ${dShort(m.date)}/${m.date.slice(0,4)}</span>`:m.next?`<span class="ml">Rappel : ${dShort(m.next)}/${m.next.slice(0,4)}</span>`:''}</span><em aria-hidden="true">›</em></li>`};
 const up=L.filter(m=>m.date>=t||(m.next&&m.next>=t)).sort((a,b)=>(a.date>=t?a.date:a.next).localeCompare(b.date>=t?b.date:b.next));
 $('#medup').innerHTML=up.length?up.map(m=>li(m,1)).join(''):'<li class="mute empty" style="display:block">Rien de prévu.</li>';
 $('#medflt').innerHTML=types.map(x=>`<button data-act="medflt" data-t="${x}" class="${medFlt===x?'on':''}">${x}</button>`).join('');
 const hs=L.filter(m=>m.date<t&&(medFlt==='Tout'||m.type===medFlt));$('#medhist').innerHTML=hs.length?hs.map(m=>li(m)).join(''):'<li class="mute empty" style="display:block">Aucune entrée.</li>'}
const SK={'s-height':'height','s-prot':'prot','s-kcal':'kcal','s-steps':'steps','s-exmin':'exmin','s-water':'water','s-goalw':'goalw','s-rest':'rest','s-rmin':'rmin','s-rmax':'rmax','s-inc':'inc'};
/* choix du sommeil de base : 5 h à 10 h par quarts d'heure */
function sleepOpts(e,v){const L=[];for(let m=300;m<=600;m+=15)L.push(m);if(!L.includes(v))L.push(v),L.sort((x,y)=>x-y);if(e.options.length!==L.length||![...e.options].every((o,i)=>+o.value===L[i]))e.innerHTML=L.map(m=>`<option value="${m}">${m%60?fmtSl(m):m/60+' h'}</option>`).join('')}
/* état de la détection native, pour comprendre sur l'iPhone ce qui bloque (notifications, réveil par Apple Santé) */
async function liveStatus(){const e=$('#livestat');if(!hasNotify()){e.hidden=true;return}const st=await watchStatus();if(!st){e.hidden=true;return}
 const w=num(st.wake),when=w?new Date(w*1000).toLocaleString('fr-FR',{weekday:'short',hour:'2-digit',minute:'2-digit'}):'';
 e.textContent='Détection : '+[st.notif==='denied'?'notifications refusées (Réglages de l\'iPhone → Notifications → Arden)':st.notif==='ok'?'notifications autorisées':'notifications pas encore demandées',
  st.bg==='ok'?'réveil par Apple Santé actif':st.bg?'réveil par Apple Santé refusé : '+st.bg:'réveil par Apple Santé pas encore activé (rouvre l\'appli)',
  w?`dernier réveil ${when} : ${st.why}`:'pas encore réveillée par Apple Santé'].join(' · ')+'.';e.hidden=false}
function renderSettings(){const a=document.activeElement;liveStatus();
 {const R=S.set.rem||{},ok=hasNotify();$$('#remset input').forEach(i=>{i.checked=i.dataset.r==='live'?R.live!==false:!!R[i.dataset.r];i.disabled=!ok});$('#remf').textContent=ok?'Des rappels doux, un seul à la fois, jamais insistants. Seuls les entraînements de ta montre sont signalés d\'emblée ; le reste, allume-le si ça t\'aide.':'Les rappels arrivent sur l\'iPhone, avec l\'appli Arden : dans le navigateur, ils ne peuvent pas être programmés.'}
 for(const id in SK){const e=$('#'+id);if(a!==e){const raw=S.set[SK[id]];e.value=has(raw)?f2(num(raw)/(id==='s-water'?1000:1)):''}}
 /* date de naissance complète (une ancienne année seule laisse le champ vide, avec une invite à la compléter) */
 {const e=$('#s-birth');if(a!==e)e.value=birthISO()||'';e.max=addD(today(),-3650);$('#s-birthf').hidden=!(num(S.set.birth)>1900&&!birthISO())}
 /* sommeil de base : en heures et minutes, par quarts d'heure (une valeur hors de la liste y est ajoutée) */
 {const e=$('#s-sleep'),v=Math.round(num(S.set.sleep)||450);sleepOpts(e,v);e.value=String(v)}
 $('#s-wake').value=S.set.wake||'';
 $('#s-auto').checked=S.set.auto!==false;$('#s-goal').value=S.set.goal||'';$('#s-tmu').checked=trackMu();$('#s-tprot').checked=trackProt();applyTrack();$('#s-hvm').value=hvm();$('#s-sex').value=S.set.sex||'';
 const lst=(arr,act)=>arr.length?arr.map((t,k)=>`<span class="schip">${esc(t)}<button type="button" data-act="${act}" data-k="${k}" aria-label="Retirer ${esc(t)}">×</button></span>`).join(''):'<span class="mute small">Aucun pour l\'instant.</span>';
 $('#suplist').innerHTML=lst(S.set.sups,'delSup');$('#taglist').innerHTML=lst(S.set.tags,'delTag');
 $('#cmblist').innerHTML=combos().length?combos().map((c,k)=>`<li><span><b>${esc(c.n)}</b><small>${c.items.length} aliment${c.items.length>1?'s':''} · ${r0(c.items.reduce((a,x)=>a+kcalOf(x),0))} kcal</small></span><button class="x" data-act="delCmb" data-k="${k}" aria-label="Retirer ${esc(c.n)}">×</button></li>`).join(''):'<li class="mute small empty">Aucun repas enregistré.</li>';
 $('#favlist').innerHTML=S.set.foods.length?S.set.foods.map((f,k)=>`<li><span><b>${esc(f.n)}</b><small>${r0(kcalOf(f))} kcal · ${fx(num(f.p))} g de protéines</small></span><button class="x" data-act="delFav" data-k="${k}" aria-label="Retirer ${esc(f.n)} des favoris">×</button></li>`).join(''):'<li class="mute small empty">Aucun favori pour l\'instant.</li>';
 $('#savenote').textContent=S.set.bk?`Dernière sauvegarde enregistrée le ${dShort(S.set.bk)}/${S.set.bk.slice(0,4)}.`:"Aucune sauvegarde enregistrée pour l'instant : pense à en faire une de temps en temps.";
 if(HKN)$('#hkmsg').textContent=S.health.src==='hk'?`Connecté, ${syncWhen()} · ${hKeys().length} jours de données, jusqu'au ${dShort(hLast())}.`:"Pas encore connecté : touche « Connecter » pour autoriser la lecture.";
 if(HKN)$('#hkgo').textContent=S.health.src==='hk'?'Synchroniser maintenant':'Connecter Apple Santé',$('#hkgo').dataset.act=S.health.src==='hk'?'hksync':'hkauth';
 const L=hLast();if(L&&S.health.src!=='hk'&&!$('#hmsg').dataset.busy&&!$('#hmsg').dataset.keep)$('#hmsg').textContent=`Dernier import le ${dShort(S.health.upd)} · données jusqu'au ${dShort(L)} · ${hKeys().length} jours.`;
 const dk=Object.keys(S.detail.d||{}).length,nn=hKeys().filter(k=>H(k).nhv).length,nr=hKeys().filter(k=>H(k).nrm).length;
 $('#hstat').innerHTML=L?`<div class="stat"><b>${hKeys().length}</b><span>jours résumés</span></div><div class="stat"><b>${dk}</b><span>jours détaillés</span></div><div class="stat"><b>${nn}</b><span>nuits avec VFC nocturne</span></div><div class="stat"><b>${nr}</b><span>nuits avec RMSSD (battements)</span></div>${S.health.hrmax?`<div class="stat"><b>${S.health.hrmax} <small>bpm</small></b><span>FC max. déduite</span></div>`:''}`:'';
 if(a!==$('#exp'))$('#exp').value=JSON.stringify({v:4,set:S.set,sessions:done(),days:S.days,med:S.med})}
function doImport(txt=$('#imp').value,m=$('#impmsg')){let d;try{d=JSON.parse(txt)}catch(e){m.textContent='Texte illisible : colle un export complet.';return}
 if(!d||!Array.isArray(d.sessions)||typeof d.days!=='object'){m.textContent="Ce texte n'est pas un export d'Arden.";return}
 const ok=/^[\w.~:@+-]+$/,str=v=>String(v??'');
 S.set={...clone(DEF),...(d.set||{})};
 S.sessions=d.sessions.filter(s=>s&&s.id&&ok.test(s.id)).map(s=>s.kind==='sport'?{id:s.id,kind:'sport',type:str(s.type||'Autre'),date:str(s.date||today()),min:num(s.min),rpe:num(s.rpe)||'',km:num(s.km)||'',note:str(s.note),t:num(s.t)}:{id:s.id,name:str(s.name||'Séance'),date:str(s.date||today()),t:num(s.t),dur:num(s.dur)||'',rpe:num(s.rpe)||'',ex:(s.ex||[]).map(e=>({n:str(e.n),sets:(e.sets||[]).map(x=>({w:num(x.w),r:num(x.r)}))}))});
 S.days={};for(const [k,o] of Object.entries(d.days||{}))if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&o&&typeof o==='object'){const x={items:(o.items||[]).map(i=>({n:str(i.n),p:num(i.p),k:num(i.k),...(i.g?{g:num(i.g)}:{}),...(i.l?{l:num(i.l)}:{}),...(i.m?{m:str(i.m)}:{}),...(num(i.q)?{q:num(i.q)}:{}),...(num(i.sv)?{sv:num(i.sv)}:{}),...(i.u?{u:str(i.u)}:{}),...(Array.isArray(i.c)&&i.c.length===4?{c:i.c.map(num)}:{}),...(num(i.t)?{t:num(i.t)}:{})})),bw:has(o.bw)?num(o.bw):''};if(o.w)x.w=num(o.w);if(Array.isArray(o.sup))x.sup=o.sup.map(str);if(o.j)x.j={mood:num(o.j.mood)||undefined,energy:num(o.j.energy)||undefined,stress:num(o.j.stress)||undefined,sore:num(o.j.sore)||undefined,note:str(o.j.note),tags:(o.j.tags||[]).map(str)};if(o.m){x.m={};for(const [mk] of MEAS)if(num(o.m[mk]))x.m[mk]=num(o.m[mk])}S.days[k]=clone(x)}
 S.med=(d.med||[]).filter(x=>x&&x.id&&ok.test(x.id)).map(x=>({id:x.id,type:str(x.type||'Note'),date:str(x.date||today()),title:str(x.title),who:str(x.who),note:str(x.note),next:str(x.next)}));
 put.set();S.sessions.forEach(put.sess);Object.keys(S.days).forEach(put.day);S.med.forEach(put.med);
 $('#imp').value='';m.textContent=`Importé : ${S.sessions.length} séances, ${Object.keys(S.days).length} jours, ${S.med.length} entrées de dossier.`;renderSoft()}


/* ---------- général ---------- */
function toast(msg,undo){const t=$('#toast');t.innerHTML='<span></span>'+(undo?'<button type="button">Annuler</button>':'');t.firstChild.textContent=msg;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),5500);if(undo)t.querySelector('button').onclick=()=>{t.classList.remove('on');undo()}}
function updateDatalist(){const m=new Map();for(const x of exNames())m.set(norm(x.n),x.n);for(const n of BASE_EX)if(!m.has(norm(n)))m.set(norm(n),n);$('#exlist').innerHTML=[...m.values()].map(n=>`<option value="${esc(n)}">`).join('')}
function resumeOnce(){if(resumed)return;resumed=true;const o=S.sessions.filter(s=>s.open).sort(sortDesc)[0];if(o&&!S.cur){S.cur=clone(o);renderEditor()}}
const views=['aujourdhui','sommeil','recuperation','effort','nutrition','tendances','plus'];
const cur=()=>{const h=location.hash.slice(1);return views.includes(h)?h:'aujourdhui'};
function markMore(){if(!matchMedia('(max-width:800px)').matches)return;requestAnimationFrame(()=>$$('.view:not([hidden]) :is(.panel>p.mute.small,.mkr p):not(.open)').forEach(p=>p.classList.toggle('more',p.scrollHeight>p.clientHeight+2)))}
function renderView(v){applyTrack();const sec=$('#v-'+v);if(sec){sec.classList.toggle('nohd',!hKeys().length);sec.classList.toggle('nosess',!done().length)}if(v==='tendances')$('#tnote').innerHTML=hKeys().length?'':emptyHTML('tendances');setTimeout(markMore,0);setTimeout(syncNav,0);renderDayNav();applyDeep();$('#demobar').hidden=!S.set.demo;try{({aujourdhui:renderToday,sommeil:renderSleep,recuperation:renderRec,effort:renderEffort,nutrition:renderNutri,tendances:renderTrends,plus:renderPlus})[v]()}catch(e){console.error(e)}}
function renderSoft(){updateDatalist();liveEnsure();
 if(!S.cur&&!$('#editor').contains(document.activeElement))renderStart();
 if(S.cur)S.cur.ex.forEach((e,i)=>updateHint(i));
 const v=cur();if(v==='aujourdhui'&&$('#checkin').contains(document.activeElement))return;if(v==='effort'&&$('#editor').contains(document.activeElement))return;renderView(v)}
function route(){const v=cur();views.forEach(n=>$('#v-'+n).hidden=n!==v);$$('#tabs a').forEach(a=>{a.setAttribute('aria-current',a.getAttribute('href')==='#'+v?'page':'false');a.classList.toggle('sub-on',SUBV.includes(v)&&a.getAttribute('href')==='#'+subFrom&&matchMedia('(max-width:800px)').matches)});renderView(v);tabInd()}
/* indicateur de l'onglet actif : il glisse d'un onglet à l'autre (ressort), à la couleur de la section */
function tabInd(){const nav=$('#tabs');let ind=nav.querySelector('.tabind');if(!ind){ind=document.createElement('i');ind.className='tabind';ind.setAttribute('aria-hidden','true');nav.prepend(ind)}
 const a=nav.querySelector('a[aria-current=page]:not(.dsk),a.sub-on');if(!a||!a.offsetWidth){ind.classList.add('off');return}
 const first=!ind.style.width;if(first)ind.style.transition='none';ind.classList.remove('off');ind.style.width=a.offsetWidth+'px';ind.style.transform=`translateX(${a.offsetLeft}px)`;ind.style.setProperty('--tc',getComputedStyle(a).getPropertyValue('--tc'));
 if(tabOn&&tabOn!==a&&!calm()){const g=a.querySelector('svg');g.classList.remove('pop');void g.getBoundingClientRect();g.classList.add('pop')}tabOn=a;
 if(first){void ind.offsetWidth;ind.style.transition=''}}
addEventListener('resize',()=>requestAnimationFrame(tabInd));
let tabOn=null;
/* Barre d'onglets (téléphone) : un appui creuse l'onglet, puis la pastille glisse jusqu'à lui.
   Si l'on fait glisser le doigt le long de la barre, la pastille suit le doigt (sans jamais sortir de la barre),
   prend la couleur de l'onglet survolé, avec un tic à chaque passage ; on relâche sur l'onglet voulu. */
{const nav=$('#tabs');let drag=null,mute=0;
 const tabs=()=>[...nav.querySelectorAll('a')].filter(a=>a.offsetWidth);
 const at=x=>{const L=tabs();if(!L.length)return null;return L.find(a=>{const r=a.getBoundingClientRect();return x>=r.left&&x<r.right})||(x<L[0].getBoundingClientRect().left?L[0]:L[L.length-1])};
 const hot=a=>tabs().forEach(x=>x.classList.toggle('hot',x===a));
 const follow=x=>{const ind=nav.querySelector('.tabind');if(!ind||!drag)return;const L=tabs(),r=nav.getBoundingClientRect(),w=drag.a.offsetWidth,lo=L[0].offsetLeft,hi=L[L.length-1].offsetLeft;
  ind.style.transform=`translateX(${clamp(x-r.left-w/2,lo,hi)}px)`;ind.style.setProperty('--tc',getComputedStyle(drag.a).getPropertyValue('--tc'))};
 const phone=()=>matchMedia('(max-width:800px)').matches;
 /* un lien se « glisse-dépose » par défaut, ce qui annulerait le geste */
 nav.querySelectorAll('a').forEach(a=>a.setAttribute('draggable','false'));nav.addEventListener('dragstart',e=>e.preventDefault());
 nav.addEventListener('pointerdown',e=>{if(!phone()||e.button>0||e.target.closest('.tplus'))return;const a=at(e.clientX);if(!a)return;
  drag={a,x0:e.clientX,id:e.pointerId,moved:false};try{nav.setPointerCapture(e.pointerId)}catch(_){/* rien */}a.classList.add('down')});
 nav.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;
  if(!drag.moved&&Math.abs(e.clientX-drag.x0)>8){drag.moved=true;nav.classList.add('press');tabs().forEach(x=>x.classList.remove('down'));hot(drag.a)}
  if(!drag.moved)return;const a=at(e.clientX);if(a&&a!==drag.a){drag.a=a;hot(a);buzz()}follow(e.clientX)});
 const up=e=>{if(!drag||e.pointerId!==drag.id)return;const a=drag.a,ok=e.type==='pointerup';drag=null;nav.classList.remove('press');hot(null);tabs().forEach(x=>x.classList.remove('down'));
  if(ok&&a){mute=performance.now();a.click()}requestAnimationFrame(tabInd)};
 nav.addEventListener('pointerup',up);nav.addEventListener('pointercancel',up);
 /* le clic natif qui suit le relâcher (déjà traité ci-dessus) est ignoré */
 document.addEventListener('click',e=>{if(e.isTrusted&&performance.now()-mute<600&&e.target.closest&&e.target.closest('#tabs')&&!e.target.closest('.tplus')){e.preventDefault();e.stopImmediatePropagation()}},true)}

$('#editor').addEventListener('input',ev=>{const t=ev.target,c=S.cur;if(!c)return;
 if(t.id==='cn'){c.name=t.value;return dirty()}if(t.id==='cd'){c.date=t.value;return dirty()}if(t.id==='crpe'){c.rpe=num(t.value)||'';return dirty()}
 const a=t.closest('.ex');if(!a||!t.dataset.f)return;const i=+a.dataset.i;
 if(t.dataset.f==='n')c.ex[i].n=t.value;else{const v=t.value.trim();c.ex[i].sets[+t.dataset.s][t.dataset.f]=v===''?'':num(v);updateHint(i)}dirty()});
$('#editor').addEventListener('change',ev=>{const t=ev.target,c=S.cur;if(!c)return;
 if(t.dataset.f==='r'&&num(t.value)>0&&S.set.auto!==false)startTimer();
 if(!t.classList.contains('exn'))return;const a=t.closest('.ex'),i=+a.dataset.i,e=c.ex[i];
 if(e.sets.every(s=>s.w===''&&s.r==='')&&suggest(e.n,c.id)){e.sets=prefill(e.n,c.id);a.outerHTML=exHTML(e,i);dirty()}updateHint(i)});
document.addEventListener('click',ev=>{unlockAudio();
 /* onglet Plus : toujours le menu Plus, jamais la sous-page laissée la dernière fois (comme sur iPhone) ;
    déjà sur une sous-page de Plus, le toucher ramène au menu */
 {const tl=ev.target.closest('#tabs a');if(tl&&tl.getAttribute('href')==='#plus')psub='';if(tl&&tl.getAttribute('href')==='#'+cur()){ev.preventDefault();buzz();const v=cur(),top=()=>scrollTo({top:0,behavior:calm()?'auto':'smooth'});
  if(v==='plus'){psub='';renderPlus();top()}else if(DAYV.includes(v)&&S.day!==today()){scrollTo(0,0);pageTo(today())}else top();return}}if(ev.target.closest('#cele')){hideCele();return}{const db=ev.target.closest('[data-dlg]');if(db){closeDlg(db.dataset.dlg);return}if(ev.target.id==='dlg'){closeDlg('cancel');return}}if(matchMedia('(max-width:800px)').matches){const nt=ev.target.closest('.panel>p.mute.small,.mkr p');if(nt&&!ev.target.closest('a,button')){nt.classList.toggle('open');return}}if(ev.target.id==='sheet'){quick('close');return}const go=ev.target.closest('[data-go]');if(go){if(go.classList.contains('gauge')&&location.hash!=='#'+go.dataset.go)zoomFrom=go.querySelector('svg');location.hash=go.dataset.go;return}
 const b=ev.target.closest('[data-act]');if(!b)return;const act=b.dataset.act,c=S.cur,a=b.closest('.ex'),i=a?+a.dataset.i:-1;
 switch(act){
 case'sheet':{const sh=$('#sheet');sh.hidden=!sh.hidden;setTimeout(()=>{document.documentElement.style.setProperty('--hh',$('.top').offsetHeight+'px')},0);return}
 case'qa':return quick(b.dataset.q);
 case'tdis':{const s=S.sessions.find(x=>x.id===b.dataset.id);if(s){s.tdis=1;put.sess(s)}return renderSoft()}
 case'wknote':{buzz();wkFor={d:b.dataset.d,st:b.dataset.st,min:num(b.dataset.min)};startMode='mu';renderStart();return openSheet('seance')}
 case'wklive':{if(!probe||!probe.run)return;buzz();const t=Math.round(probe.run.t0*1000);wkFor={live:true,t,d:iso(new Date(t))};startMode=trackMu()?'mu':'sp';renderStart();return openSheet('seance')}
   case'wkliveno':{buzz();S.set.wkLiveNo=Math.floor(Date.now()/1000);put.set();probeCheck();return toast('D\'accord. Arden te proposera de noter la séance une fois l\'entraînement terminé.')}
   case'wkskip':{buzz();S.set.wkSkip={...(S.set.wkSkip||{}),[b.dataset.d+'@'+b.dataset.st]:1};put.set();renderView(cur());return toast('D\'accord, elle reste telle que la montre l\'a enregistrée.')}
 case'rpe':{const w=b.closest('.rpe'),inp=$('#'+w.dataset.for),v=+b.dataset.v,nv=num(inp.value)===v?'':v;buzz();
  w.outerHTML=rpeHTML(w.dataset.for,nv);$('#'+w.dataset.for).dispatchEvent(new Event('input',{bubbles:true}));return}
 case'gopoids':{location.hash='tendances';setTimeout(()=>{const p=$('#fw')?.closest('.panel');if(p)scrollTo({top:p.getBoundingClientRect().top+scrollY-90,behavior:calm()?'auto':'smooth'})},450);return}
 case'gloss':{const g=GLOSS.find(x=>x[0]===b.dataset.g);if(g)ask(g[2],g[3],[['ok','Compris','pri']]);return}
 case'obgoal':buzz();$$('#onb [data-act="obgoal"]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',String(on))});
  /* perdre du poids ou prendre du muscle : le poids de départ et le poids visé, dont ont besoin la carte « Ton poids » et le calcul des calories */
  $('#ob-wt').hidden=!['poids','muscle'].includes(b.dataset.g);return;
 case'kcalc':return askNutriCalc();
 case'medopen':return openMed();
 case'medit':return openMed(b.dataset.id);
 case'mfedit':return openMeas(b.dataset.d);
 case'formok':return $(msKind==='meas'?'#mf':'#medf').requestSubmit();
 case'mfdel':{const d=formEdit;closeSheet();if(d){const o=S.days[d],old=o&&o.m;if(o){delete o.m;put.day(d);renderBody();toast('Mensurations supprimées',()=>{getDay(d).m=old;put.day(d);renderBody()})}}return}
 case'meddel':{const id=formEdit,x=S.med.find(m=>m.id===id);closeSheet();if(x){S.med=S.med.filter(m=>m.id!==id);put.delMed(id);renderMed();toast('Entrée supprimée',()=>{S.med.push(x);put.med(x);renderMed()})}return}
 case'docpdf':return doctorPrint();
 case'medcal':{const m=S.med.find(x=>x.id===formEdit);if(m)shareFile(new File([medICS(m)],'arden-'+plain(m.title).replace(/[^a-z0-9]+/g,'-')+'.ics',{type:'text/calendar'}),m.title,'Rendez-vous exporté : ouvre le fichier pour l\'ajouter à ton calendrier.');return}
 case'mfopen':return openMeas();
 case'deep':{buzz();const v=b.dataset.v;S.set.deep={...(S.set.deep||{}),[v]:!(S.set.deep||{})[v]};put.set();applyDeep();return}
 case'share':return shareWeek();
 case'briefok':return hideBrief();
 case'briefopen':return showBrief();
 case'dpick':if(b.closest('#wk')&&!S.set.hintWk&&matchMedia('(pointer:coarse)').matches){S.set.hintWk=1;put.set();setTimeout(()=>toast('Astuce : appuie longuement sur un jour pour voir ses chiffres.'),500)}return pageTo(b.dataset.d);
 case'msclose':return closeSheet();
 case'homeopen':{buzz();renderHome();return openSheet('home')}
 case'homereset':{delete S.set.home;buzz();put.set();applyHome();renderHome();return toast('Accueil remis à l\'ordre d\'origine.')}
 case'showall':buzz();$(b.dataset.t).classList.add('all');return;
 case'demoTry':return loadDemo();
 case'ciopen':renderCheckin();return openSheet('checkin');
 case'metric':return openMetric(b.dataset.k);
 case'mper':buzz();metP=+b.dataset.n;return renderMetric();
 case'msopen':wkFor=null;if(!S.cur){startMode=b.dataset.m||'mu';renderStart()}return openSheet('seance');
 case'foodadd':return openFood(b.dataset.m);
 case'foodsave':return pick?addPicked():closeSheet();
 case'onb':if(b.dataset.to==='2'&&!b.dataset.skip)saveProfile();return showOnb(+b.dataset.to);
 case'onbGo':return onbGo(b.dataset.go2);
 case'onbagain':return showOnb(0);
 case'ext':window.open(b.dataset.u,'_blank','noopener');return;
 case'nowatch':{buzz();S.set.nowatch=1;put.set();renderSoft();if(location.hash!=='#aujourdhui')location.hash='aujourdhui';return toast('C\'est noté : Arden suit ce que tu notes. Commence par un repas ou ton poids, avec le bouton +.')}
 case'watchyes':{buzz();S.set.nowatch=0;put.set();if(HKN)return hkConnect();psub='apple';scrollTo(0,0);if(location.hash!=='#plus'){location.hash='plus';return}return renderPlus()}
 case'demoEnd':clearDemo();renderSoft();return showOnb(2);
 case'demomenu':{ask('Données de démo','Recharger le profil fictif, avec ou sans une séance de muscu en cours.',[['live','Avec une séance en cours','pri'],['plain','Sans séance en cours'],['cancel','Annuler']]).then(k=>{if(k==='live'||k==='plain')loadDemo({live:k==='live'})});return}
 case'bksave':return saveBackup();
 case'hksync':return hkSync();
 case'hkauth':return hkConnect();
 case'bkok':{const t=pendingBk;pendingBk='';if(t)doImport(t,$('#bkmsg'));return}
 case'wipe':{if(b.classList.contains('armed'))return resetAll();b.classList.add('armed');b.textContent='Confirmer : tout effacer définitivement';setTimeout(()=>{b.classList.remove('armed');b.textContent='Effacer toutes mes données'},6000);return}
 case'wktoggle':buzz();return vt(()=>{S.set.wkc=!S.set.wkc;put.set();renderDayNav()},'tab');
 case'absync':buzz();if(HKN)return syncSpin();psub='apple';scrollTo(0,0);location.hash='plus';return;
 case'dprev':return goDay(-1);
 case'dnext':return goDay(1);
 case'dlast':S.day=hLast()||today();return renderView(cur());
 case'psub':psub=b.dataset.s;scrollTo(0,0);if(cur()!=='plus'){ev.preventDefault();location.hash='plus';return}return renderPlus();
 case'slt':sleepTrend=b.dataset.k;return renderSleep();
 case'slper':sleepPer=+b.dataset.n;return renderSleep();
 case'jset':buzz();{const k=b.dataset.k,v=+b.dataset.v;setJ({[k]:J(S.day)[k]===v?undefined:v});const n=ciStreak();if(S.day===today()&&n>=7&&n%7===0&&S.set.streakCel!==today()){S.set.streakCel=today();put.set();celebrate(`${n} jours d'affilée`,'Ton check-in devient un rituel.')}return renderCheckin()}
 case'jtag':buzz();{const t=b.dataset.t,tg=(J(S.day).tags||[]).slice(),x=tg.indexOf(t);if(x<0)tg.push(t);else tg.splice(x,1);setJ({tags:tg});return renderCheckin()}
 case'water':{buzz('light');const d=S.day,o=getDay(d);o.w=Math.max(0,num(o.w)+ +b.dataset.v);put.day(d);renderView(cur());const t=$('#tiles .tile[data-k=wat]');if(t&&+b.dataset.v>0){t.classList.remove('splash');void t.offsetWidth;t.classList.add('splash')}return}
 case'sup':{const d=S.day,o=getDay(d),s=b.dataset.s,l=(o.sup||[]).slice(),x=l.indexOf(s);if(x<0)l.push(s);else l.splice(x,1);o.sup=l;put.day(d);return renderNutri()}
 case'copyY':{const d=S.day,y=dayIt(addD(d,-1));if(!y.length)return toast('Rien de noté la veille.');getDay(d).items.push(...clone(y));put.day(d);renderNutri();return toast(y.length+' aliments copiés depuis la veille')}
 case'smode':buzz();startMode=b.dataset.m;return renderStart();
 case'start':return startSession();
 case'tpl':return startSession(b.dataset.id);
 case'tstart':return startTimer();
 case't30':tEnd=Math.max(tEnd,Date.now())+30000;tDur=Math.max(tDur,tEnd-Date.now());$('#timer').classList.remove('end');$('#tlab').textContent='Repos';return tick();
 case'tstop':return stopTimer();
 case'addSet':{const s=c.ex[i].sets,l=s[s.length-1]||{};s.push({w:l.w??'',r:'',p:l.p||''});a.outerHTML=exHTML(c.ex[i],i);updateHint(i);dirty();$(`.ex[data-i="${i}"] .set:last-of-type input[data-f="r"]`)?.focus();return}
 case'delSet':{c.ex[i].sets.splice(+b.dataset.s,1);if(!c.ex[i].sets.length)c.ex[i].sets.push({w:'',r:''});a.outerHTML=exHTML(c.ex[i],i);updateHint(i);dirty();return}
 case'delEx':{const old=clone(c.ex);c.ex.splice(i,1);renderEditor();dirty();toast('Exercice supprimé',()=>{if(S.cur===c){c.ex=old;renderEditor();dirty()}});return}
 case'addEx':{c.ex.push({n:'',sets:[{w:'',r:''}]});renderEditor();dirty();$$('.exn').pop()?.focus();return}
 case'finish':return finish();
 case'discard':return discard();
 case'edit':return editSess(b.dataset.id);
 case'delSess':if(msKind==='wk')closeSheet();return delSess(b.dataset.id);
 case'wk':return openWk(b.dataset.d,b.dataset.id,b.dataset.wi);
 case'more':histN+=20;return renderHist();
 case'fpick':{const f=fres[+b.dataset.i];if(!f)return;if(f.src==='fav'){const x=S.set.foods[+f.id.slice(1)];return x&&x.c?openPick(asFood(x),'',{q:num(x.q)}):openPick({n:itemName(x),k:kcalOf(x),p:num(x.p)},'',{quick:true})}
  if(f.src==='rec'){const a=asFood(f);return a?openPick(a,'',{q:num(f.q)||a.sv||100}):openPick({n:itemName(f),k:kcalOf(f),p:num(f.p)},'',{quick:true})}return openPick(f)}
 case'fplus':{const f=fres[+b.dataset.i];if(!f)return;QIX=null;if(f.db||f.net)keepThumb(saveProd(f));return addNow(f.src==='rec'?f:foodItem(f,portionOf(f)))}
 case'ropen':case'favopen':{const x=act==='ropen'?frec[+b.dataset.i]:S.set.foods[+b.dataset.k];if(!x)return;const a=asFood(x);return a?openPick(a,'',{q:num(x.q)||a.sv||100}):openPick({n:itemName(x),k:kcalOf(x),p:num(x.p)},'',{quick:true})}
 case'rplus':{const x=frec[+b.dataset.i];return x&&addNow(x)}
 case'fmeal':buzz();foodMeal=b.dataset.m;msBar();return renderFoodSearch();
 case'foff':return findOFF($('#fq').value.trim());
 case'fquick':return openPick({n:$('#fq').value.trim(),k:null,p:0},'',{quick:true});
 case'pkfav':buzz();pick.fav=!pick.fav;b.classList.toggle('on',pick.fav);b.setAttribute('aria-pressed',String(pick.fav));return;
 case'pkstep':{buzz();pick.q=Math.max(0,Math.round((num(pick.q)+ +b.dataset.d)*10)/10);$('#pq').value=String(pick.q).replace('.',',');return pickTotal()}
 case'pkdel':{const k=pick.ek;pick=null;closeSheet();return delFood(k)}
 case'fedit':return openEdit(+b.dataset.k);
 case'radd':{let x=null;try{x=JSON.parse(b.dataset.r)}catch(e){return}return quickAdd(x,b.dataset.m)}
 case'likey':{const m=b.dataset.m,d=S.day,y=dayIt(addD(d,-1)).filter(x=>x.m===m);if(!y.length)return;const os=y.map(x=>pushItem(x,m));if(msKind==='food')fAdded.push(...os);buzz('ok');renderNutri();if(cur()==='aujourdhui')renderToday();if(msKind==='food')renderFoodSearch();
  return toast(`${os.length} aliment${os.length>1?'s':''} comme hier · ${r0(os.reduce((a,x)=>a+kcalOf(x),0))} kcal`,()=>{const D=getDay(d);D.items=D.items.filter(x=>!os.includes(x));fAdded=fAdded.filter(x=>!os.includes(x));put.day(d);renderNutri();if(msKind==='food')renderFoodSearch()})}
 case'mprod':return openPick(prods()[+b.dataset.i]);
 case'mplus':{const f=prods()[+b.dataset.i];if(!f||f.k==null)return;QIX=null;return addNow(foodItem(f,portionOf(f)))}
 case'ftab':buzz();fTab=b.dataset.t;return renderFoodSearch();
 case'cmbsave':return saveCombo(b.dataset.m);
 case'cmbadd':{const c=combos()[+b.dataset.i];if(!c)return;const d=S.day,os=c.items.map(x=>pushItem(x,foodMeal));fAdded.push(...os);buzz('ok');renderNutri();if(cur()==='aujourdhui')renderToday();renderFoodSearch();
  return toast(`${c.n} · ${r0(os.reduce((a,x)=>a+kcalOf(x),0))} kcal ajoutées`,()=>{const D=getDay(d);D.items=D.items.filter(x=>!os.includes(x));fAdded=fAdded.filter(x=>!os.includes(x));put.day(d);renderNutri();if(msKind==='food')renderFoodSearch()})}
 case'delCmb':{const k=+b.dataset.k,c=combos().splice(k,1)[0];put.set();renderSettings();toast('Repas retiré',()=>{combos().splice(k,0,c);put.set();renderSettings()});return}
 case'pickq':buzz();pick.q=+b.dataset.q;$('#pq').value=String(pick.q).replace('.',',');return pickTotal();
 case'pickadd':return addPicked();
 case'pickback':pick=null;renderPick();msBar();return;
 case'pkzoom':return pick&&openZoom(pick.f);
 case'zoomclose':return closeZoom();
 case'scan':return openScan();
 case'breath':return openBreath();
 case'bzmin':bzMin=+b.dataset.m;buzz();return bzSeg();
 case'bzgo':return startBreath();
 case'bzclose':return closeBreath();
 case'scanclose':return closeScan();
 case'fav':{const f=S.set.foods[+b.dataset.k];if(!f)return;if(msKind==='food')return addNow(f);return quickAdd(f,mealNow())}
 case'delFood':return delFood(+b.dataset.k);
 case'delM':{const d=b.dataset.d,o=S.days[d],old=o&&o.m;if(!o)return;delete o.m;put.day(d);renderBody();toast('Mensurations supprimées',()=>{getDay(d).m=old;put.day(d);renderBody()});return}
 case'delMed':{const id=b.dataset.id,x=S.med.find(m=>m.id===id);S.med=S.med.filter(m=>m.id!==id);put.delMed(id);renderMed();toast('Entrée supprimée',()=>{S.med.push(x);put.med(x);renderMed()});return}
 case'medflt':medFlt=b.dataset.t;return renderMed();
 case'delFav':{const k=+b.dataset.k,f=S.set.foods.splice(k,1)[0];put.set();renderSettings();toast('Favori supprimé',()=>{S.set.foods.splice(k,0,f);put.set();renderSettings()});return}
 case'delSup':S.set.sups.splice(+b.dataset.k,1);put.set();return renderSettings();
 case'delTag':S.set.tags.splice(+b.dataset.k,1);put.set();return renderSettings();
 case'copy':{const e=$('#exp');navigator.clipboard.writeText(e.value).then(()=>toast('Export copié'),()=>{e.select();toast('Texte sélectionné : copie-le avec Ctrl+C')});return}
 case'import':{if(b.dataset.c){delete b.dataset.c;b.textContent='Importer (remplace tout)';return doImport()}b.dataset.c='1';b.textContent='Confirmer : tout remplacer ?';setTimeout(()=>{if(b.dataset.c){delete b.dataset.c;b.textContent='Importer (remplace tout)'}},6000);return}
 }});
document.addEventListener('change',ev=>{if(ev.target.id==='jnote')setJ({note:ev.target.value.trim()})});
document.addEventListener('input',ev=>{const t=ev.target;if(t.id==='fq')return renderFoodSearch();
 if(!pick)return;if(t.id==='pq'){pick.q=num(t.value);return pickTotal()}
 const k={'pk-n':'n','pk-k':'k','pk-p':'p','pk-g':'g','pk-l':'l'}[t.id];if(k){pick.f[k]=k==='n'?t.value:(t.value.trim()===''?(k==='k'?null:0):num(t.value));pickTotal()}});
$('#scf').addEventListener('submit',ev=>{ev.preventDefault();const c=$('#sccode').value.replace(/\D/g,'');if(!validCode(c)){$('#scmsg').textContent='Un code-barres compte 8 ou 13 chiffres.';return}closeScan();handleCode(c)});
$('#mf').addEventListener('submit',ev=>{ev.preventDefault();const d=$('#mdate').value||today(),m={};for(const [k] of MEAS){const v=num($('#m-'+k).value);if(v>0)m[k]=v}if(!Object.keys(m).length)return $('#m-taille').focus();
 /* date changée en modifiant : les mesures quittent l'ancien jour */
 if(formEdit&&formEdit!==d&&S.days[formEdit]){delete S.days[formEdit].m;put.day(formEdit)}const ed=!!formEdit;getDay(d).m=m;put.day(d);closeSheet();renderBody();toast(ed?'Mensurations modifiées':'Mensurations enregistrées')});
$('#medf').addEventListener('submit',ev=>{ev.preventDefault();const old=formEdit&&S.med.find(x=>x.id===formEdit),o={id:old?old.id:nid(),type:$('#mt').value,date:$('#md').value||today(),title:$('#mti').value.trim(),who:$('#mw').value.trim(),next:$('#mn').value,note:$('#mno').value.trim()};if(!o.title)return $('#mti').focus();
 if(old)S.med=S.med.filter(x=>x.id!==old.id);S.med.push(o);put.med(o);closeSheet();renderMed();toast(old?'Entrée modifiée':'Ajouté au dossier')});
$('#supf').addEventListener('submit',ev=>{ev.preventDefault();const v=$('#supn').value.trim();if(v&&!S.set.sups.includes(v)){S.set.sups.push(v);put.set()}$('#supn').value='';renderSettings()});
$('#tagf').addEventListener('submit',ev=>{ev.preventDefault();const v=$('#tagn').value.trim();if(v&&!S.set.tags.includes(v)){S.set.tags.push(v);put.set()}$('#tagn').value='';renderSettings()});
document.addEventListener('change',ev=>{if(ev.target.id!=='bw')return;const d=S.day,v=ev.target.value.trim();getDay(d).bw=v===''?'':num(v);put.day(d);renderNutri()});
$('#bkfile').addEventListener('change',async ev=>{const f=ev.target.files[0];ev.target.value='';if(!f)return;const m=$('#bkmsg');
 let d;try{pendingBk=await f.text();d=JSON.parse(pendingBk)}catch(e){pendingBk='';m.textContent="Ce fichier n'est pas une sauvegarde lisible.";return}
 if(!d||!Array.isArray(d.sessions)||typeof d.days!=='object'){pendingBk='';m.textContent="Ce fichier n'est pas une sauvegarde d'Arden.";return}
 m.innerHTML=`Sauvegarde trouvée : ${d.sessions.length} séances, ${Object.keys(d.days||{}).length} jours, ${(d.med||[]).length} entrées de dossier. Elle remplacera tes données actuelles. <button type="button" class="btn small danger armed" data-act="bkok">Restaurer</button>`});
$('#pex').addEventListener('change',renderForce);$('#am').addEventListener('change',renderBody);$('#vtm').addEventListener('change',renderRec);
$('#s-auto').addEventListener('change',ev=>{S.set.auto=ev.target.checked;put.set()});
/* l'objectif remet les interrupteurs à ses valeurs ; chaque interrupteur peut ensuite être changé à la main */
$('#s-goal').addEventListener('change',ev=>{S.set.goal=ev.target.value;delete S.set.trackMu;delete S.set.trackProt;put.set();renderSettings();toast(ev.target.value?'Objectif : '+GOALS.find(g=>g[0]===ev.target.value)[1]:'Objectif retiré')});
$('#s-tmu').addEventListener('change',ev=>{S.set.trackMu=ev.target.checked;put.set();renderSettings()});
$('#s-tprot').addEventListener('change',ev=>{S.set.trackProt=ev.target.checked;put.set();renderSettings()});
$('#s-sex').addEventListener('change',ev=>{S.set.sex=ev.target.value;put.set()});
$('#s-hvm').addEventListener('change',ev=>{S.set.hvm=ev.target.value;put.set();toast(ev.target.value==='rmssd'?'VFC : RMSSD pendant le sommeil':'VFC : SDNN pendant le sommeil')});
$('#s-birth').addEventListener('change',ev=>{const v=ev.target.value;if(!v){S.set.birth='';put.set();return renderSettings()}const a=Number(today().slice(0,4))-Number(v.slice(0,4));if(a>=10&&a<=110){S.set.birth=v;put.set()}renderSettings()});
$('#remset').addEventListener('change',async ev=>{const i=ev.target,k=i.dataset.r;if(!k)return;
 /* la première fois, iOS demande l'autorisation ; refusée, on le dit simplement */
 if(i.checked){let ok=false;try{ok=await notifyAuthorize()}catch(e){ok=false}if(!ok){i.checked=false;return toast('Pour recevoir les rappels, autorise les notifications d\'Arden dans Réglages → Notifications.')}}
 const R=S.set.rem||(S.set.rem={});R[k]=i.checked;put.set();if(k==='live'){liveCfg();return toast(i.checked?'Entraînements de ta montre : notifications activées':'Entraînements de ta montre : notifications coupées')}remLast=remLast||'-';scheduleRem();toast(i.checked?'Rappel activé':'Rappel désactivé')});
$('#s-wake').addEventListener('change',ev=>{S.set.wake=ev.target.value||'';put.set();renderSettings()});
$('#s-sleep').addEventListener('change',ev=>{const v=Math.round(num(ev.target.value));if(v>=240){S.set.sleep=v;put.set()}renderSettings()});
for(const id in SK)$('#'+id).addEventListener('change',ev=>{const key=SK[id];if(['goalw','height'].includes(key)&&ev.target.value.trim()===''){S.set[key]='';put.set();return renderSettings()}let v=num(ev.target.value);/* l'eau se règle en litres (2,5) ; un nombre en millilitres (2500) est accepté aussi */if(key==='water'&&v>0&&v<=20)v=Math.round(v*1000);if(v>0){S.set[key]=v;if(S.set.rmin>S.set.rmax)S.set.rmax=S.set.rmin;put.set()}renderSettings()});
$('#hfile').addEventListener('change',async ev=>{const f=ev.target.files[0];ev.target.value='';if(!f)return;const bar=$('#hbar'),bi=bar.querySelector('i'),msg=$('#hmsg');
 const prog=p=>{p=Math.min(100,p||0);bi.style.width=p.toFixed(0)+'%';msg.textContent=(p>=96?'Analyse des nuits et du cœur… ':'Lecture… ')+p.toFixed(0)+' %'};
 bar.hidden=false;bi.style.width='0';msg.dataset.busy='1';msg.textContent='Ouverture du fichier…';
 try{const R=await readHealth(f,prog,S.set.sex,ageOf()),r=R.d,n=Object.keys(r).length;
  if(!n){msg.textContent='Aucune donnée récente dans ce fichier.';return}
  if(S.set.demo)clearDemo();applyHealth(R);
  const w=Object.values(r).reduce((a,o)=>a+(o.wk||[]).length,0),ns=Object.values(r).filter(o=>o.sl).length,nv=Object.values(r).filter(o=>o.nhv).length,nrm=Object.values(r).filter(o=>o.nrm).length;
  msg.dataset.keep='1';msg.textContent=`Analyse terminée : ${n} jours, ${ns} nuits (dont ${nv} avec VFC nocturne, ${nrm} recalculées en RMSSD) et ${w} entraînements. ${R.chk?` Contrôle de lecture des battements : le SDNN recalculé vaut ${Math.round(R.chk.med*100)} % de la valeur Apple (sur ${R.chk.n} mesures).`:''} FC max. déduite : ${R.hmax} bpm.`}
 catch(e){console.error(e);msg.textContent="Impossible de lire ce fichier. Choisis le export.zip d'Apple Santé, ou le fichier .xml qu'il contient (pas celui qui contient « cda »)."}
 finally{bar.hidden=true;delete msg.dataset.busy;renderSoft()}});
/* Revenir sur un onglet depuis une autre partie de l'appli le rouvre à son point de départ (aujourd'hui,
   menu Plus) ; entre onglets de jour (Résumé, Sommeil, Énergie, Dépense), le jour choisi est gardé. */
let lastV=cur();
addEventListener('hashchange',()=>{$('#sheet').hidden=true;buzz();const v=cur(),from=lastV;lastV=v;if(SUBV.includes(v)&&TABV.includes(from))subFrom=from;
 if(DAYV.includes(v)&&!DAYV.includes(from))S.day=today();
 vt(()=>{route();scrollTo(0,0)},zoomFrom?'zoom':'tab')});
document.addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;const t=e.target;if(t.closest&&t.closest('input,textarea,select,[contenteditable]'))return;
 /* tuile ou ligne faite d'un <div role="button"> : Entrée et Espace l'ouvrent, comme un vrai bouton */
 if((e.key==='Enter'||e.key===' ')&&t.matches&&t.matches('[role=button]:not(button)')){e.preventDefault();t.click();return}
 const tabs=['aujourdhui','effort','recuperation','sommeil','nutrition','tendances','plus'];
 if(e.key==='Escape'){if(zoomOn())return closeZoom();if(!$('#breath').hidden)return closeBreath();if(!$('#dlg').hidden)return closeDlg('cancel');if(!$('#scan').hidden)return closeScan();$('#sheet').hidden=true;closeSheet();if(!$('#brief').hidden)hideBrief();hideCele();return}
 if(/^[1-7]$/.test(e.key)){location.hash=tabs[+e.key-1];return}
 if(e.key==='n'||e.key==='N'){e.preventDefault();$('.tplus').click();return}
 if(!$('#dn').hidden){if(e.key==='ArrowLeft')goDay(-1);else if(e.key==='ArrowRight')goDay(1)}});
/* photo introuvable (hors connexion, sans vignette) : l'arc d'Arden pour un produit scanné, sinon l'icône de sa famille */
addEventListener('error',e=>{const t=e.target,w=t&&t.parentElement;if(!t||t.tagName!=='IMG'||!w||!w.matches('.fv,.pk-img'))return;w.classList.remove('ph');
 if(w.dataset.np&&!t.src.endsWith(NOPH.replace(/^\.\//,''))){w.classList.add('np');t.removeAttribute('referrerpolicy');t.src=NOPH}else t.remove()},true);
{const fit=()=>{const r=document.documentElement;r.style.setProperty('--hh',$('.top').offsetHeight+'px');};fit();addEventListener('resize',fit);setTimeout(fit,300)}
/* ---------- mini-lexique : un « ? » à côté des termes techniques, une phrase pour les comprendre ----------
   Posé tout seul sur les titres, libellés, légendes et en-têtes de tableau, une fois par terme et par écran. */
/* Titres de cartes : une pastille icône à la couleur de la mesure, posée toute seule d'après le titre (icFor) */
function iconTitles(root){for(const el of root.querySelectorAll('.panel>h2,.panel>.ph>h2,.sech>h2,.ms-sec')){if(el.querySelector('.hi'))continue;
  const own=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' '),k=icFor(own);if(k)el.insertAdjacentHTML('afterbegin',pill(k))}}
function glossify(root){const seen=new Set([...root.querySelectorAll('.glq')].map(b=>b.dataset.g));
 for(const el of root.querySelectorAll(GLSEL)){if(el.querySelector('.glq')||el.closest('button,a,label,select,.adv:not(.deep-on *)'))continue;
  const tn=[...el.childNodes].filter(n=>n.nodeType===3),own=tn.map(n=>n.textContent).join(' ');
  const g=GLOSS.find(x=>x[1].test(own));if(!g||seen.has(g[0]))continue;seen.add(g[0]);
  /* juste après le texte qui contient le terme (et pas après un sous-titre comme « normale 51 ms ») */
  const at=tn.find(n=>g[1].test(n.textContent))||tn[tn.length-1],b=document.createElement('button');
  b.type='button';b.className='glq';b.dataset.act='gloss';b.dataset.g=g[0];b.setAttribute('aria-label',`Qu'est-ce que ${g[2]} ?`);b.textContent='?';
  /* le « ? » reste collé au dernier mot : il ne part jamais seul à la ligne */
  const t=at.textContent,m=t.match(/(\S+)(\s*)$/);if(!m){at.after(b);continue}
  const w=document.createElement('span');w.className='glw';w.textContent=m[1];at.textContent=t.slice(0,m.index);at.after(w);w.append(b);if(m[2])w.after(document.createTextNode(m[2]))}}
/* Menus et tableaux qui défilent de côté : un fondu sur le bord où il reste quelque chose à voir
   (à droite au départ, des deux côtés au milieu, à gauche à la fin), comme sur iPhone. */
{const SEL='.seg,.scroll,#favs,.chips.scr',upd=e=>{const m=e.scrollWidth-e.clientWidth;e.classList.toggle('ovf',m>2);e.classList.toggle('ef-l',m>2&&e.scrollLeft>2);e.classList.toggle('ef-r',m>2&&e.scrollLeft<m-2)};
 /* un menu qui déborde montre son choix actif : si « Blessure » est choisi, il n'est pas caché hors de l'écran */
 const show=e=>{const on=e.querySelector(':scope>.on');if(!on||on===e._on)return;e._on=on;const l=on.getBoundingClientRect().left-e.getBoundingClientRect().left+e.scrollLeft,r=l+on.offsetWidth;if(l<e.scrollLeft||r>e.scrollLeft+e.clientWidth)e.scrollLeft=Math.max(0,l-24)};
 let q=0;const all=()=>{q=0;$$(SEL).forEach(e=>{upd(e);if(e.classList.contains('ovf'))show(e),upd(e)});$$('.view:not([hidden]),#msheet:not([hidden])').forEach(r=>{iconTitles(r);glossify(r)})},later=()=>{if(!q)q=requestAnimationFrame(all)};
 document.addEventListener('scroll',e=>{const t=e.target;if(t.matches&&t.matches(SEL))upd(t)},{capture:true,passive:true});
 new MutationObserver(later).observe(document.body,{childList:true,subtree:true,attributeFilter:['hidden']});addEventListener('resize',later);later()}
{const T=$('#tip'),place=e=>{const w=T.offsetWidth,h=T.offsetHeight,W=document.documentElement.clientWidth;let x=e.pageX+14,y=e.pageY-h-12;if(x+w>W-8)x=e.pageX-w-14;if(y<scrollY+8)y=e.pageY+18;T.style.left=Math.max(8,x)+'px';T.style.top=y+'px'};
 document.addEventListener('pointerover',e=>{const t=e.target.closest&&e.target.closest('[data-tip]');if(t&&e.pointerType!=='mouse'&&t.closest('#wk'))return;if(!t){T.hidden=true;return}T.textContent=t.dataset.tip;T.hidden=false;place(e)});
 document.addEventListener('pointermove',e=>{if(!T.hidden&&!T.dataset.own)place(e)});const hideT=e=>{if(e.pointerType!=='mouse'&&!T.dataset.own)T.hidden=true};document.addEventListener('pointerup',hideT);document.addEventListener('pointercancel',hideT);document.addEventListener('scroll',()=>{T.hidden=true;$$('.ov').forEach(o=>o.innerHTML='')},{passive:true,capture:true})}

/* ---------- gestes : glisser d'un jour à l'autre, tirer pour synchroniser ---------- */
{const sc=$('#sc'),wrap=$('#sc>.wrap'),ptr=$('#ptr'),dayV=()=>DAYV.includes(cur());
 let x0=null,y0=0,dx=0,dy=0,tx=0,vx=0,hist=[],past=false,lock=null,armed=false;const PULL=86;
 const skip=t=>t.closest('.fig,.scroll,.seg,.chips,input,textarea,select,label,#wk,.rc-d,.dial,#tabs,#sheet');
 const setPull=d=>{const p=Math.min(1,d/PULL);ptr.style.setProperty('--p',p);ptr.style.transform=`translate(-50%,${Math.min(d,PULL*1.3)*.6-40}px)`;ptr.style.opacity=Math.min(1,p*1.6);
  if(p>=1&&!armed){armed=true;buzz('light')}else if(p<1)armed=false};
 sc.addEventListener('touchstart',e=>{x0=null;if(e.touches.length!==1||!dayV()||skip(e.target)||msKind||!$('#brief').hidden)return;
  x0=e.touches[0].clientX;y0=e.touches[0].clientY;dx=dy=0;tx=0;vx=0;lock=null;armed=false;past=false;hist=[[performance.now(),x0]]},{passive:true});
 const band=x=>x/(1+Math.abs(x)/90)*.55;
 sc.addEventListener('touchmove',e=>{if(x0==null)return;const t=e.touches[0];dx=t.clientX-x0;dy=t.clientY-y0;
  if(!lock&&(Math.abs(dx)>10||Math.abs(dy)>10)){lock=Math.abs(dx)>Math.abs(dy)*1.2&&!paging?'x':dy>0&&scrollY<=0&&HKN&&!hkBusy?'pull':'y';
   if(lock==='x'){wrap.getAnimations().forEach(a=>a.cancel());wrap.style.willChange='transform,opacity';x0+=dx>0?10:-10;dx=t.clientX-x0}}
  if(lock==='x'){e.preventDefault();const stop=dx<0&&S.day>=today(),W=innerWidth;tx=stop?band(dx):dx;
   wrap.style.transform=`translate3d(${tx}px,0,0)`;wrap.style.opacity=stop?'':String(1-Math.min(.35,Math.abs(dx)/W*.5));
   const now=performance.now();hist.push([now,t.clientX]);while(hist.length>2&&now-hist[0][0]>90)hist.shift();
   const go=!stop&&Math.abs(dx)>W*.22;if(go!==past){past=go;if(go)buzz('light')}}
  else if(lock==='pull')setPull(Math.max(0,dy*.55))},{passive:false});
 const end=async()=>{if(x0==null)return;x0=null;
  if(lock==='x'){wrap.style.willChange='';const [t0,p0]=hist[0],[t1,p1]=hist[hist.length-1];vx=t1>t0?(p1-p0)/(t1-t0):0;
   const n=dx>0?-1:1,can=n<0||S.day<today(),fling=Math.abs(vx)>.45&&Math.sign(vx)===Math.sign(dx)&&Math.abs(dx)>24;
   if(can&&(Math.abs(dx)>innerWidth*.22||fling))pageTo(addD(S.day,n),{dx:tx,v:vx});
   else{const from=tx;wrap.style.transform='';wrap.style.opacity='';if(Math.abs(from)>1&&!calm())wrap.animate([{transform:`translate3d(${from}px,0,0)`},{transform:'translate3d(0,0,0)'}],{duration:520,easing:'cubic-bezier(.25,1.45,.4,1)'})}}
  else if(lock==='pull'){if(armed){buzz('ok');await syncSpin()}else{ptr.style.transition='transform .35s cubic-bezier(.2,.8,.2,1),opacity .25s';ptr.style.transform='translate(-50%,-40px)';ptr.style.opacity=0;setTimeout(()=>{ptr.style.transition=''},360)}}
  lock=null};
 sc.addEventListener('touchend',end);sc.addEventListener('touchcancel',end)}

/* Synchronisation : le logo d'Arden se dessine puis tourne sous la barre du haut, au moins un tour complet
   (assez pour qu'on le voie), puis disparaît ; la mise à jour se confirme d'un mot. */
async function syncSpin(){const ptr=$('#ptr');if(hkBusy)return;ptr.style.transition='transform .35s cubic-bezier(.25,1.4,.4,1),opacity .2s';ptr.style.setProperty('--p',1);
 ptr.style.transform='translate(-50%,0)';ptr.style.opacity=1;ptr.classList.add('spin');const t0=performance.now();
 try{await hkSync({spin:true})}finally{const left=Math.max(0,1100-(performance.now()-t0));await new Promise(r=>setTimeout(r,left));
  ptr.style.transition='transform .4s cubic-bezier(.4,0,.2,1),opacity .3s';ptr.style.transform='translate(-50%,-40px) scale(.6)';ptr.style.opacity=0;
  setTimeout(()=>{ptr.classList.remove('spin');ptr.style.transition='';ptr.style.setProperty('--p',0)},420)}}
/* ---------- données Apple Santé : fusion d'un import ---------- */
function applyHealth(R,inc=false){
 /* Synchro incrémentale : le premier jour lu est incomplet (sa nuit commence la veille), on le laisse de côté. */
 if(inc){const d={...R.d},x={...R.det};delete d[R.from];delete x[R.from];R={...R,d,det:x}}
 const hrmax=!inc||!S.health.hrmax?R.hmax:Object.values(R.d).some(o=>o.wk)?Math.max(S.health.hrmax,R.hmax):S.health.hrmax;
 const all={...S.health.d,...R.d};let ks=Object.keys(all).sort().slice(-400),keep;
 for(;;){keep={};ks.forEach(k=>keep[k]=all[k]);if(JSON.stringify(keep).length<235000||ks.length<=60)break;ks=ks.slice(20)}
 S.health={upd:today(),last:R.last||S.health.last||'',hrmax,rm:R.rm||!!S.health.rm,chk:R.chk||S.health.chk||null,d:keep};put.health();
 const det={...(S.detail.d||{}),...R.det},dk=Object.keys(det).sort().slice(-35);let dkeep;
 for(let n2=dk.length;;n2-=3){dkeep={};dk.slice(-n2).forEach(k=>dkeep[k]=det[k]);if(JSON.stringify(dkeep).length<235000||n2<=6)break}
 S.detail={d:dkeep};put.detail()}

/* ---------- données de démo ---------- */
const PROFILE_KEYS=['birth','sex','height','goalw','sups','goal','trackMu','trackProt'];
const hasRealData=()=>!S.set.demo&&!!(hKeys().length||S.sessions.length||Object.keys(S.days).length||S.med.length);
/* Démo ; avec { live: true }, une séance de muscu est en cours (pour voir « Séance en cours », l'éditeur, la progression) */
async function loadDemo(opts={}){
 if(S.set.demo)clearDemo();
 toast('Préparation des données de démo…');await new Promise(r=>setTimeout(r,30));
 const prev={};for(const k of PROFILE_KEYS)prev[k]=clone(S.set[k]??'');
 for(const k of PROFILE_KEYS)if(['sups','goal','trackMu','trackProt'].includes(k)||!has(S.set[k]))S.set[k]=clone(DEMO_PROFILE[k]);
 const R=await readHealth(new File([demoHealthXML()],'export.xml',{type:'text/xml'}),()=>{},S.set.sex,ageOf());
 S.health={upd:'',d:{}};S.detail={d:{}};applyHealth(R);
 const M=demoManual();S.cur=null;S.sessions=M.sessions;S.days=M.days;S.med=M.med;
 S.set.demo={prev};S.set.onb=1;S.day=today();put.set();put.day(today());
 if(opts.live)demoLive();
 hideOnb();renderEditor();if(location.hash!=='#aujourdhui')location.hash='aujourdhui';else renderSoft();
 toast(opts.live?'Démo chargée avec une séance en cours : touche « Séance en cours » pour l\'ouvrir.':'Données de démo chargées : un profil fictif sur deux mois.')}
/* Séance en cours de démo : la dernière séance du profil reprise il y a 26 minutes, charges proposées par la progression ;
   deux exercices terminés, le troisième à moitié, les deux derniers à faire. */
function demoLive(){const last=done().find(s=>s.kind!=='sport'&&(s.ex||[]).length);if(!last)return;
 const ex=last.ex.map(e=>({n:e.n,sets:prefill(e.n,null)}));
 ex.forEach((e,i)=>e.sets.forEach((x,j)=>{if(i<2||(i===2&&j<2))x.r=String(Math.max(1,num(x.p)||num(S.set.rmin))-(j>=2?1:0))}));
 S.cur={id:nid(),name:last.name,date:today(),ex,open:true,t:Date.now()-26*6e4,rpe:'',demo:1};saveCur()}
function clearDemo(){
 const prev=(S.set.demo&&S.set.demo.prev)||{};for(const k of PROFILE_KEYS)if(k in prev)S.set[k]=prev[k];
 delete S.set.demo;S.health={upd:'',d:{}};S.detail={d:{}};S.sessions=[];S.days={};S.med=[];S.cur=null;
 put.set();put.health();renderEditor()}

/* ---------- Apple Santé en direct (appli iOS) ---------- */
const HKV=2;
const syncWhen=()=>{const t=S.health.sync;if(!t)return'';const d=new Date(t),ds=iso(d),hm2=d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});return ds===today()?'synchronisé à '+hm2:ds===addD(today(),-1)?'synchronisé hier à '+hm2:'synchronisé le '+dShort(ds)};
async function hkConnect(){
 try{await authorizeHealth()}catch(e){toast(String(e&&e.message||e));return}
 return hkSync({full:true})}
async function hkSync({full=false,quiet=false,spin=false}={}){
 if(!HKN||hkBusy)return;hkBusy=true;
 /* HKV : version de l'analyse ; quand elle change (ex. récupération cardiaque estimée), on relit tout une fois */
 const inc=!full&&S.health.src==='hk'&&!!S.health.sync&&hKeys().length>0&&(S.health.v||0)>=HKV,up=!full&&!inc&&!!S.health.sync,from=inc?addD(iso(new Date(S.health.sync)),-3):addD(today(),-395);
 const bar=$('#syncbar'),bi=bar.querySelector('i'),lab=bar.querySelector('span');
 const prog=p=>{bi.style.width=Math.round(p)+'%';lab.textContent=(inc?'Mise à jour depuis Apple Santé… ':'Lecture d\'Apple Santé… ')+Math.round(p)+' %'};
 bar.hidden=(quiet||spin)&&inc;prog(0);
 try{
  if(S.set.demo)clearDemo();
  const R=await readHealthKit({from,sex:S.set.sex,age:ageOf(),onProgress:prog});
  if(!Object.keys(R.d).length){if(!inc)toast("Aucune donnée reçue d'Apple Santé. Vérifie l'accès : Réglages → Santé → Accès aux données et appareils → Arden.");return}
  applyHealth(R,inc);S.health.src='hk';S.health.sync=Date.now();S.health.v=HKV;put.health();
  if(up)toast('Apple Santé relu en entier : récupération cardiaque de tes entraînements ajoutée');else if(!inc)toast(`Apple Santé connecté : ${Object.keys(R.d).length} jours lus`);else if(!quiet)toast('Données mises à jour')
 }catch(e){console.error(e);toast("Lecture d'Apple Santé impossible : "+String(e&&e.message||e))}
 finally{hkBusy=false;bar.hidden=true;renderSoft();maybeBrief()}}
/* Textes et boutons propres à l'appli iOS */
function setupHK(){
 document.documentElement.classList.add('hk');
 const ch=$('#onb [data-go2="apple"]');ch.dataset.go2='hk';ch.querySelector('b').textContent='Connecter Apple Santé';ch.querySelector('small').textContent='Lecture seule : sommeil, cœur, activité, entraînements';
 /* avant la demande d'Apple : ce qui sera lu, pourquoi, et que rien n'est écrit ni envoyé */
 ch.insertAdjacentHTML('afterend','<p class="mute small ob-hk">Apple va te demander quelles données partager. Arden les lit seulement pour calculer tes scores : il n\'écrit rien dans Santé et rien ne quitte ton iPhone. Tu peux changer d\'avis dans Réglages → Santé.</p>');
 $('#hkpanel').hidden=false;$('#impt').textContent="Importer un fichier d'export (facultatif)";$('#hkmsg').after($('#hstat'));
 addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.health.src==='hk'&&!S.set.demo&&Date.now()-(S.health.sync||0)>6e4)hkSync({quiet:true})});
 /* appli ouverte : Apple Santé relu toutes les 5 min (sans bandeau), et le widget mis à jour avec ; la synchro
    manuelle (tirer vers le bas, capsule Santé) reste là pour l'avoir tout de suite */
 setInterval(async()=>{if(document.visibilityState!=='visible')return;
  if(S.health.src==='hk'&&!S.set.demo&&!hkBusy&&Date.now()-(S.health.sync||0)>27e4)await hkSync({quiet:true});widgetSoon()},3e5)}

/* ---------- feuilles modales (comme iOS) : séance, aliment ---------- */
let msKind='',foodMeal='';
const mealNow=()=>{const hr=new Date().getHours();return hr<11?'Petit-déjeuner':hr<15?'Déjeuner':hr<18?'Collation':'Dîner'};
function msBar(){const t=$('#mstitle'),l=$('#msl'),r=$('#msr');l.dataset.act='msclose';l.classList.remove('ms-back');
 if(msKind==='seance'){t.textContent=S.cur?(S.cur.edit?'Modifier la séance':'Séance en cours'):'Nouvelle séance';l.textContent=S.cur?'Fermer':'Annuler';r.innerHTML=!S.cur||watching()?'':`<button type="button" class="ms-btn ms-done" data-act="finish">${S.cur.edit?'OK':'Terminer'}</button>`}
 else if(msKind==='food'){t.textContent=pick&&pick.ek!=null?'Modifier':foodMeal;r.innerHTML='';
  /* fiche d'un aliment : « ‹ Retour » à gauche, comme sur iPhone, vers la recherche ; pas de « Fermer » à côté
     (toucher hors de la feuille la ferme toujours). Un aliment noté qu'on modifie n'a pas de page avant : « Fermer ». */
  if(pick&&pick.ek==null){l.textContent='Retour';l.dataset.act='pickback';l.classList.add('ms-back')}else l.textContent='Fermer'}
 else if(msKind==='checkin'){t.textContent=S.day===today()?"Check-in du jour":'Check-in du '+dShort(S.day);l.textContent='';r.innerHTML='<button type="button" class="ms-btn ms-done" data-act="msclose">OK</button>'}
 else if(msKind==='metric'){t.textContent=(MET[metK]||{}).t||'';l.textContent='';r.innerHTML='<button type="button" class="ms-btn ms-done" data-act="msclose">OK</button>'}
 else if(msKind==='meas'||msKind==='med'){t.textContent=msKind==='meas'?(formEdit?'Modifier':'Mensurations'):(formEdit?'Modifier':'Ajouter au dossier');l.textContent='Annuler';r.innerHTML='<button type="button" class="ms-btn ms-done" data-act="formok">'+(formEdit?'OK':'Ajouter')+'</button>'}
 else if(msKind==='home'){t.textContent='Personnaliser l\'accueil';l.textContent='';r.innerHTML='<button type="button" class="ms-btn ms-done" data-act="msclose">OK</button>'}
 else if(msKind==='wk'){const e=wkEntry();t.textContent=e?wkName(e):'';l.textContent='';r.innerHTML='<button type="button" class="ms-btn ms-done" data-act="msclose">OK</button>'}
 l.style.visibility=l.textContent?'':'hidden'}
function openSheet(k){msKind=k;if(k==='seance'&&S.cur&&!S.cur.edit)setTimeout(()=>{liveStart();liveTick()},0);document.documentElement.style.setProperty('--sy',scrollY+'px');const m=$('#msheet');$$('#msheet .ms-body').forEach(b=>b.hidden=b.dataset.k!==k);msBar();m.hidden=false;document.documentElement.classList.add('ms-open');m.querySelector('.ms-body:not([hidden])').scrollTop=0}
function closeSheet(){wkFor=null;if(!(HKN&&S.cur&&!S.cur.edit))liveStop();if(!msKind)return;
 /* une séance terminée rouverte pour la compléter : fermer enregistre les modifications */
 if(msKind==='seance'&&S.cur&&S.cur.edit){finish({msg:'Séance mise à jour.'});return}
 msKind='';pick=null;const a=document.activeElement;if(a&&$('#msheet').contains(a))a.blur();$('#msheet').hidden=true;document.documentElement.classList.remove('ms-open');setTimeout(renderSoft,0)}
function openFood(m){foodMeal=MEALS.includes(m)?m:mealNow();fAdded=[];fTab='';setTimeout(refreshProds,1200);$('#fq').value='';pick=null;renderPick();renderFoodSearch();openSheet('food');
 Promise.all([loadCiqual(),loadProduits()]).then(()=>{if(msKind==='food')renderFoodSearch()});if(matchMedia('(pointer:fine)').matches)$('#fq').focus()}

/* ---------- banque d'aliments : recherche, quantité, produits scannés ---------- */
let pick=null,fres=[],frec=[],scanStop=null,fAdded=[];
/* recherche en ligne sur Open Food Facts : mots cherchés, état (busy, ok, err) et produits trouvés */
let offS={q:'',st:'',res:[]};
function findOFF(q){if(!q||offS.st==='busy')return;offS={q,st:'busy',res:[]};renderFoodSearch();
 searchOFF(q).then(r=>{if(offS.q===q)offS={q,st:'ok',res:r.map(x=>({...x,src:'off',net:1}))}}).catch(()=>{if(offS.q===q)offS={q,st:'err',res:[]}})
  .finally(()=>{if(msKind==='food'&&!pick&&$('#fq').value.trim()===q){renderFoodSearch();if(offS.res.length)buzz('ok')}})}
const SRC={ciqual:'Ciqual (ANSES)',off:'Open Food Facts',mine:'Mon produit',base:'Valeurs moyennes',rec:'Déjà noté',fav:'Favori'};
const prods=()=>S.set.prods||(S.set.prods=[]);
/* produits scannés : on garde aussi la photo (vignette légère, pour l'affichage hors connexion), le Nutri-Score,
   le poids du paquet et les sucres, fibres, sel, graisses saturées quand Open Food Facts les connaît */
const PX=['img','th','ns','pk','qt','ml','sg','fi','sa','sf','r'];
function saveProd(f){const L=prods(),i=L.findIndex(x=>x.id===f.id),old=i>=0?L[i]:{},o={id:f.id,n:f.n,b:f.b||'',k:f.k,p:num(f.p),g:num(f.g),l:num(f.l),sv:f.sv||null,src:f.src||'off',t:Date.now()};
 for(const k of PX){const v=f[k]??old[k];if(v!=null&&v!=='')o[k]=v}
 if(i>=0)L.splice(i,1);L.unshift(o);if(L.length>300)L.length=300;for(let j=120;j<L.length;j++)delete L[j].th;put.set();return o}
/* la vignette se prépare en arrière-plan : la photo s'affiche déjà en ligne, la vignette prend le relais hors connexion */
function keepThumb(o){if(!o||o.th||!o.img)return;thumbOf(o.img).then(th=>{if(!th)return;const x=prods().find(y=>y.id===o.id);if(x){x.th=th;put.set()}})}
/* Produits scannés avant les photos : relus une fois, discrètement, au premier passage en ligne (seul le code-barres part) */
let pRefresh=false;
async function refreshProds(){if(pRefresh||!navigator.onLine)return;pRefresh=true;
 for(const f of prods().filter(x=>x.src==='off'&&!x.r).slice(0,8)){let r;try{r=await lookupOFF(f.id)}catch(e){pRefresh=false;return}
  f.r=1;if(r&&r.found){const n=r.prod;for(const k of ['img','ns','pk','qt','ml','sg','fi','sa','sf'])if(n[k]!=null&&n[k]!=='')f[k]=n[k];if(!f.sv&&n.sv)f.sv=n.sv;f.th=await thumbOf(f.img)||f.th}
  put.set();if(msKind==='food'&&!pick)renderFoodSearch()}}
/* retrouver le produit d'un aliment noté (par son code-barres, sinon par son nom) : photo, Nutri-Score, paquet */
let PIX=null,PIXv='';
function prodOf(x){const L=prods(),v=L.length+':'+(L[0]?L[0].t:0);if(!PIX||PIXv!==v){PIX=new Map();PIXv=v;for(const f of L){PIX.set(f.id,f);PIX.set(plain(f.n+(f.b?' · '+f.b:'')),f);if(!PIX.has(plain(f.n)))PIX.set(plain(f.n),f)}}
 return(x.id&&PIX.get(String(x.id)))||PIX.get(plain(itemName(x)))||null}
const capF=t=>{t=String(t||'');return t?t[0].toLocaleUpperCase('fr-FR')+t.slice(1):t};
/* « Velouté de potiron · Liebig » → nom et marque */
const nmBr=x=>{const n=itemName(x),i=n.lastIndexOf(' · ');return x.b?[n.replace(' · '+x.b,''),x.b]:i>0?[n.slice(0,i),n.slice(i+3)]:[n,'']};
/* vignette : la photo du produit s'il a été scanné ; un produit scanné sans photo reçoit l'arc d'Arden (celui du
   rafraîchissement, public/produit-sans-photo.png) ; un aliment courant, l'icône de sa famille (fruit, légume, viande…) */
const NOPH=import.meta.env.BASE_URL+'produit-sans-photo.png';
/* un produit de la table embarquée n'a pas encore de photo : il garde l'icône de sa famille, plus parlante que l'arc */
const isProd=x=>!x.db&&(/^\d{8,14}$/.test(String(x.id||''))||x.src==='off'||x.src==='mine');
function thumb(x,cls='fv'){const p=x.th||x.img?x:prodOf(x),src=p&&(p.th||p.img),k=foodFam(itemName(x)+(x.b?' · '+x.b:'')),pr=isProd(x)||!!p;
 if(!src&&pr)return `<span class="${cls} np" aria-hidden="true"><img src="${NOPH}" alt="" decoding="async"></span>`;
 return `<span class="${cls}${src?' ph':''}"${pr?' data-np="1"':''} style="--c:${icoCol(k)}" aria-hidden="true">${ico(k,'')}${src?`<img src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}</span>`}
/* la quantité prise d'habitude pour un aliment (dernière fois qu'il a été noté, sur deux mois) */
let QIX=null;
function lastQs(){const m=new Map();for(let i=0;i<60;i++)for(const x of dayIt(addD(today(),-i)).slice().reverse()){const q=num(x.q);if(!q)continue;const k=plain(itemName(x));if(!m.has(k))m.set(k,q);if(x.id&&!m.has(x.id))m.set(x.id,q)}return m}
const lastQ=f=>{QIX=QIX||lastQs();return(f.id&&QIX.get(String(f.id)))||QIX.get(plain(f.n+(f.b?' · '+f.b:'')))||QIX.get(plain(f.n))||null};
/* la portion qu'on montre et qu'ajoute le « + » : l'habitude, sinon la portion du paquet, sinon 100 g */
const portionOf=f=>lastQ(f)||num(f.sv)||100;
const qLab=(f,q)=>num(f.sv)&&Math.abs(q-num(f.sv))<.5?(f.su||'1 portion'):num(f.pk)&&Math.abs(q-num(f.pk))<.5?'le paquet':fx(q)+(f.ml?' ml':' g');
/* une ligne de liste : vignette, nom, puis marque · portion · kcal ; le nom ouvre la fiche, « + » ajoute tout de suite */
const frow=(x,open,add,sub)=>{const [n]=nmBr(x);return `<li>${thumb(x)}<button type="button" class="fr" ${open}><span><b>${esc(capF(n))}</b><small>${sub}</small></span></button>${add?`<button type="button" class="fadd" ${add} aria-label="Ajouter ${esc(n)}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>`:''}</li>`};
const subOf=f=>{if(f.src==='base'||f.src==='ciqual'||f.src==='off'||f.src==='mine'){if(f.k==null)return'valeurs à compléter';const q=portionOf(f);return esc([f.b,`${qLab(f,q)} · ${r0(num(f.k)*q/100)}\u00a0kcal`].filter(Boolean).join(' · '))}
 const [,br]=nmBr(f);return esc([br,qtyTxt(f),r0(kcalOf(f))+'\u00a0kcal'].filter(Boolean).join(' · '))};
const mealTo=m=>m==='Collation'?'en collation':m==='Petit-déjeuner'?'au petit-déjeuner':'au '+m.toLowerCase();
/* Feuille Repas : le repas (avec ce qui y est déjà noté), chercher, scanner ou juste des calories, puis une seule liste
   à la fois (habituels, favoris, produits scannés) */
let fTab='';
function renderFoodSearch(){const q=$('#fq').value.trim();$('#fhome').hidden=!!q;QIX=null;
 const today_=dayIt(S.day);
 $('#fmeals').innerHTML=MEALS.map(m=>{const k=today_.filter(x=>x.m===m).reduce((a,x)=>a+kcalOf(x),0);return `<button type="button" class="${m===foodMeal?'on':''}" data-act="fmeal" data-m="${esc(m)}" aria-pressed="${m===foodMeal}"><span>${m==='Petit-déjeuner'?'Petit-déj':m}</span><small>${k?r0(k)+' kcal':'–'}</small></button>`}).join('');
 frec=recentItems(foodMeal,12);
 const y=dayIt(addD(S.day,-1)).filter(x=>x.m===foodMeal),already=today_.some(x=>x.m===foodMeal);
 $('#fyest').innerHTML=y.length&&!already?`<button type="button" class="fyest" data-act="likey" data-m="${esc(foodMeal)}"><i><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg></i><span><b>Comme hier</b><small>${esc(y.slice(0,3).map(x=>capF(nmBr(x)[0])).join(', '))}${y.length>3?'…':''} · ${r0(y.reduce((a,x)=>a+kcalOf(x),0))} kcal</small></span><em>+</em></button>`:'';
 const mp=prods(),habit=frec.length&&frec.every(x=>x.m===foodMeal);
 const cb=combos(),T=[['rec',habit?'Habituels':'Récents',frec.length],['cmb','Mes repas',cb.length],['fav','Favoris',S.set.foods.length],['prod','Produits',mp.length]].filter(t=>t[2]);
 if(!T.some(t=>t[0]===fTab))fTab=T.length?T[0][0]:'';
 const head=habit?(foodMeal==='Petit-déjeuner'?'Au petit-déjeuner':foodMeal==='Collation'?'En collation':'Au '+foodMeal.toLowerCase())+', d\'habitude':'Récents';
 $('#fpills').innerHTML=T.length>1?`<div class="chips scr ftabs" role="tablist" aria-label="Listes d'aliments">${T.map(([k,l,n])=>`<button type="button" role="tab" class="chip${k===fTab?' on':''}" aria-selected="${k===fTab}" data-act="ftab" data-t="${k}">${l}<span>${n}</span></button>`).join('')}</div>${fTab==='rec'&&habit?`<p class="fhint">${esc(head)}</p>`:''}`
  :T.length?`<h3 class="ms-sec">${esc(T[0][0]==='rec'?head:T[0][0]==='fav'?'Favoris':T[0][0]==='cmb'?'Mes repas':'Mes produits')}</h3>`:'';
 $('#frec').hidden=fTab!=='rec';$('#fcmb').hidden=fTab!=='cmb';$('#ffav').hidden=fTab!=='fav';
 $('#fcmb').innerHTML=cb.map((c,i)=>`<li>${thumb(c.items[0]||{n:c.n})}<button type="button" class="fr" data-act="cmbadd" data-i="${i}"><span><b>${esc(c.n)}</b><small>${esc(c.items.map(x=>capF(nmBr(x)[0])).slice(0,3).join(', '))}${c.items.length>3?'…':''} · ${r0(c.items.reduce((a,x)=>a+kcalOf(x),0))} kcal</small></span></button><button type="button" class="fadd" data-act="cmbadd" data-i="${i}" aria-label="Ajouter ${esc(c.n)}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></li>`).join('');$('#mprods').hidden=fTab!=='prod';
 $('#frec').innerHTML=frec.map((x,i)=>frow(x,`data-act="ropen" data-i="${i}"`,`data-act="rplus" data-i="${i}"`,subOf(x))).join('');
 $('#ffav').innerHTML=S.set.foods.map((f,k)=>frow(f,`data-act="favopen" data-k="${k}"`,`data-act="fav" data-k="${k}"`,subOf(f))).join('');
 $('#mprods').innerHTML=mp.slice(0,20).map((f,i)=>frow(f,`data-act="mprod" data-i="${i}"`,f.k!=null?`data-act="mplus" data-i="${i}"`:'',subOf(f))).join('');
 $('#fempty').hidden=!!(q||T.length||$('#fyest').innerHTML);
 renderBasket();
 if(!q){$('#fres').innerHTML='';return}
 const net=offS.q===q&&offS.st==='ok';
 fres=searchFoods(q,{prods:mp,favs:S.set.foods,recents:frec,extra:net?offS.res:[]});
 /* pas encore trouvé ? Open Food Facts en ligne, seulement si on le demande (seuls les mots tapés partent) */
 const st=offS.q===q?offS.st:'',on=`<b>Chercher sur Open Food Facts</b><small>« ${esc(q)} », en ligne, parmi tous les produits vendus en France</small>`;
 const offLi=st==='ok'?(offS.res.length?'':`<li class="fnone">Rien de plus sur Open Food Facts pour « ${esc(q)} ».</li>`)
  :st==='busy'?`<li><button type="button" class="fr fq2" disabled aria-busy="true"><span><b>Recherche sur Open Food Facts…</b><small>en ligne</small></span></button></li>`
  :`<li><button type="button" class="fr fq2" data-act="foff"><span>${st==='err'?`<b>Open Food Facts ne répond pas</b><small>vérifie ta connexion, puis touche pour réessayer</small>`:on}</span></button></li>`;
 $('#fres').innerHTML=(fres.length?fres.map((f,i)=>frow(f,`data-act="fpick" data-i="${i}"`,f.src==='fav'?`data-act="fav" data-k="${f.id.slice(1)}"`:f.k!=null?`data-act="fplus" data-i="${i}"`:'',`${subOf(f)}${f.src==='ciqual'||f.src==='base'||f.db||f.net?'':` · ${SRC[f.src]||''}`}`)).join('')
  :`<li class="fnone">Aucun aliment ne correspond à « ${esc(q)} ».</li>`)
  +offLi+`<li><button type="button" class="fr fq2" data-act="fquick"><span><b>Ajouter « ${esc(q)} » à la main</b><small>juste les calories, sans chercher plus loin</small></span></button></li>`}
/* ce qui vient d'être ajouté au repas, en bas de la feuille : on enchaîne, puis « Terminé » */
function renderBasket(){const b=$('#fbasket');if(!b)return;const n=fAdded.length,k=fAdded.reduce((a,x)=>a+kcalOf(x),0);b.hidden=!n||!!pick;
 b.innerHTML=n?`<span><b>${n} ajouté${n>1?'s':''}</b> · ${r0(k)} kcal · ${esc(foodMeal.toLowerCase())}</span><button type="button" class="btn pri small" data-act="msclose">Terminé</button>`:''}
function addNow(x){const o=pushItem(x,foodMeal);fAdded.push(o);buzz('ok');renderNutri();toast(`${capF(nmBr(o)[0])} · ${r0(o.k)} kcal`,()=>{const D=getDay(S.day),i=D.items.indexOf(o);if(i>=0)D.items.splice(i,1);fAdded=fAdded.filter(z=>z!==o);put.day(S.day);renderNutri();if(msKind==='food')renderFoodSearch()});
 if(msKind==='food'){$('#fq').value='';renderFoodSearch()}return o}
/* une fiche (aliment de la base, produit, ou aliment déjà noté) → valeurs pour 100 g + quantité.
   Un aliment noté qui vient d'un produit scanné rouvre la fiche du produit (photo, Nutri-Score, paquet). */
const asFood=x=>{if(!Array.isArray(x.c))return null;const p=prodOf(x);if(p&&p.k!=null)return{...p};
 return{n:itemName(x),b:x.b||'',k:x.c[0],p:x.c[1],g:x.c[2],l:x.c[3],sv:num(x.sv)||null,su:x.u||'',src:'rec',id:x.id}};
function foodItem(f,q){const x=forGrams(f,q),o={n:f.n+(f.b&&f.src!=='rec'?' · '+f.b:''),p:x.p,k:x.k,q:Math.round(q*10)/10,c:[num(f.k),num(f.p),num(f.g),num(f.l)]};if(x.g)o.g=x.g;if(x.l)o.l=x.l;if(f.sv){o.sv=f.sv;o.u=f.su||'1 portion'}if(/^\d{8,14}$/.test(f.id||''))o.id=String(f.id);if(f.ml)o.ml=1;return o}
/* Étape « quantité » : un grand total qui suit la quantité ; portions toutes prêtes */
function openPick(f,note='',opt={}){if(msKind!=='food')openFood(opt.meal||mealNow());QIX=null;pick={f:{...f},q:opt.q||lastQ(f)||f.sv||100,note,edit:f.k==null||!f.n,fav:false,ek:opt.ek??null,quick:!!opt.quick};renderPick();msBar();{const sb=$('#msheet .ms-body:not([hidden])');if(sb)sb.scrollTop=0}
 setTimeout(()=>{const el=pick&&(pick.quick?$(pick.f.n?'#qk-k':'#qk-n'):pick.edit?$('#pk-n'):null);if(el)el.focus({preventScroll:true})},80)}
/* portions concrètes : l'habitude, la portion du paquet, ½ paquet, tout le paquet, 100 g */
function pickPortions(f){const sv=num(f.sv),pk=num(f.pk)||pkGrams(null,null,f.qt),last=lastQ(f),L=[];
 const add=(q,l,g=true)=>{q=Math.round(q*10)/10;if(q>0&&q<=5000&&!L.some(x=>Math.abs(x[0]-q)<.5))L.push([q,l,g])};
 if(sv)add(sv,f.su||'1 portion');
 if(pk&&pk<=3000){if(pk>=60&&pk/2>(sv||0)*1.2)add(pk/2,f.ml?'La moitié':'½ paquet');add(pk,f.ml?'En entier':'Tout le paquet')}
 else if(sv){add(sv*2,'2 portions');add(sv/2,'½ portion')}
 if(last)add(last,'Comme d\'hab');
 const u=f.ml?' ml':' g';add(100,'100'+u,false);for(const q of [50,150,200])if(L.length<4)add(q,q+u,false);
 return L.slice(0,4).sort((a,b)=>a[0]-b[0])}
const NSC={a:'var(--ok)',b:'color-mix(in oklab,var(--ok) 55%,var(--str))',c:'var(--str)',d:'var(--eff)',e:'var(--bad)'};
function renderPick(){const el=$('#fpick');$('#fsearch').hidden=!!pick;$('.fsr').hidden=!!pick;$('#fmeals').hidden=!!pick;el.hidden=!pick;if(!pick){el.innerHTML='';renderBasket();return}const f=pick.f;renderBasket();
 const star=`<button type="button" class="pkfav${pick.fav?' on':''}" data-act="pkfav" aria-pressed="${pick.fav}" aria-label="Garder dans mes favoris"><svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg></button>`;
 const foot=pick.ek!=null?`<div class="pk-act"><button type="button" class="btn pri" data-act="pickadd" id="pkgo">Enregistrer</button><button type="button" class="btn danger" data-act="pkdel">Supprimer</button></div>`
  :`<div class="pk-act"><button type="button" class="btn pri" data-act="pickadd" id="pkgo">Ajouter</button></div>`;
 if(pick.quick){el.innerHTML=`<div class="pick">${pick.note?`<p class="vd">${esc(pick.note)}</p>`:''}<div class="pk-h"><span><b>${pick.ek!=null?'Modifier':f.n&&f.k!=null?esc(capF(f.n)):'Ajout rapide'}</b><small>${pick.ek!=null?esc(foodMeal):f.n&&f.k!=null?'Ajuste les calories si besoin.':'Seulement ce que tu sais : les calories suffisent.'}</small></span>${star}</div>
   <div class="qk"><label class="qk-big"><input id="qk-k" inputmode="numeric" placeholder="0" value="${f.k!=null?r0(f.k):''}" aria-label="Calories"><span>kcal</span></label>
   <label class="qk-row"><span>Nom</span><input id="qk-n" placeholder="ex. Plat du midi" value="${esc(f.n||'')}" autocomplete="off"></label>
   <label class="qk-row"><span>Protéines</span><span class="qk-u"><input id="qk-p" inputmode="decimal" placeholder="facultatif" value="${num(f.p)?String(f.p).replace('.',','):''}"> g</span></label></div>${foot}</div>`;return}
 const sv=num(f.sv),step=sv&&sv<=60?sv/2:10,qs=pickPortions(f),pk=num(f.pk)||pkGrams(null,null,f.qt);
 const sub=pick.edit?`Code-barres ${esc(f.id)} · valeurs pour 100 g, sur l'emballage`:esc([f.b,f.qt||(pk?fx(pk)+' g':''),f.src==='off'||f.src==='mine'?'':SRC[f.src]].filter(Boolean).join(' · '));
 const ns=f.ns&&NSC[f.ns]?`<span class="pk-ns" style="--c:${NSC[f.ns]}"><span>Nutri-Score</span><b>${f.ns.toUpperCase()}</b></span>`:'';
 el.innerHTML=`<div class="pick">${pick.note?`<p class="vd">${esc(pick.note)}</p>`:''}
  <div class="pk-card">${pkPhoto(f)}<span class="pk-id"><b>${pick.edit?(f.src==='mine'?'Nouveau produit':'À compléter'):esc(capF(f.n))}</b><small>${sub}</small>${ns}</span>${star}</div>
  ${pick.edit?`<div class="pk-ed"><label>Nom<input id="pk-n" value="${esc(f.n)}" placeholder="ex. Yaourt grec nature"></label><label>Calories (kcal)<input id="pk-k" inputmode="decimal" value="${f.k??''}"></label><label>Protéines (g)<input id="pk-p" inputmode="decimal" value="${f.p??''}"></label><label>Glucides (g)<input id="pk-g" inputmode="decimal" value="${f.g??''}"></label><label>Lipides (g)<input id="pk-l" inputmode="decimal" value="${f.l??''}"></label></div>`:''}
  <div class="pk-tot"><b id="pkk">0</b><span>kcal</span></div>
  <p class="pk-r" id="pkr"></p>
  <div class="pk-q"><button type="button" class="pkst" data-act="pkstep" data-d="${-step}" aria-label="Moins">−</button><label><input id="pq" inputmode="decimal" value="${esc(String(Math.round(pick.q*10)/10).replace('.',','))}" aria-label="Quantité en ${f.ml?'millilitres':'grammes'}"><span>${f.ml?'ml':'g'}</span></label><button type="button" class="pkst" data-act="pkstep" data-d="${step}" aria-label="Plus">+</button></div>
  <div class="pk-c${qs.some(([,l])=>l.length>9)?' two':''}">${qs.map(([q,l,g])=>`<button type="button" class="chip" data-act="pickq" data-q="${q}">${esc(l)}${g?`<small>${fx(q)} ${f.ml?'ml':'g'}</small>`:''}</button>`).join('')}</div>
  <div class="pk-mac" id="pkm"></div>
  <div class="pk-hints" id="pkh"></div>
  <details class="pk-nut"><summary>Valeurs nutritionnelles</summary><div id="pkt"></div></details>
  ${foot}</div>`;
 pickTotal();pickPhoto()}
const pkPhoto=f=>f.th||f.img?`<button type="button" class="pk-zoom" data-act="pkzoom" aria-label="Voir la photo en grand">${thumb(f,'pk-img')}<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M10 20H4v-6M20 4l-6 6M4 20l6-6"/></svg></i></button>`:thumb(f,'pk-img');
/* produit de la table embarquée : sa photo arrive d'Open Food Facts en ligne (seul le code-barres part), sans
   toucher au reste de la fiche (quantité en cours de saisie) */
function pickPhoto(){const f=pick&&pick.f;if(!f||!f.db||f.img||f.th||!navigator.onLine)return;const sp=prodOf(f);if(sp&&(sp.th||sp.img))return;
 lookupOFF(f.id).then(r=>{if(!r||!r.found||!r.prod.img||!pick||pick.f.id!==f.id)return;pick.f.img=r.prod.img;if(!pick.f.qt&&r.prod.qt)pick.f.qt=r.prod.qt;
  const el=$('#fpick .pk-card > .pk-img');if(el)el.outerHTML=pkPhoto(pick.f)}).catch(()=>{})}
/* repères de la journée (mêmes que la page Nutrition) */
function macRefs(){const T=num(S.set.prot),KT=num(S.set.kcal),rest=Math.max(0,KT-T*4);return{p:trackProt()&&T?T:KT*.15/4,g:rest*.55/4,l:rest*.45/9,kt:KT,pt:trackProt()&&T?T:0}}
function pickTotal(){if(!pick||pick.quick)return;const f=pick.f,q=num(pick.q),x=forGrams(f,q),ok=f.k!=null;$('#pkk').textContent=ok?r0(x.k):'–';
 /* ce que la journée contient déjà (sans l'aliment qu'on modifie) */
 const it=dayIt(S.day).filter((_,i)=>i!==pick.ek),K0=it.reduce((a,y)=>a+kcalOf(y),0),R=macRefs(),isT=S.day===today();
 const left=R.kt-K0-x.k;
 $('#pkr').innerHTML=!ok?'Indique au moins les calories pour 100 g (sur l\'emballage).'
  :`<b>${r0(x.k)} kcal</b><span>${!R.kt?`${fx(x.p)} g de protéines · ${fx(x.g)} g de glucides · ${fx(x.l)} g de lipides`:left>=0?`Après ça, il te restera <strong>${r0(left)} kcal</strong> ${isT?'aujourd\'hui':'ce jour-là'}.`:`Ça te met <strong>${r0(-left)} kcal</strong> au-dessus de ton objectif ${isT?'du jour':'de ce jour-là'}.`}</span>`;
 const go=$('#pkgo');if(go&&pick.ek==null)go.textContent=ok?`Ajouter · ${r0(x.k)} kcal ${mealTo(foodMeal)}`:'Ajouter';
 $$('#fpick [data-act=pickq]').forEach(b=>b.classList.toggle('on',Math.abs(+b.dataset.q-q)<.01));
 /* protéines, glucides, lipides : la part déjà mangée, puis ce que la portion ajoute */
 const mb=(lab,k,ref,c,tgt)=>{const v0=sum(it,k),v=x[k],w=z=>ref?clamp(z/ref*100,0,100).toFixed(1):0;
  return `<div class="mac" style="--c:${c}"><span>${lab}</span><i><b class="b0" style="width:${w(v0)}%"></b><b class="b1" style="left:${w(v0)}%;width:${clamp(+w(v0+v)-+w(v0),0,100).toFixed(1)}%"></b></i><em><b>+${fx(v)}</b> g${tgt?` · ${r0(v0+v)} / ${r0(tgt)}`:''}</em></div>`};
 $('#pkm').innerHTML=ok?`${mb('Protéines','p',R.p,'var(--nut)',R.pt)}${mb('Glucides','g',R.g,'var(--wat)',0)}${mb('Lipides','l',R.l,'var(--str)',0)}`:'';
 $('#pkh').innerHTML=ok?bul(foodHints(f,q,foodMeal),f.sg!=null||f.sa!=null||f.fi!=null?FH_WHY:''):'';
 /* valeurs nutritionnelles : pour 100 g et pour la portion */
 const rows=[['Énergie','k','kcal'],['Protéines','p','g'],['Glucides','g','g'],['dont sucres','sg','g'],['Fibres','fi','g'],['Lipides','l','g'],['dont saturés','sf','g'],['Sel','sa','g']].filter(([,k])=>has(f[k])&&(k==='k'||k==='p'||k==='g'||k==='l'||f[k]!==''));
 const v1=(k,r)=>k==='k'?r0(num(f.k)*r):fx(num(f[k])*r);
 $('#pkt').innerHTML=ok?`<table><thead><tr><th></th><th>Pour 100 ${f.ml?'ml':'g'}</th><th>Ta portion</th></tr></thead><tbody>${rows.map(([l,k,u])=>`<tr class="${l.startsWith('dont')?'sub':''}"><td>${l}</td><td>${v1(k,1)} ${u}</td><td>${v1(k,q/100)} ${u}</td></tr>`).join('')}</tbody></table>${f.src==='off'?'<p class="pk-src">Données et photo : Open Food Facts, base collaborative.</p>':f.src==='ciqual'?'<p class="pk-src">Valeurs : table Ciqual de l\'ANSES.</p>':''}`:''}
function addPicked(){if(pick.quick){const k=num($('#qk-k').value),p=num($('#qk-p').value),n=$('#qk-n').value.trim();if(!(k>0))return $('#qk-k').focus();
  const o={n:n||'Ajout rapide',k:Math.round(k),p};if(pick.fav&&!S.set.foods.some(y=>norm(y.n)===norm(o.n))){S.set.foods.push({...o,g:0,l:0});put.set()}return finishPick(o)}
 const f=pick.f,q=num(pick.q);if(pick.edit&&!f.n.trim())return $('#pk-n').focus();if(f.k==null)return $('#pk-k').focus();if(!(q>0))return $('#pq').focus();
 const o=foodItem(f,q);if(f.src!=='ciqual'&&f.src!=='base'&&f.src!=='rec')keepThumb(saveProd(f));
 if(pick.fav&&!S.set.foods.some(y=>norm(y.n)===norm(o.n)&&num(y.q)===o.q)){S.set.foods.push({...o});put.set()}
 finishPick(o)}
function finishPick(o){const ek=pick.ek;pick=null;
 if(ek!=null){const D=getDay(S.day),old=D.items[ek];D.items[ek]={...old,...o,m:old.m,t:old.t};if(!o.q){delete D.items[ek].q;delete D.items[ek].c}put.day(S.day);renderNutri();buzz('ok');closeSheet();toast('Modifié');return}
 renderPick();msBar();addNow(o)}
/* Photo du produit en grand : la vignette s'affiche tout de suite, la photo en meilleure résolution la remplace
   dès qu'elle arrive (en ligne). Toucher n'importe où, « Fermer » ou Échap referment. */
const bigImg=u=>String(u||'').replace(/\.(100|200)\.jpg$/,'.400.jpg');
const zoomOn=()=>{const z=$('#zoom');return!!z&&!z.hidden};
function openZoom(f){const src=f.img||f.th;if(!src)return;let z=$('#zoom');
 if(!z){z=document.createElement('div');z.id='zoom';z.setAttribute('role','dialog');z.setAttribute('aria-modal','true');z.dataset.act='zoomclose';document.body.append(z)}
 z.innerHTML=`<figure><img alt="${esc('Photo : '+capF(f.n))}" src="${esc(f.th||f.img)}" referrerpolicy="no-referrer"><figcaption><b>${esc(capF(f.n))}</b>${f.b?`<span>${esc(f.b)}</span>`:''}${f.img?'<small>Photo : Open Food Facts</small>':''}</figcaption></figure><button type="button" class="btn zclose" data-act="zoomclose">Fermer</button>`;
 z.hidden=false;document.documentElement.classList.add('zoom-open');buzz();setTimeout(()=>z.querySelector('.zclose')?.focus({preventScroll:true}),60);
 if(f.img){const big=new Image();big.referrerPolicy='no-referrer';big.onload=()=>{const im=z.querySelector('img');if(im&&!z.hidden)im.src=big.src};big.onerror=()=>{if(f.img!==f.th){const im=z.querySelector('img');if(im)im.src=f.img}};big.src=bigImg(f.img)}}
function closeZoom(){const z=$('#zoom');if(!z||z.hidden)return;z.hidden=true;z.innerHTML='';document.documentElement.classList.remove('zoom-open');const b=$('#fpick .pk-zoom');if(b)b.focus({preventScroll:true})}
/* toucher un aliment noté : on change la quantité, ou on le supprime */
function openEdit(k){const x=dayIt(S.day)[k];if(!x)return;const m=MEALS.includes(x.m)?x.m:'Collation',f=asFood(x);
 if(f)openPick(f,'',{q:num(x.q)||100,ek:k,meal:m});else openPick({n:itemName(x),k:kcalOf(x),p:num(x.p)},'',{quick:true,ek:k,meal:m})}
/* ---------- scan : caméra, puis Open Food Facts ---------- */
async function openScan(){const sc=$('#scan');sc.hidden=false;document.documentElement.classList.add('scan-open');$('#sccode').value='';$('#scmsg').textContent='Vise le code-barres de l\'emballage';sc.classList.remove('nocam');
 try{scanStop=await startScanner($('#scv'),c=>{scanStop=null;buzz('ok');closeScan();handleCode(c)});if(sc.hidden&&scanStop){scanStop();scanStop=null}}
 catch(e){sc.classList.add('nocam');$('#scmsg').textContent=e&&e.name==='NotAllowedError'?'Arden n\'a pas accès à la caméra (Réglages → Arden → Appareil photo). Tu peux taper le code :':'Caméra indisponible : tape les chiffres sous le code-barres.';setTimeout(()=>$('#sccode').focus(),60)}}
function closeScan(){if(scanStop){scanStop();scanStop=null}$('#scan').hidden=true;document.documentElement.classList.remove('scan-open')}
/* Alerte façon iOS : un titre, une phrase, des choix. Renvoie la clé du bouton touché (null si fermée). */
let dlgDone=null;
function ask(title,msg,btns){const d=$('#dlg');if(dlgDone)dlgDone(null);
 $('#dlgt').textContent=title;$('#dlgm').textContent=msg;
 $('#dlgb').innerHTML=btns.map(([k,l,cls])=>`<button type="button" class="btn${cls?' '+cls:''}" data-dlg="${k}">${esc(l)}</button>`).join('');
 d.hidden=false;document.documentElement.classList.add('dlg-open');buzz('warn');setTimeout(()=>$('#dlgb .btn')?.focus({preventScroll:true}),60);
 return new Promise(res=>{dlgDone=k=>{dlgDone=null;d.hidden=true;document.documentElement.classList.remove('dlg-open');res(k)}})}
const closeDlg=k=>{if(dlgDone)dlgDone(k)};
/* Noter → Poids : la pesée du matin dans une petite fenêtre, avec la dernière pesée pour repère */
async function askWeight(){const d=today(),D=getDay(d),W=weights(),wk=Object.keys(W).filter(k=>k<d).sort(),lk=wk[wk.length-1],last=lk?W[lk]:null;
 $$('#dlg .dlgin').forEach(x=>x.remove());
 const p=ask('Poids du matin',last?`Dernière pesée : ${fx(last)} kg, le ${dShort(lk)}.`:'Le matin, à jeun : c\'est le plus comparable d\'un jour à l\'autre.',[['cancel','Annuler'],['ok','Enregistrer','pri']]);
 /* pré-rempli avec la dernière pesée : d'un jour à l'autre, le poids change de quelques centaines de grammes,
    les boutons − / + suffisent le plus souvent (sans clavier) */
 const st0=has(D.bw)?num(D.bw):last;
 const w=document.createElement('div');w.className='dlgin dlgst';w.innerHTML=`<button type="button" class="dst" data-st="-1" aria-label="Moins 100 grammes">−</button><label><input id="dlgw" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="ex. 72,5" value="${st0?fx(st0):''}" aria-label="Poids en kilos"><span>kg</span></label><button type="button" class="dst" data-st="1" aria-label="Plus 100 grammes">+</button>`;
 $('#dlgm').after(w);const inp=$('#dlgw');inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();closeDlg('ok')}});
 w.querySelectorAll('.dst').forEach(b=>b.addEventListener('click',()=>{const v=num(inp.value)||last||70;inp.value=fx(Math.round(v*10+ +b.dataset.st)/10);buzz('light')}));
 if(matchMedia('(pointer:fine)').matches)setTimeout(()=>{inp.focus();inp.select()},90);
 const k=await p,v=num(inp.value);w.remove();
 if(k!=='ok')return;if(!(v>=25&&v<=350)){if(inp.value.trim())toast('Poids non reconnu : entre-le en kilos, par exemple 72,5');return}
 D.bw=Math.round(v*10)/10;put.day(d);renderView(cur());buzz('ok');
 toast(last?`${fx(D.bw)} kg · ${D.bw===last?'stable':sg(Math.round((D.bw-last)*10)/10)+' kg'} depuis le ${dShort(lk)}`:`${fx(D.bw)} kg enregistrés`)}
async function askNutriCalc(){const r=nutriCalc();
 if(r.miss)return ask('Il manque des infos',`Pour calculer tes besoins, renseigne ${r.miss.join(', ')}${r.miss.includes('ton poids')?' (une pesée dans Noter → Poids)':' dans « Ton profil »'}.`,[['ok','OK','pri']]);
 const k=await ask(`${r0(r.kcal)} kcal${r.prot?` · ${r.prot} g de protéines`:''}`,`Calculé à partir de ${r.how}${r.dir<0?`, moins 450 kcal pour aller vers ${fx(r.gw)} kg (environ 0,4 kg par semaine)${r.floor?', sans descendre sous ton métabolisme de base':''}`:r.dir>0?`, plus 300 kcal pour aller vers ${fx(r.gw)} kg`:', pour garder ton poids'}.${r.prot?` Protéines : ${fx(r.pf)} g par kg pour ${fx(r.wt)} kg.`:''}`,[['cancel','Annuler'],['ok','Appliquer','pri']]);
 if(k!=='ok')return;S.set.kcal=r.kcal;if(r.prot)S.set.prot=r.prot;put.set();renderSettings();buzz('ok');toast('Objectifs nutrition mis à jour')}
/* Code lu : produit déjà connu, trouvé sur Open Food Facts, ou alerte (inconnu, incomplet, hors connexion) */
async function handleCode(code){const known=prods().find(x=>x.id===code);if(known)return openPick(known);
 toast('Recherche du produit…');let r=null,f=null,err=false;
 try{r=await lookupOFF(code)}catch(e){err=true}
 $('#toast').classList.remove('on');
 if(r&&r.found){f={...r.prod,src:'off'};if(f.k!=null&&f.n){keepThumb(saveProd(f));return openPick(f)}}
 const blank={id:code,n:'',k:null,src:'mine'};
 const [t,m]=err?['Pas de connexion',`Impossible de chercher le code ${code} sur Open Food Facts pour l'instant. Tu peux réessayer, ou saisir le produit toi-même.`]
  :f?['Produit incomplet',`${f.n||'Ce produit'} est connu d'Open Food Facts, mais sans ses valeurs nutritionnelles. Complète-les une fois : Arden s'en souviendra au prochain scan.`]
  :['Produit inconnu',`Le code ${code} n'est pas encore dans Open Food Facts. Ajoute-le toi-même avec les valeurs de l'emballage : Arden s'en souviendra au prochain scan.`];
 const k=await ask(t,m,[['add',f?'Compléter moi-même':'Ajouter moi-même','pri'],[err?'retry':'rescan',err?'Réessayer':'Scanner à nouveau'],['cancel','Annuler','ghost']]);
 if(k==='add')return openPick(f||blank);
 if(k==='retry')return handleCode(code);
 if(k==='rescan')return openScan()}
function renderSessCard(){const c=S.cur,el=$('#sesscard');if(!el)return;
 const row=(m,col,ic,t,s2)=>`<button type="button" class="hr" data-act="msopen" data-m="${m}" style="--c:${col}"><i><svg viewBox="0 0 24 24">${ic}</svg></i><span><b>${t}</b><small>${s2}</small></span><em>›</em></button>`;
 if(c){const n=c.ex.filter(e=>norm(e.n)).length,h0=new Date(c.t||Date.now()).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
  el.innerHTML=`<div class="panel sessnow"><button type="button" class="hr" data-act="msopen" style="--c:var(--trn)"><i><svg viewBox="0 0 24 24">${IC.lift}</svg></i><span><b>${c.edit?'Séance à compléter':`<span class="beat" aria-hidden="true"></span>Séance en cours · <span data-since="${c.t||Date.now()}">${sinceTxt(c.t)}</span>`}</b><small>${esc(c.name||'Séance')} · ${n} exercice${n>1?'s':''} · ${c.edit?dShort(c.date)+' à '+h0:'commencée à '+h0}</small></span><em class="go">Ouvrir</em></button></div>`;return}
 {const rm=row('mu','var(--trn)',IC.lift,'Séance de muscu','Séries, charges et progression suggérée'),rs=row('sp','var(--eff)',IC.bolt,trackMu()?'Autre sport':'Sport','Course, vélo, natation, yoga…');el.innerHTML=`${probeHTML()||(!S.cur&&todoSess()?todoHTML():wkAskHTML(S.day))}<div class="panel sessnew"><h2>Noter une séance</h2>${trackMu()?rm+rs:rs+rm}</div>`}}

/* ---------- pages de détail des tuiles (comme dans Santé) ---------- */
let metK='',metP=30;
const dayKcal=d=>{const it=dayIt(d);return it.length?it.reduce((a,x)=>a+kcalOf(x),0):null};
const dayWat=d=>{const w=num((S.days[d]||{}).w)||num(H(d).wa);return w?w/1000:null};
const MET={
 burn:{t:'Calories brûlées',u:'kcal',col:'var(--eff)',cum:1,f:d=>{const x=burnOf(d);return x?x.total:null},bars:1,fmt:r0,
  about:'Ton corps dépense de l\'énergie en permanence, même au repos : c\'est le métabolisme de base, qui représente 60 à 70 % de la dépense d\'une journée chez la plupart des gens. Il dépend surtout de ta masse maigre, donc de ton poids, de ta taille, de ton âge et de ton sexe. La formule de Mifflin-St Jeor, utilisée ici, est celle que les études comparatives jugent la plus fiable chez l\'adulte : elle tombe à moins de 10 % près pour la majorité des gens. Le métabolisme de base est réparti sur les 24 heures, d\'où un total qui grimpe au fil de la journée. Les calories actives viennent de ta montre (mouvement et fréquence cardiaque) ; elles sont moins précises, avec des écarts de 20 % ou plus selon les activités. La digestion ajoute environ 10 % de ce que tu manges, non compté ici. C\'est une estimation, utile surtout pour suivre tes tendances.'},
 stz:{t:'Stress estimé',u:'/ 100',col:'var(--str)',f:d=>has(H(d).stz)?num(H(d).stz):null,line:1,fmt:r0,
  about:'Part des minutes de la journée où ta fréquence cardiaque était nettement au-dessus de ton repos alors que tu bougeais peu (hors sommeil et entraînement). Une FC qui monte sans effort physique reflète souvent une activation du système nerveux sympathique : stress, mais aussi caféine, chaleur, digestion, déshydratation ou station debout prolongée. C\'est donc une estimation, pas une mesure du stress. Sous 10, la journée a été calme ; au-delà de 20 à 30, elle a été chargée. La respiration lente (environ 6 cycles par minute), l\'activité physique régulière et un sommeil suffisant aident à faire baisser cette activation.'},
 hrv:{t:'VFC nocturne',u:'ms',col:'var(--mind)',f:d=>nhrv(d),line:1,fmt:r0,base:d=>{const b=nhrvBase(d);return b?{m:b.m,s:b.s}:null},
  about:'La variabilité de la fréquence cardiaque (VFC) mesure les petites différences de durée entre deux battements. Elle reflète surtout l\'activité du système nerveux parasympathique, celui du repos et de la récupération. Elle varie énormément d\'une personne à l\'autre (âge, génétique, condition physique) et baisse naturellement avec l\'âge : il n\'existe pas de bonne valeur universelle, et comparer la tienne à celle de quelqu\'un d\'autre n\'a pas de sens. Ce qui compte, c\'est ta tendance : au-dessus de ta plage habituelle, c\'est souvent signe de bonne récupération ; une baisse qui dure plusieurs jours accompagne fréquemment un manque de sommeil, l\'alcool, le stress, une maladie qui commence ou une charge d\'entraînement trop forte. L\'entraînement d\'endurance régulier tend à l\'augmenter sur plusieurs semaines. L\'Apple Watch mesure le SDNN, qui ne se compare pas directement au RMSSD utilisé par d\'autres appareils.'},
 rhr:{t:'FC au repos',u:'bpm',col:'var(--hrt)',f:d=>num(H(d).rhr)||null,line:1,fmt:r0,base:d=>{const b=zb(x=>num(H(x).rhr)||null,d);return b.m!=null?{m:b.m,s:Math.max(b.s,1.5)}:null},
  about:'La fréquence cardiaque au repos est le nombre de battements par minute quand tu es éveillé et immobile depuis un moment. Chez l\'adulte, 60 à 100 bpm est considéré comme normal ; les sportifs d\'endurance descendent souvent sous 60. Les grandes études de suivi associent une FC de repos plus basse à un meilleur pronostic cardiovasculaire et à une meilleure espérance de vie. L\'entraînement d\'endurance la fait baisser progressivement, sur plusieurs semaines à quelques mois. À court terme, une hausse de 5 bpm ou plus pendant plusieurs jours par rapport à ton habitude accompagne souvent fatigue, maladie, déshydratation, alcool, chaleur ou stress.'},
 rr:{t:'Respiration nocturne',u:'/min',col:'var(--rec)',f:d=>num(H(d).rr)||null,line:1,fmt:fx,base:d=>{const b=zb(x=>num(H(x).rr)||null,d);return b.m!=null?{m:b.m,s:Math.max(b.s,.4)}:null},
  about:'La fréquence respiratoire est le nombre de respirations par minute pendant ton sommeil. Chez l\'adulte au repos, 12 à 20 par minute est considéré comme normal. Elle est très stable d\'une nuit à l\'autre chez une même personne : c\'est l\'écart à ta propre habitude qui compte. Une hausse de 1 à 2 respirations par minute pendant plusieurs nuits accompagne souvent une infection qui commence, de la fièvre, un effort intense la veille, l\'alcool ou l\'altitude.'},
 o2:{t:'SpO₂ (oxygène dans le sang)',u:'%',col:'var(--wat)',f:d=>num(H(d).o2)||null,line:1,fmt:fx,base:d=>{const b=zb(x=>num(H(x).o2)||null,d);return b.m!=null?{m:b.m,s:Math.max(b.s,.6)}:null},
  about:'La saturation en oxygène (SpO₂) indique la part de l\'hémoglobine de ton sang qui transporte de l\'oxygène. Chez une personne en bonne santé, elle se situe le plus souvent entre 95 et 100 %, un peu plus bas la nuit et en altitude. La mesure au poignet est sensible aux mouvements et au serrage du bracelet : une valeur basse isolée n\'a souvent pas de sens. Des valeurs basses qui se répètent, surtout avec ronflements, réveils fréquents ou fatigue le matin, méritent d\'en parler à un médecin.'},
 tp:{t:'Température au poignet',u:'°C',col:'var(--str)',f:d=>has(H(d).tp)?num(H(d).tp):null,line:1,fmt:f2,base:d=>{const b=zb(x=>has(H(x).tp)?num(H(x).tp):null,d);return b.m!=null?{m:b.m,s:Math.max(b.s,.15)}:null},
  about:'La montre mesure la température de ta peau au poignet pendant ton sommeil. Elle est plus basse que la température du corps et dépend de la pièce et de la couette : seul l\'écart à ta propre habitude a du sens. Une hausse de quelques dixièmes de degré sur une ou plusieurs nuits accompagne souvent une infection qui commence, l\'alcool, un repas tardif ou une chambre plus chaude. Chez les femmes, elle suit aussi le cycle menstruel, avec une hausse d\'environ 0,3 °C après l\'ovulation.'},
 nmin:{t:'FC la plus basse la nuit',u:'bpm',col:'var(--hrt)',f:d=>num(H(d).nmin)||null,line:1,fmt:r0,base:d=>{const b=zb(x=>num(H(x).nmin)||null,d);return b.m!=null?{m:b.m,s:Math.max(b.s,1.5)}:null},
  about:'C\'est la fréquence cardiaque la plus basse atteinte pendant ton sommeil, souvent dans la deuxième moitié de la nuit. Elle reflète bien ta récupération : plus basse que d\'habitude, c\'est souvent signe d\'une bonne nuit ; plus haute de quelques battements, elle accompagne fréquemment l\'alcool, un repas tardif, un entraînement intense en soirée, le stress ou une maladie qui commence. L\'entraînement d\'endurance régulier la fait baisser sur plusieurs semaines.'},
 st:{t:'Pas',u:'pas',col:'var(--eff)',cum:1,f:d=>num(H(d).st)||null,bars:1,fmt:r0,goal:()=>num(S.set.steps),
  about:'Marcher davantage est l\'un des comportements les plus clairement associés à une meilleure santé. Dans les grandes études, le risque de mortalité baisse nettement à mesure que le nombre de pas augmente, jusqu\'à environ 8 000 à 10 000 pas par jour avant 60 ans et 6 000 à 8 000 après ; au-delà, le bénéfice se stabilise. Chaque tranche de 1 000 pas en plus compte, même en partant de peu. Le rythme compte aussi : une partie des pas faite à allure soutenue (marche rapide) apporte un bénéfice supplémentaire.'},
 nut:{t:'Nutrition',u:'kcal',col:'var(--nut)',cum:1,f:dayKcal,bars:1,fmt:r0,goal:()=>num(S.set.kcal),
  about:'Les besoins caloriques dépendent de ta taille, de ton poids, de ton âge et de ton activité ; les formules et les montres les estiment avec une erreur de plusieurs centaines de kcal. La mesure la plus fiable est tes « besoins caloriques réels » (onglet Nutrition), calculée à partir de ce que tu manges et de l\'évolution de ton poids. Pour les protéines, avec de la musculation, environ 1,6 g par kg de poids et par jour suffit à la plupart des gens pour garder ou développer du muscle, jusqu\'à 2,2 g/kg en déficit calorique ; les répartir en 3 ou 4 prises de 20 à 40 g aide. Le minimum pour la santé générale est de 0,8 g/kg.'},
 wat:{t:'Hydratation',u:'L',col:'var(--wat)',cum:1,f:dayWat,bars:1,fmt:fx,goal:()=>num(S.set.water)/1000,
  about:'Les apports en eau conseillés, boissons et aliments compris, sont d\'environ 2,5 L par jour pour un homme et 2 L pour une femme ; les boissons en apportent 70 à 80 %, le reste vient de l\'alimentation. Les besoins augmentent avec la chaleur, l\'altitude et l\'activité physique : compte environ 0,5 à 1 L de plus par heure d\'effort qui fait transpirer. La soif et une urine claire restent de bons repères au quotidien.'},
};
function openMetric(k){if(!MET[k])return;metK=k;openSheet('metric');renderMetric()}
function renderMetric(){const m=MET[metK];if(!m)return;const end=S.day,from=addD(end,-(metP-1)),pts=[];
 for(let x=from;x<=end;x=addD(x,1)){const v=m.f(x);if(v!=null&&isFinite(v))pts.push({x,y:Math.round(v*100)/100})}
 const part=m.cum&&end===today(),ys=pts.filter(p=>!(part&&p.x===end)).map(p=>p.y),av=avg(ys),mn=ys.length?Math.min(...ys):null,mx=ys.length?Math.max(...ys):null,last=m.f(end),b=m.base?m.base(end):null,goal=m.goal?m.goal():0;
 const U=v=>v==null?'–':`${m.fmt(v)}<small> ${m.u}</small>`,per=`${dShort(from)} – ${dShort(end)}`;
 const row=(l,v)=>`<div class="mrow"><span>${l}</span><b>${v}</b></div>`;
 /* interprétation de la valeur du jour */
 let note='';
 if(last!=null&&b&&(metK==='hrv'||metK==='rhr')){const lo=b.m-b.s,hi=b.m+b.s,z=(last-b.m)/b.s,lab=metK==='hrv'?(z>1?'au-dessus de ta plage habituelle, un signe fréquent de bonne récupération':z<-1?'sous ta plage habituelle. Une baisse isolée est courante ; si elle dure plusieurs jours, pense sommeil, alcool, stress, maladie ou charge d\'entraînement':'dans ta plage habituelle'):(z>1?`plus haute que d'habitude (${sg(Math.round(last-b.m))} bpm). Si cela dure plusieurs jours, pense fatigue, maladie, alcool ou stress`:z<-1?'plus basse que d\'habitude, ce qui va souvent avec une bonne récupération':'dans ta plage habituelle');
  note=`${metK==='hrv'?'Ta VFC':'Ta FC au repos'} (${m.fmt(last)} ${m.u}) est ${lab}. Plage habituelle sur 30 jours : ${m.fmt(lo)} à ${m.fmt(hi)} ${m.u}.`}
 else if(last!=null&&b&&['rr','o2','tp','nmin'].includes(metK)){const z=(last-b.m)/b.s,lo=b.m-b.s,hi=b.m+b.s,dd=Math.round((last-b.m)*100)/100,dv=metK==='tp'&&dd?` (${dd>0?'+':'−'}${f2(Math.abs(dd))} °C par rapport à ta normale)`:'';
  note=`Cette nuit : ${m.fmt(last)} ${m.u}${dv}, ${Math.abs(z)<=1?'dans ta plage habituelle':z>0?'au-dessus de ta plage habituelle':'sous ta plage habituelle'}. Plage habituelle sur 30 jours : ${m.fmt(lo)} à ${m.fmt(hi)} ${m.u}.`}
 else if(metK==='burn'){const x=burnOf(end),b=bmrInfo();note=(b.v?`Ton métabolisme de base est estimé à ${r0(b.v)} kcal par jour (${fx(b.wt)} kg, ${b.ht} cm, ${b.a} ans${b.sx?'':', sexe non précisé : moyenne homme-femme'}).`:`Pour calculer ton métabolisme de base, renseigne ${b.miss.join(', ')} (Plus → Réglages, et ton poids dans Nutrition). En attendant, l'appli utilise l'énergie au repos mesurée par Apple Santé.`)+(x?` ${end===today()?'Aujourd\'hui à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'Ce jour-là'} : ${r0(x.basal)} kcal de base + ${r0(x.active)} kcal actives = ${r0(x.total)} kcal.`:'')}
 else if(metK==='stz'&&last!=null)note=`Stress estimé de ${r0(last)} / 100 ce jour : ${stressLab(last).toLowerCase()}.`;
 else if(metK==='st'&&av!=null){const a=ageOf(),old=a!=null&&a>=60,g1=old?6000:8000;note=`Moyenne de ${r0(av)} pas par jour sur la période : ${av>=g1?'au niveau où la recherche observe l\'essentiel du bénéfice pour la santé':av>=g1-3000?'chaque millier de pas en plus apporterait un bénéfice mesurable':'augmenter progressivement, par exemple de 1 000 pas par jour chaque semaine, apporterait un bénéfice net'}.`}
 else if(metK==='nut'&&av!=null){const pr=[];for(let x=from;x<=end;x=addD(x,1)){const it=dayIt(x);if(it.length)pr.push(sum(it,'p'))}const W=weights(),wk=Object.keys(W).sort(),wt=wk.length?wAvg(W,wk[wk.length-1]):null,pa=avg(pr);note=`${r0(av)} kcal et ${r0(pa)} g de protéines par jour en moyenne sur les jours notés${wt?`, soit ${fx(pa/wt)} g/kg pour ${fx(wt)} kg`:''}.`}
 else if(metK==='wat'&&av!=null){note=`${fx(av)} L par jour en moyenne sur les jours notés, pour un objectif de ${fx(goal)} L.`}
 $('#mdet').innerHTML=`<div class="seg mseg">${[[7,'7 J'],[30,'30 J'],[182,'6 M']].map(([n,l])=>`<button type="button" data-act="mper" data-n="${n}" class="${metP===n?'on':''}">${l}</button>`).join('')}</div>
  <div class="panel"><div class="mhead"><span class="eyebrow">Moyenne${part?' · jours complets':''}</span><b class="big">${U(av)}</b><span class="mute small">${per}${pts.length&&pts.length<metP?` · ${pts.length} jour${pts.length>1?'s':''} avec mesure`:''}</span></div><div class="fig sm" id="mfig"><svg></svg></div></div>
  <div class="panel mstats">${row(end===today()?(part?"Aujourd'hui, en cours":"Aujourd'hui"):dShort(end),U(last))}${row('Minimum',U(mn))}${row('Maximum',U(mx))}${b?row('Plage habituelle (30 j)',`${m.fmt(b.m-b.s)} – ${m.fmt(b.m+b.s)}<small> ${m.u}</small>`):''}${goal?row('Objectif',U(goal)):''}</div>
  ${metK==='stz'?'<button type="button" class="btn pri ms-main" data-act="breath">Respiration guidée</button>':''}<h3 class="ms-sec">À propos</h3><div class="panel mabout">${note?`<p><b>${note}</b></p>`:''}<p>${m.about}</p><p class="mute small">Repères tirés des recommandations et de la recherche ; ils ne remplacent pas un avis médical.</p></div>`;
 const mh=$('#mdet .mhead'),mh0=mh.innerHTML,byD=new Map(pts.map(p=>[p.x,p.y]));
 setFig('#mfig',{marks:dayMarks(from,end,{night:1,train:metP<=30}),onScrub:dt=>{mh.innerHTML=dt==null||!byD.has(dt)?mh0:`<span class="eyebrow">${esc(dLong(dt))}</span><b class="big">${U(byD.get(dt))}</b><span class="mute small">${b?(()=>{const z=(byD.get(dt)-b.m)/b.s;return Math.abs(z)<=1?'dans ta plage habituelle':z>0?'au-dessus de ta plage habituelle':'sous ta plage habituelle'})():av!=null?`moyenne de la période : ${m.fmt(av)} ${m.u}`:''}</span>`},series:[{name:m.t,pts,col:m.col,bars:!!m.bars,dots:!m.bars&&metP<=30,r:3,w:2,last:!m.bars}],unit:m.u,zero:!!m.bars,hline:goal||null,band:b?[b.m-b.s,b.m+b.s]:null,fmt:m.fmt,empty:'Pas de mesure sur cette période'});
 if(msKind==='metric')msBar()}

/* ---------- rituels : la soirée, la semaine, le briefing du matin ---------- */
const NIGHT_TIPS=['Lumière tamisée et écrans en mode nuit','Chambre fraîche, autour de 18 °C','Pas de caféine après 14 h, dîner léger','Dix minutes de lecture ou de respiration lente','Même heure de coucher que d\'habitude, à 30 min près'];
function ritualHTML(d){if(d!==today()||!hKeys().length)return'';const n=new Date(),hr=n.getHours(),wd=n.getDay(),b=bedOf(d),bi=bedIn(d);
 if(b&&bi!=null&&(S.set.goal==='sommeil'?hr>=16&&bi<=420:hr>=18&&bi<=240)){const k=+d.slice(8)%NIGHT_TIPS.length,tips=[0,1,2].map(i=>NIGHT_TIPS[(k+i)%NIGHT_TIPS.length]);
  return `<div class="panel ritual eve"><span class="eyebrow">Ce soir</span><b class="rt">${bi<=10?'C\'est l\'heure de dormir':'Au lit dans '+fmtSl(bi)}</b><p>Vers ${hhmm(b.bed)}, pour ${fmtSl(b.need)} de sommeil et un réveil à ${hhmm(b.wake)}.</p><ul class="tips">${tips.map(t=>`<li>${t}</li>`).join('')}</ul></div>`}
 if(wd===1||(wd===0&&hr>=17)){const w=weekRecap();if(w)return `<button type="button" class="panel ritual wkr" data-go="tendances"><span class="eyebrow">Ta semaine est prête</span><b class="rt">${w.title}</b><p>${w.line}</p><span class="go">Voir et partager ›</span></button>`}
 if(hr<12&&S.set.brief===d&&(H(d).sl||recovery(d)))return `<button type="button" class="ritual-link" data-act="briefopen">${ARC}<span>Revoir le briefing du matin</span><em>›</em></button>`;
 return''}
/* La semaine en un coup d'œil : moyennes, jours actifs, et une image à partager. Le lundi, la semaine qui vient de finir. */
function weekRecap(e){e=e||(new Date().getDay()===1?addD(today(),-1):today());const ds=[];for(let i=6;i>=0;i--)ds.push(addD(e,-i));
 const val=f=>ds.map(d=>{const r=f(d);return r==null?null:typeof r==='object'?r.s:r}),av=a=>{const x=a.filter(y=>y!=null);return x.length?avg(x):null};
 const E=val(effortOf),R=val(recovery),Sl=val(sleepScore),act=ds.filter(d=>{const t=dayTrain(d);return t.mu.length+t.sp.length+t.ap.length>0}).length;
 const sl=avg(ds.map(d=>num(H(d).sl)).filter(x=>x>0)),r=av(R),s2=av(Sl),e2=av(E),n=ds.filter((d,i)=>R[i]!=null||Sl[i]!=null||E[i]!=null).length;
 if(n<3&&act<2)return null;
 const pv=ds.map(d=>addD(d,-7)),rp=av(pv.map(d=>recovery(d)?.s??null));
 const title=act>=4&&(r==null||r>=50)?'Semaine solide':act>=4?'Semaine chargée':r!=null&&r>=67?'Semaine pleine d\'énergie':act<=1?'Semaine calme':'Semaine régulière';
 const bi=R.reduce((b,v,i)=>v!=null&&(b<0||v>R[b])?i:b,-1);
 const line=[`${act} jour${act>1?'s':''} actif${act>1?'s':''}`,sl?`${fmtSl(sl)} de sommeil par nuit`:'',r!=null?`énergie moyenne de ${r0(r)} %${rp!=null&&Math.abs(r-rp)>=3?` (${sg(Math.round(r-rp))} vs la semaine d'avant)`:''}`:''].filter(Boolean).join(', ')+'.';
 return{ds,E,R,Sl,e:e2,r,s:s2,act,sl,title,line,best:bi>=0?ds[bi]:null,from:ds[0],to:e}}
const WL='LMMJVSD',wdl=d=>WL[(new Date(d+'T12:00').getDay()+6)%7];
function renderRecap(){const w=weekRecap(),el=$('#recap');if(!w){el.hidden=true;return}el.hidden=false;
 el.innerHTML=`<div class="rc-h"><span class="eyebrow">7 derniers jours · du ${dShort(w.from)} au ${dShort(w.to)}</span><b class="rt">${w.title}</b><p>${w.line}</p></div>
 <div class="gauges rc-g">${[[w.e,'var(--eff)','Dépense','/100'],[w.r,'var(--rec)','Énergie','%'],[w.s,'var(--slp)','Sommeil','/100']].map(([v,c,l,u])=>`<div class="gauge" role="img" aria-label="${l}, moyenne de la semaine : ${v==null?'pas de valeur':Math.round(v)+(u==='%'?' %':' sur 100')}">${gaugeSVG(v,c,u,100,'wk|'+l+'|'+w.to)}<b>${l}</b><span>${l==='Dépense'?'repos inclus':'moyenne'}</span></div>`).join('')}</div>
 <div class="rc-d">${w.ds.map((d,i)=>`<div title="${esc(dLong(d))}"><span>${wdl(d)}</span>${barsSVG([[w.E[i],'var(--eff)'],[w.R[i],'var(--rec)'],[w.Sl[i],'var(--slp)']])}</div>`).join('')}</div>
 <div class="row"><button type="button" class="btn pri" data-act="share">Partager ma semaine</button>${w.best?`<span class="mute small">Meilleure forme : ${esc(dLong(w.best))}</span>`:''}</div>`}
/* Image de la semaine (1080 × 1350, format des réseaux sociaux), dessinée sur place : rien n'est envoyé ailleurs. */
async function shareWeek(){const w=weekRecap();if(!w)return;
 try{await Promise.all(['700 100px "Inter Variable"','600 30px "Inter Variable"'].map(f=>document.fonts.load(f)))}catch(e){}
 const W=1080,HH=1350,cv=document.createElement('canvas');cv.width=W;cv.height=HH;const g=cv.getContext('2d'),SANS='-apple-system,"Inter Variable",system-ui,sans-serif',SER='-apple-system,"SF Pro Display","Inter Variable",system-ui,sans-serif',ROUND='ui-rounded,-apple-system,"Inter Variable",system-ui,sans-serif';
 const ink='#1b1813',mute='#6c645a',cols=['#f2553d','#0aa898','#3651d4'],rgba=(h,a)=>`rgba(${parseInt(h.slice(1,3),16)},${parseInt(h.slice(3,5),16)},${parseInt(h.slice(5,7),16)},${a})`;
 const rr=(x,y,w2,h2,r)=>{g.beginPath();g.roundRect?g.roundRect(x,y,w2,h2,r):g.rect(x,y,w2,h2);g.fill()};
 g.fillStyle='#f4f1eb';g.fillRect(0,0,W,HH);
 for(const [x,y,r,c] of [[140,-40,900,'rgba(255,180,140,.55)'],[980,60,760,'rgba(191,231,223,.7)']]){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,c);gr.addColorStop(1,'rgba(244,241,235,0)');g.fillStyle=gr;g.fillRect(0,0,W,HH)}
 /* logo : la tuile graphite et l'arc tricolore, comme l'icône */
 g.save();g.translate(80,72);g.scale(3,3);g.fillStyle='#16161a';rr(0,0,32,32,7.2);g.lineWidth=3.78;g.lineCap='round';
 [['M8.463 24.6A10.64 10.64 0 0 1 6.52 12.26','#ff6e57'],['M9.034 9.048A10.64 10.64 0 0 1 22.966 9.048','#2fd3c1'],['M25.48 12.26A10.64 10.64 0 0 1 23.537 24.6','#6b84ff']].forEach(([p,c])=>{g.strokeStyle=c;g.stroke(new Path2D(p))});g.restore();
 g.textBaseline='middle';g.fillStyle=ink;g.font=`600 46px ${SER}`;g.fillText('Arden',200,120);
 g.textBaseline='alphabetic';g.fillStyle=mute;g.font=`500 30px ${SANS}`;g.fillText(`Ma semaine · du ${dShort(w.from)} au ${dShort(w.to)}`,80,290);
 let fs=104;g.font=`600 ${fs}px ${SER}`;while(g.measureText(w.title).width>920&&fs>60){fs-=4;g.font=`600 ${fs}px ${SER}`}g.fillStyle=ink;g.fillText(w.title,76,400);
 g.font=`400 34px ${SANS}`;g.fillStyle='#3d372f';{const words=w.line.split(' ');let line='',y=470;for(const t of words){const tt=line?line+' '+t:t;if(g.measureText(tt).width>920){g.fillText(line,80,y);line=t;y+=48}else line=tt}g.fillText(line,80,y)}
 [[w.e,'Dépense'],[w.r,'Énergie'],[w.s,'Sommeil']].forEach(([v,l],i)=>{const cx=220+i*320,cy=780,r=118,a0=Math.PI*.75,p=v==null?0:clamp(v/100,0,1);
  g.lineCap='round';g.lineWidth=26;g.strokeStyle=rgba(cols[i],.16);g.beginPath();g.arc(cx,cy,r,a0,a0+Math.PI*1.5);g.stroke();
  if(p>0){g.strokeStyle=cols[i];g.beginPath();g.arc(cx,cy,r,a0,a0+Math.PI*1.5*p);g.stroke();const a=a0+Math.PI*1.5*p;g.fillStyle='#fff';g.beginPath();g.arc(cx+r*Math.cos(a),cy+r*Math.sin(a),5.5,0,7);g.fill()}
  g.textAlign='center';g.fillStyle=ink;g.font=`600 80px ${ROUND}`;g.fillText(v==null?'–':r0(v),cx,cy+28);g.fillStyle=mute;g.font=`500 30px ${SANS}`;g.fillText(l,cx,cy+r+56);g.textAlign='left'});
 const y0=1030,bh=160;w.ds.forEach((d,i)=>{const x=118+i*126;[w.E[i],w.R[i],w.Sl[i]].forEach((v,j)=>{const bx=x+j*26,bw=18;g.fillStyle=rgba(cols[j],.16);rr(bx,y0,bw,bh,9);const h2=v==null?0:Math.max(bw,v/100*bh);if(h2){g.fillStyle=cols[j];rr(bx,y0+bh-h2,bw,h2,9)}});
  g.textAlign='center';g.fillStyle=mute;g.font=`500 26px ${SANS}`;g.fillText(wdl(d),x+35,y0+bh+42);g.textAlign='left'});
 g.fillStyle='#8a8278';g.font=`500 24px ${SANS}`;g.fillText('Arden · tes données restent sur ton téléphone',80,1300);
 const blob=await new Promise(r=>cv.toBlob(r,'image/png'));if(!blob)return toast('Image impossible à créer sur cet appareil.');
 const file=new File([blob],`arden-semaine-${w.to}.png`,{type:'image/png'});
 if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Ma semaine avec Arden'});return}catch(e){if(e&&e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Image enregistrée : '+file.name)}
/* Briefing du matin : un écran, une fois par jour, à la première ouverture avant midi. */
/* le briefing du matin va-t-il s'ouvrir (ou est-il ouvert) ? Une seule fenêtre à l'ouverture de l'appli. */
function briefDue(){const d=today(),hr=new Date().getHours();return !$('#brief').hidden||!(hr<4||hr>=12||S.set.brief===d||!$('#onb').hidden||msKind||!(H(d).sl||recovery(d)))}
function maybeBrief(){if(!$('#brief').hidden||!briefDue())return;showBrief()}
function showBrief(){const d=today(),st=dayStory(d),rc=recovery(d),sl=sleepScore(d),ef=effortOf(d),tg=effTarget(rc&&rc.s),hr=new Date().getHours();
 $('#brhi').textContent=`${hr<5?'Bonne nuit':hr<18?'Bonjour':'Bonsoir'} · ${dLong(d)}`;$('#brt').textContent=st.t;$('#brlede').textContent=st.l;
 const k=Date.now();$('#brg').innerHTML=[[tg&&ef==null?0:ef,'var(--eff)','Dépense','/100',tg],[rc&&rc.s,'var(--rec)','Énergie','%'],[sl&&sl.s,'var(--slp)','Sommeil','/100']].map(([v,c,l,u,z])=>`<div class="gauge" role="img" aria-label="${l} : ${v==null?'pas encore de valeur':Math.round(v)+(u==='%'?' %':' sur 100')}">${gaugeSVG(v,c,u,100,'brief|'+l+'|'+k,z)}<b>${l}</b></div>`).join('');
 $('#brplan').innerHTML=planHTML(planFor(d,st));paintSky($('#brief'),skyFor('aujourdhui',st.tone));
 const b=$('#brief');b.hidden=false;b.scrollTop=0;document.documentElement.classList.add('br-open');buzz('light')}
function hideBrief(){if(S.set.brief!==today()){S.set.brief=today();put.set()}const b=$('#brief');b.classList.add('out');setTimeout(()=>{b.hidden=true;b.classList.remove('out');document.documentElement.classList.remove('br-open');if(cur()==='aujourdhui')renderView('aujourdhui')},320)}

/* ---------- respiration guidée ---------- */
/* Six respirations par minute (inspire 4 s, expire 6 s) : le rythme dit « de résonance », celui qui
   fait le plus monter la variabilité cardiaque et redescendre la FC. L'arc s'ouvre à l'inspiration,
   se referme à l'expiration ; une vibration marque chaque phase (et chaque seconde d'inspiration). */
let bzMin=1,bzRaf=0,bzT0=0;const BZ_IN=4000,BZ_CY=10000;
function openBreath(min){bzMin=min||S.set.bzMin||1;const b=$('#breath');
 const d=arcPath(120,124,92,GA0,GA0+GSPAN);$$('#breath .bz-tr,#breath .bz-ar').forEach(p=>p.setAttribute('d',d));
 $('#breath .bz-ar').style.strokeDashoffset=94;$('#bzw').textContent='Respiration guidée';$('#bzh').textContent='Inspire 4 s, expire 6 s : six respirations par minute, le rythme qui apaise le plus le cœur.';
 $('#bzt').textContent='';$('#bzch').hidden=false;$('#bzend').hidden=true;b.classList.remove('on');bzSeg();
 paintSky(b,skyFor('aujourdhui','eve'));b.hidden=false;document.documentElement.classList.add('bz-open')}
function bzSeg(){$$('#bzm button').forEach(x=>x.classList.toggle('on',+x.dataset.m===bzMin))}
function startBreath(){S.set.bzMin=bzMin;put.set();$('#bzch').hidden=true;$('#breath').classList.add('on');bzT0=performance.now();let ph=-1,sec=-1;const total=bzMin*60000,ar=$('#breath .bz-ar'),gl=$('#breath .bz-glow');
 const f=t=>{const el=t-bzT0;if(el>=total)return endBreath(el);
  const c=el%BZ_CY,inh=c<BZ_IN,k=inh?c/BZ_IN:(c-BZ_IN)/(BZ_CY-BZ_IN),e=.5-.5*Math.cos(Math.PI*k),p=inh?.06+.94*e:1-.94*e;
  ar.style.strokeDashoffset=(100-100*p).toFixed(2);gl.style.transform=`scale(${(.55+.45*p).toFixed(3)})`;gl.style.opacity=(.25+.5*p).toFixed(2);
  if(+inh!==ph){ph=+inh;$('#bzw').textContent=inh?'Inspire':'Expire';$('#bzh').textContent=inh?'par le nez, en gonflant le ventre':'lentement, par la bouche';buzz(inh?'med':'light')}
  if(inh){const s2=Math.floor(c/1000);if(s2!==sec){sec=s2;if(s2>0)buzz()}}else sec=-1;
  const left=Math.ceil((total-el)/1000);$('#bzt').textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
  bzRaf=requestAnimationFrame(f)};
 bzRaf=requestAnimationFrame(f)}
function endBreath(el){cancelAnimationFrame(bzRaf);bzRaf=0;const b=$('#breath');b.classList.remove('on');const n=Math.round(el/60000);
 if(n>=1){const d=today(),o=getDay(d);o.br=[...(o.br||[]),{min:n,at:new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}];put.day(d);buzz('ok')}
 $('#bzw').textContent=n>=1?`${n} minute${n>1?'s':''} pour toi`:'Séance écourtée';
 $('#bzh').textContent=n>=1?'Ta fréquence cardiaque redescend souvent dans les minutes qui suivent. C\'est noté dans ta journée.':'Même quelques respirations lentes aident. Reviens quand tu veux.';
 $('#bzt').textContent='';$('#bzend').hidden=false;$('#breath .bz-ar').style.strokeDashoffset=0;$('#breath .bz-glow').style.transform='scale(1)'}
function closeBreath(){if(bzRaf)return endBreath(performance.now()-bzT0);$('#breath').hidden=true;document.documentElement.classList.remove('bz-open');if(cur()==='aujourdhui')renderView('aujourdhui')}

/* ---------- moments : records, zone atteinte, régularité ---------- */
let celT=0;
function celebrate(t,sub){const c=$('#cele');$('#cet').textContent=t;$('#ces').textContent=sub||'';c.hidden=false;c.classList.remove('on');void c.offsetWidth;c.classList.add('on');buzz('ok');clearTimeout(celT);celT=setTimeout(hideCele,2900)}
function hideCele(){const c=$('#cele');c.classList.remove('on');setTimeout(()=>{if(!c.classList.contains('on'))c.hidden=true},380)}
function ciStreak(){let n=0;for(let i=0;i<400;i++){const j=J(addD(today(),-i));if(j.mood||j.energy||j.stress||j.sore)n++;else if(i>0)break}return n}

/* ---------- analyse détaillée : les cartes avancées, repliées par défaut ---------- */
const DEEP={nutrition:'Besoins caloriques réels, protéines sur 14 jours',sommeil:'Durée, phases, VFC, FC et horaires sur 6 mois',recuperation:'FC nocturne, stress estimé, signes vitaux',effort:'Charge d\'entraînement, zones cardiaques, volume par muscle',tendances:'Ta semaine en chiffres, rigueur du suivi, bien-être, masse grasse, VO2 max, activité'};
function applyDeep(){const D=S.set.deep||{};$$('.deep').forEach(b=>{const v=b.dataset.v,on=!!D[v];$('#v-'+v).classList.toggle('deep-on',on);b.setAttribute('aria-expanded',on);
 b.innerHTML=`<span><b>Analyse détaillée</b><small>${DEEP[v]}</small></span><em>${on?'Masquer':'Afficher'}</em>`})}


/* ---------- barre de titre compacte : le grand titre se replie en défilant (comme iOS) ---------- */
function navTitle(){const v=cur();return v==='aujourdhui'?(S.day===today()?"Aujourd'hui":dLong(S.day)):['sommeil','recuperation','effort','nutrition'].includes(v)?$('#dtitle').textContent:v==='tendances'?'Tendances':psub?(SUBT[psub]||'Plus'):'Plus'}
function syncNav(){const t=navTitle();if($('#navct').textContent!==t)$('#navct').textContent=t}
addEventListener('scroll',()=>{document.documentElement.classList.toggle('scrolled',scrollY>64)},{passive:true});

/* ---------- premier lancement ---------- */
const needOnb=()=>!S.set.onb&&!hKeys().length&&!S.sessions.length&&!Object.keys(S.days).length&&!S.med.length;
function showOnb(step=0){const o=$('#onb');o.hidden=false;document.documentElement.style.overflow='hidden';
 $$('#onb .ob').forEach(x=>x.hidden=+x.dataset.step!==step);$$('#onb .ob-dots button').forEach((x,i)=>{x.classList.toggle('on',i===step);x.setAttribute('aria-current',i===step?'step':'false')});
 if(step===0){const k=Date.now();$('#obg').innerHTML=[[68,'var(--eff)','Dépense','/100',[60,85]],[84,'var(--rec)','Énergie','%'],[91,'var(--slp)','Sommeil','/100']].map(([v,c,l,u,z])=>`<div class="gauge">${gaugeSVG(v,c,u,100,'obg|'+l+k,z)}<b>${l}</b></div>`).join('')}
 if(step===1){$('#ob-birth').value=birthISO()||'';$('#ob-birth').max=addD(today(),-3650);$('#ob-sex').value=S.set.sex||'';$('#ob-height').value=S.set.height||'';$('#ob-sleep').value=String(S.set.sleep||450);$('#ob-gw').value=S.set.goalw?String(S.set.goalw).replace('.',','):'';
  {const g=$('#onb [data-act="obgoal"].on');$('#ob-wt').hidden=!(g&&['poids','muscle'].includes(g.dataset.g))}}
 o.scrollTop=0}
function hideOnb(){$('#onb').hidden=true;document.documentElement.style.overflow=''}
function saveProfile(){const b=$('#ob-birth').value,ba=b?Number(today().slice(0,4))-Number(b.slice(0,4)):0,h=Math.round(num($('#ob-height').value)),sl=num($('#ob-sleep').value);
 if(ba>=10&&ba<=110)S.set.birth=b;if(h>=100&&h<=250)S.set.height=h;S.set.sex=$('#ob-sex').value;if(sl>=300)S.set.sleep=sl;const g=$('#onb [data-act="obgoal"].on');if(g){S.set.goal=g.dataset.g;delete S.set.trackMu;delete S.set.trackProt}
 if(!$('#ob-wt').hidden){const w=num($('#ob-w').value),gw=num($('#ob-gw').value);if(gw>=30&&gw<=300)S.set.goalw=gw;if(w>=30&&w<=300){getDay(today()).bw=w;put.day(today())}}put.set()}
function onbGo(to){if(!S.set.goal&&!S.set.onb)S.set.goal='forme';S.set.onb=1;if(to==='empty')S.set.nowatch=1;else if(to!=='demo')S.set.nowatch=0;put.set();
 if(to==='demo')return loadDemo();
 hideOnb();
 if(to==='hk'){if(location.hash!=='#aujourdhui')location.hash='aujourdhui';else renderSoft();return hkConnect()}
 if(to==='apple'){psub='apple';if(location.hash!=='#plus')location.hash='plus';else renderPlus();return}
 if(location.hash!=='#aujourdhui')location.hash='aujourdhui';else renderSoft();toast((matchMedia('(max-width:800px)').matches?'Touche + en bas à droite':'Touche « Noter »')+' pour ton premier repas, ta pesée ou ta séance.')}

/* ---------- sauvegarde en fichier, effacement ---------- */
let pendingBk='';
const backupText=()=>JSON.stringify({v:4,set:S.set,sessions:done(),days:S.days,med:S.med});
async function saveBackup(){const name=`arden-${today()}.json`,file=new File([backupText()],name,{type:'application/json'});
 const mark=()=>{S.set.bk=today();put.set();renderSettings()};
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[file]})){
  try{await navigator.share({files:[file],title:'Sauvegarde Arden'});mark();return}catch(e){if(e&&e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();a.parentNode.removeChild(a);setTimeout(()=>URL.revokeObjectURL(a.href),4000);
 mark();toast('Sauvegarde enregistrée : '+name)}
function resetAll(){mode='wiped';try{localStorage.removeItem(LS)}catch(e){}history.replaceState(null,'',location.pathname+location.search);location.reload()}

/* Feuille : glisser vers le bas depuis la barre du haut pour la fermer (comme iOS) */
{const ms=$('#msheet .ms'),bar=$('#msheet .ms-bar');let y0=null,dy=0;
 bar.addEventListener('pointerdown',e=>{if(e.target.closest('button')||matchMedia('(min-width:801px)').matches)return;y0=e.clientY;dy=0;ms.style.transition='none';bar.setPointerCapture(e.pointerId)});
 bar.addEventListener('pointermove',e=>{if(y0==null)return;dy=Math.max(0,e.clientY-y0);ms.style.transform=`translateY(${dy}px)`});
 const end=()=>{if(y0==null)return;y0=null;ms.style.transition='transform .25s ease';
  if(dy>110){ms.style.transform='translateY(100%)';setTimeout(()=>{closeSheet();ms.style.transform='';ms.style.transition=''},230)}
  else{ms.style.transform='';setTimeout(()=>{ms.style.transition=''},260)}};
 bar.addEventListener('pointerup',end);bar.addEventListener('pointercancel',end)}

async function init(){
 if(new URLSearchParams(location.search).has('ios')){const m=await import('./healthkit-mock.js');useHealthProvider(m.healthKitMock);window.__hkMock=m.healthKitMock}
 HKN=hasHealthKit();if(HKN)setupHK();
 addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')liveEnsure();else{liveStop();probeStop()}});
 route();renderEditor();status('load');
 mode='local';lsLoad();bump();pend.splice(0).forEach(f=>f());status('local');resumeOnce();renderSoft();
 /* ?demo charge la démo, ?demo=seance la démo avec une séance en cours (site, simulateur) ; le paramètre est retiré de l'adresse */
 const q=new URLSearchParams(location.search),dq=q.has('demo')?q.get('demo'):null;
 if(dq!==null){q.delete('demo');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);loadDemo({live:dq==='seance'})}
 else if(needOnb())showOnb(0);else setTimeout(maybeBrief,350);
 addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){maybeBrief();remSoon()}});
 remSoon();
 if(HKN&&S.health.src==='hk'&&!S.set.demo)hkSync({quiet:true});
 $('#appver').textContent='version '+__APP_VERSION__;$('#appver2').textContent='Arden, version '+__APP_VERSION__+'. Pas un dispositif médical.';
 /* Accès pour le simulateur iPhone (simulateur.html). */
 window.carnet={loadDemo,resetAll,hasRealData,showBrief,celebrate,shareWeek};
 /* Autre onglet ouvert sur la même appli : on recharge les données qu'il vient d'écrire. */
 addEventListener('storage',e=>{if(e.key!==LS)return;if(e.newValue==null)return location.reload();S.sessions=[];S.days={};lsLoad();bump();renderSoft()});
 /* Hors connexion sur le web ; inutile dans l'appli iOS, qui embarque déjà ses fichiers. */
 if('serviceWorker' in navigator&&import.meta.env.PROD&&!window.Capacitor?.isNativePlatform?.()){
  /* Nouvelle version publiée : on recharge une fois pour l'afficher tout de suite. */
  const had=!!navigator.serviceWorker.controller;let done=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!done&&!$('#onb').contains(document.activeElement)){done=true;location.reload()}});
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{})}
}
init();
