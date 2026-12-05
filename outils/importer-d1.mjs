// Recopie les données du Google Sheets dans la base D1.
// Dans Google Sheets : Fichier → Télécharger → Microsoft Excel (.xlsx), puis :
//   npm run api:importer -- export.xlsx            → base de l'aperçu local
//   npm run api:importer -- export.xlsx --remote   → vraie base en ligne
// (accepte aussi un export JSON { feuilles: { Onglet: [[en-têtes…], …] }, props: { … } })
// ATTENTION : vide d'abord les tables de la base visée. Les mots de passe restent valables ;
// chacun devra seulement se reconnecter.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [fichier, cible] = process.argv.slice(2);
if (!fichier) { console.error('Usage : node outils/importer-d1.mjs export.json [--remote]'); process.exit(1); }
let exp;
if (/\.xlsx$/i.test(fichier)) {
  const XLSX = (await import('xlsx')).default;
  const cl = XLSX.read(fs.readFileSync(fichier), { type: 'buffer' });
  exp = { feuilles: {}, props: { BAREME_INIT: '1' } };
  cl.SheetNames.forEach(n => { exp.feuilles[n] = XLSX.utils.sheet_to_json(cl.Sheets[n], { header: 1, raw: false, defval: '' }); });
} else exp = JSON.parse(fs.readFileSync(fichier, 'utf8'));
// les tables de l'appli, lues dans serveur/Code.gs
const code = fs.readFileSync(path.join(racine, 'serveur/Code.gs'), 'utf8');
const TABLES = new Function(code.match(/const TABLES = (\{[\s\S]*?\n\});/)[0] + '; return TABLES;')();
const q = n => '"' + String(n).replace(/"/g, '""') + '"';
const v = x => "'" + String(x == null ? '' : x).replace(/'/g, "''") + "'";
const sql = [];
for (const nom of Object.keys(TABLES)) {
  const cols = TABLES[nom];
  sql.push('CREATE TABLE IF NOT EXISTS ' + q(nom) + ' (rid INTEGER PRIMARY KEY, ' + cols.map(h => q(h) + " TEXT NOT NULL DEFAULT ''").join(', ') + ');');
  sql.push('DELETE FROM ' + q(nom) + ';');
  const f = (exp.feuilles || {})[nom];
  if (!f || f.length < 2) continue;
  const tete = f[0].map(String);
  let n = 0;
  f.slice(1).forEach(l => {
    const o = {}; tete.forEach((h, j) => { o[h] = l[j]; });
    if (nom !== 'Journal' && !String(o[cols[0]] == null ? '' : o[cols[0]]).trim()) return;   // ligne vide
    if (nom === 'Journal' && !String(o.action || '').trim()) return;
    n++;
    sql.push('INSERT INTO ' + q(nom) + ' (rid, ' + cols.map(q).join(', ') + ') VALUES (' + n + ', ' + cols.map(h => v(o[h])).join(', ') + ');');
  });
  console.log('  ' + nom.padEnd(15) + n + ' ligne(s)');
}
sql.push('CREATE TABLE IF NOT EXISTS _proprietes (cle TEXT PRIMARY KEY, valeur TEXT);');
sql.push('CREATE TABLE IF NOT EXISTS _cache (cle TEXT PRIMARY KEY, valeur TEXT, expire INTEGER);');
sql.push('DELETE FROM _cache;');
for (const [k, val] of Object.entries(exp.props || {})) if (k !== 'DB_ID' && k !== 'SCHEMA') sql.push('INSERT OR REPLACE INTO _proprietes (cle, valeur) VALUES (' + v(k) + ', ' + v(val) + ');');
const plans = ((exp.feuilles || {}).Plans || []).slice(1);
if (plans.some(l => String(l[3] || '').length === 32767)) console.log('⚠ Des plans de boutique ont été coupés par le format Excel (32 767 caractères par case) : renvoie-les depuis la page Maisons après la bascule.');
const sortie = path.join(racine, 'api/import.sql');
fs.writeFileSync(sortie, sql.join('\n') + '\n');
console.log('✓ api/import.sql écrit (' + sql.length + ' instructions)');
const distant = cible === '--remote';
execFileSync('npx', ['wrangler', 'd1', 'execute', 'chatellerie-faillaise', distant ? '--remote' : '--local', '--file', 'import.sql', '--yes'].concat(distant ? [] : ['--persist-to', '../.apercu-cf']), { cwd: path.join(racine, 'api'), stdio: 'inherit' });
console.log(distant ? '✓ Données recopiées dans la base en ligne.' : '✓ Données recopiées dans la base de l\'aperçu local.');
