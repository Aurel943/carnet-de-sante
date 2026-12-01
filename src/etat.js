/* État de l'appli et accès aux données : séances, journées, mesures Apple Santé, caches de calcul. */
import {clone,today,sortDesc,num} from './utils.js';
import {DEF} from './constants.js';

export const S={set:clone(DEF),sessions:[],days:{},med:[],cur:null,health:{upd:'',d:{}},detail:{d:{}},day:today()};
export const LS='carnet-muscu-v1',pend=[];
export function upsert(o){const i=S.sessions.findIndex(s=>s.id===o.id);if(i<0)S.sessions.push(o);else S.sessions[i]=o}
let DV=0,_dv=-1,_done=[],_idx=new Map();
export const bump=()=>{DV++};
export const memo=fn=>{let v=-1;const m=new Map();return k=>{if(v!==DV){v=DV;m.clear()}if(m.has(k))return m.get(k);const r=fn(k);m.set(k,r);return r}};
/* Ce que la personne suit. La muscu et les protéines ne sont pas l'objectif de tout le monde : l'objectif choisi
   (accueil ou Réglages) les allume ou non, deux interrupteurs ajustent. Sans objectif choisi (installations d'avant), tout reste affiché.
   La muscu s'allume aussi d'elle-même dès qu'une séance de muscu est notée. */
export const GOALS=[['forme','Être en forme'],['poids','Perdre du poids'],['muscle','Prendre du muscle'],['endurance','Endurance'],['sommeil','Mieux dormir']];
export const isB=v=>typeof v==='boolean';
export const trackMu=()=>isB(S.set.trackMu)?S.set.trackMu:!S.set.goal||S.set.goal==='muscle'||done().some(s=>s.kind!=='sport');
export const trackProt=()=>isB(S.set.trackProt)?S.set.trackProt:!S.set.goal||['muscle','poids'].includes(S.set.goal);
export const done=()=>{if(_dv!==DV){_dv=DV;_done=S.sessions.filter(s=>!s.open).sort(sortDesc);_idx=new Map();for(const x of _done){const a=_idx.get(x.date);a?a.push(x):_idx.set(x.date,[x])}}return _done};
export const sessOn=d=>{done();return _idx.get(d)||[]};
export const H=d=>S.health.d[d]||{};
export const X=d=>S.detail.d[d]||null;
export const hKeys=()=>Object.keys(S.health.d).sort();
export const hLast=()=>{const k=hKeys();return k[k.length-1]||''};
export const getDay=d=>{const o=S.days[d]||(S.days[d]={items:[],bw:''});if(!o.items)o.items=[];return o};
export const J=d=>(S.days[d]||{}).j||{};
export const dayIt=d=>((S.days[d]||{}).items)||[];
export const sum=(a,k)=>a.reduce((t,x)=>t+num(x[k]),0);
export const kcalOf=x=>num(x.k)||(num(x.p)*4+num(x.g)*4+num(x.l)*9);
