// Aperçu local : http://localhost:8080 — le site de docs/ avec l'API exécutée sur ton ordinateur (base D1 locale).
//   npm run apercu                  → base de test locale (dossier .apercu-cf ; la 1re fois : compte « Jarl », tu choisis son mot de passe)
//   npm run apercu -- en-ligne      → le site local branché sur la VRAIE API en ligne (vraies données !)
// Pour mettre tes vraies données dans la base locale : npm run api:importer -- export.xlsx
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = path.join(racine, 'docs');
const enLigne = process.argv[2] === 'en-ligne';
let api = 'http://127.0.0.1:8787';
if (enLigne) {
  const f = path.join(racine, 'api/adresse.txt');
  if (!fs.existsSync(f)) { console.error('✗ Lance d\'abord « npm run api:publier ».'); process.exit(1); }
  api = fs.readFileSync(f, 'utf8').trim();
} else {
  await import('./construire-api.mjs');
  const w = spawn('npx', ['wrangler', 'dev', '--port', '8787', '--ip', '127.0.0.1', '--persist-to', '../.apercu-cf'], { cwd: path.join(racine, 'api'), stdio: ['ignore', 'pipe', 'pipe'] });
  w.stdout.on('data', d => { if (/Ready on|ERROR|✘/i.test(String(d))) process.stdout.write('  [api] ' + d); });
  w.stderr.on('data', d => { if (/ERROR|✘/i.test(String(d))) process.stderr.write('  [api] ' + d); });
  process.on('SIGINT', () => { w.kill(); process.exit(0); });
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/config.js') { res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }); res.end("window.CONFIG = { api: '" + api + "' };"); return; }
  const f = path.join(docs, path.normalize(url === '/' ? 'index.html' : url).replace(/^([/\\]|\.\.[/\\])+/, ''));
  if (f.startsWith(docs) && fs.existsSync(f) && fs.statSync(f).isFile()) {
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  } else { res.writeHead(404); res.end('Introuvable'); }
}).listen(8080, () => {
  console.log('\n✓ Aperçu : http://localhost:8080' + (enLigne ? '  (branché sur la VRAIE API : ' + api + ')' : '  (API locale, base de test)'));
  console.log('  Ctrl+C pour arrêter. Recharge la page après chaque modification.\n');
});
