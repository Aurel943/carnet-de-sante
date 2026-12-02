/* Petites fonctions utilitaires : DOM, dates, nombres, statistiques. */
export const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const clone=o=>JSON.parse(JSON.stringify(o));
export const iso=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
export const today=()=>iso(new Date());
export const addD=(ds,n)=>{const d=new Date(ds+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
export const dShort=s=>{const p=String(s||'').split('-');return p.length===3?p[2]+'/'+p[1]:''};
export const dLong=s=>new Date(s+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
export const dWk=s=>new Date(s+'T12:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric'});
export const num=v=>{const n=parseFloat(String(v??'').replace(/[\s\u00A0\u202F]/g,'').replace('\u2212','-').replace(',','.'));return isFinite(n)?n:0};
export const has=v=>v!=null&&v!=='';
/* Séparateur des milliers : l'espace insécable normale, pas l'espace fine (U+202F) que donne fr-FR,
   qui disparaît à l'œil avec l'interlettrage serré des titres (« 1900 kcal » au lieu de « 1 900 kcal »). */
/* Et le vrai signe moins (−), pas le trait d'union ; jamais de « -0 ». */
const nsp=s=>s.replace(/\u202F/g,'\u00A0').replace(/^-(?=\d)/,'\u2212').replace(/^\u22120$/,'0');
export const fx=n=>nsp((Math.round(n*10)/10||0).toLocaleString('fr-FR'));
export const f2=n=>nsp((Math.round(n*100)/100||0).toLocaleString('fr-FR'));
export const r0=n=>nsp((Math.round(n)||0).toLocaleString('fr-FR'));
export const sg=n=>(n>0?'+':'')+fx(n);
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
export const norm=s=>String(s||'').trim().toLowerCase();
export const plain=s=>norm(s).replace(/œ/g,'oe').replace(/æ/g,'ae').normalize('NFD').replace(/[̀-ͯ]/g,'');
export const e1=(w,r)=>(w>0&&r>0)?w*(1+r/30):0;
export const sortDesc=(a,b)=>String(b.date).localeCompare(String(a.date))||(b.t||0)-(a.t||0);
export const setTxt=x=>num(x.w)>0?fx(num(x.w))+'×'+num(x.r):num(x.r)+' reps';
export const fmtSl=m=>{m=Math.round(m);return m>0&&m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')};
export const hhmm=rel=>{const m=((Math.round(rel+720)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
export const hm=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
export const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
export const sdv=a=>{const m=avg(a);return a.length>1?Math.sqrt(avg(a.map(x=>(x-m)**2))):0};
/* Date au format de l'export Apple Santé, en heure locale : « 2026-11-24 23:12:00 +0100 » */
export const appleDate=ms=>{const d=new Date(ms),o=-d.getTimezoneOffset(),a=Math.abs(o),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${o>=0?'+':'-'}${p(Math.floor(a/60))}${p(a%60)}`};
