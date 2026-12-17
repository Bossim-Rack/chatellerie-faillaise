/*
 * =====================================================================
 *  CHÂTELLERIE DE FAILLAISE — API sur Cloudflare Workers + base D1
 * ---------------------------------------------------------------------
 *  Ce fichier est assemblé avec serveur/Code.gs par « npm run api:construire »
 *  (résultat : api/dist/worker.js). Code.gs garde toute la logique de l'appli ;
 *  ici on remplace seulement ce qui venait de Google :
 *    - Google Sheets  → tables D1 (une table par onglet, mêmes colonnes)
 *    - CacheService   → table _cache (sessions, essais de connexion)
 *    - PropertiesService → table _proprietes
 *    - LockService    → inutile : chaque appel est enregistré d'un bloc (transaction D1)
 *    - déclencheur du lundi → Cron Trigger de Cloudflare (wrangler.toml)
 *
 *  Déroulé d'un appel : on charge les tables utiles depuis D1 (une seule requête groupée),
 *  Code.gs travaille en mémoire comme avant, puis toutes ses écritures partent en une
 *  transaction. Si deux personnes écrivent exactement au même moment sur la même ligne,
 *  l'appel est rejoué automatiquement.
 * =====================================================================
 */

/* ---------------- Ce qui remplace les services Google ---------------- */
let CTX = null;   // contexte de l'appel en cours (tables chargées, écritures en attente…)

const FORMATS_ = {};
const Utilities = {
  DigestAlgorithm: { SHA_256: 'sha256' },
  Charset: { UTF_8: 'utf8' },
  getUuid: () => crypto.randomUUID(),
  computeDigest: (algo, texte) => createHash(algo || 'sha256').update(String(texte), 'utf8').digest(),
  base64Encode: v => Buffer.from(v).toString('base64'),
  base64EncodeWebSafe: v => Buffer.from(v).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
  formatDate(d, tz, f) {
    const p = {}, z = tz || 'Europe/Paris';   // un formateur par fuseau, gardé (en recréer un à chaque appel coûte cher)
    const fmt = FORMATS_[z] || (FORMATS_[z] = new Intl.DateTimeFormat('en-GB', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
    fmt.formatToParts(d instanceof Date ? d : new Date(d)).forEach(x => { p[x.type] = x.value; });
    const v = { yyyy: p.year, MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second };
    return String(f).replace(/'([^']*)'|yyyy|MM|dd|HH|mm|ss/g, (m, lit) => (lit !== undefined ? lit : v[m]));
  },
  sleep() {}
};
const Logger = { log: (...a) => console.log(...a) };
const LockService = { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) };
const ScriptApp = { getProjectTriggers: () => [], deleteTrigger() {}, WeekDay: {}, newTrigger() { throw new Error('Sur Cloudflare, le déclencheur du lundi est réglé dans api/wrangler.toml (crons).'); } };
const ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ getContent: () => t, setMimeType() { return this; } }) };
const SpreadsheetApp = { openById() { throw new Error('Plus de Google Sheets : les données sont dans D1.'); }, create() { throw new Error('Plus de Google Sheets : les données sont dans D1.'); } };

const CacheService = { getScriptCache: () => ({
  get(k) { const e = CTX.cache[k]; return e && e.expire > Date.now() ? e.valeur : null; },
  put(k, v, s) {
    const expire = Date.now() + 1000 * Math.min(Number(s) || 600, 21600);
    CTX.cache[k] = { valeur: String(v), expire };
    CTX.ops.push({ sql: 'INSERT OR REPLACE INTO _cache (cle, valeur, expire) VALUES (?, ?, ?)', params: [k, String(v), expire] });
  },
  remove(k) { delete CTX.cache[k]; CTX.ops.push({ sql: 'DELETE FROM _cache WHERE cle = ?', params: [k] }); }
}) };
const PropertiesService = { getScriptProperties: () => ({
  getProperty: k => (k in CTX.props ? CTX.props[k] : null),
  setProperty(k, v) { CTX.props[k] = String(v); CTX.ops.push({ sql: 'INSERT OR REPLACE INTO _proprietes (cle, valeur) VALUES (?, ?)', params: [k, String(v)] }); return this; },
  deleteProperty(k) { delete CTX.props[k]; CTX.ops.push({ sql: 'DELETE FROM _proprietes WHERE cle = ?', params: [k] }); return this; },
  getProperties: () => Object.assign({}, CTX.props)
}) };

