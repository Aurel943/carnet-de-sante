/* Arden : banque d'aliments et scan des codes-barres.
   - Recherche locale, sans réseau : favoris, produits déjà scannés (« mes produits »), table Ciqual de
     l'ANSES (aliments génériques, valeurs pour 100 g) et 25 000 produits de marque vendus en France, tirés
     d'Open Food Facts (npm run produits), chargées seulement à l'ouverture de la recherche.
   - Recherche en ligne sur Open Food Facts, seulement quand on la demande : seuls les mots tapés sont envoyés.
   - Scan : caméra de l'appareil, décodage du code-barres sur place (zxing-wasm, intégré à l'appli), puis
     recherche du produit sur Open Food Facts. Seul le numéro du code-barres est envoyé, et seulement au
     moment du scan ; le produit trouvé est ensuite gardé sur l'appareil. */
import {plain,num,has} from './utils.js';
import {BASICS} from './basics.js';

/* ---------- recherche ---------- */
let CIQ=null,ciqP=null;
/* Table Ciqual : [code, nom, kcal, protéines, glucides, lipides, sucres, fibres, sel, AG saturés] pour 100 g
   (générée par npm run aliments ; les quatre dernières teneurs peuvent manquer) */
export function loadCiqual(){if(CIQ)return Promise.resolve(CIQ);
 return ciqP||(ciqP=import('./data/ciqual.json').then(m=>{const a=m.default||[];CIQ=a.map(r=>({id:'c'+r[0],n:r[1],k:r[2],p:r[3],g:r[4],l:r[5],sg:r[6]??null,fi:r[7]??null,sa:r[8]??null,sf:r[9]??null,src:'ciqual',w:plain(r[1]).split(/[^a-z0-9]+/).filter(Boolean)}));return CIQ}).catch(()=>{CIQ=[];return CIQ}))}
export const ciqualCount=()=>CIQ?CIQ.length:null;
const words=s=>plain(s).split(/[^a-z0-9]+/).filter(Boolean);
/* Produits de marque (Open Food Facts) : [code-barres, nom, marque, kcal, protéines, glucides, lipides, sucres, fibres,
   sel, AG saturés, portion, paquet, liquide, Nutri-Score], du plus scanné au moins scanné (rang : pop) */
let PRD=null,prdP=null;
export function loadProduits(){if(PRD)return Promise.resolve(PRD);
 return prdP||(prdP=import('./data/produits.json').then(m=>{const a=m.default||[];PRD=a.map((r,i)=>({id:r[0],n:r[1],b:r[2],k:r[3],p:r[4],g:r[5],l:r[6],sg:r[7]??null,fi:r[8]??null,sa:r[9]??null,sf:r[10]??null,sv:r[11]||null,pk:r[12]||null,ml:r[13]?1:0,ns:r[14]||'',src:'off',db:1,pop:i,w:words(r[1]+' '+r[2])}));return PRD}).catch(()=>{PRD=[];return PRD}))}
/* Aliments courants, embarqués : valeurs moyennes pour 100 g et une portion naturelle (« 1 pomme », 150 g) */
export const BASE=BASICS.map((r,i)=>({id:'b'+i,n:r[0],k:r[1],p:r[2],g:r[3],l:r[4],su:r[5],sv:r[6],src:'base',w:words(r[0]+' '+(r[7]||''))}));
/* Chaque mot tapé doit commencer un mot du nom (« riz cu » trouve « Riz blanc, cuit »). */
function hits(q,w){let s=0;for(const t of q){const i=w.findIndex(x=>x.startsWith(t));if(i<0)return -1;s+=i===0?3:1;if(w[i]===t)s+=1}return s}
function score(q,w,name){const s=hits(q,w);return s<0?-1:s*100-name.length}
/* Table Ciqual et produits de marque, classés ensemble : d'abord ce qui répond le mieux aux mots tapés (la marque
   compte comme le début du nom : « danone » ou « lu petit » trouvent leurs produits) ; à égalité, on alterne
   l'aliment générique le plus court et le produit le plus scanné, pour garder les deux sous les yeux. */
function rankBank(q,n){const by=new Map();
 const put=(x,s)=>{if(s<0)return;let b=by.get(s);if(!b)by.set(s,b={c:[],p:[]});(x.db?b.p:b.c).push(x)};
 for(const x of CIQ||[])put(x,hits(q,x.w));
 for(const x of PRD||[]){const nb=x.w.length-words(x.b).length,s=hits(q,x.w);if(s<0)continue;
  /* un mot de la marque vaut un premier mot du nom */
  const sb=q.reduce((a,t)=>a+(x.w.slice(nb).some(y=>y.startsWith(t))&&!x.w.slice(0,nb).some(y=>y.startsWith(t))?2:0),0);put(x,s+sb)}
 const out=[];for(const s of [...by.keys()].sort((a,b)=>b-a)){const {c,p}=by.get(s);c.sort((a,b)=>a.n.length-b.n.length);p.sort((a,b)=>a.pop-b.pop);
  for(let i=0;i<Math.max(c.length,p.length)&&out.length<n;i++){if(c[i])out.push(c[i]);if(p[i]&&out.length<n)out.push(p[i])}
  if(out.length>=n)break}
 return out}
