// Banque d'aliments : convertit la table Ciqual de l'ANSES (composition nutritionnelle des aliments,
// licence ouverte Etalab) en une table compacte embarquée dans l'appli : src/data/ciqual.json.
// Chaque ligne : [code Ciqual, nom, kcal, protéines, glucides, lipides, sucres, fibres, sel, AG saturés], pour 100 g
// (les quatre derniers peuvent manquer ou valoir null).
//
//   npm run aliments                      télécharge l'archive XML depuis ciqual.anses.fr
//                                         (ou, en secours, depuis Recherche Data Gouv)
//   npm run aliments -- chemin/archive.zip  utilise une archive déjà téléchargée (« Table au format XML »)
//   npm run aliments -- chemin/Table_Ciqual_….xlsx  ou le tableur Excel de l'ANSES (« Table au format Excel ») :
//                                         même résultat, au dixième près, que l'archive XML
//
// Puis : npm run build (et committer src/data/ciqual.json avec le reste).
import JSZip from 'jszip';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../src/data/ciqual.json', import.meta.url));
const URLS = [
  'https://ciqual.anses.fr/cms/sites/default/files/inline-files/XML_2025_11_03.zip',
  'https://ciqual.anses.fr/cms/sites/default/files/inline-files/XML_2020_07_07.zip',
];
/* Copie officielle de la même table, déposée par l'ANSES sur Recherche Data Gouv (licence Etalab 2.0) :
   sert de secours quand ciqual.anses.fr est indisponible (maintenance de décembre 2026, par exemple). */
const RDG = 'https://entrepot.recherche.data.gouv.fr';
const RDG_DOI = 'doi:10.57745/RDMHWY';

/* Renvoie (nom de fichier) → contenu, depuis une archive locale, le site de l'ANSES, ou Recherche Data Gouv */
async function getFiles() {
  const file = process.argv[2];
  if (file) return unzip(readFileSync(file));
  for (const u of URLS) {
    try {
      const r = await fetch(u);
      if (r.ok && /zip|octet/.test(r.headers.get('content-type') || '')) { console.log('Téléchargé : ' + u); return unzip(Buffer.from(await r.arrayBuffer())); }
      console.log(`${u} : ${r.status}`);
    } catch (e) { console.log(`${u} : ${e.message}`); }
  }
  try {
    const r = await fetch(`${RDG}/api/datasets/:persistentId/?persistentId=${RDG_DOI}`);
    if (!r.ok) throw new Error(String(r.status));
    const v = (await r.json()).data.latestVersion, out = new Map();
    for (const f of v.files.map((x) => x.dataFile).filter((x) => /^(alim|compo|const)_[\d_]*\.xml$/i.test(x.filename))) {
      const d = await fetch(`${RDG}/api/access/datafile/${f.id}`);
      if (!d.ok) throw new Error(`${f.filename} : ${d.status}`);
      out.set(f.filename, new Uint8Array(await d.arrayBuffer()));
    }
    console.log(`Téléchargé depuis Recherche Data Gouv (${RDG_DOI}, version ${v.versionNumber}) : ${[...out.keys()].join(', ')}`);
    return out;
  } catch (e) { console.log(`Recherche Data Gouv : ${e.message}`); }
  throw new Error("Impossible de télécharger la table Ciqual. Télécharge « Table au format XML » sur https://ciqual.anses.fr (rubrique Téléchargement), puis : npm run aliments -- chemin/vers/l-archive.zip");
}
async function unzip(buf) {
  const zip = await JSZip.loadAsync(buf), out = new Map();
  for (const n of Object.keys(zip.files)) if (!zip.files[n].dir) out.set(n.split('/').pop(), await zip.file(n).async('uint8array'));
  return out;
}

/* Les fichiers XML de Ciqual sont en windows-1252 (indiqué dans leur en-tête). */
const decode = (buf) => {
  const head = Buffer.from(buf.slice(0, 200)).toString('latin1');
  const enc = (/encoding="([^"]+)"/i.exec(head) || [])[1] || 'utf-8';
  return new TextDecoder(/1252|latin/i.test(enc) ? 'windows-1252' : enc).decode(buf);
};
/* Entités XML : sans elles, « l&apos;avoine » s'affichait tel quel et « &lt; 0,5 » était perdu au lieu de compter 0. */
const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const unent = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
const rows = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => {
  const o = {};
  for (const f of m[1].matchAll(/<([\w]+)[^>]*>([\s\S]*?)<\/\1>/g)) o[f[1].toLowerCase()] = unent(f[2]).trim();
  return o;
});
/* Teneurs : « 12,5 », « < 0,5 » (compté 0), « traces » (0), « - » (inconnu) */
const val = (s) => {
  if (s == null) return null;
  s = String(s).trim().replace(',', '.');
  if (!s || s === '-') return null;
  if (/^traces?$/i.test(s) || s.startsWith('<')) return 0;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
};
const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

/* Constituants retenus, reconnus par leur nom (les codes et l'ordre des colonnes ont varié selon les éditions) ;
   les quatre derniers servent aux repères de la fiche aliment (sucres, fibres, sel, graisses saturées) : facultatifs */
