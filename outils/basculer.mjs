// Branche le site sur l'API Cloudflare (adresse dans api/adresse.txt), puis publie le site.
//   npm run basculer            → vers Cloudflare
//   npm run basculer -- google  → retour à l'ancien serveur Google (en cas de souci)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const versGoogle = process.argv[2] === 'google';
let url;
if (versGoogle) {
  const dep = JSON.parse(fs.readFileSync(path.join(racine, 'deploiement.json'), 'utf8'));
  url = dep.url || ('https://script.google.com/macros/s/' + (dep.id || dep.deploymentId) + '/exec');
} else {
  const f = path.join(racine, 'api/adresse.txt');
  if (!fs.existsSync(f)) { console.error('✗ Lance d\'abord « npm run api:publier ».'); process.exit(1); }
  url = fs.readFileSync(f, 'utf8').trim();
}
fs.writeFileSync(path.join(racine, 'docs/config.js'), '// Adresse du serveur de l\'appli (réglée par « npm run basculer »).\nwindow.CONFIG = {\n  api: \'' + url + '\'\n};\n');
console.log('✓ docs/config.js → ' + url);
execFileSync('node', [path.join(racine, 'outils/publier-site.mjs'), versGoogle ? 'Retour au serveur Google' : 'Bascule sur l\'API Cloudflare'], { stdio: 'inherit', cwd: racine });
