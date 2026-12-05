// Met l'API en ligne sur Cloudflare Workers (sans toucher au site).
// L'adresse obtenue est gardée dans api/adresse.txt ; « npm run basculer » branchera le site dessus.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await import('./construire-api.mjs');
let sortie = '';
const p = spawn('npx', ['wrangler', 'deploy'], { cwd: path.join(racine, 'api'), stdio: ['inherit', 'pipe', 'inherit'] });
p.stdout.on('data', d => { process.stdout.write(d); sortie += d; });
p.on('close', code => {
  if (code !== 0) { console.error('\n✗ La mise en ligne a échoué (voir le message ci-dessus).'); process.exit(code); }
  const url = (sortie.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/i) || [])[0];
  if (url) fs.writeFileSync(path.join(racine, 'api/adresse.txt'), url + '\n');
  console.log('\n✓ API en ligne' + (url ? ' : ' + url : '') + '.');
  console.log('  Le site utilise toujours ' + (/workers\.dev/.test(fs.readFileSync(path.join(racine, 'docs/config.js'), 'utf8')) ? 'cette API.' : 'l\'ancien serveur Google : « npm run basculer » le branchera sur la nouvelle API.'));
});
