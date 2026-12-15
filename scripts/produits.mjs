// Produits de marque : extrait de la base Open Food Facts (licence ODbL, par ses contributeurs) une table compacte
// embarquée dans l'appli, src/data/produits.json, pour trouver un produit du commerce par son nom ou sa marque,
// sans réseau. Seuls les produits vendus en France, aux valeurs nutritionnelles complètes et cohérentes, sont gardés ;
// puis les plus scannés en France (un produit en double, même nom et même marque, ne compte qu'une fois).
// Rangés du plus scanné en France au moins scanné (l'appli s'en sert pour départager deux produits aussi proches de la recherche).
// Chaque ligne : [code-barres, nom, marque, kcal, protéines, glucides, lipides, sucres, fibres, sel, AG saturés,
// portion (g), paquet (g), liquide (1), Nutri-Score], pour 100 g ; les valeurs inconnues valent null (retirées en fin de ligne).
//
//   npm run produits                          lit l'export complet en ligne (1,6 Go compressé, quelques minutes)
//   npm run produits -- chemin/export.csv.gz  ou un export déjà téléchargé (« en.openfoodfacts.org.products.csv.gz »)
//   npm run produits -- --n 80000             nombre de produits gardés (50 000 par défaut)
//
// Puis : npm run build (et committer src/data/produits.json avec le reste).
import { createReadStream, writeFileSync, mkdirSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { Readable, PassThrough } from 'node:stream';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const URL_CSV = 'https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz';
const out = fileURLToPath(new URL('../src/data/produits.json', import.meta.url));
const args = process.argv.slice(2);
const ni = args.indexOf('--n');
const N = ni >= 0 ? Math.max(100, +args.splice(ni, 2)[1] || 0) : 50000;
const file = args[0];

async function input() {
  if (file) return createReadStream(file).pipe(/\.gz$/i.test(file) ? createGunzip() : new PassThrough());
  const r = await fetch(URL_CSV, { headers: { 'User-Agent': 'Arden-import/1.0 (table embarquée)' } });
  if (!r.ok) throw new Error(`Export Open Food Facts indisponible (${r.status}). Télécharge ${URL_CSV}, puis : npm run produits -- chemin/vers/l-export.csv.gz`);
  console.log('Lecture en ligne : ' + URL_CSV);
  return Readable.fromWeb(r.body).pipe(createGunzip());
}

const numv = (s) => { if (s == null || s === '') return null; const n = +s; return Number.isFinite(n) ? n : null; };
const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/* « NUTELLA » → « Nutella » ; les noms en minuscules gardent leur forme */
const tidy = (s) => {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  const letters = s.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length > 3 && letters === letters.toUpperCase()) s = s.toLowerCase();
  return s ? s[0].toLocaleUpperCase('fr-FR') + s.slice(1) : s;
};
/* contenance : « 400 g », « 1 L », « 6 x 125 g » → grammes (ml comptés comme des grammes) */
const U = { g: 1, gr: 1, kg: 1000, ml: 1, cl: 10, dl: 100, l: 1000 };
function pack(pq, txt) {
  const n = numv(pq);
  if (n > 0) return n >= 5 && n <= 5000 ? Math.round(n) : null;
  const m = String(txt || '').toLowerCase().replace(',', '.').match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|gr|ml|cl|dl|l)\b/);
  if (!m) return null;
  const v = (m[1] ? +m[1] : 1) * +m[2] * U[m[3]];
  return v >= 5 && v <= 5000 ? Math.round(v) : null;
}
const liquid = (txt) => (/\d\s*(ml|cl|dl|l)\b/i.test(String(txt || '')) ? 1 : null);

