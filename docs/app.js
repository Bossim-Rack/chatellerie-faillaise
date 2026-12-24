/* Châtellerie de Faillaise — page (hébergée sur GitHub Pages), parle au serveur Apps Script. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const lireLocal = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const ecrireLocal = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} };
  const S = { jeton: lireLocal('chat-jeton'), d: null, page: lireLocal('chat-page') || 'accueil', sem: {}, f: {}, journal: null };

  // Pages : [id, icône, nom, clé de droit]
  // Pages : [id, icône, nom, clé de droit] ; ['-', 'Titre'] = début d'une section du menu
  const PAGES = [
    ['accueil', '🏰', 'Accueil', null],
    ['-', 'La garde'], ['garde', '🛡️', 'Garde', 'garde'], ['contraventions', '📜', 'Contraventions', 'contraventions'], ['inventaire', '🗡️', 'Équipement', 'inventaire'], ['missions', '⚔️', 'Missions', 'missions'], ['planning', '🗓️', 'Planning', 'planning'], ['armurerie', '🗡️', 'Armurerie', 'armurerie'],
    ['-', 'Justice'], ['justice', '⚖️', 'Justice', 'justice'], ['lois', '📖', 'Lois', 'lois'], ['prison', '🔒', 'Prison', 'prison'], ['recherches', '🎯', 'Avis de recherche', 'recherches'],
    ['-', 'Finances'], ['entreprises', '🏪', 'Entreprises', 'entreprises'], ['thaneries', '🌾', 'Thaneries', 'thaneries'], ['maisons', '🏠', 'Maisons', 'maisons'],
    ['citoyennete', '📜', 'Citoyenneté', 'citoyennete'], ['salaires', '💰', 'Salaires', 'salaires'], ['frais', '📝', 'Notes de frais', 'frais'], ['stocks', '📦', 'Nos stocks', 'stocks'], ['tresor', '🪙', 'Trésor', 'tresor'], ['livre', '📒', 'Livre de comptes', 'tresor'], ['bilan', '📊', 'Bilan', 'bilan'], ['monnaie', '⚒️', 'Frappe de monnaie', 'monnaie'], ['compagnie', '⛵', 'Compagnie Orientale', 'compagnie'],
    ['-', 'Administration'], ['intendance', '📅', 'Planning des intendants', ''], ['annonces', '📢', 'Annonces', 'annonces'], ['comptes', '👥', 'Comptes', 'comptes'], ['journal', '🧾', 'Journal', 'journal'], ['admin', '👑', 'Grades et droits', 'admin']
  ];
  const NOMS_DROITS = { garde: 'Garde', contraventions: 'Contraventions (amendes de la garde)', inventaire: 'Équipement de la garde', missions: 'Missions', planning: 'Planning', armurerie: 'Armurerie', justice: 'Justice (affaires, amendes, barème)', lois: 'Lois', prison: 'Prison', recherches: 'Avis de recherche',
    entreprises: 'Entreprises', thaneries: 'Thaneries', maisons: 'Maisons', citoyennete: 'Citoyenneté', salaires: 'Salaires', frais: 'Notes de frais (déclarer ; les admins remboursent)', stocks: 'Nos stocks', tresor: 'Trésor', bilan: 'Bilan', monnaie: 'Frappe de monnaie', compagnie: 'Compagnie Orientale', annonces: 'Annonces (publier)', comptes: 'Comptes', journal: 'Journal', admin: 'Grades et droits' };
  const STATUTS_MISSION = { prevue: ['Prévue', '#4f86b8'], en_cours: ['En cours', '#d9822b'], terminee: ['Terminée', '#3f9b5a'], annulee: ['Annulée', '#7f8c8d'] };
  const TYPES_MISSION = ['Patrouille', 'Garde de porte', 'Escorte', 'Enquête', 'Arrestation', 'Surveillance', 'Collecte', 'Entraînement'];

  // ---------- Outils ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const normal = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const num = v => Number(v) || 0;
  const fmtS = v => { const n = Math.round(num(v) * 100) / 100; return n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' septime' + (Math.abs(n) >= 2 ? 's' : ''); };
  const dateUTC = s => new Date(s + 'T12:00:00Z');
  const iso = d => d.toISOString().slice(0, 10);
  const ajout = (s, j) => { const d = dateUTC(s); d.setUTCDate(d.getUTCDate() + j); return iso(d); };
  const lundi = s => { const d = dateUTC(s); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return iso(d); };
  const fmtJ = s => s ? dateUTC(s).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }) : '';
  const fmtCourt = s => dateUTC(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const fmtSem = s => 'semaine du ' + fmtCourt(s) + ' au ' + fmtCourt(ajout(s, 6));
  const semCour = () => lundi(S.d.aujourdhui);
  function semaines(debut, fin) { const out = []; for (let s = lundi(debut); s <= fin && out.length < 520; s = ajout(s, 7)) out.push(s); return out; }
  /** Pages retirées de l'appli (données conservées dans la base : retirer un nom de cette liste les fait revenir). */
  const PAGES_RETIREES = ['justice', 'lois', 'prison', 'recherches', 'missions', 'planning', 'annonces', 'monnaie', 'armurerie'];   // monnaie : la frappe est sur la page Compagnie Orientale
  const retiree = p => PAGES_RETIREES.indexOf(p) >= 0;
  const nomAppli = () => (S.d && S.d.reglages && S.d.reglages.nom_appli) || 'Châtellerie de Faillaise';
  const niv = p => !p ? 2 : PAGES_RETIREES.indexOf(p) >= 0 ? 0 : (S.d && S.d.moi.droits[p]) || 0;
  const grade = id => (S.d.grades.find(g => g.id === id) || { nom: '?', couleur: '#7f8c8d', salaire: 0, garde: false, rang: 0 });
  const statut = id => (S.d.statuts.find(s => s.id === id) || { nom: '?', couleur: '#7f8c8d', paye: false });
  const membre = id => S.d.membres.find(m => m.id === id);
  const badge = (nom, c) => '<span class="badge" style="--c:' + esc(c) + '">' + esc(nom) + '</span>';
  const badgeGrade = id => { const g = grade(id); return badge(g.nom, g.couleur); };
  const badgeStatut = id => { const s = statut(id); return badge(s.nom, s.couleur); };
  const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const echelonsDe = g => (g && g.echelons && g.echelons.length ? g.echelons : [num(g && g.salaire)]);
  const echelonDe = m => Math.min(Math.max(1, num(m.echelon) || 1), echelonsDe(grade(m.grade)).length);
  const baseDe = m => num(echelonsDe(grade(m.grade))[echelonDe(m) - 1]);
  const salaireDe = m => Math.round((baseDe(m) + num(m.prime)) * 100) / 100;
  /** Reçoit un salaire : un grade de la garde, ou tout grade (cour…) qui a un montant. */
  const salarie = m => grade(m.grade).garde || salaireDe(m) > 0;
  /** Compte associé à une fiche de garde : payé par sa fiche (page Garde), pas par son compte. */
  const lieAFiche = id => (S.d.gardes || []).some(g => g.compte === id && g.statut !== 'parti');
  /** Fiches de garde payées chaque semaine (en service ou absentes). */
  const fichesPayees = () => (S.d.gardes || []).filter(g => g.statut !== 'parti');
  const lundiFr = t => { const m = String(t || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? lundi(m[3] + '-' + m[2] + '-' + m[1]) : ''; };
  /** Première semaine où un salaire est dû (même règle que le serveur). */
  const debutSal = (x, fiche) => [S.d.reglages.lancement].concat(fiche ? [S.d.gardesDepuis, x.incorporation ? lundi(x.incorporation) : ''] : [lundiFr(x.cree_le)]).filter(Boolean).sort().pop();
  /** Salaires des semaines passées (avant « sem ») restés impayés : [{ s, m }]. */
  function retardSal(x, fiche, sem, base) {
    const out = [];
    for (let s = debutSal(x, fiche); s < sem && out.length < 60; s = ajout(s, 7)) {
      if (fiche ? payeG(x, s) : paiement('salaire', x.id, s)) continue;
      const pr = primeDe(x, s), m = base + (pr ? pr.montant : 0);
      if (m > 0) out.push({ s, m });
    }
    return out;
  }
  const ligneRetard = r => r.length ? '<br><small class="etat retard" title="' + esc(r.map(x => fmtSem(x.s) + ' : ' + fmtS(x.m)).join('\n')) + '">⚠ ' + r.length + ' sem. de retard : + ' + esc(fmtS(r.reduce((t, x) => t + x.m, 0))) + '</small>' : '';
  const payeG = (g, sem) => paiement('salaire', g.id, sem) || (g.compte ? paiement('salaire', g.compte, sem) : null);
  /** Prime ponctuelle d'un membre pour une semaine. */
  const primeDe = (m, sem) => (S.d.primes || []).find(x => x.membre === m.id && x.semaine === sem);
  const paiement = (type, cible, sem) => (S.d.paiements || []).find(p => p.type === type && p.cible === cible && p.semaine === sem);
  const debutDe = depuis => { const l = S.d.reglages.lancement; return depuis && depuis > l ? lundi(depuis) : l; };
  const vide = t => '<div class="vide">' + esc(t) + '</div>';
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const CRENEAUX = { matin: 'Matin', apres_midi: 'Après-midi', nuit: 'Nuit' };
  /** « 24/11/2026 18:05 » → clé triable « 2026112418:05 ». */
  const cleLe = le => { const x = /^(\d\d)\/(\d\d)\/(\d{4})\s*(\d\d:\d\d)?/.exec(le || ''); return x ? x[3] + x[2] + x[1] + (x[4] || '') : ''; };
  const ecart = (a, b) => Math.round((dateUTC(b) - dateUTC(a)) / 864e5);   // nombre de jours de a à b
  const nomMembre = id => (membre(id) || { nom: '?' }).nom;
  const onglets = (k, liste, def) => { const v = S.f[k] || def; return '<div class="onglets" role="tablist">' + liste.map(o => '<button role="tab" aria-selected="' + (v === o[0]) + '" class="' + (v === o[0] ? 'on' : '') + '" data-act="onglet" data-k="' + k + '" data-v="' + o[0] + '">' + esc(o[1]) + (o[2] ? ' <span class="nb">' + esc(o[2]) + '</span>' : '') + '</button>').join('') + '</div>'; };
  const amendePaiement = id => (S.d.paiements || []).find(p => p.type === 'amende' && p.cible === id);
  const impayee = a => a.amende > 0 && a.statut !== 'classee' && !amendePaiement(a.id);
  function personnesConnues() {
    const t = [].concat((S.d.citoyens || []).map(c => c.nom), (S.d.affaires || []).map(a => a.personne), (S.d.detentions || []).map(x => x.personne), (S.d.avis || []).map(x => x.personne), (S.d.maisons || []).map(h => h.occupant));
    return [...new Set(t.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  }
  const listePersonnes = id => '<datalist id="' + id + '">' + personnesConnues().map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>';
  /** Retenues sur solde (équipement perdu ou abîmé) qui seront prélevées au prochain versement. */
  function retenueDe(m) { const sal = salaireDe(m); let r = 0; (S.d.prets || []).filter(p => p.membre === m.id && p.retenue > 0 && !p.retenue_paiement).forEach(p => { if (r + p.retenue <= sal) r += p.retenue; }); return r; }
  /** Charge une fois les bibliothèques PDF (jsPDF + tableaux), servies par cdnjs. */
  let PDF_LIBS = null;
  function chargerPdf() {
    const script = src => new Promise((ok, ko) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => ko(new Error('Impossible de charger l\'outil PDF. Vérifiez la connexion et réessayez.')); document.head.appendChild(el); });
    if (!PDF_LIBS) PDF_LIBS = script('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
      .then(() => script('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'))
      .catch(e => { PDF_LIBS = null; throw e; });
    return PDF_LIBS;
  }
  /** Téléchargement d'un tableau en PDF (titre, date, tableau paginé). lignes[0] = en-têtes. */
  async function telecharger(nom, lignes, titre) {
    try {
      toast('Préparation du PDF…');
      await chargerPdf();
      // la police intégrée du PDF ne connaît que l'alphabet latin : on remplace le reste
      const propre = v => String(v == null ? '' : v).replace(/[  ]/g, ' ').replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/œ/g, 'oe').replace(/Œ/g, 'OE')
        .replace(/[^\x20-\x7e\xa0-\xff\n]/g, '').trim();
      const nombre = v => typeof v === 'number' ? v.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) : v;
      if (!titre) {   // titre lisible d'après le nom du fichier
        const base = nom.replace(/\.(csv|pdf)$/, ''), carte = CARTES_TRESOR.find(c => base.indexOf(c.k + '-') === 0 && /^\d{4}-\d\d-\d\d$/.test(base.slice(c.k.length + 1)));
        titre = base.indexOf('livre-de-comptes') === 0 ? 'Livre de comptes' : base.indexOf('tresor-') === 0 ? 'Trésor — tous les mouvements' : base.indexOf('retards-') === 0 ? 'Paiements en retard'
          : base.indexOf('taxes-') === 0 && !carte ? 'Taxes et déclarations — ' + base.slice(6).replace(/-/g, ' ')
          : carte ? carte.t + ' — ' + fmtSem(base.slice(carte.k.length + 1)) : base.replace(/-/g, ' ');
      }
      const tetes = lignes[0].map(propre), corps = lignes.slice(1);
      const numCols = tetes.map((_, i) => corps.length > 0 && corps.every(l => l[i] === '' || l[i] == null || typeof l[i] === 'number'));
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: tetes.length > 6 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
      const L = doc.internal.pageSize.getWidth();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(60, 40, 15);
      doc.text(propre(nomAppli()), 14, 16);
      doc.setFontSize(12); doc.setTextColor(30, 30, 30); doc.text(propre(titre || nom.replace(/\.(csv|pdf)$/, '').replace(/-/g, ' ')), 14, 23);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(110, 110, 110);
      doc.text(propre('Édité le ' + new Date().toLocaleDateString('fr-FR') + ' par ' + ((S.d && S.d.moi && S.d.moi.nom) || '') + ' — ' + corps.length + ' ligne' + (corps.length > 1 ? 's' : '')), 14, 28.5);
      doc.autoTable({
        head: [tetes], body: corps.map(l => l.map(v => propre(nombre(v)))), startY: 33, margin: { left: 14, right: 14 },
        styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.8, overflow: 'linebreak', textColor: [30, 30, 30], lineColor: [215, 205, 185], lineWidth: 0.1 },
        headStyles: { fillColor: [60, 40, 15], textColor: [240, 225, 190], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [247, 242, 232] },
        columnStyles: Object.fromEntries(numCols.map((n, i) => [i, n ? { halign: 'right' } : {}])),
        didDrawPage: () => { doc.setFontSize(8); doc.setTextColor(140, 140, 140); doc.text('Page ' + doc.internal.getNumberOfPages(), L - 14, doc.internal.pageSize.getHeight() - 8, { align: 'right' }); }
      });
      doc.save(nom.replace(/\.csv$/, '') .replace(/\.pdf$/, '') + '.pdf');
    } catch (e) { toast(msg(e), true); }
  }

  function toast(t, mal) {
    const e = $('toast'); e.textContent = t; e.className = 'toast' + (mal ? ' mal' : ''); e.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { e.hidden = true; }, mal ? 6000 : 3200);
  }
  async function api(action, args) {
    if (!window.CONFIG || !window.CONFIG.api) throw new Error('Le serveur n\'est pas encore configuré (docs/config.js).');
    let r;
    try { r = await fetch(window.CONFIG.api, { method: 'POST', body: JSON.stringify({ action, jeton: S.jeton, args: args || {} }) }); }
    catch (e) { throw new Error('Le serveur ne répond pas. Vérifie ta connexion et réessaie.'); }
    let j; try { j = await r.json(); } catch (e) { throw new Error('Réponse illisible du serveur.'); }
    if (!j.ok) {
      const m = String(j.erreur || 'Erreur inconnue.');
      if (m.indexOf('SESSION:') === 0) { deconnecter(m.slice(8).trim()); throw new Error(m.slice(8).trim()); }
      throw new Error(m);
    }
    return j.data;
  }
  const msg = e => String(e && e.message || e).replace(/^.*PREMIERE:\s*/, '');

  // ---------- Fenêtre générique ----------
  let MG = null;
  function fenetre(o) {
    MG = o;
    $('mg-titre').textContent = o.titre;
    $('mg-corps').onclick = null;
    $('mg-corps').innerHTML = o.html;
    $('mg-boite').className = 'boite' + (o.large ? ' large' : '');
    $('mg-erreur').textContent = '';
    $('mg-boutons').innerHTML = (o.boutons || []).map((b, i) => '<button class="btn ' + (b.cls || '') + '" data-mg="' + i + '"' + (b.desactive ? ' disabled' : '') + '>' + esc(b.t) + '</button>').join('');
    $('m-gen').hidden = false;
    if (o.ouvert) o.ouvert();
    const f = $('mg-corps').querySelector('input:not([type=checkbox]):not([type=color]), select, textarea'); if (f) setTimeout(() => { if (!$('mg-corps').contains(document.activeElement)) f.focus(); }, 30);
  }
  const fermer = () => { $('m-gen').hidden = true; MG = null; };
  $('mg-boutons').addEventListener('click', async ev => {
    const b = ev.target.closest('[data-mg]'); if (!b || !MG) return;
    const def = MG.boutons[Number(b.dataset.mg)];
    if (!def.f) { fermer(); return; }
    if (def.confirmer && !confirm(def.confirmer)) return;
    b.disabled = true; $('mg-erreur').textContent = '';
    try { const r = await def.f(); if (r !== false) fermer(); }
    catch (e) { $('mg-erreur').textContent = msg(e); }
    finally { if (!def.desactive) b.disabled = false; }
  });
  $('m-gen').addEventListener('click', ev => { if (ev.target === $('m-gen')) fermer(); });
  $('mg-corps').addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && MG) { ev.preventDefault(); const p = $('mg-boutons').querySelector('.or'); if (p) p.click(); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('m-gen').hidden) fermer(); });
  const val = id => { const e = $(id); return e ? (e.type === 'checkbox' ? e.checked : e.value) : ''; };
  const champ = (id, label, html) => '<label class="champ"><span>' + esc(label) + '</span>' + html + '</label>';
  const entree = (id, label, v, attrs) => champ(id, label, '<input id="' + id + '" value="' + esc(v == null ? '' : v) + '" ' + (attrs || '') + '>');
  const zone = (id, label, v, attrs) => champ(id, label, '<textarea id="' + id + '" ' + (attrs || '') + '>' + esc(v || '') + '</textarea>');
  const choix = (id, label, opts, v) => champ(id, label, '<select id="' + id + '">' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>');
  const caseC = (id, label, on) => '<label class="case"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> ' + esc(label) + '</label>';
  /** Applique les données renvoyées par le serveur puis redessine. */
  const maj = d => { S.d = d; dessiner(); };

  // ---------- Connexion ----------
  let listeCx = [];
  async function ouvrirConnexion(message) {
    $('m-connexion').hidden = false; $('cx-erreur').textContent = message || ''; $('cx-mdp').value = ''; $('cx-conf').value = '';
    try {
      listeCx = await api('listeConnexion');
      const voulu = lireLocal('chat-nom');
      $('cx-nom').innerHTML = '<option value="">— Choisissez votre nom —</option>' + listeCx.map(c => '<option' + (c.nom === voulu ? ' selected' : '') + '>' + esc(c.nom) + '</option>').join('');
      modeCx(); ($('cx-nom').value ? $('cx-mdp') : $('cx-nom')).focus();
    } catch (e) { $('cx-erreur').textContent = msg(e); }
  }
  function modeCx() {
    const c = listeCx.find(x => x.nom === $('cx-nom').value), prem = !!(c && c.nouveau);
    $('cx-conf-b').hidden = !prem; $('cx-premiere').hidden = !prem;
    $('cx-mdp-l').textContent = prem ? 'Choisissez votre mot de passe' : 'Mot de passe';
    $('cx-mdp').autocomplete = prem ? 'new-password' : 'current-password';
    $('cx-ok').textContent = prem ? 'Créer mon mot de passe' : 'Entrer';
  }
  $('cx-nom').addEventListener('change', modeCx);
  $('cx-public').addEventListener('click', ev => { ev.preventDefault(); history.replaceState(null, '', '#planning'); ouvrirPlanningPublic(); });
  $('cx-form').addEventListener('submit', async ev => {
    ev.preventDefault();
    const nom = $('cx-nom').value, mdp = $('cx-mdp').value, prem = !$('cx-conf-b').hidden;
    if (!nom) { $('cx-erreur').textContent = 'Choisissez votre nom.'; return; }
    if (!mdp) { $('cx-erreur').textContent = 'Indiquez votre mot de passe.'; return; }
    if (prem && mdp !== $('cx-conf').value) { $('cx-erreur').textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
    $('cx-ok').disabled = true; $('cx-erreur').textContent = '';
    try {
      const r = await api('connexion', prem ? { nom, mdp, confirmation: $('cx-conf').value } : { nom, mdp });
      S.jeton = r.jeton; ecrireLocal('chat-jeton', r.jeton); ecrireLocal('chat-nom', nom);
      $('m-connexion').hidden = true;
      await charger();
      toast(r.premiere ? 'Bienvenue, ' + nom + ' : votre mot de passe est enregistré.' : 'Bienvenue, ' + nom + '.');
    } catch (e) {
      const m = String(e && e.message || e);
      if (m.indexOf('PREMIERE:') >= 0) { const c = listeCx.find(x => x.nom === nom); if (c) c.nouveau = true; modeCx(); }
      $('cx-erreur').textContent = msg(e);
    } finally { $('cx-ok').disabled = false; }
  });
  function deconnecter(message) {
    if (S.jeton) fetch(window.CONFIG.api, { method: 'POST', body: JSON.stringify({ action: 'deconnexion', args: { jeton: S.jeton } }) }).catch(() => {});
    S.jeton = ''; S.d = null; ecrireLocal('chat-jeton', '');
    $('moi').innerHTML = ''; $('nav').innerHTML = ''; $('page').innerHTML = '';
    fermer(); ouvrirConnexion(message || '');
  }
  async function charger() { maj(await api('donnees')); }

  // ---------- Squelette ----------
  /** Planning visible sans connexion. */
  async function ouvrirPlanningPublic() {
    $('m-connexion').hidden = true; S.public = true; S.page = 'intendance';
    $('page').innerHTML = '<div class="chargement">Ouverture du planning…</div>';
    try { S.d = Object.assign({ membres: [] }, await api('planningPublic')); dessiner(); }
    catch (e) { $('page').innerHTML = '<div class="chargement">' + esc(msg(e)) + '</div>'; }
  }
  function dessinerPublic() {
    document.body.dataset.page = 'intendance'; document.body.classList.add('public');
    const titre = document.querySelector('.barre .titre h1'); if (titre) titre.textContent = nomAppli();
    document.title = 'Planning — ' + nomAppli();
    $('nav').innerHTML = ''; $('menu-mobile').hidden = true;
    $('moi').innerHTML = '<span class="qui">Visiteur</span><button class="btn petit" data-act="seConnecter">🔑 Se connecter</button>';
    RENDUS.intendance();
    const t = $('page').querySelector('.entete p, .entete small'); if (t) t.textContent = 'Lecture seule. Connectez-vous pour ajouter ou modifier un événement.';
  }
  function dessiner() {
    if (!S.d) return;
    if (S.public) return dessinerPublic();
    document.body.classList.remove('public');
    const m = S.d.moi;
    // une section n'apparaît que si elle contient au moins une page visible
    const visibles = []; let section = null;
    PAGES.forEach(p => { if (p[0] === '-') { section = p; return; } if (niv(p[3]) < 1) return; if (section) { visibles.push(section); section = null; } visibles.push(p); });
    if (!visibles.some(p => p[0] === S.page)) S.page = 'accueil';
    $('nav').innerHTML = visibles.map(p => p[0] === '-' ? '<div class="sep-t">' + esc(p[1]) + '</div>' :
      '<button data-page="' + p[0] + '" class="' + (S.page === p[0] ? 'on' : '') + '"><span>' + p[1] + '</span>' + esc(p[2]) + (p[3] && p[3] !== 'frais' && niv(p[3]) === 1 ? '<span class="lect" title="Lecture seule">lecture</span>' : '') + '</button>').join('');
    $('moi').innerHTML = '<button class="btn petit" data-act="chercher" title="Rechercher une personne (Ctrl+K)" aria-label="Rechercher une personne">🔍<span class="txt"> Rechercher</span></button>' +
      (m.sauvegarde ? '<button class="btn petit" data-act="sauvegardes" title="Sauvegardes" aria-label="Sauvegardes">💾<span class="txt"> Sauvegarde</span></button>' : '') +
      '<span class="qui">' + esc(m.nom) + '</span>' + badgeGrade(m.grade) + '<button class="btn petit" data-act="mdp" title="Mon mot de passe" aria-label="Mon mot de passe">🔑<span class="txt"> Mon mot de passe</span></button><button class="btn petit" data-act="quitter" title="Déconnexion" aria-label="Déconnexion">⎋<span class="txt"> Déconnexion</span></button>';
    $('menu-mobile').hidden = false;
    const titre = document.querySelector('.barre .titre h1');
    if (titre) titre.innerHTML = esc(nomAppli()) + (niv('admin') >= 2 ? '<button class="btn-nom" data-act="nomAppli" title="Modifier le nom" aria-label="Modifier le nom">✎</button>' : '');
    document.title = nomAppli();
    document.body.dataset.page = RENDUS[S.page] ? S.page : 'accueil';   // ambiance propre à la page (voir style.css)
    (RENDUS[S.page] || RENDUS.accueil)();
  }
  $('nav').addEventListener('click', ev => {
    const b = ev.target.closest('[data-page]'); if (!b) return;
    S.page = b.dataset.page; ecrireLocal('chat-page', S.page); $('nav').classList.remove('ouvert'); dessiner(); $('page').focus(); window.scrollTo(0, 0);
  });
  $('menu-mobile').addEventListener('click', () => $('nav').classList.toggle('ouvert'));

  const entete = (titre, aide, droite) => '<div class="entete"><h2>' + esc(titre) + '</h2>' + (droite ? '<div class="droite">' + droite + '</div>' : '') + (aide ? '<p class="aide">' + aide + '</p>' : '') + '</div>';
  const selSemaine = k => {
    const s = S.sem[k] || semCour();
    return '<div class="semaine"><button data-act="sem" data-k="' + k + '" data-d="-7" aria-label="Semaine précédente">◀</button><span>' + esc(fmtSem(s)) + (s === semCour() ? ' <span class="cour">· en cours</span>' : '') + '</span><button data-act="sem" data-k="' + k + '" data-d="7" aria-label="Semaine suivante">▶</button>' +
      (s !== semCour() ? '<button data-act="sem" data-k="' + k + '" data-d="0" title="Revenir à la semaine en cours">⟳</button>' : '') + '</div>';
  };
  const tableau = (tetes, lignes, pied) => '<div class="tableau-b"><table class="t"><thead><tr>' + tetes.map(t => '<th' + (t[1] ? ' class="' + t[1] + '"' : '') + '>' + esc(t[0]) + '</th>').join('') + '</tr></thead><tbody>' + lignes.join('') + '</tbody>' + (pied ? '<tfoot>' + pied + '</tfoot>' : '') + '</table></div>';

  // =====================================================================
  //  Calculs : retards, états
  // =====================================================================
  function etatEtab(e, sem) {
    const d = (S.d.declarations || []).find(x => x.etablissement === e.id && x.semaine === sem);
    const pt = paiement('taxe', e.id, sem), pl = paiement('loyer_etab', e.id, sem);
    return { d, pt, pl, loyer: num(e.loyer) };
  }
  /** Thanerie dont dépend une entreprise (ses taxes sont alors gérées par la thanerie, pas par la Châtellerie). */
  const thanerieDe = e => e && e.categorie === 'entreprise' && e.thanerie ? (S.d.etablissements || []).find(x => x.id === e.thanerie) : null;
  function retardsEtab(e) {
    if (e.actif !== '1' || thanerieDe(e)) return { taxes: [], loyers: [] };
    const passees = semaines(debutDe(e.depuis), ajout(semCour(), -7));
    return { taxes: passees.filter(s => !paiement('taxe', e.id, s)), loyers: [] };   // les loyers sont prélevés automatiquement
  }
  function retardsMaison() { return []; }   // loyers prélevés automatiquement chaque semaine
  /** État du loyer d'une semaine (prélevé automatiquement par le serveur). */
  const etatLoyer = p => !p ? '<span class="etat neutre">—</span>' : num(p.montant) > 0 ? '<span class="etat ok" title="Inscrit au trésor le ' + esc(p.le) + '">✓ Prélevé</span>' : '<span class="etat neutre" title="' + esc(p.note) + '">Annulé</span>';
  const clanDe = c => c && c.clan ? (S.d.clans || []).find(k => k.id === c.clan && k.actif === '1') || null : null;
  /** Montant hebdomadaire (même règle que le serveur) : garde → 0 ; montant propre ; clan banneret → tarif des clans ; sinon le tarif normal. */
  /** Tarifs qui s'appliquent à un citoyen : le moins cher l'emporte (le défaut, le clan banneret, son montant propre). */
  const tarifsCit = c => [['défaut', num(S.d.reglages.citoyennete)]]
    .concat(c.montant !== '' && c.montant != null ? [['montant propre', num(c.montant)]] : [])
    .concat(clanDe(c) && clanDe(c).banneret === '1' ? [['clan banneret', num(S.d.reglages.citoyennete_clan || 30)]] : [])
    .sort((a, b) => a[1] - b[1]);
  const montantCit = c => c.garde === '1' || c.cour === '1' || c.thanerie ? 0 : tarifsCit(c)[0][1];
  const origineMontant = c => c.thanerie ? 'payée au thane' : c.garde === '1' ? 'garde · offerte' : c.cour === '1' ? 'cour · offerte' : tarifsCit(c)[0][0];
  function etatCit(c) {
    const debut = debutDe(c.depuis), payees = semaines(debut, ajout(semCour(), 7 * 104)).filter(s => paiement('citoyennete', c.id, s));
    const retard = c.actif !== '1' || !montantCit(c) ? [] : semaines(debut, ajout(semCour(), -7)).filter(s => !paiement('citoyennete', c.id, s));
    let premiere = debut; while (paiement('citoyennete', c.id, premiere) && premiere < ajout(semCour(), 7 * 104)) premiere = ajout(premiere, 7);
    return { debut, retard, payees, jusqu: premiere === debut ? '' : ajout(premiere, -1), premiere };
  }

  // =====================================================================
  //  Pages
  // =====================================================================
  const RENDUS = {};

  // ---------- Accueil ----------
  function annoncesVisibles() {
    return (S.d.annonces || []).filter(a => !a.expire || a.expire >= S.d.aujourdhui)
      .sort((a, b) => (b.epingle - a.epingle) || cleLe(b.le).localeCompare(cleLe(a.le)));
  }
  const carteAnnonce = a => '<article class="annonce' + (a.epingle ? ' epingle' : '') + '"><h4>' + (a.epingle ? '📌 ' : '') + esc(a.titre) + '</h4>' + (a.texte ? '<p>' + esc(a.texte).replace(/\n/g, '<br>') + '</p>' : '') +
    '<small>' + esc(a.par) + ' · ' + esc((a.le || '').split(' ')[0]) + (a.grades.length ? ' · pour : ' + a.grades.map(g => esc(grade(g).nom)).join(', ') : '') + (a.expire ? ' · jusqu\'au ' + esc(fmtJ(a.expire)) : '') + '</small></article>';
  /** Mes missions où il manque mon rapport (ou un rapport à revoir). */
  const rapportsAFaire = id => (S.d.missions || []).filter(x => x.membres.indexOf(id) >= 0 && (x.statut === 'en_cours' || x.statut === 'terminee'))
    .filter(x => { const r = (S.d.rapports || []).filter(k => k.mission === x.id && k.auteur === id); return !r.length || r.some(k => k.statut === 'a_revoir'); });
  /** Accueil : ce qu'il manque dans nos stocks pour honorer les commandes de la Compagnie Orientale. */
  function carteAchats() {
    if (!S.d.compagnie || !niv('compagnie')) return '';
    const besoin = {};
    S.d.compagnie.filter(c => c.id !== 'frappe').forEach(c => (c.lignes || []).forEach(l => {
      const b = besoin[l.produit] || (besoin[l.produit] = { q: 0, pour: [] });
      b.q += Number(l.quantite) || 0;
      const nom = { 'cote-dor': 'Côte d\'Or', tourbevase: 'Tourbevase', senchal: 'Senchal', elegance: 'Élégance Divine', acier: 'Acier de Cyrodiil', daguefilante: 'Daguefilante' }[c.id] || c.id;
      if (b.pour.indexOf(nom) < 0) b.pour.push(nom);
    }));
    const manques = Object.keys(besoin).map(id => {
      const e = (S.d.equipements || []).find(x => x.id === id);
      return { e, b: besoin[id], m: Math.max(0, besoin[id].q - (e ? e.quantite : 0)) };
    }).filter(x => x.e && x.m > 0).sort((a, b) => a.e.nom.localeCompare(b.e.nom, 'fr'));
    if (!Object.keys(besoin).length) return '';
    const total = manques.reduce((t, x) => t + x.m * (x.e.rachat || 0), 0), sansPrix = manques.filter(x => !x.e.rachat).length;
    return '<div class="carte achats"><div class="tete"><h3>🛒 Produits à acheter</h3><button class="btn lien" data-act="aller" data-p="compagnie">Compagnie Orientale</button></div>' +
      (manques.length
        ? '<table class="t achats-t"><thead><tr><th>Produit</th><th class="num">Manque</th><th class="num">Prix unit.</th><th class="num">Coût</th></tr></thead><tbody>' +
          manques.map(x => '<tr><td><b>' + esc(x.e.nom) + '</b><br><small>' + esc(x.b.pour.join(', ')) + ' · ' + x.e.quantite + ' / ' + x.b.q + ' en stock</small></td>' +
            '<td class="num">' + x.m.toLocaleString('fr-FR') + '</td>' +
            '<td class="num">' + (x.e.rachat ? esc(fmtS(x.e.rachat)) : '<small class="sans-prix">à renseigner</small>') + '</td>' +
            '<td class="num">' + (x.e.rachat ? esc(fmtS(x.m * x.e.rachat)) : '—') + '</td></tr>').join('') +
          '</tbody><tfoot><tr><td colspan="3">Total à prévoir' + (sansPrix ? ' <small>(' + sansPrix + ' prix manquant' + (sansPrix > 1 ? 's' : '') + ')</small>' : '') + '</td><td class="num"><b>' + esc(fmtS(total)) + '</b></td></tr></tfoot></table>' +
          (sansPrix && niv('stocks') ? '<p class="aide">Le prix de rachat se renseigne dans <button class="btn lien" data-act="aller" data-p="stocks">Nos stocks</button> (bouton Modifier du produit).</p>' : '')
        : '<p class="aide">✓ Rien à acheter : nos stocks couvrent toutes les commandes en cours.</p>') +
      (manques.length && niv('stocks') >= 2 ? '<button class="btn or ec-acheter" data-act="echange" data-v="' + esc(manques.map(x => x.e.id + ':' + x.m).join(',')) + '">🛒 Racheter ces produits</button>' : '') +
      '</div>';
  }
  // ---------- Rappels du planning des intendants (page d'accueil) ----------
  const blocRappels = () => {
    const r = S.d.rappels || [];
    if (!r.length) return '';
    const quand = x => x.date === S.d.aujourdhui ? 'Aujourd\'hui' : x.date === ajout(S.d.aujourdhui, 1) ? 'Demain' : x.date < S.d.aujourdhui ? 'Hier' : JOURS[(dateUTC(x.date).getUTCDay() + 6) % 7] + ' ' + fmtCourt(x.date);
    return '<section class="carte rappels"><div class="tete"><h3>🔔 Rappels</h3>' + (S.d.moi ? '<button class="btn lien" data-act="aller" data-p="intendance">Ouvrir le planning</button>' : '') + '</div>' +
      r.map(x => '<div class="rap' + (x.date <= S.d.aujourdhui ? ' proche' : '') + '" style="--sc:' + esc(couleurSecteur(secteurEv(x)[0])) + '"><div class="rap-q"><b>' + esc(quand(x)) + '</b>' + (x.heure ? '<span>' + esc(x.heure) + '</span>' : '') + '</div>' +
        '<div class="rap-t"><b>' + esc(x.titre) + '</b>' + (x.description ? '<p>' + esc(x.description) + '</p>' : '') + '<small>Ajouté par ' + esc(x.par) + '</small></div>' +
        '<button class="btn petit" data-act="rappelVu" data-id="' + esc(x.id) + '" data-date="' + esc(x.date) + '" title="Ne plus afficher ce rappel">✓ Vu</button></div>').join('') + '</section>';
  };

  // ---------- Planning des intendants ----------
  const REPET = { hebdo: 'Chaque semaine', mensuel: 'Chaque mois' };
  /** L'événement a-t-il lieu ce jour-là ? (événements répétés : même jour de la semaine, ou même jour du mois, jusqu'à la date de fin) */
  const aLieu = (e, d) => !e.recurrence ? e.date === d : d >= e.date && (!e.fin || d <= e.fin) && (e.recurrence === 'hebdo' ? dateUTC(d).getUTCDay() === dateUTC(e.date).getUTCDay() : dateUTC(d).getUTCDate() === dateUTC(e.date).getUTCDate());
  const masques = () => String(S.f.isect || '').split(',').filter(Boolean);
  /** Missions prévues ou en cours, montrées dans le planning du jour de début au jour de fin (secteur Garde). */
  const missionsDu = d => retiree('missions') ? [] : (S.d.missions || []).filter(m => m.debut && (m.statut === 'prevue' || m.statut === 'en_cours') && d >= m.debut && d <= (m.fin && m.fin >= m.debut && m.fin <= ajout(m.debut, 30) ? m.fin : m.debut))
    .map(m => ({ id: m.id, mission: true, date: d, heure: '', titre: m.titre, description: [m.type, m.lieu].filter(Boolean).join(' · '), secteur: 'garde', notifier: [] }));
  const evsDu = date => (S.d.agenda || []).filter(e => aLieu(e, date)).concat(missionsDu(date)).filter(e => masques().indexOf(e.secteur || 'intendance') < 0)
    .sort((a, b) => (a.heure || '99').localeCompare(b.heure || '99') || a.titre.localeCompare(b.titre));
  const nomCompte = id => { const m = S.d.membres.find(x => x.id === id); return m ? m.nom : '?'; };
  // secteurs du planning : intendance en bleu, garde en rouge, diplomatie en vert
  const SECTEURS = [['intendance', 'Intendance', '🏛'], ['garde', 'Garde', '⚔'], ['diplomatie', 'Diplomatie', '🕊']];
  const couleurSecteur = s => s === 'garde' ? '#c0392b' : s === 'diplomatie' ? '#2e9e5b' : '#2e6fd1';
  const secteurEv = e => SECTEURS.find(x => x[0] === e.secteur) || SECTEURS[0];
  const pastilleEv = e => '<button class="ev' + (e.mission ? ' ev-mission' : '') + '" style="--sc:' + esc(couleurSecteur(secteurEv(e)[0])) + '" data-act="' + (e.mission ? 'evMission' : 'evOuvrir') + '" data-id="' + esc(e.id) + '" title="' + esc((e.mission ? 'Mission' : secteurEv(e)[1]) + ' — ' + e.titre + (e.recurrence ? ' (' + REPET[e.recurrence].toLowerCase() + ')' : '') + (e.description ? ' — ' + e.description : '')) + '">' +
    (e.heure ? '<span class="ev-h">' + esc(e.heure) + '</span>' : '') + '<span class="ev-t">' + (e.mission ? '⚔ ' : '') + esc(e.titre) + (e.recurrence ? ' <span class="ev-r" aria-label="' + esc(REPET[e.recurrence]) + '">↻</span>' : '') + '</span>' +
    (e.notifier.length ? '<span class="ev-n" title="Rappel pour : ' + esc(e.notifier.map(nomCompte).join(', ')) + '">🔔' + e.notifier.length + '</span>' : '') + '</button>';
  const legendeSecteurs = () => '<div class="ag-leg"><span class="ag-leg-t">Afficher :</span>' + SECTEURS.map(x => '<button type="button" class="' + (masques().indexOf(x[0]) >= 0 ? 'off' : '') + '" aria-pressed="' + (masques().indexOf(x[0]) < 0) + '" data-act="isect" data-s="' + x[0] + '" style="--sc:' + esc(couleurSecteur(x[0])) + '"><i></i>' + x[1] + '</button>').join('') +
    (!retiree('missions') && (S.d.missions || []).length ? '<small class="aide">⚔ = mission de la garde</small>' : '') + '<small class="aide">↻ = événement répété</small></div>';
  RENDUS.intendance = () => {
    const auj = S.d.aujourdhui, mois = S.f.ivue === 'mois', ref = S.f.idate || auj, ed = !!S.d.moi;   // tout compte connecté modifie ; sans connexion, lecture seule
    const MOIS_N = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    let titre, corps;
    if (!mois) {
      const l = lundi(ref);
      titre = 'Semaine du ' + fmtCourt(l) + ' au ' + fmtCourt(ajout(l, 6));
      corps = '<div class="ag-sem">' + JOURS.map((j, i) => {
        const d = ajout(l, i), evs = evsDu(d);
        return '<div class="ag-col' + (d === auj ? ' auj' : '') + (d < auj ? ' passe' : '') + '"><div class="ag-jour"><b>' + j + '</b><span>' + esc(fmtCourt(d)) + '</span></div>' +
          '<div class="ag-evs">' + (evs.length ? evs.map(pastilleEv).join('') : '<p class="ag-rien">—</p>') + '</div>' +
          (ed ? '<button class="btn petit ag-plus" data-act="evNouveau" data-date="' + d + '">+ Ajouter</button>' : '') + '</div>';
      }).join('') + '</div>';
    } else {
      const p = dateUTC(ref.slice(0, 8) + '01'), m = p.getUTCMonth(), debut = lundi(iso(p));
      titre = MOIS_N[m].charAt(0).toUpperCase() + MOIS_N[m].slice(1) + ' ' + p.getUTCFullYear();
      const cases = []; let d = debut;
      do { for (let i = 0; i < 7; i++) { cases.push(d); d = ajout(d, 1); } } while (dateUTC(d).getUTCMonth() === m);
      corps = '<div class="ag-mois">' + JOURS.map(j => '<div class="ag-mt">' + j.slice(0, 3) + '</div>').join('') + cases.map(c => {
        const evs = evsDu(c), hors = dateUTC(c).getUTCMonth() !== m;
        return '<div class="ag-case' + (hors ? ' hors' : '') + (c === auj ? ' auj' : '') + '"' + (ed ? ' data-act="evNouveau" data-date="' + c + '" title="Ajouter un événement le ' + esc(fmtJ(c)) + '"' : '') + '><span class="ag-num">' + dateUTC(c).getUTCDate() + '</span>' +
          evs.slice(0, 3).map(pastilleEv).join('') + (evs.length > 3 ? '<small class="ag-plusn">+' + (evs.length - 3) + ' autre(s)</small>' : '') + '</div>';
      }).join('') + '</div>';
    }
    $('page').innerHTML = entete('Planning des intendants', 'Les comptes notifiés voient un rappel sur leur page d\'accueil à partir de 7 jours avant l\'événement.') +
      '<div class="ag-barre"><div class="onglets ag-vues"><button class="' + (mois ? '' : 'on') + '" data-act="ivue" data-v="sem">Hebdomadaire</button><button class="' + (mois ? 'on' : '') + '" data-act="ivue" data-v="mois">Mensuel</button></div>' +
      '<div class="ag-nav"><button class="btn petit" data-act="inav" data-d="-1" aria-label="Précédent">◀</button><b>' + esc(titre) + '</b><button class="btn petit" data-act="inav" data-d="1" aria-label="Suivant">▶</button><button class="btn petit" data-act="inav" data-d="0">Aujourd\'hui</button></div></div>' +
      legendeSecteurs() + corps;
  };
  function ouvrirEvenement(id, date) {
    const e = id ? (S.d.agenda || []).find(x => x.id === id) : null, ed = !!S.d.moi;
    if (!e && !ed) return;
    const notif = e ? e.notifier : [];
    const comptes = S.d.membres.filter(m => m.actif).sort((a, b) => a.nom.localeCompare(b.nom));
    fenetre({
      titre: e ? (ed ? 'Modifier l\'événement' : e.titre) : 'Nouvel événement',
      html: ed ? '<div class="rang">' + entree('ev-t', 'Titre', e ? e.titre : '', 'maxlength="80"') + '</div>' +
        '<div class="champ"><span>Secteur</span><div class="ev-sect" id="ev-s" role="radiogroup">' + SECTEURS.map(x => '<label style="--sc:' + esc(couleurSecteur(x[0])) + '"><input type="radio" name="ev-s" value="' + x[0] + '"' + (secteurEv(e || {})[0] === x[0] ? ' checked' : '') + '><i></i>' + x[2] + ' ' + x[1] + '</label>').join('') + '</div></div>' +
        '<div class="rang">' + entree('ev-d', e && e.recurrence ? 'Première date' : 'Date', e ? e.date : date || S.d.aujourdhui, 'type="date"') + entree('ev-h', 'Heure', e ? e.heure : '', 'type="time"') + '</div>' +
        '<div class="rang">' + choix('ev-r', 'Répéter', [['', 'Une seule fois'], ['hebdo', 'Chaque semaine (même jour)'], ['mensuel', 'Chaque mois (même date)']], e ? e.recurrence || '' : '') +
          '<span id="ev-fin-b"' + (e && e.recurrence ? '' : ' hidden') + '>' + entree('ev-fin', 'Jusqu\'au (facultatif)', e ? e.fin || '' : '', 'type="date"') + '</span></div>' +
        zone('ev-desc', 'Description', e ? e.description : '', 'rows="3" maxlength="1000"') +
        champ('', 'Qui notifier (rappel sur sa page d\'accueil)', '<div class="coches" id="ev-n">' + comptes.map(m => '<label class="' + (notif.indexOf(m.id) >= 0 ? 'on' : '') + '"><input type="checkbox" value="' + esc(m.id) + '"' + (notif.indexOf(m.id) >= 0 ? ' checked' : '') + '> ' + esc(m.nom) + '</label>').join('') + '</div>') +
        (e ? '<p class="aide">Ajouté par ' + esc(e.par) + '.</p>' : '')
        : '<p class="ev-sect-l" style="--sc:' + esc(couleurSecteur(secteurEv(e)[0])) + '"><i></i>' + secteurEv(e)[2] + ' ' + secteurEv(e)[1] + '</p><p><b>' + (e.recurrence ? esc(REPET[e.recurrence]) + ' à partir du ' + esc(fmtJ(e.date)) + (e.fin ? ' jusqu\'au ' + esc(fmtJ(e.fin)) : '') : esc(fmtJ(e.date))) + (e.heure ? ' à ' + esc(e.heure) : '') + '</b></p>' + (e.description ? '<p>' + esc(e.description) + '</p>' : '') + (e.notifier.length ? '<p class="aide">Rappel pour : ' + esc(e.notifier.map(nomCompte).join(', ')) + '</p>' : ''),
      ouvert: () => { if ($('ev-r')) $('ev-r').addEventListener('change', () => { $('ev-fin-b').hidden = !$('ev-r').value; }); if ($('ev-n')) $('ev-n').addEventListener('change', ev => { ev.target.closest('label').classList.toggle('on', ev.target.checked); }); if ($('ev-t') && !e) $('ev-t').focus(); },
      boutons: ed ? [].concat(e ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer « ' + e.titre + ' »' + (e.recurrence ? ' et toutes ses répétitions' : '') + ' ?', f: async () => { maj(await api('supprimerEvenement', { id: e.id })); toast('Événement supprimé.'); } }] : [],
        [{ t: e ? 'Enregistrer' : 'Ajouter', cls: 'or', f: async () => {
          const notifier = Array.from(document.querySelectorAll('#ev-n input:checked')).map(x => x.value);
          const sct = document.querySelector('#ev-s input:checked');
          maj(await api('enregistrerEvenement', { id: e ? e.id : '', secteur: sct ? sct.value : 'intendance', recurrence: val('ev-r'), fin: val('ev-r') ? val('ev-fin') : '', site: location.origin + location.pathname, titre: val('ev-t'), date: val('ev-d'), heure: val('ev-h'), description: val('ev-desc'), notifier }));
          toast(e ? 'Événement modifié.' : 'Événement ajouté' + (S.d.reglages.discord_actif ? ' et annoncé sur Discord.' : '.'));
        } }]) : [{ t: 'Fermer' }]
    });
  }
  function ouvrirNomAppli() {
    fenetre({
      titre: 'Nom de l\'appli',
      html: entree('na-nom', 'Nom affiché en haut de la page', nomAppli(), 'maxlength="60"'),
      ouvert: () => { $('na-nom').focus(); $('na-nom').select(); },
      boutons: [{ t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('enregistrerNomAppli', { nom: val('na-nom') })); toast('Nom modifié.'); } }]
    });
  }

  RENDUS.accueil = () => {
    const m = S.d.moi, g = grade(m.grade), sc = semCour(), auj = S.d.aujourdhui;
    const mesMissions = (S.d.missions || []).filter(x => x.membres.indexOf(m.id) >= 0 && (x.statut === 'prevue' || x.statut === 'en_cours'));
    const chiffres = [];
    if (S.d.tresor && niv('tresor')) {
      const solde = S.d.tresor.reduce((t, x) => t + (x.sens === 'sortie' ? -1 : 1) * num(x.montant), 0);
      const ent = S.d.tresor.filter(x => x.semaine === sc && x.sens === 'entree').reduce((t, x) => t + num(x.montant), 0);
      chiffres.push(['Trésor', fmtS(solde), solde < 0], ['Entrées de la semaine', fmtS(ent)]);
    }
    let retards = 0;
    if (S.d.etablissements && (niv('entreprises') || niv('thaneries'))) S.d.etablissements.forEach(e => { const r = retardsEtab(e); retards += r.taxes.length + r.loyers.length; });
    if (S.d.maisons && niv('maisons')) S.d.maisons.forEach(h => { retards += retardsMaison(h).length; });
    if (S.d.citoyens && niv('citoyennete')) S.d.citoyens.forEach(c => { retards += etatCit(c).retard.length; });
    if (niv('entreprises') || niv('thaneries') || niv('maisons') || niv('citoyennete')) chiffres.push(['Paiements en retard', String(retards), retards > 0]);
    if (niv('missions')) chiffres.push(['Missions en cours', String((S.d.missions || []).filter(x => x.statut === 'en_cours').length)]);
    const imp = (S.d.affaires || []).filter(impayee);
    if (S.d.affaires && niv('justice')) chiffres.push(['Amendes impayées', imp.length ? fmtS(imp.reduce((t, a) => t + a.amende, 0)) : '0', imp.length > 0]);
    if (S.d.detentions && niv('prison')) chiffres.push(['Détenus', String(S.d.detentions.filter(x => x.statut === 'detenu').length)]);
    if (S.d.avis && niv('recherches')) chiffres.push(['Avis de recherche actifs', String(S.d.avis.filter(x => x.statut === 'recherche').length)]);
    const paye = paiement('salaire', m.id, sc);
    const afaire = [];
    if (S.d.moi.admin && S.d.frais) { const n = S.d.frais.filter(f => f.statut === 'attente').length; if (n) afaire.push(['frais', n + ' note(s) de frais à traiter']); }
    if (niv('salaires') >= 2) { const n = S.d.membres.filter(x => x.actif && salarie(x) && !lieAFiche(x.id) && statut(x.statut).paye && !paiement('salaire', x.id, sc) && salaireDe(x) > 0).length + fichesPayees().filter(g => g.statut === 'actif' && num(g.salaire) > 0 && !payeG(g, sc)).length; if (n) afaire.push(['salaires', n + ' salaire(s) à verser cette semaine']); }
    ['entreprises', 'thaneries'].forEach(p => { if (niv(p) >= 2 && S.d.etablissements) { const n = S.d.etablissements.filter(e => e.actif === '1' && !thanerieDe(e) && (e.categorie === 'thanerie') === (p === 'thaneries') && !etatEtab(e, sc).d).length; if (n) afaire.push([p, n + ' ' + (p === 'thaneries' ? 'thanerie(s)' : 'entreprise(s)') + ' sans déclaration cette semaine']); } });
    if (niv('citoyennete') >= 2 && S.d.citoyens) { const n = S.d.citoyens.filter(c => c.actif === '1' && etatCit(c).retard.length).length; if (n) afaire.push(['citoyennete', n + ' citoyen(s) en retard de paiement']); }
    if (niv('citoyennete') >= 2 && S.d.thanCit) { const n = S.d.thanCit.filter(t => rattaches(t.id).length && !recensement(t.id, sc)).length; if (n) afaire.push(['citoyennete', n + ' thanerie(s) pas encore recensée(s) cette semaine (citoyenneté)']); }
    if (niv('prison') >= 2 && S.d.detentions) { const n = S.d.detentions.filter(x => x.statut === 'detenu' && x.sortie_prevue <= auj).length; if (n) afaire.push(['prison', n + ' détenu(s) à libérer']); }
    if (niv('justice') >= 2 && imp.length) afaire.push(['justice', imp.length + ' amende(s) à encaisser']);
    if (niv('missions') >= 2) { const n = (S.d.rapports || []).filter(r => r.statut === 'soumis').length; if (n) afaire.push(['missions', n + ' rapport(s) de mission à valider']); }
    if (niv('armurerie') >= 2 && S.d.prets) { const n = S.d.prets.filter(p => p.etat === 'prete' && ecart(p.sortie, auj) > 14).length; if (n) afaire.push(['armurerie', n + ' prêt(s) d\'équipement de plus de 2 semaines']); }
    // mon planning, mon équipement, mes rapports
    const mesGardes = (S.d.planning || []).filter(p => p.semaine === sc && p.membres.indexOf(m.id) >= 0).sort((a, b) => a.jour - b.jour || Object.keys(CRENEAUX).indexOf(a.creneau) - Object.keys(CRENEAUX).indexOf(b.creneau));
    const mesPrets = (S.d.prets || []).filter(p => p.membre === m.id && p.etat === 'prete');
    const maRetenue = (S.d.prets || []).filter(p => p.membre === m.id && p.retenue > 0 && !p.retenue_paiement).reduce((t, p) => t + p.retenue, 0);
    const aRediger = rapportsAFaire(m.id);
    const ann = annoncesVisibles();
    $('page').innerHTML = entete('Bienvenue, ' + m.nom, 'Nous sommes le ' + esc(fmtJ(auj)) + ', ' + esc(fmtSem(sc))) +
      (ann.length && !retiree('annonces') ? '<section class="carte tableau-aff"><div class="tete"><h3>📢 Tableau d\'affichage</h3>' + (niv('annonces') ? '<button class="btn lien" data-act="aller" data-p="annonces">Toutes les annonces</button>' : '') + '</div>' + ann.slice(0, 4).map(carteAnnonce).join('') + '</section>' : '') +
      blocRappels() +
      (chiffres.length ? '<div class="chiffres">' + chiffres.map(c => '<div class="chiffre' + (c[2] ? ' alerte' : '') + '"><b>' + esc(c[1]) + '</b><small>' + esc(c[0]) + '</small></div>').join('') + '</div>' : '') +
      '<div class="grille">' +
      (!retiree('planning') && (g.garde || mesGardes.length) ? '<div class="carte"><h3>Mes gardes cette semaine</h3>' + (mesGardes.length ? mesGardes.map(p => '<p><b>' + esc(JOURS[p.jour]) + '</b> ' + esc(fmtCourt(ajout(p.semaine, p.jour))) + ' · ' + esc(CRENEAUX[p.creneau]) + ' · ' + esc(p.poste) + '</p>').join('') : vide('Aucune garde prévue pour toi cette semaine.')) + '</div>' : '') +
      (retiree('missions') ? '' : '<div class="carte"><h3>Mes missions</h3>' + (mesMissions.length ? mesMissions.map(x => '<p>' + badge(STATUTS_MISSION[x.statut][0], STATUTS_MISSION[x.statut][1]) + ' <b>' + esc(x.titre) + '</b>' + (x.lieu ? ' <small>· ' + esc(x.lieu) + '</small>' : '') + (x.debut ? ' <small>· ' + esc(fmtJ(x.debut)) + '</small>' : '') + '</p>').join('') : vide('Aucune mission en cours pour toi.')) +
        (aRediger.length ? '<p style="margin-top:10px"><b>Rapports à rédiger</b></p>' + aRediger.map(x => '<p><button class="btn petit or" data-act="rapport" data-m="' + esc(x.id) + '">✍ ' + esc(x.titre) + '</button></p>').join('') : '') + '</div>') +
      carteAchats() +
      (afaire.length ? '<div class="carte"><h3>À faire</h3>' + afaire.map(a => '<p><button class="btn lien" data-act="aller" data-p="' + a[0] + '">' + esc(a[1]) + '</button></p>').join('') + '</div>' : '') +
      '</div>';
  };

  // ---------- Garde ----------
  RENDUS.garde = () => {
    const ed = niv('garde') >= 2;
    const gs = gardes(), q = normal(S.f.garde || ''), fc = S.f.gcat || '', fb = S.f.gbat || '', partis = !!S.f.gpartis;
    const presents = gs.filter(g => g.statut !== 'parti');
    const cat = g => g.statut === 'absent' ? 'absent' : g.thanerie || normal(g.grade) === normal('Garde de Thannerie') ? 'thanerie' : ['recrue', 'candidat'].indexOf(normal(g.grade)) >= 0 ? 'recrues' : (infoGradeG(g.grade) || {}).grade ? 'grades' : 'gardes';
    const nb = k => presents.filter(g => cat(g) === k).length;
    const solde = presents.filter(g => g.statut === 'actif').reduce((t, g) => t + num(g.salaire), 0);
    const puce = (v, t, n) => '<button class="puce' + (fc === v ? ' on' : '') + '" data-act="onglet" data-k="gcat" data-v="' + v + '">' + t + ' <b>' + n + '</b></button>';
    // ----- pyramide -----
    const A = arbreGarde(partis ? gs : presents);
    const filtre = !!(q || fc || fb);
    const trouve = g => (!fc || cat(g) === fc) && (!fb || g.bataillon === fb) && (!q || normal([g.nom, g.grade, g.bataillon, g.fonction, nomThanerie(g.thanerie), g.note].join(' ')).indexOf(q) >= 0);
    const garde = new Set();   // nœuds affichés quand un filtre est actif : ceux qui correspondent et toute leur chaîne de commandement
    if (filtre) A.liste.filter(trouve).forEach(g => { for (let x = g; x && !garde.has(x.id); x = A.parent.get(x.id)) garde.add(x.id); });
    const etage = S.f.getage || '', rMax = etage ? rangG(etage) : 999;
    const plie = S.f.gplie || (S.f.gplie = {});
    const visible = g => (!filtre || garde.has(g.id)) && (rangG(g.grade) <= rMax || (filtre && trouve(g) && q));
    const total = g => (A.enfants.get(g.id) || []).reduce((t, e) => t + 1 + total(e), 0);
    const annexe = g => !!(infoGradeG(g.grade) || {}).annexe;
    const noeud = g => {
      const enf = (A.enfants.get(g.id) || []).filter(visible), caches = total(g) - (filtre ? 0 : enf.reduce((t, e) => t + 1 + total(e), 0));
      const ouvert = filtre || !plie[g.id];
      const chaine = enf.filter(e => !annexe(e)), ann = enf.filter(annexe);
      const feuille = e => !(A.enfants.get(e.id) || []).some(visible);
      const feuilles = chaine.length > 4 && chaine.every(feuille);
      const pile = l => '<div class="py-pile" style="--cols:' + (l.length > 12 ? 4 : l.length > 6 ? 3 : l.length > 2 ? 2 : 1) + '">' + l.map(e => vignette(e, filtre && trouve(e))).join('') + '</div>';
      const annF = ann.filter(feuille), annN = ann.filter(e => !feuille(e));
      const nT = total(g);
      return '<li' + (annexe(g) ? ' class="py-an"' : '') + '><div class="py-n">' + vignette(g, filtre && trouve(g)) +
        (nT && !filtre ? '<button class="py-pli" data-act="gpli" data-id="' + esc(g.id) + '" aria-expanded="' + ouvert + '" title="' + (ouvert ? 'Replier' : 'Déplier') + ' (' + nT + ' sous ses ordres)">' + (ouvert ? '−' : '+') + ' ' + nT + '</button>' : '') +
        (ouvert && !nT ? '' : ouvert && caches > 0 && !filtre ? '<small class="py-cache">+' + caches + ' plus bas</small>' : '') + '</div>' +
        (ouvert && ann.length ? '<div class="py-annexe"><span>Branche annexe</span>' + annN.map(e => '<ul class="py-ul-an">' + noeud(e) + '</ul>').join('') + (annF.length ? pile(annF) : '') + '</div>' : '') +
        (ouvert && chaine.length ? (feuilles ? '<ul class="py-feuilles"><li>' + pile(chaine) + '</li></ul>' : '<ul>' + chaine.map(noeud).join('') + '</ul>') : '') + '</li>';
    };
    const racines = A.racines.filter(visible);
    const niveaux = [...new Set(gradesG().map(x => x.nom))];
    $('page').innerHTML = entete('Garde de Faillaise', 'La chaîne de commandement : chacun sous son supérieur direct. Cliquez sur un nom pour voir sa fiche' + (ed ? ' ; glissez une carte sur un autre chef pour l\'y rattacher.' : '.'),
      '<button class="btn" data-act="pyrPdf" title="Télécharge la chaîne de commandement telle qu\'affichée (filtres et branches repliées compris)">📄 Exporter en PDF</button>' +
      (ed ? '<button class="btn" data-act="orgaModif" title="Grades de la garde, bataillons…">⚙ Grades et bataillons</button>' : '') +
      '<input class="recherche" data-f="garde" placeholder="Chercher un garde…" value="' + esc(S.f.garde || '') + '"><label class="case" style="margin:0"><input type="checkbox" data-act="tog" data-k="gpartis"' + (partis ? ' checked' : '') + '> Partis</label>' +
      (ed ? '<button class="btn or" data-act="ficheGarde">+ Inscrire un garde</button>' : '')) +
      '<div class="chiffres">' + [[presents.length, 'membres de la garde'], [nb('gardes'), 'gardes confirmés'], [nb('grades'), 'gradés'], [presents.filter(g => normal(g.grade) === 'recrue' && g.statut !== 'absent').length, 'recrue(s)'], [presents.filter(g => normal(g.grade) === 'candidat' && g.statut !== 'absent').length, 'candidat(s)'], [nb('thanerie'), 'gardes de thanerie'], [nb('absent'), 'absent(s)'], [fmtS(solde), 'de solde par semaine']]
        .map(c => '<div class="chiffre"><b>' + esc(c[0]) + '</b><small>' + c[1] + '</small></div>').join('') + '</div>' +
      '<div class="barre-cit"><div class="puces">' + puce('', 'Tous', presents.length) + puce('grades', 'Gradés', nb('grades')) + puce('gardes', 'Gardes', nb('gardes')) + puce('recrues', 'Recrues et candidats', nb('recrues')) + puce('thanerie', 'Thaneries', nb('thanerie')) + puce('absent', 'Absents', nb('absent')) + '</div>' +
        '<div class="filtres-civ"><select class="mini" data-f="gbat" aria-label="Bataillon"><option value="">Tous les bataillons</option>' + bataillons().map(b => '<option value="' + esc(b) + '"' + (fb === b ? ' selected' : '') + '>' + esc(b) + ' (' + presents.filter(g => g.bataillon === b).length + ')</option>').join('') + '</select></div></div>' +
      '<div class="py-outils"><label>Afficher jusqu\'au grade <select class="mini" data-f="getage"><option value="">Tous les étages</option>' + niveaux.map(n => '<option value="' + esc(n) + '"' + (etage === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>' +
        '<button class="btn petit" data-act="gpliTout" data-v="1">Tout replier</button><button class="btn petit" data-act="gpliTout" data-v="0">Tout déplier</button>' +
        (filtre ? '<span class="py-info">Filtre actif : les supérieurs des gardes trouvés restent affichés en grisé.</span>' : '') + '</div>' +
      (!racines.length ? vide(gs.length ? 'Personne dans ce filtre.' : 'Aucun garde inscrit.') :
        '<div class="pyramide' + (filtre ? ' filtre' : '') + '"><ul class="py-racine">' + racines.map(noeud).join('') + '</ul></div>');
  };
  /** Chaîne de commandement : le supérieur choisi sur la fiche, sinon le plus proche grade au-dessus (même thanerie, puis même bataillon). */
  // ---------- Contraventions ----------
  // Amende donnée par la garde à un citoyen (sa carte) ou à un étranger : motif, montant (entre au coffre une fois payée),
  // le garde qui a verbalisé et ceux qui étaient présents.
  const contraventions = () => S.d.contraventions || [];
  const contrasDe = idCit => contraventions().filter(x => x.citoyen === idCit);
  const maFiche = () => gardes().find(g => g.compte === S.d.moi.id && g.statut !== 'parti');
  const DELAI_SAISIE = 2;   // jours pour venir payer et récupérer les objets saisis (même valeur que le serveur)
  const enGarde = x => x.saisie_etat === 'gardee' && !x.payee;
  const delaiPasse = x => enGarde(x) && x.echeance && x.echeance < S.d.aujourdhui;
  const aEncaisser = x => !x.payee && x.saisie_etat !== 'confisquee';
  const listeObjets = x => x.saisie.map(o => esc(o.nom) + (o.valeur ? ' <small>(≈ ' + esc(fmtS(o.valeur)) + ')</small>' : '')).join(', ');
  const etatContra = x => x.payee ? '<span class="etat ok">✓ Au coffre</span>' + (x.saisie_etat === 'rendue' ? '<br><small class="aide">objets rendus</small>' : '')
    : x.saisie_etat === 'confisquee' ? '<span class="etat">🔒 Objets confisqués</span><br><small class="aide">amende non payée</small>'
    : delaiPasse(x) ? '<span class="etat retard">⏰ Délai dépassé</span><br><small class="aide">depuis le ' + esc(fmtJ(x.echeance)) + '</small>'
    : enGarde(x) ? '<span class="etat du">🔒 Objets saisis</span><br><small class="aide">à récupérer avant le ' + esc(fmtJ(x.echeance)) + ' inclus</small>'
    : '<span class="etat du">À encaisser</span>';
  RENDUS.contraventions = () => {
    const ed = niv('contraventions') >= 2, l = contraventions(), q = normal(S.f.cv || ''), fc = S.f.cvf || '';
    const sc = semCour(), cetteSem = l.filter(x => lundi(x.date) === sc);
    const nb = { '': l.length, impayees: l.filter(aEncaisser).length, saisies: l.filter(enGarde).length, citoyens: l.filter(x => x.citoyen).length, etrangers: l.filter(x => !x.citoyen).length };
    const garde = x => fc === 'impayees' ? aEncaisser(x) : fc === 'saisies' ? enGarde(x) : fc === 'citoyens' ? !!x.citoyen : fc === 'etrangers' ? !x.citoyen : true;
    const trouve = x => !q || normal([x.nom, x.motif, x.auteur_nom].concat(x.participants.map(p => p.nom), x.saisie.map(o => o.nom)).join(' ')).indexOf(q) >= 0;
    const vus = l.filter(x => garde(x) && trouve(x));
    const puce = (v, t) => '<button class="puce' + (fc === v ? ' on' : '') + '" data-act="onglet" data-k="cvf" data-v="' + v + '">' + t + ' <b>' + nb[v] + '</b></button>';
    const qui = x => x.citoyen ? '<b>' + esc(x.nom) + '</b><br><small class="aide">🪪 carte citoyen</small>' : '<b>' + esc(x.nom) + '</b><br><small class="aide">🧳 étranger</small>';
    const ligne = x => '<tr><td>' + esc(fmtJ(x.date)) + '</td><td>' + qui(x) + '</td><td class="cv-motif">' + esc(x.motif) + (x.saisie.length && x.saisie_etat ? '<br><small class="aide">🔒 Saisi : ' + listeObjets(x) + '</small>' : '') + '</td><td class="num"><b>' + esc(fmtS(x.montant)) + '</b></td>' +
      '<td>' + esc(x.auteur_nom) + (x.participants.length ? '<br><small class="aide">avec ' + esc(x.participants.map(p => p.nom).join(', ')) + '</small>' : '') + '</td>' +
      '<td>' + etatContra(x) + '</td><td class="act">' +
      (ed && aEncaisser(x) ? '<button class="btn petit or" data-act="cvPayer" data-id="' + esc(x.id) + '" title="Le montant entre au coffre' + (enGarde(x) ? ' et les objets saisis sont rendus' : '') + '">' + (enGarde(x) ? 'Payée · rendre' : 'Encaisser') + '</button>' : '') +
      (ed && delaiPasse(x) ? '<button class="btn petit danger" data-act="cvConfisquer" data-id="' + esc(x.id) + '" title="La Châtellerie garde les objets, l\'amende est close">Confisquer</button>' : '') +
      (ed ? '<button class="btn petit" data-act="cvModif" data-id="' + esc(x.id) + '" title="Modifier">✎</button><button class="btn petit danger" data-act="cvSuppr" data-id="' + esc(x.id) + '" title="Supprimer">✕</button>' : '') + '</td></tr>';
    $('page').innerHTML = entete('Contraventions', 'Les amendes données par la garde. Une amende payée entre au coffre (livre de comptes, catégorie « Amendes »).',
      '<input class="recherche" data-f="cv" placeholder="Chercher un nom, un motif, un garde…" value="' + esc(S.f.cv || '') + '">' +
      (ed ? '<button class="btn or" data-act="cvNouv">+ Nouvelle contravention</button>' : '')) +
      '<div class="chiffres"><div class="chiffre"><b>' + cetteSem.length + '</b><small>contravention(s) cette semaine</small></div>' +
      '<div class="chiffre"><b>' + esc(fmtS(cetteSem.filter(x => x.payee).reduce((t, x) => t + x.montant, 0))) + '</b><small>entrés au coffre cette semaine</small></div>' +
      '<div class="chiffre' + (nb.impayees ? ' alerte' : '') + '"><b>' + esc(fmtS(l.filter(aEncaisser).reduce((t, x) => t + x.montant, 0))) + '</b><small>reste à encaisser (' + nb.impayees + ')</small></div>' +
      '<div class="chiffre' + (l.some(delaiPasse) ? ' alerte' : '') + '"><b>' + nb.saisies + '</b><small>amende(s) avec objets en garde' + (l.some(delaiPasse) ? ' · ' + l.filter(delaiPasse).length + ' délai dépassé' : '') + '</small></div></div>' +
      '<div class="puces">' + puce('', 'Toutes') + puce('impayees', 'À encaisser') + puce('saisies', 'Objets en garde') + puce('citoyens', 'Citoyens') + puce('etrangers', 'Étrangers') + '</div>' +
      (vus.length ? tableau([['Date'], ['Contrevenant'], ['Motif'], ['Montant', 'num'], ['Verbalisé par'], ['État'], ['', 'act']], vus.map(ligne))
        : vide(l.length ? 'Aucune contravention dans ce filtre.' : 'Aucune contravention pour l\'instant.'));
  };
  function ouvrirContravention(id) {
    const x = id ? contraventions().find(c => c.id === id) : null;
    const cits = (S.d.citoyens || []).slice().sort((a, b) => (b.actif === '1') - (a.actif === '1') || a.nom.localeCompare(b.nom, 'fr'));
    const gs = gardes().filter(g => g.statut !== 'parti' || (x && (x.auteur === g.id || x.participants.some(p => p.id === g.id)))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const moi = maFiche(), auteur = x ? x.auteur : moi ? moi.id : '';
    const avec = new Set(x ? x.participants.map(p => p.id) : []);
    const etranger = x ? !x.citoyen : false;
    const regle = !x ? 'paye' : x.payee ? 'paye' : x.saisie_etat === 'gardee' ? 'saisie' : 'plustard';
    fenetre({ titre: x ? 'Modifier la contravention' : 'Nouvelle contravention', large: true, html:
      '<div class="cv-qui"><label class="case"><input type="radio" name="cv-type" value="cit"' + (etranger ? '' : ' checked') + '> 🪪 Un citoyen (sa carte)</label><label class="case"><input type="radio" name="cv-type" value="etr"' + (etranger ? ' checked' : '') + '> 🧳 Un étranger</label></div>' +
      '<div id="cv-p-cit"' + (etranger ? ' hidden' : '') + '>' + champ('', 'Carte citoyen', '<input id="cv-cit" list="cv-cits" maxlength="60" autocomplete="off" value="' + esc(x && x.citoyen ? x.nom : '') + '" placeholder="Taper le nom du citoyen…"><datalist id="cv-cits">' +
        cits.map(c => '<option value="' + esc(c.nom) + '">' + esc([c.actif === '1' ? '' : c.banni === '1' ? 'banni' : 'carte radiée', c.fonction].filter(Boolean).join(' · ')) + '</option>').join('') + '</datalist>') + '<small class="aide" id="cv-cit-info"></small></div>' +
      '<div id="cv-p-etr"' + (etranger ? '' : ' hidden') + '>' + entree('cv-nom', 'Nom de l\'étranger (si connu)', x && !x.citoyen ? x.nom : '', 'maxlength="60" placeholder="Ex. : Khajiit de la caravane, inconnu…"') + '</div>' +
      zone('cv-motif', 'Ce qui justifie l\'amende', x && x.motif, 'maxlength="500" rows="3" placeholder="Ex. : ivresse et tapage devant La Jument Pie, refus d\'obtempérer"') +
      '<div class="rang">' + entree('cv-mt', 'Montant (septimes)', x ? x.montant : '', 'type="number" min="1" step="1"') + entree('cv-dt', 'Date', x ? x.date : S.d.aujourdhui, 'type="date" max="' + S.d.aujourdhui + '"') +
        choix('cv-auteur', 'Verbalisé par', [['', '— choisir le garde —']].concat(gs.map(g => [g.id, g.nom + (g.grade ? ' · ' + g.grade : '')])), auteur) + '</div>' +
      champ('', 'Gardes présents', '<input id="cv-gf" class="recherche" placeholder="Filtrer les gardes…" autocomplete="off"><div class="cv-gardes" id="cv-gardes">' +
        gs.map(g => '<label class="case" data-n="' + esc(normal(g.nom + ' ' + (g.grade || ''))) + '"><input type="checkbox" value="' + esc(g.id) + '"' + (avec.has(g.id) ? ' checked' : '') + '><span>' + esc(g.nom) + (g.grade ? '<small class="aide">' + esc(g.grade) + '</small>' : '') + '</span></label>').join('') + '</div>') +
      (x && x.saisie_etat === 'confisquee' ? '<p class="aide">🔒 Objets confisqués le ' + esc(fmtJ(String(x.saisie_le).slice(0, 10))) + ' : ' + listeObjets(x) + '. L\'amende est close.</p>' :
      champ('', 'Règlement', '<div class="cv-regle">' + [['paye', '✓ Payée maintenant (entre au coffre)'], ['plustard', '⏳ Paiera plus tard'], ['saisie', '🔒 Ne peut pas payer : objets saisis']]
        .map(o => '<label class="case"><input type="radio" name="cv-regle" value="' + o[0] + '"' + (o[0] === regle ? ' checked' : '') + '> ' + o[1] + '</label>').join('') + '</div>') +
      '<div id="cv-p-saisie"' + (regle === 'saisie' ? '' : ' hidden') + '><p class="aide">Les 2 objets de plus grande valeur que possède la personne. Elle a ' + DELAI_SAISIE + ' jours pour payer l\'amende et les récupérer.</p>' +
        [0, 1].map(i => { const o = (x && x.saisie[i]) || {}; return '<div class="rang">' + entree('cv-obj' + i, 'Objet ' + (i + 1), o.nom || '', 'maxlength="80" placeholder="' + (i ? 'Ex. : amulette de Mara' : 'Ex. : épée d\'ébonite') + '"') + entree('cv-val' + i, 'Valeur estimée (facultatif)', o.valeur || '', 'type="number" min="0" step="1"') + '</div>'; }).join('') +
        entree('cv-ech', 'À récupérer au plus tard le', x && x.echeance ? x.echeance : ajout(x ? x.date : S.d.aujourdhui, DELAI_SAISIE), 'type="date"') + '</div>' +
      (x && x.payee ? '<p class="aide">Repasser en « Paiera plus tard » retire le montant du coffre.</p>' : '')),
      ouvert: () => {
        const majType = () => { const e = document.querySelector('input[name=cv-type]:checked').value === 'etr'; $('cv-p-cit').hidden = e; $('cv-p-etr').hidden = !e; };
        document.querySelectorAll('input[name=cv-type]').forEach(r => r.addEventListener('change', majType));
        const info = () => { const n = normal(val('cv-cit')), c = n && cits.find(k => normal(k.nom) === n), k = c ? contrasDe(c.id).filter(v => !x || v.id !== x.id) : [];
          $('cv-cit-info').textContent = !n ? '' : !c ? 'Aucune carte à ce nom : choisissez dans la liste, ou passez en « étranger ».' : (c.actif === '1' ? '' : c.banni === '1' ? '⛔ banni · ' : 'carte radiée · ') + (k.length ? k.length + ' contravention(s) déjà enregistrée(s)' : 'aucune contravention avant'); };
        $('cv-cit').addEventListener('input', info); info();
        $('cv-gf').addEventListener('input', () => { const q = normal(val('cv-gf')); $('cv-gardes').querySelectorAll('label').forEach(l => { l.hidden = !!q && l.dataset.n.indexOf(q) < 0; }); });
        const desactiver = () => { const a = val('cv-auteur'); $('cv-gardes').querySelectorAll('input').forEach(i => { const lui = i.value === a; i.disabled = lui; if (lui) i.checked = false; }); };
        $('cv-auteur').addEventListener('change', desactiver); desactiver();
        document.querySelectorAll('input[name=cv-regle]').forEach(r => r.addEventListener('change', () => { $('cv-p-saisie').hidden = document.querySelector('input[name=cv-regle]:checked').value !== 'saisie'; }));
        if ($('cv-ech')) $('cv-dt').addEventListener('change', () => { if (!x || !x.echeance) $('cv-ech').value = ajout(val('cv-dt') || S.d.aujourdhui, DELAI_SAISIE); });
      },
      boutons: [{ t: 'Annuler' }, { t: x ? 'Enregistrer' : 'Enregistrer la contravention', cls: 'or', f: async () => {
        const etr = document.querySelector('input[name=cv-type]:checked').value === 'etr';
        let citoyen = '';
        if (!etr) {
          const n = normal(val('cv-cit')); if (!n) throw new Error('Choisissez la carte du citoyen (ou « étranger »).');
          const c = cits.find(k => normal(k.nom) === n); if (!c) throw new Error('Aucune carte citoyen à ce nom : choisissez dans la liste.');
          citoyen = c.id;
        }
        const r = document.querySelector('input[name=cv-regle]:checked'), mode = r ? r.value : (x && x.payee ? 'paye' : 'plustard');
        const payee = mode === 'paye';
        const saisie = mode === 'saisie' ? [0, 1].map(i => ({ nom: val('cv-obj' + i).trim(), valeur: val('cv-val' + i) })).filter(o => o.nom) : [];
        if (mode === 'saisie' && !saisie.length) throw new Error('Indiquez au moins un objet saisi.');
        maj(await api('enregistrerContravention', { saisie, echeance: mode === 'saisie' ? val('cv-ech') : '', id: x ? x.id : '', citoyen, nom: etr ? val('cv-nom') : '', motif: val('cv-motif'), montant: val('cv-mt'), date: val('cv-dt'), auteur: val('cv-auteur'),
          participants: Array.from($('cv-gardes').querySelectorAll('input:checked')).map(i => i.value), payee, retirerCoffre: true }));
        toast(x ? 'Contravention modifiée.' : 'Contravention enregistrée' + (payee ? ' : ' + fmtS(Number(val('cv-mt'))) + ' au coffre.' : mode === 'saisie' ? ' : objets en garde jusqu\'au ' + fmtJ(val('cv-ech')) + '.' : '.'));
      } }] });
  }

  function arbreGarde(liste) {
    const par = new Map(liste.map(g => [g.id, g])), parent = new Map(), enfants = new Map();
    const ann = g => !!(infoGradeG(g.grade) || {}).annexe;
    const auto = g => {
      const r = rangG(g.grade);
      // un grade annexe se range sous un gradé (ou sous un supérieur de sa thanerie), un grade normal jamais sous un annexe
      const gr = x => !!(infoGradeG(x.grade) || {}).grade;
      const cands = liste.filter(x => x !== g && rangG(x.grade) < r && x.statut !== 'parti' && (ann(g) ? gr(x) || (g.thanerie && x.thanerie === g.thanerie) : !ann(x)));
      if (!cands.length) return null;
      const score = x => (g.thanerie ? (x.thanerie === g.thanerie ? 0 : 4) : (x.thanerie ? 4 : 0)) + (g.bataillon && x.bataillon === g.bataillon ? 0 : g.bataillon && x.bataillon ? 2 : 1);
      return cands.sort((a, b) => score(a) - score(b) || rangG(b.grade) - rangG(a.grade) || (a.statut === 'actif' ? 0 : 1) - (b.statut === 'actif' ? 0 : 1) || a.nom.localeCompare(b.nom, 'fr'))[0];
    };
    liste.forEach(g => { const p = g.superieur && par.get(g.superieur); parent.set(g.id, p && p !== g ? p : auto(g)); });
    // une boucle (fiches incohérentes) est coupée : le garde le plus haut gradé devient une tête
    liste.forEach(g => { const vus = new Set(); for (let x = g; x; x = parent.get(x.id)) { if (vus.has(x.id)) { parent.set(x.id, null); break; } vus.add(x.id); } });
    liste.forEach(g => { const p = parent.get(g.id); if (p) { if (!enfants.has(p.id)) enfants.set(p.id, []); enfants.get(p.id).push(g); } });
    enfants.forEach(l => l.sort(triGardes));
    return { liste, parent, enfants, racines: liste.filter(g => !parent.get(g.id)).sort(triGardes) };
  }
  /** Petite carte d'un garde dans la pyramide. */
  function vignette(g, trouve) {
    const c = couleurGarde(g), ch = Math.min(4, Math.max(0, Number((infoGradeG(g.grade) || {}).chevrons) || 0));
    return '<button class="py-v' + (g.statut !== 'actif' ? ' repos' : '') + (trouve ? ' trouve' : '') + '" data-act="detailGarde" data-id="' + esc(g.id) + '"' + (niv('garde') >= 2 ? ' draggable="true"' : '') + ' style="--gc:' + esc(c) + '" title="' + esc(g.nom + ' — ' + g.grade + (g.bataillon ? ', ' + g.bataillon : '')) + '">' +
      '<svg class="py-ecu" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2 3 8v13c0 12 8 20 17 23 9-3 17-11 17-23V8z" fill="' + esc(c) + '" stroke="rgba(0,0,0,.45)" stroke-width="1.5"/>' +
      [0, 1, 2, 3].slice(0, ch).map(i => '<path d="M9 ' + (16 + i * 6) + ' 20 ' + (10 + i * 6) + ' 31 ' + (16 + i * 6) + '" fill="none" stroke="rgba(255,245,220,.85)" stroke-width="2.6" stroke-linejoin="round"/>').join('') + '</svg>' +
      '<span class="py-t"><b>' + esc(g.nom) + '</b><small>' + esc(g.grade) + (g.bataillon ? ' · ' + esc(g.bataillon) : '') + (g.thanerie ? ' · 🌾' : '') + '</small></span>' +
      (g.statut === 'absent' ? '<em class="py-abs" title="Absent">abs.</em>' : g.statut === 'parti' ? '<em class="py-abs" title="Parti">parti</em>' : '') + '</button>';
  }
  /** Transfert des hommes d'un chef (tous ou une partie) vers un autre chef. */
  function ouvrirTransfert(id) {
    const g = gardes().find(x => x.id === id); if (!g) return;
    const A = arbreGarde(gardes()), hommes = A.enfants.get(g.id) || [], exclus = sousOrdres(g);
    const chefs = gardes().filter(x => x !== g && x.statut !== 'parti' && !exclus.has(x.id)).sort(triGardes);
    fenetre({ titre: '⇄ Transférer les hommes de ' + g.nom,
      html: champ('', 'Hommes à transférer', '<div class="coches" id="tr-h">' + hommes.map(h => '<label class="on"><input type="checkbox" value="' + esc(h.id) + '" checked> ' + esc(h.nom) + ' <small style="color:var(--doux)">' + esc(h.grade) + '</small></label>').join('') + '</div>') +
        choix('tr-chef', 'Nouveau chef', [['', '— Choisir —']].concat(chefs.map(x => [x.id, x.nom + ' — ' + x.grade + (x.bataillon ? ', ' + x.bataillon : '')]), [['auto', 'Rattachement automatique']]), '') +
        '<p class="aide">Les hommes transférés gardent leurs propres subordonnés.</p>',
      ouvert: () => $('tr-h').addEventListener('change', ev => { ev.target.closest('label').classList.toggle('on', ev.target.checked); }),
      boutons: [{ t: 'Annuler' }, { t: 'Transférer', cls: 'or', f: async () => {
        const ids = Array.from(document.querySelectorAll('#tr-h input:checked')).map(x => x.value), chef = val('tr-chef');
        if (!ids.length) throw new Error('Cochez au moins un homme.');
        if (!chef) throw new Error('Choisissez le nouveau chef.');
        maj(await api('muterGardes', { ids, superieur: chef === 'auto' ? '' : chef }));
        toast(ids.length + ' homme(s) transféré(s).');
      } }] });
  }
  /** Fiche détaillée d'un garde (lecture), avec ses supérieurs et ses hommes. */
  function ouvrirDetailGarde(id) {
    const g = gardes().find(x => x.id === id); if (!g) return;
    const ed = niv('garde') >= 2, A = arbreGarde(gardes()), cpt = g.compte ? membre(g.compte) : null, c = couleurGarde(g);
    const chaine = []; for (let x = A.parent.get(g.id); x; x = A.parent.get(x.id)) chaine.unshift(x);
    const hommes = A.enfants.get(g.id) || [];
    const lien = x => '<button class="btn lien" data-act="detailGarde" data-id="' + esc(x.id) + '">' + esc(x.nom) + '</button> <small style="color:var(--doux)">' + esc(x.grade) + '</small>';
    const ligne = (t, v) => v ? '<div class="dg-l"><span>' + t + '</span><div>' + v + '</div></div>' : '';
    fenetre({ titre: g.nom, html:
      '<div class="dg-tete">' + badge(g.grade, c) + (g.bataillon ? ' <span class="g-bat">' + esc(g.bataillon) + '</span>' : '') + (g.serment === '1' ? ' <span class="g-serment" title="A prêté serment">⚔ Serment prêté</span>' : '') + (g.statut !== 'actif' ? ' <span class="g-abs">' + (g.statut === 'absent' ? 'Absent' : 'Parti') + '</span>' : '') + '</div>' +
      '<div class="dg">' +
      ligne('Supérieur direct', chaine.length ? lien(chaine[chaine.length - 1]) + (g.superieur ? '' : ' <small class="dg-auto">(automatique)</small>') : '<i>Au sommet</i>') +
      ligne('Chaîne de commandement', chaine.length > 1 ? chaine.map(x => esc(x.nom)).join(' › ') + ' › <b>' + esc(g.nom) + '</b>' : '') +
      ligne('Sous ses ordres', hommes.length ? '<div class="dg-hommes">' + hommes.map(lien).join('<br>') + '</div>' : '') +
      ligne('Fonction', esc(g.fonction || '')) +
      ligne('Thanerie', g.thanerie ? '🌾 ' + esc(nomThanerie(g.thanerie)) : '') +
      ligne('Incorporation', g.incorporation ? esc(fmtJ(g.incorporation)) : '') +
      ligne('Solde', '<b>' + esc(fmtS(g.salaire)) + '</b> / semaine') +
      ligne('Compte', cpt ? '🔗 ' + esc(cpt.nom) : '') +
      ligne('Note', g.note ? '<span style="white-space:pre-line">' + esc(g.note) + '</span>' : '') +
      (g.modifie_par ? '<p class="aide">Fiche modifiée par ' + esc(g.modifie_par) + (g.modifie_le ? ' le ' + esc(String(g.modifie_le).slice(0, 10).split('-').reverse().join('/')) : '') + '.</p>' : '') + '</div>',
      ouvert: () => { $('mg-corps').onclick = ev => { const b = ev.target.closest('[data-act="detailGarde"]'); if (b) ouvrirDetailGarde(b.dataset.id); }; },
      boutons: (ed && cpt ? [{ t: '⚙ Compte', cls: 'gauche', f: async () => { setTimeout(() => ouvrirMembre(cpt.id), 0); } }] : []).concat(ed && hommes.length ? [{ t: '⇄ Transférer ses hommes', cls: 'gauche', f: async () => { setTimeout(() => ouvrirTransfert(g.id), 0); } }] : [],[{ t: 'Fermer' }], ed ? [{ t: '✎ Modifier la fiche', cls: 'or', f: async () => { setTimeout(() => ouvrirFicheGarde(g.id), 0); } }] : []) });
  }
  const orga = () => S.d.organigramme || { general: 'Général', branche: 'Garde de la Brèche', bataillons: [], unites: [] };
  /** Bataillons proposés : ceux de l'organigramme, plus ceux encore portés par des fiches. */
  const bataillons = () => [...new Set(orga().bataillons.concat(gardes().map(g => g.bataillon).filter(Boolean)))];
  /** Grades de la garde (réglés dans l'organigramme), du plus haut au plus bas. */
  const gradesG = () => orga().grades || [];
  const infoGradeG = nom => gradesG().find(x => normal(x.nom) === normal(nom));
  const rangG = nom => { const i = gradesG().findIndex(x => normal(x.nom) === normal(nom)); return i < 0 ? 999 : i; };
  const gardes = () => S.d.gardes || [];
  const nomThanerie = id => ((S.d.etablissements || []).find(e => e.id === id) || {}).nom || '';
  const couleurGarde = g => { const i = infoGradeG(g.grade), x = S.d.grades.find(y => normal(y.nom) === normal(g.grade)); return i ? i.couleur : x ? x.couleur : '#7f8c8d'; };
  const triGardes = (a, b) => (a.statut === 'actif' ? 0 : 1) - (b.statut === 'actif' ? 0 : 1) || rangG(a.grade) - rangG(b.grade) || a.nom.localeCompare(b.nom, 'fr');
  function carteGarde(g, ed) {
    const c = couleurGarde(g), ch = Math.min(4, Math.max(0, Number((infoGradeG(g.grade) || {}).chevrons) || 0)), cpt = g.compte ? membre(g.compte) : null;
    return '<article class="soldat g-fiche' + (g.statut !== 'actif' ? ' repos' : '') + '"><svg class="ecu" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2 3 8v13c0 12 8 20 17 23 9-3 17-11 17-23V8z" fill="' + esc(c) + '" stroke="rgba(0,0,0,.45)" stroke-width="1.5"/>' +
      [0, 1, 2, 3].slice(0, ch).map(i => '<path d="M9 ' + (16 + i * 6) + ' 20 ' + (10 + i * 6) + ' 31 ' + (16 + i * 6) + '" fill="none" stroke="rgba(255,245,220,.85)" stroke-width="2.6" stroke-linejoin="round"/>').join('') + '</svg>' +
      '<div class="fiche-s"><h3>' + esc(g.nom) + (g.serment === '1' ? ' <span class="g-serment" title="A prêté serment">⚔</span>' : '') + '</h3>' +
      '<div>' + badge(g.grade, c) + (g.bataillon ? ' <span class="g-bat">' + esc(g.bataillon) + '</span>' : '') + (g.statut === 'absent' ? ' <span class="g-abs">Absent</span>' : g.statut === 'parti' ? ' <span class="g-abs">Parti</span>' : '') + '</div>' +
      '<p class="meta">' + [g.fonction ? esc(g.fonction) : '', g.thanerie ? '🌾 ' + esc(nomThanerie(g.thanerie)) : '', g.incorporation ? 'Incorporé le ' + esc(fmtJ(g.incorporation)) : ''].filter(Boolean).join(' · ') + '</p>' +
      '<p class="meta">Solde : <b>' + esc(fmtS(g.salaire)) + '</b> / sem.' + (cpt ? ' · <span class="g-compte" title="Compte associé">🔗 ' + esc(cpt.nom) + '</span>' : '') + '</p>' +
      (g.note ? '<p class="meta g-note">' + esc(g.note) + '</p>' : '') +
      (ed ? '<div class="g-act"><button class="btn petit" data-act="ficheGarde" data-id="' + esc(g.id) + '">✎ Fiche</button>' + (cpt && gerable(cpt.grade) ? '<button class="btn petit" data-act="membre" data-id="' + esc(cpt.id) + '" title="Grade, statut et prime du compte">⚙ Compte</button>' : '') + '</div>' : '') + '</div></article>';
  }
  /** Ids de tous les gardes sous les ordres de g (directement ou non), pour éviter les boucles. */
  const sousOrdres = g => { const r = new Set(); if (!g) return r; const A = arbreGarde(gardes()), pile = [g]; while (pile.length) (A.enfants.get(pile.pop().id) || []).forEach(e => { if (!r.has(e.id)) { r.add(e.id); pile.push(e); } }); return r; };
  function ouvrirFicheGarde(id) {
    const g = id ? gardes().find(x => x.id === id) : null;
    const thans = (S.d.etablissements || []).filter(e => e.categorie === 'thanerie' && e.actif === '1');
    const pris = gardes().filter(x => x !== g && x.compte).map(x => x.compte);
    const grades = [...new Set(gradesG().map(x => x.nom).concat(gardes().map(x => x.grade).filter(Boolean)))];
    fenetre({ titre: g ? g.nom : 'Inscrire un garde', large: true, html:
      '<div class="rang">' + entree('gf-nom', 'Nom', g && g.nom, 'maxlength="60"') + champ('', 'Grade', '<input id="gf-grade" list="gf-grades" maxlength="40" value="' + esc(g ? g.grade : 'Candidat') + '"><datalist id="gf-grades">' + grades.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>') + '</div>' +
      '<div class="rang">' + choix('gf-bat', 'Bataillon', [['', '—']].concat(orga().bataillons.concat(g && g.bataillon && orga().bataillons.indexOf(g.bataillon) < 0 ? [g.bataillon] : []).map(b => [b, b])), g ? g.bataillon : '') + choix('gf-than', 'Rattachement', [['', 'Garde de la Brèche (Châtellerie)']].concat(thans.map(e => [e.id, e.nom])), g ? g.thanerie : '') + '</div>' +
      '<div class="rang">' + entree('gf-fonc', 'Autre fonction / provenance', g && g.fonction, 'maxlength="80" placeholder="Ex. : Clan Ghoruk, Maître Forestier…"') + entree('gf-inc', 'Date d\'incorporation', g ? g.incorporation : S.d.aujourdhui, 'type="date"') + '</div>' +
      '<div class="rang">' + entree('gf-sal', 'Solde par semaine', g ? g.salaire : 200, 'type="number" min="0" step="1"') + choix('gf-statut', 'Situation', [['actif', 'En service'], ['absent', 'Absent'], ['parti', 'Parti (garde l\'historique)']], g ? g.statut : 'actif') + '</div>' +
      choix('gf-compte', 'Compte sur l\'appli (facultatif)', [['', 'Pas de compte']].concat(S.d.membres.filter(m => m.actif && (pris.indexOf(m.id) < 0)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(m => [m.id, m.nom + ' — ' + grade(m.grade).nom])), g ? g.compte : '') +
      choix('gf-sup', 'Supérieur direct', [['', 'Automatique (le grade au-dessus dans son bataillon)']].concat(gardes().filter(x => x !== g && x.statut !== 'parti' && !sousOrdres(g).has(x.id)).sort(triGardes).map(x => [x.id, x.nom + ' — ' + x.grade + (x.bataillon ? ', ' + x.bataillon : '')])), g ? g.superieur || '' : '') +
      caseC('gf-serment', 'A prêté serment', g ? g.serment === '1' : false) + zone('gf-note', 'Note', g && g.note, 'maxlength="1000"'),
      boutons: (g ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer la fiche de « ' + g.nom + ' » ? (Pour garder une trace, choisissez plutôt « Parti ».)', f: async () => { maj(await api('supprimerFicheGarde', { id: g.id })); toast('Fiche supprimée.'); } }] : []).concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        maj(await api('enregistrerFicheGarde', { id: g ? g.id : '', nom: val('gf-nom'), grade: val('gf-grade'), bataillon: val('gf-bat'), thanerie: val('gf-than'), fonction: val('gf-fonc'), incorporation: val('gf-inc'), salaire: val('gf-sal'), statut: val('gf-statut'), compte: val('gf-compte'), serment: val('gf-serment'), note: val('gf-note'), superieur: val('gf-sup') }));
        toast(g ? 'Fiche enregistrée.' : 'Garde inscrit.'); } }]) });
  }
  /** Chaîne de commandement (vue Effectifs) en PDF : une image fidèle de l'arbre affiché (html2canvas), posée sur une feuille A4 dans le sens qui lui va le mieux. */
  let H2C = null;
  async function pyramidePdf() {
    const el = document.querySelector('.pyramide'); if (!el) { toast('Rien à exporter : aucun garde affiché.', true); return; }
    try {
      toast('Préparation du PDF…');
      await chargerPdf();
      if (!H2C) H2C = new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'; sc.onload = ok; sc.onerror = () => { H2C = null; ko(new Error('Impossible de charger l\'outil d\'image. Vérifiez la connexion puis réessayez.')); }; document.head.appendChild(sc); });
      await H2C;
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const fond = getComputedStyle(document.body).backgroundColor;
      const larg = Math.max(el.scrollWidth, el.clientWidth), haut0 = Math.max(el.scrollHeight, el.clientHeight);
      const cv = await window.html2canvas(el, { scale: larg > 2400 ? 1.5 : 2, backgroundColor: fond && fond !== 'rgba(0, 0, 0, 0)' ? fond : '#f3ead7', useCORS: true, logging: false,
        width: larg, height: haut0, windowWidth: Math.max(larg + 80, document.documentElement.clientWidth),
        onclone: d => { const c = d.querySelector('.pyramide'); if (c) { c.style.overflow = 'visible'; c.style.width = larg + 'px'; c.style.maxWidth = 'none'; c.scrollLeft = 0; } } });
      const { jsPDF } = window.jspdf, paysage = cv.width >= cv.height;
      const doc = new jsPDF({ orientation: paysage ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
      const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = 8, haut = 14;
      doc.setFillColor(fond && fond !== 'rgba(0, 0, 0, 0)' ? fond : '#f3ead7'); doc.rect(0, 0, W, H, 'F');
      const rgb = (String(fond).match(/\d+/g) || [243, 234, 215]).slice(0, 3).map(Number), sombre = rgb[0] * .3 + rgb[1] * .59 + rgb[2] * .11 < 128;
      doc.setFont('times', 'bold'); doc.setFontSize(15); if (sombre) doc.setTextColor(224, 194, 122); else doc.setTextColor(60, 40, 20);
      const fil = [S.f.gcat && ({ grades: 'Gradés', gardes: 'Gardes', recrues: 'Recrues et candidats', thanerie: 'Thaneries', absent: 'Absents' })[S.f.gcat], S.f.gbat, S.f.getage && 'jusqu\'au grade ' + S.f.getage, S.f.garde && '« ' + S.f.garde + ' »'].filter(Boolean).join(' · ');
      doc.text('Garde de Faillaise — Chaîne de commandement', m, m + 5);
      if (fil) { doc.setFont('times', 'italic'); doc.setFontSize(9); doc.text('Filtre : ' + fil, m, m + 10); }
      doc.setFont('times', 'normal'); doc.setFontSize(9); doc.text('Effectifs au ' + new Date().toLocaleDateString('fr-FR'), W - m, m + 5, { align: 'right' });
      const r = Math.min((W - 2 * m) / cv.width, (H - m - haut) / cv.height), w = cv.width * r, h = cv.height * r;
      doc.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', (W - w) / 2, haut, w, h);
      const j = new Date(); doc.save('Garde de Faillaise - effectifs ' + j.getFullYear() + '-' + String(j.getMonth() + 1).padStart(2, '0') + '-' + String(j.getDate()).padStart(2, '0') + '.pdf');
      toast('PDF de la chaîne de commandement téléchargé.');
    } catch (e) { toast(msg(e), true); }
  }
  /** Modifier l'organigramme : bataillons, cases (sections, auxiliaires, bannières…) et intitulés. */
  function ouvrirOrganigramme() {
    const O = JSON.parse(JSON.stringify(orga()));
    const SRC = [['bataillon', 'Les gardes d\'un bataillon (par grade)'], ['fonction', 'Les gardes ayant une fonction'], ['aucune', 'Seulement les lignes ci-dessous']];
    const grLigne = g => '<div class="og-gr"><input type="color" class="og-gc" value="' + esc(g.couleur || '#7f8c8d') + '" aria-label="Couleur"><input class="og-gn" maxlength="40" value="' + esc(g.nom || '') + '" data-ancien="' + esc(g.nom || '') + '" placeholder="Nom du grade" aria-label="Nom du grade">' +
      '<select class="og-gch" aria-label="Chevrons" title="Chevrons sur l\'écusson">' + [0, 1, 2, 3, 4].map(n => '<option value="' + n + '"' + (Number(g.chevrons) === n ? ' selected' : '') + '>' + (n ? '﹀'.repeat(n) : 'sans chevron') + '</option>').join('') + '</select>' +
      '<label class="og-ck"><input type="checkbox" class="og-gg"' + (g.grade ? ' checked' : '') + '> Gradé</label><label class="og-ck" title="Dans la pyramide, ce grade forme une branche à part sous son supérieur"><input type="checkbox" class="og-ga"' + (g.annexe ? ' checked' : '') + '> Annexe</label><label class="og-ck"><input type="checkbox" class="og-gv"' + (g.vacant ? ' checked' : '') + '> À pourvoir</label>' +
      '<button type="button" class="btn petit og-gh" aria-label="Monter">▲</button><button type="button" class="btn petit og-gb" aria-label="Descendre">▼</button><button type="button" class="btn petit og-gx" aria-label="Retirer le grade">✕</button></div>';
    const batLigne = b => '<div class="og-bat"><input class="og-bn" maxlength="30" value="' + esc(b) + '" data-ancien="' + esc(b) + '" aria-label="Nom du bataillon"><button type="button" class="btn petit og-bx" title="Retirer" aria-label="Retirer le bataillon">✕</button></div>';
    const ligneL = l => '<div class="og-l"><input class="og-ll" maxlength="40" placeholder="Libellé (ex. Clans)" value="' + esc(l ? l.libelle : '') + '"><input class="og-ln" maxlength="300" placeholder="Noms, séparés par des virgules" value="' + esc(l ? l.noms : '') + '"><button type="button" class="btn petit og-lx" aria-label="Retirer la ligne">✕</button></div>';
    const carte = u => '<div class="og-u"><div class="og-u-tete"><b class="og-num"></b><button type="button" class="btn petit og-haut" title="Monter" aria-label="Monter">▲</button><button type="button" class="btn petit og-bas" title="Descendre" aria-label="Descendre">▼</button><button type="button" class="btn petit danger og-ux" title="Supprimer la case">Supprimer</button></div>' +
      '<div class="og-g"><label>Petit titre<input class="og-et" maxlength="40" placeholder="Ex. Section 4, Auxiliaire" value="' + esc(u.etiquette || '') + '"></label><label>Titre<input class="og-ti" maxlength="60" value="' + esc(u.titre || '') + '"></label>' +
      '<label>Remplie avec<select class="og-src">' + SRC.map(s => '<option value="' + s[0] + '"' + (u.source === s[0] ? ' selected' : '') + '>' + s[1] + '</option>').join('') + '</select></label>' +
      '<label class="og-vb">Bataillon<select class="og-vbat"></select></label><label class="og-vf">Fonction (sur la fiche)<input class="og-vfon" maxlength="40" placeholder="Ex. Forestier" value="' + esc(u.source === 'fonction' ? u.valeur : '') + '"></label></div>' +
      '<div class="og-ls">' + (u.lignes || []).map(ligneL).join('') + '</div><button type="button" class="btn petit og-l-plus">+ Ligne de noms fixes</button></div>';
    fenetre({ titre: '⚙ Grades et bataillons de la garde', large: true, html:
      '<p class="aide">Les grades et les bataillons servent à la chaîne de commandement (vue Effectifs) et sont proposés sur les fiches des gardes.</p>' +
      '<div class="rang" hidden>' + entree('og-gen', 'Grade du chef de la branche', O.general, 'maxlength="40"') + entree('og-br', 'Nom de la branche', O.branche, 'maxlength="60"') + '</div>' +
      '<h3>Grades de la garde</h3><p class="aide">Du plus haut au plus bas (▲▼ pour changer l\'ordre). Ils sont proposés sur les fiches ; renommer un grade renomme aussi les fiches. « À pourvoir » : la ligne reste visible dans les sections même vide. « Annexe » : dans la pyramide, ce grade forme une branche à part sous son supérieur.</p>' +
      '<div id="og-grs" class="og-grs">' + (O.grades || []).map(grLigne).join('') + '</div><button type="button" class="btn petit" id="og-gr-plus">+ Grade</button>' +
      '<h3 style="margin-top:16px">Bataillons</h3><p class="aide">Proposés sur les fiches des gardes. Renommer un bataillon renomme aussi les fiches.</p><div id="og-bats" class="og-bats">' + O.bataillons.map(batLigne).join('') + '</div><button type="button" class="btn petit" id="og-bat-plus">+ Bataillon</button>' +
      '<div hidden><h3 style="margin-top:16px">Cases de la branche</h3><div id="og-us">' + O.unites.map(carte).join('') + '</div><button type="button" class="btn" id="og-u-plus">+ Ajouter une case</button></div>',   // ancien organigramme : gardé tel quel, plus affiché
      ouvert: () => {
        const us = $('og-us'), bats = $('og-bats');
        const nomsBats = () => [...bats.querySelectorAll('.og-bn')].map(x => x.value.trim()).filter(Boolean);
        const synchro = () => {
          const l = nomsBats();
          us.querySelectorAll('.og-u').forEach((u, i) => {
            u.querySelector('.og-num').textContent = 'Case ' + (i + 1);
            const src = u.querySelector('.og-src').value, sel = u.querySelector('.og-vbat'), v = sel.value || sel.dataset.v || '';
            sel.innerHTML = l.map(b => '<option' + (b === v ? ' selected' : '') + '>' + esc(b) + '</option>').join('');
            u.querySelector('.og-vb').hidden = src !== 'bataillon'; u.querySelector('.og-vf').hidden = src !== 'fonction';
          });
        };
        us.querySelectorAll('.og-u').forEach((el, i) => { const u = O.unites[i]; if (u.source === 'bataillon') el.querySelector('.og-vbat').dataset.v = u.valeur; });
        // un bataillon renommé : les cases qui le suivaient suivent le nouveau nom
        bats.addEventListener('focusin', e => { if (e.target.classList.contains('og-bn')) e.target.dataset.avant = e.target.value.trim(); });
        bats.addEventListener('change', e => { if (!e.target.classList.contains('og-bn')) return; const av = e.target.dataset.avant, nv = e.target.value.trim(); us.querySelectorAll('.og-vbat').forEach(s => { if (s.value === av) { s.dataset.v = nv; s.value = ''; } }); synchro(); });
        bats.addEventListener('click', e => { if (e.target.closest('.og-bx')) { e.target.closest('.og-bat').remove(); synchro(); } });
        const grs = $('og-grs');
        grs.addEventListener('click', e => { const r = e.target.closest('.og-gr'); if (!r) return;
          if (e.target.closest('.og-gh') && r.previousElementSibling) grs.insertBefore(r, r.previousElementSibling);
          else if (e.target.closest('.og-gb') && r.nextElementSibling) grs.insertBefore(r.nextElementSibling, r);
          else if (e.target.closest('.og-gx')) r.remove(); });
        $('og-gr-plus').addEventListener('click', () => { grs.insertAdjacentHTML('beforeend', grLigne({ nom: '', couleur: '#7f8c8d', chevrons: 0 })); grs.lastElementChild.querySelector('.og-gn').focus(); });
        $('og-bat-plus').addEventListener('click', () => { bats.insertAdjacentHTML('beforeend', batLigne('')); bats.lastElementChild.querySelector('input').focus(); });
        us.addEventListener('change', e => { if (e.target.classList.contains('og-src') || e.target.classList.contains('og-vbat')) { if (e.target.classList.contains('og-vbat')) e.target.dataset.v = e.target.value; synchro(); } });
        us.addEventListener('click', e => {
          const u = e.target.closest('.og-u'); if (!u) return;
          if (e.target.closest('.og-haut') && u.previousElementSibling) us.insertBefore(u, u.previousElementSibling);
          else if (e.target.closest('.og-bas') && u.nextElementSibling) us.insertBefore(u.nextElementSibling, u);
          else if (e.target.closest('.og-ux')) { if (confirm('Supprimer la case « ' + (u.querySelector('.og-ti').value || 'sans titre') + ' » ?')) u.remove(); }
          else if (e.target.closest('.og-l-plus')) u.querySelector('.og-ls').insertAdjacentHTML('beforeend', ligneL(null));
          else if (e.target.closest('.og-lx')) e.target.closest('.og-l').remove();
          synchro();
        });
        $('og-u-plus').addEventListener('click', () => { us.insertAdjacentHTML('beforeend', carte({ etiquette: '', titre: '', source: 'aucune', lignes: [] })); synchro(); us.lastElementChild.querySelector('.og-ti').focus(); });
        synchro();
      },
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        const organigramme = { general: val('og-gen'), branche: val('og-br'),
          grades: [...document.querySelectorAll('#og-grs .og-gr')].map(r => ({ nom: r.querySelector('.og-gn').value.trim(), ancien: r.querySelector('.og-gn').dataset.ancien || '', couleur: r.querySelector('.og-gc').value, chevrons: Number(r.querySelector('.og-gch').value), grade: r.querySelector('.og-gg').checked, vacant: r.querySelector('.og-gv').checked, annexe: r.querySelector('.og-ga').checked })).filter(g => g.nom),
          bataillons: [...document.querySelectorAll('#og-bats .og-bn')].map(x => ({ nom: x.value.trim(), ancien: x.dataset.ancien || '' })).filter(x => x.nom),
          unites: [...document.querySelectorAll('#og-us .og-u')].map(u => { const src = u.querySelector('.og-src').value; return { etiquette: u.querySelector('.og-et').value, titre: u.querySelector('.og-ti').value, source: src,
            valeur: src === 'bataillon' ? u.querySelector('.og-vbat').value : src === 'fonction' ? u.querySelector('.og-vfon').value : '',
            lignes: [...u.querySelectorAll('.og-l')].map(l => ({ libelle: l.querySelector('.og-ll').value, noms: l.querySelector('.og-ln').value })) }; }) };
        maj(await api('enregistrerOrganigramme', { organigramme })); toast('Grades et bataillons enregistrés.');
      } }] });
  }
  function ouvrirMembre(id) {
    const m = membre(id); if (!m) return;
    fenetre({ titre: 'Modifier ' + m.nom, html:
      choix('mb-grade', 'Grade', S.d.grades.filter(g => (g.id !== 'jarl' || S.d.moi.jarl || m.grade === 'jarl') && gerable(g.id)).map(g => [g.id, g.nom + (g.garde || g.salaire > 0 ? ' — ' + (echelonsDe(g).length > 1 ? 'de ' + fmtS(Math.min(...echelonsDe(g))) + ' à ' + fmtS(Math.max(...echelonsDe(g))) : fmtS(g.salaire)) + '/sem.' : '')]), m.grade) +
      choix('mb-statut', 'Statut', S.d.statuts.map(s => [s.id, s.nom + (s.paye ? '' : ' (non payé)')]), m.statut) +
      (S.d.moi.admin || niv('salaires') >= 2 ? entree('mb-prime', 'Prime hebdomadaire (septimes)', m.prime || 0, 'type="number" min="0" step="1"') : '') +
      (niv('salaires') >= 2 ? entree('mb-ech', 'Échelon (1 = I, 2 = II…) — voir la grille salariale', echelonDe(m), 'type="number" min="1" max="10" step="1"') : ''),
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        let d = await api('majMembre', { id, grade: val('mb-grade'), statut: val('mb-statut'), prime: val('mb-prime') });
        if ($('mb-ech') && Number(val('mb-ech')) !== echelonDe(m)) d = await api('changerEchelon', { id, echelon: val('mb-ech') });
        maj(d); toast('Membre mis à jour.'); } }] });
  }

  // ---------- Missions ----------
  RENDUS.missions = () => {
    const ed = niv('missions') >= 2, fs = S.f.mstatut || 'actives', q = normal(S.f.missions || '');
    const ms = (S.d.missions || []).filter(x => (fs === 'toutes' || (fs === 'actives' ? (x.statut === 'prevue' || x.statut === 'en_cours') : x.statut === fs)) &&
      (!q || normal(x.titre + ' ' + x.type + ' ' + x.lieu + ' ' + x.membres.map(id => (membre(id) || {}).nom).join(' ')).indexOf(q) >= 0))
      .sort((a, b) => (a.debut || '9') .localeCompare(b.debut || '9'));
    $('page').innerHTML = entete('Missions', 'Patrouilles, escortes, enquêtes… avec les membres affectés et le compte rendu.',
      '<select class="mini" data-f="mstatut"><option value="actives">Prévues et en cours</option>' + Object.keys(STATUTS_MISSION).map(k => '<option value="' + k + '"' + (fs === k ? ' selected' : '') + '>' + STATUTS_MISSION[k][0] + 's</option>').join('') + '<option value="toutes"' + (fs === 'toutes' ? ' selected' : '') + '>Toutes</option></select>' +
      '<input class="recherche" data-f="missions" placeholder="Chercher…" value="' + esc(S.f.missions || '') + '">' + (ed ? '<button class="btn or" data-act="mission">+ Nouvelle mission</button>' : '')) +
      (ms.length ? '<div class="grille ordres">' + ms.map(x => '<div class="carte mission st-' + esc(x.statut) + '"><div class="ordre-t">Ordre de mission</div><span class="tampon-m">' + esc(STATUTS_MISSION[x.statut][0]) + '</span><div class="tete"><h3>' + esc(x.titre) + '</h3></div>' +
        '<div class="meta">' + [x.type, x.lieu, x.debut ? fmtJ(x.debut) + (x.fin && x.fin !== x.debut ? ' → ' + fmtJ(x.fin) : '') : ''].filter(Boolean).map(esc).join(' · ') + '</div>' +
        (x.membres.length ? '<div>' + x.membres.map(id => { const mb = membre(id); return mb ? badgeGrade(mb.grade).replace(esc(grade(mb.grade).nom), esc(mb.nom)) : ''; }).join(' ') + '</div>' : '<div class="meta">Personne d\'affecté.</div>') +
        (x.description ? '<p>' + esc(x.description) + '</p>' : '') + (x.compte_rendu ? '<div class="cr">📝 ' + esc(x.compte_rendu) + '</div>' : '') +
        '<div class="boutons-c">' + boutonRapports(x) + (ed ? '<button class="btn petit" data-act="mission" data-id="' + esc(x.id) + '">Modifier</button>' : '') + '</div></div>').join('') + '</div>' : vide('Aucune mission.'));
  };
  function boutonRapports(x) {
    const rs = (S.d.rapports || []).filter(r => r.mission === x.id), att = rs.filter(r => r.statut === 'soumis').length;
    const membreDe = x.membres.indexOf(S.d.moi.id) >= 0;
    if (!rs.length && !membreDe && niv('missions') < 2) return '';
    return '<button class="btn petit' + (att && niv('missions') >= 2 ? ' or' : '') + '" data-act="rapports" data-m="' + esc(x.id) + '">📜 Rapports' + (rs.length ? ' (' + rs.length + (att ? ', ' + att + ' à valider' : '') + ')' : '') + '</button>';
  }
  function ouvrirMission(id) {
    const x = id ? S.d.missions.find(m => m.id === id) : null;
    let coches = x ? x.membres.slice() : [];
    const membresG = S.d.membres.filter(m => m.actif).sort((a, b) => (grade(b.grade).garde - grade(a.grade).garde) || grade(b.grade).rang - grade(a.grade).rang || a.nom.localeCompare(b.nom, 'fr'));
    fenetre({ titre: x ? 'Mission : ' + x.titre : 'Nouvelle mission', large: true, html:
      '<div class="rang">' + entree('mi-titre', 'Titre', x && x.titre, 'maxlength="80" placeholder="Ex. : Patrouille du port"') + champ('', 'Type', '<input id="mi-type" list="mi-types" maxlength="40" value="' + esc(x ? x.type : '') + '"><datalist id="mi-types">' + TYPES_MISSION.map(t => '<option value="' + t + '">').join('') + '</datalist>') + '</div>' +
      '<div class="rang">' + entree('mi-lieu', 'Lieu', x && x.lieu, 'maxlength="80"') + entree('mi-debut', 'Début', x && x.debut, 'type="date"') + entree('mi-fin', 'Fin', x && x.fin, 'type="date"') +
        choix('mi-statut', 'Statut', Object.keys(STATUTS_MISSION).map(k => [k, STATUTS_MISSION[k][0]]), x ? x.statut : 'prevue') + '</div>' +
      champ('', 'Membres affectés', '<div class="coches" id="mi-membres">' + membresG.map(m => '<label class="' + (coches.indexOf(m.id) >= 0 ? 'on' : '') + '"><input type="checkbox" value="' + esc(m.id) + '"' + (coches.indexOf(m.id) >= 0 ? ' checked' : '') + '> ' + esc(m.nom) + ' <small style="color:var(--doux)">' + esc(grade(m.grade).nom) + '</small></label>').join('') + '</div>') +
      zone('mi-desc', 'Ordres / description', x && x.description, 'maxlength="3000"') + zone('mi-cr', 'Compte rendu', x && x.compte_rendu, 'maxlength="5000"'),
      ouvert: () => $('mi-membres').addEventListener('change', ev => { ev.target.closest('label').classList.toggle('on', ev.target.checked); }),
      boutons: (x ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer la mission « ' + x.titre + ' » ?', f: async () => { maj(await api('supprimerMission', { id: x.id })); toast('Mission supprimée.'); } }] : []).concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        coches = [...$('mi-membres').querySelectorAll('input:checked')].map(i => i.value);
        maj(await api('enregistrerMission', { id: x ? x.id : '', titre: val('mi-titre'), type: val('mi-type'), lieu: val('mi-lieu'), debut: val('mi-debut'), fin: val('mi-fin'), statut: val('mi-statut'), membres: coches, description: val('mi-desc'), compte_rendu: val('mi-cr') }));
        toast('Mission enregistrée.'); } }]) });
  }

  // ---------- Salaires ----------
  function ouvrirPrime(id) {
    const f = membre(id) ? null : (S.d.gardes || []).find(g => g.id === id), m = f || membre(id), sem = S.sem.salaires || semCour(), pr = primeDe(m, sem);
    fenetre({ titre: 'Prime — ' + m.nom, html:
      '<p class="aide">S\'ajoute au salaire de la ' + esc(fmtSem(sem)) + ' uniquement (' + esc(fmtS(f ? f.salaire : salaireDe(m))) + ' sans prime).</p>' +
      '<div class="rang">' + entree('pr-m', 'Montant de la prime (septimes)', pr ? pr.montant : '', 'type="number" min="0" step="1" placeholder="Ex. : 100"') + entree('pr-motif', 'Motif (facultatif)', pr ? pr.motif : '', 'maxlength="120" placeholder="Ex. : arrestation du voleur"') + '</div>',
      boutons: (pr ? [{ t: 'Retirer la prime', cls: 'danger gauche', f: async () => { maj(await api('primeSemaine', { membre: id, semaine: sem, montant: 0 })); toast('Prime retirée.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('primeSemaine', { membre: id, semaine: sem, montant: val('pr-m'), motif: val('pr-motif') })); toast('Prime ajoutée au salaire de la semaine.'); } }]),
      ouvert: () => $('pr-m').focus() });
  }
  // ============================================================
  //  Notes de frais : chacun déclare ses dépenses ; un admin rembourse (sortie du coffre) ou refuse.
  // ============================================================
  RENDUS.frais = () => {
    const adm = !!S.d.moi.valideFrais, l = S.d.frais || [], att = l.filter(f => f.statut === 'attente');
    const etat = f => f.statut === 'attente' ? '<span class="etat du">En attente</span>' : f.statut === 'validee' ? '<span class="etat ok">✓ Remboursée</span><br><small>par ' + esc(f.traite_par) + ', ' + esc(String(f.traite_le).split(' ')[0]) + '</small>' : '<span class="etat retard">Refusée</span><br><small>par ' + esc(f.traite_par) + '</small>';
    const ligne = f => '<tr><td>' + esc(fmtJ(f.date)) + '</td>' + (adm ? '<td><b>' + esc(f.nom) + '</b></td>' : '') + '<td>' + esc(f.motif) + (f.commentaire ? '<br><small class="aide">💬 ' + esc(f.commentaire) + '</small>' : '') + '</td><td class="num"><b>' + esc(fmtS(f.montant)) + '</b></td><td>' + etat(f) + '</td><td class="act">' +
      (f.statut === 'attente' && adm ? '<button class="btn petit or" data-act="fraisOk" data-id="' + esc(f.id) + '">Rembourser</button><button class="btn petit" data-act="fraisNon" data-id="' + esc(f.id) + '">Refuser</button>' : '') +
      (f.statut === 'attente' && (f.membre === S.d.moi.id || adm) ? '<button class="btn petit danger" data-act="fraisSuppr" data-id="' + esc(f.id) + '" title="Retirer la note">✕</button>' : '') + '</td></tr>';
    const tetes = [['Date de la dépense'], ...(adm ? [['Déclarée par']] : []), ['Motif'], ['Montant', 'num'], ['État'], ['', 'act']];
    const traitees = l.filter(f => f.statut !== 'attente');
    $('page').innerHTML = entete('Notes de frais', adm ? 'Les membres déclarent ici leurs dépenses faites pour la Châtellerie. Une note remboursée sort du coffre (catégorie « Notes de frais » du livre de comptes).' : 'Déclarez ici une dépense faite pour la Châtellerie : un admin la vérifie, puis vous la rembourse depuis le coffre.',
      '<button class="btn or" data-act="fraisNouv">+ Déclarer une dépense</button>') +
      '<div class="chiffres"><div class="chiffre' + (att.length ? ' alerte' : '') + '"><b>' + att.length + '</b><small>note(s) en attente</small></div><div class="chiffre"><b>' + esc(fmtS(att.reduce((t, f) => t + f.montant, 0))) + '</b><small>à rembourser</small></div>' +
      '<div class="chiffre"><b>' + esc(fmtS(l.filter(f => f.statut === 'validee').reduce((t, f) => t + f.montant, 0))) + '</b><small>remboursés (6 dernières semaines)</small></div></div>' +
      '<h3>En attente</h3>' + (att.length ? tableau(tetes, att.map(ligne)) : vide(adm ? 'Aucune note à traiter.' : 'Aucune note en attente.')) +
      '<h3 style="margin-top:20px">Traitées</h3>' + (traitees.length ? tableau(tetes, traitees.map(ligne)) : vide('Aucune note traitée ces 6 dernières semaines.'));
  };
  function ouvrirFrais() {
    fenetre({ titre: 'Déclarer une dépense', html:
      '<div class="rang">' + entree('fr-mt', 'Montant dépensé (septimes)', '', 'type="number" min="1" step="1"') + entree('fr-dt', 'Date de la dépense', S.d.aujourdhui, 'type="date" max="' + S.d.aujourdhui + '"') + '</div>' +
      zone('fr-motif', 'Motif', '', 'maxlength="300" placeholder="Ex. : achat de 10 torches pour la ronde de nuit"') +
      '<p class="aide">Un admin vérifiera la note avant de vous rembourser.</p>',
      ouvert: () => $('fr-mt').focus(),
      boutons: [{ t: 'Annuler' }, { t: 'Déclarer', cls: 'or', f: async () => { maj(await api('declarerFrais', { montant: val('fr-mt'), date: val('fr-dt'), motif: val('fr-motif') })); toast('Note de frais déclarée.'); } }] });
  }
  function traiterFrais(id, valider) {
    const f = (S.d.frais || []).find(x => x.id === id); if (!f) return;
    fenetre({ titre: (valider ? 'Rembourser' : 'Refuser') + ' — ' + f.nom, html:
      '<p><b>' + esc(fmtS(f.montant)) + '</b> — ' + esc(f.motif) + ' <small>(dépense du ' + esc(fmtJ(f.date)) + ')</small></p>' +
      (valider ? '<p>Ce montant sortira du coffre (livre de comptes, catégorie « Notes de frais »).</p>' : '') +
      zone('fr-com', valider ? 'Commentaire (facultatif)' : 'Raison du refus (facultatif)', '', 'maxlength="300"'),
      boutons: [{ t: 'Annuler' }, { t: valider ? '✓ Rembourser' : 'Refuser la note', cls: valider ? 'or' : 'danger', f: async () => {
        maj(await api('traiterFrais', { id, valider, commentaire: val('fr-com') })); toast(valider ? 'Note remboursée : ' + fmtS(f.montant) + ' sortis du coffre.' : 'Note refusée.'); } }] });
  }

  RENDUS.salaires = () => {
    const ed = niv('salaires') >= 2, ong = S.f.salOng || 'paie';
    const onglets = '<div class="onglets-s">' + [['paie', '💰 Versements'], ['grille', '📐 Grille salariale']].map(o => '<button class="' + (ong === o[0] ? 'on' : '') + '" data-act="onglet" data-k="salOng" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
    if (ong === 'grille') return rendreGrille(ed, onglets);
    const sem = S.sem.salaires || semCour();
    S.duSal = {};
    const ms = S.d.membres.filter(m => m.actif && salarie(m) && !lieAFiche(m.id)).sort((a, b) => grade(b.grade).rang - grade(a.grade).rang || echelonDe(b) - echelonDe(a) || a.nom.localeCompare(b.nom, 'fr'));
    let du = 0, verse = 0;
    const lignes = ms.map(m => {
      const p = paiement('salaire', m.id, sem), s = statut(m.statut), ret = p ? 0 : retenueDe(m), pr = primeDe(m, sem), mt = salaireDe(m) + (pr ? pr.montant : 0) - ret;
      const ech = echelonsDe(grade(m.grade)), peutEch = ed && (m.grade !== 'jarl' || S.d.moi.jarl);
      const rt = s.paye ? retardSal(m, false, sem, salaireDe(m)) : [], mr = rt.reduce((t, x) => t + x.m, 0);
      if (p) verse += num(p.montant); else if (s.paye && mt > 0) du += mt;
      du += mr; S.duSal[m.id] = { nom: m.nom, total: (!p && s.paye ? Math.max(0, mt) : 0) + mr, nb: rt.length + (!p && s.paye && mt > 0 ? 1 : 0), retard: rt.length };
      const etat = p ? '<span class="etat ok">✓ Versé (' + esc(fmtS(p.montant)) + ')</span><br><small>par ' + esc(p.par) + ', ' + esc(p.le) + '</small>' : !s.paye ? '<span class="etat neutre">Non payé (' + esc(s.nom) + ')</span>' : mt > 0 ? '<span class="etat du">À verser</span>' : '<span class="etat neutre">Solde nul</span>';
      const selEch = peutEch && ech.length > 1 ? '<select class="mini" data-act="echelon" data-id="' + esc(m.id) + '" aria-label="Échelon de ' + esc(m.nom) + '">' + ech.map((v, i) => '<option value="' + (i + 1) + '"' + (echelonDe(m) === i + 1 ? ' selected' : '') + '>' + ROMAINS[i] + ' — ' + esc(fmtS(v)) + '</option>').join('') + '</select>' : '<span class="echelon">' + ROMAINS[echelonDe(m) - 1] + '</span>';
      return '<tr><td>' + esc(m.nom) + '</td><td>' + badgeGrade(m.grade) + '</td><td>' + selEch + '</td><td>' + badgeStatut(m.statut) + '</td>' +
        '<td class="num">' + esc(fmtS(baseDe(m))) + (num(m.prime) ? '<br><small>+ ' + esc(fmtS(m.prime)) + ' de prime</small>' : '') + (pr ? '<br><small class="prime-sem" title="' + esc(pr.motif || 'Prime de la semaine') + '">🎁 + ' + esc(fmtS(pr.montant)) + ' cette semaine</small>' : '') + '</td>' +
        '<td class="num"><b>' + esc(fmtS(mt)) + '</b>' + (ret ? '<br><small class="etat retard">− ' + esc(fmtS(ret)) + ' de retenue</small>' : '') + ligneRetard(rt) + '</td><td>' + etat + '</td><td class="act">' + (ed && !p ? '<button class="btn petit btn-prime' + (pr ? ' on' : '') + '" data-act="prime" data-id="' + esc(m.id) + '" title="Prime pour cette semaine uniquement">🎁 Prime</button>' : '') + (ed && ((!p && s.paye && mt > 0) || rt.length) ? '<button class="btn petit' + (rt.length ? ' or' : '') + '" data-act="payer" data-id="' + esc(m.id) + '">' + (rt.length ? 'Verser tout' : 'Verser') + '</button>' : '') + (p && niv('tresor') >= 2 ? '<button class="btn petit" data-act="annulerP" data-id="' + esc(p.id) + '" title="Annuler ce versement">↺</button>' : '') + '</td></tr>';
    });
    const fs = fichesPayees().sort((a, b) => (a.thanerie ? 1 : 0) - (b.thanerie ? 1 : 0) || nomThanerie(a.thanerie).localeCompare(nomThanerie(b.thanerie), 'fr') || triGardes(a, b));
    const retG = g => { if (!g.compte) return 0; const m = membre(g.compte); if (!m) return 0; let r = 0; (S.d.prets || []).filter(p => p.membre === m.id && p.retenue > 0 && !p.retenue_paiement).forEach(p => { if (r + p.retenue <= num(g.salaire)) r += p.retenue; }); return r; };
    let groupe = null;
    const lignesG = [];
    fs.forEach(g => {
      const k = g.thanerie ? nomThanerie(g.thanerie) : 'Garde de la Brèche';
      if (k !== groupe) { groupe = k; lignesG.push('<tr class="sal-groupe"><td colspan="8">' + (g.thanerie ? '🌾 ' : '🛡️ ') + esc(k) + '</td></tr>'); }
      const p = payeG(g, sem), absent = g.statut !== 'actif', ret = p ? 0 : retG(g), pr = primeDe(g, sem), mt = num(g.salaire) + (pr ? pr.montant : 0) - ret, cpt = g.compte ? membre(g.compte) : null;
      const rt = absent ? [] : retardSal(g, true, sem, num(g.salaire)), mr = rt.reduce((t, x) => t + x.m, 0);
      if (p) verse += num(p.montant); else if (!absent && mt > 0) du += mt;
      du += mr; S.duSal[g.id] = { nom: g.nom, total: (!p && !absent ? Math.max(0, mt) : 0) + mr, nb: rt.length + (!p && !absent && mt > 0 ? 1 : 0), retard: rt.length, garde: true, grade: g.grade, semaine: !p && !absent ? Math.max(0, mt) : 0, retards: mr, ret };
      const etat = p ? '<span class="etat ok">✓ ' + (/^Remis à /.test(p.note || '') ? esc(p.note) : 'Versé') + ' (' + esc(fmtS(p.montant)) + ')</span><br><small>par ' + esc(p.par) + ', ' + esc(p.le) + '</small>' : absent ? '<span class="etat neutre">Non payé (absent)</span>' : mt > 0 ? '<span class="etat du">À verser</span>' : '<span class="etat neutre">Solde nul</span>';
      lignesG.push('<tr><td>' + esc(g.nom) + (cpt ? ' <small class="g-compte" title="Compte associé">🔗</small>' : '') + '</td><td>' + badge(g.grade, couleurGarde(g)) + '</td><td><small>' + esc(g.bataillon || '—') + '</small></td><td>' + (absent ? '<span class="g-abs">Absent</span>' : '<small>En service</small>') + '</td>' +
        '<td class="num">' + esc(fmtS(g.salaire)) + (pr ? '<br><small class="prime-sem" title="' + esc(pr.motif || 'Prime de la semaine') + '">🎁 + ' + esc(fmtS(pr.montant)) + ' cette semaine</small>' : '') + '</td>' +
        '<td class="num"><b>' + esc(fmtS(mt)) + '</b>' + (ret ? '<br><small class="etat retard">− ' + esc(fmtS(ret)) + ' de retenue</small>' : '') + ligneRetard(rt) + '</td><td>' + etat + '</td><td class="act">' + (ed && !p ? '<button class="btn petit btn-prime' + (pr ? ' on' : '') + '" data-act="prime" data-id="' + esc(g.id) + '" title="Prime pour cette semaine uniquement">🎁 Prime</button>' : '') + (ed && ((!p && !absent && mt > 0) || rt.length) ? '<button class="btn petit' + (rt.length ? ' or' : '') + '" data-act="payer" data-id="' + esc(g.id) + '">' + (rt.length ? 'Verser tout' : 'Verser') + '</button>' : '') + (p && niv('tresor') >= 2 ? '<button class="btn petit" data-act="annulerP" data-id="' + esc(p.id) + '" title="Annuler ce versement">↺</button>' : '') + '</td></tr>');
    });
    if (lignesG.length && lignes.length) lignes.unshift('<tr class="sal-groupe"><td colspan="8">👑 Cour et administration (comptes)</td></tr>');
    const toutes = lignesG.concat(lignes);
    $('page').innerHTML = entete('Salaires', 'Les gardes sont payés selon le solde de leur fiche (page Garde) ; les autres comptes selon l\'échelon de leur grade (voir la grille salariale). Prime possible pour une semaine. Chaque versement est inscrit au trésor.', selSemaine('salaires') + (ed && du > 0 ? '<button class="btn or" data-act="payerTous">' + (Object.values(S.duSal).some(x => x.retard) ? 'Verser tous les soldes et retards (' : 'Verser tous les soldes (') + esc(fmtS(du)) + ')</button>' : '')) + onglets +
      (fs.length ? blocRemise(sem, ed) : '') +
      (toutes.length ? tableau([['Nom'], ['Grade'], ['Échelon / bataillon'], ['Statut'], ['Base', 'num'], ['Solde', 'num'], ['État'], ['', 'act']], toutes, '<tr><td colspan="5">Versé : ' + esc(fmtS(verse)) + '</td><td class="num">Reste : ' + esc(fmtS(du)) + '</td><td colspan="2"></td></tr>') : vide('Aucun membre de la garde.'));
  };
  // ---------- Solde de la garde confiée à un responsable (une seule sortie du trésor) ----------
  const responsables = () => fichesPayees().filter(g => g.statut === 'actif' && (infoGradeG(g.grade) || {}).grade).sort(triGardes);
  const aRemettre = () => Object.entries(S.duSal || {}).filter(([, x]) => x.garde && x.total > 0).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => rangG(a.grade) - rangG(b.grade) || a.nom.localeCompare(b.nom, 'fr'));
  /** Remises déjà faites pour une semaine : regroupées par sortie du trésor. */
  const remisesDe = sem => {
    const r = {};
    (S.d.paiements || []).filter(p => p.type === 'salaire' && /^Remis à /.test(p.note || '') && p.mouvement).forEach(p => { (r[p.mouvement] = r[p.mouvement] || []).push(p); });
    return Object.entries(r).filter(([, l]) => l.some(p => p.semaine === sem)).map(([mv, l]) => ({ mv, l, a: l[0].note.slice(8), total: l.reduce((t, p) => t + num(p.montant), 0), par: l[0].par, le: l[0].le }));
  };
  function blocRemise(sem, ed) {
    const l = aRemettre(), tot = l.reduce((t, x) => t + x.total, 0), faites = remisesDe(sem), rs = responsables();
    if (!S.f.resp || !rs.some(g => g.id === S.f.resp)) S.f.resp = (rs[0] || {}).id || '';
    return '<section class="carte remise"><div class="rm-tete"><h3>🛡️ Solde de la garde</h3>' +
      (l.length ? '<div class="rm-tot"><b>' + esc(fmtS(tot)) + '</b><small>à remettre pour ' + l.length + ' garde(s)' + (l.some(x => x.retard) ? ', retards compris' : '') + '</small></div>' : '<span class="etat ok">✓ Toute la solde de la semaine est réglée</span>') + '</div>' +
      (l.length && ed ? '<div class="rm-act"><label>Responsable qui distribue <select class="mini" data-f="resp">' + (rs.length ? rs.map(g => '<option value="' + esc(g.id) + '"' + (S.f.resp === g.id ? ' selected' : '') + '>' + esc(g.nom + ' — ' + g.grade) + '</option>').join('') : '<option value="">Aucun gradé en service</option>') + '</select></label>' +
        '<button class="btn" data-act="remiseDetail">📜 Voir le détail</button><button class="btn or" data-act="remiseFaire"' + (rs.length ? '' : ' disabled') + '>Remettre ' + esc(fmtS(tot)) + '</button></div>' : '') +
      (faites.length ? '<div class="rm-faites">' + faites.map(f => '<div class="rm-f"><span class="etat ok">✓ Remis à ' + esc(f.a) + '</span> <b>' + esc(fmtS(f.total)) + '</b> <small>· ' + f.l.length + ' versement(s) · par ' + esc(f.par) + ', ' + esc(f.le) + '</small> <button class="btn petit" data-act="remiseVoir" data-id="' + esc(f.mv) + '">📜 Liste</button></div>').join('') + '</div>' : '') +
      '</section>';
  }
  /** Bordereau : la liste des soldes transmise au responsable (à copier dans le jeu ou sur Discord). */
  function bordereau(titre, lignes, total, boutons) {
    const texte = titre + '\n' + lignes.map(x => '- ' + x.nom + (x.grade ? ' (' + x.grade + ')' : '') + ' : ' + fmtS(x.total) + (x.detail ? ' — ' + x.detail : '')).join('\n') + '\nTotal : ' + fmtS(total);
    fenetre({ titre: '📜 ' + titre, html:
      '<table class="t rm-tab"><thead><tr><th>Garde</th><th>Grade</th><th class="num">Solde</th></tr></thead><tbody>' +
      lignes.map(x => '<tr><td>' + esc(x.nom) + (x.detail ? '<br><small style="color:var(--doux)">' + esc(x.detail) + '</small>' : '') + '</td><td><small>' + esc(x.grade || '') + '</small></td><td class="num">' + esc(fmtS(x.total)) + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td colspan="2">Total remis</td><td class="num"><b>' + esc(fmtS(total)) + '</b></td></tr></tfoot></table>' +
      '<textarea id="rm-txt" class="rm-txt" readonly rows="4" aria-label="Liste à transmettre">' + esc(texte) + '</textarea>',
      boutons: [{ t: '📋 Copier la liste', cls: 'gauche', f: async () => { try { await navigator.clipboard.writeText(texte); } catch (e) { $('rm-txt').select(); document.execCommand('copy'); } toast('Liste copiée.'); return false; } }].concat(boutons || [{ t: 'Fermer' }]) });
  }
  const detailRemise = x => [x.retard ? x.retard + ' sem. de retard (' + fmtS(x.retards) + ')' : '', x.ret ? 'retenue de ' + fmtS(x.ret) + ' déduite' : ''].filter(Boolean).join(', ');
  function ouvrirRemise(faire) {
    const sem = S.sem.salaires || semCour(), l = aRemettre(), tot = l.reduce((t, x) => t + x.total, 0), r = fichesPayees().find(g => g.id === S.f.resp);
    if (!l.length) return;
    bordereau('Solde de la garde — ' + fmtSem(sem) + (r ? ' — remise à ' + r.nom : ''), l.map(x => ({ nom: x.nom, grade: x.grade, total: x.total, detail: detailRemise(x) })), tot,
      faire || niv('salaires') >= 2 ? [{ t: 'Fermer' }, { t: r ? 'Remettre ' + fmtS(tot) + ' à ' + r.nom : 'Choisissez un responsable', cls: 'or', desactive: !r, f: async () => {
        if (!r) throw new Error('Choisissez le responsable.');
        const d = await api('payerSalaires', { semaine: sem, responsable: r.id }); maj(d);
        toast(fmtS(tot) + ' remis à ' + r.nom + '.');
        setTimeout(() => voirRemise(d.remise), 0);
      } }] : null);
  }
  function voirRemise(mv) {
    const l = (S.d.paiements || []).filter(p => p.mouvement === mv && p.type === 'salaire'); if (!l.length) return;
    const parG = {}; l.forEach(p => { const g = fichesPayees().find(x => x.id === p.cible) || membre(p.cible) || { nom: '?' }; const k = p.cible; (parG[k] = parG[k] || { nom: g.nom, grade: g.grade && !g.rang ? g.grade : '', total: 0, n: 0 }); parG[k].total += num(p.montant); parG[k].n++; });
    const lignes = Object.values(parG).map(x => Object.assign(x, { detail: x.n > 1 ? x.n + ' semaines' : '' })).sort((a, b) => rangG(a.grade) - rangG(b.grade) || a.nom.localeCompare(b.nom, 'fr'));
    bordereau('Solde de la garde — remise à ' + l[0].note.slice(8) + ' le ' + l[0].le, lignes, lignes.reduce((t, x) => t + x.total, 0));
  }

  /** Grille salariale : une ligne par grade de la garde, une colonne par échelon. */
  function rendreGrille(ed, onglets) {
    const gs = S.d.grades.filter(g => g.garde || g.salaire > 0 || echelonsDe(g).length > 1);
    if (!S.grille) S.grille = {};
    gs.forEach(g => { if (!S.grille[g.id]) S.grille[g.id] = echelonsDe(g).slice(); });
    const n = Math.max(1, ...gs.map(g => S.grille[g.id].length));
    const nbA = (g, i) => S.d.membres.filter(m => m.actif && m.grade === g.id && echelonDe(m) === i + 1).length;
    const modif = gs.some(g => JSON.stringify(S.grille[g.id]) !== JSON.stringify(echelonsDe(g)));
    const peut = g => ed && (g.id !== 'jarl' || S.d.moi.jarl);
    const lignes = gs.map(g => '<tr><td>' + badgeGrade(g.id) + '</td>' + Array.from({ length: n }, (_, i) => {
      const v = S.grille[g.id][i];
      if (v === undefined) return '<td class="num"><small>—</small></td>';
      return '<td class="num cel-g">' + (peut(g) ? '<input type="number" min="0" step="1" class="mini-n" data-grille="' + esc(g.id) + '" data-i="' + i + '" value="' + esc(v) + '" aria-label="' + esc(g.nom) + ' échelon ' + ROMAINS[i] + '">' : esc(fmtS(v))) +
        (nbA(g, i) ? '<small class="nb-g">' + nbA(g, i) + ' membre' + (nbA(g, i) > 1 ? 's' : '') + '</small>' : '') + '</td>';
    }).join('') + '<td class="act">' + (peut(g) ? '<button class="btn petit" data-act="grEch" data-id="' + esc(g.id) + '" data-d="1" title="Ajouter un échelon"' + (S.grille[g.id].length >= 10 ? ' disabled' : '') + '>＋</button><button class="btn petit" data-act="grEch" data-id="' + esc(g.id) + '" data-d="-1" title="Retirer le dernier échelon"' + (S.grille[g.id].length <= 1 ? ' disabled' : '') + '>－</button>' : '') + '</td></tr>');
    $('page').innerHTML = entete('Salaires', 'La grille fixe le salaire hebdomadaire de chaque grade selon l\'échelon (I, II, III…). L\'échelon de chaque membre se choisit dans l\'onglet « Versements ». Les membres dont l\'échelon est retiré passent au dernier échelon restant.',
      ed ? '<button class="btn" data-act="grAnnuler"' + (modif ? '' : ' disabled') + '>Annuler les changements</button><button class="btn or" data-act="grEnreg"' + (modif ? '' : ' disabled') + '>Enregistrer la grille</button>' : '') + onglets +
      (gs.length ? '<div class="grille-sal">' + tableau([['Grade']].concat(Array.from({ length: n }, (_, i) => ['Échelon ' + ROMAINS[i], 'num'])).concat([['', 'act']]), lignes) + '</div>' : vide('Aucun grade de la garde. Cochez « garde » dans Grades et droits.')) +
      (modif ? '<p class="aide modif-g">Modifications non enregistrées.</p>' : '');
  }

  // ---------- Entreprises et thaneries ----------
  function rendreEtabs(page, cat) {
    const sem = S.sem[page] || semCour(), ed = niv(page) >= 2, q = normal(S.f[page] || ''), inactifs = cat === 'entreprise' || !!S.f[page + 'In'];   // les entreprises fermées restent visibles (avec leur compte à rebours)
    const taux = num(S.d.reglages.taux_defaut);
    // entreprises : filtre selon le rattachement (Châtellerie, une thanerie, ou toutes les thaneries)
    const thans = (S.d.etablissements || []).filter(t => t.categorie === 'thanerie').sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const rat = cat === 'entreprise' ? S.f.entRat || '' : '';
    const okRat = e => !rat || (rat === 'chat' ? !thanerieDe(e) : rat === 'than' ? !!thanerieDe(e) : e.thanerie === rat);
    const es = (S.d.etablissements || []).filter(e => e.categorie === cat && okRat(e) && (inactifs || e.actif === '1') && (!q || normal(e.nom + ' ' + e.type + ' ' + proprioDe(e) + ' ' + e.adresse + ' ' + entsDe(e).map(r => r.nom).join(' ') + ' ' + salariesDe(e).map(citoyen).filter(Boolean).map(c => c.nom).join(' ')).indexOf(q) >= 0))
      .sort((a, b) => (b.actif === '1') - (a.actif === '1') || a.nom.localeCompare(b.nom, 'fr'));
    // filtre « a payé / pas encore payé » la taxe de la semaine affichée (seulement celles que la Châtellerie taxe)
    const kPaye = page + 'Paye', fPaye = S.f[kPaye] || '';
    const redevable = e => e.actif === '1' && sem >= debutDe(e.depuis) && !thanerieDe(e), aPaye = e => !!paiement('taxe', e.id, sem);
    const nPaye = es.filter(e => redevable(e) && aPaye(e)).length, nImpaye = es.filter(e => redevable(e) && !aPaye(e)).length;
    const okPaye = e => !fPaye || (redevable(e) && (fPaye === 'paye' ? aPaye(e) : !aPaye(e)));
    const pucePaye = (v, t, n) => '<button class="puce' + (fPaye === v ? ' on' : '') + '" data-act="onglet" data-k="' + kPaye + '" data-v="' + v + '">' + t + (n == null ? '' : ' <b>' + n + '</b>') + '</button>';
    const barrePaye = '<div class="barre-cit"><div class="puces">' + pucePaye('', 'Toutes') + pucePaye('paye', '✓ Ont payé', nPaye) + pucePaye('impaye', '⏳ Pas encore payé', nImpaye) + '</div></div>';
    let decl = 0, taxeEnc = 0, taxeDue = 0, loyEnc = 0;
    const loyHebdo = es.filter(e => e.actif === '1').reduce((t, e) => t + num(e.loyer), 0);
    const cartes = es.map(e => {
      const st = etatEtab(e, sem), r = retardsEtab(e), dep = thanerieDe(e), actif = e.actif === '1' && sem >= debutDe(e.depuis) && !dep;
      if (st.d) decl++;
      if (st.pt) taxeEnc += num(st.pt.montant); else if (st.d) taxeDue += num(st.d.taxe);
      if (st.pl) loyEnc += num(st.pl.montant);
      const tx = e.taux !== '' ? num(e.taux) : taux;
      const k = !actif ? 'neutre' : st.pt ? 'ok' : st.d ? 'du' : sem < semCour() ? 'retard' : 'attente';
      const etat = { neutre: e.actif === '1' ? 'Pas encore redevable' : 'Fermée', ok: '✓ Taxe encaissée', du: 'Déclarée — à encaisser', retard: 'Non déclarée', attente: 'À déclarer' }[k];
      const mt = st.pt ? num(st.pt.montant) : st.d ? num(st.d.taxe) : null;
      const nR = r.taxes.length;
      const id = esc(e.id), ds = ' data-id="' + id + '" data-s="' + sem + '"';
      const btns = !ed || !actif ? '' :
        (!st.d && !st.pt ? '<button class="btn or" data-act="declarer"' + ds + '>Déclarer les taxes</button>' : '') +
        (st.d && !st.pt ? '<button class="btn or" data-act="encTaxe"' + ds + '>Encaisser</button><button class="btn" data-act="declarer"' + ds + '>Corriger</button>' : '') +
        (st.pt ? '<button class="btn" data-act="corrTaxe"' + ds + '>Corriger la taxe</button>' : '');
      return '<article class="fiche-etab fe-' + k + (e.actif === '1' ? '' : ' inactif') + '" data-act="histEtab" data-id="' + id + '" tabindex="0" title="Voir l\'historique des taxes">' +
        '<div class="fe-tete"><span class="enseigne">' + esc(e.nom) + '</span>' +
          (ed && !estThanerie(e) ? '<button class="bascule fe-ouvert' + (e.actif === '1' ? ' on' : '') + '" role="switch" aria-checked="' + (e.actif === '1') + '" data-act="etabOuvert" data-id="' + id + '" title="' + (e.actif === '1' ? 'Ouverte — cliquer pour la fermer' : 'Fermée — cliquer pour la rouvrir') + '"><span></span></button>' : '') +
          (ed ? '<button class="btn petit fe-fiche" data-act="etab" data-id="' + id + '" title="Modifier la fiche" aria-label="Modifier la fiche">✎</button>' : '') + '</div>' +
        (!estThanerie(e) && e.actif !== '1' ? (() => {
          const f = e.ferme_le || semCour(), sup = ajout(f, 28), j = Math.max(0, Math.round((dateUTC(sup) - dateUTC(S.d.aujourdhui)) / 86400000));
          return '<div class="fe-fermee">Fermée le ' + esc(fmtCourt(f)) + ' · supprimée ' + (j ? 'dans ' + j + ' jour' + (j > 1 ? 's' : '') : 'aujourd\'hui') + ' si elle reste fermée</div>';
        })() : '') +
        '<div class="fe-lieu">📍 ' + esc(e.adresse || 'Lieu non renseigné') + '</div>' +
        '<div class="fe-meta">' + esc(e.type || '') + (estThanerie(e) ? (e.type ? ' · ' : '') + '⚜ ' + (proprioDe(e) ? esc(proprioDe(e)) : '<i>thane non renseigné</i>') : '') + '</div>' +
        (!estThanerie(e) ? (() => {
          const sl = salariesDe(e).map(citoyen).filter(Boolean);
          return '<div class="fe-gens"><span title="Propriétaire">👑 ' + (proprioDe(e) ? esc(proprioDe(e)) : '<i>propriétaire non renseigné</i>') + '</span>' +
            '<span title="' + esc(sl.map(c => c.nom).join(', ')) + '">👥 ' + (sl.length ? sl.length + ' salarié' + (sl.length > 1 ? 's' : '') + ' : ' + esc(sl.slice(0, 3).map(c => c.nom).join(', ')) + (sl.length > 3 ? '…' : '') : 'aucun salarié') + '</span></div>';
        })() : '') +
        (dep ? '<div class="fe-taxe fe-dep"><small>Taxes</small><b>⚜ ' + esc(dep.nom) + '</b><span class="fe-etat">Dépend de cette thanerie : ses taxes sont gérées par la thanerie</span></div>' :
        '<div class="fe-taxe"><small>Taxe de la semaine</small><b>' + (mt === null ? '—' : esc(fmtS(mt))) + '</b>' +
          '<span class="fe-etat">' + etat + (st.d ? ' · ' + esc(fmtS(st.d.recettes)) + (estThanerie(e) ? ' déclarés' : ' de recettes') : '') + '</span>' +
          (st.pt && st.d && num(st.pt.montant) !== num(st.d.taxe) ? '<span class="fe-etat">calculée : ' + esc(fmtS(st.d.taxe)) + '</span>' : '') + '</div>') +
        (estThanerie(e) ? (() => {
          const det = detailDe(st.d), ents = entsActives(e);
          const deps = (S.d.etablissements || []).filter(x => x.actif === '1' && x.thanerie === e.id);
          return '<div class="fe-ents"><small>Entreprises rattachées' + (ents.length + deps.length ? ' (' + (ents.length + deps.length) + ')' : '') + '</small>' +
            deps.map(x => '<div class="fe-ent-l"><button class="fe-ent" data-act="aller" data-p="entreprises" title="Entreprise de la Châtellerie qui dépend de cette thanerie"><span>🏪 ' + esc(x.nom) + (proprioDe(x) ? ' <small>👑 ' + esc(proprioDe(x)) + '</small>' : '') + '</span><b></b></button>' +
              (ed ? '<button class="fe-ent-x" data-act="detacherEnt" data-id="' + esc(x.id) + '" title="Détacher de la thanerie" aria-label="Détacher ' + esc(x.nom) + ' de la thanerie">✕</button>' : '') + '</div>').join('') +
            (ents.length || deps.length ? ents.map(r => { const x = ligneDe(det, r), pr = r.proprietaire_id && citoyen(r.proprietaire_id);
              return '<div class="fe-ent-l"><button class="fe-ent" data-act="entThan" data-id="' + id + '" data-e="' + esc(r.id) + '" title="Fiche de l\'entreprise"><span>' + esc(r.nom) + (pr ? ' <small>👑 ' + esc(pr.nom) + '</small>' : '') + '</span><b>' + (x ? esc(fmtS(x.montant)) : st.d ? '—' : '') + '</b></button>' +
                (ed ? '<button class="fe-ent-x" data-act="retirerEntThan" data-id="' + id + '" data-e="' + esc(r.id) + '" title="Retirer de la thanerie" aria-label="Retirer ' + esc(r.nom) + ' de la thanerie">✕</button>' : '') + '</div>'; }).join('')
              : '<div class="fe-ent vide">Aucune entreprise rattachée</div>') +
            (ed ? '<button class="btn lien fe-ajout" data-act="entThan" data-id="' + id + '" data-e="">+ Rattacher une entreprise</button>' : '') + '</div>';
        })() : '') +
        '<div class="fe-infos">' + (dep ? '' : '<span>Taux ' + tx + ' %' + (e.taux === '' ? ' (défaut)' : '') + '</span>') + (num(e.loyer) > 0 ? '<span>Loyer ' + esc(fmtS(e.loyer)) + ' · ' + (st.pl ? (num(st.pl.montant) > 0 ? 'prélevé ✓' : 'annulé') : 'auto') + '</span>' : '') + '</div>' +
        (nR ? '<button class="btn lien fe-retard" data-act="retardsEtab" data-id="' + id + '">⚠ ' + nR + ' semaine' + (nR > 1 ? 's' : '') + ' en retard</button>' : '') +
        (btns ? '<div class="fe-act">' + btns + '</div>' : '') +
        '<span class="fe-voir">Historique →</span></article>';
    });
    const nomP = cat === 'thanerie' ? 'Thaneries' : 'Entreprises', un = cat === 'thanerie' ? 'une thanerie' : 'une entreprise';
    $('page').innerHTML = entete(nomP, cat === 'thanerie' ? '' : 'Chaque semaine, les recettes déclarées donnent la taxe (' + taux + ' % par défaut, ou le taux propre à chacune). Le loyer, s\'il y en a un, est prélevé automatiquement chaque semaine et inscrit au trésor. On peut encaisser une taxe passée : change de semaine avec ◀ ou clique sur « en retard ».',
      selSemaine(page) + '<input class="recherche" data-f="' + page + '" placeholder="Chercher…" value="' + esc(S.f[page] || '') + '">' +
        (cat === 'entreprise' ? (() => { const tous = (S.d.etablissements || []).filter(e => e.categorie === 'entreprise'), n = f => tous.filter(f).length;
          return '<select class="mini" data-f="entRat" aria-label="Rattachement"><option value="">Toutes (' + tous.length + ')</option><option value="chat"' + (rat === 'chat' ? ' selected' : '') + '>🏰 Châtellerie (' + n(e => !thanerieDe(e)) + ')</option>' +
            (thans.length ? '<option value="than"' + (rat === 'than' ? ' selected' : '') + '>⚜ Toutes les thaneries (' + n(e => !!thanerieDe(e)) + ')</option>' + thans.map(t => '<option value="' + esc(t.id) + '"' + (rat === t.id ? ' selected' : '') + '>&nbsp;&nbsp;⚜ ' + esc(t.nom) + ' (' + n(e => e.thanerie === t.id) + ')</option>').join('') : '') + '</select>'; })() : '') + (cat === 'entreprise' ? '' : '<label class="case" style="margin:0"><input type="checkbox" data-act="inactifs" data-p="' + page + '"' + (inactifs ? ' checked' : '') + '> Fermées</label>') + (ed ? '<button class="btn or" data-act="etab" data-cat="' + cat + '">+ Ajouter ' + un + '</button>' : '')) +
      '<div class="chiffres"><div class="chiffre"><b>' + decl + ' / ' + es.filter(e => e.actif === '1' && !thanerieDe(e)).length + '</b><small>déclarations cette semaine</small></div><div class="chiffre"><b>' + esc(fmtS(taxeEnc)) + '</b><small>taxes encaissées</small></div><div class="chiffre' + (taxeDue ? ' alerte' : '') + '"><b>' + esc(fmtS(taxeDue)) + '</b><small>taxes déclarées à encaisser</small></div><div class="chiffre"><b>' + esc(fmtS(loyEnc)) + '</b><small>loyers prélevés cette semaine</small></div><div class="chiffre"><b>' + esc(fmtS(loyHebdo)) + '</b><small>loyers attendus chaque semaine (prélevés automatiquement)</small></div></div>' +
      barrePaye +
      (es.some(okPaye) ? '<div class="fiches-etab">' + cartes.filter((c, i) => okPaye(es[i])).join('') + '</div>' : vide(fPaye === 'paye' ? 'Personne n\'a encore payé la taxe de cette semaine.' : fPaye === 'impaye' ? 'Tout le monde a payé la taxe de cette semaine.' : rat ? 'Aucune entreprise rattachée ici.' : 'Aucun établissement pour l\'instant.'));
  }
  RENDUS.entreprises = () => rendreEtabs('entreprises', 'entreprise');
  RENDUS.thaneries = () => rendreEtabs('thaneries', 'thanerie');
  const etab = id => (S.d.etablissements || []).find(e => e.id === id);
  function ouvrirEtab(id, cat) {
    const e = id ? etab(id) : null; cat = e ? e.categorie : cat;
    const nomC = cat === 'thanerie' ? 'thanerie' : 'entreprise', ent = cat === 'entreprise';
    const cits = (S.d.citoyens || []).filter(c => c.actif === '1' || (e && (c.id === e.proprietaire_id || salariesDe(e).indexOf(c.id) >= 0))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const sal = salariesDe(e);
    fenetre({ titre: e ? e.nom : 'Nouvelle ' + nomC, large: ent, html:
      '<div class="rang">' + entree('et-nom', 'Nom', e && e.nom, 'maxlength="80"') + entree('et-type', cat === 'thanerie' ? 'Domaine (ferme, mine…)' : 'Activité (forge, auberge…)', e && e.type, 'maxlength="40"') + '</div>' +
      '<div class="rang">' + (ent ? champ('', 'Propriétaire (citoyen)', '<select id="et-prop-id"><option value="">— choisir un citoyen —</option>' + cits.map(c => '<option value="' + esc(c.id) + '"' + (e && e.proprietaire_id === c.id ? ' selected' : '') + '>' + esc(c.nom) + (c.fonction ? ' — ' + esc(c.fonction) : '') + '</option>').join('') + '</select>' +
          (e && e.proprietaire && !e.proprietaire_id ? '<small class="aide">Actuellement : « ' + esc(e.proprietaire) + ' » (pas encore relié à un citoyen)</small>' : ''))
        : champ('', 'Thane (citoyen)', '<select id="et-prop-id"><option value="">— choisir un citoyen —</option>' + cits.map(c => '<option value="' + esc(c.id) + '"' + (e && e.proprietaire_id === c.id ? ' selected' : '') + '>' + esc(c.nom) + (c.statut === 'noble' ? ' ⚜' : '') + (c.fonction ? ' — ' + esc(c.fonction) : '') + '</option>').join('') + '</select>' +
          (e && e.proprietaire && !e.proprietaire_id ? '<small class="aide">Actuellement : « ' + esc(e.proprietaire) + ' » (pas encore relié à un citoyen)</small>' : ''))) + entree('et-adresse', 'Adresse', e && e.adresse, 'maxlength="120"') + '</div>' +
      '<div class="rang">' + entree('et-taux', 'Taux de taxe (%)', e ? e.taux : '', 'type="number" min="0" max="100" step="0.5" placeholder="' + esc(S.d.reglages.taux_defaut) + ' (défaut)"') + entree('et-loyer', 'Loyer hebdomadaire (prélevé automatiquement)', e ? e.loyer : 0, 'type="number" min="0" step="1"') +
        entree('et-depuis', 'Redevable depuis', e ? e.depuis : semCour(), 'type="date"') + '</div>' +
      (ent ? champ('', 'Salariés (citoyens)', '<input class="recherche" id="et-sal-q" placeholder="Filtrer les citoyens…" style="width:100%;margin-bottom:6px"><div class="coches" id="et-sal">' + (cits.length ? cits.map(c => '<label class="' + (sal.indexOf(c.id) >= 0 ? 'on' : '') + '" data-n="' + esc(normal(c.nom + ' ' + (c.fonction || ''))) + '"><input type="checkbox" value="' + esc(c.id) + '"' + (sal.indexOf(c.id) >= 0 ? ' checked' : '') + '> ' + esc(c.nom) + (c.fonction ? ' <small style="color:var(--doux)">' + esc(c.fonction) + '</small>' : '') + '</label>').join('') : '<small class="aide">Aucun citoyen inscrit : inscrivez-les d\'abord dans Citoyenneté.</small>') + '</div><small class="aide" id="et-sal-nb"></small>') : '') +
      (ent ? (() => {
        const ths = (S.d.etablissements || []).filter(x => x.categorie === 'thanerie' && (x.actif === '1' || (e && e.thanerie === x.id))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
        return '<div class="dep-than">' + caseC('et-dep', 'Dépend d\'une thanerie (ses taxes sont gérées par la thanerie, pas par la Châtellerie)', !!(e && e.thanerie)) +
          '<div id="et-than-z"' + (e && e.thanerie ? '' : ' hidden') + '>' + choix('et-than', 'Thanerie', [['', '— choisir la thanerie —']].concat(ths.map(x => [x.id, x.nom])), e ? e.thanerie || '' : '') + '</div></div>';
      })() : '') +
      zone('et-note', 'Note', e && e.note, 'maxlength="1000"') + caseC('et-actif', 'En activité (décochez si l\'établissement a fermé)', e ? e.actif === '1' : true),
      ouvert: () => {
        if (ent && $('et-dep')) $('et-dep').addEventListener('change', () => { $('et-than-z').hidden = !val('et-dep'); });
        if (!ent || !$('et-sal')) return;
        const nb = () => { $('et-sal-nb').textContent = $('et-sal').querySelectorAll('input:checked').length + ' salarié(s) coché(s)'; };
        $('et-sal').addEventListener('change', ev => { ev.target.closest('label').classList.toggle('on', ev.target.checked); nb(); });
        $('et-sal-q').addEventListener('input', () => { const q = normal($('et-sal-q').value); $('et-sal').querySelectorAll('label').forEach(l => { l.hidden = !!q && l.dataset.n.indexOf(q) < 0; }); });
        nb();
      },
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        maj(await api('enregistrerEtablissement', { id: e ? e.id : '', categorie: cat, nom: val('et-nom'), type: val('et-type'), proprietaire: e ? e.proprietaire : '', proprietaire_id: val('et-prop-id'), salaries: ent && $('et-sal') ? [...$('et-sal').querySelectorAll('input:checked')].map(i => i.value) : undefined, adresse: val('et-adresse'), taux: val('et-taux'), loyer: val('et-loyer'), depuis: val('et-depuis'), note: val('et-note'), actif: val('et-actif'), thanerie: ent ? (val('et-dep') ? val('et-than') || '?' : '') : undefined }));
        toast('Enregistré.'); } }] });
  }
  /** Historique de toutes les taxes d'un établissement, semaine par semaine. */
  function ouvrirHistEtab(id) {
    const e = etab(id), ed = niv(e.categorie === 'thanerie' ? 'thaneries' : 'entreprises') >= 2;
    const fin = semCour(), ws = semaines(debutDe(e.depuis), fin).reverse();
    (S.d.declarations || []).filter(d => d.etablissement === id && ws.indexOf(d.semaine) < 0).forEach(d => ws.push(d.semaine));
    ws.sort().reverse();
    let tRec = 0, tTaxe = 0, tPaye = 0, nDecl = 0;
    const lignes = ws.map(s => {
      const st = etatEtab(e, s);
      if (st.d) { nDecl++; tRec += num(st.d.recettes); tTaxe += num(st.d.taxe); }
      if (st.pt) tPaye += num(st.pt.montant);
      const etat = st.pt ? '<span class="etat ok">✓ Encaissée</span>' + (st.pt.note && /Corrigé/.test(st.pt.note) ? ' <small title="' + esc(st.pt.note) + '">(corrigée)</small>' : '') : st.d ? '<span class="etat du">À encaisser</span>' : s < fin ? '<span class="etat retard">Non déclarée</span>' : '<span class="etat neutre">À déclarer</span>';
      const ds = ' data-id="' + esc(id) + '" data-s="' + s + '"';
      const act = !ed || e.actif !== '1' ? '' : st.pt ? '<button class="btn petit" data-act="corrTaxe"' + ds + '>Corriger</button>' : st.d ? '<button class="btn petit or" data-act="encTaxe"' + ds + '>Encaisser</button><button class="btn petit" data-act="declarer"' + ds + '>Corriger</button>' : '<button class="btn petit" data-act="declarer"' + ds + '>Déclarer</button>';
      return '<tr><td style="white-space:nowrap">' + esc(fmtCourt(s) + ' → ' + fmtCourt(ajout(s, 6))) + '<br><small>' + esc(dateUTC(s).getUTCFullYear()) + '</small></td><td class="num">' + (st.d ? esc(fmtS(st.d.recettes)) : '—') + '</td><td class="num">' + (st.d ? st.d.taux + ' %' : '—') + '</td><td class="num">' + (st.d ? esc(fmtS(st.d.taxe)) : '—') + '</td>' +
        '<td class="num recette">' + (st.pt ? esc(fmtS(st.pt.montant)) : '') + '</td><td>' + etat + (st.d ? '<br><small>déclarée par ' + esc(st.d.par) + ', ' + esc(st.d.le) + '</small>' : '') + '</td><td class="act">' + act + '</td></tr>' +
        (detailDe(st.d).length ? '<tr class="det-h"><td></td><td colspan="6">' + detailDe(st.d).map(x => '<span>' + esc(x.nom) + ' : <b>' + esc(fmtS(x.montant)) + '</b></span>').join('') + '</td></tr>' : '');
    });
    const parEnt = {}; ws.forEach(s => detailDe(etatEtab(e, s).d).forEach(x => { parEnt[x.nom] = (parEnt[x.nom] || 0) + num(x.montant); }));
    const slH = salariesDe(e).map(citoyen).filter(Boolean);
    fenetre({ titre: 'Historique des taxes — ' + e.nom, large: true, html: (!estThanerie(e) ? '<p>👑 Propriétaire : <b>' + esc(proprioDe(e) || '—') + '</b> · 👥 Salariés : ' + (slH.length ? esc(slH.map(c => c.nom + (c.fonction ? ' (' + c.fonction + ')' : '')).join(', ')) : 'aucun') + '</p>' : '') + '<p class="aide">' + esc([e.adresse, e.type, estThanerie(e) ? 'Thane : ' + (proprioDe(e) || '—') : ''].filter(Boolean).join(' · ')) + ' · ' + nDecl + ' déclaration(s) · ' + esc(fmtS(tPaye)) + ' encaissés au total</p>' +
      (ws.length ? '<div class="grand-livre livre">' + tableau([['Semaine'], ['Recettes', 'num'], ['Taux', 'num'], ['Taxe', 'num'], ['Payé', 'num'], ['État'], ['', 'act']], lignes,
        '<tr><td>Total</td><td class="num">' + esc(fmtS(tRec)) + '</td><td></td><td class="num">' + esc(fmtS(tTaxe)) + '</td><td class="num">' + esc(fmtS(tPaye)) + '</td><td colspan="2"></td></tr>') + '</div>' : vide('Aucune taxe pour l\'instant.')) +
      (Object.keys(parEnt).length ? '<h3 style="margin-top:16px">Prélevé par entreprise du domaine (toutes semaines)</h3>' + Object.keys(parEnt).sort((a, b) => parEnt[b] - parEnt[a]).map(n => '<div class="ligne-p"><span>' + esc(n) + '</span><b>' + esc(fmtS(parEnt[n])) + '</b></div>').join('') : ''),
      boutons: [{ t: '⬇ PDF', f: () => { telecharger('taxes-' + normal(e.nom).replace(/[^a-z0-9]+/g, '-') + '.csv', [['Semaine du', 'Recettes', 'Taux', 'Taxe', 'Payé', 'Déclarée par', 'Le', 'Détail par entreprise']].concat(ws.map(s => { const st = etatEtab(e, s); return [fmtJ(s), st.d ? num(st.d.recettes) : '', st.d ? num(st.d.taux) : '', st.d ? num(st.d.taxe) : '', st.pt ? num(st.pt.montant) : '', st.d ? st.d.par : '', st.d ? st.d.le : '', detailDe(st.d).map(x => x.nom + ' : ' + x.montant).join(' | ')]; }))); return false; } }, { t: 'Fermer', cls: 'or' }] });
    $('mg-corps').onclick = ev => { const b = ev.target.closest('[data-act]'); if (b) { fermer(); actions(b); } };
  }
  const jsonL = v => { try { const x = JSON.parse(v || '[]'); return Array.isArray(x) ? x : []; } catch (er) { return []; } };
  /** Entreprises rattachées à une thanerie : [{ id, nom, type, proprietaire_id, salaries, actif }]. */
  const entsDe = e => jsonL(e && e.entreprises).map((x, i) => typeof x === 'string' ? { id: 'n' + i, nom: x, salaries: [], actif: '1' } : x).filter(x => x && x.nom);
  const entsActives = e => entsDe(e).filter(x => x.actif !== '');
  const detailDe = d => jsonL(d && d.detail).filter(x => x && x.nom);
  /** Ligne du détail d'une déclaration qui concerne une entreprise rattachée (par identifiant, sinon par nom). */
  const ligneDe = (det, r) => det.find(x => x.id && x.id === r.id) || det.find(x => !x.id && normal(x.nom) === normal(r.nom));
  const estThanerie = e => e && e.categorie === 'thanerie';
  const salariesDe = e => jsonL(e && e.salaries).map(String);
  const citoyen = id => (S.d.citoyens || []).find(c => c.id === id);
  const proprioDe = e => { const c = e && e.proprietaire_id && citoyen(e.proprietaire_id); return c ? c.nom : (e && e.proprietaire) || ''; };
  /** Saisie d'une déclaration de thanerie : une ligne par entreprise du domaine, avec la taxe que la thanerie lui a prélevée. */
  function editeurDetail(e, d) {
    const det = detailDe(d), ents = entsActives(e);
    const lignes = ents.map(r => ({ id: r.id, nom: r.nom, fixe: true, m: (ligneDe(det, r) || {}).montant }));
    det.forEach(x => { if (!lignes.some(l => (x.id && l.id === x.id) || normal(l.nom) === normal(x.nom))) lignes.push({ id: x.id || '', nom: x.nom, fixe: true, m: x.montant }); });
    const ligne = (l) => '<div class="det-l" data-id="' + esc(l.id || '') + '">' + (l.fixe ? '<span class="det-nom fixe" data-nom="' + esc(l.nom) + '">' + esc(l.nom) + '</span>' : '<input class="det-nom" maxlength="80" placeholder="Nom de la nouvelle entreprise" aria-label="Entreprise">') +
      '<input class="det-mt" type="number" min="0" step="1" value="' + esc(l.m == null ? '' : l.m) + '" placeholder="0" aria-label="Taxe prélevée"><button type="button" class="btn petit det-x" title="Retirer cette ligne" aria-label="Retirer">×</button></div>';
    return '<div class="champ"><span>Détail par entreprise rattachée — à titre informatif (n\'entre pas dans le calcul)</span><div class="det-t" id="det-t">' + (lignes.length ? lignes.map(ligne).join('') : ligne({ fixe: false })) + '</div>' +
      '<button type="button" class="btn petit" id="det-plus">+ Une nouvelle entreprise</button></div>' +
      '<p class="det-total aide">Total versé par les entreprises (informatif) : <b id="det-somme">—</b></p>' +
      '<template id="det-modele">' + ligne({ fixe: false }) + '</template>';
  }
  function brancherDetail() {
    const t = $('det-t');
    const maj2 = () => { const l = lireDetail(), som = Math.round(l.reduce((a, x) => a + x.montant, 0) * 100) / 100; $('det-somme').textContent = fmtS(som); };
    t.addEventListener('input', maj2);
    t.addEventListener('click', ev => { const x = ev.target.closest('.det-x'); if (x) { x.closest('.det-l').remove(); maj2(); } });
    $('det-plus').addEventListener('click', () => { t.insertAdjacentHTML('beforeend', $('det-modele').innerHTML); t.lastElementChild.querySelector('.det-nom').focus(); });
    maj2();
  }
  const lireDetail = () => [...$('det-t').querySelectorAll('.det-l')].map(l => { const n = l.querySelector('.det-nom'); return { id: l.dataset.id && l.dataset.id[0] !== 'n' ? l.dataset.id : '', nom: (n.dataset.nom || n.value || '').trim(), montant: num(l.querySelector('.det-mt').value) }; }).filter(x => x.nom && x.montant > 0);
  /** Choix d'un propriétaire et de salariés parmi les citoyens. */
  function choixGens(pref, proprio, sal, garder) {
    const cits = (S.d.citoyens || []).filter(c => c.actif === '1' || garder.indexOf(c.id) >= 0).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    return champ('', 'Propriétaire (citoyen)', '<select id="' + pref + '-prop"><option value="">— choisir un citoyen —</option>' + cits.map(c => '<option value="' + esc(c.id) + '"' + (proprio === c.id ? ' selected' : '') + '>' + esc(c.nom) + (c.fonction ? ' — ' + esc(c.fonction) : '') + '</option>').join('') + '</select>') +
      champ('', 'Salariés (citoyens)', '<input class="recherche" id="' + pref + '-q" placeholder="Filtrer les citoyens…" style="width:100%;margin-bottom:6px"><div class="coches" id="' + pref + '-sal">' + (cits.length ? cits.map(c => '<label class="' + (sal.indexOf(c.id) >= 0 ? 'on' : '') + '" data-n="' + esc(normal(c.nom + ' ' + (c.fonction || ''))) + '"><input type="checkbox" value="' + esc(c.id) + '"' + (sal.indexOf(c.id) >= 0 ? ' checked' : '') + '> ' + esc(c.nom) + (c.fonction ? ' <small style="color:var(--doux)">' + esc(c.fonction) + '</small>' : '') + '</label>').join('') : '<small class="aide">Aucun citoyen inscrit : inscrivez-les d\'abord dans Citoyenneté.</small>') + '</div><small class="aide" id="' + pref + '-nb"></small>');
  }
  function brancherGens(pref) {
    const z = $(pref + '-sal'); if (!z) return;
    const nb = () => { $(pref + '-nb').textContent = z.querySelectorAll('input:checked').length + ' salarié(s) coché(s)'; };
    z.addEventListener('change', ev => { ev.target.closest('label').classList.toggle('on', ev.target.checked); nb(); });
    $(pref + '-q').addEventListener('input', () => { const q = normal($(pref + '-q').value); z.querySelectorAll('label').forEach(l => { l.hidden = !!q && l.dataset.n.indexOf(q) < 0; }); });
    nb();
  }
  const salCoches = pref => $(pref + '-sal') ? [...$(pref + '-sal').querySelectorAll('input:checked')].map(i => i.value) : [];
  /** Fiche d'une entreprise rattachée à une thanerie : propriétaire, salariés et taxes que la thanerie lui a prélevées. */
  /** Aperçu d'une entreprise rattachée (lecture) : propriétaire, salariés, taxes prélevées. « Modifier » ouvre la fiche. */
  function apercuEntThan(thId, entId) {
    const e = etab(thId), r = entsDe(e).find(x => x.id === entId), ed = niv('thaneries') >= 2;
    if (!r) return;
    const pr = r.proprietaire_id && citoyen(r.proprietaire_id), sl = (r.salaries || []).map(String).map(citoyen).filter(Boolean);
    const hist = (S.d.declarations || []).filter(d => d.etablissement === thId).map(d => ({ s: d.semaine, x: ligneDe(detailDe(d), r) })).filter(h => h.x).sort((a, b) => b.s.localeCompare(a.s));
    const tot = hist.reduce((t, h) => t + num(h.x.montant), 0), cette = hist.find(h => h.s === semCour());
    const personne = c => '<div class="ap-pers"><b>' + esc(c.nom) + '</b>' + (c.statut === 'noble' ? ' <span class="civ noble">⚜ Noble</span>' : '') + '<small>' + esc([c.fonction, c.ethnie].filter(Boolean).join(' · ') || '—') + '</small></div>';
    fenetre({ titre: r.nom, large: true, html:
      '<p class="aide">' + esc(r.type || 'Activité non renseignée') + ' · rattachée à la thanerie « ' + esc(e.nom) + ' »' + (proprioDe(e) ? ' (thane : ' + esc(proprioDe(e)) + ')' : '') + (r.actif === '' ? ' · <b>retirée</b>' : '') + '</p>' +
      '<div class="chiffres"><div class="chiffre"><b>' + (cette ? esc(fmtS(cette.x.montant)) : '—') + '</b><small>prélevé cette semaine</small></div><div class="chiffre"><b>' + esc(fmtS(tot)) + '</b><small>prélevé au total (' + hist.length + ' sem.)</small></div><div class="chiffre"><b>' + (sl.length + (pr ? 1 : 0)) + '</b><small>personne(s) : propriétaire et salariés</small></div></div>' +
      '<div class="grille deux"><section class="carte"><h3>👑 Propriétaire</h3>' + (pr ? personne(pr) : '<p class="aide">Non renseigné.</p>') + '</section>' +
      '<section class="carte"><h3>👥 Salariés (' + sl.length + ')</h3>' + (sl.length ? sl.map(personne).join('') : '<p class="aide">Aucun salarié.</p>') + '</section></div>' +
      '<h3 style="margin-top:14px">Taxes prélevées par la thanerie</h3>' + (hist.length ? '<div class="grand-livre livre">' + tableau([['Semaine'], ['Prélevé', 'num'], ['Déclaré par']], hist.map(h => { const d = (S.d.declarations || []).find(x => x.etablissement === thId && x.semaine === h.s);
        return '<tr><td>' + esc(fmtSem(h.s).replace(/^s/, 'S')) + '</td><td class="num recette">' + esc(fmtS(h.x.montant)) + '</td><td><small>' + esc(d ? d.par + ', ' + d.le : '') + '</small></td></tr>'; }),
        '<tr><td>Total</td><td class="num">' + esc(fmtS(tot)) + '</td><td></td></tr>') + '</div>' : vide('Aucune taxe prélevée pour l\'instant.')),
      boutons: (ed ? [{ t: 'Retirer de la thanerie', cls: 'danger gauche', confirmer: 'Retirer « ' + r.nom + ' » de la thanerie ? Son historique de taxes est conservé.', f: async () => { maj(await api('enregistrerEntThanerie', { etablissement: thId, ent: Object.assign({}, r, { actif: false }) })); toast('« ' + r.nom + ' » retirée de la thanerie.'); } },
        { t: '✎ Modifier', f: () => { ouvrirEntThan(thId, entId); return false; } }] : []).concat([{ t: 'Fermer', cls: 'or' }]) });
  }
  function ouvrirEntThan(thId, entId) {
    const e = etab(thId), r = entId ? entsDe(e).find(x => x.id === entId) : null, ed = niv('thaneries') >= 2;
    const sal = r ? (r.salaries || []).map(String) : [];
    const hist = r ? (S.d.declarations || []).filter(d => d.etablissement === thId).map(d => ({ s: d.semaine, x: ligneDe(detailDe(d), r) })).filter(h => h.x).sort((a, b) => b.s.localeCompare(a.s)) : [];
    const tot = hist.reduce((t, h) => t + num(h.x.montant), 0);
    fenetre({ titre: r ? 'Modifier — ' + r.nom : 'Rattacher une entreprise à ' + e.nom, large: true, html:
      '<p class="aide">Cette entreprise dépend de la thanerie « ' + esc(e.nom) + ' » : ses taxes sont prélevées par la thanerie, pas par la Châtellerie.</p>' +
      '<div class="rang">' + entree('rt-nom', 'Nom', r && r.nom, 'maxlength="80"' + (ed ? '' : ' disabled')) + entree('rt-type', 'Activité (moulin, taverne…)', r && r.type, 'maxlength="40"' + (ed ? '' : ' disabled')) + '</div>' +
      choixGens('rt', r ? r.proprietaire_id : '', sal, sal.concat(r && r.proprietaire_id ? [r.proprietaire_id] : [])) +
      (r && false ? '<h3 style="margin-top:14px">Taxes prélevées par la thanerie</h3>' + (hist.length ? '<div class="grand-livre livre">' + tableau([['Semaine'], ['Prélevé', 'num'], ['Déclaré par']], hist.map(h => { const d = (S.d.declarations || []).find(x => x.etablissement === thId && x.semaine === h.s);
          return '<tr><td>' + esc(fmtSem(h.s).replace(/^s/, 'S')) + '</td><td class="num recette">' + esc(fmtS(h.x.montant)) + '</td><td><small>' + esc(d ? d.par + ', ' + d.le : '') + '</small></td></tr>'; }),
          '<tr><td>Total — ' + hist.length + ' semaine(s)</td><td class="num">' + esc(fmtS(tot)) + '</td><td></td></tr>') + '</div>' : vide('Aucune taxe prélevée pour l\'instant. Elles se saisissent dans la déclaration de la thanerie.')) : ''),
      ouvert: () => brancherGens('rt'),
      boutons: (!ed ? [{ t: 'Fermer', cls: 'or' }] : (r ? [{ t: 'Retirer de la thanerie', cls: 'danger gauche', confirmer: 'Retirer « ' + r.nom + ' » de la thanerie ? Son historique de taxes est conservé.', f: async () => { maj(await api('enregistrerEntThanerie', { etablissement: thId, ent: Object.assign({}, r, { actif: false }) })); toast('Entreprise retirée.'); } }] : [])
        .concat([{ t: r ? '← Aperçu' : 'Annuler', f: r ? () => { apercuEntThan(thId, r.id); return false; } : undefined }, { t: 'Enregistrer', cls: 'or', f: async () => {
          const d = await api('enregistrerEntThanerie', { etablissement: thId, ent: { id: r ? r.id : '', nom: val('rt-nom'), type: val('rt-type'), proprietaire_id: val('rt-prop'), salaries: salCoches('rt') } });
          maj(d); toast('Entreprise enregistrée.');
          const n = entsDe(etab(thId)).find(x => normal(x.nom) === normal(val('rt-nom')));
          if (n) { apercuEntThan(thId, n.id); return false; } } }])) });
  }
  function ouvrirDeclaration(id, sem) {
    const e = etab(id), st = etatEtab(e, sem), taux = e.taux !== '' ? num(e.taux) : num(S.d.reglages.taux_defaut);
    const th = estThanerie(e);
    fenetre({ titre: 'Déclaration — ' + e.nom, large: th, html: '<p class="aide">' + esc(fmtSem(sem)) + ' · taux ' + taux + ' %</p>' +
      entree('de-rec', th ? 'Revenus totaux déclarés par la thanerie (septimes)' : 'Recettes de la semaine (septimes)', st.d ? st.d.recettes : '', 'type="number" min="0" step="1"') +
      (th ? '<p class="aide" style="margin-top:-4px">La taxe de la Châtellerie est calculée sur ce montant.</p>' + editeurDetail(e, st.d) : '') +
      '<p>Taxe due à la Châtellerie : <b id="de-taxe">—</b></p>' + caseC('de-enc', 'Encaisser la taxe maintenant', true),
      ouvert: () => { const c = () => { $('de-taxe').textContent = $('de-rec').value === '' ? '—' : fmtS(Math.round(num($('de-rec').value) * taux) / 100); }; $('de-rec').addEventListener('input', c); if (th) brancherDetail(); c(); },
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        if (val('de-rec') === '') throw new Error(th ? 'Indiquez le montant total déclaré par la thanerie.' : 'Indiquez les recettes.');
        maj(await api('declarer', { etablissement: id, semaine: sem, recettes: val('de-rec'), detail: th ? lireDetail() : undefined, encaisser: val('de-enc') }));
        toast(val('de-enc') ? 'Déclaration enregistrée et taxe encaissée.' : 'Déclaration enregistrée.'); } }] });   // la citoyenneté des salariés se paie à part, dans Citoyenneté
  }
  /** Corriger une taxe déjà encaissée : recettes déclarées et montant réellement payé. */
  function ouvrirCorrTaxe(id, sem) {
    const e = etab(id), st = etatEtab(e, sem), taux = st.d ? num(st.d.taux) : (e.taux !== '' ? num(e.taux) : num(S.d.reglages.taux_defaut));
    const calc = r => Math.round(num(r) * taux) / 100, th = estThanerie(e);
    fenetre({ titre: 'Corriger la taxe — ' + e.nom, large: th, html: '<p class="aide">' + esc(fmtSem(sem)) + ' · taux ' + taux + ' % · encaissée : <b>' + esc(fmtS(st.pt.montant)) + '</b> par ' + esc(st.pt.par) + ', ' + esc(st.pt.le) + '</p>' +
      '<div class="rang">' + entree('ct-rec', th ? 'Revenus totaux déclarés par la thanerie' : 'Recettes déclarées', st.d ? st.d.recettes : '', 'type="number" min="0" step="1"') + entree('ct-mt', 'Montant réellement payé', st.pt.montant, 'type="number" min="0" step="0.01"') + '</div>' +
      '<p>Taxe calculée sur les recettes : <b id="ct-calc">—</b> <button type="button" class="btn petit" id="ct-egal">Reprendre ce montant</button></p>' +
      (th ? editeurDetail(e, st.d) : '') +
      entree('ct-motif', 'Motif de la correction (facultatif)', '', 'maxlength="150" placeholder="Ex. : erreur de saisie, paiement partiel…"') +
      '<p class="aide">Le trésor et le livre de comptes sont corrigés aussi ; l\'ancien montant est gardé dans le journal.</p>',
      ouvert: () => {
        let lie = !st.d || num(st.pt.montant) === num(st.d.taxe);   // le montant suit les recettes tant qu'on ne l'a pas changé à la main
        const c = () => { const v = calc($('ct-rec').value); $('ct-calc').textContent = $('ct-rec').value === '' ? '—' : fmtS(v); if (lie && $('ct-rec').value !== '') $('ct-mt').value = v; };
        $('ct-rec').addEventListener('input', c); $('ct-mt').addEventListener('input', () => { lie = false; });
        $('ct-egal').addEventListener('click', () => { lie = true; c(); }); if (th) brancherDetail(); c();
      },
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer la correction', cls: 'or', f: async () => {
        if (val('ct-rec') === '') throw new Error('Indiquez les recettes.');
        maj(await api('corrigerTaxe', { etablissement: id, semaine: sem, recettes: val('ct-rec'), detail: th ? lireDetail() : undefined, montant: val('ct-mt'), motif: val('ct-motif') }));
        toast('Taxe corrigée : ' + fmtS(val('ct-mt')) + '.'); } }] });
  }
  async function encaisserEtab(id, sem, quoi) {
    const e = etab(id), st = etatEtab(e, sem);
    if (quoi !== 'taxe') return;   // les loyers sont prélevés automatiquement
    const mt = st.d.taxe;
    if (!confirm('Encaisser la taxe de « ' + e.nom + ' » : ' + fmtS(mt) + ' (' + fmtSem(sem) + ') ?')) return;
    try { maj(await api('encaisserEtablissement', { etablissement: id, semaine: sem, quoi })); toast('Encaissé : ' + fmtS(mt) + '.'); } catch (x) { toast(msg(x), true); }
  }
  function ouvrirRetardsEtab(id) {
    const e = etab(id), r = retardsEtab(e), ed = niv(e.categorie === 'thanerie' ? 'thaneries' : 'entreprises') >= 2;
    const toutes = r.taxes.slice().sort().reverse();
    fenetre({ titre: 'Retards — ' + e.nom, large: true, html: toutes.length ? tableau([['Semaine'], ['Taxe'], ['Loyer (auto)'], ['', 'act']], toutes.map(s => {
      const st = etatEtab(e, s);
      return '<tr><td>' + esc(fmtSem(s)) + '</td><td>' + (st.pt ? '<span class="etat ok">✓</span>' : st.d ? '<span class="etat du">Déclarée : ' + esc(fmtS(st.d.taxe)) + '</span>' : '<span class="etat retard">Non déclarée</span>') + '</td><td>' + etatLoyer(st.pl) + '</td><td class="act">' +
        (ed && !st.pt ? '<button class="btn petit" data-act="declarer" data-id="' + esc(e.id) + '" data-s="' + s + '">' + (st.d ? 'Corriger' : 'Déclarer') + '</button>' : '') + (ed && st.d && !st.pt ? '<button class="btn petit or" data-act="encTaxe" data-id="' + esc(e.id) + '" data-s="' + s + '">Taxe</button>' : '') + '' + '</td></tr>';
    })) : vide('Aucun retard.'), boutons: [{ t: 'Fermer' }] });
    $('mg-corps').onclick = ev => { const b = ev.target.closest('[data-act]'); if (b) { fermer(); actions(b); } };
  }

  // ---------- Maisons : liste des habitations, louées ou libres ----------
  /** Types de propriétaire : citoyen et entreprise (fixes), puis les types libres réglés sur la page (clan, guilde, temple…). */
  const typesLibres = () => S.d.typesProprio || [{ id: 'clan', nom: 'Clan', icone: '⚔️' }];
  const typesProprio = () => { const o = { citoyen: ['👤', 'Citoyen'], entreprise: ['🏪', 'Entreprise'] }; typesLibres().forEach(t => { o[t.id] = [t.icone, t.nom]; }); return o; };
  const entLieu = id => id ? (S.d.entreprisesLieux || []).find(e => e.id === id) : null;
  /** Ce qu'on affiche d'une habitation : si une entreprise y est installée, son nom et son loyer font foi. */
  const infoLieu = h => {
    const e = entLieu(h.etab), louee = h.actif === '1';
    const type = e ? 'entreprise' : h.proprio_type || (louee && h.occupant ? 'citoyen' : '');
    return { nom: h.nom, louee, type, proprio: e ? e.nom : h.occupant || '', loyer: e ? num(e.loyer) : num(h.loyer), ent: e,
      portes: num(h.portes), tonneaux: num(h.tonneaux), doleance: !e && h.paiement === 'doleance' };
  };
  /** Loyer « à payer aux doléances » : semaines non réglées depuis la location (dans les 6 semaines gardées en historique). */
  const retardLoyer = h => {
    const L = infoLieu(h);
    if (!L.louee || !L.doleance || !L.loyer) return [];
    const debut = [lundi(h.depuis || semCour()), ajout(semCour(), -35)].sort().pop();
    return semaines(debut, semCour()).filter(s => !paiement('loyer_maison', h.id, s));
  };
  const nomsConnus = type => [...new Set((S.d.maisons || []).filter(h => h.proprio_type === type && h.occupant).map(h => h.occupant))].sort((a, b) => a.localeCompare(b, 'fr'));
  RENDUS.maisons = () => {
    const ed = niv('maisons') >= 2, toutes = (S.d.maisons || []).map(h => ({ h, L: infoLieu(h) }));
    const louees = toutes.filter(x => x.L.louee), q = normal(S.f.mq || '');
    const F = { tous: ['Toutes', () => true], louees: ['Louées', x => x.L.louee], libres: ['Libres', x => !x.L.louee], doleance: ['📜 Aux doléances', x => x.L.louee && x.L.doleance], retard: ['En retard', x => retardLoyer(x.h).length > 0] };
    const f = F[S.f.mFiltre] ? S.f.mFiltre : 'tous';
    const liste = toutes.filter(F[f][1]).filter(x => !q || normal(x.L.nom + ' ' + x.L.proprio).indexOf(q) >= 0)
      .sort((a, b) => a.L.nom.localeCompare(b.L.nom, 'fr', { numeric: true }));
    const attendu = louees.reduce((t, x) => t + x.L.loyer, 0);
    const lignes = liste.map(({ h, L }) => {
      const t = typesProprio()[L.type];
      return '<tr' + (L.louee ? '' : ' class="hab-libre"') + '><td><b>' + esc(L.nom) + '</b></td>' +
        '<td class="td-bascule"><button class="bascule' + (L.louee ? ' on' : '') + '" role="switch" aria-checked="' + L.louee + '"' + (ed ? '' : ' disabled') + ' data-act="mLouer" data-id="' + esc(h.id) + '" title="' + (L.louee ? 'Louée — cliquer pour la libérer' : 'Libre — cliquer pour la louer') + '"><span></span></button> <small>' + (L.louee ? 'Oui' : 'Non') + '</small></td>' +
        '<td>' + (L.louee ? (t ? '<span class="type-pr" title="' + t[1] + '">' + t[0] + '</span> ' : '') + esc(L.proprio || '—') + (t ? ' <small>· ' + t[1] + '</small>' : '') : '<small>—</small>') + '</td>' +
        '<td class="num">' + (L.loyer ? esc(fmtS(L.loyer)) : '—') + '</td>' +
        '<td>' + (!L.louee || !L.loyer ? '<small>—</small>' : L.ent ? '<small title="Loyer de l\'entreprise">🔁 Auto (entreprise)</small>' : !L.doleance ? '<span class="pm-mode auto" title="Prélevé automatiquement chaque lundi">🔁 Automatique</span>'
          : (() => { const r = retardLoyer(h); return '<span class="pm-mode dol" title="L\'occupant vient payer aux doléances">📜 Doléances</span> ' + (r.length ? '<span class="etat retard">' + r.length + ' sem. (' + esc(fmtS(r.length * L.loyer)) + ')</span>' : '<span class="etat ok">à jour</span>') +
            (ed ? ' <button class="btn petit or" data-act="mEnc" data-id="' + esc(h.id) + '">Encaisser</button>' : ''); })()) + '</td>' +
        '<td class="num">' + (L.portes || '—') + '</td><td class="num">' + (L.tonneaux || '—') + '</td>' +
        (ed ? '<td class="act"><button class="btn petit" data-act="maison" data-id="' + esc(h.id) + '">Modifier</button></td>' : '') + '</tr>';
    });
    $('page').innerHTML = entete('Maisons', 'Les habitations de la châtellerie. Pour chaque habitation louée, le loyer est soit prélevé automatiquement chaque lundi, soit payé par l\'occupant aux doléances.',
        '<input id="mq" class="recherche" type="search" placeholder="Chercher une habitation, un propriétaire…" value="' + esc(S.f.mq || '') + '">' + (ed ? '<button class="btn" data-act="typesProprio" title="Clan, guilde, temple…">⚙ Types de propriétaire</button><button class="btn or" data-act="maison">+ Ajouter une habitation</button>' : '')) +
      '<div class="chiffres"><div class="chiffre"><b>' + louees.length + ' / ' + toutes.length + '</b><small>habitations louées</small></div>' +
        '<div class="chiffre"><b>' + esc(fmtS(attendu)) + '</b><small>de loyers chaque semaine' + (louees.some(x => x.L.doleance) ? ' (dont ' + esc(fmtS(louees.filter(x => x.L.doleance).reduce((t, x) => t + x.L.loyer, 0))) + ' aux doléances)' : '') + '</small></div>' +
        (() => { const r = louees.filter(x => retardLoyer(x.h).length); return r.length ? '<div class="chiffre alerte"><b>' + r.length + '</b><small>loyer(s) en retard aux doléances · ' + esc(fmtS(r.reduce((t, x) => t + retardLoyer(x.h).length * x.L.loyer, 0))) + '</small></div>' : ''; })() +
        '<div class="chiffre"><b>' + toutes.reduce((t, x) => t + x.L.portes, 0) + '</b><small>portes</small></div>' +
        '<div class="chiffre"><b>' + toutes.reduce((t, x) => t + x.L.tonneaux, 0) + '</b><small>tonneaux</small></div></div>' +
      '<div class="pl-filtres">' + Object.keys(F).map(k => '<button class="pl-filtre' + (k === f ? ' on' : '') + '" data-act="mFiltre" data-v="' + k + '">' + F[k][0] + ' <small>' + toutes.filter(F[k][1]).length + '</small></button>').join('') + '</div>' +
      (lignes.length ? tableau([['Habitation'], ['Louée'], ['Propriétaire'], ['Loyer / sem.', 'num'], ['Paiement du loyer'], ['Portes', 'num'], ['Tonneaux', 'num']].concat(ed ? [['', 'act']] : []), lignes)
        : vide('Aucune habitation' + (q ? ' ne correspond à la recherche.' : '.')));
    const mq = $('mq');
    if (mq) mq.addEventListener('input', () => { S.f.mq = mq.value; const p = mq.selectionStart; dessiner(); const n = $('mq'); if (n) { n.focus(); n.setSelectionRange(p, p); } });
  };
  /** Fiche d'une habitation. `louer` : ouverte depuis l'interrupteur pour la mettre en location. */
  function ouvrirMaison(id, louer) {
    const h = id ? S.d.maisons.find(x => x.id === id) : null, L = h ? infoLieu(h) : null;
    const louee = louer || (L ? L.louee : false), type = (L && L.type) || 'citoyen';
    const ents = (S.d.entreprisesLieux || []).slice().sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
    const TP = typesProprio(), libre = t => t !== 'citoyen' && t !== 'entreprise';
    fenetre({ titre: h ? h.nom : 'Nouvelle habitation', html:
      entree('ho-nom', 'Nom de l\'habitation', h && h.nom, 'maxlength="80" placeholder="Ex. : Maison de Bolli"') +
      caseC('ho-louee', 'Louée', louee) +
      '<div id="ho-loc">' +
        choix('ho-type', 'Le propriétaire est', Object.keys(TP).map(k => [k, TP[k][0] + ' ' + TP[k][1]]).concat(TP[type] ? [] : [[type, '🏷️ ' + type]]), type) +
        '<div id="ho-p-citoyen">' + champ('', 'Nom du citoyen', '<input id="ho-cit" list="ho-cits" maxlength="60" value="' + esc(type === 'citoyen' && L ? L.proprio : '') + '" placeholder="Choisir dans la liste ou taper un nom"><datalist id="ho-cits">' + (S.d.citoyens || []).filter(c => c.actif === '1').map(c => '<option value="' + esc(c.nom) + '">').join('') + '</datalist>') + '</div>' +
        '<div id="ho-p-entreprise">' + choix('ho-ent', 'Entreprise', [['', '— Choisir une entreprise —']].concat(ents.map(e => [e.id, e.nom + (e.type ? ' (' + e.type + ')' : '')])), L && L.ent ? L.ent.id : '') + '</div>' +
        '<div id="ho-p-libre">' + champ('', 'Nom', '<input id="ho-lib" list="ho-libs" maxlength="60" value="' + esc(libre(type) && L ? L.proprio : '') + '"><datalist id="ho-libs"></datalist>') + '</div>' +
      '</div>' +
      '<div class="rang">' + entree('ho-loyer', 'Loyer par semaine (septimes)', L ? L.loyer : 0, 'type="number" min="0" step="1"') +
        entree('ho-portes', 'Portes', L ? L.portes : 0, 'type="number" min="0" step="1"') + entree('ho-ton', 'Tonneaux', L ? L.tonneaux : 0, 'type="number" min="0" step="1"') + '</div>' +
      '<div id="ho-pm">' + choix('ho-paie', 'Paiement du loyer', [['', '🔁 Prélèvement automatique chaque lundi'], ['doleance', '📜 À payer aux doléances (l\'occupant vient payer)']], h && h.paiement === 'doleance' ? 'doleance' : '') + '</div>' +
      '<p class="aide" id="ho-info"></p>',
      boutons: (h ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer « ' + h.nom + ' » de la liste des habitations ?', f: async () => { maj(await api('supprimerMaison', { id: h.id })); toast('Habitation supprimée.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
          const t = val('ho-type'), lou = val('ho-louee');
          maj(await api('enregistrerMaison', { id: h ? h.id : '', nom: val('ho-nom'), louee: lou, proprio_type: t,
            proprietaire: t === 'citoyen' ? val('ho-cit') : libre(t) ? val('ho-lib') : '', etab: t === 'entreprise' ? val('ho-ent') : '',
            loyer: val('ho-loyer'), portes: val('ho-portes'), tonneaux: val('ho-ton'), paiement: val('ho-paie') }));
          toast(lou ? 'Habitation louée enregistrée.' : 'Habitation enregistrée.');
        } }]),
      ouvert: () => {
        const maj2 = () => {
          const lou = val('ho-louee'), t = val('ho-type');
          $('ho-loc').hidden = !lou;
          $('ho-p-citoyen').hidden = t !== 'citoyen'; $('ho-p-entreprise').hidden = t !== 'entreprise'; $('ho-p-libre').hidden = !libre(t);
          if (libre(t)) { $('ho-lib').previousElementSibling.textContent = 'Nom (' + ((TP[t] || [])[1] || t).toLowerCase() + ')'; $('ho-libs').innerHTML = nomsConnus(t).map(c => '<option value="' + esc(c) + '">').join(''); }
          const e = lou && t === 'entreprise' ? entLieu(val('ho-ent')) : null;
          $('ho-pm').hidden = !lou || t === 'entreprise';
          $('ho-info').textContent = !lou ? 'Habitation libre : aucun loyer n\'est prélevé.'
            : e ? 'Le loyer sera celui de l\'entreprise « ' + e.nom + ' » (sa carte dans l\'onglet Entreprises est mise à jour), prélevé chaque lundi.'
            : val('ho-paie') === 'doleance' ? 'L\'occupant vient payer son loyer aux doléances : encaissez-le avec le bouton « Encaisser » de la liste. Les semaines non payées apparaissent en retard.'
            : 'Le loyer est prélevé automatiquement chaque lundi.';
        };
        $('ho-ent').addEventListener('change', () => { const e = entLieu(val('ho-ent')); if (e && num(e.loyer)) $('ho-loyer').value = num(e.loyer); maj2(); });
        ['ho-louee', 'ho-type', 'ho-paie'].forEach(k => $(k).addEventListener('change', maj2));
        maj2();
        if (louer) { const c = $(type === 'entreprise' ? 'ho-ent' : libre(type) ? 'ho-lib' : 'ho-cit'); if (c) c.focus(); }
      } });
  }
  /** Loyer payé aux doléances : on choisit les semaines réglées par l'occupant. */
  function encaisserLoyer(id) {
    const h = (S.d.maisons || []).find(x => x.id === id); if (!h) return;
    const L = infoLieu(h), debut = [lundi(h.depuis || semCour()), ajout(semCour(), -35)].sort().pop();
    fenetre({ titre: 'Loyer — ' + h.nom + (L.proprio ? ' (' + L.proprio + ')' : ''), html: choixSemaines('loyer_maison', h.id, debut, L.loyer, 8) + entree('cs-note', 'Note (facultatif)', '', 'maxlength="200"'),
      ouvert: () => brancherSemaines(L.loyer),
      boutons: [{ t: 'Annuler' }, { t: 'Encaisser', cls: 'or', f: async () => { const s = semainesCochees(); if (!s.length) throw new Error('Cochez au moins une semaine.'); maj(await api('encaisserLoyerMaison', { maison: id, semaines: s, note: val('cs-note') })); toast('Loyer encaissé : ' + s.length + ' semaine(s), ' + fmtS(s.length * L.loyer) + '.'); } }] });
  }
  /** Types de propriétaire libres (clan, guilde, temple…) : nom libre, comme pour un clan. */
  function ouvrirTypesProprio() {
    const ligne = t => '<div class="tp-l" data-id="' + esc(t.id || '') + '"><input class="tp-i" maxlength="8" value="' + esc(t.icone || '🏷️') + '" aria-label="Icône"><input class="tp-n" maxlength="30" value="' + esc(t.nom || '') + '" placeholder="Ex. Guilde" aria-label="Nom du type"><button type="button" class="btn petit tp-x" aria-label="Retirer">✕</button></div>';
    fenetre({ titre: '⚙ Types de propriétaire', html:
      '<p class="aide">👤 Citoyen et 🏪 Entreprise sont toujours proposés. Ajoutez ici les autres (clan, guilde, temple…) : on y tape simplement le nom du propriétaire. Une icône est un emoji.</p>' +
      '<div id="tp-ls">' + typesLibres().map(ligne).join('') + '</div><button type="button" class="btn petit" id="tp-plus">+ Type</button>',
      ouvert: () => {
        $('tp-ls').addEventListener('click', e => { if (e.target.closest('.tp-x')) e.target.closest('.tp-l').remove(); });
        $('tp-plus').addEventListener('click', () => { $('tp-ls').insertAdjacentHTML('beforeend', ligne({})); $('tp-ls').lastElementChild.querySelector('.tp-n').focus(); });
      },
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        const types = [...document.querySelectorAll('#tp-ls .tp-l')].map(l => ({ id: l.dataset.id, icone: l.querySelector('.tp-i').value, nom: l.querySelector('.tp-n').value })).filter(t => t.nom.trim());
        maj(await api('enregistrerTypesProprio', { types })); toast('Types de propriétaire enregistrés.');
      } }] });
  }
  /** Interrupteur « Louée » : libérer directement, ou ouvrir la fiche pour renseigner le propriétaire. */
  async function basculerLocation(id) {
    const h = S.d.maisons.find(x => x.id === id), L = infoLieu(h);
    if (!L.louee) return ouvrirMaison(id, true);
    if (!confirm('Libérer « ' + h.nom + ' » ?\nLe propriétaire (' + (L.proprio || '—') + ') est retiré et le loyer ne sera plus prélevé.')) return;
    maj(await api('enregistrerMaison', { id, nom: h.nom, louee: false, loyer: L.loyer, portes: L.portes, tonneaux: L.tonneaux }));
    toast('« ' + h.nom + ' » est libre.');
  }
  /** Choix des semaines à régler (passées en retard et à venir). */
  function choixSemaines(type, cible, debut, montant, suivantes) {
    const ws = semaines(debut, ajout(semCour(), 7 * suivantes));
    const retard = ws.filter(s => s < semCour() && !paiement(type, cible, s));
    const premieres = ws.filter(s => !paiement(type, cible, s)).slice(0, 1);
    return '<p class="aide">' + esc(fmtS(montant)) + ' par semaine. Les semaines grisées sont déjà réglées.</p>' +
      '<div class="boutons" style="justify-content:flex-start;margin:0 0 8px">' + [1, 2, 4, 8].map(n => '<button type="button" class="btn petit" data-n="' + n + '">' + n + ' sem.</button>').join('') + (retard.length ? '<button type="button" class="btn petit" data-n="retard">Tout le retard (' + retard.length + ')</button>' : '') + '<button type="button" class="btn petit" data-n="0">Aucune</button></div>' +
      '<div class="semaines-c defile" id="cs-liste" style="max-height:300px">' + ws.slice().reverse().map(s => { const p = paiement(type, cible, s);
        return '<label class="' + (p ? 'paye' : s < semCour() ? 'retard' : '') + '"><input type="checkbox" value="' + s + '"' + (p ? ' disabled checked' : premieres.indexOf(s) >= 0 ? ' checked' : '') + '> ' + esc(fmtCourt(s)) + (s === semCour() ? ' <small>(en cours)</small>' : '') + '</label>'; }).join('') + '</div>' +
      '<p>Total : <b id="cs-total"></b></p>';
  }
  function brancherSemaines(montant) {
    const tot = () => { const n = $('cs-liste').querySelectorAll('input:checked:not(:disabled)').length; $('cs-total').textContent = n + ' semaine(s) — ' + fmtS(n * montant); };
    $('cs-liste').addEventListener('change', tot);
    $('mg-corps').querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => {
      const libres = [...$('cs-liste').querySelectorAll('input:not(:disabled)')].reverse();
      libres.forEach(i => { i.checked = false; });
      if (b.dataset.n === 'retard') libres.filter(i => i.closest('label').classList.contains('retard')).forEach(i => { i.checked = true; });
      else libres.slice(0, Number(b.dataset.n)).forEach(i => { i.checked = true; });
      tot();
    }));
    tot();
  }
  const semainesCochees = () => [...$('cs-liste').querySelectorAll('input:checked:not(:disabled)')].map(i => i.value);

  // ---------- Citoyenneté ----------
  /** Citoyens rattachés à une thanerie : ils paient leur citoyenneté au thane, qui vient recenser chaque semaine qui a payé. */
  const thanDe = c => c && c.thanerie ? (S.d.thanCit || []).find(t => t.id === c.thanerie) || { id: c.thanerie, nom: '?', thane: '' } : null;
  const recensement = (th, sem) => (S.d.recensements || []).find(r => r.thanerie === th && r.semaine === sem) || null;
  /** État d'une semaine pour un citoyen de thanerie : 'paye' | 'manque' (recensé, pas payé) | 'nonrec' (pas encore recensé). */
  const semThane = (c, sem) => { const r = recensement(c.thanerie, sem); return !r ? 'nonrec' : r.payes.indexOf(c.id) >= 0 ? 'paye' : 'manque'; };
  const tousThan = th => (S.d.citoyens || []).filter(c => c.actif === '1' && c.thanerie === th);   // y compris les membres de la cour
  const rattaches = th => (S.d.citoyens || []).filter(c => c.actif === '1' && c.thanerie === th && c.cour !== '1').sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  function etatThane(c) {
    const ws = semaines(debutDe(c.depuis), semCour());
    return { manque: ws.filter(s => semThane(c, s) === 'manque'), derniere: ws.slice().reverse().find(s => recensement(c.thanerie, s)) || '' };
  }
  /** Semaines écoulées impayées d'affilée (les plus récentes), comptées comme le serveur pour la radiation automatique. */
  function impayesSuite(c) {
    if (c.actif !== '1' || c.garde === '1' || c.cour === '1') return 0;
    const debut = [debutDe(c.depuis), c.reprise ? lundi(c.reprise) : ''].sort().pop();
    let n = 0;
    for (let s = ajout(semCour(), -7); s >= debut && n < 4; s = ajout(s, -7)) {
      const nonPaye = c.thanerie ? semThane(c, s) === 'manque' : montantCit(c) > 0 && !paiement('citoyennete', c.id, s);
      if (!nonPaye) break; n++;
    }
    return n;
  }
  const alerteRadiation = c => impayesSuite(c) === 3 ? ' · <b class="negatif">⚠ 3 semaines sans payer : carte radiée lundi s\'il ne paie pas cette semaine</b>' : '';
  const boutonBan = c => c.banni === '1' ? '<button class="btn petit" data-act="leverBan" data-id="' + esc(c.id) + '" title="Lever le bannissement">Lever le bannissement</button>'
    : '<button class="btn petit danger" data-act="bannir" data-id="' + esc(c.id) + '" title="Bannir de la Châtellerie">⛔ Bannir</button>';
  function bannirCit(id) {
    const c = (S.d.citoyens || []).find(x => x.id === id); if (!c) return;
    fenetre({ titre: '⛔ Bannir ' + c.nom, html: '<p class="aide">Sa carte reste dans la liste, en rouge, avec le motif. Il ne paie plus de citoyenneté et on ne pourra plus l\'inscrire (ni le réinscrire) tant que le bannissement n\'est pas levé.</p>' +
      zone('ban-motif', 'Motif du bannissement', '', 'maxlength="300" placeholder="Ex. : trahison envers le Jarl"'),
      boutons: [{ t: 'Annuler' }, { t: '⛔ Bannir', cls: 'danger', f: async () => { if (!val('ban-motif')) throw new Error('Indiquez le motif.'); maj(await api('bannirCitoyen', { id, motif: val('ban-motif') })); toast(c.nom + ' est banni de la Châtellerie.'); } }] });
  }
  function leverBan(id) {
    const c = (S.d.citoyens || []).find(x => x.id === id); if (!c) return;
    fenetre({ titre: 'Lever le bannissement de ' + c.nom, html: '<p>Banni le ' + esc(fmtJ(c.ban_le)) + (c.ban_par ? ' par ' + esc(c.ban_par) : '') + ' · ' + esc(c.ban_motif || '') + '</p><p class="aide">Il ne sera pas réinscrit d\'office : ouvrez ensuite sa fiche et cochez « Citoyen actif » pour lui rendre sa carte.</p>',
      boutons: [{ t: 'Annuler' }, { t: 'Lever le bannissement', cls: 'or', f: async () => { maj(await api('leverBannissement', { id })); toast('Bannissement de ' + c.nom + ' levé.'); } }] });
  }
  RENDUS.citoyennete = () => {
    const ed = niv('citoyennete') >= 2, q = normal(S.f.cit || ''), inactifs = !!S.f.citIn, sc = semCour();
    const cs = (S.d.citoyens || []).filter(c => (inactifs || c.actif === '1' || c.banni === '1') && (!q || normal([c.nom, c.note, c.ethnie, c.fonction, statutCiv(c), (clanDe(c) || {}).nom || '', c.garde === '1' ? 'garde' : '', c.cour === '1' ? 'cour' : '', (thanDe(c) || {}).nom || ''].join(' ')).indexOf(q) >= 0));
    const tri = S.f.ctri || lireLocal('chat-ctri') || 'nom', et = {};
    const nomThanTri = c => c.thanerie ? (thanDe(c) || {}).nom || '?' : '';   // les thaneries d'abord, la Châtellerie en dernier
    cs.forEach(c => { et[c.id] = etatCit(c); });
    const parNom = (a, b) => a.nom.localeCompare(b.nom, 'fr');
    const TRIS = {
      nom: parNom,
      nomZ: (a, b) => parNom(b, a),
      retard: (a, b) => et[b.id].retard.length * montantCit(b) - et[a.id].retard.length * montantCit(a) || parNom(a, b),
      jusqu: (a, b) => (et[a.id].jusqu || '0').localeCompare(et[b.id].jusqu || '0') || parNom(a, b),
      jusquZ: (a, b) => (et[b.id].jusqu || '0').localeCompare(et[a.id].jusqu || '0') || parNom(a, b),
      montant: (a, b) => montantCit(b) - montantCit(a) || parNom(a, b),
      depuis: (a, b) => String(premiereDe(b) || '').localeCompare(String(premiereDe(a) || '')) || parNom(a, b),
      anciens: (a, b) => String(premiereDe(a) || '').localeCompare(String(premiereDe(b) || '')) || parNom(a, b),
      fonction: (a, b) => (a.fonction || '~').localeCompare(b.fonction || '~', 'fr') || parNom(a, b),
      thanerie: (a, b) => (a.thanerie ? 0 : 1) - (b.thanerie ? 0 : 1) || nomThanTri(a).localeCompare(nomThanTri(b), 'fr') || parNom(a, b)
    };
    cs.sort(TRIS[tri] || parNom);
    /** Tri « Par thanerie » : un bloc par thanerie, puis les citoyens qui paient à la Châtellerie. */
    const groupesThan = l => { const g = []; l.forEach(c => { const k = c.thanerie || ''; let x = g.find(y => y.k === k); if (!x) { x = { k, l: [] }; g.push(x); } x.l.push(c); });
      g.forEach(x => { const t = x.k ? thanDe({ thanerie: x.k }) : null; x.titre = (t ? '⚜ ' + esc(t.nom) + (t.thane ? ' <small>thane : ' + esc(t.thane) + '</small>' : '') : '🏰 La Châtellerie') + ' <small>· ' + x.l.length + ' citoyen' + (x.l.length > 1 ? 's' : '') + '</small>'; }); return g; };
    const fciv = S.f.cciv || '', feth = S.f.ceth || '', ethniesL = [...new Set((S.d.citoyens || []).map(c => c.ethnie).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'fr'));
    const fin = ajout(sc, 6), vue = S.f.cvue || lireLocal('chat-cvue') || 'fiches', fe = S.f.cetat || '';
    const classe = c => { const e = et[c.id]; return c.banni === '1' ? 'banni' : c.actif !== '1' ? (c.radie ? 'radie' : 'parti') : c.cour === '1' ? 'cour' : c.thanerie ? 'thane' : !montantCit(c) ? 'exempt' : e.retard.length ? 'retard' : !e.jusqu || e.jusqu < fin ? 'du' : e.jusqu < ajout(fin, 14) ? 'bientot' : 'ok'; };
    let enRetard = 0, du = 0, semaineEnc = 0;
    const nb = { ok: 0, bientot: 0, du: 0, retard: 0, parti: 0, radie: 0, banni: 0, exempt: 0, thane: 0, cour: 0 };
    cs.forEach(c => { const e = et[c.id], m = montantCit(c); nb[classe(c)]++; if (e.retard.length) { enRetard++; du += e.retard.length * m; } const p = paiement('citoyennete', c.id, sc); if (p) semaineEnc += num(p.montant); });
    const fclan = S.f.cclan || '';
    const nonPaye = c => c.actif === '1' && c.banni !== '1' && !c.thanerie && c.garde !== '1' && c.cour !== '1' && montantCit(c) > 0 && !paiement('citoyennete', c.id, sc);
    const nNonPaye = cs.filter(nonPaye).length;
    const liste = cs.filter(c => (!fe || (fe === 'nonpaye' ? nonPaye(c) : classe(c) === fe) || (fe === 'ok' && (classe(c) === 'bientot' || classe(c) === 'exempt' || classe(c) === 'cour'))) && (!fciv || statutCiv(c) === fciv) && (!feth || c.ethnie === feth) &&
      (!fclan || (fclan === '-garde' ? c.garde === '1' : fclan === '-cour' ? c.cour === '1' : fclan === '-sans' ? !clanDe(c) : fclan === '-than' ? !!c.thanerie : fclan.indexOf('th:') === 0 ? c.thanerie === fclan.slice(3) : c.clan === fclan)));
    const ETATS = { ok: ['✓', 'En règle'], bientot: ['⌛', 'Échéance proche'], du: ['!', 'À payer cette semaine'], retard: ['✗', 'En retard'], parti: ['–', 'Parti'], radie: ['✗', 'Radié · 4 semaines sans payer'], banni: ['⛔', 'Banni de la Châtellerie'], exempt: ['🛡', 'Citoyenneté offerte'], thane: ['⚜', 'Paie au thane de sa thanerie'], cour: ['👑', 'Membre de la cour · toujours à jour'] };
    const badgesCit = c => (thanDe(c) ? '<span class="civ than-c" title="Citoyen de la thanerie ' + esc(thanDe(c).nom) + ' : il paie sa citoyenneté au thane">⚜ ' + esc(thanDe(c).nom) + '</span>' : '') + (c.garde === '1' ? '<span class="civ garde-c" title="Garde de la châtellerie : citoyenneté offerte">🛡 Garde</span>' : '') + (c.cour === '1' ? '<span class="civ cour-c" title="Membre de la cour : citoyenneté offerte, toujours à jour">👑 Cour</span>' : '') + (clanDe(c) ? '<span class="civ clan-c' + (clanDe(c).banneret === '1' ? ' banneret' : '') + '" title="Clan ' + esc(clanDe(c).nom) + (clanDe(c).banneret === '1' ? ' (banneret)' : '') + '">' + (clanDe(c).banneret === '1' ? '⚑ ' : '') + esc(clanDe(c).nom) + '</span>' : '');
    const bande = c => {
      const e = et[c.id];
      return '<div class="fc-bande">' + Array.from({ length: 12 }, (_, i) => {
        const s = ajout(sc, 7 * (i - 7)), p = !c.thanerie && paiement('citoyennete', c.id, s);
        const k = s < e.debut ? 'hors' : c.cour === '1' ? (s > sc ? 'avenir' : 'paye') : c.thanerie ? (s > sc ? 'avenir' : semThane(c, s)) : p ? 'paye' : s < sc ? 'manque' : s === sc ? 'cour' : 'avenir';
        return '<i class="' + k + (s === sc ? ' ici' : '') + '" title="' + esc(fmtSem(s)) + ' : ' + ({ hors: 'pas encore citoyen', paye: c.cour === '1' ? 'offerte (membre de la cour)' : c.thanerie ? 'payée au thane' : 'payée', manque: c.thanerie ? 'non payée au thane (recensement)' : 'non payée', cour: 'à payer', avenir: 'à venir', nonrec: 'pas encore recensée par le thane' }[k]) + '"></i>';
      }).join('') + '</div>';
    };
    const fiche = c => {
      const e = et[c.id], m = montantCit(c), k = classe(c);
      const ligneEtat = c.cour === '1' ? 'Membre de la cour · citoyenneté offerte, <b>toujours à jour</b>' : c.thanerie ? (() => { const t = etatThane(c), th = thanDe(c); return 'Paie au thane' + (th.thane ? ' (' + esc(th.thane) + ')' : '') + ' · ' + (t.manque.length ? '<b>' + t.manque.length + ' semaine(s) non payée(s)</b> au recensement' : t.derniere ? 'à jour au dernier recensement' : 'pas encore recensé'); })() : e.retard.length ? '<b>' + e.retard.length + ' semaine' + (e.retard.length > 1 ? 's' : '') + ' de retard</b> · ' + esc(fmtS(e.retard.length * m)) + ' dus'
        : e.jusqu ? 'Payé jusqu\'au <b>' + esc(fmtJ(e.jusqu)) + '</b>' : 'Rien de payé pour l\'instant';
      return '<article class="fiche-cit fc-' + k + (statutCiv(c) === 'noble' ? ' noble-c' : '') + '"><div class="fc-tete"><span class="fc-sceau" title="' + ETATS[k][1] + '">' + ETATS[k][0] + '</span><div class="fc-nom"><h3>' + esc(c.nom) + '</h3><small>' + ETATS[k][1] + '</small></div>' +
        '<div class="fc-mt">' + (c.banni === '1' ? '<b>⛔</b><small>ne paie plus</small>' : c.cour === '1' ? '<b>👑</b><small>offerte · cour</small>' : c.thanerie ? '<b>⚜</b><small>payée au thane</small>' : '<b>' + esc(fmtS(m)) + '</b><small>par semaine · ' + origineMontant(c) + '</small>') + '</div></div>' +
        (badgesCit(c) ? '<div class="fc-badges">' + badgesCit(c) + '</div>' : '') +
        '<dl class="fc-id"><div><dt>Statut</dt><dd>' + badgeCiv(c) + '</dd></div><div><dt>Ethnie</dt><dd>' + esc(c.ethnie || '—') + '</dd></div><div><dt>Fonction</dt><dd>' + esc(c.fonction || '—') + '</dd></div><div><dt>Citoyen depuis</dt><dd>' + esc(fmtJ(premiereDe(c))) + '</dd></div></dl>' +
        bande(c) + '<div class="fc-axe"><span>il y a 7 sem.</span><span>cette semaine</span><span>+4</span></div>' +
        (() => { const t = travailDe(c); return t ? '<p class="fc-travail">' + t + '</p>' : ''; })() +
        (() => { const l = logementsDe(c); return l.length ? '<p class="fc-logis">' + l.map(h => { const L = infoLieu(h), r = retardLoyer(h);
          return '<span title="Loyer ' + esc(fmtS(L.loyer)) + ' par semaine · ' + (L.doleance ? 'payé aux doléances' : 'prélevé automatiquement') + '">🏠 ' + esc(h.nom) + ' <small>' + esc(fmtS(L.loyer)) + '/sem. · ' + (L.doleance ? '📜 doléances' + (r.length ? ' · <b class="negatif">' + r.length + ' sem. en retard</b>' : ' · à jour') : '🔁 auto') + '</small></span>'; }).join('') + '</p>' : ''; })() +
        '<p class="fc-etat">' + (c.banni === '1' ? '⛔ <b>Banni</b> le ' + esc(fmtJ(c.ban_le)) + (c.ban_par ? ' par ' + esc(c.ban_par) : '') + ' · ' + esc(c.ban_motif || '') : c.actif !== '1' && c.radie ? '✗ <b>Carte radiée</b> le ' + esc(fmtJ(c.radie)) + ' : 4 semaines sans payer' : ligneEtat + alerteRadiation(c)) + '</p>' + (() => { const k = contrasDe(c.id); return k.length ? '<p class="fc-contra" title="' + esc(k.slice(0, 5).map(v => fmtJ(v.date) + ' : ' + v.motif).join('\n')) + '">📜 ' + k.length + ' contravention(s) · ' + esc(fmtS(k.reduce((t, v) => t + v.montant, 0))) + (k.some(aEncaisser) ? ' · <b class="negatif">' + k.filter(aEncaisser).length + ' à encaisser</b>' : '') + (k.some(enGarde) ? ' · 🔒 objets saisis : ' + k.filter(enGarde).map(listeObjets).join(', ') : '') + '</p>' : ''; })() + (c.note ? '<p class="fc-note">' + esc(c.note) + '</p>' : '') +
        (ed ? '<div class="fc-act">' + (c.actif === '1' && m && !paiement('citoyennete', c.id, sc) ? '<button class="btn petit or" data-act="paieSem" data-id="' + esc(c.id) + '" title="Encaisse ' + esc(fmtS(m)) + ' pour la semaine en cours, sans ouvrir de fenêtre">✓ Payé cette semaine</button>' : '') +
          (c.actif === '1' && m ? '<button class="btn petit" data-act="encCit" data-id="' + esc(c.id) + '">Encaisser…</button>' : '') +
          (c.actif !== '1' && c.radie && c.banni !== '1' ? '<button class="btn petit or" data-act="reinscrire" data-id="' + esc(c.id) + '" title="Lui rend sa carte : le compte des 4 semaines repart de cette semaine">↺ Réinscrire</button>' : '') +
          '<button class="btn petit" data-act="citoyen" data-id="' + esc(c.id) + '">✎ Fiche</button>' + boutonBan(c) + '</div>' : '') + '</article>';
    };
    const ligne = c => {
      const e = et[c.id], m = montantCit(c), k = classe(c);
      return '<tr class="' + (c.banni === '1' ? 'cit-banni' : c.actif === '1' ? '' : 'inactif') + '"><td><span class="fc-sceau mini fc-' + k + '" title="' + ETATS[k][1] + '">' + ETATS[k][0] + '</span><b>' + esc(c.nom) + '</b>' + (badgesCit(c) ? ' ' + badgesCit(c) : '') + (c.banni === '1' ? '<br><small class="negatif">⛔ Banni le ' + esc(fmtJ(c.ban_le)) + ' · ' + esc(c.ban_motif || '') + '</small>' : c.actif !== '1' && c.radie ? '<br><small>✗ Radié le ' + esc(fmtJ(c.radie)) + ' (4 semaines sans payer)</small>' : '') + (c.note ? '<br><small>' + esc(c.note) + '</small>' : '') + '</td><td>' + badgeCiv(c) + '</td><td>' + esc(c.ethnie || '—') + '</td><td>' + esc(c.fonction || '—') + '</td><td>' + esc(fmtJ(premiereDe(c))) + '</td><td class="num">' + esc(fmtS(m)) + '</td><td>' + (e.jusqu ? esc(fmtJ(e.jusqu)) : '<small>—</small>') + '</td><td>' + bande(c) + '</td>' +
        '<td class="num">' + (c.cour === '1' ? '<span class="etat ok" title="Membre de la cour : toujours à jour">👑 —</span>' : c.thanerie ? (() => { const n = etatThane(c).manque.length; return n ? '<span class="etat retard" title="Semaines non payées au thane">⚜ ' + n + ' sem.</span>' : '<span class="etat ok" title="Payé au thane">⚜ —</span>'; })() : e.retard.length ? '<span class="etat retard">' + e.retard.length + ' sem. (' + esc(fmtS(e.retard.length * m)) + ')</span>' : '<span class="etat ok">—</span>') + '</td>' +
        '<td class="act">' + (ed && c.actif === '1' && m ? '<button class="btn petit or" data-act="encCit" data-id="' + esc(c.id) + '">Encaisser</button>' : '') + (ed ? '<button class="btn petit" data-act="citoyen" data-id="' + esc(c.id) + '" title="Fiche">✎</button>' + boutonBan(c) : '') + '</td></tr>';
    };
    const filtre = (v, t, n) => '<button class="puce' + (fe === v ? ' on' : '') + '" data-act="onglet" data-k="cetat" data-v="' + v + '">' + t + ' <b>' + n + '</b></button>';
    if (vue === 'clans') return rendreClans(ed);
    if (vue === 'thaneries') return rendreRecensements(ed);
    $('page').innerHTML = entete('Citoyenneté', 'Chaque citoyen paie ' + esc(fmtS(S.d.reglages.citoyennete)) + ' par semaine, les membres d\'un clan banneret ' + esc(fmtS(S.d.reglages.citoyennete_clan || 30)) + ', les gardes et les membres de la cour rien (toujours à jour). Quand plusieurs tarifs s\'appliquent (défaut, clan banneret, montant propre), c\'est le moins cher qui compte. Les citoyens d\'une thanerie paient leur thane : la Châtellerie ne perçoit rien (vue « ⚜ Thaneries » pour le recensement). Un paiement peut couvrir plusieurs semaines, passées ou à venir. Un citoyen qui ne paie rien 4 semaines de suite est radié automatiquement : sa carte passe dans « Partis et radiés ». Un citoyen banni garde sa carte, en rouge. La bande montre les 7 dernières semaines, la semaine en cours et les 4 prochaines.',
      '<select class="mini" data-f="ctri" aria-label="Trier">' + [['nom', 'Nom (A → Z)'], ['nomZ', 'Nom (Z → A)'], ['retard', 'Plus gros retard d\'abord'], ['jusqu', 'Payé jusqu\'au : le plus tôt'], ['jusquZ', 'Payé jusqu\'au : le plus tard'], ['montant', 'Montant le plus élevé'], ['depuis', 'Citoyens les plus récents'], ['anciens', 'Citoyens les plus anciens'], ['fonction', 'Fonction (A → Z)'], ['thanerie', 'Par thanerie']].map(o => '<option value="' + o[0] + '"' + (tri === o[0] ? ' selected' : '') + '>Tri : ' + o[1] + '</option>').join('') + '</select>' +
      '<input class="recherche" data-f="cit" placeholder="Chercher un citoyen…" value="' + esc(S.f.cit || '') + '"><label class="case" style="margin:0"><input type="checkbox" data-act="inactifs" data-p="cit"' + (inactifs ? ' checked' : '') + '> Partis et radiés</label>' + (ed ? '<button class="btn or" data-act="citoyen">+ Inscrire un citoyen</button>' : '')) +
      bandeauThanerie(fclan, sc, ed) + gardesSansCarte(ed) +
      '<div class="chiffres"><div class="chiffre"><b>' + cs.filter(c => c.actif === '1').length + '</b><small>citoyens inscrits · dont ' + cs.filter(c => c.actif === '1' && statutCiv(c) === 'noble').length + ' noble(s)</small></div><div class="chiffre"><b>' + esc(fmtS(semaineEnc)) + '</b><small>encaissé pour la semaine en cours</small></div><div class="chiffre' + (enRetard ? ' alerte' : '') + '"><b>' + enRetard + '</b><small>citoyens en retard</small></div><div class="chiffre' + (du ? ' alerte' : '') + '"><b>' + esc(fmtS(du)) + '</b><small>total des retards</small></div></div>' +
      '<div class="barre-cit"><div class="puces">' + filtre('', 'Tous', cs.length) + filtre('ok', 'En règle', nb.ok + nb.bientot + nb.exempt + nb.cour) + filtre('bientot', 'Échéance proche', nb.bientot) + filtre('nonpaye', '⏳ Pas payé cette semaine', nNonPaye) + filtre('du', 'À payer', nb.du) + filtre('retard', 'En retard', nb.retard) + (nb.thane ? filtre('thane', '⚜ Thaneries', nb.thane) : '') + (nb.radie ? filtre('radie', '✗ Radiés', nb.radie) : '') + (nb.banni ? filtre('banni', '⛔ Bannis', nb.banni) : '') + '</div>' +
        '<div class="filtres-civ"><select class="mini" data-f="cciv" aria-label="Statut civil"><option value="">Nobles et roturiers</option><option value="noble"' + (fciv === 'noble' ? ' selected' : '') + '>Nobles (' + cs.filter(c => statutCiv(c) === 'noble').length + ')</option><option value="roturier"' + (fciv === 'roturier' ? ' selected' : '') + '>Roturiers (' + cs.filter(c => statutCiv(c) === 'roturier').length + ')</option></select>' +
        '<select class="mini" data-f="cclan" aria-label="Clan"><option value="">Tous les clans</option><option value="-garde"' + (fclan === '-garde' ? ' selected' : '') + '>🛡 Gardes (' + cs.filter(c => c.garde === '1').length + ')</option><option value="-cour"' + (fclan === '-cour' ? ' selected' : '') + '>👑 Membres de la cour (' + cs.filter(c => c.cour === '1').length + ')</option><option value="-sans"' + (fclan === '-sans' ? ' selected' : '') + '>Sans clan</option>' +
          ((S.d.thanCit || []).some(t => cs.some(c => c.thanerie === t.id)) ? '<option value="-than"' + (fclan === '-than' ? ' selected' : '') + '>⚜ Citoyens des thaneries (' + cs.filter(c => c.thanerie).length + ')</option>' + (S.d.thanCit || []).filter(t => cs.some(c => c.thanerie === t.id)).map(t => '<option value="th:' + esc(t.id) + '"' + (fclan === 'th:' + t.id ? ' selected' : '') + '>⚜ ' + esc(t.nom) + ' (' + cs.filter(c => c.thanerie === t.id).length + ')</option>').join('') : '') +
          (S.d.clans || []).filter(k => k.actif === '1').sort((x, y) => x.nom.localeCompare(y.nom, 'fr')).map(k => '<option value="' + esc(k.id) + '"' + (fclan === k.id ? ' selected' : '') + '>' + (k.banneret === '1' ? '⚑ ' : '') + esc(k.nom) + ' (' + cs.filter(c => c.clan === k.id).length + ')</option>').join('') + '</select>' +
        '<select class="mini" data-f="ceth" aria-label="Ethnie"><option value="">Toutes les ethnies</option>' + ethniesL.map(x => '<option value="' + esc(x) + '"' + (feth === x ? ' selected' : '') + '>' + esc(x) + ' (' + cs.filter(c => c.ethnie === x).length + ')</option>').join('') + '</select>' +
        '<div class="vues">' + [['fiches', '▦ Fiches'], ['registre', '☰ Registre'], ['clans', '⚑ Clans'], ['thaneries', '⚜ Thaneries']].map(o => '<button class="' + (vue === o[0] ? 'on' : '') + '" data-act="cvue" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div></div></div>' +
      (!liste.length ? vide(cs.length ? 'Personne dans ce filtre.' : 'Aucun citoyen inscrit.') : vue === 'registre' ? tableau([['Citoyen'], ['Statut'], ['Ethnie'], ['Fonction'], ['Citoyen depuis'], ['Par semaine', 'num'], ['Payé jusqu\'au'], ['7 sem. · en cours · 4 à venir'], ['Retard', 'num'], ['', 'act']], tri === 'thanerie' ? groupesThan(liste).reduce((r, g) => r.concat(['<tr class="grp-than"><td colspan="10">' + g.titre + '</td></tr>'], g.l.map(ligne)), []) : liste.map(ligne))
        : tri === 'thanerie' ? groupesThan(liste).map(g => '<h3 class="grp-than-t">' + g.titre + '</h3><div class="fiches-cit">' + g.l.map(fiche).join('') + '</div>').join('') : '<div class="fiches-cit">' + liste.map(fiche).join('') + '</div>');
  };
  /** Bandeau de la thanerie choisie depuis la vue « Thaneries » : ses cartes citoyen sont affichées dessous. */
  function bandeauThanerie(fclan, sc, ed) {
    if (fclan.indexOf('th:') !== 0) return '';
    const t = (S.d.thanCit || []).find(x => x.id === fclan.slice(3)); if (!t) return '';
    const cs = rattaches(t.id), tous = tousThan(t.id), r = recensement(t.id, sc), payes = cs.filter(c => semThane(c, sc) === 'paye').length;
    return '<div class="bandeau-than"><button class="btn petit" data-act="retourThan">← Toutes les thaneries</button>' +
      '<div class="bt-titre"><span class="cc-ban">⚜</span><div><h2>' + esc(t.nom) + '</h2><small>' + (t.thane ? 'Thane : ' + esc(t.thane) : 'Thane non renseigné') + ' · ' + tous.length + ' citoyen' + (tous.length > 1 ? 's' : '') + ' rattaché' + (tous.length > 1 ? 's' : '') + (tous.length > cs.length ? ' (dont ' + (tous.length - cs.length) + ' de la cour)' : '') + '</small></div></div>' +
      '<p class="rc-etat ' + (r ? 'ok' : 'attente') + '">' + (r ? '✓ Recensée cette semaine : ' + payes + ' sur ' + cs.length + ' à jour au thane' : '⏳ Pas encore recensée cette semaine') + '</p>' +
      (ed ? '<button class="btn petit or" data-act="retourThan">Recenser</button>' : '') + '</div>';
  }
  /** Bandeau : gardes en service sans carte citoyen. */
  function gardesSansCarte(ed) {
    if (!ed || !(S.d.gardes || []).length) return '';
    const noms = (S.d.citoyens || []).filter(c => c.actif === '1').map(c => normal(c.nom));
    const n = S.d.gardes.filter(g => g.statut !== 'parti' && noms.indexOf(normal(g.nom)) < 0).length;
    const nonMarques = (S.d.citoyens || []).filter(c => c.actif === '1' && c.garde !== '1' && S.d.gardes.some(g => g.statut !== 'parti' && normal(g.nom) === normal(c.nom))).length;
    return n + nonMarques ? '<div class="annonce-cit">🛡 ' + (n ? n + ' garde(s) sans carte citoyen' : '') + (n && nonMarques ? ' et ' : '') + (nonMarques ? nonMarques + ' carte(s) à marquer « garde »' : '') + '. <button class="btn petit or" data-act="citGardes">Créer / marquer les cartes des gardes</button></div>' : '';
  }
  /** Vue « Clans » de la citoyenneté : une carte par clan avec ses membres. */
  function rendreClans(ed) {
    const ks = (S.d.clans || []).filter(k => k.actif === '1').sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
    const membres = k => (S.d.citoyens || []).filter(c => c.clan === k.id && c.actif === '1').sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
    const carte = k => {
      const ms = membres(k);
      return '<article class="carte-clan' + (k.banneret === '1' ? ' banneret' : '') + '"><div class="cc-tete"><span class="cc-ban">⚑</span><div><h3>' + esc(k.nom) + '</h3><small>' + (k.banneret === '1' ? 'Clan banneret · citoyenneté ' + esc(fmtS(S.d.reglages.citoyennete_clan || 30)) : 'Clan') + '</small></div>' +
        (ed ? '<button class="btn petit" data-act="clan" data-id="' + esc(k.id) + '">✎</button>' : '') + '</div>' +
        (ed && ms.some(c => montantCit(c) > 0) ? '<div class="boutons-c" style="margin:6px 0"><button class="btn petit or" data-act="encClan" data-id="' + esc(k.id) + '">📜 Encaisser pour le clan</button></div>' : '') +
        '<dl class="fc-id"><div><dt>Lieu</dt><dd>' + esc(k.lieu || '—') + '</dd></div><div><dt>Chef</dt><dd>' + esc(k.chef || '—') + '</dd></div></dl>' +
        '<div class="cc-membres"><b>' + ms.length + ' membre' + (ms.length > 1 ? 's' : '') + '</b>' + (ms.length ? '<ul>' + ms.map(c => '<li>' + esc(c.nom) + (c.garde === '1' ? ' <small>🛡</small>' : '') + (c.cour === '1' ? ' <small>👑</small>' : '') + ' <small>' + (c.thanerie ? '⚜ au thane' : esc(fmtS(montantCit(c)))) + '</small></li>').join('') + '</ul>' : '<p class="aide">Aucun membre : cochez « Membre d\'un clan » sur les cartes citoyen, ou ajoutez-les ici.</p>') + '</div>' +
        (k.note ? '<p class="fc-note">' + esc(k.note) + '</p>' : '') + '</article>';
    };
    $('page').innerHTML = entete('Citoyenneté', 'Les clans recensés et leurs membres. Les membres d\'un clan banneret paient ' + esc(fmtS(S.d.reglages.citoyennete_clan || 30)) + ' par semaine.',
      (ed ? '<button class="btn or" data-act="clan">+ Recenser un clan</button>' : '')) +
      '<div class="barre-cit"><div class="puces"><span class="aide">' + ks.length + ' clan(s) · ' + ks.filter(k => k.banneret === '1').length + ' banneret(s)</span></div><div class="filtres-civ"><div class="vues">' + [['fiches', '▦ Fiches'], ['registre', '☰ Registre'], ['clans', '⚑ Clans'], ['thaneries', '⚜ Thaneries']].map(o => '<button class="' + (o[0] === 'clans' ? 'on' : '') + '" data-act="cvue" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div></div></div>' +
      (ks.length ? '<div class="fiches-cit">' + ks.map(carte).join('') + '</div>' : vide('Aucun clan recensé.' + (ed ? ' Cliquez sur « Recenser un clan ».' : '')));
  }
  /** Vue « Thaneries » : chaque semaine, le thane vient dire quels citoyens de sa thanerie lui ont payé leur citoyenneté. Rien n'entre au trésor. */
  function rendreRecensements(ed) {
    const sc = semCour(), sem = S.f.rsem || sc, ths = (S.d.thanCit || []).filter(t => t.actif === '1' || rattaches(t.id).length).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const avec = ths.filter(t => rattaches(t.id).length), faits = avec.filter(t => recensement(t.id, sem));
    const tous = avec.reduce((l, t) => l.concat(rattaches(t.id)), []), payes = tous.filter(c => semThane(c, sem) === 'paye').length, manques = tous.filter(c => semThane(c, sem) === 'manque').length;
    const ws = Array.from({ length: 10 }, (_, i) => ajout(sc, -7 * i));
    const carte = t => {
      const cs = rattaches(t.id), r = recensement(t.id, sem), hist = Array.from({ length: 6 }, (_, i) => ajout(sem, -7 * (5 - i)));
      return '<article class="carte-clan carte-than"><button type="button" class="cc-tete than-ouvrir" data-act="voirThan" data-id="' + esc(t.id) + '" title="Voir les cartes citoyen de ' + esc(t.nom) + '"><span class="cc-ban">⚜</span><div><h3>' + esc(t.nom) + '</h3><small>' + (t.thane ? 'Thane : ' + esc(t.thane) : 'Thane non renseigné') + ' · ' + cs.length + ' citoyen' + (cs.length > 1 ? 's' : '') + '</small></div></button>' +
        (tousThan(t.id).length ? '<button type="button" class="than-voir" data-act="voirThan" data-id="' + esc(t.id) + '">▦ Voir les ' + tousThan(t.id).length + ' carte' + (tousThan(t.id).length > 1 ? 's' : '') + ' citoyen</button>' : '') +
        '<p class="rc-etat ' + (r ? 'ok' : 'attente') + '">' + (r ? '✓ Recensée le ' + esc(r.le) + ' par ' + esc(r.par) + ' : ' + r.payes.length + ' sur ' + cs.length + ' à jour' : '⏳ Pas encore recensée pour la ' + esc(fmtSem(sem))) + '</p>' +
        (cs.length ? '<ul class="rc-liste">' + cs.map(c => { const k = semThane(c, sem), on = k === 'paye';
          return '<li><label class="rc-c' + (on ? ' on' : '') + '">' + (ed ? '<input type="checkbox" data-rc="' + esc(t.id) + '" value="' + esc(c.id) + '"' + (on ? ' checked' : '') + '>' : '<span class="rc-k ' + k + '">' + (on ? '✓' : k === 'manque' ? '✗' : '·') + '</span>') + ' ' + esc(c.nom) + '</label>' +
            '<span class="fc-bande rc-bande">' + hist.map(s => { const x = s < debutDe(c.depuis) ? 'hors' : semThane(c, s); return '<i class="' + x + (s === sem ? ' ici' : '') + '" title="' + esc(fmtSem(s)) + ' : ' + ({ hors: 'pas encore citoyen', paye: 'payée', manque: 'non payée', nonrec: 'pas recensée' }[x]) + '"></i>'; }).join('') + '</span></li>'; }).join('') + '</ul>' +
          (ed ? '<div class="boutons-c"><button class="btn petit" data-act="rcTous" data-id="' + esc(t.id) + '">Tout cocher</button><button class="btn petit or" data-act="recenser" data-id="' + esc(t.id) + '">' + (r ? 'Mettre à jour le recensement' : 'Enregistrer le recensement') + '</button></div>' : '')
          : '<p class="aide">Aucun citoyen rattaché. Sur la fiche d\'un citoyen, choisissez « Citoyenneté payée à : ' + esc(t.nom) + ' ».</p>') + '</article>';
    };
    $('page').innerHTML = entete('Citoyenneté', 'Les citoyens rattachés à une thanerie paient leur citoyenneté au thane, pas à la Châtellerie. Chaque semaine, le thane vient recenser ceux qui l\'ont payée : cochez-les puis enregistrez. Rien n\'entre au trésor.',
      '<select class="mini" data-f="rsem" aria-label="Semaine">' + ws.map(w => '<option value="' + w + '"' + (w === sem ? ' selected' : '') + '>' + (w === sc ? 'Cette semaine' : 'Semaine') + ' du ' + esc(fmtCourt(w)) + ' au ' + esc(fmtCourt(ajout(w, 6))) + '</option>').join('') + '</select>') +
      '<div class="chiffres"><div class="chiffre' + (faits.length < avec.length ? ' alerte' : '') + '"><b>' + faits.length + ' / ' + avec.length + '</b><small>thaneries recensées cette semaine-là</small></div><div class="chiffre"><b>' + tous.length + '</b><small>citoyens rattachés à une thanerie</small></div><div class="chiffre"><b>' + payes + '</b><small>ont payé leur thane</small></div><div class="chiffre' + (manques ? ' alerte' : '') + '"><b>' + manques + '</b><small>n\'ont pas payé</small></div></div>' +
      '<div class="barre-cit"><div class="puces"><span class="aide">' + ths.length + ' thanerie(s)</span></div><div class="filtres-civ"><div class="vues">' + [['fiches', '▦ Fiches'], ['registre', '☰ Registre'], ['clans', '⚑ Clans'], ['thaneries', '⚜ Thaneries']].map(o => '<button class="' + (o[0] === 'thaneries' ? 'on' : '') + '" data-act="cvue" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div></div></div>' +
      (ths.length ? '<div class="fiches-cit">' + ths.map(carte).join('') + '</div>' : vide('Aucune thanerie enregistrée : ajoutez-les dans la page Thaneries.'));
  }
  async function recenser(id) {
    const payes = [...document.querySelectorAll('input[data-rc="' + id + '"]:checked')].map(i => i.value), t = (S.d.thanCit || []).find(x => x.id === id);
    maj(await api('recenserThanerie', { thanerie: id, semaine: S.f.rsem || semCour(), payes }));
    toast('Recensement de ' + (t ? t.nom : 'la thanerie') + ' enregistré : ' + payes.length + ' citoyen(s) à jour.');
  }
  function ouvrirClan(id) {
    const k = id ? (S.d.clans || []).find(x => x.id === id) : null;
    const cits = (S.d.citoyens || []).filter(c => c.actif === '1').sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
    const dans = c => k ? c.clan === k.id : false;
    fenetre({ titre: k ? k.nom : 'Recenser un clan', large: true, html:
      '<div class="rang">' + entree('cl-nom', 'Nom du clan', k && k.nom, 'maxlength="60"') + entree('cl-lieu', 'Lieu', k && k.lieu, 'maxlength="80" placeholder="Ex. : Fort de Pierregarde"') + '</div>' +
      '<div class="rang">' + champ('', 'Chef', '<input id="cl-chef" list="cl-chefs" maxlength="60" value="' + esc(k ? k.chef : '') + '"><datalist id="cl-chefs">' + cits.map(c => '<option value="' + esc(c.nom) + '">').join('') + '</datalist>') +
        entree('cl-tarif', 'Citoyenneté d\'un clan banneret (tous les clans)', S.d.reglages.citoyennete_clan || 30, 'type="number" min="0" step="1"') + '</div>' +
      caseC('cl-ban', 'Clan banneret : ses membres paient la citoyenneté des clans bannerets', !!(k && k.banneret === '1')) +
      '<p class="aide">Un clan ne se rattache pas à une thanerie : chaque citoyen est rattaché soit à la Châtellerie, soit à une thanerie, sur sa propre fiche.</p>' +
      '<div class="champ"><span>Membres</span>' + ('<input id="cl-cherche" class="recherche" placeholder="Chercher un citoyen…"><div class="coches cl-membres" id="cl-membres">' + cits.map(c => '<label class="' + (dans(c) ? 'on' : '') + '" data-n="' + esc(normal(c.nom)) + '"><input type="checkbox" value="' + esc(c.id) + '"' + (dans(c) ? ' checked' : '') + '> ' + esc(c.nom) +
        (c.clan && !dans(c) && clanDe(c) ? ' <small>(' + esc(clanDe(c).nom) + ')</small>' : '') + '</label>').join('') + '</div><p class="aide">Un citoyen n\'appartient qu\'à un clan : le cocher ici le retire de son clan actuel.</p>') + '</div>' +
      zone('cl-note', 'Note', k && k.note, 'maxlength="1000"'),
      ouvert: () => {
        $('cl-membres').addEventListener('change', ev => ev.target.closest('label').classList.toggle('on', ev.target.checked));
        $('cl-cherche').addEventListener('input', ev => { const q = normal(ev.target.value); $('cl-membres').querySelectorAll('label').forEach(l => { l.hidden = q && l.dataset.n.indexOf(q) < 0 && !l.querySelector('input').checked; }); });
        if (!k) $('cl-nom').focus();
      },
      boutons: (k ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer le clan « ' + k.nom + ' » ? Ses membres restent citoyens, sans clan.', f: async () => { maj(await api('supprimerClan', { id: k.id })); toast('Clan supprimé.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: k ? 'Enregistrer' : 'Recenser', cls: 'or', f: async () => {
          const membres = [...document.querySelectorAll('#cl-membres input:checked')].map(i => i.value);
          maj(await api('enregistrerClan', { id: k ? k.id : '', nom: val('cl-nom'), lieu: val('cl-lieu'), chef: val('cl-chef'), banneret: val('cl-ban'), note: val('cl-note'), membres, tarif: val('cl-tarif') }));
          toast(k ? 'Clan enregistré.' : 'Clan recensé.'); } }]) });
  }
  const ETHNIES = ['Nordique', 'Impérial', 'Bréton', 'Rougegarde', 'Haut-Elfe', 'Elfe des bois', 'Elfe noir', 'Orque', 'Khajiit', 'Argonien'];
  const statutCiv = c => c.statut === 'noble' ? 'noble' : 'roturier';
  const badgeCiv = c => statutCiv(c) === 'noble' ? '<span class="civ noble" title="Noble">⚜ Noble</span>' : '<span class="civ roturier" title="Roturier">Roturier</span>';
  const premiereDe = c => c.premiere || c.depuis;
  /** Entreprises dont le citoyen est propriétaire ou salarié. */
  /** Habitations louées par ce citoyen (fiche Maisons rattachée à sa carte, ou à son nom). */
  const logementsDe = c => (S.d.maisons || []).filter(h => h.actif === '1' && !h.etab && (h.proprio_id === c.id || ((h.proprio_type || 'citoyen') === 'citoyen' && !h.proprio_id && normal(h.occupant || '') === normal(c.nom))))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
  function travailDe(c) {
    const es = (S.d.etablissements || []).filter(e => e.categorie === 'entreprise' && e.actif === '1');
    const p = es.filter(e => e.proprietaire_id === c.id).map(e => '👑 ' + esc(e.nom)), s = es.filter(e => salariesDe(e).indexOf(c.id) >= 0).map(e => '👥 ' + esc(e.nom));
    const t = [];
    (S.d.etablissements || []).filter(e => e.categorie === 'thanerie' && e.actif === '1').forEach(e => {
      if (e.proprietaire_id === c.id) t.push('⚜ Thane de ' + esc(e.nom));
      entsActives(e).forEach(r => { if (r.proprietaire_id === c.id) t.push('👑 ' + esc(r.nom) + ' <small>(' + esc(e.nom) + ')</small>'); else if ((r.salaries || []).indexOf(c.id) >= 0) t.push('👥 ' + esc(r.nom) + ' <small>(' + esc(e.nom) + ')</small>'); });
    });
    return p.concat(s, t).join(' · ');
  }
  function ouvrirCitoyen(id) {
    const c = id ? S.d.citoyens.find(x => x.id === id) : null;
    const ethnies = [...new Set(ETHNIES.concat((S.d.citoyens || []).map(x => x.ethnie).filter(Boolean)))];
    const fonctions = [...new Set((S.d.citoyens || []).map(x => x.fonction).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'fr'));
    fenetre({ titre: c ? c.nom : 'Inscrire un citoyen', large: true, html:
      '<div class="rang">' + entree('ci-nom', 'Nom', c && c.nom, 'maxlength="60" placeholder="Une seule personne"') + choix('ci-statut', 'Statut civil', [['roturier', 'Roturier'], ['noble', 'Noble']], c ? statutCiv(c) : 'roturier') + '</div>' +
      '<div class="rang">' + champ('', 'Ethnie', '<input id="ci-ethnie" list="ci-ethnies" maxlength="40" value="' + esc(c ? c.ethnie : '') + '" placeholder="Ex. : Nordique"><datalist id="ci-ethnies">' + ethnies.map(e => '<option value="' + esc(e) + '">').join('') + '</datalist>') +
        champ('', 'Fonction (métier)', '<input id="ci-fonction" list="ci-fonctions" maxlength="60" value="' + esc(c ? c.fonction : '') + '" placeholder="Ex. : Forgeron"><datalist id="ci-fonctions">' + fonctions.map(e => '<option value="' + esc(e) + '">').join('') + '</datalist>') + '</div>' +
      '<div class="rang">' + entree('ci-premiere', 'Date de première citoyenneté', c ? premiereDe(c) : S.d.aujourdhui, 'type="date"') + entree('ci-depuis', 'Paie la citoyenneté à partir du', c ? c.depuis : semCour(), 'type="date"') +
        entree('ci-montant', 'Montant propre (appliqué s\'il est le moins cher)', c ? c.montant : '', 'type="number" min="0" step="1" placeholder="' + esc(S.d.reglages.citoyennete) + ' (défaut)"') + '</div>' +
      '<div class="rang ci-clan">' + caseC('ci-aclan', 'Membre d\'un clan', !!(c && clanDe(c))) +
        choix('ci-clan', 'Clan', [['', '— Choisir —']].concat((S.d.clans || []).filter(k => k.actif === '1').sort((x, y) => x.nom.localeCompare(y.nom, 'fr')).map(k => [k.id, (k.banneret === '1' ? '⚑ ' : '') + k.nom + (k.lieu ? ' — ' + k.lieu : '')])), c ? c.clan || '' : '') + '</div>' +
      choix('ci-than', 'Citoyenneté payée à', [['', 'La Châtellerie']].concat((S.d.thanCit || []).filter(t => t.actif === '1' || (c && c.thanerie === t.id)).sort((x, y) => x.nom.localeCompare(y.nom, 'fr')).map(t => [t.id, '⚜ ' + t.nom + (t.thane ? ' (thane : ' + t.thane + ')' : '')])), c ? c.thanerie || '' : '') +
      '<p class="aide" id="ci-than-aide">Un citoyen d\'une thanerie paie au thane : la Châtellerie ne perçoit rien, le thane vient recenser chaque semaine qui a payé (vue « ⚜ Thaneries »).</p>' +
      caseC('ci-garde', 'Garde de la châtellerie (citoyenneté offerte : 0 septime)', !!(c && c.garde === '1')) +
      caseC('ci-cour', 'Membre de la cour (citoyenneté offerte : toujours à jour)', !!(c && c.cour === '1')) +
      zone('ci-note', 'Note', c && c.note, 'maxlength="1000"') + (c && c.banni === '1' ? '<p class="aide negatif">⛔ Banni le ' + esc(fmtJ(c.ban_le)) + ' · ' + esc(c.ban_motif || '') + ' : levez le bannissement pour lui rendre sa carte.</p>' : caseC('ci-actif', 'Citoyen actif (décochez s\'il a quitté la ville)', c ? c.actif === '1' : true) + (c && c.actif !== '1' && c.radie ? '<p class="aide">Radié le ' + esc(fmtJ(c.radie)) + ' (4 semaines sans payer). Cochez « Citoyen actif » pour le réinscrire : le compte des semaines repart de cette semaine.</p>' : '')),
      ouvert: () => {
        const majClan = () => { $('ci-clan').closest('.champ').hidden = !$('ci-aclan').checked; };
        const majThan = () => {
          const t = !!$('ci-than').value; $('ci-than-aide').hidden = !t; $('ci-montant').closest('.champ').hidden = t;
          $('ci-than-aide').textContent = 'Un citoyen d\'une thanerie paie au thane : la Châtellerie ne perçoit rien, le thane vient recenser chaque semaine qui a payé (vue « ⚜ Thaneries »).';
        };
        $('ci-than').addEventListener('change', majThan);
        majThan();
        $('ci-aclan').addEventListener('change', majClan); majClan();
        if (!(S.d.clans || []).some(k => k.actif === '1')) $('ci-aclan').closest('label').title = 'Aucun clan recensé : ajoutez-en dans la vue « Clans ».';
      },
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        if ($('ci-aclan').checked && !val('ci-clan')) throw new Error('Choisissez le clan, ou décochez « Membre d\'un clan ».');
        maj(await api('enregistrerCitoyen', { id: c ? c.id : '', nom: val('ci-nom'), clan: $('ci-aclan').checked ? val('ci-clan') : '', garde: val('ci-garde'), cour: val('ci-cour'), thanerie: val('ci-than'), statut: val('ci-statut'), ethnie: val('ci-ethnie'), fonction: val('ci-fonction'), premiere: val('ci-premiere'), montant: val('ci-montant'), depuis: val('ci-depuis'), note: val('ci-note'), actif: $('ci-actif') ? val('ci-actif') : false }));
        toast('Citoyen enregistré.'); } }] });
  }
  function encaisserCit(id) {
    const c = S.d.citoyens.find(x => x.id === id), m = montantCit(c);
    fenetre({ titre: 'Citoyenneté — ' + c.nom, html: choixSemaines('citoyennete', c.id, debutDe(c.depuis), m, 12) + entree('cs-note', 'Note (facultatif)', '', 'maxlength="200"'),
      ouvert: () => brancherSemaines(m),
      boutons: [{ t: 'Annuler' }, { t: 'Encaisser', cls: 'or', f: async () => { const s = semainesCochees(); if (!s.length) throw new Error('Cochez au moins une semaine.'); maj(await api('encaisserCitoyennete', { citoyen: id, semaines: s, note: val('cs-note') })); toast('Citoyenneté encaissée : ' + s.length + ' semaine(s), ' + fmtS(s.length * m) + '.'); } }] });
  }

  /** Le chef du clan vient payer la citoyenneté de ses membres en une fois : on coche les membres et les semaines. */
  function encaisserClan(id) {
    const k = (S.d.clans || []).find(x => x.id === id); if (!k) return;
    const ms = (S.d.citoyens || []).filter(c => c.clan === k.id && c.actif === '1').sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
    const sc = semCour(), ws = Array.from({ length: 11 }, (_, i) => ajout(sc, 7 * (i - 6)));
    const du = (c, s) => montantCit(c) > 0 && s >= debutDe(c.depuis) && !paiement('citoyennete', c.id, s);
    fenetre({ titre: '📜 Citoyenneté — ' + k.nom, large: true, html:
      '<p class="aide">Le chef déclare ses membres et paie pour eux. Cochez les membres et les semaines : les semaines déjà réglées par un membre sont sautées. Une seule écriture par semaine au trésor pour tout le clan.</p>' +
      '<div class="rang">' + entree('ec-par', 'Payé par', k.chef || '', 'maxlength="60" list="ec-pars"') + entree('ec-note', 'Note (facultatif)', '', 'maxlength="200"') + '</div><datalist id="ec-pars">' + ms.map(c => '<option value="' + esc(c.nom) + '">').join('') + '</datalist>' +
      '<div class="champ"><span>Semaines</span><div class="semaines-c" id="ec-sem">' + ws.slice().reverse().map(s => '<label class="' + (s < sc ? 'retard' : '') + '"><input type="checkbox" value="' + s + '"' + (s === sc ? ' checked' : '') + '> ' + esc(fmtCourt(s)) + (s === sc ? ' <small>(en cours)</small>' : '') + '</label>').join('') + '</div></div>' +
      '<div class="champ"><span>Membres <button type="button" class="btn petit" id="ec-tous">Tout cocher</button></span><div class="coches cl-membres" id="ec-mbr">' + ms.map(c => { const m = montantCit(c);
        return '<label class="' + (m ? 'on' : '') + '"><input type="checkbox" value="' + esc(c.id) + '"' + (m ? ' checked' : ' disabled') + '> ' + esc(c.nom) + ' <small>' + (m ? esc(fmtS(m)) + '/sem.' : c.thanerie ? '⚜ au thane' : c.garde === '1' ? 'garde · offerte' : c.cour === '1' ? 'cour · offerte' : '0') + '</small> <small class="ec-det" data-c="' + esc(c.id) + '"></small></label>'; }).join('') + '</div></div>' +
      '<p class="ec-total">Total : <b id="ec-tot"></b></p>',
      ouvert: () => {
        const calc = () => {
          const sem = [...document.querySelectorAll('#ec-sem input:checked')].map(i => i.value), ids = [...document.querySelectorAll('#ec-mbr input:checked')].map(i => i.value);
          let tot = 0, n = 0;
          ms.forEach(c => { const d = sem.filter(s => du(c, s)), on = ids.indexOf(c.id) >= 0, det = document.querySelector('.ec-det[data-c="' + c.id + '"]');
            if (det) det.textContent = !montantCit(c) ? '' : !sem.length ? '' : d.length === sem.length ? '' : d.length ? '(' + (sem.length - d.length) + ' sem. déjà réglée(s))' : '(déjà à jour)';
            if (on) { tot += d.length * montantCit(c); n += d.length; } });
          $('ec-tot').textContent = n ? n + ' paiement(s) — ' + fmtS(tot) : 'rien à encaisser';
          document.querySelectorAll('#ec-mbr label').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
          return n;
        };
        $('ec-sem').addEventListener('change', calc); $('ec-mbr').addEventListener('change', calc);
        $('ec-tous').onclick = () => { document.querySelectorAll('#ec-mbr input:not(:disabled)').forEach(i => { i.checked = true; }); calc(); };
        calc();
      },
      boutons: [{ t: 'Annuler' }, { t: 'Encaisser', cls: 'or', f: async () => {
        const semaines = [...document.querySelectorAll('#ec-sem input:checked')].map(i => i.value), citoyens = [...document.querySelectorAll('#ec-mbr input:checked')].map(i => i.value);
        if (!semaines.length) throw new Error('Cochez au moins une semaine.');
        if (!citoyens.length) throw new Error('Cochez au moins un membre.');
        maj(await api('encaisserClan', { clan: k.id, semaines, citoyens, par: val('ec-par'), note: val('ec-note') }));
        toast('Citoyenneté encaissée pour ' + k.nom + '.'); } }] });
  }

  // ---------- Trésor ----------
  /** Les grandes cartes du trésor : chacune résume une ou plusieurs catégories. « autres » = ce qui n'entre dans aucune autre carte du même sens. */
  const CARTES_TRESOR = [
    { k: 'salaires', t: 'Paiement des salaires', ico: '💰', sens: 'sortie', cats: ['Salaires'], qui: 'Pour qui' },
    { k: 'taxes', t: 'Taxes perçues', ico: '🏪', sens: 'entree', cats: ['Taxes'], qui: 'Établissement' },
    { k: 'loyers', t: 'Loyers perçus', ico: '🏠', sens: 'entree', cats: ['Loyers'], qui: 'Logement' },
    { k: 'cit', t: 'Citoyenneté', ico: '📜', sens: 'entree', cats: ['Citoyenneté'], qui: 'Citoyen' },
    { k: 'amendes', t: 'Amendes', ico: '⚖️', sens: 'entree', cats: ['Amendes'], qui: 'Condamné' },
    { k: 'dime', t: 'Dîme', ico: '⛪', sens: 'sortie', cats: ['Dîme', 'Dime', 'dîme', 'dime'], qui: 'Objet', ajout: 'Dîme' },
    { k: 'depenses', t: 'Dépenses diverses', ico: '🧾', sens: 'sortie', autres: true, qui: 'Objet', ajout: '' },
    { k: 'recettes', t: 'Recettes diverses', ico: '🪙', sens: 'entree', autres: true, qui: 'Objet', ajout: '' },
    { k: 'ajust', t: 'Ajustements du coffre', ico: '🔧', cats: ['Ajustement du coffre'], qui: 'Détail' }
  ];
  function dansCarte(c, t) {
    if (c.sens && t.sens !== c.sens) return false;
    if (c.cats) return c.cats.indexOf(t.categorie) >= 0;
    return !CARTES_TRESOR.some(o => o !== c && o.cats && o.cats.indexOf(t.categorie) >= 0 && (!o.sens || o.sens === t.sens));
  }
  /** Pour qui est une écriture (membre payé, établissement, maison, citoyen…), d'après le paiement lié. */
  function pourQui(t) {
    const p = t.ref && (S.d.paiements || []).find(x => x.id === t.ref);
    if (p) {
      if (p.type === 'salaire') { const m = membre(p.cible) || (S.d.gardes || []).find(g => g.id === p.cible); if (m) return m.nom; }
      if (p.type === 'taxe' || p.type === 'loyer_etab') { const e = (S.d.etablissements || []).find(x => x.id === p.cible); if (e) return e.nom; }
      if (p.type === 'loyer_maison') { const h = (S.d.maisons || []).find(x => x.id === p.cible); if (h) return h.nom + (h.occupant ? ' (' + h.occupant + ')' : ''); }
      if (p.type === 'citoyennete') { const c = (S.d.citoyens || []).find(x => x.id === p.cible); if (c) return c.nom; }
      if (p.type === 'amende') { const af = (S.d.affaires || []).find(x => x.id === p.cible); if (af) return af.personne; }
    }
    return t.libelle;
  }
  const signe = t => (t.sens === 'sortie' ? -1 : 1) * num(t.montant);
  RENDUS.tresor = () => {
    const sem = S.sem.tresor || semCour(), prec = ajout(sem, -7), ed = niv('tresor') >= 2, ts = S.d.tresor || [];
    const solde = Math.round(ts.reduce((t, x) => t + signe(x), 0) * 100) / 100;
    const ds = ts.filter(x => x.semaine === sem), dp = ts.filter(x => x.semaine === prec);
    const tot = (l, sens) => l.filter(x => x.sens === sens).reduce((t, x) => t + num(x.montant), 0);
    const cartes = CARTES_TRESOR.map(c => {
      const l = ds.filter(t => dansCarte(c, t)), lp = dp.filter(t => dansCarte(c, t));
      const v = c.sens ? l.reduce((a, t) => a + num(t.montant), 0) : l.reduce((a, t) => a + signe(t), 0);
      const vp = c.sens ? lp.reduce((a, t) => a + num(t.montant), 0) : lp.reduce((a, t) => a + signe(t), 0);
      const sens = c.sens || (v < 0 ? 'sortie' : 'entree');
      const diff = Math.round((v - vp) * 100) / 100;
      return '<button class="carte-t sens-' + sens + (l.length ? '' : ' vide') + '" data-act="carteT" data-k="' + c.k + '">' +
        '<span class="ct-ico" aria-hidden="true">' + c.ico + '</span><span class="ct-titre">' + esc(c.t) + '</span>' +
        '<b class="ct-mt">' + (c.sens === 'sortie' && v ? '− ' : c.sens === 'entree' && v ? '+ ' : '') + esc(fmtS(c.sens ? v : v)) + '</b>' +
        '<span class="ct-pied"><span>' + (l.length ? l.length + ' opération' + (l.length > 1 ? 's' : '') : 'aucune opération') + '</span>' +
        '<span title="Comparé à la semaine précédente (' + esc(fmtS(vp)) + ')">' + (!diff ? 'comme la sem. préc.' : (diff > 0 ? '▲ ' : '▼ ') + esc(fmtS(Math.abs(diff))) + ' vs sem. préc.') + '</span></span>' +
        '<span class="ct-voir">Voir le détail →</span></button>';
    });
    $('page').innerHTML = entete('Trésor', 'Le coffre de la Châtellerie. Chaque carte résume une catégorie pour la semaine choisie : cliquez dessus pour voir le détail, ligne par ligne.',
      selSemaine('tresor') + (ed ? '<button class="btn" data-act="mouv" data-s="entree">+ Recette</button><button class="btn or" data-act="mouv" data-s="sortie">+ Dépense</button>' : '')) +
      '<div class="chiffres"><div class="chiffre' + (solde < 0 ? ' alerte' : '') + '"><b>' + esc(fmtS(solde)) + '</b><small>solde du trésor — montant total dans le coffre</small>' +
        (ed ? '<button class="btn-ajust" data-act="ajusterSolde" title="Ajuster le solde au montant réellement compté dans le coffre" aria-label="Ajuster le solde">✎</button>' : '') + '</div>' +
        '<div class="chiffre"><b>' + esc(fmtS(tot(ds, 'entree'))) + '</b><small>entrées de la semaine</small></div>' +
        '<div class="chiffre"><b>' + esc(fmtS(tot(ds, 'sortie'))) + '</b><small>sorties de la semaine</small></div></div>' +
      '<div class="cartes-t">' + cartes.join('') + '</div>';
  };
  /** Le livre d'une carte : toutes ses écritures de la semaine, ligne par ligne. */
  function ouvrirCarteT(k) {
    const c = CARTES_TRESOR.find(x => x.k === k), sem = S.sem.tresor || semCour(), ed = niv('tresor') >= 2;
    const l = (S.d.tresor || []).filter(t => t.semaine === sem && dansCarte(c, t)).sort((a, b) => cleEcr(a).localeCompare(cleEcr(b)));
    const total = l.reduce((a, t) => a + (c.sens ? num(t.montant) : signe(t)), 0);
    const parQui = {}; l.forEach(t => { const q = pourQui(t); parQui[q] = (parQui[q] || 0) + num(t.montant); });
    fenetre({ titre: c.ico + ' ' + c.t + ' — ' + fmtSem(sem), large: true, html: l.length ?
      '<div class="grand-livre livre">' + tableau([['Date'], [c.qui], ['Libellé'], ['Montant', 'num'], ['Par'], ['', 'act']], l.map(t =>
        '<tr><td>' + esc(fmtJ(t.date)) + '</td><td><b>' + esc(pourQui(t)) + '</b></td><td><small>' + (pourQui(t) === t.libelle ? '' : esc(t.libelle)) + '</small></td>' +
        '<td class="num ' + (t.sens === 'sortie' ? 'depense' : 'recette') + '">' + (t.sens === 'sortie' ? '− ' : '+ ') + esc(fmtS(t.montant)) + '</td><td>' + esc(t.par) + '<br><small>' + esc(t.le) + '</small></td>' +
        '<td class="act">' + (ed && t.ref ? '<button class="btn petit" data-act="annulerP" data-id="' + esc(t.ref) + '" title="Annuler ce paiement">↺</button>' : '') + '</td></tr>'),
        '<tr><td colspan="3">Total — ' + l.length + ' opération' + (l.length > 1 ? 's' : '') + '</td><td class="num">' + esc(fmtS(total)) + '</td><td colspan="2"></td></tr>') + '</div>' +
        (Object.keys(parQui).length > 1 && Object.keys(parQui).length < l.length ? '<details class="detail-q"><summary>Total par ' + esc(c.qui.toLowerCase()) + '</summary>' + Object.keys(parQui).sort((a, b) => parQui[b] - parQui[a]).map(q => '<div class="ligne-p"><span>' + esc(q) + '</span><b>' + esc(fmtS(parQui[q])) + '</b></div>').join('') + '</details>' : '')
      : vide('Aucune opération cette semaine.'),
      boutons: (ed && c.ajout !== undefined ? [{ t: c.sens === 'sortie' ? '+ Dépense' : '+ Recette', f: () => { ouvrirMouvement(c.sens, c.ajout); return false; } }] : []).concat([{ t: '⬇ PDF', f: () => { telecharger(c.k + '-' + sem + '.csv', [['Date', c.qui, 'Libellé', 'Sens', 'Montant', 'Par', 'Le']].concat(l.map(t => [fmtJ(t.date), pourQui(t), t.libelle, t.sens === 'sortie' ? 'Sortie' : 'Entrée', num(t.montant), t.par, t.le]))); return false; } },
        { t: '📒 Livre de comptes', f: () => { S.f.lcat = c.cats && c.cats.length === 1 ? c.cats[0] : ''; S.f.lsens = c.sens || ''; S.f.lper = 'sem'; S.sem.livre = sem; S.page = 'livre'; ecrireLocal('chat-page', 'livre'); dessiner(); } },
        { t: 'Fermer', cls: 'or' }]) });
    $('mg-corps').onclick = ev => { const b = ev.target.closest('[data-act]'); if (b) { fermer(); actions(b); } };
  }
  function ouvrirAjustement() {
    const solde = Math.round((S.d.tresor || []).reduce((t, x) => t + signe(x), 0) * 100) / 100;
    fenetre({ titre: 'Ajuster le solde du coffre', html: '<p class="aide">Solde actuel d\'après les comptes : <b>' + esc(fmtS(solde)) + '</b>. Indiquez ce qu\'il y a réellement dans le coffre : l\'écart sera inscrit au livre de comptes comme « Ajustement du coffre ».</p>' +
      entree('aj-mt', 'Montant compté dans le coffre', solde, 'type="number" step="0.01"') + '<p>Écart : <b id="aj-ecart">—</b></p>' +
      entree('aj-motif', 'Motif (facultatif)', '', 'maxlength="150" placeholder="Ex. : recompte du coffre, erreur de caisse…"'),
      ouvert: () => { const c = () => { const e = Math.round((num($('aj-mt').value) - solde) * 100) / 100; $('aj-ecart').textContent = $('aj-mt').value === '' ? '—' : (e > 0 ? '+ ' : e < 0 ? '− ' : '') + fmtS(Math.abs(e)); $('aj-ecart').className = e > 0 ? 'etat ok' : e < 0 ? 'etat retard' : ''; }; $('aj-mt').addEventListener('input', c); c(); $('aj-mt').select(); },
      boutons: [{ t: 'Annuler' }, { t: 'Ajuster', cls: 'or', f: async () => { maj(await api('ajusterSolde', { montant: val('aj-mt'), motif: val('aj-motif') })); toast('Solde ajusté.'); } }] });
  }
  // ---------- Livre de comptes ----------
  const cleEcr = t => (t.date || '') + ' ' + cleLe(t.le) + ' ' + t.id;
  /** Toutes les écritures du trésor, de la plus ancienne à la plus récente, avec le solde après chacune. */
  /** Catégories dont les recettes d'une même semaine tiennent sur une seule ligne du livre (affichage seulement) :
   *  titre de la ligne, et comment retrouver le nom (citoyen, maison, entreprise) dans le libellé d'origine. */
  const REGROUPES = {
    'Citoyenneté': { titre: 'Citoyenneté de la semaine', nom: l => l.replace(/^Citoyenneté\s*(de\s+)?/i, '').replace(/\s*\(.*\)\s*$/, '') },
    'Loyers': { titre: 'Loyers de la semaine', nom: l => l.replace(/^Loyer\s+(de\s+)?/i, '') }
  };
  function regrouperParSemaine(l) {
    const groupes = {}, out = [];
    l.forEach(t => {
      const R = REGROUPES[t.categorie];
      if (!R || t.sens === 'sortie') { out.push(t); return; }
      const sw = t.date ? lundi(t.date) : t.semaine, k = t.categorie + '|' + sw;
      let g = groupes[k];
      if (!g) { g = groupes[k] = { id: 'grp-' + k, categorie: t.categorie, sens: 'entree', montant: 0, lignes: [], date: t.date, semaine: t.semaine, le: t.le }; out.push(g); }
      g.lignes.push(t); g.montant = Math.round((g.montant + num(t.montant)) * 100) / 100;
      if (cleEcr(t) > cleEcr(g)) { g.date = t.date; g.le = t.le; }   // la ligne se place à la date du dernier paiement de la semaine
    });
    Object.values(groupes).forEach(g => {
      const R = REGROUPES[g.categorie], n = g.lignes.length, sems = [...new Set(g.lignes.map(t => t.semaine))];
      g.semaine = sems.length === 1 ? sems[0] : '';
      g.par = [...new Set(g.lignes.map(t => t.par).filter(Boolean))].join(', ');
      const cpt = {}; g.lignes.forEach(t => { const nm = R.nom(String(t.libelle || '')).trim(); if (nm) cpt[nm] = (cpt[nm] || 0) + 1; });
      g.noms = Object.keys(cpt).map(nm => nm + (cpt[nm] > 1 ? ' ×' + cpt[nm] : ''));
      g.libelle = R.titre + ' — ' + n + ' paiement' + (n > 1 ? 's' : '');
    });
    return out.map(t => t.lignes && t.lignes.length === 1 ? t.lignes[0] : t);   // un seul paiement : la ligne d'origine
  }
  function ecritures() {
    let solde = 0;
    return regrouperParSemaine(S.d.tresor || []).sort((a, b) => cleEcr(a).localeCompare(cleEcr(b))).map(t => { solde = Math.round((solde + (t.sens === 'sortie' ? -1 : 1) * num(t.montant)) * 100) / 100; return Object.assign({}, t, { solde }); });
  }
  function periodeLivre() {
    const per = S.f.lper || '4', sc = semCour();
    if (per === 'perso') return { du: S.f.ldu || ajout(sc, -28), au: S.f.lau || S.d.aujourdhui };
    if (per === 'tout') return { du: '0000-00-00', au: '9999-12-31' };
    if (per === 'sem') { const s = S.sem.livre || sc; return { du: s, au: ajout(s, 6) }; }
    return { du: ajout(sc, -7 * (Number(per) - 1)), au: '9999-12-31' };
  }
  function lignesLivre() {
    const tout = ecritures(), P = periodeLivre(), q = normal(S.f.livre || ''), fc = S.f.lcat || '', fs = S.f.lsens || '';
    const avant = tout.filter(t => t.date < P.du), ouverture = avant.length ? avant[avant.length - 1].solde : 0;
    const dans = tout.filter(t => t.date >= P.du && t.date <= P.au);
    const l = dans.filter(t => (!fc || t.categorie === fc) && (!fs || t.sens === fs) && (!q || normal(t.libelle + ' ' + t.categorie + ' ' + t.par + ' ' + (t.noms || []).join(' ')).indexOf(q) >= 0));
    return { P, ouverture, cloture: dans.length ? dans[dans.length - 1].solde : ouverture, l, filtre: !!(q || fc || fs) };
  }
  /** Facture de la taxe à l'Empire (même calcul que le serveur) : taux × recette des gains de la semaine, hors Compagnie Orientale et frappe de monnaie. */
  function factureEmpire(sem) {
    const f = { gains: 0, depenses: 0, compagnie: 0, frappe: 0, autres: 0, nG: 0, nD: 0 };
    (S.d.tresor || []).forEach(t => {
      if (t.ref === 'report' || (t.date ? lundi(t.date) : t.semaine) !== sem) return;
      const m = num(t.montant), sortie = t.sens === 'sortie';
      if (t.categorie === 'Compagnie Orientale') { if (!sortie) f.compagnie += m; return; }
      if (t.categorie === 'Frappe de monnaie') { if (!sortie) f.frappe += m; return; }
      if (t.categorie === 'Recettes non imposables') { if (!sortie) f.autres += m; return; }
      if (t.categorie === 'Taxe impériale') return;
      if (sortie) { f.depenses += m; f.nD++; } else { f.gains += m; f.nG++; }
    });
    ['gains', 'depenses', 'compagnie', 'frappe', 'autres'].forEach(k => { f[k] = Math.round(f[k] * 100) / 100; });
    f.total = Math.round((f.gains + f.compagnie + f.frappe + f.autres) * 100) / 100;
    f.resultat = f.gains;
    f.taux = num(S.d.reglages.taux_empire);
    f.du = Math.max(0, Math.round(f.gains * f.taux) / 100);
    return f;
  }
  /** Carte « Taxe à l'Empire » du livre de comptes. */
  function carteEmpire() {
    const sem = S.sem.empire || semCour(), ed = niv('tresor') >= 2, f = factureEmpire(sem), p = paiement('taxe_empire', 'empire', sem);
    return '<div class="chiffre empire">' +
      '<div class="emp-tete"><small>Taxe à l\'Empire · ' + esc(String(f.taux).replace('.', ',')) + ' %</small>' + (ed ? '<button class="btn petit" data-act="tauxEmpire" title="Modifier le pourcentage">✎ %</button>' : '') + '</div>' +
      '<b>' + esc(fmtS(p ? p.montant : f.du)) + '</b>' +
      '<div class="emp-sem">' + selSemaine('empire') + '</div>' +
      (p ? '<div class="emp-ok">✓ Versée par ' + esc(p.par) + ' le ' + esc(p.le) + (ed ? ' <button class="btn lien" data-act="annulerP" data-id="' + esc(p.id) + '">annuler</button>' : '') + '</div><button class="btn petit" data-act="factureEmpire">Voir la facture</button>'
        : '<small class="emp-base">' + esc(String(f.taux).replace('.', ',')) + ' % de ' + esc(fmtS(f.gains)) + ' de recette des gains (hors Compagnie et frappe)</small>' + (ed ? '<button class="btn or petit" data-act="factureEmpire">Procéder au paiement</button>' : '<button class="btn petit" data-act="factureEmpire">Voir la facture</button>')) +
      '</div>';
  }
  /** La facture : détail du calcul, puis « Effectuer le paiement ». */
  function ouvrirFactureEmpire() {
    const sem = S.sem.empire || semCour(), f = factureEmpire(sem), p = paiement('taxe_empire', 'empire', sem), ed = niv('tresor') >= 2;
    const L = (t, sous, m, cls) => '<div class="fe-l' + (cls ? ' ' + cls : '') + '"><div><b>' + t + '</b>' + (sous ? '<small>' + sous + '</small>' : '') + '</div><span>' + m + '</span></div>';
    const tx = String(f.taux).replace('.', ',');
    fenetre({ titre: 'Taxe à l\'Empire', html:
      '<div class="facture"><div class="fe-entete"><div><small>Facture</small><b>' + esc(nomAppli()) + ' → Empire</b></div><div class="fe-sem">' + esc(fmtSem(sem)) + '</div></div>' +
        L('Recette des gains', f.nG + ' entrée' + (f.nG > 1 ? 's' : '') + ' de la semaine, hors Compagnie Orientale et frappe de monnaie · imposée', esc(fmtS(f.gains))) +
        L('Recette des gains de la Compagnie Orientale', 'Non imposée', esc(fmtS(f.compagnie)), 'hors') +
        L('Recette des gains de la frappe de monnaie', 'Non imposée', esc(fmtS(f.frappe)), 'hors') +
        (f.autres ? L('Autres recettes non imposables', 'Non imposées', esc(fmtS(f.autres)), 'hors') : '') +
        L('Somme totale des recettes', 'Gains + Compagnie Orientale + frappe de monnaie' + (f.autres ? ' + autres' : ''), esc(fmtS(f.total)), 'somme') +
        '<div class="fe-total"><div><b>Dû à l\'Empire</b><small>' + tx + ' % de la recette des gains (' + esc(fmtS(f.gains)) + ')' + (f.gains <= 0 ? ' — aucune recette imposable : rien à verser' : '') + '</small></div><span>' + esc(fmtS(p ? p.montant : f.du)) + '</span></div>' +
        (p ? '<p class="fe-paye">✓ Payée par ' + esc(p.par) + ' le ' + esc(p.le) + '</p>' : '') +
      '</div>',
      boutons: p || !ed ? [{ t: 'Fermer' }] : [{ t: 'Annuler' }, { t: 'Effectuer le paiement', cls: 'or', desactive: !(f.du > 0), f: async () => {
        maj(await api('payerEmpire', { semaine: sem, montant: f.du })); toast(fmtS(f.du) + ' versés à l\'Empire.');
      } }] });
  }
  RENDUS.livre = () => {
    const L = lignesLivre(), per = S.f.lper || '4';
    const soldeActuel = Math.round((S.d.tresor || []).reduce((t, x) => t + (x.sens === 'sortie' ? -1 : 1) * num(x.montant), 0) * 100) / 100;
    const cats = [...new Set((S.d.tresor || []).map(t => t.categorie).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const somme = (l, sens) => l.filter(t => (t.sens === 'sortie') === (sens === 'sortie')).reduce((a, t) => a + num(t.montant), 0);
    const rec = somme(L.l, 'entree'), dep = somme(L.l, 'sortie');
    const parSem = {}; L.l.forEach(t => { (parSem[t.date ? lundi(t.date) : t.semaine] = parSem[t.date ? lundi(t.date) : t.semaine] || []).push(t); });
    // du plus récent (en haut) au plus ancien ; le numéro et le solde restent ceux de l'ordre chronologique
    let semPrec = '', n = L.l.length + 1;
    const lignes = [];
    L.l.slice().reverse().forEach(t => {
      const sw = t.date ? lundi(t.date) : t.semaine;
      if (sw !== semPrec) {
        semPrec = sw;
        const r = somme(parSem[sw], 'entree'), d = somme(parSem[sw], 'sortie');
        lignes.push('<tr class="sem-livre"><td colspan="4">' + esc(fmtSem(sw).replace(/^s/, 'S')) + '</td><td class="num">' + (r ? esc(fmtS(r)) : '') + '</td><td class="num">' + (d ? esc(fmtS(d)) : '') + '</td><td class="num"><small>' + (r - d >= 0 ? '+ ' : '') + esc(fmtS(r - d)) + '</small></td></tr>');
      }
      n--;
      lignes.push('<tr><td class="num"><small>' + n + '</small></td><td>' + esc(fmtJ(t.date)) + '</td><td>' + esc(t.libelle) + (t.noms && t.noms.length ? '<br><small class="cit-noms" title="' + esc(t.noms.join(', ')) + '">' + esc(t.noms.slice(0, 12).join(', ')) + (t.noms.length > 12 ? ' et ' + (t.noms.length - 12) + ' autre(s)' : '') + '</small>' : '') + (t.par ? '<br><small>par ' + esc(t.par) + (t.semaine && t.semaine !== sw ? ' · pour la semaine du ' + esc(fmtCourt(t.semaine)) : '') + '</small>' : '') + '</td><td><span class="cat-l">' + esc(t.categorie) + '</span></td>' +
        '<td class="num recette">' + (t.sens === 'sortie' ? '' : esc(fmtS(t.montant))) + '</td><td class="num depense">' + (t.sens === 'sortie' ? esc(fmtS(t.montant)) : '') + '</td><td class="num solde' + (t.solde < 0 ? ' neg' : '') + '">' + esc(fmtS(t.solde)) + '</td></tr>');
    });
    if (!L.filtre && per !== 'tout') lignes.push('<tr class="report"><td></td><td>' + esc(fmtJ(L.P.du)) + '</td><td colspan="4"><i>Solde reporté (début de la période)</i></td><td class="num solde">' + esc(fmtS(L.ouverture)) + '</td></tr>');
    $('page').innerHTML = entete('Livre de comptes', 'Le registre de toutes les écritures du trésor, ligne par ligne : recettes, dépenses et solde après chaque opération. Loyers, taxes, citoyenneté, amendes et soldes y sont inscrits automatiquement.',
      '<button class="btn" data-act="exportLivre">⬇ Télécharger (PDF)</button>' + (niv('tresor') >= 2 ? '<button class="btn" data-act="mouv" data-s="entree">+ Recette</button><button class="btn or" data-act="mouv" data-s="sortie">+ Dépense</button>' : '')) +
      '<div class="filtres-livre"><select class="mini" data-f="lper" aria-label="Période">' + [['sem', 'Une semaine'], ['4', '4 dernières semaines'], ['12', '12 dernières semaines'], ['26', '6 derniers mois'], ['52', '12 derniers mois'], ['tout', 'Depuis le début'], ['perso', 'Dates au choix…']].map(o => '<option value="' + o[0] + '"' + (per === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
        (per === 'sem' ? selSemaine('livre') : '') + (per === 'perso' ? '<label class="mini-d">du <input type="date" data-f="ldu" value="' + esc(L.P.du) + '"></label><label class="mini-d">au <input type="date" data-f="lau" value="' + esc(L.P.au) + '"></label>' : '') +
        '<select class="mini" data-f="lsens" aria-label="Sens"><option value="">Recettes et dépenses</option><option value="entree"' + (S.f.lsens === 'entree' ? ' selected' : '') + '>Recettes</option><option value="sortie"' + (S.f.lsens === 'sortie' ? ' selected' : '') + '>Dépenses</option></select>' +
        '<select class="mini" data-f="lcat" aria-label="Catégorie"><option value="">Toutes les catégories</option>' + cats.map(c => '<option' + (S.f.lcat === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
        '<input class="recherche" data-f="livre" placeholder="Chercher un libellé…" value="' + esc(S.f.livre || '') + '"></div>' +
      '<div class="chiffres"><div class="chiffre' + (soldeActuel < 0 ? ' alerte' : '') + '"><b>' + esc(fmtS(soldeActuel)) + '</b><small>solde actuel du trésor</small></div><div class="chiffre"><b>' + esc(fmtS(rec)) + '</b><small>recettes' + (L.filtre ? ' (filtrées)' : '') + '</small></div><div class="chiffre"><b>' + esc(fmtS(dep)) + '</b><small>dépenses' + (L.filtre ? ' (filtrées)' : '') + '</small></div>' + carteEmpire() + '</div>' +
      (L.l.length ? '<div class="grand-livre livre">' + tableau([['N°', 'num'], ['Date'], ['Libellé'], ['Catégorie'], ['Recette', 'num'], ['Dépense', 'num'], ['Solde', 'num']], lignes,
        '<tr><td colspan="4">Totaux — ' + L.l.length + ' écriture' + (L.l.length > 1 ? 's' : '') + '</td><td class="num">' + esc(fmtS(rec)) + '</td><td class="num">' + esc(fmtS(dep)) + '</td><td class="num">' + (rec - dep >= 0 ? '+ ' : '') + esc(fmtS(rec - dep)) + '</td></tr>') + '</div>' +
        (L.filtre ? '<p class="aide">Le solde de chaque ligne est celui du trésor après l\'opération, toutes catégories confondues.</p>' : '') : vide('Aucune écriture sur cette période.'));
  };
  function exporterLivre() {
    const L = lignesLivre();
    telecharger('livre-de-comptes-faillaise-' + S.d.aujourdhui + '.csv', [['N°', 'Date', 'Semaine du', 'Libellé', 'Catégorie', 'Recette', 'Dépense', 'Solde', 'Enregistré par']]
      .concat(L.P.du === '0000-00-00' ? [] : [['', fmtJ(L.P.du), '', 'Solde reporté', '', '', '', L.ouverture, '']])
      .concat(L.l.map((t, i) => [i + 1, fmtJ(t.date), fmtJ(t.semaine), t.libelle, t.categorie, t.sens === 'sortie' ? '' : num(t.montant), t.sens === 'sortie' ? num(t.montant) : '', t.solde, t.par])));
    toast(L.l.length + ' écriture(s) exportée(s).');
  }
  function ouvrirMouvement(sens, cat) {
    fenetre({ titre: cat ? (sens === 'sortie' ? 'Nouvelle dépense — ' : 'Nouvelle recette — ') + cat : sens === 'sortie' ? 'Nouvelle dépense' : 'Nouvelle recette', html:
      '<div class="rang">' + entree('mv-montant', 'Montant', '', 'type="number" min="0" step="1"') + champ('', 'Catégorie', '<input id="mv-cat" list="mv-cats" maxlength="40" value="' + esc(cat || '') + '" placeholder="' + (sens === 'sortie' ? 'Dépenses' : 'Recettes diverses') + '"><datalist id="mv-cats">' + [...new Set((sens === 'sortie' ? ['Dîme'] : []).concat((S.d.tresor || []).filter(x => x.sens === sens).map(x => x.categorie)))].map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') + '</div>' +
      entree('mv-lib', 'Libellé', '', 'maxlength="200" placeholder="' + (sens === 'sortie' ? 'Ex. : achat d\'armures' : 'Ex. : amende') + '"') + entree('mv-sem', 'Semaine concernée', S.sem.tresor || S.sem.livre || semCour(), 'type="date"'),
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('ajouterMouvement', { sens, montant: val('mv-montant'), categorie: val('mv-cat'), libelle: val('mv-lib'), semaine: val('mv-sem') })); toast('Mouvement enregistré.'); } }] });
  }

  // ---------- Comptes ----------
  /** Grades que je peux donner (null = tous : admin) ; un non-admin ne gère que la garde, sous son rang. */
  const gerable = gid => !S.d.moi.gerables || S.d.moi.gerables.indexOf(gid) >= 0;
  RENDUS.comptes = () => {
    const ed = niv('comptes') >= 2, q = normal(S.f.comptes || ''), inactifs = !!S.f.comptesIn;
    const cs = S.d.membres.filter(m => (inactifs || m.actif) && (!q || normal(m.nom + ' ' + grade(m.grade).nom).indexOf(q) >= 0)).sort((a, b) => (b.actif - a.actif) || grade(b.grade).rang - grade(a.grade).rang || a.nom.localeCompare(b.nom, 'fr'));
    $('page').innerHTML = entete('Comptes', 'Chaque membre de la Châtellerie a un compte. À sa première connexion, il choisit lui-même son mot de passe. Les admins ont tous les droits ; les autres comptes ont les droits des membres (page Grades et droits).',
      '<input class="recherche" data-f="comptes" placeholder="Chercher…" value="' + esc(S.f.comptes || '') + '"><label class="case" style="margin:0"><input type="checkbox" data-act="inactifs" data-p="comptes"' + (inactifs ? ' checked' : '') + '> Désactivés</label>' + (ed ? '<button class="btn or" data-act="compte">+ Nouveau compte</button>' : '')) +
      tableau([['Nom'], ['Grade'], ['Droits'], ['Statut'], ['Mot de passe'], ['Créé le'], ['', 'act']], cs.map(m => '<tr class="' + (m.actif ? '' : 'inactif') + '"><td>' + esc(m.nom) + (m.note ? '<br><small>' + esc(m.note) + '</small>' : '') + '</td><td>' + badgeGrade(m.grade) + '</td><td>' + (m.admin ? '<span class="etiq-admin">Admin</span>' : '<small>Membre</small>') + '</td><td>' + badgeStatut(m.statut) + '</td><td>' + (m.aMdp ? '<span class="etat ok">choisi</span>' : '<span class="etat du">à choisir</span>') + '</td><td><small>' + esc(m.cree_le || '') + '</small></td><td class="act">' + (ed && gerable(m.grade) ? '<button class="btn petit" data-act="compte" data-id="' + esc(m.id) + '">Modifier</button>' : '') + '</td></tr>'));
  };
  function ouvrirCompte(id) {
    const m = id ? membre(id) : null;
    fenetre({ titre: m ? m.nom : 'Nouveau compte', html:
      '<div class="rang">' + entree('co-nom', 'Nom', m && m.nom, 'maxlength="40"') + choix('co-grade', 'Grade', S.d.grades.filter(g => (g.id !== 'jarl' || S.d.moi.jarl || (m && m.grade === 'jarl')) && gerable(g.id)).map(g => [g.id, g.nom]), m ? m.grade : ((S.d.grades.find(g => g.id === 'recrue' && gerable(g.id)) || S.d.grades.filter(g => gerable(g.id)).pop() || {}).id)) + '</div>' +
      (S.d.moi.gerables ? '<p class="aide">Vous pouvez créer les comptes de la garde et promouvoir jusqu\'au grade juste sous le vôtre.</p>' : '') +
      '<div class="rang">' + choix('co-statut', 'Statut', S.d.statuts.map(s => [s.id, s.nom]), m ? m.statut : S.d.statuts[0].id) + (S.d.moi.admin || niv('salaires') >= 2 ? entree('co-prime', 'Prime hebdomadaire', m ? m.prime : 0, 'type="number" min="0" step="1"') : '') + '</div>' +
      zone('co-note', 'Note', m && m.note, 'maxlength="500"') +
      (m && m.aMdp ? caseC('co-reinit', 'Réinitialiser le mot de passe (il en choisira un nouveau à sa prochaine connexion)', false) : '<p class="aide">' + (m ? 'Ce compte n\'a pas encore de mot de passe : il le choisira à sa première connexion.' : 'La personne choisira son mot de passe à sa première connexion.') + '</p>') +
      (S.d.moi.admin && S.d.modeGrade && m && m.grade !== 'jarl' ? (() => {
        const g = S.d.grades.find(x => x.id === m.grade), ex = m.exceptions || {}, lib = n => n === 2 ? '✎ modification' : n === 1 ? '👁 lecture' : 'invisible';
        const pages = Object.keys(NOMS_DROITS).filter(p => PAGES_RETIREES.indexOf(p) < 0 && p !== 'frais');
        return '<details class="co-exceptions"' + (Object.keys(ex).length ? ' open' : '') + '><summary>Exceptions à son grade' + (Object.keys(ex).length ? ' (' + Object.keys(ex).length + ')' : '') + '</summary>' +
          '<p class="aide">Par défaut, ' + esc(m.nom) + ' a les droits de son grade (' + esc(g ? g.nom : '?') + '). Change une page ici pour lui donner ou lui retirer un accès, à lui seul.</p>' +
          '<div class="tableau-b"><table class="t droits"><tbody>' + pages.map(p => '<tr><td>' + esc(NOMS_DROITS[p]) + '</td><td><select data-exc="' + p + '"><option value="">Comme son grade (' + (g ? lib(g.droits[p]) : '—') + ')</option>' +
            [[0, 'Invisible'], [1, '👁 Lecture seule'], [2, '✎ Modification']].map(o => '<option value="' + o[0] + '"' + (ex[p] === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></td></tr>').join('') + '</tbody></table></div></details>';
      })() : '') +
      (S.d.moi.admin ? '<div class="co-admin">' + caseC('co-admin', S.d.modeGrade ? 'Admin — tous les droits sur l\'appli, quel que soit son grade' : 'Admin — tous les droits sur l\'appli (sinon : les droits des membres)', m ? (S.d.modeGrade ? m.adminCoche : m.admin) : false) + (m && m.grade === 'jarl' ? '<small class="aide">Un Jarl est toujours admin.</small>' : '') + '</div>' : '') +
      (m && !m.actif ? '<p class="aide co-suppr">Ce compte est supprimé : il n\'a plus accès à l\'appli.' + (S.d.moi.supprime ? ' Vous pouvez le rétablir.' : '') + '</p>' : ''),
      ouvert: () => { if (m && m.grade === 'jarl' && $('co-admin')) $('co-admin').disabled = true; },
      boutons: (m && S.d.moi.supprime && m.id !== S.d.moi.id ? [m.actif
          ? { t: '🗑 Supprimer le compte', cls: 'danger gauche', confirmer: 'Supprimer le compte de ' + m.nom + ' ? Il n\'aura plus accès à l\'appli (son historique reste dans les registres ; le compte peut être rétabli).', f: async () => { maj(await api('supprimerCompte', { id: m.id })); toast('Compte de ' + m.nom + ' supprimé.'); } }
          : { t: '↺ Rétablir le compte', cls: 'gauche', f: async () => { maj(await api('supprimerCompte', { id: m.id, retablir: true })); toast('Compte de ' + m.nom + ' rétabli.'); } }] : []).concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        let d = await api('enregistrerCompte', { id: m ? m.id : '', nom: val('co-nom'), grade: val('co-grade'), statut: val('co-statut'), prime: val('co-prime'), note: val('co-note'), reinitialiser: !!val('co-reinit'), actif: m ? m.actif : true, admin: S.d.moi.admin ? val('co-admin') : undefined });
        const sels = $('mg-corps').querySelectorAll('[data-exc]');
        if (m && sels.length) {
          const droits = {}; sels.forEach(s => { if (s.value !== '') droits[s.dataset.exc] = Number(s.value); });
          const avant = m.exceptions || {};
          if (JSON.stringify(Object.keys(droits).sort().map(k => k + droits[k])) !== JSON.stringify(Object.keys(avant).sort().map(k => k + avant[k]))) d = await api('enregistrerExceptions', { id: m.id, droits });
        }
        maj(d); toast('Compte enregistré.'); } }]) });
  }

  // ---------- Journal ----------
  /** Annuler une action du Journal (Sakéré) : remet les données comme avant ; prévient si elles ont été retouchées depuis. */
  function annulerJournal(ref) {
    const x = (S.journal || []).find(j => j.ref === ref); if (!x) return;
    const memes = S.journal.filter(j => j.ref === ref);
    const fin = r => { maj(r); S.journal = null; if (S.page === 'journal') RENDUS.journal(); toast('Action annulée : les données sont revenues comme avant.'); };
    fenetre({ titre: '↶ Annuler cette action ?', html: '<p><b>' + esc(x.action) + '</b> — ' + esc(x.par) + ', ' + esc(x.date) + '</p>' +
      (memes.length > 1 ? '<ul class="aide">' + memes.map(j => '<li>' + esc(j.action) + (j.detail ? ' — ' + esc(j.detail) : '') + '</li>').join('') + '</ul>' : (x.detail ? '<p class="aide">' + esc(x.detail) + '</p>' : '')) +
      '<p class="aide">Tout ce que cette action a changé est remis comme avant : ce qu\'elle a créé disparaît, ce qu\'elle a supprimé revient, ce qu\'elle a modifié reprend son ancienne valeur. L\'annulation est notée dans le Journal (et peut elle-même être annulée).</p>',
      boutons: [{ t: 'Retour' }, { t: '↶ Annuler l\'action', cls: 'danger', f: async () => {
        try { fin(await api('annulerAction', { ref })); }
        catch (e) {
          const m = msg(e); if (m.indexOf('CONFLIT|') !== 0) throw e;
          setTimeout(() => fenetre({ titre: '⚠ Données modifiées depuis', html: '<p>Depuis cette action, d\'autres modifications ont touché les mêmes éléments (' + esc(m.slice(8)) + ').</p><p class="aide">Si tu annules quand même, ces éléments reprennent leur état d\'avant l\'action, et les modifications faites depuis sur eux sont perdues.</p>',
            boutons: [{ t: 'Retour' }, { t: 'Annuler quand même', cls: 'danger', f: async () => fin(await api('annulerAction', { ref, forcer: true })) }] }), 50);
        }
      } }] });
  }
  RENDUS.journal = () => {
    const q = normal(S.f.journal || '');
    const l = (S.journal || []).filter(x => !q || normal(x.par + ' ' + x.action + ' ' + x.detail).indexOf(q) >= 0);
    $('page').innerHTML = entete('Journal', 'Qui a fait quoi, et quand.', '<input class="recherche" data-f="journal" placeholder="Filtrer…" value="' + esc(S.f.journal || '') + '"><button class="btn" data-act="journalMaj">Actualiser</button>') +
      (S.journal ? (l.length ? '<div class="carte">' + l.slice(0, 500).map(x => '<div class="ligne-j' + (x.annule ? ' j-annule' : '') + '"><small>' + esc(x.date) + '</small><b>' + esc(x.par) + '</b><span>' + esc(x.action) + (x.detail ? ' — ' + esc(x.detail) : '') +
        (x.annule ? ' <em class="j-annulee">↶ ' + esc(x.annule) + '</em>' : '') + '</span>' +
        (S.d.moi.annuleur && x.annulable ? '<button class="btn petit" data-act="annulerJ" data-ref="' + esc(x.ref) + '" title="Remet les données comme avant cette action">↶ Annuler</button>' : '') + '</div>').join('') + '</div>' : vide('Rien pour l\'instant.')) : '<div class="chargement">Chargement…</div>');
    if (!S.journal) api('journal').then(j => { S.journal = j; if (S.page === 'journal') RENDUS.journal(); }).catch(e => toast(msg(e), true));
  };

  // ---------- Grades et droits ----------
  RENDUS.admin = () => {
    const ed = niv('admin') >= 2, r = S.d.reglages;
    const nb = id => S.d.membres.filter(m => m.actif && m.grade === id).length;
    const dm = S.d.droitsMembres, admins = S.d.membres.filter(m => m.actif && m.admin);
    const PAGES_ADM = ['comptes', 'journal', 'admin'];
    const visibles = Object.keys(NOMS_DROITS).filter(p => PAGES_RETIREES.indexOf(p) < 0 && p !== 'frais');
    const acces = g => g.systeme || visibles.every(p => g.droits[p] === 2) ? '<span class="etiq-admin">Tous les droits</span>'
      : (visibles.filter(p => g.droits[p]).map(p => '<span class="acces-p' + (g.droits[p] === 2 ? ' mod' : '') + '">' + (g.droits[p] === 2 ? '✎ ' : '👁 ') + esc(NOMS_DROITS[p].replace(/ \(.*\)$/, '')) + '</span>').join(' ') || '<small class="aide">Planning des intendants et notes de frais seulement</small>');
    const exceptions = S.d.membres.filter(m => m.actif && m.exceptions && Object.keys(m.exceptions).length);
    const parGrade = !S.d.modeGrade ? '' : '<h3 style="margin-top:20px">Droits</h3><div class="carte droits-cat">' +
      '<p>Chaque grade a ses propres droits (bouton « Modifier » du grade). Le <b>Planning des intendants</b> et les <b>Notes de frais</b> sont ouverts à tous ; seuls ceux qui gèrent le trésor valident les notes de frais.</p>' +
      '<p><span class="etiq-admin">Admin</span> tous les droits quel que soit le grade : ' + (admins.filter(m => m.adminCoche).length ? esc(admins.filter(m => m.adminCoche).map(m => m.nom).join(', ')) : '<i>aucun</i>') + '. <small>Case « Admin » dans la fiche du compte.</small></p>' +
      '<p><b>Exceptions par personne</b> : ' + (exceptions.length ? exceptions.map(m => esc(m.nom) + ' <small>(' + Object.keys(m.exceptions).map(p => (m.exceptions[p] === 2 ? '✎ ' : m.exceptions[p] === 1 ? '👁 ' : '✕ ') + esc((NOMS_DROITS[p] || p).replace(/ \(.*\)$/, ''))).join(', ') + ')</small>').join(' · ') : '<i>aucune</i>') + '. <small>Réglées dans la fiche du compte (page Comptes).</small></p></div>';
    const grille = !dm ? parGrade : '<h3 style="margin-top:20px">Droits</h3><div class="carte droits-cat">' +
      '<p><span class="etiq-admin">Admin</span> tous les droits sur toutes les pages : ' + (admins.length ? esc(admins.map(m => m.nom).join(', ')) : '<i>aucun</i>') + '. <small>On nomme un admin dans sa fiche (page Comptes).</small></p>' +
      '<p><b>Membres</b> (tous les autres comptes), page par page :</p>' +
      '<div class="tableau-b"><table class="t droits"><tbody>' + Object.keys(NOMS_DROITS).filter(p => PAGES_RETIREES.indexOf(p) < 0).map(p => '<tr><td>' + esc(NOMS_DROITS[p]) + '</td><td><select data-dm="' + p + '"' + (ed ? '' : ' disabled') + '><option value="0">Invisible</option><option value="1"' + (dm[p] === 1 ? ' selected' : '') + '>👁 Lecture seule</option>' + (PAGES_ADM.indexOf(p) < 0 ? '<option value="2"' + (dm[p] === 2 ? ' selected' : '') + '>✎ Modification</option>' : '') + '</select></td></tr>').join('') + '</tbody></table></div>' +
      (ed ? '<button class="btn or" data-act="droitsMembres">Enregistrer les droits des membres</button>' : '') + '</div>';
    $('page').innerHTML = entete('Grades et droits', S.d.modeGrade ? 'Les grades donnent le rang, le salaire, l\'appartenance à la garde et les droits sur l\'appli.' : 'Les grades donnent le rang, le salaire et l\'appartenance à la garde. Les droits sur l\'appli dépendent de deux catégories : les admins (tout) et les membres (réglés ci-dessous).', ed ? '<button class="btn" data-act="statut">+ Nouveau statut</button><button class="btn or" data-act="grade">+ Nouveau grade</button>' : '') +
      grille +
      '<h3 style="margin-top:20px">Grades</h3>' + tableau([['Grade'], ['Rang', 'num'], ['Solde / sem.', 'num'], ['Garde'], ['Membres', 'num']].concat(S.d.modeGrade ? [['Accès']] : [], [['', 'act']]), S.d.grades.map(g => '<tr><td>' + badge(g.nom, g.couleur) + '</td><td class="num">' + g.rang + '</td><td class="num">' + (g.garde || g.salaire > 0 ? esc(fmtS(g.salaire)) : '<small>—</small>') + '</td><td>' + (g.garde ? '✓' : '') + '</td><td class="num">' + nb(g.id) + '</td>' + (S.d.modeGrade ? '<td class="acces">' + acces(g) + '</td>' : '') + '<td class="act">' + (ed ? '<button class="btn petit" data-act="grade" data-id="' + esc(g.id) + '">Modifier</button>' : '') + '</td></tr>')) +
      '<h3 style="margin-top:20px">Statuts</h3>' + tableau([['Statut'], ['Solde versé ?'], ['Membres', 'num'], ['', 'act']], S.d.statuts.map(s => '<tr><td>' + badge(s.nom, s.couleur) + '</td><td>' + (s.paye ? '<span class="etat ok">oui</span>' : '<span class="etat neutre">non</span>') + '</td><td class="num">' + S.d.membres.filter(m => m.actif && m.statut === s.id).length + '</td><td class="act">' + (ed ? '<button class="btn petit" data-act="statut" data-id="' + esc(s.id) + '">Modifier</button>' : '') + '</td></tr>')) +
      '<h3 style="margin-top:20px">Réglages</h3><div class="carte"><div class="rang">' + entree('rg-taux', 'Taxe par défaut (% des recettes)', r.taux_defaut, 'type="number" min="0" max="100" step="0.5"' + (ed ? '' : ' disabled')) + entree('rg-cit', 'Citoyenneté par semaine', r.citoyennete, 'type="number" min="0" step="1"' + (ed ? '' : ' disabled')) +
        entree('rg-lanc', 'Début du registre (les retards comptent à partir de cette semaine)', r.lancement, 'type="date"' + (ed ? '' : ' disabled')) + '</div>' + (ed ? '<button class="btn or" data-act="reglages">Enregistrer les réglages</button>' : '') + '</div>' +
      (S.d.moi.admin && 'discord_webhook' in r ? '<h3 style="margin-top:20px">Discord</h3>' +
        '<p class="aide">Dans Discord : paramètres du salon → <b>Intégrations</b> → <b>Webhooks</b> → <b>Nouveau webhook</b> → <b>Copier l\'URL du webhook</b>, puis collez le lien ci-dessous et envoyez un essai. Un lien de webhook permet d\'écrire dans le salon : ne le partagez pas.</p>' +
        blocDiscord('discord_webhook', '📅 Planning', 'Chaque nouvel événement du planning (et chaque événement déplacé) est annoncé, avec la couleur de son secteur.', r.discord_webhook) +
        blocDiscord('discord_depenses', '💸 Dépenses', 'Chaque sortie du coffre est résumée : dépenses, salaires (un seul message par versement groupé), notes de frais, dîme, taxe à l\'Empire… Le solde du coffre n\'est jamais indiqué.', r.discord_depenses) : '');
  };
  function blocDiscord(cle, titre, texte, url) {
    return '<div class="carte discord-c"><h4 style="margin:0 0 6px">' + titre + '</h4><p>' + texte + '</p>' +
      entree('dc-' + cle, 'Lien du webhook', url, 'type="url" placeholder="https://discord.com/api/webhooks/…" autocomplete="off" spellcheck="false"') +
      '<p class="aide">' + (url ? '<span class="etat ok">Relié</span>' : '<span class="etat neutre">Pas relié</span> Aucun message n\'est envoyé.') + '</p>' +
      '<div class="boutons-c"><button class="btn or" data-act="discordOk" data-cle="' + cle + '">Enregistrer</button>' + (url ? '<button class="btn" data-act="discordEssai" data-cle="' + cle + '">Envoyer un message d\'essai</button><button class="btn danger" data-act="discordRetirer" data-cle="' + cle + '">Retirer</button>' : '') + '</div></div>';
  }
  function ouvrirGrade(id) {
    const g = id ? S.d.grades.find(x => x.id === id) : null, sys = g && g.systeme;
    fenetre({ titre: g ? 'Grade : ' + g.nom : 'Nouveau grade', large: true, html:
      '<div class="rang">' + entree('gr-nom', 'Nom', g && g.nom, 'maxlength="40"') + entree('gr-rang', 'Rang (plus haut = plus élevé)', g ? g.rang : 10, 'type="number" min="0" max="99"' + (sys ? ' disabled' : '')) + entree('gr-sal', 'Solde hebdomadaire', g ? g.salaire : 0, 'type="number" min="0" step="1"') + champ('', 'Couleur', '<input id="gr-coul" type="color" value="' + esc(g ? g.couleur : '#7f8c8d') + '" style="height:38px;padding:2px">') + '</div>' +
      caseC('gr-garde', 'Fait partie de la garde (apparaît dans la page Garde)', g ? g.garde : true) +
      (S.d.droitsMembres ? '<p class="aide">' + (sys ? 'Un Jarl est toujours admin.' : 'Les droits ne dépendent plus du grade : voir « Droits » (admins et membres).') + '</p>' : sys ? '<p class="aide">Le Jarl a toujours tous les droits.</p>' : '<h3>Droits par page</h3><p class="aide">Le planning des intendants et les notes de frais sont ouverts à tous. Mettre <b>toutes</b> les pages en modification (administration comprise) donne tous les droits.</p><div class="tableau-b"><table class="t droits"><tbody>' + Object.keys(NOMS_DROITS).filter(p => PAGES_RETIREES.indexOf(p) < 0 && p !== 'frais').map(p => '<tr><td>' + esc(NOMS_DROITS[p]) + '</td><td><select data-droit="' + p + '"><option value="0">Invisible</option><option value="1"' + (g && g.droits[p] === 1 ? ' selected' : '') + '>👁 Lecture seule</option><option value="2"' + (g && g.droits[p] === 2 ? ' selected' : '') + '>✎ Modification</option></select></td></tr>').join('') + '</tbody></table></div>'),
      boutons: (g && !sys ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer le grade « ' + g.nom + ' » ?', f: async () => { maj(await api('supprimerGrade', { id: g.id })); toast('Grade supprimé.'); } }] : []).concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        const droits = {}; $('mg-corps').querySelectorAll('[data-droit]').forEach(s => { droits[s.dataset.droit] = Number(s.value); });
        if (g) PAGES_RETIREES.forEach(p => { if (g.droits[p] !== undefined) droits[p] = g.droits[p]; });   // garde les droits des pages retirées, pour le jour où elles reviennent
        maj(await api('enregistrerGrade', { id: g ? g.id : '', nom: val('gr-nom'), rang: val('gr-rang'), salaire: val('gr-sal'), couleur: val('gr-coul'), garde: val('gr-garde'), droits: S.d.droitsMembres ? undefined : droits }));
        toast('Grade enregistré.'); } }]) });
  }
  function ouvrirStatut(id) {
    const s = id ? S.d.statuts.find(x => x.id === id) : null;
    fenetre({ titre: s ? 'Statut : ' + s.nom : 'Nouveau statut', html:
      '<div class="rang">' + entree('st-nom', 'Nom', s && s.nom, 'maxlength="40" placeholder="Ex. : En mission longue"') + champ('', 'Couleur', '<input id="st-coul" type="color" value="' + esc(s ? s.couleur : '#7f8c8d') + '" style="height:38px;padding:2px">') + '</div>' +
      caseC('st-paye', 'Le solde est versé avec ce statut', s ? s.paye : true),
      boutons: (s ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer le statut « ' + s.nom + ' » ?', f: async () => { maj(await api('supprimerStatut', { id: s.id })); toast('Statut supprimé.'); } }] : []).concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('enregistrerStatut', { id: s ? s.id : '', nom: val('st-nom'), couleur: val('st-coul'), paye: val('st-paye') })); toast('Statut enregistré.'); } }]) });
  }

  // =====================================================================
  //  Justice : affaires, casier, amendes, barème
  // =====================================================================
  const STATUTS_AFFAIRE = { ouverte: ['Ouverte', '#d9822b'], jugee: ['Jugée', '#3f9b5a'], classee: ['Classée', '#7f8c8d'] };
  const resumeInf = a => a.infractions.map(x => x.nom + (x.n > 1 ? ' ×' + x.n : '')).join(', ');
  const etatAmende = a => !(a.amende > 0) ? '<small>—</small>' : amendePaiement(a.id) ? '<span class="tampon ok" title="' + esc(fmtS(amendePaiement(a.id).montant)) + '">Payée</span>' : a.statut === 'classee' ? '<span class="tampon neutre">Classée</span>' : '<span class="tampon mal">Impayée</span>';
  RENDUS.justice = () => {
    const ed = niv('justice') >= 2, tab = S.f.jtab || 'affaires', as = S.d.affaires || [], auj = S.d.aujourdhui;
    const imp = as.filter(impayee);
    const corps = { affaires: rendreAffaires, casier: rendreCasier, amendes: rendreAmendes, bareme: rendreBareme }[tab] || rendreAffaires;
    $('page').innerHTML = entete('Justice', 'Les affaires enregistrées par la garde, le casier de chaque personne, les amendes à encaisser et le barème des peines. Une amende payée part directement au Trésor.',
      ed ? '<button class="btn or" data-act="affaire">+ Nouvelle affaire</button>' : '') +
      '<div class="chiffres"><div class="chiffre"><b>' + as.filter(a => a.statut === 'ouverte').length + '</b><small>affaires ouvertes</small></div><div class="chiffre"><b>' + as.filter(a => ecart(a.date, auj) <= 6 && ecart(a.date, auj) >= 0).length + '</b><small>affaires ces 7 derniers jours</small></div>' +
      '<div class="chiffre' + (imp.length ? ' alerte' : '') + '"><b>' + esc(fmtS(imp.reduce((t, a) => t + a.amende, 0))) + '</b><small>' + imp.length + ' amende(s) impayée(s)</small></div>' +
      '<div class="chiffre"><b>' + esc(fmtS(as.reduce((t, a) => t + num((amendePaiement(a.id) || {}).montant), 0))) + '</b><small>amendes encaissées au total</small></div></div>' +
      onglets('jtab', [['affaires', 'Affaires', as.length], ['casier', 'Casier par personne'], ['amendes', 'Amendes impayées', imp.length || ''], ['bareme', 'Barème des peines', (S.d.bareme || []).length]], 'affaires') + corps(ed);
  };
  function rendreAffaires(ed) {
    const q = normal(S.f.aff || ''), fs = S.f.affst || '';
    const l = (S.d.affaires || []).filter(a => (!fs || a.statut === fs) && (!q || normal(a.personne + ' ' + resumeInf(a) + ' ' + a.lieu + ' ' + a.agent + ' ' + a.description).indexOf(q) >= 0))
      .sort((a, b) => b.date.localeCompare(a.date) || cleLe(b.modifie_le).localeCompare(cleLe(a.modifie_le)));
    return '<div class="filtres"><select class="mini" data-f="affst" aria-label="Statut"><option value="">Tous les statuts</option>' + Object.keys(STATUTS_AFFAIRE).map(k => '<option value="' + k + '"' + (fs === k ? ' selected' : '') + '>' + STATUTS_AFFAIRE[k][0] + 's</option>').join('') + '</select><input class="recherche" data-f="aff" placeholder="Chercher (nom, infraction, lieu…)" value="' + esc(S.f.aff || '') + '"></div>' +
      (l.length ? tableau([['Date'], ['Personne'], ['Infractions'], ['Amende', 'num'], ['Prison', 'num'], ['Agent'], ['Statut'], ['', 'act']], l.map(a =>
        '<tr><td>' + esc(fmtJ(a.date)) + '</td><td><button class="btn lien" data-act="casier" data-p="' + esc(a.personne) + '">' + esc(a.personne) + '</button></td><td>' + esc(resumeInf(a)) + (a.lieu ? '<br><small>' + esc(a.lieu) + '</small>' : '') + '</td>' +
        '<td class="num">' + (a.amende ? esc(fmtS(a.amende)) + '<br>' : '') + etatAmende(a) + '</td><td class="num">' + (a.prison ? a.prison + ' j' : '<small>—</small>') + '</td><td><small>' + esc(a.agent) + '</small></td><td>' + badge(STATUTS_AFFAIRE[a.statut][0], STATUTS_AFFAIRE[a.statut][1]) + '</td>' +
        '<td class="act">' + (ed && impayee(a) ? '<button class="btn petit or" data-act="encAmende" data-id="' + esc(a.id) + '">Encaisser</button>' : '') + (ed ? '<button class="btn petit" data-act="affaire" data-id="' + esc(a.id) + '" title="Modifier">✎</button>' : '') + '</td></tr>')) : vide('Aucune affaire.'));
  }
  function casiers() {
    const c = {};
    (S.d.affaires || []).forEach(a => { const k = normal(a.personne); (c[k] = c[k] || { nom: a.personne, affaires: [] }).affaires.push(a); });
    return Object.values(c).map(x => {
      x.affaires.sort((a, b) => b.date.localeCompare(a.date));
      x.total = x.affaires.reduce((t, a) => t + a.amende, 0); x.du = x.affaires.filter(impayee).reduce((t, a) => t + a.amende, 0);
      x.jours = x.affaires.reduce((t, a) => t + a.prison, 0); x.derniere = x.affaires[0].date;
      x.detenu = (S.d.detentions || []).some(d => d.statut === 'detenu' && normal(d.personne) === normal(x.nom));
      x.recherche = (S.d.avis || []).some(v => v.statut === 'recherche' && normal(v.personne) === normal(x.nom));
      return x;
    });
  }
  function rendreCasier() {
    const q = normal(S.f.cas || '');
    const l = casiers().filter(x => !q || normal(x.nom).indexOf(q) >= 0).sort((a, b) => b.affaires.length - a.affaires.length || b.derniere.localeCompare(a.derniere));
    return '<div class="filtres"><input class="recherche" data-f="cas" placeholder="Chercher une personne…" value="' + esc(S.f.cas || '') + '"></div>' +
      (l.length ? tableau([['Personne'], ['Affaires', 'num'], ['Dernière'], ['Amendes', 'num'], ['Reste dû', 'num'], ['Prison cumulée', 'num'], ['Situation']], l.map(x =>
        '<tr><td><button class="btn lien" data-act="casier" data-p="' + esc(x.nom) + '"><b>' + esc(x.nom) + '</b></button></td><td class="num">' + x.affaires.length + '</td><td>' + esc(fmtJ(x.derniere)) + '</td><td class="num">' + esc(fmtS(x.total)) + '</td>' +
        '<td class="num">' + (x.du ? '<span class="etat retard">' + esc(fmtS(x.du)) + '</span>' : '<span class="etat ok">rien</span>') + '</td><td class="num">' + (x.jours ? x.jours + ' j' : '—') + '</td>' +
        '<td>' + [x.detenu ? badge('En prison', '#c0392b') : '', x.recherche ? badge('Recherché', '#d9822b') : ''].join(' ') + '</td></tr>')) : vide('Aucun casier.'));
  }
  function ouvrirCasier(nom) {
    const x = casiers().find(c => normal(c.nom) === normal(nom)); if (!x) return;
    const ed = niv('justice') >= 2;
    const dets = (S.d.detentions || []).filter(d => normal(d.personne) === normal(nom));
    fenetre({ titre: 'Casier — ' + x.nom, large: true, html:
      '<div class="chiffres"><div class="chiffre"><b>' + x.affaires.length + '</b><small>affaire(s)</small></div><div class="chiffre"><b>' + esc(fmtS(x.total)) + '</b><small>d\'amendes</small></div><div class="chiffre' + (x.du ? ' alerte' : '') + '"><b>' + esc(fmtS(x.du)) + '</b><small>reste dû</small></div><div class="chiffre"><b>' + x.jours + ' j</b><small>de prison prononcés</small></div></div>' +
      tableau([['Date'], ['Infractions'], ['Amende', 'num'], ['Prison', 'num'], ['Statut'], ['', 'act']], x.affaires.map(a => '<tr><td>' + esc(fmtJ(a.date)) + '</td><td>' + esc(resumeInf(a)) + (a.description ? '<br><small>' + esc(a.description) + '</small>' : '') + '</td><td class="num">' + esc(fmtS(a.amende)) + '<br>' + etatAmende(a) + '</td><td class="num">' + (a.prison ? a.prison + ' j' : '—') + '</td><td>' + badge(STATUTS_AFFAIRE[a.statut][0], STATUTS_AFFAIRE[a.statut][1]) + '</td>' +
        '<td class="act">' + (ed && impayee(a) ? '<button class="btn petit or" data-act="encAmende" data-id="' + esc(a.id) + '">Encaisser</button>' : '') + (ed ? '<button class="btn petit" data-act="affaire" data-id="' + esc(a.id) + '">✎</button>' : '') + '</td></tr>')) +
      (dets.length ? '<h3 style="margin-top:14px">Séjours en prison</h3>' + dets.map(d => '<p>' + esc(fmtJ(d.entree)) + ' → ' + esc(fmtJ(d.sortie || d.sortie_prevue)) + ' · ' + esc(d.motif || '') + ' ' + badge(ETATS_DETENTION[d.statut][0], ETATS_DETENTION[d.statut][1]) + '</p>').join('') : ''),
      boutons: (ed ? [{ t: '+ Nouvelle affaire', cls: 'gauche', f: async () => { setTimeout(() => ouvrirAffaire(null, { personne: x.nom }), 0); } }] : []).concat([{ t: 'Fermer' }]) });
    $('mg-corps').onclick = ev => { const b = ev.target.closest('[data-act]'); if (b) { fermer(); actions(b); } };
  }
  function rendreAmendes(ed) {
    const auj = S.d.aujourdhui, l = (S.d.affaires || []).filter(impayee).sort((a, b) => a.date.localeCompare(b.date));
    return l.length ? tableau([['Personne'], ['Date'], ['Depuis', 'num'], ['Infractions'], ['Amende', 'num'], ['', 'act']], l.map(a => {
      const j = ecart(a.date, auj);
      return '<tr><td><button class="btn lien" data-act="casier" data-p="' + esc(a.personne) + '">' + esc(a.personne) + '</button></td><td>' + esc(fmtJ(a.date)) + '</td><td class="num"><span class="etat ' + (j > 7 ? 'retard' : 'du') + '">' + j + ' j</span></td><td>' + esc(resumeInf(a)) + '</td><td class="num">' + esc(fmtS(a.amende)) + '</td>' +
        '<td class="act">' + (ed ? '<button class="btn petit or" data-act="encAmende" data-id="' + esc(a.id) + '">Encaisser</button>' : '') + '</td></tr>';
    }), '<tr><td colspan="4">' + l.length + ' amende(s) impayée(s)</td><td class="num">' + esc(fmtS(l.reduce((t, a) => t + a.amende, 0))) + '</td><td></td></tr>') : vide('Aucune amende impayée. 👍');
  }
  function rendreBareme(ed) {
    const b = (S.d.bareme || []).slice(), cats = [...new Set(b.map(x => x.categorie))];
    const ordre = ['Délit mineur', 'Délit', 'Crime']; cats.sort((a, c) => (ordre.indexOf(a) + 1 || 99) - (ordre.indexOf(c) + 1 || 99) || a.localeCompare(c, 'fr'));
    return '<div class="filtres"><p class="aide" style="margin:0">Le barème sert de base : en enregistrant une affaire, l\'amende et la prison se remplissent toutes seules, et on peut les ajuster au cas par cas.</p>' + (ed ? '<button class="btn" data-act="bareme" style="margin-left:auto">+ Ajouter une infraction</button>' : '') + '</div>' +
      (b.length ? cats.map(c => '<h3 style="margin-top:14px">' + esc(c) + '</h3>' + tableau([['Infraction'], ['Amende', 'num'], ['Prison', 'num'], ['', 'act']],
        b.filter(x => x.categorie === c).sort((x, y) => x.amende - y.amende || x.nom.localeCompare(y.nom, 'fr')).map(x => '<tr class="' + (x.actif ? '' : 'inactif') + '"><td><b>' + esc(x.nom) + '</b>' + (x.description ? '<br><small>' + esc(x.description) + '</small>' : '') + (x.actif ? '' : ' <small>(retirée)</small>') + (S.d.lois || []).filter(l => l.statut !== 'abrogee' && l.infractions.indexOf(x.id) >= 0).map(l => '<br><button class="btn lien" data-act="loiVoir" data-id="' + esc(l.id) + '">📖 ' + esc((l.numero ? l.numero + ' — ' : '') + l.titre) + '</button>').join('') + '</td><td class="num">' + esc(fmtS(x.amende)) + '</td><td class="num">' + (x.prison ? x.prison + ' jour' + (x.prison > 1 ? 's' : '') : '—') + '</td>' +
          '<td class="act">' + (ed ? '<button class="btn petit" data-act="bareme" data-id="' + esc(x.id) + '">Modifier</button>' : '') + '</td></tr>'))).join('') : vide('Le barème est vide.'));
  }
  function ouvrirBareme(id) {
    const b = id ? (S.d.bareme || []).find(x => x.id === id) : null;
    const cats = [...new Set(['Délit mineur', 'Délit', 'Crime'].concat((S.d.bareme || []).map(x => x.categorie)))];
    fenetre({ titre: b ? 'Infraction : ' + b.nom : 'Nouvelle infraction', html:
      entree('ba-nom', 'Infraction', b && b.nom, 'maxlength="80" placeholder="Ex. : Braconnage"') +
      '<div class="rang">' + champ('', 'Catégorie', '<input id="ba-cat" list="ba-cats" maxlength="40" value="' + esc(b ? b.categorie : 'Délit') + '"><datalist id="ba-cats">' + cats.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') +
        entree('ba-amende', 'Amende (septimes)', b ? b.amende : 0, 'type="number" min="0" step="1"') + entree('ba-prison', 'Prison (jours)', b ? b.prison : 0, 'type="number" min="0" step="1"') + '</div>' +
      zone('ba-desc', 'Précisions (facultatif)', b && b.description, 'maxlength="500" placeholder="Ex. : plus la restitution du gibier"') +
      (b ? caseC('ba-actif', 'Utilisable pour les nouvelles affaires (décochez pour la retirer sans la supprimer)', b.actif) : ''),
      boutons: (b ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer « ' + b.nom + ' » du barème ? Les affaires déjà enregistrées ne changent pas.', f: async () => { maj(await api('supprimerBareme', { id: b.id })); toast('Infraction supprimée du barème.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('enregistrerBareme', { id: b ? b.id : '', nom: val('ba-nom'), categorie: val('ba-cat'), amende: val('ba-amende'), prison: val('ba-prison'), description: val('ba-desc'), actif: b ? val('ba-actif') : true })); toast('Barème enregistré.'); } }]) });
  }
  /** Nouvelle affaire (ou modification) : les infractions viennent du barème, amende et prison se calculent. */
  function ouvrirAffaire(id, pre) {
    const a = id ? (S.d.affaires || []).find(x => x.id === id) : null; pre = pre || {};
    let inf = a ? a.infractions.map(x => Object.assign({}, x)) : [];
    const bar = (S.d.bareme || []).filter(b => b.actif), cats = [...new Set(bar.map(b => b.categorie))];
    const peutPrison = niv('prison') >= 2, paye = a && amendePaiement(a.id);
    const listeInf = () => {
      $('af-inf').innerHTML = inf.length ? inf.map((x, i) => '<div class="inf"><b>' + esc(x.nom) + '</b><label>× <input type="number" min="1" max="99" value="' + x.n + '" data-i="' + i + '" data-k="n" aria-label="Nombre"></label><label><input type="number" min="0" step="1" value="' + x.amende + '" data-i="' + i + '" data-k="amende" aria-label="Amende"> sept.</label><label><input type="number" min="0" step="1" value="' + x.prison + '" data-i="' + i + '" data-k="prison" aria-label="Prison"> j</label><button type="button" class="btn petit danger" data-ret="' + i + '" aria-label="Retirer">✕</button></div>').join('') : '<p class="aide">Ajoutez au moins une infraction.</p>';
      const am = inf.reduce((t, x) => t + num(x.amende) * num(x.n), 0), pr = inf.reduce((t, x) => t + num(x.prison) * num(x.n), 0);
      $('af-amende').placeholder = am; $('af-prison').placeholder = pr;
      $('af-calc').textContent = 'Selon le barème : ' + fmtS(am) + ' et ' + pr + ' jour(s) de prison. Laissez les deux cases vides pour garder ce calcul.';
      if ($('af-inc-l')) $('af-inc-l').textContent = 'Incarcérer maintenant (' + (val('af-prison') !== '' ? num(val('af-prison')) : pr) + ' jour(s))';
    };
    fenetre({ titre: a ? 'Affaire : ' + a.personne : 'Nouvelle affaire', large: true, html:
      '<div class="rang">' + champ('', 'Personne mise en cause', '<input id="af-pers" list="af-pers-l" maxlength="60" value="' + esc(a ? a.personne : pre.personne || '') + '">' + listePersonnes('af-pers-l')) + entree('af-date', 'Date des faits', a ? a.date : S.d.aujourdhui, 'type="date"') +
        champ('', 'Agent', '<input id="af-agent" list="af-agents" maxlength="60" value="' + esc(a ? a.agent : S.d.moi.nom) + '"><datalist id="af-agents">' + S.d.membres.filter(m => m.actif).map(m => '<option value="' + esc(m.nom) + '">').join('') + '</datalist>') + '</div>' +
      '<div class="rang">' + entree('af-lieu', 'Lieu', a ? a.lieu : pre.lieu || '', 'maxlength="80"') + choix('af-statut', 'Statut', Object.keys(STATUTS_AFFAIRE).map(k => [k, STATUTS_AFFAIRE[k][0]]), a ? a.statut : 'ouverte') + '</div>' +
      champ('', 'Infractions', '<div class="rang"><select id="af-choix"><option value="">— Choisir dans le barème —</option>' + cats.map(c => '<optgroup label="' + esc(c) + '">' + bar.filter(b => b.categorie === c).map(b => '<option value="' + esc(b.id) + '">' + esc(b.nom) + ' — ' + esc(fmtS(b.amende)) + (b.prison ? ', ' + b.prison + ' j' : '') + '</option>').join('') + '</optgroup>').join('') + '</select><button type="button" class="btn" id="af-autre">+ Hors barème</button></div><div id="af-inf"></div>') +
      '<p class="aide" id="af-calc"></p>' +
      '<div class="rang">' + entree('af-amende', 'Amende totale (septimes)', a ? a.amende : '', 'type="number" min="0" step="1"' + (paye ? ' disabled' : '')) + entree('af-prison', 'Prison totale (jours)', a ? a.prison : '', 'type="number" min="0" step="1"') + '</div>' +
      (paye ? '<p class="aide">L\'amende est déjà payée (' + esc(fmtS(paye.montant)) + ') : son montant ne peut plus changer.</p>' : '') +
      zone('af-desc', 'Faits / déroulement', a && a.description, 'maxlength="3000"') +
      (!a ? '<div class="rang">' + (peutPrison ? '<label class="case"><input type="checkbox" id="af-inc"> <span id="af-inc-l">Incarcérer maintenant</span></label>' + entree('af-cell', 'Cellule', '', 'maxlength="40" placeholder="Ex. : Cellule 2"') : '') + caseC('af-payee', 'L\'amende est payée sur-le-champ', false) + '</div>' : ''),
      ouvert: () => {
        listeInf();
        $('af-choix').addEventListener('change', () => { const b = bar.find(x => x.id === $('af-choix').value); if (b) { const ex = inf.find(x => x.id === b.id); if (ex) ex.n++; else inf.push({ id: b.id, nom: b.nom, n: 1, amende: b.amende, prison: b.prison }); } $('af-choix').value = ''; listeInf(); });
        $('af-autre').addEventListener('click', () => { const n = prompt('Nom de l\'infraction (hors barème) :'); if (n && n.trim()) { inf.push({ id: '', nom: n.trim().slice(0, 80), n: 1, amende: 0, prison: 0 }); listeInf(); } });
        $('af-inf').addEventListener('input', ev => { const t = ev.target; if (t.dataset.i !== undefined) { inf[Number(t.dataset.i)][t.dataset.k] = Math.max(t.dataset.k === 'n' ? 1 : 0, num(t.value)); const am = inf.reduce((s2, x) => s2 + num(x.amende) * num(x.n), 0), pr = inf.reduce((s2, x) => s2 + num(x.prison) * num(x.n), 0); $('af-amende').placeholder = am; $('af-prison').placeholder = pr; $('af-calc').textContent = 'Selon le barème : ' + fmtS(am) + ' et ' + pr + ' jour(s) de prison. Laissez les deux cases vides pour garder ce calcul.'; } });
        $('af-inf').addEventListener('click', ev => { const b = ev.target.closest('[data-ret]'); if (b) { inf.splice(Number(b.dataset.ret), 1); listeInf(); } });
        $('af-prison').addEventListener('input', listeInf);
        // en modification, les totaux enregistrés restent tant qu'on ne les vide pas
      },
      boutons: (a ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer cette affaire du casier de ' + a.personne + ' ?', f: async () => { maj(await api('supprimerAffaire', { id: a.id })); toast('Affaire supprimée.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
          if (!inf.length) throw new Error('Ajoutez au moins une infraction.');
          maj(await api('enregistrerAffaire', { id: a ? a.id : '', personne: val('af-pers'), date: val('af-date'), agent: val('af-agent'), lieu: val('af-lieu'), statut: val('af-statut'), infractions: inf,
            amende: paye ? a.amende : val('af-amende'), prison: val('af-prison'), description: val('af-desc'), incarcerer: !a && !!val('af-inc'), cellule: val('af-cell'), payee: !a && !!val('af-payee') }));
          toast(a ? 'Affaire modifiée.' : 'Affaire enregistrée au casier de ' + val('af-pers') + '.'); } }]) });
  }
  function encaisserAmende(id) {
    const a = (S.d.affaires || []).find(x => x.id === id); if (!a) return;
    fenetre({ titre: 'Amende — ' + a.personne, html: '<p>' + esc(resumeInf(a)) + ' · ' + esc(fmtJ(a.date)) + '</p>' + entree('ea-m', 'Montant encaissé (septimes)', a.amende, 'type="number" min="0" step="1"') + entree('ea-note', 'Note (facultatif)', '', 'maxlength="200"') + '<p class="aide">Le montant part au Trésor (catégorie « Amendes »).</p>',
      boutons: [{ t: 'Annuler' }, { t: 'Encaisser', cls: 'or', f: async () => { maj(await api('encaisserAmende', { id, montant: val('ea-m'), note: val('ea-note') })); toast('Amende encaissée : ' + fmtS(val('ea-m')) + '.'); } }] });
  }

  // =====================================================================
  //  Lois : textes, catégories, recherche par mots-clés
  // =====================================================================
  /** Découpe la recherche en termes ; "entre guillemets" = expression exacte. */
  // les mots au pluriel trouvent aussi le singulier (« armes » trouve « arme »)
  const termes = q => (String(q || '').match(/"[^"]+"|\S+/g) || []).map(t => { const ex = /^".*"$/.test(t), n = normal(t.replace(/"/g, '')).trim(); return !ex && n.length > 3 && /[sx]$/.test(n) ? n.slice(0, -1) : n; }).filter(t => t.length > 1);
  const SANS_ACCENT = { a: '[aàâäá]', e: '[eéèêë]', i: '[iîïí]', o: '[oôöó]', u: '[uùûüú]', c: '[cç]', y: '[yÿ]', n: '[nñ]' };
  const motifTerme = t => t.split('').map(ch => SANS_ACCENT[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
  /** Texte échappé, avec les termes recherchés surlignés (sans tenir compte des accents ni des majuscules). */
  function surligner(txt, ts) {
    let h = esc(txt);
    if (!ts.length) return h;
    const re = new RegExp('(' + ts.map(motifTerme).sort((a, b) => b.length - a.length).join('|') + ')', 'gi');
    return h.split(/(<[^>]+>|&[a-z#0-9]+;)/i).map(p => /^(<|&)/.test(p) ? p : p.replace(re, '<mark>$1</mark>')).join('');
  }
  /** Extrait du texte autour du premier terme trouvé. */
  function extrait(txt, ts, n) {
    n = n || 320;
    if (txt.length <= n) return txt;
    const nt = normal(txt); let i = -1;
    ts.forEach(t => { const j = nt.indexOf(t); if (j >= 0 && (i < 0 || j < i)) i = j; });
    if (i < 0) return txt.slice(0, n).replace(/\s+\S*$/, '') + '…';
    const d = Math.max(0, i - 100);
    return (d ? '…' : '') + txt.slice(d, d + n).replace(/^\S*\s/, d ? '' : '$&').replace(/\s+\S*$/, '') + '…';
  }
  const TYPES_LOI = { loi: 'Loi', decret: 'Décret', edit: 'Édit', ordonnance: 'Ordonnance' };
  /** « Décret · n° 2 », sans répéter le type si le numéro le contient déjà (« Décret 2 »). */
  const intitule = x => { const t = TYPES_LOI[x.type] || 'Loi'; return !x.numero ? t : normal(x.numero).indexOf(normal(t)) === 0 ? x.numero : t + ' · ' + x.numero; };
  /** Un texte de loi présenté comme un parchemin ; les décrets portent en plus le sceau du Jarl. */
  function feuilleLoi(x, ts, complet) {
    const cats = S.f.loiCats || [], bar = id => (S.d.bareme || []).find(b => b.id === id), ed = niv('lois') >= 2;
    const texte = complet ? x.texte : extrait(x.texte, ts);
    return '<article class="parchemin type-' + esc(x.type) + (x.statut === 'abrogee' ? ' abrogee' : '') + '">' +
      '<div class="en-tete-p"><span class="type-p">' + surligner(intitule(x), ts) + '</span>' + (x.statut === 'abrogee' ? '<span class="abroge-p">Abrogé</span>' : '') + '</div>' +
      '<h3>' + (complet ? surligner(x.titre, ts) : '<button class="btn lien" data-act="loiVoir" data-id="' + esc(x.id) + '">' + surligner(x.titre, ts) + '</button>') + '</h3>' +
      '<div class="orne" aria-hidden="true">❦</div>' +
      '<div class="texte-p">' + surligner(texte, ts).replace(/\n/g, '<br>') + '</div>' +
      (x.infractions.length ? '<div class="peines-p"><b>Peines encourues :</b> ' + x.infractions.map(bar).filter(Boolean).map(b => esc(b.nom) + ' — ' + esc(fmtS(b.amende)) + (b.prison ? ', ' + b.prison + ' jour' + (b.prison > 1 ? 's' : '') + ' de geôle' : '')).join(' ; ') + '</div>' : '') +
      (x.type === 'decret' ? '<div class="signature-p">Par ordre du Jarl de Faillaise' + (x.date ? ',<br>le ' + esc(fmtJ(x.date)) : '') + '</div><div class="sceau" aria-hidden="true"><span>⚜</span></div>' : x.date && complet ? '<div class="signature-p">En vigueur depuis le ' + esc(fmtJ(x.date)) + '</div>' : '') +
      '<div class="pied-p">' + x.categories.map(c => '<span class="puce' + (cats.indexOf(c) >= 0 ? ' on' : '') + '">' + surligner(c, ts) + '</span>').join('') +
        (x.mots_cles.length ? '<span class="mots-p">🏷 ' + x.mots_cles.map(m => surligner(m, ts)).join(', ') + '</span>' : '') +
        (ed && !complet ? '<button class="btn petit" data-act="loi" data-id="' + esc(x.id) + '">Modifier</button>' : '') + '</div>' +
      '</article>';
  }
  const loiCle = l => normal([l.numero, l.titre, l.texte, l.mots_cles.join(' '), l.categories.join(' ')].join(' '));
  const numeroTri = l => { const m = /(\d+)/.exec(l.numero || ''); return m ? Number(m[1]) : 1e9; };
  RENDUS.lois = () => {
    const ed = niv('lois') >= 2, q = S.f.loiq || '', ts = termes(q), abr = !!S.f.loiAbr, cats = S.f.loiCats || [];
    const toutes = S.d.lois || [];
    const compte = {}; toutes.filter(l => abr || l.statut !== 'abrogee').forEach(l => l.categories.forEach(c => { compte[c] = (compte[c] || 0) + 1; }));
    const ty = S.f.loitype || '';
    const l = toutes.filter(x => (abr || x.statut !== 'abrogee') && (!ty || x.type === ty) && (!cats.length || cats.some(c => x.categories.indexOf(c) >= 0)) && ts.every(t => loiCle(x).indexOf(t) >= 0))
      .sort((a, b) => (a.statut === 'abrogee') - (b.statut === 'abrogee') || numeroTri(a) - numeroTri(b) || a.titre.localeCompare(b.titre, 'fr'));
    const bar = id => (S.d.bareme || []).find(b => b.id === id);
    $('page').innerHTML = entete('Lois de Faillaise', 'Tous les textes de loi, rangés par catégories. Cherchez par mots-clés (les accents ne comptent pas, tous les mots doivent être présents, "entre guillemets" pour une expression exacte) ou cliquez sur une catégorie.',
      '<select class="mini" data-f="loitype" aria-label="Type de texte"><option value="">Tous les textes</option>' + Object.keys(TYPES_LOI).map(k => '<option value="' + k + '"' + (ty === k ? ' selected' : '') + '>' + TYPES_LOI[k] + 's</option>').join('') + '</select>' +
      '<label class="case" style="margin:0"><input type="checkbox" data-act="tog" data-k="loiAbr"' + (abr ? ' checked' : '') + '> Textes abrogés</label>' + (ed ? '<button class="btn or" data-act="loi">+ Nouveau texte</button>' : '')) +
      '<div class="recherche-loi"><input class="recherche" data-f="loiq" placeholder="🔎 Chercher dans les lois : arme, taverne, &quot;tombée de la nuit&quot;…" value="' + esc(q) + '" aria-label="Chercher dans les lois"></div>' +
      (Object.keys(compte).length ? '<div class="puces">' + Object.keys(compte).sort((a, b) => a.localeCompare(b, 'fr')).map(c => '<button class="puce' + (cats.indexOf(c) >= 0 ? ' on' : '') + '" data-act="loicat" data-c="' + esc(c) + '" aria-pressed="' + (cats.indexOf(c) >= 0) + '">' + esc(c) + ' <span>' + compte[c] + '</span></button>').join('') + (cats.length ? '<button class="btn lien" data-act="loicat" data-c="">Toutes les catégories</button>' : '') + '</div>' : '') +
      '<p class="aide">' + l.length + ' loi(s)' + (ts.length || cats.length ? ' trouvée(s)' : '') + (cats.length ? ' dans : ' + cats.map(esc).join(' ou ') : '') + '</p>' +
      (l.length ? '<div class="liasse">' + l.map(x => feuilleLoi(x, ts, false)).join('') + '</div>' : vide(ts.length || cats.length ? 'Aucune loi ne correspond.' : 'Aucune loi enregistrée.'));
  };
  function voirLoi(id) {
    const x = (S.d.lois || []).find(l => l.id === id); if (!x) return;
    fenetre({ titre: intitule(x).replace(' · ', ' — '), large: true, html: feuilleLoi(x, termes(S.f.loiq), true) +
      '<p class="aide" style="margin-top:12px">Modifié par ' + esc(x.modifie_par) + ', le ' + esc(x.modifie_le) + '</p>',
      boutons: (niv('lois') >= 2 ? [{ t: 'Modifier', cls: 'gauche', f: async () => { setTimeout(() => ouvrirLoi(id), 0); } }] : []).concat([{ t: 'Fermer', cls: 'or' }]) });
  }
  function ouvrirLoi(id) {
    const x = id ? (S.d.lois || []).find(l => l.id === id) : null;
    const toutesCats = [...new Set(['Ordre public', 'Biens', 'Personnes', 'Commerce', 'Fiscalité', 'Armes', 'Gouvernement'].concat(...(S.d.lois || []).map(l => l.categories)))].sort((a, b) => a.localeCompare(b, 'fr'));
    const sel = x ? x.categories : [], bar = (S.d.bareme || []).filter(b => b.actif || (x && x.infractions.indexOf(b.id) >= 0));
    fenetre({ titre: x ? 'Modifier le texte' : 'Nouveau texte de loi', large: true, html:
      '<div class="rang">' + choix('lo-type', 'Type de texte', Object.keys(TYPES_LOI).map(k => [k, TYPES_LOI[k]]), x ? x.type : 'loi') + entree('lo-num', 'Numéro (facultatif)', x && x.numero, 'maxlength="30" placeholder="Ex. : Art. 14"') + entree('lo-titre', 'Titre', x && x.titre, 'maxlength="150" placeholder="Ex. : Du port des armes en ville"') + '</div>' +
      zone('lo-texte', 'Texte de la loi', x && x.texte, 'maxlength="20000" rows="9"') +
      champ('', 'Catégories (une loi peut en avoir plusieurs)', '<div class="coches" id="lo-cats">' + toutesCats.map(c => '<label class="' + (sel.indexOf(c) >= 0 ? 'on' : '') + '"><input type="checkbox" value="' + esc(c) + '"' + (sel.indexOf(c) >= 0 ? ' checked' : '') + '> ' + esc(c) + '</label>').join('') + '</div>') +
      entree('lo-ncat', 'Nouvelles catégories (séparées par des virgules)', '', 'maxlength="200" placeholder="Ex. : Chasse, Forêts"') +
      entree('lo-mots', 'Mots-clés pour la recherche (séparés par des virgules)', x ? x.mots_cles.join(', ') : '', 'maxlength="600" placeholder="Ex. : épée, taverne, dégainer"') +
      '<div class="rang">' + entree('lo-date', 'En vigueur depuis', x ? x.date : S.d.aujourdhui, 'type="date"') + choix('lo-statut', 'Statut', [['en_vigueur', 'En vigueur'], ['abrogee', 'Abrogée']], x ? x.statut : 'en_vigueur') + '</div>' +
      (bar.length ? champ('', 'Infractions du barème punies par cette loi (facultatif)', '<div class="coches" id="lo-inf">' + bar.map(b => '<label class="' + (x && x.infractions.indexOf(b.id) >= 0 ? 'on' : '') + '"><input type="checkbox" value="' + esc(b.id) + '"' + (x && x.infractions.indexOf(b.id) >= 0 ? ' checked' : '') + '> ' + esc(b.nom) + '</label>').join('') + '</div>') : ''),
      ouvert: () => $('mg-corps').querySelectorAll('.coches').forEach(c => c.addEventListener('change', ev => { ev.target.closest('label').classList.toggle('on', ev.target.checked); })),
      boutons: (x ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer définitivement cette loi ? (Pour la garder dans l\'historique, passez-la plutôt en « Abrogée ».)', f: async () => { maj(await api('supprimerLoi', { id: x.id })); toast('Loi supprimée.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
          const categories = [...$('lo-cats').querySelectorAll('input:checked')].map(i => i.value).concat(val('lo-ncat').split(',').map(c => c.trim()).filter(Boolean));
          const infractions = $('lo-inf') ? [...$('lo-inf').querySelectorAll('input:checked')].map(i => i.value) : [];
          maj(await api('enregistrerLoi', { id: x ? x.id : '', type: val('lo-type'), numero: val('lo-num'), titre: val('lo-titre'), texte: val('lo-texte'), categories, mots_cles: val('lo-mots').split(','), date: val('lo-date'), statut: val('lo-statut'), infractions }));
          toast(x ? 'Loi modifiée.' : 'Loi ajoutée.'); } }]) });
  }

  // ---------- Prison ----------
  const ETATS_DETENTION = { detenu: ['Détenu', '#c0392b'], libere: ['Libéré', '#3f9b5a'], evade: ['Évadé', '#d9822b'] };
  function reste(d) {
    const j = ecart(S.d.aujourdhui, d.sortie_prevue);
    return j > 1 ? '<span class="etat neutre">dans ' + j + ' jours</span>' : j === 1 ? '<span class="etat du">demain</span>' : j === 0 ? '<span class="etat du">aujourd\'hui</span>' : '<span class="etat retard">dépassée de ' + (-j) + ' j</span>';
  }
  /** Jours restants gravés en bâtonnets (groupes de cinq), comme sur un mur de cellule. */
  function batonnets(n) {
    if (!(n > 0)) return '';
    const g = [], max = Math.min(n, 40);
    for (let i = 0; i < max; i += 5) {
      const k = Math.min(5, max - i);
      g.push('<svg viewBox="0 0 30 22" class="groupe-b" aria-hidden="true">' + [0, 1, 2, 3].filter(x => x < Math.min(k, 4)).map(x => '<path d="M' + (4 + x * 6) + ' 3 L' + (3 + x * 6) + ' 19"/>').join('') + (k === 5 ? '<path d="M1 16 L27 5"/>' : '') + '</svg>');
    }
    return '<span class="batons" title="' + n + ' jour(s) restant(s)">' + g.join('') + (n > 40 ? '<b>+' + (n - 40) + '</b>' : '') + '</span>';
  }
  RENDUS.prison = () => {
    const ed = niv('prison') >= 2, histo = !!S.f.prHisto, auj = S.d.aujourdhui, ds = S.d.detentions || [];
    const det = ds.filter(d => d.statut === 'detenu').sort((a, b) => a.sortie_prevue.localeCompare(b.sortie_prevue));
    const anciens = ds.filter(d => d.statut !== 'detenu').sort((a, b) => (b.sortie || '').localeCompare(a.sortie || ''));
    $('page').innerHTML = entete('Prison', 'Les détenus, leur cellule et leur date de sortie. Une incarcération peut être faite depuis une affaire (page Justice) ou directement ici.',
      '<label class="case" style="margin:0"><input type="checkbox" data-act="tog" data-k="prHisto"' + (histo ? ' checked' : '') + '> Historique</label>' + (ed ? '<button class="btn or" data-act="detention">+ Incarcérer</button>' : '')) +
      '<div class="chiffres"><div class="chiffre"><b>' + det.length + '</b><small>détenu(s)</small></div><div class="chiffre"><b>' + new Set(det.map(d => d.cellule).filter(Boolean)).size + '</b><small>cellule(s) occupée(s)</small></div>' +
      '<div class="chiffre' + (det.some(d => d.sortie_prevue <= auj) ? ' alerte' : '') + '"><b>' + det.filter(d => d.sortie_prevue <= auj).length + '</b><small>à libérer aujourd\'hui ou en retard</small></div><div class="chiffre"><b>' + anciens.filter(d => d.statut === 'evade').length + '</b><small>évasion(s) au total</small></div></div>' +
      (det.length ? '<div class="cellules">' + det.map(d => '<article class="cellule' + (d.sortie_prevue <= auj ? ' a-liberer' : '') + '"><div class="porte" aria-hidden="true"><span class="plaque">' + esc(d.cellule || 'Cellule') + '</span></div>' +
        '<div class="ecrou"><h3 class="craie">' + esc(d.personne) + '</h3><p>' + esc(d.motif || '—') + '</p>' + (d.note ? '<p class="meta">' + esc(d.note) + '</p>' : '') +
        '<p class="meta">Entré le ' + esc(fmtJ(d.entree)) + ' · sortie prévue le ' + esc(fmtJ(d.sortie_prevue)) + '</p>' + batonnets(ecart(auj, d.sortie_prevue)) + '<div>' + reste(d) + '</div>' +
        (ed ? '<div class="boutons-c"><button class="btn petit or" data-act="liberer" data-id="' + esc(d.id) + '">Libérer</button><button class="btn petit danger" data-act="evasion" data-id="' + esc(d.id) + '">Évadé</button><button class="btn petit" data-act="detention" data-id="' + esc(d.id) + '" title="Modifier">✎</button></div>' : '') + '</div></article>').join('') + '</div>' : vide('Personne en prison.')) +
      (histo ? '<h3 style="margin-top:20px">Historique</h3>' + (anciens.length ? tableau([['Personne'], ['Motif'], ['Entrée'], ['Sortie'], ['État'], ['', 'act']], anciens.map(d => '<tr class="inactif"><td>' + esc(d.personne) + '</td><td>' + esc(d.motif || '—') + '</td><td>' + esc(fmtJ(d.entree)) + '</td><td>' + esc(fmtJ(d.sortie)) + '</td><td>' + badge(ETATS_DETENTION[d.statut][0], ETATS_DETENTION[d.statut][1]) + '</td><td class="act">' + (ed ? '<button class="btn petit" data-act="detention" data-id="' + esc(d.id) + '">✎</button>' : '') + '</td></tr>')) : vide('Aucun ancien détenu.')) : '');
  };
  function ouvrirDetention(id) {
    const d = id ? (S.d.detentions || []).find(x => x.id === id) : null;
    const affs = (S.d.affaires || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
    fenetre({ titre: d ? 'Détention : ' + d.personne : 'Incarcérer', html:
      '<div class="rang">' + champ('', 'Détenu', '<input id="de-pers" list="de-pers-l" maxlength="60" value="' + esc(d ? d.personne : '') + '">' + listePersonnes('de-pers-l')) + entree('de-cell', 'Cellule', d && d.cellule, 'maxlength="40" placeholder="Ex. : Cellule 1"') + '</div>' +
      '<div class="rang">' + entree('de-entree', 'Entrée', d ? d.entree : S.d.aujourdhui, 'type="date"') + entree('de-jours', 'Durée (jours)', d ? ecart(d.entree, d.sortie_prevue) : 1, 'type="number" min="0" step="1"') + entree('de-sortie', 'Sortie prévue', d ? d.sortie_prevue : ajout(S.d.aujourdhui, 1), 'type="date"') + '</div>' +
      entree('de-motif', 'Motif', d && d.motif, 'maxlength="200"') +
      (affs.length ? choix('de-aff', 'Affaire liée (facultatif)', [['', '— Aucune —']].concat(affs.map(a => [a.id, fmtJ(a.date) + ' · ' + a.personne + ' · ' + resumeInf(a).slice(0, 50)])), d ? d.affaire : '') : '') +
      zone('de-note', 'Note', d && d.note, 'maxlength="1000"'),
      ouvert: () => {
        const parJours = () => { $('de-sortie').value = ajout($('de-entree').value || S.d.aujourdhui, num($('de-jours').value)); };
        $('de-jours').addEventListener('input', parJours); $('de-entree').addEventListener('change', parJours);
        $('de-sortie').addEventListener('change', () => { if ($('de-sortie').value) $('de-jours').value = ecart($('de-entree').value || S.d.aujourdhui, $('de-sortie').value); });
        if ($('de-aff')) $('de-aff').addEventListener('change', () => { const a = (S.d.affaires || []).find(x => x.id === $('de-aff').value); if (a) { if (!$('de-pers').value) $('de-pers').value = a.personne; if (!$('de-motif').value) $('de-motif').value = resumeInf(a).slice(0, 200); if (a.prison) { $('de-jours').value = a.prison; $('de-jours').dispatchEvent(new Event('input')); } } });
      },
      boutons: (d ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer cette détention (erreur de saisie) ?', f: async () => { maj(await api('supprimerDetention', { id: d.id })); toast('Détention supprimée.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: d ? 'Enregistrer' : 'Incarcérer', cls: 'or', f: async () => { maj(await api('enregistrerDetention', { id: d ? d.id : '', personne: val('de-pers'), cellule: val('de-cell'), entree: val('de-entree'), sortie_prevue: val('de-sortie'), motif: val('de-motif'), affaire: val('de-aff'), note: val('de-note') })); toast(d ? 'Détention modifiée.' : val('de-pers') + ' est incarcéré.'); } }]) });
  }
  function evasion(id) {
    const d = (S.d.detentions || []).find(x => x.id === id);
    fenetre({ titre: 'Évasion — ' + d.personne, html: '<p>' + esc(d.personne) + ' s\'est évadé ?</p>' + (niv('recherches') >= 2 ? caseC('ev-avis', 'Lancer un avis de recherche', true) : ''),
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer l\'évasion', cls: 'danger', f: async () => { maj(await api('libererDetenu', { id, evade: true, avis: !!val('ev-avis') })); toast('Évasion enregistrée' + (val('ev-avis') ? ', avis de recherche lancé.' : '.')); } }] });
  }

  // ---------- Avis de recherche ----------
  const STATUTS_AVIS = { recherche: ['Recherché', '#c0392b'], arrete: ['Arrêté', '#3f9b5a'], abandonne: ['Abandonné', '#7f8c8d'] };
  const DANGERS = { faible: ['Peu dangereux', '#3f9b5a'], moyen: ['Dangereux', '#d9822b'], eleve: ['Très dangereux', '#c0392b'] };
  RENDUS.recherches = () => {
    const ed = niv('recherches') >= 2, fs = S.f.avst || 'recherche', q = normal(S.f.avq || '');
    const l = (S.d.avis || []).filter(a => (fs === 'tous' || a.statut === fs) && (!q || normal(a.personne + ' ' + a.motif + ' ' + a.signalement).indexOf(q) >= 0))
      .sort((a, b) => (b.danger === 'eleve') - (a.danger === 'eleve') || b.prime - a.prime || b.depuis.localeCompare(a.depuis));
    const actifs = (S.d.avis || []).filter(a => a.statut === 'recherche');
    $('page').innerHTML = entete('Avis de recherche', 'Les personnes recherchées par la garde, leur signalement et la prime offerte. À l\'arrestation, la prime peut être versée depuis le Trésor.',
      '<select class="mini" data-f="avst" aria-label="Statut"><option value="recherche">Recherchés</option><option value="arrete"' + (fs === 'arrete' ? ' selected' : '') + '>Arrêtés</option><option value="abandonne"' + (fs === 'abandonne' ? ' selected' : '') + '>Abandonnés</option><option value="tous"' + (fs === 'tous' ? ' selected' : '') + '>Tous</option></select>' +
      '<input class="recherche" data-f="avq" placeholder="Chercher…" value="' + esc(S.f.avq || '') + '">' + (ed ? '<button class="btn or" data-act="avis">+ Nouvel avis</button>' : '')) +
      '<div class="chiffres"><div class="chiffre"><b>' + actifs.length + '</b><small>personne(s) recherchée(s)</small></div><div class="chiffre"><b>' + esc(fmtS(actifs.reduce((t, a) => t + a.prime, 0))) + '</b><small>de primes offertes</small></div><div class="chiffre"><b>' + (S.d.avis || []).filter(a => a.statut === 'arrete').length + '</b><small>arrestation(s)</small></div></div>' +
      (l.length ? '<div class="grille affiches">' + l.map(a => '<article class="carte avis st-' + esc(a.statut) + (a.statut === 'recherche' ? '' : ' clos') + '"><div class="titre-avis">Recherché</div><div class="tete"><h3>' + esc(a.personne) + '</h3>' + badge(STATUTS_AVIS[a.statut][0], STATUTS_AVIS[a.statut][1]) + '</div>' +
        (a.statut !== 'recherche' ? '<div class="tampon-avis">' + esc(STATUTS_AVIS[a.statut][0]) + '</div>' : '') +
        '<div class="prime">' + (a.prime ? 'Prime : <b>' + esc(fmtS(a.prime)) + '</b>' : '<small>Pas de prime</small>') + ' ' + badge(DANGERS[a.danger][0], DANGERS[a.danger][1]) + '</div>' +
        (a.motif ? '<p><b>Motif :</b> ' + esc(a.motif) + '</p>' : '') + (a.signalement ? '<p><b>Signalement :</b> ' + esc(a.signalement) + '</p>' : '') +
        '<div class="meta">Recherché depuis le ' + esc(fmtJ(a.depuis)) + (a.note ? ' · ' + esc(a.note) : '') + '</div>' +
        (ed ? '<div class="boutons-c">' + (a.statut === 'recherche' ? '<button class="btn petit or" data-act="arreter" data-id="' + esc(a.id) + '">Arrêté !</button>' : '') + '<button class="btn petit" data-act="avis" data-id="' + esc(a.id) + '">Modifier</button>' + (niv('justice') >= 2 ? '<button class="btn petit" data-act="casier" data-p="' + esc(a.personne) + '">Casier</button>' : '') + '</div>' : '') + '</article>').join('') + '</div>' : vide(fs === 'recherche' ? 'Personne n\'est recherché.' : 'Aucun avis.'));
  };
  function ouvrirAvis(id) {
    const a = id ? (S.d.avis || []).find(x => x.id === id) : null;
    fenetre({ titre: a ? 'Avis : ' + a.personne : 'Nouvel avis de recherche', html:
      '<div class="rang">' + champ('', 'Personne recherchée', '<input id="av-pers" list="av-pers-l" maxlength="60" value="' + esc(a ? a.personne : '') + '">' + listePersonnes('av-pers-l')) + entree('av-prime', 'Prime (septimes)', a ? a.prime : 0, 'type="number" min="0" step="10"') + '</div>' +
      '<div class="rang">' + choix('av-danger', 'Dangerosité', Object.keys(DANGERS).map(k => [k, DANGERS[k][0]]), a ? a.danger : 'moyen') + (a ? choix('av-statut', 'Statut', Object.keys(STATUTS_AVIS).map(k => [k, STATUTS_AVIS[k][0]]), a.statut) : '') + entree('av-depuis', 'Recherché depuis', a ? a.depuis : S.d.aujourdhui, 'type="date"') + '</div>' +
      entree('av-motif', 'Motif', a && a.motif, 'maxlength="300" placeholder="Ex. : vol au marché, fuite"') + zone('av-sign', 'Signalement', a && a.signalement, 'maxlength="1000" placeholder="Taille, cheveux, signes particuliers, vêtements, où on l\'a vu…"') + zone('av-note', 'Note', a && a.note, 'maxlength="1000"'),
      boutons: (a ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer l\'avis concernant ' + a.personne + ' ?', f: async () => { maj(await api('supprimerAvis', { id: a.id })); toast('Avis supprimé.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('enregistrerAvis', { id: a ? a.id : '', personne: val('av-pers'), prime: val('av-prime'), danger: val('av-danger'), statut: a ? val('av-statut') : 'recherche', depuis: val('av-depuis'), motif: val('av-motif'), signalement: val('av-sign'), note: val('av-note') })); toast('Avis enregistré.'); } }]) });
  }
  function arreter(id) {
    const a = (S.d.avis || []).find(x => x.id === id), tr = niv('tresor') >= 2;
    fenetre({ titre: 'Arrestation — ' + a.personne, html: entree('ar-note', 'Circonstances (facultatif)', '', 'maxlength="300" placeholder="Ex. : arrêté au port par Solveig"') +
      (a.prime && tr ? caseC('ar-prime', 'Verser la prime (sortie du Trésor)', true) + '<div class="rang">' + entree('ar-montant', 'Montant de la prime', a.prime, 'type="number" min="0" step="1"') + champ('', 'Versée à', '<input id="ar-benef" list="ar-benefs" maxlength="60"><datalist id="ar-benefs">' + S.d.membres.filter(m => m.actif).map(m => '<option value="' + esc(m.nom) + '">').join('') + '</datalist>') + '</div>' : a.prime ? '<p class="aide">La prime (' + esc(fmtS(a.prime)) + ') devra être versée par quelqu\'un qui gère le Trésor.</p>' : '') +
      (niv('justice') >= 2 ? caseC('ar-aff', 'Ouvrir ensuite une affaire au casier', true) : ''),
      boutons: [{ t: 'Annuler' }, { t: 'Confirmer l\'arrestation', cls: 'or', f: async () => {
        const ouvrirApres = !!val('ar-aff');
        maj(await api('arreterAvis', { id, note: val('ar-note'), verserPrime: !!val('ar-prime'), prime: val('ar-montant'), beneficiaire: val('ar-benef') }));
        toast(a.personne + ' est arrêté.');
        if (ouvrirApres) setTimeout(() => ouvrirAffaire(null, { personne: a.personne }), 0);
      } }] });
  }

  // =====================================================================
  //  Communication : annonces et rapports de mission
  // =====================================================================
  RENDUS.annonces = () => {
    const ed = niv('annonces') >= 2, auj = S.d.aujourdhui;
    const l = (S.d.annonces || []).slice().sort((a, b) => (b.epingle - a.epingle) || cleLe(b.le).localeCompare(cleLe(a.le)));
    $('page').innerHTML = entete('Annonces', 'Le tableau d\'affichage de la Châtellerie. Les annonces apparaissent sur l\'accueil de ceux à qui elles s\'adressent (tout le monde, ou certains grades seulement). Une annonce épinglée reste en haut.',
      ed ? '<button class="btn or" data-act="annonce">+ Nouvelle annonce</button>' : '') +
      (l.length ? '<div class="liege">' + l.map(a => '<div class="ligne-annonce' + (a.expire && a.expire < auj ? ' inactif' : '') + '">' + carteAnnonce(a) + (a.expire && a.expire < auj ? '<span class="etat neutre">expirée</span>' : '') + (ed ? '<button class="btn petit" data-act="annonce" data-id="' + esc(a.id) + '">Modifier</button>' : '') + '</div>').join('') + '</div>' : vide('Aucune annonce.'));
  };
  function ouvrirAnnonce(id) {
    const a = id ? (S.d.annonces || []).find(x => x.id === id) : null, sel = a ? a.grades : [];
    fenetre({ titre: a ? 'Annonce : ' + a.titre : 'Nouvelle annonce', large: true, html:
      entree('an-titre', 'Titre', a && a.titre, 'maxlength="100"') + zone('an-texte', 'Texte', a && a.texte, 'maxlength="3000" rows="5"') +
      '<div class="rang">' + entree('an-exp', 'Visible jusqu\'au (facultatif)', a && a.expire, 'type="date"') + '<div>' + caseC('an-ep', '📌 Épingler en haut du tableau', a && a.epingle) + '</div></div>' +
      champ('', 'Pour qui ? (aucun coché = tout le monde)', '<div class="coches" id="an-gr">' + S.d.grades.map(g => '<label class="' + (sel.indexOf(g.id) >= 0 ? 'on' : '') + '"><input type="checkbox" value="' + esc(g.id) + '"' + (sel.indexOf(g.id) >= 0 ? ' checked' : '') + '> ' + esc(g.nom) + '</label>').join('') + '</div>'),
      ouvert: () => $('an-gr').addEventListener('change', ev => { ev.target.closest('label').classList.toggle('on', ev.target.checked); }),
      boutons: (a ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Supprimer l\'annonce « ' + a.titre + ' » ?', f: async () => { maj(await api('supprimerAnnonce', { id: a.id })); toast('Annonce supprimée.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: a ? 'Enregistrer' : 'Publier', cls: 'or', f: async () => {
          const grades = [...$('an-gr').querySelectorAll('input:checked')].map(i => i.value);
          maj(await api('enregistrerAnnonce', { id: a ? a.id : '', titre: val('an-titre'), texte: val('an-texte'), expire: val('an-exp'), epingle: val('an-ep'), grades }));
          toast(a ? 'Annonce modifiée.' : 'Annonce publiée.'); } }]) });
  }
  const STATUTS_RAPPORT = { soumis: ['À valider', '#d9822b'], valide: ['Validé', '#3f9b5a'], a_revoir: ['À revoir', '#c0392b'] };
  /** Les rapports d'une mission : lecture, rédaction (membres affectés), validation (chefs). */
  function ouvrirRapports(mid) {
    const x = (S.d.missions || []).find(m => m.id === mid); if (!x) return;
    const moi = S.d.moi, gere = niv('missions') >= 2, membreDe = x.membres.indexOf(moi.id) >= 0;
    const rs = (S.d.rapports || []).filter(r => r.mission === mid).sort((a, b) => cleLe(a.le).localeCompare(cleLe(b.le)));
    const mien = rs.find(r => r.auteur === moi.id && r.statut !== 'valide');
    fenetre({ titre: 'Rapports — ' + x.titre, large: true, html:
      (rs.length ? rs.map(r => '<div class="rapport"><div class="tete"><b>' + esc(nomMembre(r.auteur)) + '</b> <small>' + esc(r.le) + '</small> ' + badge(STATUTS_RAPPORT[r.statut][0], STATUTS_RAPPORT[r.statut][1]) + '</div><p>' + esc(r.texte).replace(/\n/g, '<br>') + '</p>' +
        (r.remarque ? '<p class="cr">💬 ' + esc(r.remarque) + (r.valide_par ? ' <small>— ' + esc(r.valide_par) + '</small>' : '') + '</p>' : '') +
        (gere && r.statut !== 'valide' ? '<div class="boutons-c"><button type="button" class="btn petit or" data-val="' + esc(r.id) + '" data-s="valide">✓ Valider</button><button type="button" class="btn petit" data-val="' + esc(r.id) + '" data-s="a_revoir">↩ À revoir</button></div>' : '') +
        ((gere || (r.auteur === moi.id && r.statut !== 'valide')) ? '<button type="button" class="btn petit danger" data-supr="' + esc(r.id) + '">Supprimer</button>' : '') + '</div>').join('') : vide('Aucun rapport pour cette mission.')) +
      ((membreDe || gere) ? '<h3 style="margin-top:14px">' + (mien ? 'Corriger mon rapport' : 'Écrire mon rapport') + '</h3>' + zone('ra-texte', 'Ce qui s\'est passé', mien ? mien.texte : '', 'maxlength="5000" rows="6" placeholder="Déroulement, personnes rencontrées, incidents, suites à donner…"') : ''),
      ouvert: () => {
        $('mg-corps').onclick = async ev => {
          const v = ev.target.closest('[data-val]'), s = ev.target.closest('[data-supr]');
          try {
            if (v) { const rem = v.dataset.s === 'a_revoir' ? prompt('Ce qu\'il faut revoir :') : ''; if (rem === null) return; maj(await api('validerRapport', { id: v.dataset.val, statut: v.dataset.s, remarque: rem })); ouvrirRapports(mid); toast(v.dataset.s === 'valide' ? 'Rapport validé.' : 'Rapport renvoyé à son auteur.'); }
            else if (s && confirm('Supprimer ce rapport ?')) { maj(await api('supprimerRapport', { id: s.dataset.supr })); ouvrirRapports(mid); toast('Rapport supprimé.'); }
          } catch (e) { $('mg-erreur').textContent = msg(e); }
        };
      },
      boutons: [{ t: 'Fermer' }].concat((membreDe || gere) ? [{ t: mien ? 'Enregistrer la correction' : 'Envoyer mon rapport', cls: 'or', f: async () => { maj(await api('ecrireRapport', { mission: mid, id: mien ? mien.id : '', texte: val('ra-texte') })); toast('Rapport envoyé.'); } }] : []) });
  }

  // =====================================================================
  //  Logistique : planning des gardes et armurerie
  // =====================================================================
  RENDUS.planning = () => {
    const sem = S.sem.planning || semCour(), ed = niv('planning') >= 2, moi = S.d.moi.id, mes = !!S.f.plMoi;
    const ps = (S.d.planning || []).filter(p => p.semaine === sem && (!mes || p.membres.indexOf(moi) >= 0));
    const cellule = (j, c) => ps.filter(p => p.jour === j && p.creneau === c).sort((a, b) => a.poste.localeCompare(b.poste, 'fr')).map(p =>
      '<button class="garde' + (p.membres.indexOf(moi) >= 0 ? ' moi' : '') + (p.membres.length ? '' : ' vide') + '" ' + (ed ? 'data-act="garde" data-id="' + esc(p.id) + '"' : 'disabled') + ' title="' + esc(p.poste + (p.note ? ' — ' + p.note : '')) + '"><b>' + esc(p.poste) + '</b>' +
        (p.membres.length ? p.membres.map(id => '<span>' + esc(nomMembre(id)) + '</span>').join('') : '<span class="manque">personne</span>') + '</button>').join('') +
      (ed ? '<button class="ajout-g" data-act="garde" data-j="' + j + '" data-c="' + c + '" aria-label="Ajouter une garde ' + JOURS[j] + ' ' + CRENEAUX[c] + '">+</button>' : '');
    // charge de chacun sur la semaine (pour équilibrer)
    const charge = {}; (S.d.planning || []).filter(p => p.semaine === sem).forEach(p => p.membres.forEach(id => { charge[id] = (charge[id] || 0) + 1; }));
    const gardes = S.d.membres.filter(m => m.actif && grade(m.grade).garde && statut(m.statut).paye).sort((a, b) => (charge[a.id] || 0) - (charge[b.id] || 0) || a.nom.localeCompare(b.nom, 'fr'));
    $('page').innerHTML = entete('Planning des gardes', 'Qui est de garde, où et quand. ' + (ed ? 'Cliquez sur « + » dans une case pour ajouter une garde, sur une garde pour la modifier.' : 'Vos gardes sont surlignées.'),
      selSemaine('planning') + '<label class="case" style="margin:0"><input type="checkbox" data-act="tog" data-k="plMoi"' + (mes ? ' checked' : '') + '> Mes gardes</label>' + (ed ? '<button class="btn" data-act="copierPl">Recopier la semaine précédente</button>' : '')) +
      '<div class="tableau-b"><table class="t planning"><thead><tr><th></th>' + JOURS.map((j, i) => '<th' + (ajout(sem, i) === S.d.aujourdhui ? ' class="auj"' : '') + '>' + j + '<br><small>' + esc(fmtCourt(ajout(sem, i))) + '</small></th>').join('') + '</tr></thead><tbody>' +
      Object.keys(CRENEAUX).map(c => '<tr class="cr-' + c + '"><th>' + ({ matin: '🌅 ', apres_midi: '☀️ ', nuit: '🌙 ' }[c]) + esc(CRENEAUX[c]) + '</th>' + JOURS.map((j, i) => '<td' + (ajout(sem, i) === S.d.aujourdhui ? ' class="auj"' : '') + '>' + cellule(i, c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      (niv('planning') && gardes.length ? '<h3 style="margin-top:18px">Gardes par personne cette semaine</h3><div class="charge">' + gardes.map(m => '<span class="' + (charge[m.id] ? '' : 'zero') + '">' + esc(m.nom) + ' <b>' + (charge[m.id] || 0) + '</b></span>').join('') + '</div><p class="aide">Seuls les membres de la garde en service apparaissent ; les moins chargés d\'abord.</p>' : '');
  };
  function ouvrirGarde(id, jour, creneau) {
    const sem = S.sem.planning || semCour(), p = id ? (S.d.planning || []).find(x => x.id === id) : null;
    const postes = [...new Set((S.d.planning || []).map(x => x.poste).concat(['Porte du Val', 'Remparts nord', 'Port', 'Château', 'Place du Marché']))].sort((a, b) => a.localeCompare(b, 'fr'));
    const coches = p ? p.membres : [];
    const dispo = S.d.membres.filter(m => m.actif && grade(m.grade).garde).sort((a, b) => (statut(b.statut).paye - statut(a.statut).paye) || grade(b.grade).rang - grade(a.grade).rang || a.nom.localeCompare(b.nom, 'fr'));
    const occupe = (mid, j, c) => (S.d.planning || []).some(x => x.semaine === sem && x.jour === j && x.creneau === c && x.membres.indexOf(mid) >= 0 && (!p || x.id !== p.id));
    const j0 = p ? p.jour : Number(jour) || 0, c0 = p ? p.creneau : creneau || 'matin';
    fenetre({ titre: p ? 'Garde : ' + p.poste : 'Nouvelle garde', large: true, html:
      '<div class="rang">' + choix('ga-jour', 'Jour', JOURS.map((j, i) => [i, j + ' ' + fmtCourt(ajout(sem, i))]), j0) + choix('ga-cr', 'Créneau', Object.keys(CRENEAUX).map(k => [k, CRENEAUX[k]]), c0) +
        champ('', 'Poste', '<input id="ga-poste" list="ga-postes" maxlength="60" value="' + esc(p ? p.poste : '') + '" placeholder="Ex. : Porte du Val"><datalist id="ga-postes">' + postes.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>') + '</div>' +
      champ('', 'Gardes affectés', '<div class="coches" id="ga-mb">' + dispo.map(m => '<label class="' + (coches.indexOf(m.id) >= 0 ? 'on' : '') + '"><input type="checkbox" value="' + esc(m.id) + '"' + (coches.indexOf(m.id) >= 0 ? ' checked' : '') + '> ' + esc(m.nom) + ' <small style="color:var(--doux)">' + esc(grade(m.grade).nom) + (statut(m.statut).paye ? '' : ' · ' + esc(statut(m.statut).nom)) + '</small><em class="occupe" data-o="' + esc(m.id) + '"></em></label>').join('') + '</div>') +
      entree('ga-note', 'Consigne (facultatif)', p && p.note, 'maxlength="300"'),
      ouvert: () => {
        const maj2 = () => { const j = Number(val('ga-jour')), c = val('ga-cr'); $('mg-corps').querySelectorAll('[data-o]').forEach(e => { e.textContent = occupe(e.dataset.o, j, c) ? ' déjà de garde à ce créneau' : ''; }); };
        $('ga-mb').addEventListener('change', ev => { ev.target.closest('label').classList.toggle('on', ev.target.checked); });
        $('ga-jour').addEventListener('change', maj2); $('ga-cr').addEventListener('change', maj2); maj2();
      },
      boutons: (p ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Retirer cette garde du planning ?', f: async () => { maj(await api('supprimerGarde', { id: p.id })); toast('Garde retirée.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
          const membres = [...$('ga-mb').querySelectorAll('input:checked')].map(i => i.value);
          maj(await api('enregistrerGarde', { id: p ? p.id : '', semaine: sem, jour: val('ga-jour'), creneau: val('ga-cr'), poste: val('ga-poste'), membres, note: val('ga-note') }));
          toast('Planning mis à jour.'); } }]) });
  }

  // ---------- Équipement de la garde (inventaire indépendant de « Nos stocks ») ----------
  const ETATS_DOT = { neuf: ['Neuf', '#3f9b5a'], bon: ['Bon état', '#4f86b8'], use: ['Usé', '#b08a2e'], reparer: ['À réparer', '#d9822b'], hs: ['Hors d\'usage', '#c0392b'] };
  const CATS_DOT = ['Armures', 'Casques', 'Boucliers', 'Armes', 'Arcs et flèches', 'Tenues', 'Matériel'];
  RENDUS.inventaire = () => {
    const ed = niv('inventaire') >= 2, l0 = S.d.dotations || [], q = normal(S.f.dtq || ''), cat = S.f.dtcat || '';
    const cats = [...new Set(l0.map(x => x.categorie || 'Divers'))].sort((a, b) => { const i = CATS_DOT.indexOf(a), j = CATS_DOT.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b, 'fr'); });
    const l = l0.filter(x => (!cat || (x.categorie || 'Divers') === cat) && (!q || normal(x.nom + ' ' + x.categorie + ' ' + x.emplacement + ' ' + x.note).indexOf(q) >= 0));
    const tot = l0.reduce((t, x) => t + x.quantite, 0), rep = l0.filter(x => x.etat === 'reparer' || x.etat === 'hs').reduce((t, x) => t + x.quantite, 0);
    const ligne = x => '<tr><td><b>' + esc(x.nom) + '</b>' + (x.note ? '<br><small class="meta">' + esc(x.note) + '</small>' : '') + '</td>' +
      '<td class="num"><span class="dt-q">' + (ed ? '<button class="btn petit" data-act="dotQ" data-id="' + esc(x.id) + '" data-d="-1" aria-label="Retirer une pièce"' + (x.quantite ? '' : ' disabled') + '>−</button>' : '') + '<b>' + x.quantite + '</b>' + (ed ? '<button class="btn petit" data-act="dotQ" data-id="' + esc(x.id) + '" data-d="1" aria-label="Ajouter une pièce">+</button>' : '') + '</span></td>' +
      '<td>' + badge((ETATS_DOT[x.etat] || ETATS_DOT.bon)[0], (ETATS_DOT[x.etat] || ETATS_DOT.bon)[1]) + '</td>' +
      '<td>' + (x.emplacement ? '📍 ' + esc(x.emplacement) : '<span class="meta">—</span>') + '</td>' +
      '<td class="act">' + (ed ? '<button class="btn petit" data-act="dotation" data-id="' + esc(x.id) + '">Modifier</button>' : '') + '</td></tr>';
    const groupes = cats.filter(c => !cat || c === cat).map(c => { const lc = l.filter(x => (x.categorie || 'Divers') === c).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')); return lc.length ? '<h3 class="dt-cat">' + esc(c) + ' <small>' + lc.reduce((t, x) => t + x.quantite, 0) + ' pièce(s)</small></h3>' + tableau([['Équipement'], ['Quantité', 'num'], ['État'], ['Rangé'], ['', 'act']], lc.map(ligne)) : ''; }).join('');
    $('page').innerHTML = entete('Équipement de la garde', 'L\'inventaire des armures, armes et du matériel de la garde. Il est indépendant de « Nos stocks » et du trésor.',
      '<input class="recherche" data-f="dtq" placeholder="Chercher…" value="' + esc(S.f.dtq || '') + '">' + (l0.length ? '<button class="btn" data-act="exportDot">⬇ Exporter</button>' : '') + (ed ? '<button class="btn or" data-act="dotation">+ Ajouter un équipement</button>' : '')) +
      '<div class="chiffres"><div class="chiffre"><b>' + tot + '</b><small>pièces au total</small></div><div class="chiffre"><b>' + l0.length + '</b><small>types d\'équipement</small></div><div class="chiffre' + (rep ? ' alerte' : '') + '"><b>' + rep + '</b><small>à réparer ou hors d\'usage</small></div></div>' +
      (cats.length > 1 ? onglets('dtcat', [['', 'Tout', l0.length]].concat(cats.map(c => [c, c, l0.filter(x => (x.categorie || 'Divers') === c).length])), '') : '') +
      (groupes ? '<div class="dt-liste">' + groupes + '</div>' : vide(l0.length ? 'Aucun équipement ne correspond.' : 'L\'inventaire est vide. Ajoutez la première pièce avec « + Ajouter un équipement ».'));
  };
  function ouvrirDotation(id) {
    const x = id ? (S.d.dotations || []).find(e => e.id === id) : null;
    const cats = [...new Set(CATS_DOT.concat((S.d.dotations || []).map(e => e.categorie).filter(Boolean)))];
    const empl = [...new Set((S.d.dotations || []).map(e => e.emplacement).filter(Boolean))];
    fenetre({ titre: x ? x.nom : 'Nouvel équipement', html:
      '<div class="rang">' + entree('dt-nom', 'Nom', x && x.nom, 'maxlength="80" placeholder="Ex. : Armure de fer de la garde"') + champ('', 'Catégorie', '<input id="dt-cat" list="dt-cats" maxlength="40" value="' + esc(x ? x.categorie : (S.f.dtcat || '')) + '"><datalist id="dt-cats">' + cats.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') + '</div>' +
      '<div class="rang">' + entree('dt-q', 'Quantité', x ? x.quantite : 1, 'type="number" min="0" step="1"') + choix('dt-etat', 'État', Object.keys(ETATS_DOT).map(k => [k, ETATS_DOT[k][0]]), x ? x.etat : 'bon') + '</div>' +
      champ('', 'Rangé où ? (facultatif)', '<input id="dt-em" list="dt-ems" maxlength="80" placeholder="Ex. : Râtelier de la caserne" value="' + esc(x ? x.emplacement : '') + '"><datalist id="dt-ems">' + empl.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') +
      zone('dt-note', 'Note', x && x.note, 'maxlength="500"'),
      boutons: (x ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Retirer « ' + x.nom + ' » de l\'inventaire de la garde ?', f: async () => { maj(await api('supprimerDotation', { id: x.id })); toast('Équipement retiré.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('enregistrerDotation', { id: x ? x.id : '', nom: val('dt-nom'), categorie: val('dt-cat'), quantite: val('dt-q'), etat: val('dt-etat'), emplacement: val('dt-em'), note: val('dt-note') })); toast(x ? 'Équipement mis à jour.' : 'Équipement ajouté.'); } }]) });
  }
  function exporterDotations() {
    const l = (S.d.dotations || []).slice().sort((a, b) => (a.categorie || '').localeCompare(b.categorie || '', 'fr') || a.nom.localeCompare(b.nom, 'fr'));
    telecharger('equipement-garde-' + S.d.aujourdhui + '.csv', [['Catégorie', 'Équipement', 'Quantité', 'État', 'Rangé', 'Note']]
      .concat(l.map(x => [x.categorie, x.nom, x.quantite, (ETATS_DOT[x.etat] || ETATS_DOT.bon)[0], x.emplacement || '', x.note || '']))
      .concat([['Total', '', l.reduce((t, x) => t + x.quantite, 0), '', '', '']]), 'Équipement de la garde — ' + fmtJ(S.d.aujourdhui));
  }

  // ---------- Armurerie ----------
  const ETATS_PRET = { prete: ['En prêt', '#4f86b8'], rendu: ['Rendu', '#3f9b5a'], abime: ['Rendu abîmé', '#d9822b'], perdu: ['Perdu', '#c0392b'] };
  const enPret = id => (S.d.prets || []).filter(p => p.equipement === id && p.etat === 'prete').reduce((t, p) => t + p.quantite, 0);
  RENDUS.armurerie = () => {
    const ed = niv('armurerie') >= 2, tab = S.f.artab || 'stock', eqs = (S.d.equipements || []).filter(estArmurerie), prets = S.d.prets || [], auj = S.d.aujourdhui;
    const encours = prets.filter(p => p.etat === 'prete'), q = normal(S.f.arq || '');
    let corps = '';
    if (tab === 'stock') {
      const l = eqs.filter(e => !q || normal(e.nom + ' ' + e.categorie).indexOf(q) >= 0).sort((a, b) => (a.categorie || '').localeCompare(b.categorie || '', 'fr') || a.nom.localeCompare(b.nom, 'fr'));
      corps = l.length ? '<div class="plaques">' + l.map(e => {
        const pr = enPret(e.id), di = e.quantite - pr, pc = e.quantite ? Math.round(di / e.quantite * 100) : 0;
        return '<article class="plaque-m"><div class="tete"><h3>' + esc(e.nom) + '</h3><small>' + esc(e.categorie || '') + '</small></div>' +
          '<div class="jauge" role="img" aria-label="' + di + ' disponible(s) sur ' + e.quantite + '"><i style="width:' + pc + '%" class="' + (di > 0 ? '' : 'vide') + '"></i></div>' +
          '<p><b class="' + (di > 0 ? 'etat ok' : 'etat retard') + '">' + di + ' disponible' + (di > 1 ? 's' : '') + '</b> sur ' + e.quantite + (pr ? ' · ' + pr + ' en prêt' : '') + (e.valeur ? ' · ' + esc(fmtS(e.valeur)) + ' pièce' : '') + '</p>' + (e.note ? '<p class="meta">' + esc(e.note) + '</p>' : '') +
          (ed ? '<div class="boutons-c">' + (di > 0 ? '<button class="btn petit or" data-act="preter" data-id="' + esc(e.id) + '">Prêter</button>' : '') + '<button class="btn petit" data-act="equipement" data-id="' + esc(e.id) + '">Modifier</button></div>' : '') + '</article>';
      }).join('') + '</div><p class="aide" style="margin-top:12px">Valeur du stock : <b>' + esc(fmtS(eqs.reduce((t, e) => t + e.quantite * e.valeur, 0))) + '</b></p>' : vide('L\'armurerie est vide.');
    } else {
      const l = (tab === 'prets' ? encours : prets.filter(p => p.etat !== 'prete')).filter(p => !q || normal(p.nomEquipement + ' ' + nomMembre(p.membre)).indexOf(q) >= 0)
        .sort((a, b) => tab === 'prets' ? a.sortie.localeCompare(b.sortie) : (b.retour || '').localeCompare(a.retour || ''));
      corps = l.length ? tableau(tab === 'prets' ? [['Équipement'], ['Prêté à'], ['Qté', 'num'], ['Depuis'], ['', 'act']] : [['Équipement'], ['Prêté à'], ['Qté', 'num'], ['Sorti'], ['Retour'], ['État'], ['Retenue', 'num']], l.map(p => {
        const j = ecart(p.sortie, auj);
        return '<tr><td>' + esc(p.nomEquipement) + '</td><td>' + esc(nomMembre(p.membre)) + '</td><td class="num">' + p.quantite + '</td><td>' + esc(fmtJ(p.sortie)) + (tab === 'prets' ? ' <small class="etat ' + (j > 14 ? 'retard' : 'neutre') + '">(' + j + ' j)</small>' : '') + '</td>' +
          (tab === 'prets' ? '<td class="act">' + (ed ? '<button class="btn petit or" data-act="retour" data-id="' + esc(p.id) + '" data-e="rendu">Rendu</button><button class="btn petit" data-act="retour" data-id="' + esc(p.id) + '" data-e="abime">Abîmé</button><button class="btn petit danger" data-act="retour" data-id="' + esc(p.id) + '" data-e="perdu">Perdu</button>' : '') + '</td>'
            : '<td>' + esc(fmtJ(p.retour)) + '</td><td>' + badge(ETATS_PRET[p.etat][0], ETATS_PRET[p.etat][1]) + (p.note ? '<br><small>' + esc(p.note) + '</small>' : '') + '</td><td class="num">' + (p.retenue ? esc(fmtS(p.retenue)) + '<br><small>' + (p.retenue_paiement ? 'prélevée' : 'à prélever') + '</small>' : '—') + '</td>') + '</tr>';
      })) : vide(tab === 'prets' ? 'Aucun équipement en prêt.' : 'Aucun retour enregistré.');
    }
    $('page').innerHTML = entete('Armurerie', 'Le stock d\'équipement de la garde et ce qui est prêté à qui.',
      '<input class="recherche" data-f="arq" placeholder="Chercher…" value="' + esc(S.f.arq || '') + '">' + (ed ? '<button class="btn or" data-act="equipement">+ Ajouter un équipement</button>' : '')) +
      '<div class="chiffres"><div class="chiffre"><b>' + eqs.reduce((t, e) => t + e.quantite, 0) + '</b><small>pièces en stock</small></div><div class="chiffre"><b>' + encours.reduce((t, p) => t + p.quantite, 0) + '</b><small>pièces en prêt</small></div>' +
      '<div class="chiffre' + (encours.some(p => ecart(p.sortie, auj) > 14) ? ' alerte' : '') + '"><b>' + encours.filter(p => ecart(p.sortie, auj) > 14).length + '</b><small>prêts de plus de 2 semaines</small></div><div class="chiffre"><b>' + esc(fmtS(prets.filter(p => p.retenue && !p.retenue_paiement).reduce((t, p) => t + p.retenue, 0))) + '</b><small>de retenues à prélever</small></div></div>' +
      onglets('artab', [['stock', 'Stock', eqs.length], ['prets', 'Prêts en cours', encours.length], ['histo', 'Historique']], 'stock') + corps;
  };
  // =====================================================================
  //  Nos stocks : tous les produits des coffres (l'Armurerie n'en montre que la catégorie « Armurerie »)
  // =====================================================================
  const CATEGORIES_STOCK = ['Armurerie', 'Nourriture', 'Matériaux', 'Potions', 'Divers'];
  const familleDe = e => String(e && e.famille || '').trim() || 'Armurerie';
  const estArmurerie = e => normal(familleDe(e)) === 'armurerie';
  const famillesStock = () => [...new Set(CATEGORIES_STOCK.concat((S.d.equipements || []).map(familleDe)))];
  function produitsStock() {
    const q = normal(S.f.stq || ''), fam = S.f.stfam || '';
    return (S.d.equipements || []).filter(e => (!fam || familleDe(e) === fam) && (!q || normal(e.nom + ' ' + familleDe(e) + ' ' + (e.categorie || '') + ' ' + (e.note || '')).indexOf(q) >= 0))
      .sort((a, b) => familleDe(a).localeCompare(familleDe(b), 'fr') || a.nom.localeCompare(b.nom, 'fr'));
  }
  /** Quantité modifiée directement dans la liste : enregistrée dès qu'on valide (Entrée ou sortie du champ). */
  document.addEventListener('change', async ev => {
    const i = ev.target.closest && ev.target.closest('.q-ligne'); if (!i) return;
    const v = i.value.trim();
    if (v === '' || !/^\d+$/.test(v)) { i.value = i.dataset.avant; toast('Quantité invalide : un nombre entier, 0 ou plus.', true); return; }
    if (v === i.dataset.avant) return;
    i.disabled = true;
    try { const nom = ((S.d.equipements || []).find(x => x.id === i.dataset.id) || {}).nom || ''; maj(await api('quantiteStock', { id: i.dataset.id, quantite: v })); toast(nom + ' : ' + i.dataset.avant + ' → ' + v); }
    catch (e) { i.value = i.dataset.avant; i.disabled = false; toast(msg(e), true); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('q-ligne')) { ev.preventDefault(); ev.target.blur(); } });
  /** Fusionner deux fiches du même produit : on choisit celle qu'on garde, l'autre s'y ajoute (quantité + nom en « autre nom »). */
  function ouvrirFusion() {
    const ps = (S.d.equipements || []).filter(e => e.famille !== 'Armurerie').sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const opts = sel => '<option value="">— choisir —</option>' + ps.map(e => '<option value="' + esc(e.id) + '"' + (sel === e.id ? ' selected' : '') + '>' + esc(e.nom) + ' — ' + e.quantite + ' (' + esc(e.famille || '') + ')</option>').join('');
    fenetre({ titre: '🔗 Fusionner deux produits', html: '<p class="aide">Pour un doublon (« Fil » et « Bobine de fil », un nom anglais…). Les quantités s\'additionnent dans le produit gardé, le nom de l\'autre devient un « autre nom » (reconnu sur les captures), et ses recettes, commandes et prêts passent sur le produit gardé.</p>' +
      '<input class="recherche" id="fu-q" placeholder="Filtrer les listes…" style="width:100%;margin-bottom:8px">' +
      champ('fu-f', 'Produit à fusionner (il disparaît)', '<select id="fu-f">' + opts('') + '</select>') +
      champ('fu-g', 'Dans le produit à garder', '<select id="fu-g">' + opts('') + '</select>') + '<p class="aide" id="fu-bilan"></p>',
      ouvert: () => {
        const bilan = () => { const f = ps.find(e => e.id === $('fu-f').value), g = ps.find(e => e.id === $('fu-g').value);
          $('fu-bilan').innerHTML = f && g ? (f.id === g.id ? '<b class="negatif">Choisissez deux produits différents.</b>' : '<b>' + esc(g.nom) + '</b> passera à <b>' + (num(g.quantite) + num(f.quantite)) + '</b> (' + g.quantite + ' + ' + f.quantite + ') ; « ' + esc(f.nom) + ' » disparaîtra.') : ''; };
        $('fu-f').addEventListener('change', bilan); $('fu-g').addEventListener('change', bilan);
        $('fu-q').addEventListener('input', () => { const q = normal($('fu-q').value); ['fu-f', 'fu-g'].forEach(id => [...$(id).options].forEach(o => { if (o.value) o.hidden = !!q && normal(o.textContent).indexOf(q) < 0 && o.value !== $(id).value; })); });
      },
      boutons: [{ t: 'Annuler' }, { t: '🔗 Fusionner', cls: 'or', f: async () => {
        if (!val('fu-f') || !val('fu-g')) throw new Error('Choisissez les deux produits.');
        maj(await api('fusionnerProduits', { fondre: val('fu-f'), garder: val('fu-g') })); toast('Produits fusionnés.'); } }] });
  }
  RENDUS.stocks = () => {
    const ed = niv('stocks') >= 2, tous = S.d.equipements || [], l = produitsStock(), fam = S.f.stfam || '';
    const pieces = tous.reduce((t, e) => t + e.quantite, 0), valeur = tous.reduce((t, e) => t + e.quantite * e.valeur, 0);
    const parFam = {}; tous.forEach(e => { const f = familleDe(e); parFam[f] = (parFam[f] || 0) + 1; });
    const fams = famillesStock().filter(f => parFam[f]);
    const groupes = {}; l.forEach(e => { (groupes[familleDe(e)] = groupes[familleDe(e)] || []).push(e); });
    const lignes = [];
    Object.keys(groupes).forEach(f => {
      const g = groupes[f];
      lignes.push('<tr class="sem-livre"><td colspan="3">' + esc(f) + ' <small>· ' + g.length + ' produit' + (g.length > 1 ? 's' : '') + '</small></td><td class="num">' + g.reduce((t, e) => t + e.quantite, 0) + '</td><td></td><td></td><td class="num">' + esc(fmtS(g.reduce((t, e) => t + e.quantite * e.valeur, 0))) + '</td>' + (ed ? '<td></td>' : '') + '</tr>');
      g.forEach(e => {
        const pr = estArmurerie(e) ? enPret(e.id) : 0;
        lignes.push('<tr' + (e.quantite ? '' : ' class="inactif"') + '><td><b>' + esc(e.nom) + '</b>' + (e.note ? '<br><small>' + esc(e.note) + '</small>' : '') + '</td><td>' + esc(f) + '</td><td>' + esc(e.categorie || '') + '</td>' +
          '<td class="num">' + (ed ? '<input class="q-ligne" type="number" min="0" step="1" value="' + e.quantite + '" data-id="' + esc(e.id) + '" data-avant="' + e.quantite + '" title="Modifier la quantité (Entrée pour valider)" aria-label="Quantité de ' + esc(e.nom) + '">' : e.quantite) + (pr ? '<br><small>dont ' + pr + ' en prêt</small>' : '') + '</td><td class="num">' + (e.valeur ? esc(fmtS(e.valeur)) : '—') + '</td><td class="num">' + (e.rachat ? esc(fmtS(e.rachat)) : '—') + '</td><td class="num">' + (e.valeur ? esc(fmtS(e.quantite * e.valeur)) : '—') + '</td>' +
          (ed ? '<td class="act"><button class="btn petit" data-act="produit" data-id="' + esc(e.id) + '">Modifier</button></td>' : '') + '</tr>');
      });
    });
    $('page').innerHTML = entete('Nos stocks', 'Tout ce que contiennent les coffres de la Châtellerie. La page Armurerie ne montre que les produits de la catégorie « Armurerie » (et gère leurs prêts).',
      '<input class="recherche" data-f="stq" placeholder="Chercher un produit…" value="' + esc(S.f.stq || '') + '"><button class="btn" data-act="exportStocks">⬇ PDF</button>' + (ed ? '<button class="btn" data-act="fusionProduits" title="Réunir deux fiches du même produit (doublon, nom anglais…)">🔗 Fusionner deux produits</button>' : '') + (ed ? '<button class="btn" data-act="captureStocks" title="Lire une capture d\'écran de l\'inventaire (F12) et mettre les stocks à jour">📷 Depuis une capture</button><button class="btn" data-act="produit">+ Ajouter un produit</button><button class="btn" data-act="transfo" title="Transformer des produits avec une recette (ex. minerai + charbon → lingot)">⚗ Transformation de produit</button><button class="btn or" data-act="echange" title="Racheter ou vendre des produits : les stocks et le coffre sont mis à jour">🔁 Rachat / vente</button>' : '')) +
      (fams.length > 1 ? '<div class="onglets-s">' + [['', 'Tout', tous.length]].concat(fams.map(f => [f, f, parFam[f]])).map(o => '<button class="' + (fam === o[0] ? 'on' : '') + '" data-act="stockFam" data-v="' + esc(o[0]) + '">' + esc(o[1]) + ' <small>' + o[2] + '</small></button>').join('') + '</div>' : '') +
      (l.length ? tableau([['Produit'], ['Catégorie'], ['Type'], ['Quantité', 'num'], ['Valeur unitaire', 'num'], ['Prix de rachat', 'num'], ['Valeur', 'num']].concat(ed ? [['', 'act']] : []), lignes)
        : vide(tous.length ? 'Aucun produit ne correspond.' : 'Les coffres sont vides : ajoutez un premier produit.'));
  };
  // ============================================================
  //  NOS STOCKS : MISE À JOUR DEPUIS UNE CAPTURE D'ÉCRAN (repris de L'herbe à chat)
  //  Lecture des captures F12 de l'inventaire de Skyrim dans le navigateur (Tesseract.js),
  //  puis correspondance avec les produits de nos stocks et mise à jour en un seul envoi.
  // ============================================================
  const CAP = {
    TESSERACT: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
    // Zones de l'interface (fractions de la largeur / hauteur), réglées sur une capture 16:9
    TITRE: [0.020, 0.008, 0.280, 0.058],
    LISTE: [0.038, 0.165, 0.310, 0.840],
    SEUIL_DOUTE: 65,      // confiance (0-100) sous laquelle une ligne est « à vérifier »
    SEUIL_PRODUIT: 0.75,  // ressemblance minimale pour proposer un produit automatiquement
    NOUVEAU: '__nouveau__',
    fichiers: [], lignes: null, mode: 'remplacer', famille: 'Divers', moteurs: null, occupe: false
  };
  const capSansAccents = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  function capSimilarite(a, b) {
    if (a === b) return 1;
    const n = a.length, m = b.length;
    if (!n || !m) return 0;
    let prec = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const cour = [i];
      for (let j = 1; j <= m; j++) cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prec = cour;
    }
    return 1 - prec[m] / Math.max(n, m);
  }
  const CAP_RE_QTE = /[\(\[\{]\s*([0-9OoIl|]{1,6})\s*[\)\]\}]/g;
  const CAP_RE_BORDS = /^[\s\-_|.,:;~'"«»‘’]+|[\s\-_|.,:;~'"«»‘’]+$/g;
  const CAP_RE_ROMAIN = /^(?:I{1,3}|IV|VI{0,3}|IX|X)$/;
  /** « Ail (6) ♦ » → { nom: 'Ail', quantite: 6 } ; sans nombre entre parenthèses, quantité 1. */
  function capParserLigne(brut) {
    let quantite = 1, nom;
    const trouves = [...String(brut).matchAll(CAP_RE_QTE)].filter(m => /\d/.test(m[1]));
    if (trouves.length) {
      const m = trouves[trouves.length - 1];
      quantite = parseInt(m[1].replace(/[Oo]/g, '0').replace(/[Il|]/g, '1'), 10) || 1;
      nom = brut.slice(0, m.index);
    } else {
      const jetons = String(brut).split(/\s+/).filter(Boolean);
      while (jetons.length > 1 && jetons[jetons.length - 1].length <= 2 && !CAP_RE_ROMAIN.test(jetons[jetons.length - 1])) jetons.pop();
      nom = jetons.join(' ');
    }
    nom = nom.replace(/\s+/g, ' ').replace(CAP_RE_BORDS, '').replace(/^[^\p{L}\p{N}]+/u, '');
    if (nom.length < 2 || !/\p{L}{2,}/u.test(nom)) return null;
    return { nom, quantite };
  }
  /** Lignes communes en fin de capture précédente / début de la suivante : comptées une seule fois. */
  function capRetirerChevauchement(precedent, courant) {
    const memes = (a, b) => capSimilarite(capSansAccents(a.nom), capSansAccents(b.nom)) >= 0.8;
    for (let k = Math.min(precedent.length, courant.length); k >= 1; k--) {
      const tolerees = k >= 4 ? 1 : 0;
      let erreurs = 0;
      for (let i = 0; i < k && erreurs <= tolerees; i++) if (!memes(precedent[precedent.length - k + i], courant[i])) erreurs++;
      if (erreurs <= tolerees) return courant.slice(k);
    }
    return courant;
  }
  function capChargerTesseract() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = CAP.TESSERACT;
      s.onload = () => ok();
      s.onerror = () => ko(new Error('Le moteur de lecture n\'a pas pu être chargé. Vérifiez votre connexion puis réessayez.'));
      document.head.appendChild(s);
    });
  }
  async function capObtenirMoteurs(statut) {
    await capChargerTesseract();
    if (!CAP.moteurs) {
      const combien = Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
      // français + anglais : certains objets du jeu (mods) gardent leur nom anglais
      const options = { logger: m => {
        if (m.status === 'loading tesseract core') statut('Chargement du moteur de lecture…');
        else if (m.status === 'loading language traineddata') statut('Chargement du français et de l\'anglais (la première fois seulement)…');
      } };
      CAP.moteurs = Promise.all(Array.from({ length: combien }, () => Tesseract.createWorker(['fra', 'eng'], 1, options))).catch(e => { CAP.moteurs = null; throw e; });
    }
    return CAP.moteurs;
  }
  /** Découpe une zone, l'agrandit, et la passe en texte noir sur fond blanc bien contrasté. */
  function capPreparer(bmp, zone, zoom, marge) {
    const W = bmp.width, H = bmp.height;
    const sx = Math.round(zone[0] * W), sy = Math.round(zone[1] * H), sw = Math.round((zone[2] - zone[0]) * W), sh = Math.round((zone[3] - zone[1]) * H);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * zoom)); c.height = Math.max(1, Math.round(sh * zoom));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const img = ctx.getImageData(0, 0, c.width, c.height), px = img.data, n = px.length / 4, v = new Uint8Array(n);
    let min = 255, max = 0;
    for (let i = 0; i < n; i++) { const g = 255 - Math.round(0.299 * px[4 * i] + 0.587 * px[4 * i + 1] + 0.114 * px[4 * i + 2]); v[i] = g; if (g < min) min = g; if (g > max) max = g; }
    const k = max > min ? 255 / (max - min) : 1;
    for (let i = 0; i < n; i++) { const g = Math.round((v[i] - min) * k); px[4 * i] = px[4 * i + 1] = px[4 * i + 2] = g; px[4 * i + 3] = 255; }
    if (!marge) { ctx.putImageData(img, 0, 0); return c; }
    const c2 = document.createElement('canvas');
    c2.width = c.width + 2 * marge; c2.height = c.height + 2 * marge;
    const ctx2 = c2.getContext('2d');
    ctx2.fillStyle = '#fff'; ctx2.fillRect(0, 0, c2.width, c2.height);
    ctx2.putImageData(img, marge, marge);
    return c2;
  }
  async function capLireImage(worker, fichier) {
    const bmp = await createImageBitmap(fichier);
    const echelle = 1080 / bmp.height, avertissements = [];
    if (Math.abs(bmp.width / bmp.height - 16 / 9) > 0.05) avertissements.push('format ' + bmp.width + '×' + bmp.height + ' : prévu pour du 16:9');
    await worker.setParameters({ tessedit_pageseg_mode: '7' });
    const titre = (await worker.recognize(capPreparer(bmp, CAP.TITRE, 3 * echelle, 20))).data.text || '';
    await worker.setParameters({ tessedit_pageseg_mode: '6' });
    const liste = await worker.recognize(capPreparer(bmp, CAP.LISTE, 2 * echelle, 0));
    if (bmp.close) bmp.close();
    const objets = [];
    (liste.data.lines || []).map(l => ({ brut: (l.text || '').trim(), y: (l.bbox.y0 + l.bbox.y1) / 2, conf: l.confidence == null ? 100 : l.confidence }))
      .sort((a, b) => a.y - b.y)
      .forEach(l => {
        const p = capParserLigne(l.brut);
        if (!p) return;
        if (p.nom.length <= 3 && l.conf < 60 && p.nom !== 'Or') return;   // bruit court et incertain
        p.douteux = l.conf < CAP.SEUIL_DOUTE;
        objets.push(p);
      });
    return { titre: capSansAccents(titre.replace(/[^\p{L} ]/gu, '')), objets, avertissements };
  }
  // ---------- Correspondance avec nos produits ----------
  const capProduits = () => (S.d.equipements || []);
  const capProduit = id => capProduits().find(e => e.id === id);
  const capAlias = () => { try { return JSON.parse(lireLocal('chat-capture-alias') || '{}') || {}; } catch (e) { return {}; } };
  function capMemoriserAlias(lu, id) {
    if (id === CAP.NOUVEAU) return;
    const a = capAlias(); a[capSansAccents(lu)] = id || '-';
    ecrireLocal('chat-capture-alias', JSON.stringify(a));
  }
  /** Produit le plus proche du nom lu (les mentions entre parenthèses sont ignorées) : nom du produit ou l'un de ses autres noms (ex. anglais). */
  function capTrouverProduit(lu) {
    const alias = capAlias()[capSansAccents(lu)];
    if (alias === '-') return '';
    if (alias && capProduit(alias)) return alias;
    const variantes = [capSansAccents(lu), capSansAccents(lu.replace(/\s*\([^)]*\)/g, ''))];
    let meilleur = '', score = 0;
    capProduits().forEach(p => [p.nom].concat(p.alias || []).forEach(n => { const nom = capSansAccents(n); variantes.forEach(v => { const s = capSimilarite(v, nom); if (s > score) { score = s; meilleur = p.id; } }); }));
    return score >= CAP.SEUIL_PRODUIT ? meilleur : '';
  }
  /** Nom à retenir pour un produit choisi à la main (sans la qualité entre parenthèses : « (Pristine) », « (Fine) »…), ou '' s'il est déjà connu. */
  function capNomAppris(l) {
    const p = l.manuel && l.coche && l.produit && l.produit !== CAP.NOUVEAU && capProduit(l.produit);
    if (!p) return '';
    const lu = String(l.lu).replace(/\s*\([^)]*\)/g, '').trim(), k = capSansAccents(lu);
    return lu && k !== capSansAccents(p.nom) && !(p.alias || []).some(a => capSansAccents(a) === k) ? lu : '';
  }
  // ---------- Fenêtre ----------
  function ouvrirCapture() {
    CAP.fichiers = []; CAP.lignes = null;
    fenetre({ titre: '📷 Mettre nos stocks à jour depuis une capture', large: true, html:
      '<p class="aide">Captures de l\'inventaire ou d\'un coffre prises avec <b>F12</b>, en 16:9. Faites défiler la liste en gardant 2 ou 3 lignes communes entre deux captures : elles ne sont comptées qu\'une fois. Les images sont lues dans votre navigateur, rien n\'est envoyé.</p>' +
      '<label class="mc-zone" id="mc-zone"><input type="file" id="mc-fichiers" multiple accept="image/*"><strong>Glissez vos captures ici</strong><span>ou cliquez pour les choisir</span></label>' +
      '<ul class="mc-liste" id="mc-liste"></ul>' +
      '<div class="mc-mode" id="mc-mode"><button type="button" data-mode="remplacer">Stock = quantité vue</button><button type="button" data-mode="ajouter">Ajouter au stock</button></div>' +
      '<p class="aide" id="mc-aide-mode"></p>' +
      '<div class="mc-actions"><button type="button" class="btn or" id="mc-lire" disabled>Lire les captures</button></div>' +
      '<div id="mc-progression" hidden><div class="mc-barre"><i id="mc-barre"></i></div><p class="aide" id="mc-statut"></p></div>' +
      '<div id="mc-resultat" hidden>' +
        '<div class="rang mc-famille">' + champ('', 'Catégorie des produits créés', '<input id="mc-fam" list="mc-fams" maxlength="40" value="' + esc(CAP.famille) + '"><datalist id="mc-fams">' + famillesStock().map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') + '</div>' +
        '<div class="tableau-b"><table class="t"><thead><tr><th></th><th>Lu sur la capture</th><th class="num">Qté</th><th>Produit de nos stocks</th><th class="num">Stock</th></tr></thead><tbody id="mc-table"></tbody></table></div>' +
        '<div class="mc-pied"><p class="aide" id="mc-resume"></p><button type="button" class="btn petit" id="mc-tout-creer" hidden></button></div>' +
      '</div>',
      boutons: [{ t: 'Fermer' }, { t: 'Appliquer', cls: 'or', f: capAppliquer }],
      ouvert: () => {
        $('mc-fichiers').onchange = e => { capAjouterFichiers(e.target.files); e.target.value = ''; };
        const zone = $('mc-zone');
        ['dragenter', 'dragover'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.add('survol'); }));
        zone.addEventListener('dragleave', () => zone.classList.remove('survol'));
        zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('survol'); if (!CAP.occupe) capAjouterFichiers(e.dataTransfer.files); });
        $('mc-liste').onclick = e => { const b = e.target.closest('[data-mc-retirer]'); if (!b || CAP.occupe) return; CAP.fichiers.splice(+b.dataset.mcRetirer, 1); CAP.lignes = null; capAfficher(); };
        $('mc-mode').onclick = e => { const b = e.target.closest('[data-mode]'); if (b) { CAP.mode = b.dataset.mode; capAfficher(); } };
        $('mc-lire').onclick = capLire;
        $('mc-fam').oninput = () => { CAP.famille = val('mc-fam'); };
        capAfficher();
      } });
  }
  const capOuverte = () => !!$('mc-zone');
  function capAjouterFichiers(liste) {
    const images = [...liste].filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(f.name));
    images.forEach(f => { if (!CAP.fichiers.some(x => x.name === f.name && x.size === f.size)) CAP.fichiers.push(f); });
    const tri = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
    CAP.fichiers.sort((a, b) => tri.compare(a.name, b.name));   // ordre de lecture = ordre des noms (captures Steam datées)
    if (images.length < liste.length) toast((liste.length - images.length) + ' fichier(s) ignoré(s) : seules les images sont acceptées.');
    CAP.lignes = null;
    capAfficher();
  }
  function capAfficher() {
    if (!capOuverte()) return;
    $('mc-liste').innerHTML = CAP.fichiers.map((f, i) => '<li><span>' + esc(f.name) + '</span><button type="button" data-mc-retirer="' + i + '" title="Retirer" aria-label="Retirer ' + esc(f.name) + '">×</button></li>').join('');
    $('mc-lire').disabled = CAP.occupe || !CAP.fichiers.length;
    document.querySelectorAll('#mc-mode button').forEach(b => b.classList.toggle('on', b.dataset.mode === CAP.mode));
    $('mc-aide-mode').textContent = CAP.mode === 'remplacer'
      ? 'Le stock de chaque produit lu devient la quantité vue sur les captures. Les produits absents des captures ne changent pas.'
      : 'La quantité vue s\'ajoute au stock actuel (pratique pour verser un coffre dans nos stocks).';
    capAfficherResultat();
  }
  function capAfficherResultat() {
    const zone = $('mc-resultat');
    if (!CAP.lignes) { zone.hidden = true; capMajBouton(0); return; }
    zone.hidden = false;
    const prods = capProduits().slice().sort((a, b) => familleDe(a).localeCompare(familleDe(b), 'fr') || a.nom.localeCompare(b.nom, 'fr'));
    const options = '<option value="">— ignorer —</option><option value="' + CAP.NOUVEAU + '">➕ Créer ce produit</option>' +
      famillesStock().filter(f => prods.some(e => familleDe(e) === f)).map(f => '<optgroup label="' + esc(f) + '">' + prods.filter(e => familleDe(e) === f).map(e => '<option value="' + esc(e.id) + '">' + esc(e.nom) + '</option>').join('') + '</optgroup>').join('');
    $('mc-table').innerHTML = CAP.lignes.length ? CAP.lignes.map((l, i) =>
      '<tr class="' + (l.douteux ? 'douteux ' : '') + (l.coche && l.produit ? '' : 'ignore') + '" data-i="' + i + '">' +
      '<td><input type="checkbox" class="mc-coche" ' + (l.coche && l.produit ? 'checked' : '') + (l.produit ? '' : ' disabled') + ' aria-label="Appliquer cette ligne"></td>' +
      '<td class="mc-lu">' + (l.produit === CAP.NOUVEAU ? '<input class="mc-nom" maxlength="80" value="' + esc(l.nom || l.lu) + '" aria-label="Nom du produit à créer">' : esc(l.lu)) + (l.douteux ? '<span class="mc-badge" title="Lu avec peu de certitude : vérifiez">à vérifier</span>' : '') + '</td>' +
      '<td class="num"><input type="number" class="mc-qte" min="0" step="1" value="' + l.quantite + '" aria-label="Quantité lue"></td>' +
      '<td><select class="mc-produit" aria-label="Produit de nos stocks">' + options + '</select></td>' +
      '<td class="num mc-ecart"></td></tr>').join('')
      : '<tr><td colspan="5" class="vide">Aucun objet lu : est-ce bien une capture de l\'inventaire (F12) ?</td></tr>';
    $('mc-table').querySelectorAll('tr[data-i]').forEach(tr => {
      const l = CAP.lignes[+tr.dataset.i];
      const sel = tr.querySelector('.mc-produit'), coche = tr.querySelector('.mc-coche'), qte = tr.querySelector('.mc-qte'), nom = tr.querySelector('.mc-nom');
      sel.value = l.produit || '';
      sel.onchange = () => { l.produit = sel.value; l.coche = !!sel.value; l.manuel = true; capMemoriserAlias(l.lu, sel.value); capAfficherResultat(); };
      coche.onchange = () => { l.coche = coche.checked; tr.classList.toggle('ignore', !l.coche); capMajEcarts(); };
      qte.oninput = () => { l.quantite = Math.max(0, Math.floor(num(qte.value))); capMajEcarts(); };
      if (nom) nom.oninput = () => { l.nom = nom.value; };
    });
    const sans = CAP.lignes.filter(l => !l.produit), bt = $('mc-tout-creer');
    bt.hidden = !sans.length; bt.textContent = '➕ Créer les ' + sans.length + ' produit' + (sans.length > 1 ? 's' : '') + ' ignoré' + (sans.length > 1 ? 's' : '');
    bt.title = 'Passe toutes les lignes « ignorer » en « Créer ce produit », dans la catégorie choisie ci-dessus';
    bt.onclick = () => { sans.forEach(l => { l.produit = CAP.NOUVEAU; l.coche = true; }); capAfficherResultat(); };
    capMajEcarts();
  }
  /** Nouveau stock par produit (plusieurs lignes visant le même produit s'additionnent). */
  function capNouveauxStocks() {
    const vus = {};
    (CAP.lignes || []).filter(l => l.coche && l.produit && l.produit !== CAP.NOUVEAU).forEach(l => { vus[l.produit] = (vus[l.produit] || 0) + l.quantite; });
    const res = {};
    Object.keys(vus).forEach(id => { const p = capProduit(id); if (p) res[id] = { avant: p.quantite, apres: CAP.mode === 'ajouter' ? p.quantite + vus[id] : vus[id] }; });
    return res;
  }
  const capNouveaux = () => (CAP.lignes || []).filter(l => l.coche && l.produit === CAP.NOUVEAU && l.quantite > 0);
  function capMajBouton(n) {
    const b = [...$('mg-boutons').querySelectorAll('button')].find(x => x.classList.contains('or'));
    if (b) { b.disabled = !n; b.textContent = n ? 'Appliquer ' + n + ' changement' + (n > 1 ? 's' : '') : 'Rien à appliquer'; }
  }
  function capMajEcarts() {
    const stocks = capNouveauxStocks();
    $('mc-table').querySelectorAll('tr[data-i]').forEach(tr => {
      const l = CAP.lignes[+tr.dataset.i], td = tr.querySelector('.mc-ecart');
      const s = l.coche && l.produit ? stocks[l.produit] : null;
      td.innerHTML = l.produit === CAP.NOUVEAU ? (l.coche ? '<small>nouveau</small> → <b>' + l.quantite + '</b>' : '')
        : s ? s.avant + ' → <b>' + s.apres + '</b>' : (l.produit && capProduit(l.produit) ? '<small>' + capProduit(l.produit).quantite + '</small>' : '');
    });
    const ids = Object.keys(stocks), changes = ids.filter(id => stocks[id].avant !== stocks[id].apres), crees = capNouveaux();
    const ignores = (CAP.lignes || []).filter(l => !(l.coche && l.produit)).length, douteux = (CAP.lignes || []).filter(l => l.douteux).length;
    $('mc-resume').textContent = (CAP.lignes || []).length + ' objet(s) lu(s) · ' + ids.length + ' produit(s) reconnu(s) · ' + changes.length + ' stock(s) à corriger' +
      (crees.length ? ' · ' + crees.length + ' produit(s) à créer' : '') + (ignores ? ' · ' + ignores + ' ignoré(s)' : '') + (douteux ? ' · ' + douteux + ' à vérifier' : '');
    capMajBouton(changes.length + crees.length);
    const appris = (CAP.lignes || []).filter(capNomAppris).length;
    if (appris && !(changes.length + crees.length)) { const b = [...$('mg-boutons').querySelectorAll('button')].find(x => x.classList.contains('or')); if (b) { b.disabled = false; b.textContent = 'Retenir ' + appris + ' nom(s)'; } }
    if (appris) $('mc-resume').textContent += ' · ' + appris + ' nom(s) appris (ex. nom anglais) : ils seront reconnus la prochaine fois';
  }
  async function capLire() {
    if (CAP.occupe || !CAP.fichiers.length) return;
    CAP.occupe = true; CAP.lignes = null;
    capAfficher();
    const statut = t => { if ($('mc-statut')) $('mc-statut').textContent = t; };
    const barre = v => { if ($('mc-barre')) $('mc-barre').style.width = Math.round(v * 100) + '%'; };
    if ($('mc-progression')) $('mc-progression').hidden = false;
    barre(0);
    try {
      statut('Démarrage du moteur de lecture…');
      const lecteurs = await capObtenirMoteurs(statut);
      const taches = CAP.fichiers.map(f => ({ f, res: null }));
      let suivante = 0, fait = 0;
      await Promise.all(lecteurs.map(async w => {
        while (suivante < taches.length) {
          const t = taches[suivante++];
          try { t.res = await capLireImage(w, t.f); } catch (e) { t.res = { titre: '', objets: [], avertissements: ['illisible'] }; }
          fait++; barre(fait / taches.length); statut('Lecture ' + fait + '/' + taches.length + '…');
        }
      }));
      // assemblage dans l'ordre : lignes communes retirées, piles d'un même objet additionnées
      const lus = [], alertes = [];
      let precTitre = null, precObjets = [];
      taches.forEach(t => {
        const { titre, objets, avertissements } = t.res;
        avertissements.forEach(a => alertes.push(t.f.name + ' : ' + a));
        const meme = precTitre !== null && capSimilarite(titre, precTitre) >= 0.7;
        (meme ? capRetirerChevauchement(precObjets, objets) : objets).forEach(o => lus.push(o));
        precTitre = titre; precObjets = objets;
      });
      const groupes = [];
      lus.forEach(o => {
        const g = groupes.find(x => capSimilarite(capSansAccents(x.lu), capSansAccents(o.nom)) >= 0.92);
        if (g) { g.quantite += o.quantite; g.douteux = g.douteux || o.douteux; } else groupes.push({ lu: o.nom, quantite: o.quantite, douteux: !!o.douteux });
      });
      groupes.forEach(g => { g.produit = capTrouverProduit(g.lu); g.coche = !!g.produit; });
      groupes.sort((a, b) => (b.produit ? 1 : 0) - (a.produit ? 1 : 0) || a.lu.localeCompare(b.lu, 'fr'));
      CAP.lignes = groupes;
      if (alertes.length) toast(alertes.join(' · '));
    } catch (e) {
      toast(msg(e));
    } finally {
      CAP.occupe = false;
      if ($('mc-progression')) $('mc-progression').hidden = true;
      capAfficher();
    }
  }
  async function capAppliquer() {
    const stocks = capNouveauxStocks();
    const lignes = Object.keys(stocks).filter(id => stocks[id].avant !== stocks[id].apres).map(id => ({ id, quantite: stocks[id].apres }))
      .concat(capNouveaux().map(l => ({ nom: String(l.nom || l.lu).trim(), famille: val('mc-fam') || 'Divers', quantite: l.quantite })));
    // noms lus choisis à la main (ex. nom anglais) : retenus sur le produit pour les prochaines captures
    const alias = (CAP.lignes || []).filter(capNomAppris).map(l => ({ id: l.produit, lu: capNomAppris(l) }));
    if (!lignes.length && !alias.length) return false;
    maj(await api('ajusterStocks', { lignes, mode: CAP.mode, alias }));
    if (!lignes.length) { toast('Noms retenus : ' + alias.length + ' produit(s) seront reconnus aux prochaines captures.'); CAP.fichiers = []; CAP.lignes = null; return; }
    toast(lignes.length + ' changement(s) appliqué(s) à nos stocks.');
    CAP.fichiers = []; CAP.lignes = null;
  }
  function ouvrirProduit(id) {
    const e = id ? (S.d.equipements || []).find(x => x.id === id) : null;
    const types = [...new Set((S.d.equipements || []).map(x => x.categorie).filter(Boolean).concat(['Armes', 'Protections', 'Matériel', 'Montures']))];
    const fam = e ? familleDe(e) : (S.f.stfam || 'Divers'), pr = e && estArmurerie(e) ? enPret(e.id) : 0;
    fenetre({ titre: e ? e.nom : 'Nouveau produit', html:
      '<div class="rang">' + entree('st-nom', 'Nom', e && e.nom, 'maxlength="80" placeholder="Ex. : Miche de pain"') +
        champ('', 'Catégorie', '<input id="st-fam" list="st-fams" maxlength="40" value="' + esc(fam) + '"><datalist id="st-fams">' + famillesStock().map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') + '</div>' +
      '<div class="rang">' + entree('st-q', 'Quantité', e ? e.quantite : 1, 'type="number" min="' + pr + '" step="1"') + entree('st-v', 'Valeur unitaire (septimes)', e ? e.valeur : 0, 'type="number" min="0" step="1"') + entree('st-r', 'Prix de rachat à l\'unité (septimes)', e ? e.rachat || 0 : 0, 'type="number" min="0" step="1"') +
        champ('', 'Type (facultatif)', '<input id="st-type" list="st-types" maxlength="40" value="' + esc(e ? e.categorie || '' : '') + '" placeholder="Ex. : Armes"><datalist id="st-types">' + types.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') + '</div>' +
      entree('st-alias', 'Autres noms (facultatif)', e ? (e.alias || []).join(', ') : '', 'maxlength="600" placeholder="Ex. : Iron Ingot, Lingot de fer brut — séparés par des virgules"') +
      zone('st-note', 'Note', e && e.note, 'maxlength="500"') +
      '<p class="aide">Les autres noms servent à reconnaître le produit sur les captures d\'écran (objets restés en anglais, noms abrégés…). Choisissez une catégorie de la liste ou tapez-en une nouvelle. Les produits de la catégorie « Armurerie » apparaissent aussi dans la page Armurerie' + (pr ? ' (' + pr + ' pièce(s) de ce produit sont en prêt)' : '') + '.</p>',
      boutons: (e ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Retirer « ' + e.nom + ' » des stocks ?', f: async () => { maj(await api('supprimerProduit', { id: e.id })); toast('Produit retiré.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('enregistrerProduit', { id: e ? e.id : '', nom: val('st-nom'), famille: val('st-fam'), categorie: val('st-type'), quantite: val('st-q'), valeur: val('st-v'), rachat: val('st-r'), alias: val('st-alias'), note: val('st-note') })); toast('Stocks mis à jour.'); } }]) });
  }
  /** Échange commercial : rachat (on achète, le stock monte) ou vente (on vend, le stock baisse). Le coffre est débité ou crédité. */
  function ouvrirEchange(sens, pre) {
    const eqs = (S.d.equipements || []).slice().sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    let vente = sens === 'vente';
    const trouve = nom => eqs.find(e => normal(e.nom) === normal(nom));
    const ligne = (e, q) => '<div class="ec-ligne"><input class="ec-prod" list="ec-noms" maxlength="80" placeholder="Produit (tapez un nom)" value="' + esc(e ? e.nom : '') + '" aria-label="Produit">' +
      '<input class="ec-fam" list="ec-fams" maxlength="40" placeholder="Catégorie du nouveau produit" value="Divers" aria-label="Catégorie" hidden>' +
      '<input class="ec-q" type="number" min="1" step="1" value="' + (q || 1) + '" aria-label="Quantité"><span class="ec-x">×</span>' +
      '<input class="ec-p" type="number" min="0" step="1" value="' + (e ? (vente ? e.valeur : e.rachat) || 0 : 0) + '" aria-label="Prix à l\'unité"><span class="ec-tot">0</span>' +
      '<small class="ec-info"></small><button type="button" class="btn petit ec-suppr" title="Retirer la ligne" aria-label="Retirer la ligne">✕</button></div>';
    fenetre({ titre: '🔁 Échange commercial', large: true, html:
      '<div class="vues ec-sens"><button type="button" data-s="achat" class="' + (vente ? '' : 'on') + '">🛒 Rachat (on achète)</button><button type="button" data-s="vente" class="' + (vente ? 'on' : '') + '">💰 Vente (on vend)</button></div>' +
      entree('ec-tiers', vente ? 'Vendu à' : 'Acheté auprès de', '', 'maxlength="80" placeholder="Nom du marchand, de l\'entreprise… (facultatif)"') +
      '<div class="ec-tete"><span>Produit</span><span>Quantité</span><span></span><span>Prix unit.</span><span>Total</span></div>' +
      '<div id="ec-lignes">' + (pre && pre.length ? pre.map(x => ligne(eqs.find(e => e.id === x.id), x.q)).join('') : ligne(null, 1)) + '</div>' +
      '<button type="button" class="btn petit" id="ec-plus">+ Ajouter un produit</button>' +
      '<datalist id="ec-noms">' + eqs.map(e => '<option value="' + esc(e.nom) + '">').join('') + '</datalist><datalist id="ec-fams">' + famillesStock().map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' +
      '<p class="ec-total">Total : <b id="ec-total">0 septimes</b> <small id="ec-sens"></small></p>' +
      '<label class="case" id="ec-majl"><input type="checkbox" id="ec-maj" checked> Retenir ces prix comme prix de rachat des produits</label>',
      ouvert: () => {
        const box = $('ec-lignes');
        const calc = () => {
          let t = 0;
          box.querySelectorAll('.ec-ligne').forEach(l => {
            const nom = l.querySelector('.ec-prod').value.trim(), e = nom ? trouve(nom) : null, q = num(l.querySelector('.ec-q').value), p = num(l.querySelector('.ec-p').value);
            l.querySelector('.ec-fam').hidden = vente || !nom || !!e;
            l.querySelector('.ec-tot').textContent = fmtS(q * p);
            const info = l.querySelector('.ec-info');
            info.textContent = !nom ? '' : !e ? (vente ? '⚠ pas dans nos stocks' : 'Nouveau produit : il sera créé') : 'En stock : ' + e.quantite + (vente ? '' : ' → ' + (e.quantite + q)) + (vente ? ' → ' + (e.quantite - q) : '');
            info.className = 'ec-info' + ((!e && nom && vente) || (e && vente && q > e.quantite) ? ' alerte' : '');
            t += q * p;
          });
          $('ec-total').textContent = fmtS(t);
          $('ec-sens').textContent = t ? (vente ? '→ encaissés dans le coffre' : '→ payés par le coffre') : '';
          $('ec-majl').hidden = vente;
        };
        box.addEventListener('input', ev => {
          if (ev.target.classList.contains('ec-prod')) { const e = trouve(ev.target.value.trim()), p = ev.target.closest('.ec-ligne').querySelector('.ec-p'); if (e) p.value = (vente ? e.valeur : e.rachat) || 0; }
          calc();
        });
        box.addEventListener('click', ev => { const b = ev.target.closest('.ec-suppr'); if (b && box.children.length > 1) { b.closest('.ec-ligne').remove(); calc(); } });
        $('ec-plus').addEventListener('click', () => { box.insertAdjacentHTML('beforeend', ligne(null, 1)); box.lastElementChild.querySelector('.ec-prod').focus(); calc(); });
        document.querySelectorAll('.ec-sens button').forEach(b => b.addEventListener('click', () => {
          vente = b.dataset.s === 'vente';
          document.querySelectorAll('.ec-sens button').forEach(x => x.classList.toggle('on', x === b));
          $('ec-tiers').previousElementSibling.textContent = vente ? 'Vendu à' : 'Acheté auprès de';
          box.querySelectorAll('.ec-ligne').forEach(l => { const e = trouve(l.querySelector('.ec-prod').value.trim()); if (e) l.querySelector('.ec-p').value = (vente ? e.valeur : e.rachat) || 0; });
          calc();
        }));
        calc();
        const p0 = box.querySelector('.ec-prod'); if (p0 && !p0.value) p0.focus();
      },
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer l\'échange', cls: 'or', f: async () => {
        const lignes = [...$('ec-lignes').querySelectorAll('.ec-ligne')].map(l => { const nom = l.querySelector('.ec-prod').value.trim(), e = trouve(nom); return { id: e ? e.id : '', nom: e ? '' : nom, famille: l.querySelector('.ec-fam').value, quantite: l.querySelector('.ec-q').value, prix: l.querySelector('.ec-p').value }; }).filter(l => l.id || l.nom);
        maj(await api('echangeStocks', { sens: vente ? 'vente' : 'achat', tiers: val('ec-tiers'), lignes, majPrix: !vente && $('ec-maj').checked }));
        toast(vente ? 'Vente enregistrée : stocks et coffre mis à jour.' : 'Rachat enregistré : stocks et coffre mis à jour.');
      } }] });
  }
  function exporterStocks() {
    const l = produitsStock();
    telecharger('stocks-faillaise-' + S.d.aujourdhui + '.csv', [['Produit', 'Catégorie', 'Type', 'Quantité', 'Valeur unitaire', 'Valeur', 'Note']]
      .concat(l.map(e => [e.nom, familleDe(e), e.categorie || '', e.quantite, e.valeur, e.quantite * e.valeur, e.note || '']))
      .concat([['Total', '', '', l.reduce((t, e) => t + e.quantite, 0), '', l.reduce((t, e) => t + e.quantite * e.valeur, 0), '']]),
      'Nos stocks' + (S.f.stfam ? ' — ' + S.f.stfam : '') + ' — ' + fmtJ(S.d.aujourdhui));
  }

  function ouvrirEquipement(id) {
    const e = id ? (S.d.equipements || []).find(x => x.id === id) : null;
    const cats = [...new Set(['Armes', 'Protections', 'Matériel', 'Montures'].concat((S.d.equipements || []).filter(estArmurerie).map(x => x.categorie).filter(Boolean)))];
    fenetre({ titre: e ? e.nom : 'Nouvel équipement', html:
      '<div class="rang">' + entree('eq-nom', 'Nom', e && e.nom, 'maxlength="80" placeholder="Ex. : Épée d\'acier"') + champ('', 'Catégorie', '<input id="eq-cat" list="eq-cats" maxlength="40" value="' + esc(e ? e.categorie : '') + '"><datalist id="eq-cats">' + cats.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') + '</div>' +
      '<div class="rang">' + entree('eq-q', 'Quantité possédée', e ? e.quantite : 1, 'type="number" min="0" step="1"') + entree('eq-v', 'Valeur unitaire (septimes)', e ? e.valeur : 0, 'type="number" min="0" step="1"') + '</div>' + zone('eq-note', 'Note', e && e.note, 'maxlength="500"'),
      boutons: (e ? [{ t: 'Supprimer', cls: 'danger gauche', confirmer: 'Retirer « ' + e.nom + ' » de l\'armurerie ?', f: async () => { maj(await api('supprimerEquipement', { id: e.id })); toast('Équipement retiré.'); } }] : [])
        .concat([{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('enregistrerEquipement', { id: e ? e.id : '', nom: val('eq-nom'), categorie: val('eq-cat'), quantite: val('eq-q'), valeur: val('eq-v'), note: val('eq-note') })); toast('Armurerie mise à jour.'); } }]) });
  }
  function ouvrirPret(id) {
    const e = (S.d.equipements || []).find(x => x.id === id), di = e.quantite - enPret(e.id);
    fenetre({ titre: 'Prêter : ' + e.nom, html: '<p class="aide">' + di + ' disponible(s).</p>' +
      '<div class="rang">' + choix('pr-m', 'À qui ?', S.d.membres.filter(m => m.actif).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(m => [m.id, m.nom + ' (' + grade(m.grade).nom + ')']), '') + entree('pr-q', 'Quantité', 1, 'type="number" min="1" max="' + di + '" step="1"') + entree('pr-d', 'Date', S.d.aujourdhui, 'type="date"') + '</div>' + entree('pr-note', 'Note (facultatif)', '', 'maxlength="200"'),
      boutons: [{ t: 'Annuler' }, { t: 'Prêter', cls: 'or', f: async () => { maj(await api('preter', { equipement: id, membre: val('pr-m'), quantite: val('pr-q'), sortie: val('pr-d'), note: val('pr-note') })); toast('Prêt enregistré.'); } }] });
  }
  function retourPret(id, etat) {
    const p = (S.d.prets || []).find(x => x.id === id), e = (S.d.equipements || []).find(x => x.id === p.equipement) || { valeur: 0 };
    if (etat === 'rendu') { if (!confirm(p.nomEquipement + ' rendu par ' + nomMembre(p.membre) + ' ?')) return; api('retourPret', { id, etat }).then(d => { maj(d); toast('Retour enregistré.'); }).catch(x => toast(msg(x), true)); return; }
    const defaut = etat === 'perdu' ? e.valeur * p.quantite : Math.round(e.valeur * p.quantite / 2);
    fenetre({ titre: (etat === 'perdu' ? 'Perdu : ' : 'Rendu abîmé : ') + p.nomEquipement, html: '<p>' + esc(nomMembre(p.membre)) + (p.quantite > 1 ? ' · ' + p.quantite + ' pièces' : '') + '</p>' +
      entree('rt-ret', 'Retenue sur son solde (septimes, 0 = aucune)', defaut, 'type="number" min="0" step="1"') + entree('rt-note', 'Circonstances', '', 'maxlength="200"') +
      '<p class="aide">' + (etat === 'perdu' ? 'L\'équipement perdu sort du stock. ' : '') + 'La retenue est prélevée automatiquement au prochain versement de solde.</p>',
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => { maj(await api('retourPret', { id, etat, retenue: val('rt-ret'), note: val('rt-note') })); toast('Retour enregistré.'); } }] });
  }

  // =====================================================================
  //  Bilan : graphiques du trésor, prévision, retards, export
  // =====================================================================
  const COUL = { entree: '#5fb07a', sortie: '#d9822b', solde: '#d4a73a' };   // palette validée sur le fond sombre de l'appli
  const fmtN = v => Math.round(v).toLocaleString('fr-FR');
  /** Graphique en barres groupées : entrées / sorties par semaine (un seul axe). */
  function grapheBarres(ws, parSem) {
    const W = 760, H = 250, g = 44, d = 10, h = 22, b = 28, iw = W - g - d, ih = H - h - b;
    const max = Math.max(1, ...ws.map(s => Math.max(parSem[s].entree, parSem[s].sortie)));
    const pas = Math.pow(10, Math.floor(Math.log10(max))), haut = Math.ceil(max / pas) * pas, ticks = [0, .25, .5, .75, 1].map(t => t * haut);
    const y = v => h + ih - v / haut * ih, col = iw / ws.length, bw = Math.max(3, Math.min(22, (col - 8) / 2));
    const barre = (x, v, c) => { const y0 = y(v), hh = h + ih - y0; if (hh <= 0) return ''; const r = Math.min(4, hh, bw / 2); return '<path d="M' + x + ' ' + (h + ih) + 'V' + (y0 + r) + 'Q' + x + ' ' + y0 + ' ' + (x + r) + ' ' + y0 + 'H' + (x + bw - r) + 'Q' + (x + bw) + ' ' + y0 + ' ' + (x + bw) + ' ' + (y0 + r) + 'V' + (h + ih) + 'Z" fill="' + c + '"/>'; };
    const chaque = Math.ceil(ws.length / 13);
    return '<svg class="graphe" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Entrées et sorties du trésor par semaine">' +
      ticks.map(t => '<line x1="' + g + '" x2="' + (W - d) + '" y1="' + y(t) + '" y2="' + y(t) + '" class="grille-l"/><text x="' + (g - 6) + '" y="' + (y(t) + 4) + '" class="axe" text-anchor="end">' + fmtN(t) + '</text>').join('') +
      ws.map((s, i) => { const x0 = g + i * col + (col - 2 * bw - 2) / 2; return barre(x0, parSem[s].entree, COUL.entree) + barre(x0 + bw + 2, parSem[s].sortie, COUL.sortie) +
        (i % chaque === 0 ? '<text x="' + (g + i * col + col / 2) + '" y="' + (H - 8) + '" class="axe" text-anchor="middle">' + esc(fmtCourt(s)) + '</text>' : '') +
        '<rect class="cible" x="' + (g + i * col) + '" y="' + h + '" width="' + col + '" height="' + ih + '" data-s="' + s + '"/>'; }).join('') + '</svg>';
  }
  /** Courbe du solde du trésor en fin de semaine. */
  function grapheSolde(ws, soldes) {
    const W = 760, H = 200, g = 54, d = 10, h = 16, b = 28, iw = W - g - d, ih = H - h - b;
    const mn = Math.min(0, ...ws.map(s => soldes[s])), mx = Math.max(1, ...ws.map(s => soldes[s]));
    const y = v => h + ih - (v - mn) / (mx - mn || 1) * ih, col = iw / ws.length, x = i => g + i * col + col / 2;
    const ticks = [0, 1, 2, 3].map(t => mn + (mx - mn) * t / 3), chaque = Math.ceil(ws.length / 13);
    return '<svg class="graphe" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Solde du trésor en fin de semaine">' +
      ticks.map(t => '<line x1="' + g + '" x2="' + (W - d) + '" y1="' + y(t) + '" y2="' + y(t) + '" class="grille-l"/><text x="' + (g - 6) + '" y="' + (y(t) + 4) + '" class="axe" text-anchor="end">' + fmtN(t) + '</text>').join('') +
      (mn < 0 ? '<line x1="' + g + '" x2="' + (W - d) + '" y1="' + y(0) + '" y2="' + y(0) + '" class="zero-l"/>' : '') +
      '<path d="' + ws.map((s, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(soldes[s])).join('') + '" fill="none" stroke="' + COUL.solde + '" stroke-width="2" stroke-linejoin="round"/>' +
      ws.map((s, i) => '<circle cx="' + x(i) + '" cy="' + y(soldes[s]) + '" r="4" fill="' + COUL.solde + '" stroke="var(--panneau)" stroke-width="2"/>' + (i % chaque === 0 ? '<text x="' + x(i) + '" y="' + (H - 8) + '" class="axe" text-anchor="middle">' + esc(fmtCourt(s)) + '</text>' : '') +
        '<rect class="cible" x="' + (g + i * col) + '" y="' + h + '" width="' + col + '" height="' + ih + '" data-s="' + s + '"/>').join('') + '</svg>';
  }
  function donneesBilan(nb) {
    const sc = semCour(), ws = []; for (let i = nb - 1; i >= 0; i--) ws.push(ajout(sc, -7 * i));
    const ts = S.d.tresor || [], parSem = {}, cats = {};
    ws.forEach(s => { parSem[s] = { entree: 0, sortie: 0 }; });
    ts.forEach(t => { if (parSem[t.semaine]) { parSem[t.semaine][t.sens] += num(t.montant); const k = t.sens + '|' + t.categorie; cats[k] = (cats[k] || 0) + num(t.montant); } });
    const soldes = {}; ws.forEach(s => { soldes[s] = ts.filter(t => t.semaine <= s).reduce((a, t) => a + (t.sens === 'sortie' ? -1 : 1) * num(t.montant), 0); });
    return { ws, parSem, cats, soldes };
  }
  /** Ce qui devrait entrer et sortir la semaine prochaine. */
  function prevision() {
    const out = { sorties: [], entrees: [] };
    const gardes = S.d.membres.filter(m => m.actif && grade(m.grade).garde && statut(m.statut).paye);
    const sol = gardes.reduce((t, m) => t + Math.max(0, salaireDe(m) - retenueDe(m)), 0);
    if (sol) out.sorties.push(['Soldes de la garde (' + gardes.length + ' membres)', sol]);
    const es = (S.d.etablissements || []).filter(e => e.actif === '1');
    const loyE = es.reduce((t, e) => t + num(e.loyer), 0); if (loyE) out.entrees.push(['Loyers des entreprises et thaneries', loyE]);
    let tx = 0, estimables = 0;
    es.forEach(e => { const ds = (S.d.declarations || []).filter(x => x.etablissement === e.id).sort((a, b) => b.semaine.localeCompare(a.semaine)).slice(0, 4); if (ds.length) { estimables++; tx += ds.reduce((t, x) => t + num(x.taxe), 0) / ds.length; } });
    if (tx) out.entrees.push(['Taxes (moyenne des 4 dernières déclarations, ' + estimables + ' établissements)', Math.round(tx)]);
    const loyM = (S.d.maisons || []).filter(h => h.actif === '1' && !h.etab).reduce((t, h) => t + num(h.loyer), 0); if (loyM) out.entrees.push(['Loyers des maisons', loyM]);
    const cit = (S.d.citoyens || []).filter(c => c.actif === '1').reduce((t, c) => t + montantCit(c), 0); if (cit) out.entrees.push(['Citoyenneté', cit]);
    return out;
  }
  /** Tous les retards, toutes catégories, du plus gros au plus petit. */
  function classementRetards() {
    const l = [];
    (S.d.etablissements || []).forEach(e => {
      const r = retardsEtab(e);
      const nonDecl = r.taxes.filter(s => !etatEtab(e, s).d), declNonPayee = r.taxes.filter(s => etatEtab(e, s).d);
      const mt = declNonPayee.reduce((t, s) => t + num(etatEtab(e, s).d.taxe), 0) + r.loyers.length * num(e.loyer);
      const pr = e.proprietaire_id ? ((S.d.citoyens || []).find(c => c.id === e.proprietaire_id) || {}).nom : e.proprietaire;
      if (mt || nonDecl.length) l.push({ type: e.categorie === 'thanerie' ? 'thanerie' : 'entreprise', depuis: r.taxes[0], nb: r.taxes.length, proprio: pr || '', qui: e.nom, quoi: (e.categorie === 'thanerie' ? 'Thanerie' : 'Entreprise') + ' : ' + [r.loyers.length ? r.loyers.length + ' loyer(s)' : '', declNonPayee.length ? declNonPayee.length + ' taxe(s) déclarée(s)' : '', nonDecl.length ? nonDecl.length + ' semaine(s) non déclarée(s)' : ''].filter(Boolean).join(', '), montant: mt, page: e.categorie === 'thanerie' ? 'thaneries' : 'entreprises' });
    });
    (S.d.maisons || []).forEach(h => { const r = retardsMaison(h); if (r.length) l.push({ type: 'maison', depuis: r[0], nb: r.length, qui: h.nom + (h.occupant ? ' (' + h.occupant + ')' : ''), quoi: 'Maison : ' + r.length + ' loyer(s)', montant: r.length * num(h.loyer), page: 'maisons' }); });
    (S.d.citoyens || []).forEach(c => { const r = etatCit(c).retard; if (r.length) l.push({ type: 'citoyennete', depuis: r[0], nb: r.length, qui: c.nom, quoi: 'Citoyenneté : ' + r.length + ' semaine(s)', montant: r.length * montantCit(c), page: 'citoyennete' }); });
    if (niv('justice')) (S.d.affaires || []).filter(impayee).forEach(a => l.push({ type: 'amende', depuis: lundi(a.date), nb: 1, qui: a.personne, quoi: 'Amende du ' + fmtJ(a.date), montant: a.amende, page: 'justice' }));
    return l.sort((a, b) => b.montant - a.montant);
  }
  // ---------- Pages à construire ----------
  RENDUS.monnaie = () => { $('page').innerHTML = entete('Frappe de monnaie', '') + '<div class="carte chantier">⚒️ Page en construction.</div>'; };
  // ---------- Compagnie Orientale : les commandes des six compagnies ----------
  const COMPAGNIES = [
    ['cote-dor', 'Compagnie commerciale de la côte d\'Or'], ['tourbevase', 'Comptoir Tourbevase'], ['senchal', 'Consortium des Sucreries de Senchal'],
    ['elegance', 'Élégance Divine, Tailleur Impérial'], ['acier', 'Confrérie de l\'Acier de Cyrodiil'], ['daguefilante', 'Guilde des Armuriers de Daguefilante']
  ];
  const commande = id => (S.d.compagnie || []).find(x => x.id === id) || { id, lignes: [], montant: 0, realise_par: '', budget: null, reserve: '' };
  const produitStock = id => (S.d.equipements || []).find(e => e.id === id);
  const septims = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' Septims';
  RENDUS.compagnie = () => {
    const ed = niv('compagnie') >= 2;
    const cartes = COMPAGNIES.map(([id, nom]) => {
      const c = commande(id), lignes = c.lignes.map(l => ({ l, e: produitStock(l.produit) }));
      const pret = lignes.length > 0 && lignes.every(x => x.e && x.e.quantite >= x.l.quantite);
      return '<div class="ban-col">' +
        (ed ? '<button class="btn petit ban-modif" data-act="compagnie" data-id="' + id + '">✎ Modifier</button>' : '') +
        '<article class="banniere' + (pret ? ' prete' : '') + '">' +
          '<header class="ban-tete"><h3>' + esc(nom) + '</h3></header>' +
          '<img class="ban-blason" src="images/compagnie/' + id + '.png" alt="">' +
          '<div class="ban-corps">' +
            (c.reserve ? '<div class="ban-reserve"><span>Contrat réservé à</span><b>' + esc(c.reserve) + '</b></div>' : '') +
            (lignes.length ? lignes.map(({ l, e }) => {
              const a = e ? e.quantite : 0, ok = a >= l.quantite;
              return '<div class="ban-ligne"><b>' + esc(e ? e.nom : 'Produit retiré des stocks') + '</b><span class="ban-x">x</span><span class="ban-q ' + (ok ? 'ok' : 'manque') + '">' + a.toLocaleString('fr-FR') + ' / ' + l.quantite.toLocaleString('fr-FR') + '</span></div>';
            }).join('') : '<p class="ban-vide">Aucune commande pour l\'instant.</p>') +
            '<div class="ban-realise ban-budget"><span>Budget alloué</span>' + (ed
              ? '<input type="number" min="0" step="1" class="ban-budget-in" data-budget="' + id + '" value="' + (c.budget == null ? '' : esc(c.budget)) + '" placeholder="—" aria-label="Budget alloué au rachat des ressources (' + esc(nom) + ')" title="Budget alloué au rachat des ressources (à titre indicatif, fixé en RP)">'
              : '<b>' + (c.budget == null ? '—' : esc(septims(c.budget))) + '</b>') + '</div>' +
          '</div>' +
          '<footer class="ban-pied">' + (pret ? '<small>✓ Commande prête</small>' : '') + (c.montant ? septims(c.montant) : '— Septims') + '</footer>' +
        '</article><div class="ban-bas">' +
        (ed && lignes.length && c.montant > 0 ? '<button class="ban-valider' + (pret ? ' pret' : '') + '" data-act="validerCmp" data-id="' + id + '"' + (pret ? '' : ' disabled title="Stock insuffisant : complétez nos stocks pour valider"') + '><span class="ban-sceau">' + (pret ? '✓' : '🔒') + '</span> ' + (pret ? 'Commande validée' : 'Stock insuffisant') + '</button>' : '') +
        (c.derniere ? '<small class="ban-derniere" title="Par ' + esc(c.derniere.par) + '">Dernière livraison : ' + esc(septims(c.derniere.montant)) + '<br>' + esc(String(c.derniere.le || '').split(' ')[0]) + ' · ' + esc(c.derniere.par) + '</small>' : '') +
        '</div></div>';
    }).join('');
    $('page').innerHTML = entete('Compagnie Orientale', '', ed && niv('stocks') >= 2 ? '<button class="btn or" data-act="achatCmp">🛒 Acheter les ressources</button>' : '') +
      '<div class="bannieres">' + cartes + '</div>' + blocFrappe(ed);
  };
  /** Ressources qui manquent pour compléter les commandes en cours (hors frappe de monnaie) : besoin total, stock, manque. */
  function besoinsCompagnie() {
    const b = {};
    COMPAGNIES.forEach(([id, nom]) => commande(id).lignes.forEach(l => { if (!l.produit) return; const x = b[l.produit] || (b[l.produit] = { id: l.produit, besoin: 0, pour: [] }); x.besoin += l.quantite; x.pour.push(nom); }));
    return Object.values(b).map(x => { const e = produitStock(x.id); return Object.assign(x, { e, stock: e ? e.quantite : 0, manque: Math.max(0, x.besoin - (e ? e.quantite : 0)) }); })
      .filter(x => x.e).sort((a, b) => (b.manque > 0) - (a.manque > 0) || a.e.nom.localeCompare(b.e.nom, 'fr'));
  }
  /** Acheter les ressources des commandes : on choisit les produits et les quantités, le prix vient du prix de rachat de nos stocks. */
  function acheterRessources() {
    const l = besoinsCompagnie();
    if (!l.length) return toast('Aucune commande en cours : rien à acheter.');
    fenetre({ titre: '🛒 Acheter les ressources de la Compagnie', large: true, html:
      '<p class="aide">Les produits demandés par les commandes en cours. La quantité proposée est ce qui manque pour toutes les compléter. Le prix à l\'unité est le prix de rachat de « Nos stocks » : il ne se change pas ici. Les stocks montent et le coffre paie.</p>' +
      entree('ar-tiers', 'Acheté auprès de', '', 'maxlength="80" placeholder="Nom du marchand, du fournisseur… (facultatif)"') +
      '<div class="tableau-b"><table class="t"><thead><tr><th></th><th>Produit</th><th class="num">Il faut</th><th class="num">En stock</th><th class="num">Manque</th><th class="num">Acheter</th><th class="num">Prix unit.</th><th class="num">Total</th></tr></thead><tbody>' +
      l.map(x => { const p = num(x.e.rachat), on = x.manque > 0 && p > 0;
        return '<tr data-id="' + esc(x.id) + '" data-p="' + p + '"><td><input type="checkbox" class="ar-c"' + (on ? ' checked' : '') + (p ? '' : ' disabled') + ' aria-label="Acheter ' + esc(x.e.nom) + '"></td>' +
          '<td><b>' + esc(x.e.nom) + '</b><br><small class="meta">' + esc(x.pour.join(', ')) + '</small></td><td class="num">' + x.besoin.toLocaleString('fr-FR') + '</td><td class="num">' + x.stock.toLocaleString('fr-FR') + '</td>' +
          '<td class="num">' + (x.manque ? '<b class="negatif">' + x.manque.toLocaleString('fr-FR') + '</b>' : '<span class="etat ok">✓</span>') + '</td>' +
          '<td class="num"><input type="number" class="ar-q mini" min="1" step="1" value="' + (x.manque || 1) + '"' + (p ? '' : ' disabled') + ' style="width:90px" aria-label="Quantité à acheter"></td>' +
          '<td class="num">' + (p ? esc(fmtS(p)) : '<span class="negatif" title="Renseignez le prix de rachat dans Nos stocks">non fixé</span>') + '</td><td class="num ar-t"></td></tr>'; }).join('') +
      '</tbody></table></div><p class="ec-total">Total : <b id="ar-tot"></b> <small id="ar-coffre"></small></p>',
      ouvert: () => {
        const calc = () => { let t = 0, n = 0;
          document.querySelectorAll('#mg-corps tr[data-id]').forEach(tr => { const c = tr.querySelector('.ar-c'), q = Math.max(0, Math.floor(num(tr.querySelector('.ar-q').value))), p = num(tr.dataset.p), v = c.checked ? q * p : 0;
            tr.querySelector('.ar-t').textContent = c.checked ? fmtS(v) : ''; tr.classList.toggle('ignore', !c.checked); if (c.checked && q) { t += v; n++; } });
          $('ar-tot').textContent = n ? fmtS(t) + ' pour ' + n + ' produit(s)' : 'rien de coché';
          const solde = (S.d.tresor || []).reduce((s, x) => s + signe(x), 0);
          $('ar-coffre').textContent = n && S.d.tresor ? (t > solde ? '— le coffre ne contient que ' + fmtS(solde) : '(coffre après achat : ' + fmtS(solde - t) + ')') : '';
          return n; };
        $('mg-corps').addEventListener('input', calc); $('mg-corps').addEventListener('change', calc); calc();
      },
      boutons: [{ t: 'Annuler' }, { t: 'Acheter', cls: 'or', f: async () => {
        const lignes = [...document.querySelectorAll('#mg-corps tr[data-id]')].filter(tr => tr.querySelector('.ar-c').checked).map(tr => ({ id: tr.dataset.id, quantite: Math.floor(num(tr.querySelector('.ar-q').value)), prix: num(tr.dataset.p) })).filter(x => x.quantite > 0);
        if (!lignes.length) throw new Error('Cochez au moins un produit avec une quantité.');
        maj(await api('echangeStocks', { sens: 'achat', tiers: val('ar-tiers'), lignes, prixStock: true }));
        toast('Ressources achetées : ' + lignes.length + ' produit(s). Nos stocks sont à jour.'); } }] });
  }
  /** Frappe de monnaie : un échange par lots (ex. 10 lingots d'or + 5 lingots d'argent → 500 septimes), plafonné par contrat.
   *  Le nombre de lots livrables est limité par nos stocks et par le plafond du contrat. */
  function lotsFrappe() {
    const c = commande('frappe'), lignes = c.lignes.map(l => ({ l, e: produitStock(l.produit) }));
    const stock = lignes.length ? Math.min(...lignes.map(x => x.e ? Math.floor(x.e.quantite / x.l.quantite) : 0)) : 0;
    const plafond = c.plafond > 0 && c.montant > 0 ? Math.floor(c.plafond / c.montant) : Infinity;
    return { c, lignes, stock, plafond, max: Math.max(0, Math.min(stock, plafond)) };
  }
  function blocFrappe(ed) {
    const { c, lignes, stock, plafond, max } = lotsFrappe(), fois = max;
    const raison = !lignes.length ? '' : !stock ? 'Stocks insuffisants pour un lot' : 'Au plus <b>' + max + ' lot' + (max > 1 ? 's' : '') + '</b> (' + esc(septims(max * c.montant)) + ')<br>limité par ' + (stock <= plafond ? 'nos stocks' : 'le plafond du contrat');
    const piece = '<svg class="fr-piece" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#c9962b" stroke="#7a5512" stroke-width="3"/><circle cx="32" cy="32" r="22" fill="none" stroke="#f3d27a" stroke-width="1.6" stroke-dasharray="2 3"/><path d="M22 40 32 18 42 40M26 32h12" fill="none" stroke="#5e3f0c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<section class="frappe"><div class="fr-tete"><h2>⚒️ Frappe de monnaie</h2>' + (ed ? '<button class="btn petit" data-act="compagnie" data-id="frappe">✎ Modifier le barème</button>' : '') + '</div>' +
      '<div class="fr-carte">' + piece +
        '<div class="fr-donne"><small>On fournit, par lot</small>' + (lignes.length ? lignes.map(({ l, e }) => {
          const a = e ? e.quantite : 0;
          return '<div class="fr-ligne"><b>' + esc(e ? e.nom : 'Produit retiré des stocks') + '</b><span class="ban-q ' + (a >= l.quantite ? 'ok' : 'manque') + '">' + l.quantite.toLocaleString('fr-FR') + '</span><small>' + a.toLocaleString('fr-FR') + ' en stock</small></div>';
        }).join('') : '<p class="ban-vide">Aucune ressource définie : cliquez sur « Modifier le barème ».</p>') + '</div>' +
        '<div class="fr-fleche" aria-hidden="true">➜</div>' +
        '<div class="fr-recoit"><small>On reçoit, par lot</small><b>' + (c.montant ? esc(septims(c.montant)) : '— Septims') + '</b>' +
          (c.plafond ? '<small class="fr-plafond">Plafond du contrat : ' + esc(septims(c.plafond)) + (c.montant ? ' (' + plafond + ' lots)' : '') + '</small>' : '') +
          (lignes.length ? '<small class="' + (fois ? 'ok' : 'manque') + '">' + raison + '</small>' : '') + '</div>' +
        '<div class="fr-act">' + (ed && lignes.length && c.montant > 0 ? '<button class="ban-valider' + (fois ? ' pret' : '') + '" data-act="validerCmp" data-id="frappe"' + (fois ? '' : ' disabled title="Stock insuffisant : complétez nos stocks pour frapper"') + '><span class="ban-sceau">' + (fois ? '⚒' : '🔒') + '</span> ' + (fois ? 'Livrer des lots' : 'Stock insuffisant') + '</button>' : '') +
          (c.derniere ? '<small class="ban-derniere">Dernière livraison : ' + esc(septims(c.derniere.montant)) + ' (' + (c.derniere.fois || 1) + ' lot' + ((c.derniere.fois || 1) > 1 ? 's' : '') + ')' + '<br>' + esc(String(c.derniere.le || '').split(' ')[0]) + ' · ' + esc(c.derniere.par) + '</small>' : '') + '</div>' +
      '</div>' + blocFonte(c, lignes, plafond) + '</section>';
  }
  /** Ce qu'il faut fondre pour les lingots qui manquent (recette du barème : X minerais + Y charbons par lingot). */
  function blocFonte(c, lignes, plafond) {
    const avecRecette = lignes.filter(x => x.l.minerai || x.l.charbon);
    if (!avecRecette.length) return '';
    const lots = plafond < Infinity && plafond > 0 ? plafond : 1, besoin = {}, nf = n => n.toLocaleString('fr-FR');
    const ajout = (id, n) => { besoin[id] = (besoin[id] || 0) + n; };
    const details = avecRecette.map(({ l, e }) => {
      const a = e ? e.quantite : 0, manque = Math.max(0, l.quantite * lots - a), mi = l.minerai && produitStock(l.minerai), ch = l.charbon && produitStock(l.charbon);
      if (mi) ajout(mi.id, manque * l.parMinerai);
      if (ch) ajout(ch.id, manque * l.parCharbon);
      return '<li><b>' + esc(e ? e.nom : '?') + '</b> : ' + (manque ? 'il en manque <b>' + nf(manque) + '</b> → ' + [mi ? nf(manque * l.parMinerai) + ' × ' + esc(mi.nom) : '', ch ? nf(manque * l.parCharbon) + ' × ' + esc(ch.nom) : ''].filter(Boolean).join(' + ') : '<span class="ok">assez de lingots en stock</span>') +
        ' <small>(1 lingot = ' + [mi ? l.parMinerai + ' ' + esc(mi.nom) : '', ch ? l.parCharbon + ' ' + esc(ch.nom) : ''].filter(Boolean).join(' + ') + ')</small></li>';
    }).join('');
    const total = Object.keys(besoin).filter(id => besoin[id] > 0).map(id => {
      const p = produitStock(id), a = p ? p.quantite : 0, m = Math.max(0, besoin[id] - a);
      return '<div class="fo-res ' + (m ? 'manque' : 'ok') + '"><b>' + nf(besoin[id]) + '</b><span>' + esc(p ? p.nom : '?') + '</span><small>' + nf(a) + ' en stock · ' + (m ? 'il en manque <b>' + nf(m) + '</b>' : 'suffisant ✓') + '</small></div>';
    }).join('');
    return '<div class="fr-fonte"><h3>🔥 À fondre ' + (lots > 1 ? 'pour les ' + lots + ' lots du contrat' : 'pour un lot') + '</h3><ul>' + details + '</ul>' + (total ? '<div class="fo-total">' + total + '</div>' : '') + '</div>';
  }
  /* ---------- Transformation de produits ---------- */
  const nomStock = id => { const e = produitStock(id); return e ? e.nom : 'Produit retiré'; };
  const texteRecette = r => r.entrees.map(x => x.quantite + ' ' + esc(nomStock(x.produit))).join(' + ') + ' → ' + r.sorties.map(x => x.quantite + ' ' + esc(nomStock(x.produit))).join(' + ');
  /** Combien de fois la recette peut être faite avec nos stocks. */
  const maxRecette = r => r.entrees.length ? Math.min(...r.entrees.map(x => { const e = produitStock(x.produit); return e ? Math.floor(e.quantite / x.quantite) : 0; })) : 0;
  function ouvrirTransformation(garde) {
    const R = S.d.recettes || [], fois = garde || {};
    fenetre({ titre: '⚗ Transformation de produit', large: true, html:
      '<p class="aide">Choisissez combien de fois faire chaque recette. Les ingrédients sortent de nos stocks, les produits obtenus y entrent.</p>' +
      (R.length ? '<div class="tableau-b"><table class="t tr-recettes"><thead><tr><th>Recette</th><th class="num">Possible</th><th class="num">Fois</th><th></th></tr></thead><tbody>' + R.map(r =>
        '<tr data-r="' + esc(r.id) + '"><td><b>' + esc(r.nom) + '</b><br><small>' + texteRecette(r) + '</small></td><td class="num"><small>' + maxRecette(r).toLocaleString('fr-FR') + '</small></td>' +
        '<td class="num"><input class="tr-n" type="number" min="0" step="1" value="' + esc(fois[r.id] || '') + '" placeholder="0" aria-label="Nombre de fois : ' + esc(r.nom) + '"></td>' +
        '<td class="act"><button class="btn petit" type="button" data-tr-modif="' + esc(r.id) + '">Modifier</button></td></tr>').join('') + '</tbody></table></div>'
        : '<p class="aide">Aucune recette pour l\'instant.</p>') +
      '<button class="btn" type="button" id="tr-nouv">+ Nouvelle recette</button>' +
      '<div id="tr-bilan" class="tr-bilan"></div>',
      ouvert: () => {
        const lire = () => { const f = {}; document.querySelectorAll('#mg-corps tr[data-r]').forEach(tr => { const n = Math.floor(num(tr.querySelector('.tr-n').value)); if (n > 0) f[tr.dataset.r] = n; }); return f; };
        const calc = () => {
          if (!$('tr-bilan')) return;   // la fenêtre a changé (recette ouverte)
          const f = lire(), use = {}, gain = {};
          R.forEach(r => { const n = f[r.id]; if (!n) return; r.entrees.forEach(x => { use[x.produit] = (use[x.produit] || 0) + x.quantite * n; }); r.sorties.forEach(x => { gain[x.produit] = (gain[x.produit] || 0) + x.quantite * n; }); });
          const ok = Object.keys(use).every(id => (produitStock(id) || { quantite: 0 }).quantite >= use[id]);
          $('tr-bilan').innerHTML = !Object.keys(use).length ? '' :
            '<div class="tr-col"><h4>Sort des stocks</h4>' + Object.keys(use).map(id => { const a = (produitStock(id) || { quantite: 0 }).quantite; return '<div class="' + (a >= use[id] ? '' : 'manque') + '"><b>−' + use[id].toLocaleString('fr-FR') + '</b> ' + esc(nomStock(id)) + ' <small>(' + a.toLocaleString('fr-FR') + ' en stock' + (a >= use[id] ? '' : ', il en manque ' + (use[id] - a).toLocaleString('fr-FR')) + ')</small></div>'; }).join('') + '</div>' +
            '<div class="tr-col"><h4>Entre dans les stocks</h4>' + Object.keys(gain).map(id => '<div class="gain"><b>+' + gain[id].toLocaleString('fr-FR') + '</b> ' + esc(nomStock(id)) + '</div>').join('') + '</div>';
          const b = [...document.querySelectorAll('#mg-boutons button')].pop(); if (b) b.disabled = !Object.keys(use).length || !ok;
        };
        $('mg-corps').addEventListener('input', calc); calc();
        $('tr-nouv').onclick = () => ouvrirRecette(null, lire());
        document.querySelectorAll('[data-tr-modif]').forEach(b => { b.onclick = () => ouvrirRecette(b.dataset.trModif, lire()); });
      },
      boutons: [{ t: 'Fermer' }, { t: '⚗ Transformer', cls: 'or', f: async () => {
        const lignes = [...document.querySelectorAll('#mg-corps tr[data-r]')].map(tr => ({ recette: tr.dataset.r, fois: Math.floor(num(tr.querySelector('.tr-n').value)) })).filter(l => l.fois > 0);
        if (!lignes.length) throw new Error('Indiquez combien de fois faire au moins une recette.');
        maj(await api('transformer', { lignes }));
        toast('Transformation faite : ' + lignes.map(l => l.fois + ' × ' + (R.find(r => r.id === l.recette) || {}).nom).join(', ') + '. Nos stocks sont à jour.'); } }] });
  }
  function ouvrirRecette(id, garde) {
    const r = id ? (S.d.recettes || []).find(x => x.id === id) : null;
    const prods = (S.d.equipements || []).slice().sort((a, b) => familleDe(a).localeCompare(familleDe(b), 'fr') || a.nom.localeCompare(b.nom, 'fr'));
    const opt = v => '<option value="">— Choisir —</option>' + famillesStock().filter(f => prods.some(e => familleDe(e) === f)).map(f => '<optgroup label="' + esc(f) + '">' + prods.filter(e => familleDe(e) === f).map(e => '<option value="' + esc(e.id) + '"' + (v === e.id ? ' selected' : '') + '>' + esc(e.nom) + '</option>').join('') + '</optgroup>').join('');
    const ligne = (cls, l) => '<div class="rec-ligne ' + cls + '"><input class="rec-q" type="number" min="1" step="1" value="' + esc(l ? l.quantite : 1) + '" aria-label="Quantité"><select class="rec-p" aria-label="Produit">' + opt(l && l.produit) + '</select><button class="btn petit danger rec-x" type="button" aria-label="Retirer">✕</button></div>';
    const retour = () => setTimeout(() => ouvrirTransformation(garde), 30);
    fenetre({ titre: r ? 'Modifier la recette' : 'Nouvelle recette', large: true, html:
      entree('rec-nom', 'Nom (facultatif : sinon le nom du produit obtenu)', r ? r.nom : '', 'maxlength="80" placeholder="Ex. Lingot d\'or"') +
      '<h4>On transforme</h4><div id="rec-e">' + (r ? r.entrees : [null]).map(l => ligne('e', l)).join('') + '</div><button class="btn petit" type="button" id="rec-e-plus">+ Ingrédient</button>' +
      '<h4 style="margin-top:14px">On obtient</h4><div id="rec-s">' + (r ? r.sorties : [null]).map(l => ligne('s', l)).join('') + '</div><button class="btn petit" type="button" id="rec-s-plus">+ Produit obtenu</button>' +
      '<p class="aide" style="margin-top:12px">Les produits doivent exister dans Nos stocks (« + Ajouter un produit » pour en créer un).</p>',
      ouvert: () => {
        $('rec-e-plus').onclick = () => $('rec-e').insertAdjacentHTML('beforeend', ligne('e', null));
        $('rec-s-plus').onclick = () => $('rec-s').insertAdjacentHTML('beforeend', ligne('s', null));
        $('mg-corps').addEventListener('click', ev => { const x = ev.target.closest('.rec-x'); if (x) x.closest('.rec-ligne').remove(); });
      },
      boutons: [{ t: 'Retour', f: async () => { retour(); } }].concat(r ? [{ t: 'Supprimer', cls: 'danger', f: async () => {
        if (!confirm('Supprimer la recette « ' + r.nom + ' » ?')) return false;
        maj(await api('supprimerRecette', { id: r.id })); toast('Recette supprimée.'); retour(); } }] : [], [{ t: 'Enregistrer', cls: 'or', f: async () => {
        const lire = c => [...document.querySelectorAll('#rec-' + c + ' .rec-ligne')].map(d => ({ produit: d.querySelector('.rec-p').value, quantite: d.querySelector('.rec-q').value })).filter(l => l.produit);
        maj(await api('enregistrerRecette', { id: r ? r.id : '', nom: val('rec-nom'), entrees: lire('e'), sorties: lire('s') }));
        toast('Recette enregistrée.'); retour(); } }]) });
  }
  function validerFrappe() {
    const { c, lignes, stock, plafond, max } = lotsFrappe();
    if (!(max >= 1)) return toast('Stock insuffisant pour un lot.', true);
    const lire = () => Math.floor(num($('fr-n').value));
    const maj_ = () => {
      const n = lire(), ok = n >= 1 && n <= max;
      $('fr-err').textContent = n > max ? 'Impossible : au plus ' + max + ' lot' + (max > 1 ? 's' : '') + ' (' + (stock <= plafond ? 'nos stocks ne permettent pas plus' : 'plafond du contrat') + ').' : n < 1 ? 'Indiquez au moins 1 lot.' : '';
      const k = ok ? n : 0;
      $('fr-tot').textContent = septims(c.montant * k);
      $('fr-det').innerHTML = lignes.map(({ l, e }) => '<li>' + esc(e.nom) + ' : <b>' + (l.quantite * k).toLocaleString('fr-FR') + '</b> <small>(' + e.quantite.toLocaleString('fr-FR') + ' en stock)</small></li>').join('');
      const b = [...document.querySelectorAll('#mg-boutons button')].pop(); if (b) b.disabled = !ok;
    };
    fenetre({ titre: '⚒️ Livrer des lots — frappe de monnaie', html:
      '<p class="fr-max">Maximum possible : <b>' + max + ' lot' + (max > 1 ? 's' : '') + '</b> <small>(' + stock + ' avec nos stocks' + (plafond < Infinity ? ', ' + plafond + ' avec le plafond de ' + esc(septims(c.plafond)) : '') + ')</small></p>' +
      entree('fr-n', 'Nombre de lots à livrer', max, 'type="number" min="1" max="' + max + '" step="1"') +
      '<p class="erreur" id="fr-err" role="alert"></p>' +
      '<p>Sortent de nos stocks :</p><ul class="cv-liste" id="fr-det"></ul>' +
      '<p><b id="fr-tot"></b> entreront au coffre (catégorie « Frappe de monnaie »). Le contrat est ensuite remis à zéro pour la livraison suivante.</p>',
      ouvert: () => { $('fr-n').addEventListener('input', maj_); maj_(); $('fr-n').select(); },
      boutons: [{ t: 'Annuler' }, { t: '⚒ Valider la livraison', cls: 'or', f: async () => {
        const n = lire();
        if (!(n >= 1 && n <= max)) { maj_(); return false; }
        const detail = lignes.map(({ l, e }) => (l.quantite * n).toLocaleString('fr-FR') + ' × ' + e.nom).join(' et ');
        maj(await api('validerCompagnie', { id: 'frappe', fois: n }));
        setTimeout(() => fenetre({ titre: '✓ Livraison enregistrée', html:
          '<p><b>' + n + ' lot' + (n > 1 ? 's' : '') + '</b> livré' + (n > 1 ? 's' : '') + ' : ' + esc(detail) + ' sont sortis de nos stocks.</p>' +
          '<p><b>' + esc(septims(c.montant * n)) + '</b> ont été ajoutés au coffre.</p><p class="aide">Le contrat est remis à zéro, prêt pour la livraison suivante.</p>',
          boutons: [{ t: 'Fermer', cls: 'or' }] }), 50);
      } }] });
  }

  function validerCommande(id) {
    if (id === 'frappe') return validerFrappe();
    const c = commande(id), nom = (COMPAGNIES.find(x => x[0] === id) || [])[1];
    const lignes = c.lignes.map(l => ({ l, e: produitStock(l.produit) }));
    const pret = lignes.length > 0 && lignes.every(x => x.e && x.e.quantite >= x.l.quantite);
    if (!pret) return toast('Stock insuffisant : la commande ne peut pas encore être validée.');
    fenetre({ titre: 'Valider la commande — ' + nom, html:
      '<p><b>' + esc(septims(c.montant)) + '</b> seront inscrits au coffre (trésor, catégorie « Compagnie Orientale »). La carte sera ensuite remise à vide pour une nouvelle commande.</p>' +
      '<ul class="cv-liste">' + lignes.map(({ l, e }) => '<li>' + esc(e ? e.nom : 'Produit retiré des stocks') + ' : <b>' + l.quantite + '</b> <small>(' + (e ? e.quantite : 0) + ' en stock)</small></li>').join('') + '</ul>' +
      '<p class="aide">Ces quantités seront retirées de nos stocks.</p>',
      boutons: [{ t: 'Annuler' }, { t: '✓ Valider et encaisser', cls: 'or', f: async () => {
        maj(await api('validerCompagnie', { id })); toast(septims(c.montant) + ' inscrits au coffre.');
      } }] });
  }
  function ouvrirCompagnie(id) {
    const c = commande(id), fr = id === 'frappe', nom = fr ? '⚒️ Frappe de monnaie — barème' : (COMPAGNIES.find(x => x[0] === id) || [])[1];
    const prods = (S.d.equipements || []).slice().sort((a, b) => familleDe(a).localeCompare(familleDe(b), 'fr') || a.nom.localeCompare(b.nom, 'fr'));
    const ligne = (l) => '<div class="rang cmp-ligne">' + champ('', 'Produit (nos stocks)', '<select class="cmp-p"><option value="">— Choisir —</option>' +
        famillesStock().filter(f => prods.some(e => familleDe(e) === f)).map(f => '<optgroup label="' + esc(f) + '">' + prods.filter(e => familleDe(e) === f).map(e => '<option value="' + esc(e.id) + '"' + (l && l.produit === e.id ? ' selected' : '') + '>' + esc(e.nom) + ' (' + e.quantite + ' en stock)</option>').join('') + '</optgroup>').join('') + '</select>') +
      champ('', fr ? 'Quantité par lot' : 'Quantité demandée', '<input class="cmp-q" type="number" min="1" step="1" value="' + esc(l ? l.quantite : 1) + '">') +
      (fr ? (() => { const opt = v => '<option value="">— aucun —</option>' + prods.map(e => '<option value="' + esc(e.id) + '"' + (v === e.id ? ' selected' : '') + '>' + esc(e.nom) + '</option>').join('');
        return '<div class="cmp-fonte"><small>Fonte d\'une unité :</small><input class="cmp-pm" type="number" min="1" step="1" value="' + esc(l && l.parMinerai || 6) + '" aria-label="Minerai par lingot"><select class="cmp-mi" aria-label="Minerai">' + opt(l && l.minerai) + '</select>' +
          '<span>+</span><input class="cmp-pc" type="number" min="1" step="1" value="' + esc(l && l.parCharbon || 6) + '" aria-label="Charbon par lingot"><select class="cmp-ch" aria-label="Charbon">' + opt(l && l.charbon) + '</select></div>'; })() : '') + '<button class="btn petit danger cmp-suppr" type="button" title="Retirer ce produit" aria-label="Retirer ce produit">✕</button></div>';
    fenetre({ titre: nom, large: true, html:
      (prods.length ? '' : '<p class="aide">Les stocks sont vides : ajoutez d\'abord les produits dans « Nos stocks ».</p>') +
      '<div id="cmp-lignes">' + c.lignes.map(ligne).join('') + '</div>' +
      '<button class="btn" type="button" id="cmp-ajout"' + (prods.length ? '' : ' disabled') + '>+ Ajouter un produit</button>' +
      '<div class="rang" style="margin-top:14px">' + (fr ? '<p class="aide">Un lot : ces ressources sortent de nos stocks, ce montant entre au coffre. Le plafond limite ce qu\'un contrat peut rapporter (ex. 20 000 septimes). Le barème reste en place d\'une livraison à l\'autre.</p>' : '') + (fr ? '' : entree('cmp-r', 'Contrat réservé à (facultatif)', c.reserve || '', 'list="cmp-r-liste" maxlength="80" placeholder="Nom de l\'entreprise" autocomplete="off"') +
        '<datalist id="cmp-r-liste">' + (S.d.etablissements || []).filter(e => e.actif === '1').map(e => e.nom).sort((a, b) => a.localeCompare(b, 'fr')).map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>') +
        entree('cmp-m', fr ? 'Septimes reçus par lot' : 'Montant accordé si la commande est complétée (septimes)', c.montant || 0, 'type="number" min="0" step="1"') + (fr ? entree('cmp-pl', 'Plafond du contrat (septimes, vide = sans plafond)', c.plafond == null ? '' : c.plafond, 'type="number" min="0" step="1"') : entree('cmp-b', 'Budget alloué au rachat (septimes, indicatif)', c.budget == null ? '' : c.budget, 'type="number" min="0" step="1"')) + '</div>',
      ouvert: () => {
        $('cmp-ajout').onclick = () => { $('cmp-lignes').insertAdjacentHTML('beforeend', ligne(null)); };
        $('cmp-lignes').onclick = ev => { const x = ev.target.closest('.cmp-suppr'); if (x) x.closest('.cmp-ligne').remove(); };
        if (!c.lignes.length && prods.length) $('cmp-ajout').click();
      },
      boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'or', f: async () => {
        const lignes = [...document.querySelectorAll('#cmp-lignes .cmp-ligne')].map(r => {
          const o = { produit: r.querySelector('.cmp-p').value, quantite: r.querySelector('.cmp-q').value }, mi = r.querySelector('.cmp-mi'), ch = r.querySelector('.cmp-ch');
          if (mi && mi.value) { o.minerai = mi.value; o.parMinerai = r.querySelector('.cmp-pm').value; }
          if (ch && ch.value) { o.charbon = ch.value; o.parCharbon = r.querySelector('.cmp-pc').value; }
          return o; }).filter(l => l.produit);
        maj(await api('enregistrerCompagnie', { id, lignes, montant: val('cmp-m'), realise_par: c.realise_par || '', budget: fr ? undefined : val('cmp-b'), reserve: fr ? undefined : val('cmp-r'), plafond: fr ? val('cmp-pl') : undefined })); toast(fr ? 'Barème de frappe enregistré.' : 'Commande enregistrée.');
      } }] });
  }

  RENDUS.bilan = () => {
    if (S.f.bvue === 'rapport') return rendreRapport();
    const nb = Number(S.f.bper || 12), B = donneesBilan(nb), ws = B.ws;
    const tE = ws.reduce((t, s) => t + B.parSem[s].entree, 0), tS = ws.reduce((t, s) => t + B.parSem[s].sortie, 0);
    const pv = prevision(), pE = pv.entrees.reduce((t, x) => t + x[1], 0), pS = pv.sorties.reduce((t, x) => t + x[1], 0);
    const rets = classementRetards(), totR = rets.reduce((t, r) => t + r.montant, 0);
    const catsE = Object.keys(B.cats).filter(k => k.startsWith('entree|')).sort((a, b) => B.cats[b] - B.cats[a]), catsS = Object.keys(B.cats).filter(k => k.startsWith('sortie|')).sort((a, b) => B.cats[b] - B.cats[a]);
    const ligneCat = (k, tot) => '<tr><td>' + esc(k.split('|')[1]) + '</td><td class="num">' + esc(fmtS(B.cats[k])) + '</td><td class="num"><span class="barre-p"><i style="width:' + (tot ? Math.round(B.cats[k] / tot * 100) : 0) + '%"></i></span> ' + (tot ? Math.round(B.cats[k] / tot * 100) : 0) + ' %</td></tr>';
    $('page').innerHTML = ongletsBilan() + entete('Bilan', 'Les finances de la Châtellerie d\'un coup d\'œil : l\'évolution du trésor, d\'où vient l\'argent et où il part, ce qui est attendu la semaine prochaine et les plus gros retards.',
      '<select class="mini" data-f="bper" aria-label="Période">' + [[4, '4 dernières semaines'], [8, '8 dernières semaines'], [12, '12 dernières semaines'], [26, '6 derniers mois'], [52, '12 derniers mois']].map(o => '<option value="' + o[0] + '"' + (nb === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
      '<button class="btn" data-act="exportTresor">⬇ Trésor en PDF</button>') +
      '<div class="chiffres"><div class="chiffre"><b>' + esc(fmtS(B.soldes[ws[ws.length - 1]])) + '</b><small>solde actuel du trésor</small></div><div class="chiffre"><b>' + esc(fmtS(tE)) + '</b><small>entrées sur la période</small></div><div class="chiffre"><b>' + esc(fmtS(tS)) + '</b><small>sorties sur la période</small></div>' +
      '<div class="chiffre' + (tE - tS < 0 ? ' alerte' : '') + '"><b>' + (tE - tS >= 0 ? '+ ' : '') + esc(fmtS(tE - tS)) + '</b><small>bilan de la période</small></div></div>' +
      '<section class="carte graphe-c"><div class="tete"><h3>Entrées et sorties par semaine</h3><div class="legende"><span><i style="background:' + COUL.entree + '"></i>Entrées</span><span><i style="background:' + COUL.sortie + '"></i>Sorties</span></div></div><div class="graphe-z" id="gr-barres">' + grapheBarres(ws, B.parSem) + '<div class="infobulle" hidden></div></div></section>' +
      '<section class="carte graphe-c"><div class="tete"><h3>Solde du trésor</h3><small class="aide" style="margin:0">en fin de semaine</small></div><div class="graphe-z" id="gr-solde">' + grapheSolde(ws, B.soldes) + '<div class="infobulle" hidden></div></div>' +
        '<details><summary>Voir les chiffres semaine par semaine</summary>' + tableau([['Semaine'], ['Entrées', 'num'], ['Sorties', 'num'], ['Bilan', 'num'], ['Solde', 'num']], ws.slice().reverse().map(s => '<tr><td>' + esc(fmtSem(s)) + '</td><td class="num">' + esc(fmtS(B.parSem[s].entree)) + '</td><td class="num">' + esc(fmtS(B.parSem[s].sortie)) + '</td><td class="num">' + esc(fmtS(B.parSem[s].entree - B.parSem[s].sortie)) + '</td><td class="num">' + esc(fmtS(B.soldes[s])) + '</td></tr>')) + '</details></section>' +
      '<div class="grille deux">' +
      '<section class="carte"><h3>D\'où vient l\'argent</h3>' + (catsE.length ? tableau([['Catégorie'], ['Montant', 'num'], ['Part', 'num']], catsE.map(k => ligneCat(k, tE))) : vide('Aucune entrée sur la période.')) + '</section>' +
      '<section class="carte"><h3>Où part l\'argent</h3>' + (catsS.length ? tableau([['Catégorie'], ['Montant', 'num'], ['Part', 'num']], catsS.map(k => ligneCat(k, tS))) : vide('Aucune sortie sur la période.')) + '</section>' +
      '</div>' +
      '<section class="carte" style="margin-top:14px"><h3>Prévision pour la ' + esc(fmtSem(ajout(semCour(), 7))) + '</h3><div class="grille deux"><div><p><b>Entrées attendues</b></p>' + (pv.entrees.length ? pv.entrees.map(x => '<div class="ligne-p"><span>' + esc(x[0]) + '</span><b>' + esc(fmtS(x[1])) + '</b></div>').join('') : vide('—')) +
        '</div><div><p><b>Sorties prévues</b></p>' + (pv.sorties.length ? pv.sorties.map(x => '<div class="ligne-p"><span>' + esc(x[0]) + '</span><b>' + esc(fmtS(x[1])) + '</b></div>').join('') : vide('—')) + '</div></div>' +
        '<p class="total-p">Bilan attendu : <b class="' + (pE - pS < 0 ? 'etat retard' : 'etat ok') + '">' + (pE - pS >= 0 ? '+ ' : '') + esc(fmtS(pE - pS)) + '</b> <small class="aide">— si tout le monde paie à l\'heure ; les taxes sont une estimation.</small></p></section>' +
      '<section class="carte" style="margin-top:14px"><div class="tete"><h3>Les plus gros retards</h3>' + (rets.length ? '<button class="btn petit" data-act="exportRetards">⬇ PDF</button>' : '') + '</div>' +
        (rets.length ? '<p class="aide">' + rets.length + ' débiteur(s), ' + esc(fmtS(totR)) + ' au total (hors semaines non déclarées, dont le montant est inconnu).</p>' + tableau([['Qui'], ['Quoi'], ['Montant', 'num'], ['', 'act']], rets.slice(0, 15).map(r => '<tr><td><b>' + esc(r.qui) + '</b></td><td>' + esc(r.quoi) + '</td><td class="num">' + (r.montant ? '<span class="etat retard">' + esc(fmtS(r.montant)) + '</span>' : '<small>?</small>') + '</td><td class="act">' + (niv(r.page) ? '<button class="btn petit" data-act="aller" data-p="' + r.page + '">Voir</button>' : '') + '</td></tr>')) : vide('Aucun retard. 👍')) + '</section>';
    // infobulles des graphiques
    const bulle = (zoneId, texte) => {
      const z = $(zoneId), bu = z.querySelector('.infobulle');
      z.querySelectorAll('.cible').forEach(r => {
        r.addEventListener('mouseenter', () => { bu.innerHTML = texte(r.dataset.s); bu.hidden = false; r.classList.add('on'); });
        r.addEventListener('mousemove', ev => { const zr = z.getBoundingClientRect(); bu.style.left = Math.min(zr.width - bu.offsetWidth - 4, Math.max(4, ev.clientX - zr.left + 12)) + 'px'; bu.style.top = Math.max(4, ev.clientY - zr.top - bu.offsetHeight - 10) + 'px'; });
        r.addEventListener('mouseleave', () => { bu.hidden = true; r.classList.remove('on'); });
      });
    };
    bulle('gr-barres', s => '<b>' + esc(fmtSem(s)) + '</b><br><i style="background:' + COUL.entree + '"></i>Entrées : ' + esc(fmtS(B.parSem[s].entree)) + '<br><i style="background:' + COUL.sortie + '"></i>Sorties : ' + esc(fmtS(B.parSem[s].sortie)) + '<br>Bilan : ' + esc(fmtS(B.parSem[s].entree - B.parSem[s].sortie)));
    bulle('gr-solde', s => '<b>' + esc(fmtSem(s)) + '</b><br>Solde : ' + esc(fmtS(B.soldes[s])));
  };
  function exporterTresor() {
    const nb = Number(S.f.bper || 12), debut = ajout(semCour(), -7 * (nb - 1));
    const l = (S.d.tresor || []).filter(t => t.semaine >= debut).sort((a, b) => a.date.localeCompare(b.date));
    telecharger('tresor-faillaise-' + S.d.aujourdhui + '.csv', [['Date', 'Semaine du', 'Sens', 'Catégorie', 'Libellé', 'Montant', 'Enregistré par']].concat(l.map(t => [fmtJ(t.date), fmtJ(t.semaine), t.sens === 'sortie' ? 'Sortie' : 'Entrée', t.categorie, t.libelle, (t.sens === 'sortie' ? -1 : 1) * num(t.montant), t.par])));
    toast(l.length + ' mouvement(s) exporté(s).');
  }
  function exporterRetards() {
    telecharger('retards-faillaise-' + S.d.aujourdhui + '.csv', [['Qui', 'Quoi', 'Montant']].concat(classementRetards().map(r => [r.qui, r.quoi, r.montant])));
  }

  // =====================================================================
  //  Bilan : rapport d'une semaine (imprimable, pour la cour)
  // =====================================================================
  const ongletsBilan = () => '<div class="onglets imp-non"><button class="' + (S.f.bvue === 'rapport' ? '' : 'on') + '" data-act="bvue" data-v="">Vue d\'ensemble</button><button class="' + (S.f.bvue === 'rapport' ? 'on' : '') + '" data-act="bvue" data-v="rapport">Rapport de la semaine</button></div>';
  function rendreRapport() {
    const w = S.sem.brap || semCour(), fin = ajout(w, 6), dans = d => d && d >= w && d <= fin;
    const tr = S.d.tresor || [], signe = x => (x.sens === 'sortie' ? -1 : 1) * num(x.montant);
    const avant = tr.filter(x => x.semaine < w).reduce((t, x) => t + signe(x), 0), sem = tr.filter(x => x.semaine === w);
    const parCat = sens => { const o = {}; sem.filter(x => (x.sens === 'sortie') === (sens === 'sortie')).forEach(x => { o[x.categorie || 'Autre'] = (o[x.categorie || 'Autre'] || 0) + num(x.montant); }); return Object.keys(o).sort((a, b) => o[b] - o[a]).map(k => [k, o[k]]); };
    const E = parCat('entree'), So = parCat('sortie'), tE = E.reduce((t, x) => t + x[1], 0), tS = So.reduce((t, x) => t + x[1], 0);
    const lignesCat = (l, tot) => l.length ? l.map(x => '<div class="ligne-p"><span>' + esc(x[0]) + '</span><b>' + esc(fmtS(x[1])) + '</b></div>').join('') + '<div class="ligne-p total"><span>Total</span><b>' + esc(fmtS(tot)) + '</b></div>' : vide('Rien cette semaine.');
    const pay = type => (S.d.paiements || []).filter(p => p.type === type && p.semaine === w && num(p.montant) > 0);
    const cit = pay('citoyennete'), tax = pay('taxe');
    const nouveauxC = (S.d.citoyens || []).filter(c => dans(c.depuis)), recrues = (S.d.gardes || []).filter(g => dans(g.incorporation));
    const gardesActifs = (S.d.gardes || []).filter(g => g.statut === 'actif').length, absents = (S.d.gardes || []).filter(g => g.statut === 'absent').length;
    const decl = (S.d.declarations || []).filter(d => d.semaine === w);
    const evs = []; for (let i = 0; i < 7; i++) { const d = ajout(w, i); (S.d.agenda || []).filter(e => aLieu(e, d)).forEach(e => evs.push([d, e])); }
    const affaires = (S.d.affaires || []).filter(a => dans(a.date)), detenus = (S.d.detentions || []).filter(x => dans(x.entree));
    const rets = classementRetards(), totR = rets.reduce((t, r) => t + r.montant, 0);
    const bloc = (titre, html) => '<section class="carte rp-bloc"><h3>' + titre + '</h3>' + html + '</section>';
    const kv = (k, v, cl) => '<div class="ligne-p"><span>' + esc(k) + '</span><b' + (cl ? ' class="' + cl + '"' : '') + '>' + v + '</b></div>';
    $('page').innerHTML = ongletsBilan() + entete('Rapport de la semaine', 'Le résumé d\'une semaine pour la cour : le trésor, ce qui a été encaissé, la garde, le planning et les retards. Bouton « Imprimer » pour en faire une feuille ou un PDF.',
      selSemaine('brap') + '<button class="btn" data-act="imprimer">🖨 Imprimer</button>') +
      '<div class="rapport-sem"><p class="rp-titre">' + esc(nomAppli()) + ' — rapport de la ' + esc(fmtSem(w)) + '</p>' +
      '<div class="chiffres"><div class="chiffre"><b>' + esc(fmtS(avant)) + '</b><small>trésor au début</small></div><div class="chiffre"><b>+ ' + esc(fmtS(tE)) + '</b><small>entrées</small></div><div class="chiffre"><b>− ' + esc(fmtS(tS)) + '</b><small>sorties</small></div>' +
        '<div class="chiffre' + (avant + tE - tS < 0 ? ' alerte' : '') + '"><b>' + esc(fmtS(avant + tE - tS)) + '</b><small>trésor à la fin</small></div></div>' +
      '<div class="grille deux">' + bloc('D\'où vient l\'argent', lignesCat(E, tE)) + bloc('Où part l\'argent', lignesCat(So, tS)) + '</div>' +
      '<div class="grille deux">' +
        bloc('Encaissements', kv('Citoyennetés payées', cit.length + ' · ' + esc(fmtS(cit.reduce((t, p) => t + num(p.montant), 0)))) + kv('Taxes d\'entreprises payées', tax.length + ' · ' + esc(fmtS(tax.reduce((t, p) => t + num(p.montant), 0)))) +
          kv('Déclarations reçues', String(decl.length)) + kv('Nouveaux citoyens', String(nouveauxC.length)) + (nouveauxC.length ? '<p class="aide rp-noms">' + esc(nouveauxC.slice(0, 12).map(c => c.nom).join(', ') + (nouveauxC.length > 12 ? '… et ' + (nouveauxC.length - 12) + ' autre(s)' : '')) + '</p>' : '')) +
        bloc('La garde', kv('Gardes en service', String(gardesActifs)) + kv('Absents', String(absents)) + kv('Recrues de la semaine', recrues.length ? esc(recrues.map(g => g.nom).join(', ')) : '0') +
          (S.d.affaires ? kv('Affaires de justice', String(affaires.length)) : '') + (S.d.detentions ? kv('Nouveaux détenus', detenus.length ? esc(detenus.map(x => x.personne).join(', ')) : '0') : '')) +
      '</div>' +
      bloc('Planning de la semaine', evs.length ? evs.map(([d, e]) => '<div class="rp-ev" style="--sc:' + esc(couleurSecteur(secteurEv(e)[0])) + '"><i></i><b>' + esc(JOURS[(dateUTC(d).getUTCDay() + 6) % 7] + ' ' + fmtCourt(d)) + (e.heure ? ' · ' + esc(e.heure) : '') + '</b> ' + esc(e.titre) + ' <small>(' + secteurEv(e)[1] + ')</small></div>').join('') : vide('Aucun événement.')) +
      bloc('Retards à ce jour', rets.length ? '<p>' + rets.length + ' débiteur(s), <b>' + esc(fmtS(totR)) + '</b> au total.</p>' + rets.slice(0, 8).map(r => kv(r.qui, r.montant ? esc(fmtS(r.montant)) : '?', 'etat retard')).join('') + (rets.length > 8 ? '<p class="aide">… et ' + (rets.length - 8) + ' autre(s) : voir « Les plus gros retards » dans la vue d\'ensemble.</p>' : '') : vide('Aucun retard.')) +
      '<p class="aide rp-pied">Rapport établi le ' + esc(fmtJ(S.d.aujourdhui)) + ' par ' + esc(S.d.moi.nom) + '.</p></div>';
  }

  // =====================================================================
  //  Recherche et dossier d'une personne : tout ce que l'appli sait sur un nom
  // =====================================================================
  function annuaire() {
    const A = new Map();
    const ajoute = (nom, quoi) => { nom = String(nom || '').trim(); if (!nom) return; const k = normal(nom); if (!A.has(k)) A.set(k, { nom, quoi: new Set() }); A.get(k).quoi.add(quoi); };
    (S.d.membres || []).forEach(m => ajoute(m.nom, 'Compte'));
    (S.d.gardes || []).forEach(g => ajoute(g.nom, 'Garde'));
    (S.d.citoyens || []).forEach(c => ajoute(c.nom, 'Citoyen'));
    (S.d.clans || []).forEach(k => ajoute(k.chef, 'Chef de clan'));
    (S.d.etablissements || []).forEach(e => { ajoute(e.proprietaire_id ? (citoyen(e.proprietaire_id) || {}).nom : e.proprietaire, 'Propriétaire'); salariesDe(e).forEach(id => ajoute((citoyen(id) || {}).nom, 'Salarié')); });
    (S.d.maisons || []).forEach(h => ajoute(h.occupant, 'Maison'));
    (S.d.affaires || []).forEach(a => ajoute(a.personne, 'Justice'));
    (S.d.detentions || []).forEach(x => ajoute(x.personne, 'Prison'));
    (S.d.avis || []).forEach(x => ajoute(x.personne, 'Recherché'));
    return A;
  }
  function ouvrirRecherche() {
    const A = annuaire();
    const liste = q => { q = normal(q); const l = [...A.values()].filter(p => !q || normal(p.nom).indexOf(q) >= 0).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).slice(0, 40);
      return l.length ? l.map(p => '<button type="button" class="rp-res" data-n="' + esc(p.nom) + '"><b>' + esc(p.nom) + '</b><span>' + [...p.quoi].map(esc).join(' · ') + '</span></button>').join('') : vide('Aucun nom ne correspond.'); };
    fenetre({ titre: 'Rechercher une personne',
      html: '<input id="rp-q" class="recherche" placeholder="Nom d\'un citoyen, d\'un garde, d\'un propriétaire…" autocomplete="off" style="width:100%"><div id="rp-l" class="rp-liste">' + liste('') + '</div>',
      ouvert: () => {
        $('rp-q').addEventListener('input', () => { $('rp-l').innerHTML = liste(val('rp-q')); });
        $('rp-q').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.stopPropagation(); ev.preventDefault(); const p = $('rp-l').querySelector('.rp-res'); if (p) ouvrirDossier(p.dataset.n); } });
        $('rp-l').addEventListener('click', ev => { const p = ev.target.closest('.rp-res'); if (p) ouvrirDossier(p.dataset.n); });
        setTimeout(() => $('rp-q').focus(), 30);
      },
      boutons: [{ t: 'Fermer' }] });
  }
  function ouvrirDossier(nom) {
    const k = normal(nom), meme = x => normal(x) === k;
    const cpt = (S.d.membres || []).find(m => meme(m.nom)), gd = (S.d.gardes || []).find(g => meme(g.nom) || (cpt && g.compte === cpt.id));
    const ct = (S.d.citoyens || []).find(c => meme(c.nom));
    const sect = [], vu = p => niv(p) > 0;
    const kv = (a, b) => b === '' || b == null ? '' : '<div class="ligne-p"><span>' + esc(a) + '</span><b>' + b + '</b></div>';
    const aller = p => vu(p) ? '<button class="btn petit" data-aller="' + p + '">Ouvrir la page</button>' : '';
    const bloc = (titre, html, page) => sect.push('<section class="ds-bloc"><div class="tete"><h4>' + titre + '</h4>' + (page ? aller(page) : '') + '</div>' + html + '</section>');
    if (ct) {
      const e = etatCit(ct), m = montantCit(ct), kl = clanDe(ct);
      bloc('📜 Citoyenneté', kv('Statut', esc(ct.statut === 'noble' ? 'Noble' : 'Roturier') + (ct.actif !== '1' ? ' · <span class="etat neutre">inactif</span>' : '')) + kv('Fonction', esc(ct.fonction || '')) + kv('Ethnie', esc(ct.ethnie || '')) +
        kv('Clan', kl ? esc(kl.nom) + (kl.banneret === '1' ? ' (banneret)' : '') : '') + kv('Citoyenneté', m ? esc(fmtS(m)) + ' / semaine <small>(' + esc(origineMontant(ct)) + ')</small>' : '<span class="etat ok">offerte</span>') +
        kv('Inscrit depuis', ct.depuis ? esc(fmtJ(ct.depuis)) : '') + kv('Payée jusqu\'au', e.jusqu ? esc(fmtJ(e.jusqu)) : '') +
        kv('Retard', e.retard.length ? '<span class="etat retard">' + e.retard.length + ' semaine(s) · ' + esc(fmtS(e.retard.length * m)) + '</span>' : '<span class="etat ok">à jour</span>') + (ct.note ? '<p class="aide">' + esc(ct.note) + '</p>' : ''), 'citoyennete');
    }
    if (gd) {
      const sup = gd.superieur ? (S.d.gardes || []).find(g => g.id === gd.superieur) : null;
      bloc('🛡 Garde', kv('Grade', badge(gd.grade || '—', couleurGarde(gd))) + kv('Bataillon', esc(gd.bataillon || '')) + kv('Fonction', esc(gd.fonction || '')) + kv('État', esc({ actif: 'En service', absent: 'Absent', parti: 'Parti' }[gd.statut] || gd.statut || '')) +
        kv('Supérieur direct', sup ? esc(sup.nom) : '') + kv('Incorporé le', gd.incorporation ? esc(fmtJ(gd.incorporation)) : '') + kv('Solde', num(gd.salaire) ? esc(fmtS(num(gd.salaire))) + ' / semaine' : ''), 'garde');
    }
    if (cpt) bloc('👤 Compte', kv('Grade', badgeGrade(cpt.grade)) + kv('Statut', badgeStatut(cpt.statut)) + kv('Compte', cpt.actif ? 'actif' : '<span class="etat neutre">désactivé</span>'), 'comptes');
    const clansChef = (S.d.clans || []).filter(x => x.actif === '1' && meme(x.chef));
    if (clansChef.length) bloc('⚑ Chef de clan', clansChef.map(x => kv(x.nom, esc(x.lieu || '') + (x.banneret === '1' ? ' · banneret' : ''))).join(''), 'citoyennete');
    const etabs = (S.d.etablissements || []).filter(e => e.actif === '1' && (meme(e.proprietaire_id ? (citoyen(e.proprietaire_id) || {}).nom : e.proprietaire) || (ct && salariesDe(e).indexOf(ct.id) >= 0)));
    const maisons = (S.d.maisons || []).filter(h => h.actif === '1' && meme(h.occupant));
    if (etabs.length || maisons.length) bloc('🏪 Biens et emplois', etabs.map(e => { const r = retardsEtab(e); return kv(e.nom, (meme(e.proprietaire_id ? (citoyen(e.proprietaire_id) || {}).nom : e.proprietaire) ? 'propriétaire' : 'salarié') + ' · ' + (e.categorie === 'thanerie' ? 'thanerie' : 'entreprise') + (r.taxes.length ? ' · <span class="etat retard">' + r.taxes.length + ' taxe(s) en retard</span>' : '')); }).join('') +
      maisons.map(h => kv(h.nom, esc(h.adresse || 'maison') + (num(h.loyer) ? ' · loyer ' + esc(fmtS(num(h.loyer))) : ''))).join(''));
    const prets = cpt && !retiree('armurerie') ? (S.d.prets || []).filter(p => p.membre === cpt.id && !p.retour) : [];
    if (prets.length) bloc('🗡 Équipement prêté', prets.map(p => kv(p.nomEquipement, p.quantite + ' depuis le ' + esc(fmtJ(p.sortie)))).join(''), 'armurerie');
    const aff = (S.d.affaires || []).filter(a => meme(a.personne)), det = (S.d.detentions || []).filter(x => meme(x.personne)), avis = (S.d.avis || []).filter(x => meme(x.personne));
    if (aff.length || det.length || avis.length) bloc('⚖ Justice', aff.map(a => kv('Affaire du ' + fmtJ(a.date), (a.amende ? esc(fmtS(a.amende)) + (impayee(a) ? ' <span class="etat retard">impayée</span>' : ' <span class="etat ok">réglée</span>') : '') + (a.prison ? ' · ' + a.prison + ' j de prison' : ''))).join('') +
      det.map(x => kv('Détention', esc(x.statut === 'detenu' ? 'en cellule depuis le ' + fmtJ(x.entree) : 'du ' + fmtJ(x.entree) + (x.sortie ? ' au ' + fmtJ(x.sortie) : '')))).join('') +
      avis.filter(x => x.statut === 'recherche').map(x => kv('Avis de recherche', '<span class="etat retard">recherché</span>' + (x.prime ? ' · prime ' + esc(fmtS(x.prime)) : ''))).join(''));
    const dettes = classementRetards().filter(r => meme(r.qui) || meme(r.proprio || ''));
    const totD = dettes.reduce((t, r) => t + r.montant, 0);
    const tete = '<div class="ds-tete">' + (ct ? badge(ct.statut === 'noble' ? 'Noble' : 'Citoyen', '#b8862b') : '') + (gd ? badge('Garde · ' + (gd.grade || ''), couleurGarde(gd)) : '') + (cpt ? badgeGrade(cpt.grade) : '') +
      (dettes.length ? '<span class="etat retard">Doit ' + esc(fmtS(totD)) + '</span>' : (ct || etabs.length ? '<span class="etat ok">Aucune dette</span>' : '')) + '</div>';
    if (dettes.length) sect.unshift('<section class="ds-bloc ds-dettes"><h4>⏳ Ce qu\'il doit</h4>' + dettes.map(r => kv(r.qui === nom || meme(r.qui) ? r.quoi : r.qui + ' — ' + r.quoi, r.montant ? '<span class="etat retard">' + esc(fmtS(r.montant)) + '</span>' : '?')).join('') + '</section>');
    fenetre({ titre: nom, large: true,
      html: tete + (sect.length ? sect.join('') : vide('L\'appli ne connaît rien d\'autre sur ce nom.')),
      ouvert: () => { $('mg-corps').onclick = ev => { const b = ev.target.closest('[data-aller]'); if (!b) return; fermer(); S.page = b.dataset.aller; ecrireLocal('chat-page', S.page); dessiner(); window.scrollTo(0, 0); }; },
      boutons: [{ t: '◀ Autre recherche', f: async () => { setTimeout(ouvrirRecherche, 0); } }, { t: 'Fermer' }] });
  }
  document.addEventListener('keydown', ev => { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k' && S.d && S.d.moi && !S.public) { ev.preventDefault(); ouvrirRecherche(); } });

  // =====================================================================
  //  Sauvegardes : téléchargement complet + copies automatiques du lundi
  // =====================================================================
  const enregistrerFichier = (nom, contenu, type) => { const u = URL.createObjectURL(new Blob([contenu], { type })); const a = document.createElement('a'); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const nomSauvegarde = (le, ext) => 'sauvegarde-faillaise-' + String(le || new Date().toISOString()).slice(0, 16).replace(/[T:]/g, '-') + '.' + ext;
  async function versExcel(inst, nom) {
    if (!window.XLSX) await new Promise((ok, ko) => { const el = document.createElement('script'); el.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; el.onload = ok; el.onerror = () => ko(new Error('Impossible de charger l\'outil Excel. Vérifiez la connexion et réessayez.')); document.head.appendChild(el); });
    const X = window.XLSX, cl = X.utils.book_new();
    Object.keys(inst.feuilles).forEach(n => {
      let f = inst.feuilles[n];
      if (n === 'Comptes') { const cache = ['hash', 'sel'].map(h => f[0].indexOf(h)); f = f.map(l => l.filter((_, i) => cache.indexOf(i) < 0)); }   // pas de mots de passe dans la version lisible
      if (n === 'Plans') f = [f[0]];
      X.utils.book_append_sheet(cl, X.utils.aoa_to_sheet(f), n.slice(0, 31));
    });
    X.writeFile(cl, nom);
  }
  async function ouvrirSauvegardes() {
    const taille = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' Ko';
    const dessinerListe = l => l.length ? '<table class="t"><tbody>' + l.map(x => '<tr><td>' + esc(fmtJ(x.le.slice(0, 10))) + ' <small>' + esc(x.le.slice(11, 16)) + ' UTC</small></td><td class="num"><small>' + x.lignes + ' lignes · ' + taille(x.taille) + '</small></td><td class="act"><button class="btn petit" data-sv="' + esc(x.le) + '" data-fmt="json">⬇ .json</button> <button class="btn petit" data-sv="' + esc(x.le) + '" data-fmt="xlsx">⬇ Excel</button></td></tr>').join('') + '</tbody></table>' : vide('Aucune copie automatique pour l\'instant : la première sera faite lundi matin.');
    fenetre({ titre: '💾 Sauvegardes', large: true,
      html: '<p>Télécharge une copie complète de toutes les données de l\'appli.</p>' +
        '<div class="boutons-c"><button class="btn or" id="sv-json">⬇ Tout télécharger (.json)</button><button class="btn" id="sv-xlsx">⬇ Version Excel, pour lire</button><button class="btn" id="sv-ranger">Ranger une copie maintenant</button></div>' +
        '<p class="aide" style="margin-top:10px">Le fichier <b>.json</b> sert à restaurer l\'appli (dans le dossier du projet : <code>npm run api:importer -- fichier.json --remote</code>). Il contient les empreintes des mots de passe : garde-le pour toi. La version Excel n\'en contient pas.</p>' +
        '<h4 style="margin-top:16px">Copies automatiques</h4><p class="aide">Une copie est rangée sur le serveur chaque lundi matin ; les 8 dernières sont gardées.</p><div id="sv-l"><p class="aide">Chargement…</p></div>',
      ouvert: async () => {
        const occupe = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { toast(msg(e), true); } finally { b.disabled = false; } };
        $('sv-json').onclick = ev => occupe(ev.target, async () => { const d = await api('exporterTout'); enregistrerFichier(nomSauvegarde(d.le, 'json'), JSON.stringify(d), 'application/json'); toast('Sauvegarde téléchargée.'); });
        $('sv-xlsx').onclick = ev => occupe(ev.target, async () => { const d = await api('exporterTout'); await versExcel(d, nomSauvegarde(d.le, 'xlsx')); toast('Version Excel téléchargée.'); });
        $('sv-ranger').onclick = ev => occupe(ev.target, async () => { $('sv-l').innerHTML = dessinerListe(await api('sauvegarderMaintenant')); toast('Copie rangée sur le serveur.'); });
        $('sv-l').onclick = ev => { const b = ev.target.closest('[data-sv]'); if (b) occupe(b, async () => { const d = await api('lireSauvegarde', { le: b.dataset.sv }); if (b.dataset.fmt === "xlsx") await versExcel(d, nomSauvegarde(d.le, 'xlsx')); else enregistrerFichier(nomSauvegarde(d.le, 'json'), JSON.stringify(d), 'application/json'); }); };
        try { $('sv-l').innerHTML = dessinerListe(await api('listeSauvegardes')); } catch (e) { $('sv-l').innerHTML = '<p class="erreur">' + esc(msg(e)) + '</p>'; }
      },
      boutons: [{ t: 'Fermer' }] });
  }

  // ---------- Mon mot de passe ----------
  function ouvrirMdp() {
    fenetre({ titre: 'Mon mot de passe', html: entree('mp-a', 'Mot de passe actuel', '', 'type="password" autocomplete="current-password"') + entree('mp-n', 'Nouveau mot de passe', '', 'type="password" autocomplete="new-password"') + entree('mp-c', 'Confirmez le nouveau', '', 'type="password" autocomplete="new-password"'),
      boutons: [{ t: 'Annuler' }, { t: 'Changer', cls: 'or', f: async () => { if (val('mp-n') !== val('mp-c')) throw new Error('Les deux nouveaux mots de passe ne sont pas identiques.'); await api('monMotDePasse', { ancien: val('mp-a'), nouveau: val('mp-n') }); toast('Mot de passe changé.'); } }] });
  }

  // =====================================================================
  //  Actions (boutons data-act)
  // =====================================================================
  async function actions(b) {
    const a = b.dataset.act, id = b.dataset.id;
    try {
      if (a === 'sem') { const k = b.dataset.k, d = Number(b.dataset.d); S.sem[k] = d ? ajout(S.sem[k] || semCour(), d) : semCour(); dessiner(); }
      else if (a === 'aller') { S.page = b.dataset.p; ecrireLocal('chat-page', S.page); dessiner(); window.scrollTo(0, 0); }
      else if (a === 'mdp') ouvrirMdp();
      else if (a === 'nomAppli') ouvrirNomAppli();
      else if (a === 'seConnecter') { S.public = false; S.d = null; history.replaceState(null, '', location.pathname + location.search); $('nav').innerHTML = ''; $('moi').innerHTML = ''; $('page').innerHTML = ''; ouvrirConnexion(); }
      else if (a === 'remiseDetail') ouvrirRemise(false);
      else if (a === 'remiseFaire') ouvrirRemise(true);
      else if (a === 'remiseVoir') voirRemise(id);
      else if (a === 'detailGarde') ouvrirDetailGarde(id);
      else if (a === 'gpli') { const p = S.f.gplie || (S.f.gplie = {}); p[id] = !p[id]; dessiner(); }
      else if (a === 'gpliTout') { S.f.gplie = {}; S.f.getage = ''; if (b.dataset.v === '1') { const A = arbreGarde(gardes()); A.racines.forEach(r => (A.enfants.get(r.id) || []).forEach(e => { if (A.enfants.get(e.id)) S.f.gplie[e.id] = true; })); } dessiner(); }
      else if (a === 'ivue') { S.f.ivue = b.dataset.v; S.f.idate = S.d.aujourdhui; dessiner(); }
      else if (a === 'inav') { const d = Number(b.dataset.d); if (!d) S.f.idate = S.d.aujourdhui; else if (S.f.ivue === 'mois') { const x = dateUTC((S.f.idate || S.d.aujourdhui).slice(0, 8) + '01'); x.setUTCMonth(x.getUTCMonth() + d); S.f.idate = iso(x); } else S.f.idate = ajout(S.f.idate || S.d.aujourdhui, 7 * d); dessiner(); }
      else if (a === 'evNouveau') ouvrirEvenement(null, b.dataset.date);
      else if (a === 'evOuvrir') ouvrirEvenement(id);
      else if (a === 'rappelVu') { maj(await api('rappelVu', { id, date: b.dataset.date })); toast('Rappel masqué.'); }
      else if (a === 'chercher') ouvrirRecherche();
      else if (a === 'sauvegardes') ouvrirSauvegardes();
      else if (a === 'dossier') ouvrirDossier(b.dataset.n);
      else if (a === 'imprimer') window.print();
      else if (a === 'bvue') { S.f.bvue = b.dataset.v; dessiner(); }
      else if (a === 'isect') { const l = masques(), k = b.dataset.s, i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else l.push(k); S.f.isect = l.join(','); dessiner(); }
      else if (a === 'evMission') { if (niv('missions')) { S.page = 'missions'; dessiner(); window.scrollTo(0, 0); } }
      else if (a === 'quitter') deconnecter('À bientôt.');
      else if (a === 'membre') ouvrirMembre(id);
      else if (a === 'ficheGarde') ouvrirFicheGarde(id);
      else if (a === 'pyrPdf') pyramidePdf();
      else if (a === 'orgaModif') ouvrirOrganigramme();
      else if (a === 'typesProprio') ouvrirTypesProprio();
      else if (a === 'fraisNouv') ouvrirFrais();
      else if (a === 'cvNouv') ouvrirContravention(null);
      else if (a === 'cvModif') ouvrirContravention(id);
      else if (a === 'cvConfisquer') { const x = contraventions().find(c => c.id === id); if (x && confirm('Confisquer les objets de ' + x.nom + ' : ' + x.saisie.map(o => o.nom).join(', ') + ' ?\nLe délai est passé sans paiement : la Châtellerie garde les objets et l\'amende est close.')) { maj(await api('confisquerContravention', { id })); toast('Objets confisqués.'); } }
      else if (a === 'cvPayer') { const x = contraventions().find(c => c.id === id); if (x && confirm('Encaisser ' + fmtS(x.montant) + ' (' + x.nom + ') ? Le montant entre au coffre.' + (enGarde(x) ? '\nRendez-lui ses objets : ' + x.saisie.map(o => o.nom).join(', ') + '.' : ''))) { maj(await api('encaisserContravention', { id })); toast('Contravention encaissée : ' + fmtS(x.montant) + ' au coffre.'); } }
      else if (a === 'cvSuppr') { const x = contraventions().find(c => c.id === id); if (x && confirm('Supprimer la contravention de ' + x.nom + ' (' + fmtS(x.montant) + ') ?' + (x.payee ? '\nLe montant sera retiré du coffre.' : ''))) { maj(await api('supprimerContravention', { id })); toast('Contravention supprimée.'); } }
      else if (a === 'fraisOk') traiterFrais(id, true);
      else if (a === 'fraisNon') traiterFrais(id, false);
      else if (a === 'fraisSuppr') { if (confirm('Retirer cette note de frais ?')) { maj(await api('retirerFrais', { id })); toast('Note retirée.'); } }
      else if (a === 'echange') ouvrirEchange('achat', (b.dataset.v || '').split(',').filter(Boolean).map(x => ({ id: x.split(':')[0], q: Number(x.split(':')[1]) })));
      else if (a === 'mission') ouvrirMission(id);
      else if (a === 'prime') ouvrirPrime(id);
      else if (a === 'payer') { const x = (S.duSal || {})[id], sem = S.sem.salaires || semCour(); if (x && confirm('Verser ' + fmtS(x.total) + ' à ' + x.nom + (x.retard ? ' : ' + x.nb + ' semaine(s), dont ' + x.retard + ' en retard' : ' (' + fmtSem(sem) + ')') + ' ?\n(Primes comprises ; une retenue pour équipement éventuelle est déduite.)')) { maj(await api('payerSalaires', { semaine: sem, membres: [id] })); toast('Salaire versé à ' + x.nom + '.'); } }
      else if (a === 'payerTous') { if (confirm('Verser tous les soldes de la ' + fmtSem(S.sem.salaires || semCour()) + (Object.values(S.duSal || {}).some(x => x.retard) ? ', retards compris' : '') + ' ?')) { maj(await api('payerSalaires', { semaine: S.sem.salaires || semCour() })); toast('Soldes versés.'); } }
      else if (a === 'grEch') { const l = S.grille[id]; if (Number(b.dataset.d) > 0) l.push(l.length ? l[l.length - 1] : 0); else l.pop(); dessiner(); }
      else if (a === 'grAnnuler') { S.grille = null; dessiner(); }
      else if (a === 'grEnreg') { const d = await api('enregistrerGrille', { grilles: S.grille }); S.grille = null; maj(d); toast('Grille salariale enregistrée.'); }
      else if (a === 'exportLivre') exporterLivre();
      else if (a === 'factureEmpire') ouvrirFactureEmpire();
      else if (a === 'tauxEmpire') {
        const v = prompt('Pourcentage de la taxe à l\'Empire :', String(S.d.reglages.taux_empire || '').replace('.', ','));
        if (v !== null && v.trim() !== '') { maj(await api('tauxEmpire', { taux: v.replace(',', '.') })); toast('Taux de la taxe à l\'Empire modifié.'); }
      }
      else if (a === 'carteT') ouvrirCarteT(b.dataset.k);
      else if (a === 'ajusterSolde') ouvrirAjustement();
      else if (a === 'etab') ouvrirEtab(id, b.dataset.cat);
      else if (a === 'declarer') ouvrirDeclaration(id, b.dataset.s);
      else if (a === 'encTaxe') encaisserEtab(id, b.dataset.s, 'taxe');
      else if (a === 'droitsMembres') {
        const droits = {}; document.querySelectorAll('[data-dm]').forEach(x => { droits[x.dataset.dm] = Number(x.value); });
        maj(await api('enregistrerDroitsMembres', { droits })); toast('Droits des membres enregistrés.');
      }
      else if (a === 'etabOuvert') {
        const e = etab(id), ouvrir = e.actif !== '1';
        if (!ouvrir && !confirm('Fermer « ' + e.nom + ' » ?\nSi elle reste fermée 4 semaines, sa carte et tout son historique (déclarations, taxes, loyers) seront supprimés.')) return;
        maj(await api('ouvrirFermerEntreprise', { id, ouvert: ouvrir })); toast(ouvrir ? '« ' + e.nom + ' » est rouverte.' : '« ' + e.nom + ' » est fermée.');
      }
      else if (a === 'corrTaxe') ouvrirCorrTaxe(id, b.dataset.s);
      else if (a === 'histEtab') ouvrirHistEtab(id);
      else if (a === 'entThan') { if (b.dataset.e) apercuEntThan(id, b.dataset.e); else ouvrirEntThan(id, ''); }
      else if (a === 'retirerEntThan') { const r = entsDe(etab(id)).find(x => x.id === b.dataset.e);
        if (r && confirm('Retirer « ' + r.nom + ' » de la thanerie « ' + etab(id).nom + ' » ?\nSon historique de taxes est conservé.')) { maj(await api('enregistrerEntThanerie', { etablissement: id, ent: Object.assign({}, r, { actif: false }) })); toast('« ' + r.nom + ' » retirée de la thanerie.'); } }
      else if (a === 'detacherEnt') { const x = etab(id), th = x && etab(x.thanerie);
        if (x && confirm('Détacher « ' + x.nom + ' » de la thanerie' + (th ? ' « ' + th.nom + ' »' : '') + ' ?\nElle redevient une entreprise de la Châtellerie : elle déclarera ses taxes à la Châtellerie.')) { maj(await api('detacherEntreprise', { id })); toast('« ' + x.nom + ' » détachée de la thanerie.'); } }
      else if (a === 'retardsEtab') ouvrirRetardsEtab(id);
      else if (a === 'maison') ouvrirMaison(id);
      else if (a === 'mLouer') basculerLocation(id);
      else if (a === 'mFiltre') { S.f.mFiltre = b.dataset.v; dessiner(); }
      else if (a === 'citoyen') ouvrirCitoyen(id);
      else if (a === 'bannir') bannirCit(id);
      else if (a === 'leverBan') leverBan(id);
      else if (a === 'encCit') encaisserCit(id);
      else if (a === 'paieSem') { const c = (S.d.citoyens || []).find(x => x.id === id); b.disabled = true;
        try { maj(await api('encaisserCitoyennete', { citoyen: id, semaines: [semCour()] })); toast((c ? c.nom : 'Citoyen') + ' : semaine encaissée (' + fmtS(montantCit(c)) + ').'); } catch (e) { b.disabled = false; toast(msg(e), true); } }
      else if (a === 'reinscrire') { const c = (S.d.citoyens || []).find(x => x.id === id); b.disabled = true;
        try { maj(await api('reinscrireCitoyen', { id })); toast((c ? c.nom : 'Citoyen') + ' est réinscrit : sa carte est de retour.'); } catch (e) { b.disabled = false; toast(msg(e), true); } }
      else if (a === 'clan') ouvrirClan(id);
      else if (a === 'citGardes') { const d = await api('citoyensGardes', {}); maj(d); toast(d.resultat ? d.resultat.creees + ' carte(s) créée(s), ' + d.resultat.marquees + ' marquée(s) « garde ».' : 'Cartes des gardes à jour.'); }
      else if (a === 'recenser') recenser(id);
      else if (a === 'encClan') encaisserClan(id);
      else if (a === 'achatCmp') acheterRessources();
      else if (a === 'mEnc') encaisserLoyer(id);
      else if (a === 'rcTous') document.querySelectorAll('input[data-rc="' + id + '"]').forEach(i => { i.checked = true; i.closest('label').classList.add('on'); });
      else if (a === 'cvue') { S.f.cvue = b.dataset.v; ecrireLocal('chat-cvue', b.dataset.v); dessiner(); }
      else if (a === 'voirThan') { Object.assign(S.f, { cclan: 'th:' + id, cvue: 'fiches', cetat: '', cit: '', cciv: '', ceth: '' }); dessiner(); window.scrollTo(0, 0); }
      else if (a === 'retourThan') { Object.assign(S.f, { cclan: '', cvue: 'thaneries' }); dessiner(); window.scrollTo(0, 0); }
      else if (a === 'mouv') ouvrirMouvement(b.dataset.s);
      else if (a === 'annulerP') { if (confirm('Annuler ce paiement ? Il sera retiré du trésor et la semaine redeviendra due.')) { maj(await api('annulerPaiement', { id })); toast('Paiement annulé.'); } }
      else if (a === 'compte') ouvrirCompte(id);
      else if (a === 'journalMaj') { S.journal = null; RENDUS.journal(); }
      else if (a === 'annulerJ') annulerJournal(b.dataset.ref);
      else if (a === 'grade') ouvrirGrade(id);
      else if (a === 'statut') ouvrirStatut(id);
      else if (a === 'onglet') { S.f[b.dataset.k] = b.dataset.v; dessiner(); }
      else if (a === 'rapport' || a === 'rapports') ouvrirRapports(b.dataset.m);
      else if (a === 'affaire') ouvrirAffaire(id);
      else if (a === 'loi') ouvrirLoi(id);
      else if (a === 'loiVoir') voirLoi(id);
      else if (a === 'loicat') { const c = b.dataset.c, l = (S.f.loiCats || []).slice(); if (!c) S.f.loiCats = []; else { const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); else l.push(c); S.f.loiCats = l; } dessiner(); }
      else if (a === 'casier') ouvrirCasier(b.dataset.p);
      else if (a === 'encAmende') encaisserAmende(id);
      else if (a === 'bareme') ouvrirBareme(id);
      else if (a === 'detention') ouvrirDetention(id);
      else if (a === 'liberer') { const d = S.d.detentions.find(x => x.id === id); if (confirm('Libérer ' + d.personne + ' ?')) { maj(await api('libererDetenu', { id })); toast(d.personne + ' est libéré.'); } }
      else if (a === 'evasion') evasion(id);
      else if (a === 'avis') ouvrirAvis(id);
      else if (a === 'arreter') arreter(id);
      else if (a === 'annonce') ouvrirAnnonce(id);
      else if (a === 'garde') ouvrirGarde(id, b.dataset.j, b.dataset.c);
      else if (a === 'copierPl') { const sem = S.sem.planning || semCour(); if (confirm('Recopier les gardes de la semaine précédente sur la ' + fmtSem(sem) + ' ?')) { maj(await api('copierPlanning', { semaine: sem })); toast('Planning recopié.'); } }
      else if (a === 'equipement') ouvrirEquipement(id);
      else if (a === 'dotation') ouvrirDotation(id);
      else if (a === 'dotQ') { b.disabled = true; maj(await api('ajusterDotation', { id, delta: Number(b.dataset.d) })); }
      else if (a === 'exportDot') exporterDotations();
      else if (a === 'produit') ouvrirProduit(id);
      else if (a === 'compagnie') ouvrirCompagnie(id);
      else if (a === 'validerCmp') validerCommande(id);
      else if (a === 'stockFam') { S.f.stfam = b.dataset.v; dessiner(); }
      else if (a === 'exportStocks') exporterStocks();
      else if (a === 'captureStocks') ouvrirCapture();
      else if (a === 'transfo') ouvrirTransformation();
      else if (a === 'fusionProduits') ouvrirFusion();
      else if (a === 'preter') ouvrirPret(id);
      else if (a === 'retour') retourPret(id, b.dataset.e);
      else if (a === 'exportTresor') exporterTresor();
      else if (a === 'exportRetards') exporterRetards();
      else if (a === 'discordOk') { const cle = b.dataset.cle; maj(await api('enregistrerDiscord', { cle, url: $('dc-' + cle).value })); toast(S.d.reglages[cle] ? 'Webhook enregistré. Envoyez un essai pour vérifier.' : 'Webhook retiré.'); }
      else if (a === 'discordEssai') { await api('essaiDiscord', { cle: b.dataset.cle }); toast('Message d\'essai envoyé : regardez le salon Discord.'); }
      else if (a === 'discordRetirer') { const cle = b.dataset.cle; if (confirm('Retirer ce webhook ? Plus aucun message ne sera envoyé sur ce salon.')) { maj(await api('enregistrerDiscord', { cle, url: '' })); toast('Webhook retiré.'); } }
      else if (a === 'reglages') { maj(await api('enregistrerReglages', { taux_defaut: $('rg-taux').value, citoyennete: $('rg-cit').value, lancement: $('rg-lanc').value })); toast('Réglages enregistrés.'); }
    } catch (e) { toast(msg(e), true); }
  }
  document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('article[data-act]')) { ev.preventDefault(); actions(ev.target); } });
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-act]');
    if (!b || b.type === 'checkbox' || !b.closest('#page, #moi, .barre')) return;
    actions(b);
  });
  $('page').addEventListener('input', ev => { const f = ev.target.dataset.f; if (f && ev.target.tagName === 'INPUT' && ev.target.type !== 'date') { S.f[f] = ev.target.value; const pos = ev.target.selectionStart; dessiner(); const n = $('page').querySelector('[data-f="' + f + '"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } } });
  // ---------- Pyramide : glisser un garde sur un autre chef ----------
  let glisse = null;
  $('page').addEventListener('dragstart', ev => { const v = ev.target.closest && ev.target.closest('.py-v[draggable]'); if (!v) return; glisse = v.dataset.id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', glisse); v.classList.add('glisse'); });
  $('page').addEventListener('dragend', () => { glisse = null; document.querySelectorAll('.py-v.glisse, .py-v.cible').forEach(x => x.classList.remove('glisse', 'cible')); });
  $('page').addEventListener('dragover', ev => { const v = glisse && ev.target.closest && ev.target.closest('.py-v'); if (!v || v.dataset.id === glisse) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; document.querySelectorAll('.py-v.cible').forEach(x => x !== v && x.classList.remove('cible')); v.classList.add('cible'); });
  $('page').addEventListener('dragleave', ev => { const v = ev.target.closest && ev.target.closest('.py-v'); if (v && !v.contains(ev.relatedTarget)) v.classList.remove('cible'); });
  $('page').addEventListener('drop', async ev => {
    const v = glisse && ev.target.closest && ev.target.closest('.py-v'); if (!v) return; ev.preventDefault();
    const qui = gardes().find(x => x.id === glisse), chef = gardes().find(x => x.id === v.dataset.id); glisse = null;
    if (!qui || !chef || qui === chef) return;
    if (sousOrdres(qui).has(chef.id)) { toast(chef.nom + ' est sous les ordres de ' + qui.nom + ' : impossible.', true); dessiner(); return; }
    try { maj(await api('muterGardes', { ids: [qui.id], superieur: chef.id })); toast(qui.nom + ' est maintenant sous les ordres de ' + chef.nom + '.'); } catch (e) { toast(msg(e), true); dessiner(); }
  });
  $('page').addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset.f && t.tagName === 'SELECT') { S.f[t.dataset.f] = t.value; if (t.dataset.f === 'ctri') ecrireLocal('chat-ctri', t.value); dessiner(); }
    else if (t.dataset.act === 'gardeTous') { S.f.gardeTous = t.checked; dessiner(); }
    else if (t.dataset.act === 'ttout') { S.f.ttout = t.checked; dessiner(); }
    else if (t.dataset.act === 'inactifs') { S.f[t.dataset.p + 'In'] = t.checked; dessiner(); }
    else if (t.dataset.act === 'tog') { S.f[t.dataset.k] = t.checked; dessiner(); }
    else if (t.dataset.budget) { t.disabled = true; api('budgetCompagnie', { id: t.dataset.budget, budget: t.value }).then(d => { maj(d); toast('Budget alloué enregistré.'); }).catch(e => { toast(msg(e), true); dessiner(); }); }
    else if (t.dataset.act === 'echelon') { api('changerEchelon', { id: t.dataset.id, echelon: t.value }).then(d => { maj(d); toast('Échelon modifié.'); }).catch(e => { toast(msg(e), true); dessiner(); }); }
    else if (t.dataset.grille) { const v = Number(t.value); S.grille[t.dataset.grille][Number(t.dataset.i)] = v >= 0 ? Math.round(v * 100) / 100 : 0; dessiner(); }
    else if (t.dataset.f && t.type === 'date') { S.f[t.dataset.f] = t.value; dessiner(); }
  });

  // ---------- Démarrage ----------
  (async () => {
    if (!window.CONFIG || !window.CONFIG.api) { $('page').innerHTML = '<div class="chargement">Le serveur n\'est pas encore configuré : renseigne son adresse dans docs/config.js (voir le README).</div>'; return; }
    if (!S.jeton && location.hash === '#planning') return ouvrirPlanningPublic();
    if (!S.jeton) { $('page').innerHTML = ''; ouvrirConnexion(); return; }
    try { await charger(); } catch (e) { if (S.jeton) deconnecter(msg(e)); }
  })();
})();