/* __CODE_GS__ */

/* ---------------- Accès aux données : remplace la partie « Google Sheets » de Code.gs ---------------- */
const q_ = n => '"' + String(n).replace(/"/g, '""') + '"';
const cellule_ = v => (v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v)));
/** Identifiant de ligne (rowid) : croissant, pour garder l'ordre d'ajout comme dans le tableur. */
function nouvelleLigne_() { CTX.rid = Math.max(CTX.rid + 1, Date.now() * 1000); return CTX.rid; }
function table_(nom) { if (!TABLES[nom]) throw new Error('Table inconnue : ' + nom); return CTX.tables[nom] || (CTX.tables[nom] = []); }
/** Valeurs d'une ligne telles qu'enregistrées (pour l'annulation depuis le Journal). */
const valeurs_ = (nom, o) => TABLES[nom].map(h => cellule_(o[h]));
function inserer_(nom, o) {
  const ent = TABLES[nom];
  if (suivi_(nom)) noterModif_(nom, null, valeurs_(nom, o));
  o._ligne = nouvelleLigne_();
  CTX.ops.push({ sql: 'INSERT INTO ' + q_(nom) + ' (rid, ' + ent.map(q_).join(', ') + ') VALUES (' + ent.map(() => '?').concat('?').join(', ') + ')', params: [o._ligne].concat(ent.map(h => cellule_(o[h]))) });
  table_(nom).push(o);
  return o;
}

function classeur_() {   // ce qui reste d'utilisé : l'ajout de lignes « brutes » (plans de boutique)
  return {
    getUrl: () => 'base D1',
    getSheetByName: nom => ({
      getLastRow: () => 1 + table_(nom).length,
      getRange: () => {
        const R = {
          setNumberFormat: () => R, setFontWeight: () => R,
          setValues: v => { v.forEach(l => { const o = {}; TABLES[nom].forEach((h, j) => { o[h] = l[j]; }); inserer_(nom, o); }); return R; }
        };
        return R;
      }
    })
  };
}
function lire_(nom) { return table_(nom); }
function ecrire_(nom, o) {
  const ent = TABLES[nom], t = table_(nom);
  if (o._ligne) {
    if (suivi_(nom)) noterModif_(nom, (CTX.orig[nom] || {})[o._ligne] || null, valeurs_(nom, o));
    CTX.ops.push({ sql: 'UPDATE ' + q_(nom) + ' SET ' + ent.map(h => q_(h) + ' = ?').join(', ') + ' WHERE rid = ?', params: ent.map(h => cellule_(o[h])).concat([o._ligne]) });
    const i = t.findIndex(x => x._ligne === o._ligne);
    if (i >= 0) t[i] = o; else t.push(o);
    return o;
  }
  return inserer_(nom, o);
}
function supprimer_(nom, lignes) {
  const ids = (lignes || []).map(Number).filter(Boolean);
  if (!ids.length) return;
  if (suivi_(nom)) table_(nom).filter(x => ids.indexOf(x._ligne) >= 0).forEach(x => noterModif_(nom, (CTX.orig[nom] || {})[x._ligne] || valeurs_(nom, x), null));
  CTX.ops.push({ sql: 'DELETE FROM ' + q_(nom) + ' WHERE rid IN (' + ids.map(() => '?').join(', ') + ')', params: ids });
  CTX.tables[nom] = table_(nom).filter(x => ids.indexOf(x._ligne) < 0);
}
function ajouterLignes_(nom, objets) { (objets || []).forEach(o => inserer_(nom, Object.assign({}, o))); }
function journal_(qui, action, detail) {
  const rid = nouvelleLigne_();
  CTX.ops.push({ sql: 'INSERT INTO "Journal" (rid, "date", "par", "action", "detail", "ref") VALUES (?, ?, ?, ?, ?, ?)', params: [rid, maintenant_(), qui || '', action, String(detail || '').slice(0, 300), TRACE_ ? TRACE_.ref : ''] });
  if (TRACE_) TRACE_.journalise = true;
  // le journal garde ses 4 000 dernières lignes (ménage de temps en temps)
  if (Math.random() < 0.02) CTX.ops.push({ sql: 'DELETE FROM "Journal" WHERE rid < (SELECT rid FROM "Journal" ORDER BY rid DESC LIMIT 1 OFFSET 4000)', params: [] });
}
/** Journal : retire les lignes d'avant `debut` (aaaa-mm-jj ; les dates du journal sont au format jj/mm/aaaa hh:mm). */
function purgerJournal_(debut) {
  CTX.ops.push({ sql: 'DELETE FROM "Journal" WHERE (substr("date", 7, 4) || \'-\' || substr("date", 4, 2) || \'-\' || substr("date", 1, 2)) < ?', params: [debut] });
}
function journalListe_() {
  const ok = CTX.annulables || {};
  return (CTX.tables.Journal || []).map(r => ({ date: r.date, par: r.par, action: r.action, detail: r.detail, ref: r.ref || '', annule: r.annule || '', annulable: !!(r.ref && ok[r.ref] && !r.annule) })).filter(x => x.action);   // déjà du plus récent au plus ancien
}
/** Enregistre ce qu'une action a changé (pour l'annuler depuis le Journal) ; on garde les 2 000 dernières. */
function sauverTrace_(qui, t) {
  const changes = t.ordre.map(k => t.modifs[k]).filter(m => JSON.stringify(m.avant) !== JSON.stringify(m.apres));
  if (!changes.length) return;
  let js = JSON.stringify(changes); if (js.length > 400000) js = '';   // trop gros : visible au Journal mais pas annulable
  CTX.ops.push({ sql: 'INSERT INTO "Annulations" (rid, "id", "quand", "par", "changes", "annule") VALUES (?, ?, ?, ?, ?, \'\')', params: [nouvelleLigne_(), t.ref, maintenant_(), qui ? qui.nom : '', js] });
  if (Math.random() < 0.05) CTX.ops.push({ sql: 'DELETE FROM "Annulations" WHERE rid < (SELECT rid FROM "Annulations" ORDER BY rid DESC LIMIT 1 OFFSET 2000)', params: [] });
}