export function searchFoods(query,{prods=[],favs=[],recents=[],extra=[]}={},limit=40){const q=words(query);if(!q.length)return[];
 const rank=(L,w)=>L.map(x=>({x,s:score(q,w(x),x.n)})).filter(r=>r.s>=0).sort((a,b)=>b.s-a.s).map(r=>r.x);
 const mine=rank([...recents.filter(r=>Array.isArray(r.c)).map(r=>({...r,src:'rec'})),...prods.map(p=>({...p,src:p.src==='mine'?'mine':'off'})),...favs.map((f,i)=>({...f,id:'f'+i,src:'fav'}))],x=>words(x.n+' '+(x.b||'')));
 /* un même produit (code-barres) ou un même nom chez la même marque n'apparaît qu'une fois */
 const seen=new Set(),out=[];for(const x of [...mine.slice(0,6),...rank(BASE,x=>x.w).slice(0,10),...rankBank(q,limit),...rank(recents.filter(r=>!Array.isArray(r.c)).map(r=>({...r,src:'rec'})),x=>words(x.n)).slice(0,4),...extra]){
  const k=plain(x.n)+'|'+plain(x.b||''),id=/^\d{8,14}$/.test(String(x.id||''))?'#'+x.id:'';if(seen.has(k)||(id&&seen.has(id)))continue;seen.add(k);if(id)seen.add(id);out.push(x)}
 return out.slice(0,limit+extra.length)}
/* Valeurs pour une quantité donnée (en grammes) à partir des valeurs pour 100 g */
export function forGrams(f,q){const r=num(q)/100,k=Math.round(num(f.k)*r),o={k,p:Math.round(num(f.p)*r*10)/10,g:Math.round(num(f.g)*r*10)/10,l:Math.round(num(f.l)*r*10)/10};return o}

/* ---------- Open Food Facts ---------- */
const OFF='https://world.openfoodfacts.org/api/v2/product/';
export const validCode=c=>/^\d{8}$|^\d{12,14}$/.test(c);
/* Renvoie {found:true,prod} | {found:false} ; lève une erreur hors connexion */
const FIELDS='code,product_name,product_name_fr,generic_name_fr,brands,quantity,product_quantity,product_quantity_unit,serving_quantity,serving_size,nutriscore_grade,image_front_small_url,nutriments';
/* fiche Open Food Facts → produit d'Arden (valeurs pour 100 g, portion, paquet, Nutri-Score, photo) */
function offProd(p,code){const n=p.nutriments||{};
 const kcal=has(n['energy-kcal_100g'])?num(n['energy-kcal_100g']):has(n.energy_100g)?num(n.energy_100g)/4.184:null;
 const name=(p.product_name_fr||p.product_name||p.generic_name_fr||'').trim(),ns=String(p.nutriscore_grade||'').toLowerCase();
 const img=/^https:\/\/images\.openfoodfacts\.org\//.test(p.image_front_small_url||'')?p.image_front_small_url:'';
 /* la recherche en ligne donne les marques en liste, préfixées (« xx:LU ») */
 const br=(Array.isArray(p.brands)?p.brands[0]:String(p.brands||'').split(',')[0])||'';
 return{id:String(code),n:name,b:String(br).replace(/^[a-z]{2}:/,'').trim(),k:kcal==null?null:Math.round(kcal),p:r1(n.proteins_100g),g:r1(n.carbohydrates_100g),l:r1(n.fat_100g),
  sg:r1(n.sugars_100g),fi:r1(n.fiber_100g),sa:r1(n.salt_100g),sf:r1(n['saturated-fat_100g']),
  sv:num(p.serving_quantity)||null,qt:String(p.quantity||'').trim(),pk:pkGrams(p.product_quantity,p.product_quantity_unit,p.quantity),ml:isLiq(p.product_quantity_unit,p.quantity),ns:/^[a-e]$/.test(ns)?ns:'',img}}