const WANT = {
  k: /^Energie, R.glement UE.*kcal/i,
  p: /^Prot.ines, N x facteur de Jones/i,
  g: /^Glucides \(g/i,
  l: /^Lipides \(g/i,
  sg: /^Sucres \(g/i,
  fi: /^Fibres alimentaires \(g/i,
  sa: /^Sel chlorure de sodium \(g/i,
  sf: /^AG satur.s \(g/i,
};
const OPT = new Set(['sg', 'fi', 'sa', 'sf']);
/* Associe chaque constituant voulu à sa clé (code ou colonne), d'après son nom */
function pick(list) {
  const C = {};
  for (const [k, re] of Object.entries(WANT)) {
    const c = list.find((x) => re.test(x.nom.replace(/\s+/g, ' ')));
    if (c) C[k] = c.key;
    else if (OPT.has(k)) console.log('Constituant absent de cette édition : ' + k);
    else throw new Error('Constituant introuvable : ' + re);
  }
  return C;
}

/* Archive XML : aliments, constituants et teneurs dans trois fichiers → [{ code, nom, c: { k, p, … } }] */
function fromXml(files) {
  const read = (re) => { const n = [...files.keys()].find((x) => re.test(x)); if (!n) throw new Error('Fichier introuvable : ' + re); return decode(files.get(n)); };
  const [alimX, compoX, constX] = [read(/^alim_[\d_]*\.xml$/i), read(/^compo_[\d_]*\.xml$/i), read(/^const_[\d_]*\.xml$/i)];
  const C = pick(rows(constX, 'CONST').map((x) => ({ key: x.const_code, nom: x.const_nom_fr || '' })));
  const want = new Map(Object.entries(C).map(([k, v]) => [v, k]));
  const comp = new Map();
  for (const r of rows(compoX, 'COMPO')) {
    const k = want.get(r.const_code);
    if (!k) continue;
    const o = comp.get(r.alim_code) || {};
    o[k] = val(r.teneur);
    comp.set(r.alim_code, o);
  }
  return rows(alimX, 'ALIM').map((a) => ({ code: a.alim_code, nom: a.alim_nom_fr || '', c: comp.get(a.alim_code) || {} }));
}

/* Tableur Excel : une ligne par aliment, une colonne par constituant (première feuille, libellés en ligne 1) */
async function fromXlsx(buf) {
  const zip = await JSZip.loadAsync(buf);
  const txt = async (n) => { const f = zip.file(n); return f ? f.async('string') : ''; };
  const si = [...(await txt('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map((m) => [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => unent(t[1])).join(''));
  const colOf = (ref) => [...ref.replace(/\d+/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const lines = [...(await txt('xl/worksheets/sheet1.xml')).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) => {
    const o = [];
    for (const c of r[1].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const t = (/\bt="(\w+)"/.exec(c[2]) || [])[1], body = c[3] || '';
      const v = t === 'inlineStr' ? unent((/<t[^>]*>([\s\S]*?)<\/t>/.exec(body) || [])[1] || '') : unent((/<v>([\s\S]*?)<\/v>/.exec(body) || [])[1] ?? '');
      o[colOf(c[1])] = t === 's' ? si[+v] : v;
    }
    return o;
  });
  const head = (lines.shift() || []).map((h) => String(h ?? '').replace(/\s+/g, ' ').trim());
  const at = (re) => { const i = head.findIndex((h) => re.test(h)); if (i < 0) throw new Error('Colonne introuvable : ' + re); return i; };
  const iCode = at(/^alim_code$/i), iNom = at(/^alim_nom_fr$/i);
  /* « kcal/100 g » devient « kcal 100 g » dans les libellés du tableur : les noms se reconnaissent de la même façon */
  const C = pick(head.map((nom, key) => ({ key, nom })));
  return lines.filter((r) => r[iCode]).map((r) => ({ code: r[iCode], nom: r[iNom] || '', c: Object.fromEntries(Object.entries(C).map(([k, i]) => [k, val(r[i])])) }));
}

const xlsx = process.argv[2] && /\.xlsx$/i.test(process.argv[2]);
const alims = xlsx ? await fromXlsx(readFileSync(process.argv[2])) : fromXml(await getFiles());
if (xlsx) console.log('Lu depuis le tableur Excel : ' + process.argv[2]);

const table = [];
for (const a of alims) {
  const c = a.c;
  const name = a.nom.replace(/\s+/g, ' ').trim();
  if (!name || c.k == null) continue; // sans énergie connue, l'aliment ne sert pas au suivi
  /* les teneurs inconnues des repères restent null (on n'en tire rien) ; les nulls en fin de ligne sont retirés */
  const row = [+a.code, name, Math.round(c.k), r1(c.p) ?? 0, r1(c.g) ?? 0, r1(c.l) ?? 0, r1(c.sg), r1(c.fi), r1(c.sa), r1(c.sf)];
  while (row.length > 6 && row[row.length - 1] == null) row.pop();
  table.push(row);
}
table.sort((x, y) => x[1].localeCompare(y[1], 'fr'));
mkdirSync(fileURLToPath(new URL('../src/data/', import.meta.url)), { recursive: true });
writeFileSync(out, '[\n' + table.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
console.log(`${table.length} aliments écrits dans src/data/ciqual.json`);