/* ---------------- Structure de la base (créée et complétée toute seule) ---------------- */
const VERSION_SCHEMA_ = JSON.stringify(TABLES).length + ':' + Object.keys(TABLES).length + ':' + Object.values(TABLES).map(t => t.join(',')).join('|').split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
async function migrer_(db) {
  const st = [
    db.prepare('CREATE TABLE IF NOT EXISTS _cache (cle TEXT PRIMARY KEY, valeur TEXT, expire INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS _proprietes (cle TEXT PRIMARY KEY, valeur TEXT)')
  ];
  Object.keys(TABLES).forEach(nom => st.push(db.prepare('CREATE TABLE IF NOT EXISTS ' + q_(nom) + ' (rid INTEGER PRIMARY KEY, ' + TABLES[nom].map(h => q_(h) + " TEXT NOT NULL DEFAULT ''").join(', ') + ')')));
  await db.batch(st);
  // colonnes ajoutées dans Code.gs après coup
  const infos = await db.batch(Object.keys(TABLES).map(nom => db.prepare('PRAGMA table_info(' + q_(nom) + ')')));
  const ajouts = [];
  Object.keys(TABLES).forEach((nom, i) => {
    const deja = (infos[i].results || []).map(c => c.name);
    TABLES[nom].forEach(h => { if (deja.indexOf(h) < 0) ajouts.push(db.prepare('ALTER TABLE ' + q_(nom) + ' ADD COLUMN ' + q_(h) + " TEXT NOT NULL DEFAULT ''")); });
  });
  ajouts.push(db.prepare('CREATE INDEX IF NOT EXISTS plans_maison ON "Plans" ("maison")'));
  ajouts.push(db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS paiements_uniques ON "Paiements" ("type", "cible", "semaine")'));   // un même paiement ne peut pas être inscrit deux fois
  ajouts.push(db.prepare('INSERT OR REPLACE INTO _proprietes (cle, valeur) VALUES (?, ?)').bind('SCHEMA', VERSION_SCHEMA_));
  await db.batch(ajouts);
}

/* ---------------- Chargement des données utiles à l'appel ---------------- */
async function precharger_(db, req) {
  const action = String(req && req.action || ''), args = (req && req.args) || {};
  const noms = Object.keys(TABLES).filter(n => n !== 'Journal' && n !== 'Plans' && n !== 'Annulations');
  const st = noms.map(n => db.prepare('SELECT * FROM ' + q_(n) + ' ORDER BY rid'));
  st.push(db.prepare('SELECT cle, valeur, expire FROM _cache WHERE expire > ?').bind(Date.now()));
  st.push(db.prepare('SELECT cle, valeur FROM _proprietes'));
  st.push(db.prepare('SELECT MAX(rid) AS m FROM "Journal"'));
  if (action === 'journal') st.push(db.prepare('SELECT * FROM "Journal" ORDER BY rid DESC LIMIT 800'), db.prepare('SELECT "id" FROM "Annulations" WHERE "annule" = \'\' AND "changes" <> \'\''));
  if (action === 'annulerAction') st.push(db.prepare('SELECT * FROM "Annulations" WHERE "id" = ?').bind(String(args.ref || '')), db.prepare('SELECT * FROM "Journal" WHERE "ref" = ? ORDER BY rid').bind(String(args.ref || '')));
  if (action === 'lirePlan') st.push(db.prepare('SELECT * FROM "Plans" WHERE "maison" = ? ORDER BY rid').bind(String(args.id || '')));
  if (action === 'planMaison') st.push(db.prepare('SELECT rid, "id", "maison", "partie", \'\' AS "donnees" FROM "Plans" WHERE "maison" = ?').bind(String(args.id || '')));
  const r = await db.batch(st);
  const ctx = { tables: {}, cache: {}, props: {}, ops: [], rid: 0, orig: {} };
  const versObjet = (nom, l) => { const o = { _ligne: Number(l.rid) }; TABLES[nom].forEach(h => { o[h] = String(l[h] == null ? '' : l[h]); }); ctx.rid = Math.max(ctx.rid, o._ligne); return o; };
  noms.forEach((n, i) => { ctx.tables[n] = (r[i].results || []).map(l => versObjet(n, l)).filter(o => o[TABLES[n][0]]); });
  // instantané des lignes au chargement : l'« avant » de chaque modification, pour pouvoir annuler l'action depuis le Journal
  noms.forEach(n => { const m = ctx.orig[n] = {}; ctx.tables[n].forEach(o => { m[o._ligne] = TABLES[n].map(h => o[h]); }); });
  let i = noms.length;
  (r[i++].results || []).forEach(l => { ctx.cache[l.cle] = { valeur: l.valeur, expire: Number(l.expire) }; });
  (r[i++].results || []).forEach(l => { ctx.props[l.cle] = l.valeur; });
  ctx.rid = Math.max(ctx.rid, Number((r[i++].results[0] || {}).m) || 0);
  if (action === 'journal') { ctx.tables.Journal = (r[i++].results || []).map(l => versObjet('Journal', l)); ctx.annulables = {}; (r[i++].results || []).forEach(l => { ctx.annulables[l.id] = true; }); }
  if (action === 'annulerAction') { ctx.tables.Annulations = (r[i++].results || []).map(l => versObjet('Annulations', l)); ctx.tables.Journal = (r[i++].results || []).map(l => versObjet('Journal', l)); }
  if (action === 'lirePlan' || action === 'planMaison') ctx.tables.Plans = (r[i++].results || []).map(l => versObjet('Plans', l));
  return ctx;
}

/* ---------------- Exécution d'un appel ---------------- */
/** Envoie un message sortant (webhook). Rend '' si tout va bien, sinon l'erreur en clair (l'enregistrement, lui, est déjà fait). */
async function envoyer_(m) {
  try {
    const r = await fetch(m.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m.corps), signal: AbortSignal.timeout(8000) });
    if (r.ok) return '';
    const t = (await r.text().catch(() => '')).slice(0, 200);
    console.log('Webhook refusé : ' + r.status + ' ' + t);
    return r.status === 404 || r.status === 401 ? 'Discord ne reconnaît pas ce webhook (il a peut-être été supprimé). Recréez-le dans Discord et recollez le lien.' : 'Discord a refusé le message (erreur ' + r.status + ').';
  } catch (e) {
    console.log('Webhook injoignable : ' + String(e && e.message || e));
    return 'Discord est injoignable pour le moment. Réessayez dans un instant.';
  }
}
async function executer_(env, req, tache) {
  for (let essai = 0; ; essai++) {
    let ctx;
    try {
      ctx = await precharger_(env.DB, req);
      if (ctx.props.SCHEMA !== VERSION_SCHEMA_) throw new Error('no such table');
    } catch (e) {
      if (essai >= 2 || !/no such (table|column)/i.test(String(e && e.message || e))) throw e;
      await migrer_(env.DB);
      continue;
    }
    // --- partie synchrone : Code.gs travaille en mémoire ---
    CTX = ctx; MEMO_ = {}; SORTIES_ = [];
    let reponse;
    try {
      if (!ctx.tables.Grades.length) installer();   // base toute neuve (aperçu local)
      reponse = { ok: true, data: tache() };
    } catch (e) {
      reponse = { ok: false, erreur: String(e && e.message || e) };
    }
    const ops = ctx.ops, sorties = reponse.ok ? SORTIES_ : []; CTX = null; SORTIES_ = [];
    // --- écritures : une seule transaction ---
    if (ops.length) {
      try { await env.DB.batch(ops.map(o => env.DB.prepare(o.sql).bind(...o.params))); }
      catch (e) {
        if (reponse.ok && essai < 2 && /constraint|UNIQUE/i.test(String(e && e.message || e))) continue;   // collision avec un autre appel simultané : on rejoue
        if (reponse.ok) reponse = { ok: false, erreur: 'Enregistrement impossible, réessayez dans un instant. (' + String(e && e.message || e).slice(0, 120) + ')' };
      }
    }
    // --- messages sortants (Discord), seulement une fois l'enregistrement réussi ---
    if (reponse.ok && sorties.length) {
      const res = await Promise.all(sorties.map(envoyer_));
      const rate = res.find((r, i) => sorties[i].essai && r);
      if (rate) reponse = { ok: false, erreur: rate };
    }
    return reponse;
  }
}