/* Renvoie {found:true,prod} | {found:false} ; lève une erreur hors connexion */
export async function lookupOFF(code){const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),9000);
 try{const r=await fetch(`${OFF}${encodeURIComponent(code)}?fields=${FIELDS}&lc=fr`,{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(r.status===404)return{found:false};if(!r.ok)throw new Error('Open Food Facts ne répond pas ('+r.status+')');
  const d=await r.json();if(d.status!==1||!d.product)return{found:false};
  return{found:true,prod:offProd(d.product,code)}}
 finally{clearTimeout(t)}}
/* Recherche en ligne, seulement quand on la demande : seuls les mots tapés partent, avec le filtre « vendu en France ».
   Renvoie les produits aux calories connues ; lève une erreur hors connexion. */
const OFFS='https://search.openfoodfacts.org/search';
export async function searchOFF(query,n=20){const q=String(query||'').replace(/["\\:]/g,' ').trim();if(!q)return[];
 const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),10000);
 try{const r=await fetch(`${OFFS}?q=${encodeURIComponent(q+' countries:"en:france"')}&page_size=${n}&langs=fr&fields=${FIELDS}`,{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw new Error('Open Food Facts ne répond pas ('+r.status+')');
  const d=await r.json();return(d.hits||[]).filter(p=>validCode(String(p.code||''))).map(p=>offProd(p,p.code)).filter(p=>p.n&&p.k!=null)}
 finally{clearTimeout(t)}}
/* Contenance du paquet en grammes (ou en ml, comptés comme des grammes) : « 400 g », « 1 L », « 6 x 125 g » */
export function pkGrams(q,u,txt){const U={g:1,gr:1,kg:1000,ml:1,cl:10,dl:100,l:1000};
 if(num(q)>0&&U[String(u||'g').toLowerCase()]){const v=num(q)*U[String(u||'g').toLowerCase()];return v>=5&&v<=5000?Math.round(v):null}
 const m=String(txt||'').toLowerCase().replace(',','.').match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|gr|ml|cl|dl|l)\b/);
 if(!m)return null;const v=(m[1]?+m[1]:1)*+m[2]*U[m[3]];return v>=5&&v<=5000?Math.round(v):null}
/* vendu en litres : les quantités se disent en ml (1 ml compté comme 1 g) */
export const isLiq=(u,txt)=>/^(ml|cl|dl|l)$/i.test(String(u||''))||(!u&&/\d\s*(ml|cl|dl|l)\b/i.test(String(txt||'')))?1:0;
/* Petite vignette du produit (photo Open Food Facts), gardée sur l'appareil pour s'afficher hors connexion */
export async function thumbOf(url,size=96){if(!url)return'';const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),8000);
 try{const r=await fetch(url,{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)return'';const bm=await createImageBitmap(await r.blob());
  const k=Math.min(1,size/Math.max(bm.width,bm.height)),w=Math.max(1,Math.round(bm.width*k)),h=Math.max(1,Math.round(bm.height*k)),cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,w,h);cx.drawImage(bm,0,0,w,h);bm.close&&bm.close();return cv.toDataURL('image/jpeg',.72)}
 catch(e){return''}finally{clearTimeout(t)}}
/* Famille d'un aliment d'après son nom, pour sa vignette quand il n'a pas de photo. À égalité, l'ordre compte
   (« pain au chocolat » est sucré, « pomme de terre » est un féculent, « beurre de cacahuète » un oléagineux). */