const rl = createInterface({ input: await input(), crlfDelay: Infinity });
let H = null, seen = 0, kept = 0, lastY = 0;
const best = new Map(); // nom|marque → ligne la plus scannée
for await (const line of rl) {
  if (!H) { H = Object.fromEntries(line.split('\t').map((h, i) => [h, i])); continue; }
  seen++;
  if (seen % 500000 === 0) console.log(`  ${seen.toLocaleString('fr-FR')} produits lus…`);
  if (!line.includes('en:france')) continue;
  const c = line.split('\t'), v = (k) => c[H[k]];
  if (!String(v('countries_tags') || '').split(',').includes('en:france')) continue;
  const name = tidy(v('product_name')), brand = tidy(String(v('brands') || '').split(',')[0]);
  const code = String(v('code') || '').trim();
  if (!name || !brand || name.length > 90 || !/^\d{8,14}$/.test(code)) continue;
  let k = numv(v('energy-kcal_100g'));
  if (k == null && numv(v('energy_100g')) != null) k = numv(v('energy_100g')) / 4.184;
  const p = numv(v('proteins_100g')), g = numv(v('carbohydrates_100g')), l = numv(v('fat_100g'));
  if (k == null || p == null || g == null || l == null) continue;
  /* valeurs plausibles, et calories en accord avec la composition (fibres, alcool et polyols compris) */
  if (k < 0 || k > 900 || [p, g, l].some((x) => x < 0 || x > 100) || p + g + l > 101) continue;
  const fi = numv(v('fiber_100g')), al = numv(v('alcohol_100g')) || 0, po = numv(v('polyols_100g')) || 0;
  const calc = 4 * p + 4 * (g - po) + 9 * l + 2 * (fi || 0) + 7 * al + 2.4 * po;
  if (Math.abs(k - calc) > Math.max(40, 0.3 * k)) continue;
  const sg = numv(v('sugars_100g')), sa = numv(v('salt_100g')), sf = numv(v('saturated-fat_100g'));
  if ((sg != null && sg > g + 1) || (sf != null && sf > l + 1) || (sa != null && sa > 100)) continue;
  const sv = numv(v('serving_quantity')), qt = v('quantity'), ns = String(v('nutriscore_grade') || '').toLowerCase();
  /* popularité en France : rang parmi les scans faits en France, année par année (« top-1000-fr-scans-2024 ») */
  const fr = {};
  for (const m of String(v('popularity_tags') || '').matchAll(/top-(\d+)-fr-scans-(\d{4})/g)) fr[m[2]] = Math.min(fr[m[2]] ?? Infinity, +m[1]);
  for (const y in fr) if (+y > lastY) lastY = +y;
  const scans = numv(v('unique_scans_n')) || 0;
  const row = [code, name, brand, Math.round(k), r1(p), r1(g), r1(l), r1(sg), r1(fi), r1(sa), r1(sf),
    sv > 0 && sv <= 1000 ? r1(sv) : null, pack(v('product_quantity'), qt), liquid(qt), /^[a-e]$/.test(ns) ? ns : null];
  kept++;
  const key = plain(name) + '|' + plain(brand), o = best.get(key);
  /* copie à plat : un morceau de ligne garderait sinon toute la ligne d'origine en mémoire */
  if (!o || scans > o.scans) best.set(JSON.parse(JSON.stringify(key)), { row: JSON.parse(JSON.stringify(row)), scans, fr });
}
/* classement : le meilleur rang en France sur les deux dernières années connues (un produit très scanné ailleurs,
   mais peu en France, passe après), puis le nombre de scans */
const tier = (x) => Math.min(x.fr[lastY] ?? Infinity, x.fr[lastY - 1] ?? Infinity);
const table = [...best.values()].sort((a, b) => tier(a) - tier(b) || b.scans - a.scans).slice(0, N).map((x) => {
  const r = x.row;
  while (r.length > 7 && r[r.length - 1] == null) r.pop();
  return r;
});
mkdirSync(fileURLToPath(new URL('../src/data/', import.meta.url)), { recursive: true });
writeFileSync(out, '[\n' + table.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
console.log(`${seen.toLocaleString('fr-FR')} produits lus, ${kept.toLocaleString('fr-FR')} vendus en France et complets, ${best.size.toLocaleString('fr-FR')} sans doublon.`);
console.log(`Classement d'après les scans faits en France en ${lastY - 1} et ${lastY}.`);
console.log(`${table.length} produits écrits dans src/data/produits.json`);