/* ---------------- Sauvegardes ----------------
 * Format identique à celui que lit outils/importer-d1.mjs : { feuilles: { Table: [[colonnes…], [valeurs…], …] }, props }.
 * Pour restaurer : npm run api:importer -- sauvegarde.json --remote
 * Une copie est rangée automatiquement chaque lundi (table _sauvegardes, 8 dernières gardées). */
const GARDER_SAUVEGARDES_ = 8, MORCEAU_ = 800000;
async function instantane_(db) {
  const noms = Object.keys(TABLES);
  const r = await db.batch(noms.map(n => db.prepare('SELECT * FROM ' + q_(n) + ' ORDER BY rid')).concat([db.prepare('SELECT cle, valeur FROM _proprietes')]));
  const feuilles = {};
  noms.forEach((n, i) => { feuilles[n] = [TABLES[n]].concat((r[i].results || []).map(l => TABLES[n].map(h => l[h] == null ? '' : String(l[h])))); });
  const props = {};
  (r[noms.length].results || []).forEach(l => { if (l.cle !== 'DB_ID' && l.cle !== 'SCHEMA') props[l.cle] = l.valeur; });
  return { appli: NOM_APPLI, le: new Date().toISOString(), feuilles, props };
}
async function tableSauvegardes_(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS _sauvegardes (le TEXT NOT NULL, part INTEGER NOT NULL, lignes INTEGER, taille INTEGER, donnees TEXT, PRIMARY KEY (le, part))').run();
}
async function ranger_(db, motif) {
  await tableSauvegardes_(db);
  const inst = await instantane_(db), txt = JSON.stringify(inst);
  const lignes = Object.values(inst.feuilles).reduce((t, f) => t + f.length - 1, 0), st = [];
  for (let i = 0, p = 0; i < txt.length; i += MORCEAU_, p++) st.push(db.prepare('INSERT OR REPLACE INTO _sauvegardes (le, part, lignes, taille, donnees) VALUES (?, ?, ?, ?, ?)').bind(inst.le, p, lignes, txt.length, txt.slice(i, i + MORCEAU_)));
  st.push(db.prepare('DELETE FROM _sauvegardes WHERE le NOT IN (SELECT DISTINCT le FROM _sauvegardes ORDER BY le DESC LIMIT ' + GARDER_SAUVEGARDES_ + ')'));
  await db.batch(st);
  return inst.le;
}
async function listeSauvegardes_(db) {
  await tableSauvegardes_(db);
  const r = await db.prepare('SELECT le, MAX(lignes) AS lignes, MAX(taille) AS taille FROM _sauvegardes GROUP BY le ORDER BY le DESC').all();
  return (r.results || []).map(x => ({ le: x.le, lignes: Number(x.lignes) || 0, taille: Number(x.taille) || 0 }));
}
async function lireSauvegarde_(db, le) {
  await tableSauvegardes_(db);
  const r = await db.prepare('SELECT donnees FROM _sauvegardes WHERE le = ? ORDER BY part').bind(String(le || '')).all();
  if (!(r.results || []).length) throw new Error('Sauvegarde introuvable.');
  return JSON.parse(r.results.map(x => x.donnees).join(''));
}
/** Actions de sauvegarde : le droit est vérifié par Code.gs (autoriserSauvegarde), puis la base est lue telle quelle. */
async function sauvegarde_(env, req) {
  const a = req.args || {};
  const ok = await executer_(env, { action: 'autoriserSauvegarde' }, () => traiter({ action: 'autoriserSauvegarde', jeton: req.jeton, args: { quoi: req.action, le: a.le } }));
  if (!ok.ok) return ok;
  if (req.action === 'exporterTout') return { ok: true, data: await instantane_(env.DB) };
  if (req.action === 'listeSauvegardes') return { ok: true, data: await listeSauvegardes_(env.DB) };
  if (req.action === 'lireSauvegarde') return { ok: true, data: await lireSauvegarde_(env.DB, a.le) };
  if (req.action === 'sauvegarderMaintenant') { await ranger_(env.DB, 'manuel'); return { ok: true, data: await listeSauvegardes_(env.DB) }; }
}
const ACTIONS_SAUVEGARDE_ = ['exporterTout', 'listeSauvegardes', 'lireSauvegarde', 'sauvegarderMaintenant'];