const FAM=[
 ['f_sweet',/chocolat|p[aâ]te à tartiner|g[aâ]teau|biscuit|bonbon|confiture|\bmiel\b|sucre|\bglaces?\b|cookie|brioche|croissant|viennoiserie|pain au chocolat|tarte|dessert|cr[eê]pe|barre|madeleine|muffin|donut|beignet|nutella|caramel|praline|cr[eè]me (dessert|glac)/],
 ['f_nut',/beurre de cacahu|\bnoix|amande|cajou|noisette|cacahu[eè]te|pistache|graines?\b|ol[eé]agineu/],
 ['f_fish',/poisson|\bthon|saumon|sardine|cabillaud|maquereau|crevette|colin|truite|surimi|moule|hareng|anchois|lieu\b|merlu|fruits de mer|calamar/],
 ['f_meat',/poulet|b(oe|œ)uf|\bporc|jambon|steak|viande|dinde|\bveau|agneau|saucisse|saucisson|lardon|bacon|kebab|burger|canard|chorizo|merguez|r[oô]ti de|escalope|nugget|p[aâ]t[eé] de|rillette|volaille/],
 ['f_egg',/(oe|œ)ufs?\b|omelette/],
 ['f_drink',/\bcaf[eé]\b|\bth[eé]\b|\beau\b|\bjus\b|soda|bi[eè]re|\bvin\b|boisson|smoothie|coca|limonade|sirop|infusion|tisane|whey|shake/],
 ['f_dairy',/\blait\b|yaourt|yogourt|yoghourt|fromage|skyr|emmental|comt[eé]|mozzarella|camembert|ch[eè]vre|feta|ricotta|k[eé]fir|petit[- ]suisse|cr[eè]me fra[iî]che|laitage|brie|beaufort|roquefort|reblochon|cantal|gruy[eè]re|parmesan|raclette|munster|tomme|abondance|saint-nectaire|morbier|ossau|coulommiers|mascarpone|halloumi|gouda|edam|cheddar/],
 ['f_grain',/\bpains?\b|p[aâ]tes|spaghetti|tagliatelle|penne|coquillette|\briz\b|c[eé]r[eé]ale|flocons|avoine|muesli|granola|baguette|biscotte|azyme|quinoa|semoule|pommes? de terre|patate|frites|pur[eé]e|tortilla|wrap|galette|\bbl[eé]\b|boulgour|lentille|pois chiche|haricots? (rouge|blanc|sec)|f[eé]culent|gnocchi|couscous|sandwich|pizza|toast/],
 ['f_fruit',/pomme|banane|orange|fraise|\bfruit|poire|kiwi|raisin|mangue|ananas|abricot|p[eê]che|cerise|compote|myrtille|framboise|citron|cl[eé]mentine|mandarine|melon|past[eè]que|datte|figue|prune|pamplemousse|litchi|grenade/],
 ['f_veg',/carotte|salade|laitue|m[aâ]che|roquette|l[eé]gume|tomate|courgette|brocoli|[eé]pinard|haricot|poivron|concombre|\bchou|potiron|potimarron|courge|soupe|velout[eé]|crudit[eé]|champignon|aubergine|petits? pois|poireau|ratatouille|avocat|radis|betterave|endive|asperge|artichaut|oignon|gaspacho|c[eé]leri|navet/],
 ['f_fat',/huile|beurre|margarine|mayonnaise|vinaigrette|\bsauce/],
];
/* \\b de JavaScript ne connaît pas les lettres accentuées (« thé ») : une vraie limite de mot, accents compris */
const L='a-zà-ÿœ',WB=`(?:(?<![${L}])(?=[${L}])|(?<=[${L}])(?![${L}]))`,FAMR=FAM.map(([k,re])=>[k,new RegExp(re.source.replaceAll('\\b',WB))]);
/* plat composé : c'est l'ingrédient nommé en premier qui l'emporte (« Bowl quinoa, pois chiches, feta » est un féculent) */
export function foodFam(name){const s=String(name||'').toLowerCase();let best='plate',at=1e9;for(const [k,re] of FAMR){const m=re.exec(s);if(m&&m.index<at){at=m.index;best=k}}return best}
const r1=v=>has(v)?Math.round(num(v)*10)/10:null;

/* ---------- caméra et décodage ---------- */
let zx=null;
async function decoder(){
 /* détecteur natif du navigateur quand il existe (Chrome sur Android, par exemple) */
 if('BarcodeDetector' in window){try{const f=await window.BarcodeDetector.getSupportedFormats();if(f.includes('ean_13')){const d=new window.BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});return async src=>{const r=await d.detect(src);return r[0]&&r[0].rawValue}}}catch(e){/* on passe à zxing */}}
 if(!zx){const [z,w]=await Promise.all([import('zxing-wasm/reader'),import('zxing-wasm/reader/zxing_reader.wasm?url')]);
  z.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith('.wasm')?w.default:pre+p}});zx=z}
 const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
 return async v=>{const W=v.videoWidth,H=v.videoHeight;if(!W||!H)return null;
  /* bande centrale, là où se trouve le cadre de visée, réduite pour aller vite */
  const sw=W,sh=Math.round(H*.5),sy=Math.round((H-sh)/2),k=Math.min(1,960/sw);cv.width=Math.round(sw*k);cv.height=Math.round(sh*k);
  cx.drawImage(v,0,sy,sw,sh,0,0,cv.width,cv.height);
  const r=await zx.readBarcodes(cx.getImageData(0,0,cv.width,cv.height),{formats:['EAN13','EAN8','UPCA','UPCE'],tryHarder:true,maxNumberOfSymbols:1});
  return r[0]&&r[0].isValid?r[0].text:null}}
/* Démarre la caméra arrière dans <video> et appelle onCode(code) au premier code lu. Renvoie stop(). */
export async function startScanner(video,onCode){
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('nocam');
 const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
 video.srcObject=stream;video.setAttribute('playsinline','');video.muted=true;await video.play().catch(()=>{});
 const read=await decoder();let on=true,busy=false,last=0;
 const loop=async t=>{if(!on)return;if(!busy&&t-last>140){busy=true;last=t;try{const c=await read(video);if(c&&on&&validCode(c)){on=false;stop();onCode(c);return}}catch(e){/* image illisible : on réessaie */}busy=false}requestAnimationFrame(loop)};
 requestAnimationFrame(loop);
 function stop(){on=false;stream.getTracks().forEach(tr=>tr.stop());video.srcObject=null}
 return stop}
