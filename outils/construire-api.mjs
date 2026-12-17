// Assemble l'API Cloudflare : serveur/Code.gs (la logique de l'appli, inchangée) + api/src/couche-d1.js
// (ce qui remplace Google Sheets, le cache et les propriétés). Résultat : api/dist/worker.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let code = fs.readFileSync(path.join(racine, 'serveur/Code.gs'), 'utf8');
// fonctions de Code.gs remplacées par leur version D1 (les originales sont renommées et ne servent plus)
for (const nom of ['classeur_', 'lire_', 'ecrire_', 'supprimer_', 'ajouterLignes_', 'journal_', 'journalListe_', 'purgerJournal_', 'sauverTrace_']) {
  const re = new RegExp('^function ' + nom.replace(/\$/g, '\\$') + '\\(', 'm');
  if (!re.test(code)) throw new Error('Fonction « ' + nom + ' » introuvable dans serveur/Code.gs');
  code = code.replace(re, 'function ' + nom + '_gs(');
}
const couche = fs.readFileSync(path.join(racine, 'api/src/couche-d1.js'), 'utf8');
if (!couche.includes('/* __CODE_GS__ */')) throw new Error('Repère /* __CODE_GS__ */ introuvable dans api/src/couche-d1.js');
const sortie = "import { createHash } from 'node:crypto';\nimport { Buffer } from 'node:buffer';\n" +
  couche.replace('/* __CODE_GS__ */', () => '/* ====== serveur/Code.gs ====== */\n' + code + '\n/* ====== fin de Code.gs ====== */');
fs.mkdirSync(path.join(racine, 'api/dist'), { recursive: true });
fs.writeFileSync(path.join(racine, 'api/dist/worker.js'), sortie);
console.log('✓ api/dist/worker.js prêt (' + Math.round(sortie.length / 1024) + ' Ko)');