const ENTETES_ = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json; charset=utf-8' };
const repondre_ = o => new Response(JSON.stringify(o), { headers: ENTETES_ });

export default {
  async fetch(requete, env) {
    if (requete.method === 'OPTIONS') return new Response(null, { status: 204, headers: ENTETES_ });
    if (requete.method !== 'POST') return repondre_({ ok: true, data: NOM_APPLI + ' — serveur en ligne' });
    let req;
    try { req = JSON.parse(await requete.text() || '{}'); } catch (e) { return repondre_({ ok: false, erreur: 'Requête illisible.' }); }
    try {
      if (ACTIONS_SAUVEGARDE_.indexOf(String(req.action || '')) >= 0) return repondre_(await sauvegarde_(env, req));
      return repondre_(await executer_(env, req, () => traiter(req)));
    }
    catch (e) { return repondre_({ ok: false, erreur: 'Serveur indisponible : ' + String(e && e.message || e).slice(0, 200) }); }
  },
  /** Chaque lundi (voir api/wrangler.toml) : inscrit les loyers de la semaine, même si personne n'ouvre l'appli. */
  async scheduled(evenement, env) {
    const r = await executer_(env, { action: 'cron' }, () => { loyersAuto_(); return true; });
    if (!r.ok) console.log('Loyers automatiques : ' + r.erreur);
    try { await ranger_(env.DB, 'auto'); } catch (e) { console.log('Sauvegarde automatique : ' + String(e && e.message || e)); }
  }
};
