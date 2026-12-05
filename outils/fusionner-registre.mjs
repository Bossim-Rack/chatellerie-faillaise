// Fusionne les données du « Registre Faillaise » avec l'export actuel de l'appli.
//   npm run registre -- export.xlsx            → écrit fusion.json (rien n'est envoyé)
// puis : npm run api:importer -- fusion.json --remote
//
// Gardé de l'appli : comptes (mots de passe compris), grades et leurs droits, réglages, armurerie, stocks, lois…
// Supprimé : toutes les données de démonstration (identifiants « demo… »).
// Remplacé par le registre : citoyens, entreprises, thanneries, maisons, paiements, trésor, déclarations.
// Ajouté : les fonctionnaires du registre (comptes sans mot de passe : chacun choisit le sien à la première connexion)
// et un grade par poste de l'Index.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fichier = process.argv[2];
if (!fichier) { console.error('Usage : npm run registre -- export.xlsx'); process.exit(1); }
const reg = JSON.parse(fs.readFileSync(path.join(racine, 'outils/registre-import.json'), 'utf8'));

// ---- l'export actuel (xlsx du Google Sheets, ou JSON) ----
let feuilles;
if (/\.xlsx$/i.test(fichier)) {
  const XLSX = (await import('xlsx')).default;
  const cl = XLSX.read(fs.readFileSync(fichier), { type: 'buffer' });
  feuilles = {};
  cl.SheetNames.forEach(n => { feuilles[n] = XLSX.utils.sheet_to_json(cl.Sheets[n], { header: 1, raw: false, defval: '' }); });
} else feuilles = JSON.parse(fs.readFileSync(fichier, 'utf8')).feuilles;

const code = fs.readFileSync(path.join(racine, 'serveur/Code.gs'), 'utf8');
const TABLES = new Function(code.match(/const TABLES = (\{[\s\S]*?\n\});/)[0] + '; return TABLES;')();
const PAGES = new Function('return ' + code.match(/const PAGES = (\[[^\]]*\]);/)[1])();

const objets = nom => {
  const f = feuilles[nom];
  if (!f || f.length < 2) return [];
  const tete = f[0].map(String);
  return f.slice(1).map(l => { const o = {}; tete.forEach((h, j) => { o[h] = l[j] == null ? '' : String(l[j]); }); return o; })
    .filter(o => nom === 'Journal' ? String(o.action || '').trim() : String(o[TABLES[nom][0]] || '').trim());
};
const demo = o => /^demo/.test(String(o.id || ''));
const T = {};
Object.keys(TABLES).forEach(n => { T[n] = objets(n); });
const avant = Object.fromEntries(Object.keys(T).map(n => [n, T[n].length]));

// 1. données de démonstration
const garder = new Set(Object.values(reg.garder || {}).flat());
Object.keys(T).forEach(n => { if (n !== 'Journal') T[n] = T[n].filter(o => !demo(o) || garder.has(o.id)); });
T.Plans = T.Plans.filter(p => T.Maisons.some(h => h.id === p.maison));
T.Prets = T.Prets.filter(p => T.Comptes.some(c => c.id === p.membre));

// 2. tables reprises du registre (les lignes gardées ci-dessus — ex. le lieu des Élixirs — sont conservées)
for (const [nom, lignes] of Object.entries(reg.remplacer)) {
  const gardees = T[nom].filter(o => garder.has(o.id));
  T[nom] = gardees.concat(lignes.filter(l => !garder.has(l.id)));
}

// 3. grades : salaires du registre, nouveaux postes
let dI = {}; try { dI = JSON.parse((T.Grades.find(g => g.id === 'intendant') || {}).droits || '{}'); } catch (e) {}
// mêmes droits que l'Intendant ; les pages qu'il n'a pas encore réglées : tout sauf l'administration
const droitsIntendant = JSON.stringify(Object.fromEntries(PAGES.map(p => [p, dI[p] !== undefined ? Number(dI[p]) : p === 'admin' ? 0 : 2])));
const lecture = JSON.stringify(Object.fromEntries(PAGES.map(p => [p, ['comptes', 'journal', 'admin'].includes(p) ? 0 : 1])));
for (const g of reg.grades) {
  const ex = T.Grades.find(x => x.id === g.id);
  if (ex) { Object.assign(ex, { salaire: g.salaire, garde: g.garde, modifie_par: reg.par, modifie_le: reg.le }); continue; }
  T.Grades.push({ id: g.id, nom: g.nom, rang: g.rang, salaire: g.salaire, garde: g.garde, couleur: g.couleur,
    droits: g.droits === 'intendant' ? droitsIntendant : lecture, systeme: '', modifie_par: reg.par, modifie_le: reg.le, echelons: '' });
}

// 4. comptes des fonctionnaires (sans toucher aux comptes existants)
const normal = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
let ajoutes = 0;
for (const c of reg.comptes) {
  if (T.Comptes.some(x => normal(x.nom) === normal(c.nom))) continue;
  T.Comptes.push(c); ajoutes++;
}

// 5. réglages
for (const [id, valeur] of Object.entries(reg.reglages)) {
  const ex = T.Reglages.find(r => r.id === id);
  if (ex) ex.valeur = valeur; else T.Reglages.push({ id, valeur });
}
T.Journal.push({ date: reg.le, par: reg.par, action: 'Import du registre', detail: 'Citoyens, commerces, biens, fonctionnaires et trésorerie repris du Registre Faillaise' });

// ---- écriture au format de l'importeur ----
const sortie = { feuilles: {}, props: { BAREME_INIT: '1' } };
for (const [nom, cols] of Object.entries(TABLES)) {
  sortie.feuilles[nom] = [cols].concat(T[nom].map(o => cols.map(h => o[h] == null ? '' : String(o[h]))));
}
fs.writeFileSync(path.join(racine, 'fusion.json'), JSON.stringify(sortie));

console.log('\nAvant → après :');
for (const n of Object.keys(TABLES)) if (avant[n] || T[n].length) console.log('  ' + n.padEnd(15) + String(avant[n]).padStart(5) + ' → ' + T[n].length);
console.log('\n' + ajoutes + ' compte(s) de fonctionnaire ajouté(s) (mot de passe à choisir à la première connexion).');
if (reg.rapport.length) console.log('\nÀ savoir :\n  • ' + reg.rapport.join('\n  • '));
console.log('\n✓ fusion.json prêt. Pour l\'envoyer :  npm run api:importer -- fusion.json --remote\n');
