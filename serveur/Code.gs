/**
 * =====================================================================
 *  CHÂTELLERIE DE FAILLAISE — serveur (Google Apps Script)
 * ---------------------------------------------------------------------
 *  La page est hébergée sur GitHub Pages ; elle appelle ce serveur
 *  (application Web, méthode POST) pour lire et écrire les données.
 *  Les données sont dans le Google Sheets « Châtellerie de Faillaise —
 *  Données », créé automatiquement au premier lancement.
 *
 *  Première utilisation : exécuter « installer » depuis l'éditeur
 *  (accepter les autorisations). Cela crée la base, les grades et
 *  statuts de départ, et le compte du Jarl (qui choisira son mot de
 *  passe à sa première connexion).
 * =====================================================================
 */

const NOM_APPLI = 'Châtellerie de Faillaise';
const NOM_JARL_DEPART = 'Jarl';               // nom du premier compte (modifiable ensuite)
const DUREE_SESSION = 6 * 3600;               // 6 h

const TABLES = {
  Comptes: ['id', 'nom', 'grade', 'statut', 'prime', 'hash', 'sel', 'actif', 'note', 'cree_le', 'modifie_par', 'modifie_le', 'echelon', 'admin', 'droits_perso'],   // admin : tous les droits ; droits_perso : exceptions à son grade, JSON { page: 0|1|2 }
  Grades: ['id', 'nom', 'rang', 'salaire', 'garde', 'couleur', 'droits', 'systeme', 'modifie_par', 'modifie_le', 'echelons'],
  Statuts: ['id', 'nom', 'paye', 'couleur', 'modifie_par', 'modifie_le'],
  Missions: ['id', 'titre', 'type', 'lieu', 'debut', 'fin', 'statut', 'membres', 'description', 'compte_rendu', 'modifie_par', 'modifie_le'],
  Etablissements: ['id', 'categorie', 'nom', 'type', 'proprietaire', 'adresse', 'taux', 'loyer', 'depuis', 'actif', 'note', 'modifie_par', 'modifie_le', 'entreprises', 'proprietaire_id', 'salaries', 'thanerie', 'ferme_le'],   // thanerie : entreprise dépendant d'une thanerie (pas de taxe à la Châtellerie)
  Maisons: ['id', 'nom', 'adresse', 'occupant', 'loyer', 'depuis', 'actif', 'note', 'modifie_par', 'modifie_le', 'zone', 'etab', 'plan', 'reperes', 'proprio_type', 'proprio_id', 'portes', 'tonneaux', 'paiement', 'auto_depuis'],   // paiement : '' = prélevé automatiquement chaque lundi, 'doleance' = l'occupant vient payer aux doléances ; auto_depuis = lundi du retour au prélèvement automatique
  Plans: ['id', 'maison', 'partie', 'donnees'],   // plan d'une boutique : image découpée en morceaux (une cellule Sheets ≤ 50 000 caractères)
  Citoyens: ['id', 'nom', 'montant', 'depuis', 'actif', 'note', 'modifie_par', 'modifie_le', 'statut', 'ethnie', 'fonction', 'premiere', 'clan', 'garde', 'thanerie', 'cour', 'radie', 'reprise', 'banni', 'ban_motif', 'ban_le', 'ban_par'],   // radie = date de radiation (4 semaines impayées) ; reprise = lundi de sa réinscription (le compte des impayés repart de là) ; banni = '1' : ne peut plus être inscrit ; clan = id du clan ; garde = '1' / cour = '1' (membre de la cour) : citoyenneté offerte, toujours à jour ; thanerie = id de la thanerie qui perçoit sa citoyenneté (la Châtellerie ne touche rien)
  Clans: ['id', 'nom', 'lieu', 'chef', 'banneret', 'note', 'actif', 'modifie_par', 'modifie_le', 'thanerie'],   // thanerie : plus utilisée (17/12) — ce sont les citoyens, un par un, qui sont rattachés à une thanerie
  Declarations: ['id', 'etablissement', 'semaine', 'recettes', 'taux', 'taxe', 'par', 'le', 'detail'],
  Paiements: ['id', 'type', 'cible', 'semaine', 'montant', 'mouvement', 'note', 'par', 'le'],
  Tresor: ['id', 'date', 'semaine', 'sens', 'categorie', 'montant', 'libelle', 'ref', 'par', 'le'],
  Bareme: ['id', 'categorie', 'nom', 'amende', 'prison', 'description', 'actif', 'modifie_par', 'modifie_le'],
  Affaires: ['id', 'date', 'personne', 'infractions', 'amende', 'prison', 'agent', 'lieu', 'description', 'statut', 'modifie_par', 'modifie_le'],
  Detentions: ['id', 'personne', 'affaire', 'cellule', 'entree', 'sortie_prevue', 'sortie', 'motif', 'statut', 'note', 'modifie_par', 'modifie_le'],
  Avis: ['id', 'personne', 'signalement', 'motif', 'prime', 'danger', 'statut', 'depuis', 'note', 'modifie_par', 'modifie_le'],
  Annonces: ['id', 'titre', 'texte', 'epingle', 'grades', 'expire', 'par', 'le', 'modifie_le'],
  Rapports: ['id', 'mission', 'auteur', 'texte', 'statut', 'remarque', 'valide_par', 'le', 'modifie_le'],
  Equipements: ['id', 'nom', 'categorie', 'quantite', 'valeur', 'note', 'modifie_par', 'modifie_le', 'famille', 'rachat', 'alias'],   // alias : autres noms JSON (ex. nom anglais lu sur une capture) ; rachat : prix de rachat à l'unité   // famille : catégorie de « Nos stocks » (vide = Armurerie)
  Prets: ['id', 'equipement', 'membre', 'quantite', 'sortie', 'retour', 'etat', 'retenue', 'retenue_paiement', 'note', 'par', 'le'],
  Dotations: ['id', 'nom', 'categorie', 'quantite', 'etat', 'emplacement', 'note', 'modifie_par', 'modifie_le'],   // équipement de la garde (inventaire indépendant de « Nos stocks »)
  Planning: ['id', 'semaine', 'jour', 'creneau', 'poste', 'membres', 'note', 'modifie_par', 'modifie_le'],
  Lois: ['id', 'numero', 'titre', 'categories', 'texte', 'mots_cles', 'infractions', 'statut', 'date', 'modifie_par', 'modifie_le', 'type'],
  Compagnie: ['id', 'lignes', 'montant', 'realise_par', 'modifie_par', 'modifie_le', 'derniere', 'budget', 'reserve', 'plafond'],   // reserve : nom de l'entreprise à qui le contrat est réservé ; commandes de la Compagnie Orientale : une ligne par compagnie (lignes = [{produit, quantite}])
  Primes: ['id', 'membre', 'semaine', 'montant', 'motif', 'par', 'le'],
  Frais: ['id', 'membre', 'nom', 'date', 'montant', 'motif', 'statut', 'traite_par', 'traite_le', 'commentaire', 'mouvement', 'le'],   // notes de frais : statut attente | validee | refusee
  Agenda: ['id', 'date', 'heure', 'titre', 'description', 'notifier', 'vus', 'par', 'le', 'secteur', 'recurrence', 'fin'],   // recurrence : '' | hebdo | mensuel ; fin : dernière date (vide = sans fin)   // secteur : intendance | garde | diplomatie   // planning des intendants ; notifier / vus = listes JSON d'ids de comptes
  Gardes: ['id', 'nom', 'grade', 'bataillon', 'fonction', 'thanerie', 'incorporation', 'serment', 'salaire', 'compte', 'statut', 'note', 'modifie_par', 'modifie_le', 'superieur'],   // superieur = id de la fiche du supérieur direct (vide : rattachement automatique) ; effectifs de la garde (sans compte obligatoire ; compte = compte associé)   // prime ponctuelle : s'ajoute au salaire d'une seule semaine
  Recensements: ['id', 'thanerie', 'semaine', 'payes', 'par', 'le'],   // recensement hebdomadaire d'une thanerie : payes = ids JSON des citoyens qui ont payé leur citoyenneté au thane
  Reglages: ['id', 'valeur'],
  Journal: ['date', 'par', 'action', 'detail', 'ref', 'annule'],   // ref : action d'origine (voir Annulations) ; annule : « annulée le … par … »
  Annulations: ['id', 'quand', 'par', 'changes', 'annule'],   // ce qu'une action a changé (avant / après), pour pouvoir l'annuler depuis le Journal
  Recettes: ['id', 'nom', 'entrees', 'sorties', 'note', 'modifie_par', 'modifie_le'],
  Contraventions: ['id', 'date', 'citoyen', 'nom', 'motif', 'montant', 'auteur', 'auteur_nom', 'participants', 'payee', 'mouvement', 'par', 'le', 'modifie_par', 'modifie_le', 'saisie', 'echeance', 'saisie_etat', 'saisie_le', 'saisie_par']   // saisie = JSON [{ nom, valeur }] des objets pris en garantie quand la personne ne peut pas payer ; echeance = date limite pour payer et les récupérer ; saisie_etat : gardee | rendue | confisquee ; amendes de la garde : citoyen = id de la carte citoyen (vide = étranger, nom libre) ; auteur = fiche de garde qui a verbalisé ; participants = JSON [{ id, nom }] des gardes présents ; payee = '1' quand le montant est entré au coffre (mouvement = ligne du Trésor)   // transformation de produits : entrees / sorties = JSON [{ produit, quantite }] (ex. 6 minerais d'or + 6 charbons → 1 lingot d'or)
};

/** Pages de l'appli dont l'accès se règle par grade (0 = invisible, 1 = lecture, 2 = modification). */
const PAGES = ['garde', 'contraventions', 'inventaire', 'missions', 'planning', 'armurerie', 'salaires', 'frais', 'justice', 'lois', 'prison', 'recherches', 'entreprises', 'thaneries', 'maisons', 'citoyennete', 'stocks', 'tresor', 'bilan', 'monnaie', 'compagnie', 'annonces', 'comptes', 'journal', 'admin'];
/** Droits proposés pour les pages ajoutées après coup, tant que le Jarl ne les a pas réglés lui-même pour ce grade. */
const DROITS_NOUVEAUX = {
  intendant: { inventaire: 2, stocks: 2, lois: 2, planning: 2, armurerie: 2, justice: 2, prison: 2, recherches: 2, bilan: 2, annonces: 2 },
  capitaine: { inventaire: 2, stocks: 1, lois: 2, planning: 2, armurerie: 2, justice: 2, prison: 2, recherches: 2, bilan: 1, annonces: 2 },
  lieutenant: { inventaire: 2, lois: 1, planning: 2, armurerie: 2, justice: 2, prison: 2, recherches: 2, annonces: 1 },
  percepteur: { lois: 1, justice: 1, bilan: 1 },
  sergent: { inventaire: 1, lois: 1, planning: 1, armurerie: 1, justice: 2, prison: 2, recherches: 2 },
  garde: { inventaire: 1, lois: 1, planning: 1, armurerie: 1, justice: 1, prison: 1, recherches: 1 },
  recrue: { lois: 1, planning: 1, recherches: 1 }
};
const REGLAGES_DEFAUT = { taux_defaut: '10', citoyennete: '20', citoyennete_clan: '30', lancement: '', taux_empire: '5', nom_appli: 'Châtellerie de Faillaise' };

// =====================================================================
//  Point d'entrée : la page envoie { action, jeton, args } en POST
// =====================================================================
function doPost(e) {
  let reponse;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    reponse = { ok: true, data: traiter(req) };
  } catch (err) {
    reponse = { ok: false, erreur: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(reponse)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, data: NOM_APPLI + ' — serveur en ligne' })).setMimeType(ContentService.MimeType.JSON);
}

/** Exécute une action. [page, niveau requis, fonction] ; page null = toute personne connectée. */
const ACTIONS = {
  donnees: [null, 0, (c) => { initBareme_(); verrou_(loyersAuto_); return donnees_(c); }],
  monMotDePasse: [null, 0, (c, a) => monMotDePasse_(c, a)],
  enregistrerCompte: ['comptes', 2, (c, a) => enregistrerCompte_(c, a)],
  supprimerCompte: ['comptes', 2, (c, a) => supprimerCompte_(c, a)],
  autoriserSauvegarde: [null, 0, (c, a) => autoriserSauvegarde_(c, a)],
  majMembre: ['garde', 2, (c, a) => majMembre_(c, a)],
  enregistrerFicheGarde: ['garde', 2, (c, a) => enregistrerFicheGarde_(c, a)],
  muterGardes: ['garde', 2, (c, a) => muterGardes_(c, a)],
  supprimerFicheGarde: ['garde', 2, (c, a) => supprimerFicheGarde_(c, a)],
  enregistrerTypesProprio: ['maisons', 2, (c, a) => enregistrerTypesProprio_(c, a)],
  enregistrerOrganigramme: ['garde', 2, (c, a) => enregistrerOrganigramme_(c, a)],
  declarerFrais: ['frais', 1, (c, a) => declarerFrais_(c, a)],
  retirerFrais: ['frais', 1, (c, a) => retirerFrais_(c, a)],
  traiterFrais: ['frais', 1, (c, a) => traiterFrais_(c, a)],
  enregistrerGrade: ['admin', 2, (c, a) => enregistrerGrade_(c, a)],
  enregistrerDroitsMembres: ['admin', 2, (c, a) => enregistrerDroitsMembres_(c, a)],
  enregistrerExceptions: ['admin', 2, (c, a) => enregistrerExceptions_(c, a)],
  supprimerGrade: ['admin', 2, (c, a) => supprimerGrade_(c, a)],
  enregistrerStatut: ['admin', 2, (c, a) => enregistrerStatut_(c, a)],
  supprimerStatut: ['admin', 2, (c, a) => supprimerStatut_(c, a)],
  enregistrerReglages: ['admin', 2, (c, a) => enregistrerReglages_(c, a)],
  enregistrerDiscord: ['admin', 2, (c, a) => enregistrerDiscord_(c, a)],
  essaiDiscord: ['admin', 2, (c, a) => essaiDiscord_(c, a)],
  enregistrerMission: ['missions', 2, (c, a) => enregistrerMission_(c, a)],
  supprimerMission: ['missions', 2, (c, a) => supprimerMission_(c, a)],
  payerSalaires: ['salaires', 2, (c, a) => payerSalaires_(c, a)],
  primeSemaine: ['salaires', 2, (c, a) => primeSemaine_(c, a)],
  enregistrerGrille: ['salaires', 2, (c, a) => enregistrerGrille_(c, a)],
  changerEchelon: ['salaires', 2, (c, a) => changerEchelon_(c, a)],
  enregistrerEtablissement: [(a) => categorie_(a && a.categorie), 2, (c, a) => enregistrerEtablissement_(c, a)],
  ouvrirFermerEntreprise: ['entreprises', 2, (c, a) => ouvrirFermerEntreprise_(c, a)],
  enregistrerEntThanerie: [(a) => pageEtab_(a), 2, (c, a) => enregistrerEntThanerie_(c, a)],
  detacherEntreprise: ['thaneries', 2, (c, a) => detacherEntreprise_(c, a)],
  declarer: [(a) => pageEtab_(a), 2, (c, a) => declarer_(c, a)],
  encaisserEtablissement: [(a) => pageEtab_(a), 2, (c, a) => encaisserEtablissement_(c, a)],
  corrigerTaxe: [(a) => pageEtab_(a), 2, (c, a) => corrigerTaxe_(c, a)],
  enregistrerMaison: ['maisons', 2, (c, a) => enregistrerMaison_(c, a)],
  encaisserLoyerMaison: ['maisons', 2, (c, a) => encaisserLoyerMaison_(c, a)],
  supprimerMaison: ['maisons', 2, (c, a) => supprimerMaison_(c, a)],
  zoneMaison: ['maisons', 2, (c, a) => zoneMaison_(c, a)],
  planMaison: ['maisons', 2, (c, a) => planMaison_(c, a)],
  lirePlan: ['maisons', 1, (c, a) => lirePlan_(a)],
  annulerAction: [null, 0, (c, a) => verrou_(() => annulerAction_(c, a))],
  reperesPlan: ['maisons', 2, (c, a) => reperesPlan_(c, a)],
  enregistrerCitoyen: ['citoyennete', 2, (c, a) => enregistrerCitoyen_(c, a)],
  enregistrerClan: ['citoyennete', 2, (c, a) => enregistrerClan_(c, a)],
  supprimerClan: ['citoyennete', 2, (c, a) => supprimerClan_(c, a)],
  bannirCitoyen: ['citoyennete', 2, (c, a) => bannirCitoyen_(c, a)],
  reinscrireCitoyen: ['citoyennete', 2, (c, a) => reinscrireCitoyen_(c, a)],
  leverBannissement: ['citoyennete', 2, (c, a) => leverBannissement_(c, a)],
  citoyensGardes: ['citoyennete', 2, (c, a) => citoyensGardes_(c, a)],
  recenserThanerie: ['citoyennete', 2, (c, a) => recenserThanerie_(c, a)],
  encaisserCitoyennete: ['citoyennete', 2, (c, a) => encaisserCitoyennete_(c, a)],
  encaisserClan: ['citoyennete', 2, (c, a) => encaisserClan_(c, a)],
  ajouterMouvement: ['tresor', 2, (c, a) => ajouterMouvement_(c, a)],
  payerEmpire: ['tresor', 2, (c, a) => payerEmpire_(c, a)],
  tauxEmpire: ['tresor', 2, (c, a) => tauxEmpire_(c, a)],
  enregistrerCompagnie: ['compagnie', 2, (c, a) => enregistrerCompagnie_(c, a)],
  validerCompagnie: ['compagnie', 2, (c, a) => validerCompagnie_(c, a)],
  budgetCompagnie: ['compagnie', 2, (c, a) => budgetCompagnie_(c, a)],
  enregistrerNomAppli: ['admin', 2, (c, a) => enregistrerNomAppli_(c, a)],
  enregistrerEvenement: [null, 2, (c, a) => enregistrerEvenement_(c, a)],
  supprimerEvenement: [null, 2, (c, a) => supprimerEvenement_(c, a)],
  rappelVu: [null, 0, (c, a) => rappelVu_(c, a)],
  ajusterSolde: ['tresor', 2, (c, a) => ajusterSolde_(c, a)],
  annulerPaiement: ['tresor', 2, (c, a) => annulerPaiement_(c, a)],
  journal: ['journal', 1, () => journalListe_()],
  // Justice
  enregistrerBareme: ['justice', 2, (c, a) => enregistrerBareme_(c, a)],
  supprimerBareme: ['justice', 2, (c, a) => supprimerBareme_(c, a)],
  enregistrerAffaire: ['justice', 2, (c, a) => enregistrerAffaire_(c, a)],
  supprimerAffaire: ['justice', 2, (c, a) => supprimerAffaire_(c, a)],
  encaisserAmende: ['justice', 2, (c, a) => encaisserAmende_(c, a)],
  enregistrerContravention: ['contraventions', 2, (c, a) => enregistrerContravention_(c, a)],
  encaisserContravention: ['contraventions', 2, (c, a) => encaisserContravention_(c, a)],
  supprimerContravention: ['contraventions', 2, (c, a) => supprimerContravention_(c, a)],
  confisquerContravention: ['contraventions', 2, (c, a) => confisquerContravention_(c, a)],
  enregistrerLoi: ['lois', 2, (c, a) => enregistrerLoi_(c, a)],
  supprimerLoi: ['lois', 2, (c, a) => supprimerLoi_(c, a)],
  enregistrerDetention: ['prison', 2, (c, a) => enregistrerDetention_(c, a)],
  libererDetenu: ['prison', 2, (c, a) => libererDetenu_(c, a)],
  supprimerDetention: ['prison', 2, (c, a) => supprimerDetention_(c, a)],
  enregistrerAvis: ['recherches', 2, (c, a) => enregistrerAvis_(c, a)],
  arreterAvis: ['recherches', 2, (c, a) => arreterAvis_(c, a)],
  supprimerAvis: ['recherches', 2, (c, a) => supprimerAvis_(c, a)],
  // Communication
  enregistrerAnnonce: ['annonces', 2, (c, a) => enregistrerAnnonce_(c, a)],
  supprimerAnnonce: ['annonces', 2, (c, a) => supprimerAnnonce_(c, a)],
  ecrireRapport: [null, 0, (c, a) => verrou_(() => ecrireRapport_(c, a))],
  supprimerRapport: [null, 0, (c, a) => verrou_(() => supprimerRapport_(c, a))],
  validerRapport: ['missions', 2, (c, a) => validerRapport_(c, a)],
  // Équipement de la garde
  enregistrerDotation: ['inventaire', 2, (c, a) => enregistrerDotation_(c, a)],
  ajusterDotation: ['inventaire', 2, (c, a) => ajusterDotation_(c, a)],
  supprimerDotation: ['inventaire', 2, (c, a) => supprimerDotation_(c, a)],
  // Logistique
  enregistrerEquipement: ['armurerie', 2, (c, a) => enregistrerEquipement_(c, a, false)],
  supprimerEquipement: ['armurerie', 2, (c, a) => supprimerEquipement_(c, a, false)],
  enregistrerProduit: ['stocks', 2, (c, a) => enregistrerEquipement_(c, a, true)],
  ajusterStocks: ['stocks', 2, (c, a) => ajusterStocks_(c, a)],
  echangeStocks: ['stocks', 2, (c, a) => echangeStocks_(c, a)],
  enregistrerRecette: ['stocks', 2, (c, a) => enregistrerRecette_(c, a)],
  supprimerRecette: ['stocks', 2, (c, a) => supprimerRecette_(c, a)],
  transformer: ['stocks', 2, (c, a) => transformer_(c, a)],
  supprimerProduit: ['stocks', 2, (c, a) => supprimerEquipement_(c, a, true)],
  quantiteStock: ['stocks', 2, (c, a) => quantiteStock_(c, a)],
  fusionnerProduits: ['stocks', 2, (c, a) => fusionnerProduits_(c, a)],
  preter: ['armurerie', 2, (c, a) => preter_(c, a)],
  retourPret: ['armurerie', 2, (c, a) => retourPret_(c, a)],
  enregistrerGarde: ['planning', 2, (c, a) => enregistrerGarde_(c, a)],
  supprimerGarde: ['planning', 2, (c, a) => supprimerGarde_(c, a)],
  copierPlanning: ['planning', 2, (c, a) => copierPlanning_(c, a)]
};
const PUBLIQUES = {
  listeConnexion: () => listeConnexion_(),
  planningPublic: () => planningPublic_(),
  connexion: (a) => connexion_(a),
  deconnexion: (a) => { if (a && a.jeton) CacheService.getScriptCache().remove('s_' + a.jeton); return true; }
};

function traiter(req) {
  const action = String(req && req.action || '');
  const args = (req && req.args) || {};
  MEMO_ = {};
  if (PUBLIQUES[action]) return PUBLIQUES[action](Object.assign({ jeton: req.jeton }, args));
  const def = ACTIONS[action];
  if (!def) throw new Error('Action inconnue : ' + action);
  const c = session_(req.jeton);
  const page = typeof def[0] === 'function' ? def[0](args) : def[0];
  if (page && niveau_(c, page) < def[1]) throw new Error('Vous n\'avez pas le droit de faire cela.');
  if (def[1] >= 2 || action === 'monMotDePasse') return verrou_(() => { DEPENSES_ = []; const r = avecTrace_(c, () => def[2](c, args)); annoncerDepenses_(c); return r; });
  return avecTrace_(c, () => def[2](c, args));
}

// =====================================================================
//  Base de données (Google Sheets)
// =====================================================================
let MEMO_ = {};
function classeur_() {
  if (MEMO_.ss) return MEMO_.ss;
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  const id = props.getProperty('DB_ID');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) { ss = SpreadsheetApp.create(NOM_APPLI + ' — Données'); props.setProperty('DB_ID', ss.getId()); }
  Object.keys(TABLES).forEach(nom => {
    let sh = ss.getSheetByName(nom);
    if (!sh) {
      const vierge = ss.getSheets().find(s => s.getLastRow() === 0 && /^(Feuille|Sheet)/.test(s.getName()));
      sh = vierge ? vierge.setName(nom) : ss.insertSheet(nom);
      sh.getRange(1, 1, 1, TABLES[nom].length).setValues([TABLES[nom]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    } else if (sh.getRange(1, TABLES[nom].length).getValue() !== TABLES[nom][TABLES[nom].length - 1]) {
      sh.getRange(1, 1, 1, TABLES[nom].length).setValues([TABLES[nom]]).setFontWeight('bold');   // colonnes ajoutées après coup
    }
  });
  MEMO_.ss = ss;
  return ss;
}
function lire_(nom) {
  MEMO_.t = MEMO_.t || {};
  if (MEMO_.t[nom]) return MEMO_.t[nom];
  const sh = classeur_().getSheetByName(nom), ent = TABLES[nom], n = sh.getLastRow() - 1;
  const lignes = n > 0 ? sh.getRange(2, 1, n, ent.length).getValues() : [];
  MEMO_.t[nom] = lignes.map((r, i) => {
    const o = { _ligne: i + 2 };
    ent.forEach((h, j) => { o[h] = r[j] instanceof Date ? Utilities.formatDate(r[j], 'Europe/Paris', 'yyyy-MM-dd') : String(r[j] == null ? '' : r[j]); });
    return o;
  }).filter(o => o[ent[0]]);
  return MEMO_.t[nom];
}
function ecrire_(nom, o) {
  const sh = classeur_().getSheetByName(nom), ent = TABLES[nom];
  const v = [ent.map(h => o[h] == null ? '' : (typeof o[h] === 'object' ? JSON.stringify(o[h]) : String(o[h])))];
  if (suivi_(nom)) noterModif_(nom, o._ligne ? ligneBrute_(sh, o._ligne, ent) : null, v[0]);
  if (o._ligne) sh.getRange(o._ligne, 1, 1, ent.length).setNumberFormat('@').setValues(v);
  else { o._ligne = sh.getLastRow() + 1; sh.getRange(o._ligne, 1, 1, ent.length).setNumberFormat('@').setValues(v); if (MEMO_.t && MEMO_.t[nom]) MEMO_.t[nom].push(o); }
  return o;
}
function supprimer_(nom, lignes) {
  const sh = classeur_().getSheetByName(nom);
  if (suivi_(nom)) lignes.forEach(l => noterModif_(nom, ligneBrute_(sh, l, TABLES[nom]), null));
  lignes.slice().sort((a, b) => b - a).forEach(l => sh.deleteRow(l));
  if (MEMO_.t) delete MEMO_.t[nom];
}
const sans_ = o => { const c = Object.assign({}, o); delete c._ligne; return c; };
const uid_ = p => p + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
function verrou_(fn) { const l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }

// ---------- Annulation d'une action depuis le Journal ----------
/** Comptes qui peuvent annuler une action du Journal (par id de compte : Sakéré Uhum). */
const ANNULEURS_ = ['u5eaa4617ac'];
const peutAnnuler_ = c => !!c && ANNULEURS_.indexOf(c.id) >= 0;
/** Pendant une action : ce qu'elle change, table par table (avant / après), pour pouvoir l'annuler. */
let TRACE_ = null;
const NON_SUIVIES_ = { Journal: 1, Annulations: 1, Plans: 1 };   // Plans : images trop lourdes, non restaurées
const suivi_ = nom => !!TRACE_ && !NON_SUIVIES_[nom];
function ligneBrute_(sh, ligne, ent) {
  return sh.getRange(ligne, 1, 1, ent.length).getValues()[0].map(x => x instanceof Date ? Utilities.formatDate(x, 'Europe/Paris', 'yyyy-MM-dd') : String(x == null ? '' : x));
}
function noterModif_(nom, avant, apres) {
  const id = String((apres || avant || [])[0] || ''); if (!id) return;
  const k = nom + '|' + id, m = TRACE_.modifs[k];
  if (m) m.apres = apres; else { TRACE_.modifs[k] = { t: nom, id: id, avant: avant, apres: apres }; TRACE_.ordre.push(k); }
}
function avecTrace_(qui, fn) {
  const precedent = TRACE_;
  TRACE_ = { ref: uid_('a'), modifs: {}, ordre: [], journalise: false };
  try {
    const r = fn();
    const t = TRACE_; TRACE_ = precedent;
    if (t.journalise && t.ordre.length) sauverTrace_(qui, t);
    return r;
  } finally { TRACE_ = precedent; }
}
function sauverTrace_(qui, t) {
  try {
    const changes = t.ordre.map(k => t.modifs[k]).filter(m => JSON.stringify(m.avant) !== JSON.stringify(m.apres));
    if (!changes.length) return;
    let js = JSON.stringify(changes); if (js.length > 400000) js = '';   // trop gros : l'action restera dans le Journal mais ne pourra pas être annulée
    const sh = classeur_().getSheetByName('Annulations');
    sh.getRange(sh.getLastRow() + 1, 1, 1, 5).setNumberFormat('@').setValues([[t.ref, maintenant_(), qui ? qui.nom : '', js, '']]);
    if (sh.getLastRow() > 2000) sh.deleteRows(2, 300);   // on garde les ~2000 dernières actions annulables
    if (MEMO_.t) delete MEMO_.t.Annulations;
  } catch (e) {}
}
/** Annule une action : remet chaque ligne qu'elle a touchée dans son état d'avant (lignes créées retirées, supprimées remises).
 *  Si une ligne a été modifiée depuis par une autre action, on prévient d'abord (forcer = true pour passer outre). */
function annulerAction_(qui, a) {
  if (!peutAnnuler_(qui)) throw new Error('Seule Sakéré peut annuler une action du Journal.');
  const ref = String(a.ref || '');
  const enr = lire_('Annulations').find(x => x.id === ref);
  if (!enr || !enr.changes) throw new Error('Cette action ne peut pas être annulée (trop ancienne, trop lourde, ou sans modification enregistrée).');
  if (enr.annule) throw new Error('Cette action est déjà annulée (' + enr.annule + ').');
  const changes = JSON.parse(enr.changes);
  const actuel = ch => { const ent = TABLES[ch.t]; return ent ? lire_(ch.t).find(o => String(o[ent[0]]) === ch.id) || null : null; };
  const valeurs = (ch, o) => o ? TABLES[ch.t].map(h => String(o[h] == null ? '' : o[h])) : null;
  const conflits = changes.filter(ch => TABLES[ch.t] && JSON.stringify(valeurs(ch, actuel(ch))) !== JSON.stringify(ch.apres));
  if (conflits.length && !a.forcer) {
    const quoi = {}; conflits.forEach(ch => { quoi[ch.t] = (quoi[ch.t] || 0) + 1; });
    throw new Error('CONFLIT|' + Object.keys(quoi).map(t => quoi[t] + ' ' + t).join(', '));
  }
  changes.slice().reverse().forEach(ch => {
    const ent = TABLES[ch.t]; if (!ent) return;
    const o = actuel(ch);
    if (!ch.avant) { if (o) supprimer_(ch.t, [o._ligne]); return; }
    const n = o || {}; ent.forEach((h, i) => { n[h] = ch.avant[i]; });
    ecrire_(ch.t, n);
  });
  const quand = 'annulée le ' + maintenant_() + ' par ' + qui.nom;
  enr.annule = quand; ecrire_('Annulations', enr);
  const lignes = lire_('Journal').filter(j => j.ref === ref);
  lignes.forEach(j => { j.annule = quand; ecrire_('Journal', j); });
  const orig = lignes[0];
  journal_(qui.nom, 'Action annulée', orig ? orig.action + ' (' + orig.par + ', ' + orig.date + ')' + (orig.detail ? ' — ' + orig.detail : '') : ref);
  MEMO_.t = {};
  return donnees_(qui);
}

// ---------- Petits outils ----------
const texte_ = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 200);
const normal_ = t => String(t || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const maintenant_ = () => Utilities.formatDate(new Date(), 'Europe/Paris', 'dd/MM/yyyy HH:mm');
const aujourdhui_ = () => Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd');
function montant_(v, nom) {
  const n = Math.round(Number(String(v == null ? '' : v).replace(',', '.')) * 100) / 100;
  if (!(n >= 0) || n > 1e9) throw new Error((nom || 'Montant') + ' invalide.');
  return n;
}
function dateValide_(v) {
  const s = String(v || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const d = new Date(s + 'T12:00:00Z');
  return isNaN(d.getTime()) ? '' : s;
}
/** Lundi de la semaine d'une date (aaaa-mm-jj). */
function lundi_(s) {
  const d = new Date((dateValide_(s) || aujourdhui_()) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
function semaine_(v) { const s = dateValide_(v); if (!s) throw new Error('Semaine invalide.'); return lundi_(s); }
// ---------- Discord : un message sur un salon à chaque événement du planning ----------
/* Le lien du webhook est rangé dans Reglages (id « discord_webhook ») et n'est jamais envoyé aux non-admins.
   Code.gs ne fait que préparer les messages (SORTIES_) ; la couche Cloudflare les envoie une fois l'enregistrement réussi. */
let SORTIES_ = [];
const RE_WEBHOOK_ = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
const COULEURS_SECTEUR_ = { intendance: 0x2e6fd1, garde: 0xc0392b, diplomatie: 0x2e9e5b };
const NOMS_SECTEUR_ = { intendance: '🏛 Intendance', garde: '⚔ Garde', diplomatie: '🕊 Diplomatie' };
const JOURS_FR_ = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS_FR_ = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function dateLongue_(d) { const k = new Date(d + 'T12:00:00Z'); return JOURS_FR_[k.getUTCDay()] + ' ' + k.getUTCDate() + (k.getUTCDate() === 1 ? 'er' : '') + ' ' + MOIS_FR_[k.getUTCMonth()] + ' ' + k.getUTCFullYear(); }
const CLES_DISCORD_ = ['discord_webhook', 'discord_depenses'];   // planning, dépenses
const webhookDiscord_ = (cle) => String((lire_('Reglages').find(x => x.id === (cle || 'discord_webhook')) || {}).valeur || '');
let DEPENSES_ = [];
const fmtSeptimes_ = n => (Math.round(n * 100) / 100).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' septime' + (Math.abs(n) >= 2 ? 's' : '');
/** Récapitulatif des sorties du coffre faites pendant une action (une dépense, ou tout un versement de salaires en un seul message). */
function annoncerDepenses_(qui) {
  const deps = DEPENSES_; DEPENSES_ = [];
  if (!deps.length) return;
  const url = webhookDiscord_('discord_depenses');
  if (!url) return;
  const total = deps.reduce((t, d) => t + d.montant, 0), cats = [...new Set(deps.map(d => d.categorie))];
  const titre = '− ' + fmtSeptimes_(total) + ' · ' + (cats.length === 1 ? cats[0] + (deps.length > 1 ? ' (' + deps.length + (cats[0] === 'Salaires' ? ' versements' : ' opérations') + ')' : '') : deps.length + ' dépenses');
  const lignes = deps.length === 1 ? (deps[0].libelle || deps[0].categorie)
    : deps.slice().sort((a, b) => b.montant - a.montant).slice(0, 10).map(d => (d.libelle || d.categorie) + ' — ' + fmtSeptimes_(d.montant)).join('\n') + (deps.length > 10 ? '\n… et ' + (deps.length - 10) + ' autre' + (deps.length - 10 > 1 ? 's' : '') : '');
  const sems = [...new Set(deps.map(d => d.semaine))], fields = [];
  if (sems.length === 1) { const d = new Date(sems[0] + 'T12:00:00Z'), f = new Date(d.getTime() + 6 * 864e5); fields.push({ name: 'Semaine', value: 'du ' + d.getUTCDate() + (d.getUTCMonth() !== f.getUTCMonth() ? ' ' + MOIS_FR_[d.getUTCMonth()] : '') + ' au ' + f.getUTCDate() + ' ' + MOIS_FR_[f.getUTCMonth()], inline: true }); }
  fields.push({ name: 'Par', value: qui.nom, inline: true });
  const appli = String(reglages_().nom_appli || 'Châtellerie').slice(0, 80);
  SORTIES_.push({ url, corps: { username: appli, allowed_mentions: { parse: [] }, embeds: [{
    author: { name: '💸 ' + (deps.length > 1 ? 'Dépenses' : 'Dépense') + ' — ' + appli }, title: titre.slice(0, 250), description: lignes.slice(0, 3500),
    color: 0xc0392b, fields, timestamp: new Date().toISOString() }] } });
}
function annoncerDiscord_(qui, e, quoi, site) {
  const url = webhookDiscord_();
  if (!url) return;
  const quand = (e.recurrence ? (e.recurrence === 'hebdo' ? 'Chaque ' + JOURS_FR_[new Date(e.date + 'T12:00:00Z').getUTCDay()] : 'Chaque mois, le ' + Number(e.date.slice(8)))
      + ' à partir du ' + dateLongue_(e.date) + (e.fin ? ' jusqu\'au ' + dateLongue_(e.fin) : '') : dateLongue_(e.date).replace(/^./, c => c.toUpperCase()))
    + (e.heure ? ' à ' + e.heure.replace(':', 'h') : '');
  const lien = /^https:\/\/[^\s"<>]+$/.test(String(site || '')) ? String(site).split('#')[0] + '#planning' : '';
  const embed = {
    author: { name: quoi === 'modifie' ? 'Événement modifié dans le planning' : 'Nouvel événement dans le planning' },
    title: String(e.titre).slice(0, 250), color: COULEURS_SECTEUR_[e.secteur] || COULEURS_SECTEUR_.intendance,
    fields: [{ name: 'Quand', value: quand.slice(0, 1000), inline: false }, { name: 'Secteur', value: NOMS_SECTEUR_[e.secteur] || NOMS_SECTEUR_.intendance, inline: true }],
    footer: { text: (quoi === 'modifie' ? 'Modifié par ' : 'Ajouté par ') + qui.nom }, timestamp: new Date().toISOString()
  };
  if (e.description) embed.description = String(e.description).slice(0, 2000);
  if (lien) embed.url = lien;
  SORTIES_.push({ url, corps: { username: String(reglages_().nom_appli || 'Planning').slice(0, 80), embeds: [embed], allowed_mentions: { parse: [] } } });
}
function enregistrerDiscord_(qui, a) {
  const cle = CLES_DISCORD_.indexOf(a.cle) >= 0 ? a.cle : 'discord_webhook';
  const url = String(a.url || '').trim();
  if (url && !RE_WEBHOOK_.test(url)) throw new Error('Ce n\'est pas un lien de webhook Discord. Il commence par https://discord.com/api/webhooks/…');
  const o = lire_('Reglages').find(x => x.id === cle) || { id: cle };
  o.valeur = url; ecrire_('Reglages', o);
  const quoi = cle === 'discord_depenses' ? 'des dépenses' : 'du planning';
  journal_(qui.nom, 'Discord', url ? 'Webhook ' + quoi + ' enregistré' : 'Webhook ' + quoi + ' retiré');
  return donnees_(qui);
}
function essaiDiscord_(qui, a) {
  const dep = a && a.cle === 'discord_depenses', url = webhookDiscord_(dep ? 'discord_depenses' : 'discord_webhook');
  if (!url) throw new Error('Enregistrez d\'abord le lien du webhook.');
  SORTIES_.push({ url, essai: true, corps: { username: String(reglages_().nom_appli || 'Planning').slice(0, 80), allowed_mentions: { parse: [] },
    embeds: [{ title: 'Message d\'essai', description: dep ? 'Le trésor est bien relié à ce salon. Chaque dépense (salaires compris) y sera résumée, sans le solde du coffre.' : 'Le planning est bien relié à ce salon. Chaque nouvel événement y sera annoncé.', color: dep ? 0xc0392b : COULEURS_SECTEUR_.intendance, footer: { text: 'Essai lancé par ' + qui.nom } }] } });
  return true;
}
/** Les réglages envoyés au navigateur : le lien du webhook Discord n'est montré qu'aux admins (les autres savent seulement s'il existe). */
function reglagesVisibles_(c) {
  const r = reglages_(), url = r.discord_webhook || '', dep = r.discord_depenses || '';
  delete r.discord_webhook; delete r.discord_depenses;
  r.discord_actif = url ? '1' : ''; r.depenses_actif = dep ? '1' : '';
  if (estAdmin_(c)) { r.discord_webhook = url; r.discord_depenses = dep; }
  return r;
}
function reglages_() {
  const r = Object.assign({}, REGLAGES_DEFAUT);
  lire_('Reglages').forEach(x => { r[x.id] = x.valeur; });
  if (!r.lancement) r.lancement = lundi_(aujourdhui_());
  return r;
}
function journal_(qui, action, detail) {
  try {
    const sh = classeur_().getSheetByName('Journal');
    sh.getRange(sh.getLastRow() + 1, 1, 1, 6).setNumberFormat('@').setValues([[maintenant_(), qui || '', action, String(detail || '').slice(0, 300), TRACE_ ? TRACE_.ref : '', '']]);
    if (TRACE_) TRACE_.journalise = true;
    if (sh.getLastRow() > 4000) sh.deleteRows(2, 500);
  } catch (e) {}
}
function journalListe_() {
  const sh = classeur_().getSheetByName('Journal'), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const d = Math.max(2, n + 2 - 800);
  const sa = classeur_().getSheetByName('Annulations'), na = sa.getLastRow() - 1;
  const annulables = {}; if (na > 0) sa.getRange(2, 1, na, 5).getValues().forEach(r => { if (r[0] && !r[4] && r[3]) annulables[String(r[0])] = true; });
  return sh.getRange(d, 1, n + 2 - d, 6).getValues().map(r => ({ date: String(r[0]), par: String(r[1]), action: String(r[2]), detail: String(r[3]), ref: String(r[4] || ''), annule: String(r[5] || ''),
    annulable: !!(r[4] && annulables[String(r[4])] && !r[5]) })).filter(x => x.action).reverse();
}

// =====================================================================
//  Installation
// =====================================================================
function installer() {
  verrou_(() => {
    MEMO_ = {};
    const ss = classeur_();
    if (!lire_('Grades').length) {
      const T = n => JSON.stringify(PAGES.reduce((o, p) => { if (n[p] !== undefined) o[p] = n[p]; else if (n._ !== undefined) o[p] = n._; return o; }, {}));
      [
        ['jarl', 'Jarl', 100, 0, false, '#d4a73a', T({ _: 2 }), true],
        ['intendant', 'Intendant', 90, 300, false, '#8e44ad', T({ _: 2, admin: 0 }), false],
        ['capitaine', 'Capitaine', 70, 250, true, '#c0392b', T({ garde: 2, missions: 2, salaires: 2, entreprises: 1, thaneries: 1, maisons: 1, citoyennete: 1, tresor: 1, comptes: 1, journal: 1 }), false],
        ['lieutenant', 'Lieutenant', 60, 200, true, '#e67e22', T({ garde: 2, missions: 2, salaires: 1, entreprises: 1, thaneries: 1, maisons: 1, citoyennete: 1, journal: 1 }), false],
        ['percepteur', 'Percepteur', 50, 150, false, '#16a085', T({ entreprises: 2, thaneries: 2, maisons: 2, citoyennete: 2, tresor: 1 }), false],
        ['sergent', 'Sergent', 40, 150, true, '#2980b9', T({ garde: 1, missions: 2, entreprises: 1, maisons: 1, citoyennete: 1 }), false],
        ['garde', 'Garde', 20, 100, true, '#27ae60', T({ garde: 1, missions: 1 }), false],
        ['recrue', 'Recrue', 10, 60, true, '#7f8c8d', T({ missions: 1 }), false],
        ['citoyen', 'Citoyen', 0, 0, false, '#95a5a6', T({}), false]
      ].forEach(g => ecrire_('Grades', { id: g[0], nom: g[1], rang: g[2], salaire: g[3], garde: g[4] ? '1' : '', couleur: g[5], droits: g[6], systeme: g[7] ? '1' : '', modifie_par: 'installation', modifie_le: maintenant_() }));
    }
    if (!lire_('Statuts').length) {
      [['actif', 'En service', true, '#27ae60'], ['conge', 'En congé', false, '#d4a73a'], ['blesse', 'Blessé', true, '#e67e22'], ['suspendu', 'Suspendu', false, '#c0392b']]
        .forEach(s => ecrire_('Statuts', { id: s[0], nom: s[1], paye: s[2] ? '1' : '', couleur: s[3], modifie_par: 'installation', modifie_le: maintenant_() }));
    }
    if (!lire_('Reglages').some(r => r.id === 'lancement')) ecrire_('Reglages', { id: 'lancement', valeur: lundi_(aujourdhui_()) });
    if (!lire_('Comptes').some(c => c.grade === 'jarl')) {
      ecrire_('Comptes', { id: uid_('u'), nom: NOM_JARL_DEPART, grade: 'jarl', statut: 'actif', prime: '0', actif: '1', cree_le: maintenant_(), modifie_par: 'installation', modifie_le: maintenant_() });
    }
    if (!lire_('Bareme').length) { ajouterLignes_('Bareme', baremeDepart_()); PropertiesService.getScriptProperties().setProperty('BAREME_INIT', '1'); }
    journal_('installation', 'Installation', ss.getUrl());
    Logger.log('Base prête : ' + ss.getUrl());
  });
}

// =====================================================================
//  Comptes, connexion, droits
// =====================================================================
function grades_() {
  return lire_('Grades').map(g => {
    let d = {}; try { d = JSON.parse(g.droits || '{}'); } catch (e) { d = {}; }
    const prop = DROITS_NOUVEAUX[g.id] || {};
    // Contraventions (ajoutées le 24/12) : tant que ce n'est pas réglé, un grade de la garde peut verbaliser, les autres ont le même accès qu'à la page Garde
    const defaut = p => p === 'contraventions' && prop[p] === undefined ? (g.garde === '1' ? 2 : d.garde) : prop[p];
    const droits = {}; PAGES.forEach(p => { droits[p] = g.systeme === '1' ? 2 : Math.max(0, Math.min(2, Number(d[p] !== undefined ? d[p] : defaut(p)) || 0)); });
    return { id: g.id, nom: g.nom, rang: Number(g.rang) || 0, salaire: Number(g.salaire) || 0, garde: g.garde === '1', couleur: g.couleur || '#7f8c8d', droits, systeme: g.systeme === '1', echelons: echelons_(g) };
  }).sort((a, b) => b.rang - a.rang);
}
/** Grille salariale d'un grade : salaire de chaque échelon (I, II, III…). Sans grille : le salaire du grade. */
function echelons_(g) {
  let e = []; try { e = JSON.parse(g.echelons || '[]'); } catch (x) { e = []; }
  e = (Array.isArray(e) ? e : []).map(Number).filter(n => n >= 0).slice(0, 10);
  return e.length ? e : [Number(g.salaire) || 0];
}
/** Salaire de base d'un membre selon son grade et son échelon (le dernier échelon si le sien n'existe plus). */
function salaireEchelon_(g, echelon) {
  const e = g.echelons || [g.salaire || 0];
  return e[Math.min(Math.max(1, Math.round(Number(echelon) || 1)), e.length) - 1] || 0;
}
function statuts_() { return lire_('Statuts').map(s => ({ id: s.id, nom: s.nom, paye: s.paye === '1', couleur: s.couleur || '#7f8c8d' })); }
const estJarl_ = c => c.grade === 'jarl';
// ---------- Droits : deux catégories — les admins (tous les droits) et les membres (droits communs, réglés par un admin) ----------
// Les grades restent (salaire, rang, garde, couleur) mais ne décident plus des droits.
const PAGES_ADMIN_ = ['comptes', 'journal', 'admin'];   // administration : jamais plus que la lecture pour un membre
const estAdmin_ = c => estJarl_(c) || c.admin === '1' || gradeTout_(c);
/** Grade à « tous les droits » : toutes les pages en modification, administration comprise (Chambellan, Intendant…). */
function gradeTout_(c) { const g = grades_().find(x => x.id === c.grade); return !!g && PAGES.every(p => g.droits[p] === 2); }
/** Droits par grade (avec exceptions par personne) : remplace la catégorie commune « membres ». */
const modeGrade_ = () => lire_('Reglages').some(x => x.id === 'droits_par_grade' && x.valeur === '1');
const PAGES_OUVERTES_ = { frais: 2 };   // ouvertes à tout le monde, quel que soit le grade (le planning des intendants l'est déjà : il n'a pas de droit)
function exceptions_(c) { let e = {}; try { e = JSON.parse(c.droits_perso || '{}'); } catch (x) { e = {}; } const o = {}; PAGES.forEach(p => { if (e[p] !== undefined && e[p] !== null && e[p] !== '') o[p] = Math.max(0, Math.min(2, Number(e[p]) || 0)); }); return o; }
/** Valider ou refuser une note de frais : les admins et ceux qui gèrent le trésor (Argentière). */
/** Grades qu'un non-admin peut donner et gérer (comptes, promotions) : ceux de la garde, de rang inférieur au sien. null = tous (admin). */
function gradesGerables_(c) {
  if (estAdmin_(c)) return null;
  const gs = grades_(), moi = gs.find(x => x.id === c.grade), r = moi ? moi.rang : 0;
  return gs.filter(g => g.garde && g.rang < r).map(g => g.id);
}
function verifGestionCompte_(qui, cible, grade) {
  const ger = gradesGerables_(qui); if (!ger) return;
  const msg = 'Vous ne pouvez gérer que les comptes de la garde d\'un rang inférieur au vôtre.';
  if (cible && ger.indexOf(cible.grade) < 0) throw new Error(msg);
  if (ger.indexOf(grade) < 0) throw new Error(msg);
}
const peutValiderFrais_ = c => estAdmin_(c) || niveau_(c, 'tresor') >= 2;
/** Droits des membres (comptes non admin), page par page : 0 invisible, 1 lecture, 2 modification. null tant que la bascule n'est pas faite. */
function droitsMembres_() {
  if (modeGrade_()) return null;
  const r = lire_('Reglages').find(x => x.id === 'droits_membres');
  if (!r) return null;
  let d = {}; try { d = JSON.parse(r.valeur || '{}'); } catch (e) { d = {}; }
  const o = {}; PAGES.forEach(p => { o[p] = Math.max(0, Math.min(PAGES_ADMIN_.indexOf(p) >= 0 ? 1 : 2, Number(d[p]) || 0)); });
  return o;
}
/** Bascule (une seule fois) : les comptes dont le grade gérait les comptes ou l'administration deviennent admins ;
 *  les membres voient tout en lecture seule, sauf l'administration, en attendant que les droits soient distribués. */
function migrerDroits_() {
  if (lire_('Reglages').some(x => x.id === 'droits_membres')) return;
  const gs = grades_();
  lire_('Comptes').forEach(c => {
    const g = gs.find(x => x.id === c.grade);
    if (c.admin !== '1' && (estJarl_(c) || (g && (g.droits.admin === 2 || g.droits.comptes === 2)))) { c.admin = '1'; ecrire_('Comptes', c); }
  });
  const d = {}; PAGES.forEach(p => { d[p] = PAGES_ADMIN_.indexOf(p) >= 0 ? 0 : 1; });
  ecrire_('Reglages', { id: 'droits_membres', valeur: JSON.stringify(d) });
}
function niveau_(c, page) {
  if (estJarl_(c) || c.admin === '1') return 2;
  if (PAGES_OUVERTES_[page]) return PAGES_OUVERTES_[page];
  const ex = exceptions_(c);
  if (ex[page] !== undefined) return ex[page];
  const dm = droitsMembres_();
  if (dm) return dm[page] || 0;
  const g = grades_().find(x => x.id === c.grade);   // avant la bascule : droits par grade
  return g ? (g.droits[page] || 0) : 0;
}
function enregistrerDroitsMembres_(qui, a) {
  if (!estAdmin_(qui)) throw new Error('Seul un admin peut changer les droits des membres.');
  const d = {}; PAGES.forEach(p => { d[p] = Math.max(0, Math.min(PAGES_ADMIN_.indexOf(p) >= 0 ? 1 : 2, Number(a.droits && a.droits[p]) || 0)); });
  const ex = droitsMembres_();
  if (ex) PAGES.forEach(p => { if (!(a.droits && p in a.droits)) d[p] = ex[p]; });   // pages non affichées (retirées) : inchangées
  const o = lire_('Reglages').find(x => x.id === 'droits_membres') || { id: 'droits_membres' };
  o.valeur = JSON.stringify(d); ecrire_('Reglages', o);
  journal_(qui.nom, 'Droits des membres', PAGES.filter(p => d[p]).map(p => p + (d[p] === 2 ? ' ✎' : ' 👁')).join(', ') || 'aucune page');
  return donnees_(qui);
}
function comptePublic_(c) {
  return { id: c.id, nom: c.nom, grade: c.grade, statut: c.statut, prime: Number(c.prime) || 0, echelon: Math.max(1, Math.round(Number(c.echelon) || 1)), actif: c.actif === '1', note: c.note, aMdp: !!c.hash, cree_le: c.cree_le, admin: estAdmin_(c) };
}
function hacher_(mdp, sel) {
  let h = sel + '|' + mdp;
  for (let i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + sel, Utilities.Charset.UTF_8));
  return h;
}
function mdpValide_(m) {
  m = String(m || '');
  if (m.length < 4) throw new Error('Le mot de passe doit faire au moins 4 caractères.');
  if (m.length > 100) throw new Error('Mot de passe trop long.');
  return m;
}
function listeConnexion_() {
  const gs = grades_();
  return lire_('Comptes').filter(c => c.actif === '1' && !estDemo_(c)).map(c => ({ nom: c.nom, nouveau: !c.hash, rang: (gs.find(g => g.id === c.grade) || {}).rang || 0 }))
    .sort((a, b) => b.rang - a.rang || a.nom.localeCompare(b.nom, 'fr')).map(x => ({ nom: x.nom, nouveau: x.nouveau }));
}
function connexion_(a) {
  const cle = normal_(a.nom), mdp = String(a.mdp || '');
  if (!cle || !mdp) throw new Error('Indiquez votre nom et votre mot de passe.');
  const cache = CacheService.getScriptCache(), ce = 'essais_' + Utilities.base64EncodeWebSafe(cle).slice(0, 60);
  const essais = Number(cache.get(ce) || 0);
  if (essais >= 5) throw new Error('Trop d\'essais manqués : réessayez dans 10 minutes.');
  return verrou_(() => {
    const c = lire_('Comptes').find(x => x.actif === '1' && !estDemo_(x) && normal_(x.nom) === cle);
    const echec = () => { cache.put(ce, String(essais + 1), 600); throw new Error('Nom ou mot de passe incorrect.'); };
    if (!c) echec();
    let premiere = false;
    if (!c.hash) {
      if (a.confirmation === undefined || a.confirmation === null) throw new Error('PREMIERE: Première connexion : choisissez votre mot de passe et confirmez-le.');
      if (String(a.confirmation) !== mdp) throw new Error('Les deux mots de passe ne sont pas identiques.');
      mdpValide_(mdp);
      c.sel = Utilities.getUuid(); c.hash = hacher_(mdp, c.sel);
      ecrire_('Comptes', c);
      premiere = true;
      journal_(c.nom, 'Première connexion', 'mot de passe choisi');
    } else if (hacher_(mdp, c.sel) !== c.hash) echec();
    cache.remove(ce);
    const jeton = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
    cache.put('s_' + jeton, c.id, DUREE_SESSION);
    return { jeton, premiere };
  });
}
function session_(jeton) {
  if (!jeton || String(jeton).length > 100) throw new Error('SESSION: Connectez-vous.');
  const cache = CacheService.getScriptCache(), id = cache.get('s_' + jeton);
  if (!id) throw new Error('SESSION: Votre session a expiré, reconnectez-vous.');
  const c = lire_('Comptes').find(x => x.id === id && x.actif === '1');
  if (!c) throw new Error('SESSION: Compte introuvable ou désactivé.');
  if (!c.hash) throw new Error('SESSION: Votre mot de passe a été réinitialisé, reconnectez-vous.');
  cache.put('s_' + jeton, id, DUREE_SESSION);
  return c;
}
function monMotDePasse_(c, a) {
  if (hacher_(String(a.ancien || ''), c.sel) !== c.hash) throw new Error('Mot de passe actuel incorrect.');
  const m = mdpValide_(a.nouveau);
  c.sel = Utilities.getUuid(); c.hash = hacher_(m, c.sel);
  ecrire_('Comptes', c);
  journal_(c.nom, 'Mot de passe changé', '');
  return true;
}

/** Tout ce que la page affiche, limité aux pages que le grade permet de voir. */
function donnees_(c) {
  migrerDroits_(); migrerGardes_(); migrerDroitsMembres2_(); migrerTauxEmpire_(); migrerDroitsGrades_(); majDroitsGrades_(); graineRecettes_(); radierImpayes_();   // bascules uniques (ne font rien une fois faites)
  const voit = p => niveau_(c, p) >= 1;
  const gs = grades_(), sts = statuts_();
  const droits = {}; PAGES.forEach(p => { droits[p] = niveau_(c, p); });
  const comptes = lire_('Comptes');
  const d = {
    moi: Object.assign(comptePublic_(c), { droits, jarl: estJarl_(c), supprime: peutSupprimerComptes_(c), sauvegarde: peutSupprimerComptes_(c) || estAdmin_(c), valideFrais: peutValiderFrais_(c), gerables: gradesGerables_(c), annuleur: peutAnnuler_(c) }), droitsMembres: voit('admin') ? droitsMembres_() : null, modeGrade: modeGrade_(),
    grades: gs, statuts: sts, reglages: reglagesVisibles_(c), aujourdhui: aujourdhui_(),
    // la liste des membres (noms, grades) sert partout : missions, salaires…
    membres: comptes.filter(x => x.actif === '1' || voit('comptes')).map(x => {
      const p = comptePublic_(x);
      if (estAdmin_(c)) { p.exceptions = exceptions_(x); p.adminCoche = x.admin === '1'; }
      if (!voit('comptes')) { delete p.note; delete p.aMdp; }
      if (!voit('garde') && !voit('salaires') && !voit('comptes') && x.id !== c.id) delete p.prime;
      return p;
    })
  };
  d.agenda = lire_('Agenda').map(x => Object.assign(sans_(x), { notifier: listeIds_(x.notifier), vus: listeIds_(x.vus) }));
  {   // rappels : événements d'aujourd'hui aux 7 prochains jours (et ceux d'hier), pour le compte connecté, pas encore marqués vus
    const auj = aujourdhui_(), hier = ajoutJours_(auj, -1), fin = ajoutJours_(auj, 7);
    d.rappels = [];
    lire_('Agenda').filter(x => listeIds_(x.notifier).indexOf(c.id) >= 0).forEach(x => {
      const vus = listeIds_(x.vus);
      occurrences_(x, hier, fin).forEach(dt => { if (vus.indexOf(x.recurrence ? c.id + '@' + dt : c.id) < 0) d.rappels.push({ id: x.id, date: dt, heure: x.heure, titre: x.titre, description: x.description, par: x.par, secteur: x.secteur || 'intendance', recurrence: x.recurrence || '' }); });
    });
    d.rappels = d.rappels
      .sort((p, q) => (p.date + p.heure).localeCompare(q.date + q.heure));
  }
  if (voit('frais')) d.frais = lire_('Frais').filter(x => peutValiderFrais_(c) || x.membre === c.id).map(x => Object.assign(sans_(x), { montant: Number(x.montant) || 0 })).sort((a, b) => String(b.le).localeCompare(String(a.le)));
  if (voit('garde') || voit('salaires') || voit('contraventions')) d.gardes = lire_('Gardes').map(sans_);
  if (voit('contraventions')) d.contraventions = lire_('Contraventions').map(x => Object.assign(sans_(x), { montant: Number(x.montant) || 0, participants: json_(x.participants, []), payee: x.payee === '1', saisie: json_(x.saisie, []) })).sort((a, b) => (b.date + b.le).localeCompare(a.date + a.le));
  if (voit('garde')) d.organigramme = organigramme_();
  if (voit('maisons')) d.typesProprio = typesProprio_();
  if (voit('salaires')) d.gardesDepuis = lundiFr_((lire_('Reglages').find(r => r.id === 'gardes_import') || {}).valeur);
  if (voit('missions')) d.missions = lire_('Missions').map(m => Object.assign(sans_(m), { membres: m.membres ? m.membres.split(',') : [] }));
  else d.missions = lire_('Missions').filter(m => (m.membres || '').split(',').indexOf(c.id) >= 0).map(m => Object.assign(sans_(m), { membres: m.membres.split(',') }));
  // la page Bilan a besoin de tout ce qui rapporte ou coûte
  const bil = voit('bilan');
  if (voit('entreprises') || voit('thaneries') || bil) lire_('Etablissements').forEach(e => { if (e.categorie === 'thanerie' && e.entreprises) { const r = entsThanerie_(e); if (r.change) { e.entreprises = JSON.stringify(r.l); ecrire_('Etablissements', e); } } });
  if (voit('entreprises') || voit('thaneries') || bil) d.etablissements = lire_('Etablissements').filter(e => bil || voit(e.categorie === 'thanerie' ? 'thaneries' : 'entreprises')).map(sans_);
  if (voit('entreprises') || voit('thaneries') || bil) d.declarations = lire_('Declarations').map(sans_);
  if (voit('maisons') || bil) d.maisons = lire_('Maisons').map(sans_);
  if (voit('maisons')) {   // entreprises qu'on peut rattacher à un lieu du plan (même sans accès à la page Entreprises)
    const cits = {}; lire_('Citoyens').forEach(x => { cits[x.id] = x.nom; });
    d.entreprisesLieux = lire_('Etablissements').filter(e => e.categorie === 'entreprise')
      .map(e => ({ id: e.id, nom: e.nom, type: e.type, proprietaire: cits[e.proprietaire_id] || e.proprietaire || '', adresse: e.adresse, actif: e.actif, loyer: e.loyer, depuis: e.depuis }));
  }
  if (voit('citoyennete') || bil) {
    d.citoyens = lire_('Citoyens').map(sans_); d.clans = lire_('Clans').map(sans_);
    const cn = {}; d.citoyens.forEach(x => { cn[x.id] = x.nom; });
    d.thanCit = lire_('Etablissements').filter(e => e.categorie === 'thanerie').map(e => ({ id: e.id, nom: e.nom, actif: e.actif, thane: cn[e.proprietaire_id] || e.proprietaire || '' }));
    d.recensements = lire_('Recensements').map(r => Object.assign(sans_(r), { payes: json_(r.payes, []) }));
  }
  else if (voit('entreprises') || voit('thaneries') || voit('maisons') || voit('contraventions')) d.citoyens = lire_('Citoyens').map(x => ({ id: x.id, nom: x.nom, actif: x.actif, fonction: x.fonction, statut: x.statut, ethnie: x.ethnie }));   // pour choisir propriétaires et salariés
  const typesVus = { taxe: voit('entreprises') || voit('thaneries') || bil, loyer_etab: voit('entreprises') || voit('thaneries') || bil, loyer_maison: voit('maisons') || bil, citoyennete: voit('citoyennete') || bil, salaire: voit('salaires') || bil, amende: voit('justice') || bil, taxe_empire: voit('tresor') || bil };
  // loyers des entreprises installées sur un lieu du plan : visibles depuis la page Maisons (carte « Loyers perçus »)
  const entsLieux = {}; if (voit('maisons')) lire_('Maisons').forEach(h => { if (h.etab) entsLieux[h.etab] = true; });
  if (voit('salaires')) d.primes = lire_('Primes').map(x => Object.assign(sans_(x), { montant: Number(x.montant) || 0 }));
  d.paiements = lire_('Paiements').filter(p => typesVus[p.type] || (p.type === 'salaire' && p.cible === c.id) || (p.type === 'loyer_etab' && entsLieux[p.cible])).map(sans_);
  if (voit('tresor') || voit('bilan')) d.tresor = lire_('Tresor').map(sans_);
  donneesPlus_(c, d, voit);
  return d;
}

function enregistrerCompte_(qui, a) {
  const tous = lire_('Comptes');
  const ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  if (a.id && !ex) throw new Error('Compte introuvable.');
  const nom = texte_(a.nom, 40);
  if (!nom) throw new Error('Donnez un nom.');
  if (tous.some(x => x !== ex && x.actif === '1' && normal_(x.nom) === normal_(nom))) throw new Error('Un compte « ' + nom + ' » existe déjà.');
  const gs = grades_(), g = gs.find(x => x.id === String(a.grade));
  if (!g) throw new Error('Choisissez un grade.');
  if ((g.id === 'jarl' || (ex && ex.grade === 'jarl')) && !estJarl_(qui)) throw new Error('Seul le Jarl peut nommer ou modifier un Jarl.');
  if (!statuts_().some(s => s.id === String(a.statut))) throw new Error('Choisissez un statut.');
  verifGestionCompte_(qui, ex, g.id);
  if (niveau_(qui, 'salaires') < 2 && !estAdmin_(qui)) a.prime = ex ? ex.prime : 0;   // la prime reste aux gestionnaires des salaires
  const etaitActif = !ex || ex.actif === '1';
  const o = ex || { id: uid_('u'), cree_le: maintenant_(), hash: '', sel: '' };
  Object.assign(o, { nom, grade: g.id, statut: String(a.statut), prime: montant_(a.prime || 0, 'Prime'), actif: a.actif === false ? '' : '1', note: texte_(a.note, 500), modifie_par: qui.nom, modifie_le: maintenant_() });
  if (a.reinitialiser) { o.hash = ''; o.sel = ''; }
  if (ex && etaitActif !== (o.actif === '1') && !peutSupprimerComptes_(qui)) throw new Error('Seuls le Jarl, le Chambellan et l\'Intendant peuvent supprimer ou rétablir un compte.');
  if (ex && estAdmin_(ex) && !estAdmin_(qui)) throw new Error('Seul un admin peut modifier le compte d\'un admin.');
  const admin = g.id === 'jarl' || (a.admin !== undefined ? !!a.admin : !!(ex && ex.admin === '1'));
  if (admin !== !!(ex && ex.admin === '1') && g.id !== 'jarl' && !estAdmin_(qui)) throw new Error('Seul un admin peut nommer ou retirer un admin.');
  o.admin = admin ? '1' : '';
  if (!tous.some(x => x.actif === '1' && x.grade === 'jarl' && x !== o) && !(o.actif === '1' && o.grade === 'jarl')) throw new Error('Il faut garder au moins un Jarl actif.');
  ecrire_('Comptes', o);
  journal_(qui.nom, ex ? 'Compte modifié' : 'Compte créé', nom + ' (' + g.nom + ')' + (a.reinitialiser ? ' — mot de passe réinitialisé' : '') + (o.actif ? '' : ' — désactivé'));
  return donnees_(qui);
}
/** Bouton « Supprimer le compte » (ou « Rétablir ») : le compte est désactivé, son historique reste dans les registres. */
function supprimerCompte_(qui, a) {
  if (!peutSupprimerComptes_(qui)) throw new Error('Seuls le Jarl, le Chambellan et l\'Intendant peuvent supprimer ou rétablir un compte.');
  const tous = lire_('Comptes'), c = tous.find(x => x.id === String(a.id || ''));
  if (!c) throw new Error('Compte introuvable.');
  const retablir = !!a.retablir;
  if (!retablir) {
    if (c.id === qui.id) throw new Error('Vous ne pouvez pas supprimer votre propre compte.');
    if (c.grade === 'jarl' && !estJarl_(qui)) throw new Error('Seul le Jarl peut supprimer le compte d\'un Jarl.');
    if (c.grade === 'jarl' && !tous.some(x => x !== c && x.actif === '1' && x.grade === 'jarl')) throw new Error('Il faut garder au moins un Jarl actif.');
  } else if (tous.some(x => x !== c && x.actif === '1' && normal_(x.nom) === normal_(c.nom))) throw new Error('Un autre compte actif porte déjà le nom « ' + c.nom + ' ».');
  c.actif = retablir ? '1' : ''; c.modifie_par = qui.nom; c.modifie_le = maintenant_();
  ecrire_('Comptes', c);
  journal_(qui.nom, retablir ? 'Compte rétabli' : 'Compte supprimé', c.nom);
  return donnees_(qui);
}
/** Supprimer (désactiver) ou rétablir un compte : réservé au Jarl, au Chambellan et à l'Intendant. */
const GRADES_SUPPRESSION_ = ['jarl', 'chambellan', 'intendant'];
/** Sauvegardes (Cloudflare) : réservées au Jarl, au Chambellan, à l'Intendant et aux administrateurs. Le téléchargement est noté au journal. */
function autoriserSauvegarde_(qui, a) {
  if (!peutSupprimerComptes_(qui) && !estAdmin_(qui)) throw new Error('Seuls le Jarl, le Chambellan et l\'Intendant peuvent télécharger les sauvegardes.');
  const quoi = { exporterTout: 'Sauvegarde téléchargée', lireSauvegarde: 'Sauvegarde automatique téléchargée', sauvegarderMaintenant: 'Sauvegarde rangée' }[a.quoi];
  if (quoi) journal_(qui.nom, quoi, a.le ? String(a.le).slice(0, 16).replace('T', ' ') : '');
  return true;
}
function peutSupprimerComptes_(qui) {
  const g = grades_().find(x => x.id === qui.grade);
  return GRADES_SUPPRESSION_.indexOf(normal_(qui.grade)) >= 0 || (!!g && GRADES_SUPPRESSION_.indexOf(normal_(g.nom)) >= 0);
}
/** Depuis la page Garde : grade, statut et prime d'un membre. */
function majMembre_(qui, a) {
  const c = lire_('Comptes').find(x => x.id === String(a.id));
  if (!c) throw new Error('Membre introuvable.');
  const g = grades_().find(x => x.id === String(a.grade || c.grade));
  if (!g) throw new Error('Grade inconnu.');
  if ((g.id === 'jarl' || c.grade === 'jarl') && !estJarl_(qui)) throw new Error('Seul le Jarl peut nommer ou modifier un Jarl.');
  if (estAdmin_(c) && !estAdmin_(qui)) throw new Error('Seul un admin peut modifier le compte d\'un admin.');
  if (a.statut && !statuts_().some(s => s.id === String(a.statut))) throw new Error('Statut inconnu.');
  verifGestionCompte_(qui, c, g.id);
  if (niveau_(qui, 'salaires') < 2 && !estAdmin_(qui)) a.prime = undefined;
  Object.assign(c, { grade: g.id, statut: a.statut ? String(a.statut) : c.statut, prime: a.prime !== undefined ? montant_(a.prime, 'Prime') : c.prime, modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Comptes', c);
  journal_(qui.nom, 'Membre modifié', c.nom + ' : ' + g.nom);
  return donnees_(qui);
}

// ---------- Grades, statuts, réglages (Jarl) ----------
function enregistrerGrade_(qui, a) {
  const tous = lire_('Grades');
  const ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  const nom = texte_(a.nom, 40);
  if (!nom) throw new Error('Donnez un nom au grade.');
  if (tous.some(x => x !== ex && normal_(x.nom) === normal_(nom))) throw new Error('Ce grade existe déjà.');
  const droits = {}; PAGES.forEach(p => { droits[p] = Math.max(0, Math.min(2, Number(a.droits && a.droits[p]) || 0)); });
  const o = ex || { id: uid_('g') };
  Object.assign(o, { nom, rang: Math.max(0, Math.min(99, Math.round(Number(a.rang) || 0))), salaire: montant_(a.salaire || 0, 'Salaire'), garde: a.garde ? '1' : '', couleur: /^#[0-9a-f]{6}$/i.test(a.couleur) ? a.couleur : '#7f8c8d', modifie_par: qui.nom, modifie_le: maintenant_() });
  // le salaire du grade est celui du 1er échelon de sa grille
  if (o.echelons) { const e = echelons_(o); e[0] = Number(o.salaire); o.echelons = JSON.stringify(e); }
  if (o.systeme === '1') { o.rang = 100; o.droits = JSON.stringify(PAGES.reduce((x, p) => { x[p] = 2; return x; }, {})); }
  else if (a.droits) o.droits = JSON.stringify(droits);   // les droits par grade ne servent plus (catégories admin / membres) : gardés tels quels
  ecrire_('Grades', o);
  journal_(qui.nom, ex ? 'Grade modifié' : 'Grade créé', nom);
  return donnees_(qui);
}
function supprimerGrade_(qui, a) {
  const g = lire_('Grades').find(x => x.id === String(a.id));
  if (!g) throw new Error('Grade introuvable.');
  if (g.systeme === '1') throw new Error('Le grade de Jarl ne peut pas être supprimé.');
  const n = lire_('Comptes').filter(c => c.grade === g.id).length;
  if (n) throw new Error('Ce grade est encore porté par ' + n + ' compte(s) : changez-leur de grade d\'abord.');
  supprimer_('Grades', [g._ligne]);
  journal_(qui.nom, 'Grade supprimé', g.nom);
  return donnees_(qui);
}
function enregistrerStatut_(qui, a) {
  const tous = lire_('Statuts');
  const ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  const nom = texte_(a.nom, 40);
  if (!nom) throw new Error('Donnez un nom au statut.');
  if (tous.some(x => x !== ex && normal_(x.nom) === normal_(nom))) throw new Error('Ce statut existe déjà.');
  const o = ex || { id: uid_('s') };
  Object.assign(o, { nom, paye: a.paye ? '1' : '', couleur: /^#[0-9a-f]{6}$/i.test(a.couleur) ? a.couleur : '#7f8c8d', modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Statuts', o);
  journal_(qui.nom, ex ? 'Statut modifié' : 'Statut créé', nom);
  return donnees_(qui);
}
function supprimerStatut_(qui, a) {
  const s = lire_('Statuts').find(x => x.id === String(a.id));
  if (!s) throw new Error('Statut introuvable.');
  const n = lire_('Comptes').filter(c => c.statut === s.id).length;
  if (n) throw new Error('Ce statut est encore utilisé par ' + n + ' compte(s).');
  if (lire_('Statuts').length <= 1) throw new Error('Il faut garder au moins un statut.');
  supprimer_('Statuts', [s._ligne]);
  journal_(qui.nom, 'Statut supprimé', s.nom);
  return donnees_(qui);
}
function enregistrerReglages_(qui, a) {
  const r = { taux_defaut: String(Math.min(100, montant_(a.taux_defaut, 'Taux'))), citoyennete: String(montant_(a.citoyennete, 'Citoyenneté')), lancement: lundi_(dateValide_(a.lancement) || reglages_().lancement) };
  const ex = lire_('Reglages');
  Object.keys(r).forEach(k => { const o = ex.find(x => x.id === k) || { id: k }; o.valeur = r[k]; ecrire_('Reglages', o); });
  journal_(qui.nom, 'Réglages', 'taxe ' + r.taux_defaut + ' %, citoyenneté ' + r.citoyennete + ', départ ' + r.lancement);
  return donnees_(qui);
}

// ---------- Compagnie Orientale : les commandes des six compagnies ----------
const COMPAGNIES_ = ['cote-dor', 'tourbevase', 'senchal', 'elegance', 'acier', 'daguefilante', 'frappe'];   // frappe : la frappe de monnaie (même principe, carte à part)
const NOMS_COMPAGNIES_ = { 'cote-dor': 'Compagnie commerciale de la côte d\'Or', tourbevase: 'Comptoir Tourbevase', senchal: 'Consortium des Sucreries de Senchal',
  elegance: 'Élégance Divine, Tailleur Impérial', acier: 'Confrérie de l\'Acier de Cyrodiil', daguefilante: 'Guilde des Armuriers de Daguefilante', frappe: 'Frappe de monnaie' };
/** Commande livrée : le montant accordé entre au coffre, les produits sortent des stocks (si demandé), la carte repart à vide. */
function validerCompagnie_(qui, a) {
  const id = String(a.id || '');
  const o = lire_('Compagnie').find(x => x.id === id);
  if (!o) throw new Error('Aucune commande pour cette compagnie.');
  let lignes = []; try { lignes = JSON.parse(o.lignes || '[]'); } catch (e) { lignes = []; }
  const frappe = id === 'frappe', fois = frappe ? entier_(a.fois || 1, 1, 10000) : 1;   // la frappe peut être répétée plusieurs fois d'un coup
  const base = Number(o.montant) || 0, montant = Math.round(base * fois * 100) / 100;
  lignes = lignes.map(l => ({ produit: l.produit, quantite: (Number(l.quantite) || 0) * fois }));
  if (frappe && Number(o.plafond) > 0 && base > 0) {   // contrat de frappe plafonné : on ne livre que des lots entiers, sans dépasser le plafond
    const maxLots = Math.floor(Number(o.plafond) / base);
    if (fois > maxLots) throw new Error('Le contrat est plafonné à ' + Number(o.plafond) + ' septimes : au plus ' + maxLots + ' lot' + (maxLots > 1 ? 's' : '') + ' (' + fois + ' demandés).');
  }
  if (!lignes.length) throw new Error(frappe ? 'Indiquez d\'abord les ressources à fournir (bouton Modifier).' : 'La commande est vide.');
  if (!(montant > 0)) throw new Error('Indiquez d\'abord le montant accordé (bouton Modifier).');
  {   // la commande n'est validée que si nos stocks la couvrent entièrement : les produits livrés en sortent
    const eqs = lire_('Equipements');
    const modifs = lignes.map(l => {
      const e = eqs.find(x => x.id === l.produit);
      if (!e) throw new Error('Un produit de la commande n\'existe plus dans les stocks.');
      const reste = (Number(e.quantite) || 0) - (Number(l.quantite) || 0);
      if (reste < 0) throw new Error('Stock insuffisant : « ' + e.nom + ' » (' + (Number(e.quantite) || 0) + ' / ' + l.quantite + ').');
      return [e, reste];
    });
    modifs.forEach(([e, reste]) => { e.quantite = String(reste); e.modifie_par = qui.nom; e.modifie_le = maintenant_(); ecrire_('Equipements', e); });
  }
  const nom = NOMS_COMPAGNIES_[id] || id;
  if (frappe) {   // la carte de frappe garde ses ressources et son montant : c'est un barème, pas une commande
    const eqs = lire_('Equipements'), detail = lignes.map(l => l.quantite + ' × ' + ((eqs.find(x => x.id === l.produit) || {}).nom || '?')).join(', ');
    mouvement_(qui, 'entree', 'Frappe de monnaie', montant, 'Frappe de monnaie : ' + fois + ' lot' + (fois > 1 ? 's' : '') + ' contre ' + detail + (o.realise_par ? ' — réalisée par ' + o.realise_par : ''), '', 'cmp-frappe');
    Object.assign(o, { derniere: JSON.stringify({ montant, fois, par: qui.nom, le: maintenant_(), produits: lignes.length, stocks: true }) });
    ecrire_('Compagnie', o);
    journal_(qui.nom, 'Frappe de monnaie', montant + ' septimes au coffre (' + fois + ' lot' + (fois > 1 ? 's' : '') + ')' + ', ressources retirées des stocks : ' + detail);
    return donnees_(qui);
  }
  mouvement_(qui, 'entree', 'Compagnie Orientale', montant, 'Commande livrée — ' + nom + (o.reserve ? ' (contrat réservé à ' + o.reserve + ')' : '') + (o.realise_par ? ' (réalisée par ' + o.realise_par + ')' : ''), '', 'cmp-' + id);
  Object.assign(o, { lignes: '[]', montant: '0', realise_par: '', reserve: '', modifie_par: qui.nom, modifie_le: maintenant_(),
    derniere: JSON.stringify({ montant, par: qui.nom, le: maintenant_(), produits: lignes.length, stocks: true }) });
  ecrire_('Compagnie', o);
  journal_(qui.nom, 'Compagnie Orientale : commande validée', nom + ' — ' + montant + ' septimes au coffre, produits retirés des stocks');
  return donnees_(qui);
}
function enregistrerCompagnie_(qui, a) {
  const id = String(a.id || '');
  if (COMPAGNIES_.indexOf(id) < 0) throw new Error('Compagnie inconnue.');
  const eqs = lire_('Equipements'), vus = {};
  const lignes = (Array.isArray(a.lignes) ? a.lignes : []).slice(0, 30).map(l => {
    const e = eqs.find(x => x.id === String(l && l.produit || ''));
    if (!e) throw new Error('Choisissez un produit des stocks pour chaque ligne.');
    if (vus[e.id]) throw new Error('« ' + e.nom + ' » est demandé deux fois.');
    vus[e.id] = true;
    const o = { produit: e.id, quantite: entier_(l.quantite, 1, 10000000) };
    // Frappe : recette de fonte d'un lingot (ex. 6 minerais d'or + 6 charbons), pour calculer ce qu'il faut fondre
    if (id === 'frappe' && l.minerai && eqs.some(x => x.id === String(l.minerai))) { o.minerai = String(l.minerai); o.parMinerai = entier_(l.parMinerai || 1, 1, 1000); }
    if (id === 'frappe' && l.charbon && eqs.some(x => x.id === String(l.charbon))) { o.charbon = String(l.charbon); o.parCharbon = entier_(l.parCharbon || 1, 1, 1000); }
    return o;
  });
  const o = lire_('Compagnie').find(x => x.id === id) || { id };
  Object.assign(o, { lignes: JSON.stringify(lignes), montant: String(montant_(a.montant || 0, 'Montant')), realise_par: texte_(a.realise_par, 80), modifie_par: qui.nom, modifie_le: maintenant_() });
  if (a.budget !== undefined) o.budget = String(a.budget) === '' ? '' : String(montant_(a.budget, 'Budget alloué'));
  if (a.reserve !== undefined && id !== 'frappe') o.reserve = texte_(a.reserve, 80);
  if (a.plafond !== undefined && id === 'frappe') o.plafond = String(a.plafond).trim() === '' ? '' : String(montant_(a.plafond, 'Plafond du contrat'));
  ecrire_('Compagnie', o);
  journal_(qui.nom, id === 'frappe' ? 'Frappe de monnaie : barème modifié' : 'Compagnie Orientale : commande modifiée', id + ' — ' + lignes.length + ' produit(s), ' + o.montant + ' septimes');
  return donnees_(qui);
}

/** Budget alloué au rachat des ressources d'une compagnie : simple information, fixée en RP. */
function budgetCompagnie_(qui, a) {
  const id = String(a.id || '');
  if (COMPAGNIES_.indexOf(id) < 0) throw new Error('Compagnie inconnue.');
  const o = lire_('Compagnie').find(x => x.id === id) || { id, lignes: '[]', montant: '0' };
  o.budget = String(a.budget == null ? '' : a.budget).trim() === '' ? '' : String(montant_(a.budget, 'Budget alloué'));
  o.modifie_par = qui.nom; o.modifie_le = maintenant_();
  ecrire_('Compagnie', o);
  journal_(qui.nom, 'Compagnie Orientale : budget alloué', (NOMS_COMPAGNIES_[id] || id) + ' — ' + (o.budget === '' ? 'effacé' : o.budget + ' septimes'));
  return donnees_(qui);
}

/** Nom de l'appli, affiché en haut de la page. */
function enregistrerNomAppli_(qui, a) {
  const nom = texte_(a.nom, 60);
  if (!nom) throw new Error('Donnez un nom.');
  const o = lire_('Reglages').find(x => x.id === 'nom_appli') || { id: 'nom_appli' };
  o.valeur = nom; ecrire_('Reglages', o);
  journal_(qui.nom, 'Nom de l\'appli modifié', nom);
  return donnees_(qui);
}

// ---------- Planning des intendants : événements + rappels sur la page d'accueil des comptes notifiés ----------
const SECTEURS_AGENDA_ = ['intendance', 'garde', 'diplomatie'];
const RECURRENCES_ = { hebdo: 'chaque semaine', mensuel: 'chaque mois' };
/** Dates d'un événement (répété ou non) comprises entre de et a (inclus). */
function occurrences_(x, de, a) {
  if (!x.recurrence) return x.date >= de && x.date <= a ? [x.date] : [];
  const l = [], j = new Date(x.date + 'T12:00:00Z');
  for (let d = de > x.date ? de : x.date; d <= a && (!x.fin || d <= x.fin); d = ajoutJours_(d, 1)) {
    const k = new Date(d + 'T12:00:00Z');
    if (x.recurrence === 'hebdo' ? k.getUTCDay() === j.getUTCDay() : k.getUTCDate() === j.getUTCDate()) l.push(d);
  }
  return l;
}
const listeIds_ = v => { try { const l = JSON.parse(v || '[]'); return Array.isArray(l) ? l.map(String) : []; } catch (e) { return []; } };
function enregistrerEvenement_(qui, a) {
  const tous = lire_('Agenda'), ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  if (a.id && !ex) throw new Error('Événement introuvable.');
  const titre = texte_(a.titre, 80);
  if (!titre) throw new Error('Donnez un titre.');
  const date = dateValide_(a.date);
  if (!date) throw new Error('Choisissez une date.');
  const heure = String(a.heure || '').trim();
  if (heure && !/^([01]\d|2[0-3]):[0-5]\d$/.test(heure)) throw new Error('Heure invalide (hh:mm).');
  const comptes = lire_('Comptes').filter(c => c.actif === '1').map(c => c.id);
  const notifier = (Array.isArray(a.notifier) ? a.notifier : []).map(String).filter(id => comptes.indexOf(id) >= 0);
  const secteur = SECTEURS_AGENDA_.indexOf(String(a.secteur || '')) >= 0 ? String(a.secteur) : 'intendance';
  const recurrence = RECURRENCES_[a.recurrence] ? String(a.recurrence) : '';
  const finR = recurrence && a.fin ? dateValide_(a.fin) : '';
  if (finR && finR < date) throw new Error('La date de fin de la répétition est avant la première date.');
  const o = ex || { id: uid_('ev'), par: qui.nom, le: maintenant_(), vus: '[]' };
  // un rappel modifié (date, heure ou titre) réapparaît chez tout le monde
  const change = ex && (ex.date !== date || ex.heure !== heure || ex.titre !== titre || (ex.recurrence || '') !== recurrence);
  Object.assign(o, { date, heure, titre, secteur, recurrence, fin: finR, description: texte_(a.description, 1000), notifier: JSON.stringify(notifier), vus: change ? '[]' : (o.vus || '[]') });
  const avant = ex ? [ex.secteur || 'intendance', ex.fin || ''].join('|') : '';
  ecrire_('Agenda', o);
  // Discord : chaque nouvel événement, et un événement déplacé (date, heure, titre, répétition ou secteur changés)
  if (!ex) annoncerDiscord_(qui, o, 'nouveau', a.site);
  else if (change || avant !== [secteur, finR].join('|')) annoncerDiscord_(qui, o, 'modifie', a.site);
  journal_(qui.nom, ex ? 'Planning : événement modifié' : 'Planning : nouvel événement', date + (heure ? ' ' + heure : '') + (recurrence ? ' (' + RECURRENCES_[recurrence] + ')' : '') + ' — ' + titre + (notifier.length ? ' (' + notifier.length + ' rappel(s))' : ''));
  return donnees_(qui);
}
function supprimerEvenement_(qui, a) {
  const e = trouver_('Agenda', a.id, 'Événement');
  supprimer_('Agenda', [e._ligne]);
  journal_(qui.nom, 'Planning : événement supprimé', e.date + ' — ' + e.titre);
  return donnees_(qui);
}
/** Planning des intendants visible sans connexion (lecture seule, sans les comptes notifiés). */
function planningPublic_() {
  const r = reglages_();
  return { aujourdhui: aujourdhui_(), reglages: { nom_appli: r.nom_appli },
    grades: lire_('Grades').filter(g => /diplomate/i.test(g.nom)).map(g => ({ id: g.id, nom: g.nom, couleur: g.couleur })),
    agenda: lire_('Agenda').map(x => ({ id: x.id, date: x.date, heure: x.heure, titre: x.titre, secteur: x.secteur || 'intendance', recurrence: x.recurrence || '', fin: x.fin || '', description: x.description, notifier: [], vus: [] })) };
}
/** Le compte connecté masque un rappel de sa page d'accueil. */
function rappelVu_(qui, a) {
  const e = lire_('Agenda').find(x => x.id === String(a.id || ''));
  if (!e || listeIds_(e.notifier).indexOf(qui.id) < 0) throw new Error('Rappel introuvable.');
  const cle = e.recurrence ? qui.id + '@' + (dateValide_(a.date) || '') : qui.id, limite = ajoutJours_(aujourdhui_(), -14);
  const vus = listeIds_(e.vus).filter(v => v.indexOf('@') < 0 || v.split('@')[1] >= limite); if (vus.indexOf(cle) < 0) vus.push(cle);
  e.vus = JSON.stringify(vus); ecrire_('Agenda', e);
  return donnees_(qui);
}

// ---------- Taxe à l'Empire (versée chaque semaine depuis le trésor) ----------
/** Facture de la taxe à l'Empire pour une semaine : taux × recette des gains (les entrées, sans retirer les dépenses), hors Compagnie Orientale et frappe de monnaie (non imposées). */
const CATS_HORS_EMPIRE_ = ['Compagnie Orientale', 'Frappe de monnaie', 'Taxe impériale', 'Recettes non imposables'];
function factureEmpire_(semaine) {
  const f = { gains: 0, depenses: 0, compagnie: 0, frappe: 0, autres: 0 };
  lire_('Tresor').forEach(t => {
    if (t.ref === 'report' || (t.date ? lundi_(t.date) : t.semaine) !== semaine) return;
    const m = Number(t.montant) || 0, sortie = t.sens === 'sortie';
    if (t.categorie === 'Compagnie Orientale') { if (!sortie) f.compagnie += m; return; }
    if (t.categorie === 'Frappe de monnaie') { if (!sortie) f.frappe += m; return; }
    if (t.categorie === 'Recettes non imposables') { if (!sortie) f.autres += m; return; }
    if (CATS_HORS_EMPIRE_.indexOf(t.categorie) >= 0) return;
    if (sortie) f.depenses += m; else f.gains += m;
  });
  Object.keys(f).forEach(k => { f[k] = Math.round(f[k] * 100) / 100; });
  f.total = Math.round((f.gains + f.compagnie + f.frappe + f.autres) * 100) / 100;
  f.resultat = f.gains;   // base imposable : la recette des gains seule
  f.taux = Number(reglages_().taux_empire) || 0;
  f.du = Math.max(0, Math.round(f.gains * f.taux) / 100);
  return f;
}
function payerEmpire_(qui, a) {
  const semaine = lundi_(dateValide_(a.semaine) || aujourdhui_());
  const f = factureEmpire_(semaine);   // recalculé ici : le montant envoyé par la page ne fait pas foi
  if (!(f.du > 0)) throw new Error('Rien à verser pour cette semaine (aucune recette des gains imposable).');
  if (a.montant != null && Math.abs(Number(a.montant) - f.du) > 0.01) throw new Error('Les comptes ont changé depuis l\'ouverture de la facture (' + f.du + ' septimes dus) : rouvrez-la.');
  payer_(qui, 'taxe_empire', 'empire', semaine, f.du, 'Taxe à l\'Empire — ' + f.taux + ' % de ' + f.gains + ' de recette des gains (hors Compagnie Orientale et frappe)', '');
  journal_(qui.nom, 'Taxe à l\'Empire versée', f.du + ' (semaine du ' + semaine + ')');
  return donnees_(qui);
}
/** Taux de la taxe à l'Empire fixé à 5 % (une seule fois ; modifiable ensuite avec ✎ %). */
function migrerTauxEmpire_() {
  if (lire_('Reglages').some(x => x.id === 'taux_empire_5')) return;
  const o = lire_('Reglages').find(x => x.id === 'taux_empire') || { id: 'taux_empire' };
  o.valeur = '5'; ecrire_('Reglages', o);
  ecrire_('Reglages', { id: 'taux_empire_5', valeur: maintenant_() });
}
function tauxEmpire_(qui, a) {
  const t = String(Math.min(100, montant_(a.taux, 'Taux')));
  const o = lire_('Reglages').find(x => x.id === 'taux_empire') || { id: 'taux_empire' };
  o.valeur = t; ecrire_('Reglages', o);
  journal_(qui.nom, 'Taxe à l\'Empire', 'taux ' + t + ' %');
  return donnees_(qui);
}

// ---------- Missions ----------
const STATUTS_MISSION = ['prevue', 'en_cours', 'terminee', 'annulee'];
function enregistrerMission_(qui, a) {
  const tous = lire_('Missions');
  const ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  if (a.id && !ex) throw new Error('Mission introuvable.');
  const titre = texte_(a.titre, 80);
  if (!titre) throw new Error('Donnez un titre à la mission.');
  const ids = {}; lire_('Comptes').forEach(c => { ids[c.id] = true; });
  const membres = (Array.isArray(a.membres) ? a.membres : []).map(String).filter((x, i, t) => ids[x] && t.indexOf(x) === i);
  const o = ex || { id: uid_('m') };
  Object.assign(o, { titre, type: texte_(a.type, 40), lieu: texte_(a.lieu, 80), debut: dateValide_(a.debut), fin: dateValide_(a.fin), statut: STATUTS_MISSION.indexOf(a.statut) >= 0 ? a.statut : 'prevue',
    membres: membres.join(','), description: texte_(a.description, 3000), compte_rendu: texte_(a.compte_rendu, 5000), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Missions', o);
  journal_(qui.nom, ex ? 'Mission modifiée' : 'Mission créée', titre);
  return donnees_(qui);
}
function supprimerMission_(qui, a) {
  const m = lire_('Missions').find(x => x.id === String(a.id));
  if (!m) throw new Error('Mission introuvable.');
  supprimer_('Missions', [m._ligne]);
  journal_(qui.nom, 'Mission supprimée', m.titre);
  return donnees_(qui);
}

// ---------- Loyers : prélevés automatiquement chaque semaine ----------
/** Inscrit au trésor le loyer de chaque maison louée et de chaque établissement actif, pour chaque semaine
 *  (semaine en cours comprise) depuis la mise en route des loyers automatiques. */
// ---------- Historique : on ne garde que les 6 dernières semaines ----------
const SEMAINES_HISTORIQUE_ = 6;
/** Efface tout ce qui date d'avant les 6 dernières semaines (semaine en cours comprise). Le solde du trésor est conservé
 *  par une écriture de report ; les retards plus anciens sont oubliés (la date de lancement avance avec la fenêtre). */
function purgerHistorique_() {
  const d = new Date(lundi_(aujourdhui_()) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - 7 * (SEMAINES_HISTORIQUE_ - 1));
  const debut = d.toISOString().slice(0, 10);
  const r = reglages_();
  if (r.purge === debut) return;          // une fois par semaine suffit
  let n = 0;
  const effacer = (table, test) => { const l = lire_(table).filter(test); if (l.length) { supprimer_(table, l.map(x => x._ligne)); n += l.length; } return l; };
  // trésor : les vieilles écritures sont remplacées par un report du solde (le coffre ne change pas)
  const vieux = effacer('Tresor', t => (t.semaine || lundi_(dateValide_(t.date) || debut)) < debut);
  const net = Math.round(vieux.reduce((t, x) => t + (x.sens === 'sortie' ? -1 : 1) * (Number(x.montant) || 0), 0) * 100) / 100;
  if (net) {
    const v = new Date(debut + 'T12:00:00Z'); v.setUTCDate(v.getUTCDate() - 1);
    const veille = v.toISOString().slice(0, 10);
    ecrire_('Tresor', { id: uid_('t'), date: veille, semaine: lundi_(veille), sens: net >= 0 ? 'entree' : 'sortie', categorie: 'Ajustement du coffre', montant: String(Math.abs(net)),
      libelle: 'Report du solde (historique de plus de ' + SEMAINES_HISTORIQUE_ + ' semaines effacé)', ref: 'report', par: 'Automatique', le: maintenant_() });
    n--;
  }
  effacer('Paiements', p => p.semaine < debut);
  effacer('Declarations', x => x.semaine < debut);
  effacer('Primes', x => x.semaine < debut);
  effacer('Frais', x => x.statut !== 'attente' && lundi_(x.date) < debut);
  effacer('Agenda', x => x.date && !(x.recurrence && (!x.fin || lundi_(x.fin) >= debut)) && lundi_(x.recurrence ? x.fin : x.date) < debut);
  effacer('Planning', x => x.semaine < debut);
  effacer('Prets', x => x.etat !== 'prete' && (dateValide_(x.retour) || dateValide_(x.sortie) || debut) < debut);
  effacer('Missions', x => (x.statut === 'terminee' || x.statut === 'annulee') && (dateValide_(x.fin) || dateValide_(x.debut) || debut) < debut);
  purgerJournal_(debut);
  const regler = (id, valeur) => { const o = lire_('Reglages').find(x => x.id === id) || { id }; o.valeur = valeur; ecrire_('Reglages', o); };
  if (!r.lancement || r.lancement < debut) regler('lancement', debut);
  regler('purge', debut);
  if (n > 0) journal_('Automatique', 'Historique', n + ' ligne(s) d\'avant le ' + debut.split('-').reverse().join('/') + ' effacée(s)');
}
/** Journal (Google Sheets) : les lignes sont dans l'ordre ; on retire celles d'avant `debut` (aaaa-mm-jj). */
function purgerJournal_(debut) {
  const sh = classeur_().getSheetByName('Journal'), n = sh.getLastRow() - 1;
  if (n < 1) return;
  const cle = v => { const m = String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; };
  const dates = sh.getRange(2, 1, n, 1).getValues().map(x => cle(x[0]));
  let k = 0; while (k < dates.length && dates[k] && dates[k] < debut) k++;
  if (k) sh.deleteRows(2, k);
}

// ---------- Entreprises fermées : supprimées (carte et historique) au bout de 4 semaines ----------
const JOURS_AVANT_SUPPRESSION_ = 28;
/** Interrupteur de la carte : ouverte / fermée. La date de fermeture lance le compte à rebours de la suppression. */
function ouvrirFermerEntreprise_(qui, a) {
  const e = lire_('Etablissements').find(x => x.id === String(a.id) && x.categorie === 'entreprise');
  if (!e) throw new Error('Entreprise introuvable.');
  const ouvrir = !!a.ouvert;
  Object.assign(e, { actif: ouvrir ? '1' : '', ferme_le: ouvrir ? '' : aujourdhui_(), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Etablissements', e);
  journal_(qui.nom, ouvrir ? 'Entreprise rouverte' : 'Entreprise fermée', e.nom + (ouvrir ? '' : ' (supprimée dans ' + JOURS_AVANT_SUPPRESSION_ + ' jours si elle reste fermée)'));
  return donnees_(qui);
}
/** Supprime les entreprises fermées depuis 4 semaines : leur fiche, leurs déclarations et leurs paiements (le trésor garde ses écritures). */
function supprimerFermees_() {
  const auj = aujourdhui_(), limite = new Date(auj + 'T12:00:00Z');
  limite.setUTCDate(limite.getUTCDate() - JOURS_AVANT_SUPPRESSION_);
  const lim = limite.toISOString().slice(0, 10);
  const fermees = lire_('Etablissements').filter(e => e.categorie === 'entreprise' && e.actif !== '1');
  fermees.filter(e => !dateValide_(e.ferme_le)).forEach(e => { e.ferme_le = auj; ecrire_('Etablissements', e); });   // fermées avant cette fonction : le compte part d'aujourd'hui
  const aSuppr = fermees.filter(e => dateValide_(e.ferme_le) && e.ferme_le <= lim);
  if (!aSuppr.length) return;
  const ids = {}; aSuppr.forEach(e => { ids[e.id] = true; });
  supprimer_('Declarations', lire_('Declarations').filter(d => ids[d.etablissement]).map(d => d._ligne));
  supprimer_('Paiements', lire_('Paiements').filter(p => (p.type === 'taxe' || p.type === 'loyer_etab') && ids[p.cible]).map(p => p._ligne));
  lire_('Maisons').filter(h => ids[h.etab]).forEach(h => { Object.assign(h, { etab: '', proprio_type: '', proprio_id: '', occupant: '', actif: '' }); ecrire_('Maisons', h); });   // le local redevient libre
  supprimer_('Etablissements', aSuppr.map(e => e._ligne));
  journal_('Automatique', 'Entreprises supprimées', aSuppr.map(e => e.nom).join(', ') + ' (fermées depuis ' + JOURS_AVANT_SUPPRESSION_ + ' jours)');
}

function loyersAuto_() {
  migrerDroits_();
  purgerHistorique_();
  supprimerFermees_();
  const r = reglages_(), fin = lundi_(aujourdhui_());
  let depart = r.loyers_auto;
  if (!depart) { depart = fin; ecrire_('Reglages', { id: 'loyers_auto', valeur: depart }); }
  const deja = {};
  lire_('Paiements').forEach(p => { if (p.type === 'loyer_maison' || p.type === 'loyer_etab') deja[p.type + '|' + p.cible + '|' + p.semaine] = true; });
  const auto = { nom: 'Automatique' };
  const suivante = s => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); };
  let n = 0;
  const prelever = (type, o, libelle) => {
    const m = Number(o.loyer) || 0;
    if (o.actif !== '1' || !(m > 0)) return;
    let s = [depart, lundi_(dateValide_(o.depuis) || depart), lundi_(r.lancement), o.auto_depuis ? lundi_(o.auto_depuis) : depart].sort().pop();
    for (let k = 0; s <= fin && k < 520; k++, s = suivante(s)) {
      const cle = type + '|' + o.id + '|' + s;
      if (deja[cle]) continue;
      payer_(auto, type, o.id, s, m, libelle, 'Prélevé automatiquement');
      deja[cle] = true; n++;
    }
  };
  // un lieu occupé par une entreprise : c'est le loyer de l'entreprise qui est prélevé (pas de double loyer)
  // une habitation « à payer aux doléances » n'est pas prélevée : l'occupant vient payer (encaisserLoyerMaison)
  lire_('Maisons').forEach(h => { if (!h.etab && h.paiement !== 'doleance') prelever('loyer_maison', h, 'Loyer ' + h.nom + (h.occupant ? ' (' + h.occupant + ')' : '')); });
  lire_('Etablissements').forEach(e => prelever('loyer_etab', e, 'Loyer ' + e.nom));
  if (n) journal_('Automatique', 'Loyers', n + ' loyer(s) inscrit(s) au trésor');
}

/** Déclencheur automatique : chaque lundi vers 6 h, inscrit les loyers de la semaine, même si personne n'ouvre l'appli. */
function loyersHebdomadaires() { MEMO_ = {}; verrou_(loyersAuto_); }
/** À lancer UNE SEULE FOIS depuis l'éditeur Apps Script (choisir cette fonction puis ▶ Exécuter) : installe le déclencheur du lundi. */
function installerDeclencheurLoyers() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'loyersHebdomadaires').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('loyersHebdomadaires').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(6).inTimezone('Europe/Paris').create();
  loyersHebdomadaires();
  Logger.log('✓ Déclencheur installé : les loyers seront inscrits chaque lundi vers 6 h.');
}

// ---------- Paiements et trésor ----------
function mouvement_(qui, sens, categorie, montant, libelle, semaine, ref) {
  if (sens === 'sortie') {   // pour le récapitulatif Discord des dépenses (sans jamais montrer le solde du coffre)
    const lib = categorie === 'Ajustement du coffre' ? 'Ajustement du coffre' + (String(libelle || '').indexOf(' — ') >= 0 ? ' — ' + String(libelle).split(' — ').slice(1).join(' — ') : '') : String(libelle || '');
    DEPENSES_.push({ categorie: categorie || 'Divers', montant: Number(montant) || 0, libelle: lib, semaine: semaine || lundi_(aujourdhui_()) });
  }
  return ecrire_('Tresor', { id: uid_('t'), date: aujourdhui_(), semaine: semaine || lundi_(aujourdhui_()), sens, categorie, montant: String(montant), libelle: texte_(libelle, 200), ref: ref || '', par: qui.nom, le: maintenant_() });
}
function payer_(qui, type, cible, semaine, montant, libelle, note) {
  if (lire_('Paiements').some(p => p.type === type && p.cible === cible && p.semaine === semaine)) throw new Error('Déjà réglé pour la semaine du ' + semaine.split('-').reverse().join('/') + '.');
  const id = uid_('p');
  const sens = type === 'salaire' || type === 'taxe_empire' ? 'sortie' : 'entree';
  const cat = { taxe: 'Taxes', loyer_etab: 'Loyers', loyer_maison: 'Loyers', citoyennete: 'Citoyenneté', salaire: 'Salaires', amende: 'Amendes', taxe_empire: 'Taxe impériale' }[type];
  const t = mouvement_(qui, sens, cat, montant, libelle, semaine, id);
  return ecrire_('Paiements', { id, type, cible, semaine, montant: String(montant), mouvement: t.id, note: texte_(note, 200), par: qui.nom, le: maintenant_() });
}
function annulerPaiement_(qui, a) {
  const p = lire_('Paiements').find(x => x.id === String(a.id));
  if (!p) throw new Error('Paiement introuvable.');
  const t = lire_('Tresor').find(x => x.id === p.mouvement);
  // une remise groupée (solde de la garde confiée à un responsable) : on retire seulement la part de ce garde
  const partage = t && lire_('Paiements').some(x => x.id !== p.id && x.mouvement === t.id);
  if (t && partage) { t.montant = String(Math.round(((Number(t.montant) || 0) - (Number(p.montant) || 0)) * 100) / 100); ecrire_('Tresor', t); }
  else if (t) supprimer_('Tresor', [t._ligne]);
  const doleance = p.type === 'loyer_maison' && (lire_('Maisons').find(h => h.id === p.cible) || {}).paiement === 'doleance';   // payé aux doléances : on l'efface, il redevient dû
  if ((p.type === 'loyer_maison' || p.type === 'loyer_etab') && !doleance) {
    // loyer automatique : on garde la trace (montant 0) pour qu'il ne soit pas prélevé de nouveau
    const q = lire_('Paiements').find(x => x.id === p.id);
    Object.assign(q, { montant: '0', mouvement: '', note: 'Annulé par ' + qui.nom, par: qui.nom, le: maintenant_() });
    ecrire_('Paiements', q);
    journal_(qui.nom, 'Loyer annulé', p.montant + ' (semaine du ' + p.semaine + ')');
    return donnees_(qui);
  }
  supprimer_('Paiements', [lire_('Paiements').find(x => x.id === p.id)._ligne]);
  if (p.type === 'salaire') lire_('Prets').filter(x => x.retenue_paiement === p.id).forEach(x => { x.retenue_paiement = ''; ecrire_('Prets', x); });   // la retenue redevient à prélever
  journal_(qui.nom, 'Paiement annulé', p.type + ' ' + p.montant + ' (semaine du ' + p.semaine + ')');
  return donnees_(qui);
}
/** Ajuste le solde au montant réellement compté dans le coffre : l'écart est inscrit comme une écriture « Ajustement du coffre ». */
function ajusterSolde_(qui, a) {
  const reel = Math.round(Number(String(a.montant == null ? '' : a.montant).replace(',', '.')) * 100) / 100;
  if (!isFinite(reel) || String(a.montant).trim() === '' || Math.abs(reel) > 1e9) throw new Error('Indiquez le montant compté dans le coffre.');
  const solde = Math.round(lire_('Tresor').reduce((t, x) => t + (x.sens === 'sortie' ? -1 : 1) * (Number(x.montant) || 0), 0) * 100) / 100;
  const ecart = Math.round((reel - solde) * 100) / 100;
  if (!ecart) throw new Error('Le coffre correspond déjà au solde : rien à ajuster.');
  const motif = texte_(a.motif, 150), fr = n => String(n).replace('.', ',');
  mouvement_(qui, ecart > 0 ? 'entree' : 'sortie', 'Ajustement du coffre', Math.abs(ecart),
    'Ajustement du coffre : ' + fr(solde) + ' → ' + fr(reel) + ' (écart ' + (ecart > 0 ? '+' : '') + fr(ecart) + ')' + (motif ? ' — ' + motif : ''), '', '');
  journal_(qui.nom, 'Ajustement du coffre', solde + ' → ' + reel + (motif ? ' — ' + motif : ''));
  return donnees_(qui);
}
function ajouterMouvement_(qui, a) {
  const sens = a.sens === 'sortie' ? 'sortie' : 'entree';
  const m = montant_(a.montant);
  if (!m) throw new Error('Indiquez un montant.');
  const lib = texte_(a.libelle, 200);
  if (!lib) throw new Error('Indiquez un libellé.');
  mouvement_(qui, sens, texte_(a.categorie, 40) || (sens === 'sortie' ? 'Dépenses' : 'Recettes diverses'), m, lib, a.semaine ? semaine_(a.semaine) : '', '');
  journal_(qui.nom, sens === 'sortie' ? 'Dépense' : 'Recette', lib + ' : ' + m);
  return donnees_(qui);
}

// ---------- Salaires ----------
/** Paie les membres demandés (ou tous ceux qui sont payables) pour une semaine. */
/** Prime ponctuelle d'un membre pour une semaine (0 = la retirer). Possible tant que le salaire de la semaine n'est pas versé. */
function primeSemaine_(qui, a) {
  const c = lire_('Comptes').find(x => x.id === String(a.membre || '')) || lire_('Gardes').find(x => x.id === String(a.membre || ''));
  if (!c) throw new Error('Membre introuvable.');
  const semaine = semaine_(a.semaine);
  if (lire_('Paiements').some(p => p.type === 'salaire' && p.cible === c.id && p.semaine === semaine)) throw new Error('Le salaire de cette semaine est déjà versé : annulez le versement pour ajouter une prime.');
  const montant = montant_(a.montant || 0, 'Prime');
  const ex = lire_('Primes').find(x => x.membre === c.id && x.semaine === semaine);
  if (!montant) { if (ex) supprimer_('Primes', [ex._ligne]); journal_(qui.nom, 'Prime retirée', c.nom + ' (semaine du ' + semaine + ')'); return donnees_(qui); }
  const o = ex || { id: uid_('b'), membre: c.id, semaine };
  Object.assign(o, { montant: String(montant), motif: texte_(a.motif, 120), par: qui.nom, le: maintenant_() });
  ecrire_('Primes', o);
  journal_(qui.nom, 'Prime', c.nom + ' : ' + montant + ' septimes, semaine du ' + semaine + (o.motif ? ' — ' + o.motif : ''));
  return donnees_(qui);
}
/** Semaine (lundi) d'une date « jj/mm/aaaa hh:mm ». */
const lundiFr_ = t => { const m = String(t || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? lundi_(m[3] + '-' + m[2] + '-' + m[1]) : ''; };
/** Première semaine où un salaire est dû : départ de l'historique, création du compte, ou incorporation / import de la fiche de garde. */
function debutSalaire_(x, fiche) {
  const cands = [lundi_(reglages_().lancement)];
  if (fiche) { cands.push(lundiFr_((lire_('Reglages').find(r => r.id === 'gardes_import') || {}).valeur)); if (dateValide_(x.incorporation)) cands.push(lundi_(x.incorporation)); }
  else cands.push(lundiFr_(x.cree_le));
  return cands.filter(Boolean).sort().pop();
}
/** Semaines non payées, du début jusqu'à la semaine choisie (incluse). */
function semainesDues_(debut, semaine, payee) {
  const out = [];
  for (let d = new Date(debut + 'T12:00:00Z'); out.length < 60; d.setUTCDate(d.getUTCDate() + 7)) {
    const s = d.toISOString().slice(0, 10);
    if (s > semaine) break;
    if (!payee(s)) out.push(s);
  }
  return out;
}
/** Verse les salaires de la semaine choisie et ceux des semaines passées restés impayés (retards), aux membres demandés ou à tous. */
function payerSalaires_(qui, a) {
  const semaine = semaine_(a.semaine), gs = grades_(), sts = statuts_();
  const cibles = Array.isArray(a.membres) && a.membres.length ? a.membres.map(String) : null;
  const paye = {}; lire_('Paiements').filter(p => p.type === 'salaire').forEach(p => { paye[p.cible + '|' + p.semaine] = true; });
  const primes = lire_('Primes');
  const prime = (id, s) => primes.filter(x => x.membre === id && x.semaine === s).reduce((t, x) => t + (Number(x.montant) || 0), 0);
  let n = 0, total = 0;
  // remise groupée : toute la solde des gardes est confiée à un responsable, une seule sortie du trésor
  const resp = a.responsable ? lire_('Gardes').find(x => x.id === String(a.responsable) && x.statut !== 'parti') : null;
  if (a.responsable && !resp) throw new Error('Choisissez le responsable qui remettra la solde.');
  const lot = [];
  const regler = (id, s, net, libelle, note) => {
    if (!resp) return payer_(qui, 'salaire', id, s, net, libelle, note);
    if (paye[id + '|' + s]) throw new Error('Déjà réglé pour la semaine du ' + s.split('-').reverse().join('/') + '.');
    const p = { id: uid_('p'), type: 'salaire', cible: id, semaine: s, montant: String(net), mouvement: '', note: texte_('Remis à ' + resp.nom, 200), par: qui.nom, le: maintenant_() };
    lot.push(p); return p;
  };
  // verse chaque semaine due ; les retenues sur solde (équipement) sont prélevées une fois, sur le premier versement où elles tiennent
  const verser = (id, nom, titre, base, semaines, compteRetenues) => {
    let retenuesFaites = false;
    semaines.forEach(s => {
      const ps = prime(id, s), m = Math.round((base + ps) * 100) / 100;
      if (!m) return;
      let r = 0; const appliquees = [];
      if (!retenuesFaites && compteRetenues) lire_('Prets').filter(x => x.membre === compteRetenues && Number(x.retenue) > 0 && !x.retenue_paiement).forEach(x => { const v = Number(x.retenue); if (r + v <= m) { r += v; appliquees.push(x); } });
      if (appliquees.length) retenuesFaites = true;
      const net = Math.round((m - r) * 100) / 100;
      const p = regler(id, s, net, 'Salaire de ' + nom + ' (' + titre + ')' + (s !== semaine ? ' — retard, semaine du ' + s.split('-').reverse().join('/') : '') + (ps ? ' + prime de ' + ps : '') + (r ? ' — retenue de ' + r + ' pour équipement' : ''));
      appliquees.forEach(x => { x.retenue_paiement = p.id; ecrire_('Prets', x); });
      n++; total += net;
    });
  };
  const lies = {}; lire_('Gardes').forEach(g => { if (g.compte && g.statut !== 'parti') lies[g.compte] = true; });   // payés par leur fiche de garde
  lire_('Comptes').filter(c => !resp && c.actif === '1' && !lies[c.id] && (!cibles || cibles.indexOf(c.id) >= 0)).forEach(c => {
    const g = gs.find(x => x.id === c.grade), st = sts.find(x => x.id === c.statut);
    if (!g || !st || !st.paye) return;   // tout grade qui a un salaire est payé (garde ou cour)
    const base = salaireEchelon_(g, c.echelon) + (Number(c.prime) || 0);
    verser(c.id, c.nom, g.nom, base, semainesDues_(debutSalaire_(c, false), semaine, s => paye[c.id + '|' + s]), c.id);
  });
  // fiches de la garde : solde de la fiche (le compte associé n'est pas payé une deuxième fois)
  lire_('Gardes').filter(g => g.statut === 'actif' && (!cibles || cibles.indexOf(g.id) >= 0)).forEach(g => {
    verser(g.id, g.nom, g.grade, Number(g.salaire) || 0, semainesDues_(debutSalaire_(g, true), semaine, s => paye[g.id + '|' + s] || (g.compte && paye[g.compte + '|' + s])), g.compte);
  });
  if (!n) throw new Error('Personne à payer pour cette semaine (déjà payés, en congé ou sans salaire).');
  if (resp) {
    total = Math.round(total * 100) / 100;
    const t = mouvement_(qui, 'sortie', 'Salaires', total, 'Solde de la garde remise à ' + resp.nom + ' (' + new Set(lot.map(p => p.cible)).size + ' garde(s), ' + n + ' versement(s))', semaine, 'remise');
    lot.forEach(p => { p.mouvement = t.id; ecrire_('Paiements', p); });
    journal_(qui.nom, 'Salaires : solde de la garde remise', total + ' septimes à ' + resp.nom + ' (' + n + ' versement(s))');
    const d = donnees_(qui); d.remise = t.id; return d;
  }
  journal_(qui.nom, 'Salaires', n + ' versement(s), ' + total + ' septimes, jusqu\'à la semaine du ' + semaine);
  return donnees_(qui);
}
/** Grille salariale : a.grilles = { idGrade: [salaire échelon I, II, …] } (1 à 10 échelons). */
function enregistrerGrille_(qui, a) {
  const grilles = (a && a.grilles) || {};
  let n = 0;
  lire_('Grades').forEach(g => {
    const v = grilles[g.id];
    if (!Array.isArray(v)) return;
    if (g.id === 'jarl' && !estJarl_(qui)) return;   // seul le Jarl touche à la solde du Jarl
    const e = v.slice(0, 10).map((x, i) => montant_(x, 'Salaire (échelon ' + (i + 1) + ')'));
    if (!e.length) throw new Error('Il faut au moins un échelon pour « ' + g.nom + ' ».');
    g.echelons = JSON.stringify(e); g.salaire = String(e[0]); g.modifie_par = qui.nom; g.modifie_le = maintenant_();
    ecrire_('Grades', g); n++;
  });
  journal_(qui.nom, 'Grille salariale', n + ' grade(s) mis à jour');
  return donnees_(qui);
}
/** Échelon d'un membre (1 à 10). */
function changerEchelon_(qui, a) {
  const c = lire_('Comptes').find(x => x.id === String(a.id));
  if (!c) throw new Error('Membre introuvable.');
  if (c.grade === 'jarl' && !estJarl_(qui)) throw new Error('Seul le Jarl peut modifier la solde du Jarl.');
  const e = Math.round(Number(a.echelon));
  if (!(e >= 1 && e <= 10)) throw new Error('Échelon invalide.');
  c.echelon = String(e); c.modifie_par = qui.nom; c.modifie_le = maintenant_();
  ecrire_('Comptes', c);
  journal_(qui.nom, 'Échelon', c.nom + ' : échelon ' + e);
  return donnees_(qui);
}

// ---------- Établissements (entreprises et thaneries) ----------
const categorie_ = c => c === 'thanerie' ? 'thaneries' : 'entreprises';
function pageEtab_(a) { const e = lire_('Etablissements').find(x => x.id === String(a && a.etablissement)); return categorie_(e ? e.categorie : ''); }
function enregistrerEtablissement_(qui, a) {
  const tous = lire_('Etablissements');
  const ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  if (a.id && !ex) throw new Error('Établissement introuvable.');
  const nom = texte_(a.nom, 80);
  if (!nom) throw new Error('Donnez un nom.');
  const cat = a.categorie === 'thanerie' ? 'thanerie' : 'entreprise';
  if (ex && ex.categorie !== cat) throw new Error('Catégorie non modifiable.');
  const taux = String(a.taux == null ? '' : a.taux).trim() === '' ? '' : String(Math.min(100, montant_(a.taux, 'Taux')));
  const o = ex || { id: uid_('e'), categorie: cat };
  Object.assign(o, { nom, type: texte_(a.type, 40), proprietaire: texte_(a.proprietaire, 60), adresse: texte_(a.adresse, 120), taux, loyer: montant_(a.loyer || 0, 'Loyer'),
    depuis: lundi_(dateValide_(a.depuis) || reglages_().lancement), actif: a.actif === false ? '' : '1', note: texte_(a.note, 1000), modifie_par: qui.nom, modifie_le: maintenant_() });
  o.ferme_le = o.actif === '1' ? '' : (dateValide_(o.ferme_le) || aujourdhui_());
  // entreprise dépendant d'une thanerie : ses taxes sont gérées par la thanerie
  if (cat === 'entreprise' && a.thanerie !== undefined) {
    const th = String(a.thanerie || '') && tous.find(x => x.id === String(a.thanerie) && x.categorie === 'thanerie');
    if (a.thanerie && !th) throw new Error('Choisissez la thanerie dont dépend l\'entreprise.');
    o.thanerie = th ? th.id : '';
  }
  // propriétaire et salariés : des citoyens inscrits
  if (a.proprietaire_id !== undefined || Array.isArray(a.salaries)) {
    const cits = lire_('Citoyens');
    if (a.proprietaire_id !== undefined) {
      const pr = String(a.proprietaire_id || '') && cits.find(x => x.id === String(a.proprietaire_id));
      if (a.proprietaire_id && !pr) throw new Error('Propriétaire introuvable parmi les citoyens.');
      o.proprietaire_id = pr ? pr.id : '';
      if (pr) o.proprietaire = pr.nom;
    }
    if (Array.isArray(a.salaries)) {
      const ids = [...new Set(a.salaries.map(String))].filter(id => id !== o.proprietaire_id && cits.some(x => x.id === id)).slice(0, 100);
      o.salaries = JSON.stringify(ids);
    }
  }
  ecrire_('Etablissements', o);
  journal_(qui.nom, ex ? 'Établissement modifié' : 'Établissement ajouté', nom + (o.actif ? '' : ' (fermé)'));
  return donnees_(qui);
}
/** Déclaration des recettes d'une semaine : calcule la taxe (modifiable tant qu'elle n'est pas encaissée). */
/** Détail d'une déclaration de thanerie : [{ id, nom, montant }] = ce que chaque entreprise rattachée a versé à la thanerie (à titre informatif). */
function detail_(v) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 60).map(x => ({ id: texte_(x && x.id, 20), nom: texte_(x && x.nom, 80), montant: montant_(x && x.montant || 0, 'Montant prélevé') })).filter(x => x.nom && x.montant > 0);
}
/** Entreprises rattachées à une thanerie (elles dépendent de la thanerie, pas de la Châtellerie) :
 *  [{ id, nom, type, proprietaire_id, salaries: [id citoyen], actif }]. Les anciennes listes de noms sont converties. */
function entsThanerie_(e) {
  let l = []; try { l = JSON.parse(e.entreprises || '[]'); } catch (x) { l = []; }
  let change = false;
  l = (Array.isArray(l) ? l : []).map(x => { if (typeof x === 'string') { change = true; return { id: uid_('r'), nom: x, type: '', proprietaire_id: '', salaries: [], actif: '1' }; } return x; }).filter(x => x && x.nom);
  return { l, change };
}
/** Ajoute ou modifie une entreprise rattachée à une thanerie. a = { etablissement, ent: { id, nom, type, proprietaire_id, salaries, actif } }. */
function enregistrerEntThanerie_(qui, a) {
  const e = lire_('Etablissements').find(x => x.id === String(a.etablissement));
  if (!e || e.categorie !== 'thanerie') throw new Error('Thanerie introuvable.');
  const { l } = entsThanerie_(e), v = a.ent || {};
  const nom = texte_(v.nom, 80);
  if (!nom) throw new Error('Donnez un nom à l\'entreprise.');
  let o = v.id ? l.find(x => x.id === String(v.id)) : null;
  if (v.id && !o) throw new Error('Entreprise introuvable.');
  if (l.some(x => x !== o && normal_(x.nom) === normal_(nom))) throw new Error('« ' + nom + ' » est déjà rattachée à cette thanerie.');
  if (!o) { if (l.length >= 60) throw new Error('Trop d\'entreprises rattachées.'); o = { id: uid_('r') }; l.push(o); }
  const cits = lire_('Citoyens');
  const pr = v.proprietaire_id ? cits.find(x => x.id === String(v.proprietaire_id)) : null;
  if (v.proprietaire_id && !pr) throw new Error('Propriétaire introuvable parmi les citoyens.');
  const sal = [...new Set((Array.isArray(v.salaries) ? v.salaries : []).map(String))].filter(id => id !== (pr ? pr.id : '') && cits.some(x => x.id === id)).slice(0, 100);
  Object.assign(o, { nom, type: texte_(v.type, 40), proprietaire_id: pr ? pr.id : '', salaries: sal, actif: v.actif === false ? '' : '1' });
  e.entreprises = JSON.stringify(l); e.modifie_par = qui.nom; e.modifie_le = maintenant_();
  ecrire_('Etablissements', e);
  journal_(qui.nom, 'Entreprise rattachée', nom + ' → ' + e.nom + (o.actif ? '' : ' (retirée)'));
  return donnees_(qui);
}
/** Une entreprise de la Châtellerie cesse de dépendre de sa thanerie : elle redevient imposée par la Châtellerie. */
function detacherEntreprise_(qui, a) {
  const tous = lire_('Etablissements'), e = tous.find(x => x.id === String(a.id) && x.categorie !== 'thanerie');
  if (!e) throw new Error('Entreprise introuvable.');
  if (!e.thanerie) throw new Error('Cette entreprise ne dépend d\'aucune thanerie.');
  const th = tous.find(x => x.id === e.thanerie);
  e.thanerie = ''; e.modifie_par = qui.nom; e.modifie_le = maintenant_();
  ecrire_('Etablissements', e);
  journal_(qui.nom, 'Entreprise détachée de sa thanerie', e.nom + (th ? ' ← ' + th.nom : ''));
  return donnees_(qui);
}
const somme_ = l => Math.round(l.reduce((t, x) => t + x.montant, 0) * 100) / 100;
/** Une entreprise nouvelle dans une déclaration rejoint la liste du domaine de la thanerie. */
function retenirEntreprises_(e, det) {
  if (e.categorie !== 'thanerie' || !det.length) return;
  const { l, change } = entsThanerie_(e); let ajout = change;
  det.forEach(x => {
    let o = (x.id && l.find(y => y.id === x.id)) || l.find(y => normal_(y.nom) === normal_(x.nom));
    if (!o && l.length < 60) { o = { id: uid_('r'), nom: x.nom, type: '', proprietaire_id: '', salaries: [], actif: '1' }; l.push(o); ajout = true; }
    if (o) { x.id = o.id; x.nom = o.nom; }
  });
  if (ajout) { e.entreprises = JSON.stringify(l); ecrire_('Etablissements', e); }
}
function declarer_(qui, a) {
  const e = lire_('Etablissements').find(x => x.id === String(a.etablissement));
  if (!e) throw new Error('Établissement introuvable.');
  if (e.thanerie) { const th = lire_('Etablissements').find(x => x.id === e.thanerie); throw new Error(e.nom + ' dépend de la thanerie ' + (th ? th.nom : '') + ' : ses taxes sont gérées par la thanerie.'); }
  const det = detail_(a.detail), semaine = semaine_(a.semaine), recettes = montant_(a.recettes, 'Recettes');   // le détail par entreprise est informatif
  retenirEntreprises_(e, det);
  if (lire_('Paiements').some(p => p.type === 'taxe' && p.cible === e.id && p.semaine === semaine)) throw new Error('La taxe de cette semaine est déjà encaissée : utilisez « Corriger la taxe ».');
  const taux = Number(e.taux !== '' ? e.taux : reglages_().taux_defaut) || 0;
  const taxe = Math.round(recettes * taux) / 100;
  const ex = lire_('Declarations').find(d => d.etablissement === e.id && d.semaine === semaine);
  const o = ex || { id: uid_('d'), etablissement: e.id, semaine };
  Object.assign(o, { recettes: String(recettes), taux: String(taux), taxe: String(taxe), detail: det.length ? JSON.stringify(det) : '', par: qui.nom, le: maintenant_() });
  ecrire_('Declarations', o);
  journal_(qui.nom, 'Déclaration', e.nom + ' : ' + recettes + ' de recettes, taxe ' + taxe + ' (semaine du ' + semaine + ')');
  if (a.encaisser) payer_(qui, 'taxe', e.id, semaine, taxe, 'Taxe ' + e.nom + ' (' + taux + ' % de ' + recettes + ')');
  // citoyenneté des salariés rattachés, payée en même temps et d'avance : pour la semaine suivante (S+1)
  const ids = (Array.isArray(a.citoyens) ? a.citoyens : []).map(String).filter((x, i, t) => t.indexOf(x) === i);
  if (ids.length) {
    const sc = new Date(semaine + 'T12:00:00Z'); sc.setUTCDate(sc.getUTCDate() + 7);
    const semCit = sc.toISOString().slice(0, 10);
    if (niveau_(qui, 'citoyennete') < 2) throw new Error('Vous n\'avez pas le droit d\'encaisser la citoyenneté.');
    const cits = lire_('Citoyens'), deja = {};
    lire_('Paiements').filter(p => p.type === 'citoyennete' && p.semaine === semCit).forEach(p => { deja[p.cible] = true; });
    let n = 0, total = 0;
    ids.forEach(id => {
      const c = cits.find(x => x.id === id);
      if (!c || deja[id]) return;
      const m = montantCit_(c);
      if (!m) return;
      payer_(qui, 'citoyennete', c.id, semCit, m, 'Citoyenneté ' + c.nom + ' (avec la déclaration de ' + e.nom + ')');
      n++; total += m;
    });
    if (n) journal_(qui.nom, 'Citoyenneté', n + ' salarié(s) de ' + e.nom + ', ' + total + ' septimes (semaine du ' + semCit + ', payée d\'avance)');
  }
  return donnees_(qui);
}
/** Corrige une taxe déjà encaissée : recettes déclarées et/ou montant réellement payé (déclaration, paiement et trésor suivent). */
function corrigerTaxe_(qui, a) {
  const e = lire_('Etablissements').find(x => x.id === String(a.etablissement));
  if (!e) throw new Error('Établissement introuvable.');
  const semaine = semaine_(a.semaine);
  const p = lire_('Paiements').find(x => x.type === 'taxe' && x.cible === e.id && x.semaine === semaine);
  if (!p) throw new Error('Aucune taxe encaissée pour cette semaine.');
  const d = lire_('Declarations').find(x => x.etablissement === e.id && x.semaine === semaine);
  const det = detail_(a.detail), recettes = montant_(a.recettes, 'Recettes');   // le détail par entreprise est informatif
  retenirEntreprises_(e, det);
  const taux = d ? Number(d.taux) || 0 : Number(e.taux !== '' ? e.taux : reglages_().taux_defaut) || 0;
  const taxe = Math.round(recettes * taux) / 100;
  const paye = a.montant === '' || a.montant == null ? taxe : montant_(a.montant, 'Montant payé');
  const motif = texte_(a.motif, 200);
  const avant = p.montant;
  const dd = d || { id: uid_('d'), etablissement: e.id, semaine };
  Object.assign(dd, { recettes: String(recettes), taux: String(taux), taxe: String(taxe), detail: det.length ? JSON.stringify(det) : (Array.isArray(a.detail) ? '' : dd.detail || ''), par: qui.nom, le: maintenant_() });
  ecrire_('Declarations', dd);
  const lib = 'Taxe ' + e.nom + ' (' + taux + ' % de ' + recettes + ')' + (paye !== taxe ? ' — montant payé corrigé' : '');
  Object.assign(p, { montant: String(paye), note: texte_('Corrigé par ' + qui.nom + ' le ' + maintenant_() + ' (avant : ' + avant + ')' + (motif ? ' — ' + motif : ''), 200) });
  const t = lire_('Tresor').find(x => x.id === p.mouvement);
  if (t) { Object.assign(t, { montant: String(paye), libelle: lib }); ecrire_('Tresor', t); }
  else { const n = mouvement_(qui, 'entree', 'Taxes', paye, lib, semaine, p.id); p.mouvement = n.id; }
  ecrire_('Paiements', p);
  journal_(qui.nom, 'Taxe corrigée', e.nom + ' (semaine du ' + semaine + ') : ' + avant + ' → ' + paye + (motif ? ' — ' + motif : ''));
  return donnees_(qui);
}
function encaisserEtablissement_(qui, a) {
  const e = lire_('Etablissements').find(x => x.id === String(a.etablissement));
  if (!e) throw new Error('Établissement introuvable.');
  const semaine = semaine_(a.semaine);
  if (a.quoi === 'taxe') {
    const d = lire_('Declarations').find(x => x.etablissement === e.id && x.semaine === semaine);
    if (!d) throw new Error('Pas de déclaration de recettes pour cette semaine.');
    payer_(qui, 'taxe', e.id, semaine, Number(d.taxe), 'Taxe ' + e.nom + ' (' + d.taux + ' % de ' + d.recettes + ')', a.note);
  } else {
    throw new Error('Les loyers sont prélevés automatiquement chaque semaine.');
  }
  journal_(qui.nom, a.quoi === 'taxe' ? 'Taxe encaissée' : 'Loyer encaissé', e.nom + ' (semaine du ' + semaine + ')');
  return donnees_(qui);
}

// ---------- Maisons ----------
function enregistrerMaison_(qui, a) {
  const tous = lire_('Maisons');
  const ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  if (a.id && !ex) throw new Error('Habitation introuvable.');
  const nom = texte_(a.nom, 80);
  if (!nom) throw new Error('Donnez un nom à l\'habitation.');
  const o = ex || { id: uid_('h'), adresse: '', note: '', zone: '', plan: '', reperes: '' };
  const etabs = lire_('Etablissements'), loyer = montant_(a.loyer || 0, 'Loyer');
  const ancienne = o.etab ? etabs.find(e => e.id === o.etab) : null;
  const louee = a.louee === true || a.louee === '1';
  let ent = null;
  if (louee) {
    const libres = typesProprio_(), tl = libres.find(t => t.id === a.proprio_type);
    const type = a.proprio_type === 'entreprise' || tl ? a.proprio_type : 'citoyen';
    if (type === 'entreprise') {
      ent = etabs.find(e => e.id === String(a.etab || '') && e.categorie === 'entreprise');
      if (!ent) throw new Error('Choisissez l\'entreprise propriétaire.');
      Object.assign(o, { proprio_type: 'entreprise', proprio_id: ent.id, etab: ent.id, occupant: '', loyer: '0' });
    } else {
      const proprio = texte_(a.proprietaire, 60);
      if (!proprio) throw new Error(tl ? 'Indiquez le nom (' + tl.nom + ').' : 'Indiquez le nom du propriétaire.');
      const cit = type === 'citoyen' ? lire_('Citoyens').find(c => normal_(c.nom) === normal_(proprio)) : null;
      Object.assign(o, { proprio_type: type, proprio_id: cit ? cit.id : '', etab: '', occupant: cit ? cit.nom : proprio, loyer: String(loyer) });
    }
    if (o.actif !== '1') o.depuis = lundi_(aujourdhui_());   // le prélèvement démarre cette semaine
    o.actif = '1';
  } else Object.assign(o, { actif: '', proprio_type: '', proprio_id: '', etab: '', occupant: '', loyer: String(loyer) });
  Object.assign(o, { nom, portes: String(entier_(a.portes, 0, 999)), tonneaux: String(entier_(a.tonneaux, 0, 999)), modifie_par: qui.nom, modifie_le: maintenant_() });
  if (a.paiement !== undefined) {
    const p = a.paiement === 'doleance' ? 'doleance' : '';
    // retour au prélèvement automatique : il reprend cette semaine, les semaines impayées aux doléances ne sont pas prélevées d'office
    if (p !== (o.paiement || '') && !p) o.auto_depuis = lundi_(aujourdhui_());
    o.paiement = p;
  }
  // le loyer d'une habitation louée par une entreprise est celui de l'entreprise (un seul prélèvement)
  if (ent) { ent.loyer = String(loyer); ent.modifie_par = qui.nom; ent.modifie_le = maintenant_(); ecrire_('Etablissements', ent); }
  if (ancienne && (!ent || ancienne.id !== ent.id)) { ancienne.loyer = '0'; ancienne.modifie_par = qui.nom; ancienne.modifie_le = maintenant_(); ecrire_('Etablissements', ancienne); }
  ecrire_('Maisons', o);
  journal_(qui.nom, ex ? 'Habitation modifiée' : 'Habitation ajoutée', nom + (louee ? ' — louée à ' + (ent ? ent.nom : o.occupant) + ', ' + loyer + ' / semaine' : ' — libre'));
  return donnees_(qui);
}
function supprimerMaison_(qui, a) {
  const h = trouver_('Maisons', a.id, 'Habitation');
  if (h.etab) { const e = lire_('Etablissements').find(x => x.id === h.etab); if (e) { e.loyer = '0'; ecrire_('Etablissements', e); } }
  supprimer_('Maisons', [h._ligne]);
  const plans = lire_('Plans').filter(p => p.maison === h.id).map(p => p._ligne);
  if (plans.length) supprimer_('Plans', plans);
  journal_(qui.nom, 'Habitation supprimée', h.nom);
  return donnees_(qui);
}

/**
 * Zone d'un bâtiment sur le plan de la ville (en % de l'image) :
 *   { f: 'cercle', x, y, r }  centre (x, y), rayon r en % de la largeur
 *   { f: 'rect', x, y, w, h } coin haut gauche, largeur, hauteur
 * zone vide = on efface la zone.
 */
function zoneMaison_(qui, a) {
  const h = lire_('Maisons').find(x => x.id === String(a.id));
  if (!h) throw new Error('Bâtiment introuvable.');
  const z = a.zone, p = v => { const n = Math.round(Number(v) * 100) / 100; if (!(n >= -5 && n <= 105)) throw new Error('Zone hors du plan.'); return n; };
  let zone = '';
  if (z && z.f === 'cercle') {
    const r = p(z.r); if (!(r >= 0.3)) throw new Error('Zone trop petite.');
    zone = JSON.stringify({ f: 'cercle', x: p(z.x), y: p(z.y), r });
  } else if (z && z.f === 'rect') {
    const w = p(z.w), hh = p(z.h); if (!(w >= 0.3 && hh >= 0.3)) throw new Error('Zone trop petite.');
    zone = JSON.stringify({ f: 'rect', x: p(z.x), y: p(z.y), w, h: hh });
  } else if (z) throw new Error('Forme de zone inconnue.');
  Object.assign(h, { zone, modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Maisons', h);
  journal_(qui.nom, zone ? 'Zone tracée sur le plan' : 'Zone effacée du plan', h.nom);
  return donnees_(qui);
}

/** Plan d'une boutique : une image (data:image/…;base64), rangée en morceaux dans la feuille « Plans ». image vide = suppression. */
const MORCEAU_PLAN_ = 45000;
function planMaison_(qui, a) {
  const h = lire_('Maisons').find(x => x.id === String(a.id));
  if (!h) throw new Error('Lieu introuvable.');
  const img = String(a.image || '');
  if (img && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)) throw new Error('Image illisible : choisissez un fichier JPG, PNG ou WebP.');
  if (img.length > 3000000) throw new Error('Image trop lourde (2 Mo maximum).');
  const anciens = lire_('Plans').filter(p => p.maison === h.id).map(p => p._ligne);
  if (anciens.length) supprimer_('Plans', anciens);
  const lignes = [];
  for (let i = 0; i * MORCEAU_PLAN_ < img.length; i++) lignes.push([uid_('pl'), h.id, String(i), img.slice(i * MORCEAU_PLAN_, (i + 1) * MORCEAU_PLAN_)]);
  if (lignes.length) {
    const sh = classeur_().getSheetByName('Plans');
    sh.getRange(sh.getLastRow() + 1, 1, lignes.length, TABLES.Plans.length).setNumberFormat('@').setValues(lignes);
    if (MEMO_.t) delete MEMO_.t.Plans;
  }
  Object.assign(h, { plan: img ? '1' : '', modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Maisons', h);
  journal_(qui.nom, img ? 'Plan de boutique ajouté' : 'Plan de boutique supprimé', h.nom);
  return donnees_(qui);
}
/** Icônes posées sur le plan d'une boutique : tonneaux et portes, avec un nom et qui en a les clés (positions en % de l'image). */
const TYPES_REPERE_ = ['tonneau', 'porte'];
function reperesPlan_(qui, a) {
  const h = lire_('Maisons').find(x => x.id === String(a.id));
  if (!h) throw new Error('Lieu introuvable.');
  const l = Array.isArray(a.reperes) ? a.reperes : [];
  if (l.length > 300) throw new Error('Trop d\'icônes sur ce plan (300 maximum).');
  const pos = v => { const n = Math.round(Number(v) * 100) / 100; if (!(n >= 0 && n <= 100)) throw new Error('Icône hors du plan.'); return n; };
  const propres = l.map(r => {
    if (TYPES_REPERE_.indexOf(r && r.t) < 0) throw new Error('Type d\'icône inconnu.');
    return { id: texte_(r.id, 20) || uid_('r'), t: r.t, x: pos(r.x), y: pos(r.y), nom: texte_(r.nom, 60), cles: texte_(r.cles, 80) };
  });
  Object.assign(h, { reperes: propres.length ? JSON.stringify(propres) : '', modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Maisons', h);
  journal_(qui.nom, 'Plan de boutique modifié', h.nom + ' (' + propres.length + ' icône' + (propres.length > 1 ? 's' : '') + ')');
  return donnees_(qui);
}
function lirePlan_(a) {
  const parts = lire_('Plans').filter(p => p.maison === String(a.id)).sort((x, y) => Number(x.partie) - Number(y.partie));
  return { id: String(a.id), image: parts.map(p => p.donnees).join('') };
}

// ---------- Citoyenneté ----------
/** Montant hebdomadaire d'un citoyen : garde → 0 ; montant propre ; membre d'un clan banneret → tarif des clans ; sinon le tarif normal. */
function montantCit_(c) {
  if (c.garde === '1' || c.cour === '1' || c.thanerie) return 0;   // citoyen d'une thanerie : il paie au thane
  // Le tarif le moins cher qui s'applique l'emporte : défaut, clan banneret, montant propre
  const r = reglages_(), tarifs = [Number(r.citoyennete) || 0];
  if (String(c.montant || '').trim() !== '') tarifs.push(Number(c.montant) || 0);
  if (c.clan) { const k = lire_('Clans').find(x => x.id === c.clan && x.actif === '1'); if (k && k.banneret === '1') tarifs.push(Number(r.citoyennete_clan) || 0); }
  return Math.min.apply(null, tarifs);
}
/** Recense ou modifie un clan ; « membres » = ids des citoyens qui en font partie (les autres en sont retirés). */
function enregistrerClan_(qui, a) {
  const tous = lire_('Clans'), ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  if (a.id && !ex) throw new Error('Clan introuvable.');
  const nom = texte_(a.nom, 60);
  if (!nom) throw new Error('Donnez le nom du clan.');
  if (tous.some(x => x !== ex && x.actif === '1' && normal_(x.nom) === normal_(nom))) throw new Error('Le clan « ' + nom + ' » est déjà recensé.');
  const o = ex || { id: uid_('k'), actif: '1' };
  o.thanerie = '';   // un clan n'est plus rattaché à une thanerie : chaque citoyen l'est (ou non) sur sa fiche
  Object.assign(o, { nom, lieu: texte_(a.lieu, 80), chef: texte_(a.chef, 60), banneret: a.banneret ? '1' : '', note: texte_(a.note, 1000), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Clans', o);
  if (Array.isArray(a.membres)) {
    const ids = a.membres.map(String);
    lire_('Citoyens').forEach(c => {
      const dedans = ids.indexOf(c.id) >= 0;
      if (dedans && c.clan !== o.id) { c.clan = o.id; ecrire_('Citoyens', c); }
      else if (!dedans && c.clan === o.id) { c.clan = ''; ecrire_('Citoyens', c); }
    });
  }
  if (a.tarif !== undefined && String(a.tarif).trim() !== '') {
    const t = String(montant_(a.tarif, 'Citoyenneté des clans bannerets'));
    const g = lire_('Reglages').find(x => x.id === 'citoyennete_clan') || { id: 'citoyennete_clan' };
    if (g.valeur !== t) { g.valeur = t; ecrire_('Reglages', g); }
  }
  journal_(qui.nom, ex ? 'Clan modifié' : 'Clan recensé', nom + (o.banneret === '1' ? ' (banneret)' : '') + (Array.isArray(a.membres) ? ' — ' + a.membres.length + ' membre(s)' : ''));
  return donnees_(qui);
}
function supprimerClan_(qui, a) {
  const k = trouver_('Clans', a.id, 'Clan');
  lire_('Citoyens').filter(c => c.clan === k.id).forEach(c => { c.clan = ''; ecrire_('Citoyens', c); });
  supprimer_('Clans', [k._ligne]);
  journal_(qui.nom, 'Clan supprimé', k.nom);
  return donnees_(qui);
}
/** Carte citoyen d'un garde : créée si besoin (citoyenneté offerte), sinon la carte existante est marquée « garde ». */
function citoyenDuGarde_(qui, g) {
  const cits = lire_('Citoyens'), c = cits.find(x => x.actif === '1' && normal_(x.nom) === normal_(g.nom));
  if (cits.some(x => x.banni === '1' && normal_(x.nom) === normal_(g.nom))) return '';   // banni : pas de carte
  if (c) { if (c.garde !== '1') { c.garde = '1'; c.modifie_par = qui.nom; c.modifie_le = maintenant_(); ecrire_('Citoyens', c); return 'marquee'; } return ''; }
  const debut = lundi_(dateValide_(g.incorporation) || aujourdhui_());
  ecrire_('Citoyens', { id: uid_('c'), nom: g.nom, montant: '', depuis: debut, premiere: dateValide_(g.incorporation) || aujourdhui_(), actif: '1', statut: 'roturier', ethnie: '', fonction: 'Garde', note: '', clan: '', garde: '1', modifie_par: qui.nom, modifie_le: maintenant_() });
  return 'creee';
}
/** Crée (ou marque) les cartes citoyen de tous les gardes en service qui n'en ont pas. */
function citoyensGardes_(qui) {
  let creees = 0, marquees = 0;
  lire_('Gardes').filter(g => g.statut !== 'parti').forEach(g => { const r = citoyenDuGarde_(qui, g); if (r === 'creee') creees++; else if (r === 'marquee') marquees++; });
  journal_(qui.nom, 'Citoyenneté : cartes des gardes', creees + ' créée(s), ' + marquees + ' marquée(s) « garde »');
  const d = donnees_(qui); d.resultat = { creees, marquees }; return d;
}
function enregistrerCitoyen_(qui, a) {
  const tous = lire_('Citoyens');
  const ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  if (a.id && !ex) throw new Error('Citoyen introuvable.');
  const nom = texte_(a.nom, 60);
  if (!nom) throw new Error('Donnez un nom.');
  if (tous.some(x => x !== ex && x.actif === '1' && normal_(x.nom) === normal_(nom))) throw new Error('« ' + nom + ' » est déjà inscrit.');
  const banni = tous.find(x => x !== ex && x.banni === '1' && normal_(x.nom) === normal_(nom));
  if (banni) throw new Error('« ' + banni.nom + ' » est banni de la Châtellerie' + (banni.ban_motif ? ' (' + banni.ban_motif + ')' : '') + '. Levez d\'abord son bannissement.');
  if (ex && ex.banni === '1' && a.actif !== false) throw new Error(ex.nom + ' est banni : levez d\'abord son bannissement pour le réinscrire.');
  const etaitInactif = ex && ex.actif !== '1';
  const o = ex || { id: uid_('c') };
  const depuis = lundi_(dateValide_(a.depuis) || aujourdhui_());
  Object.assign(o, { nom, montant: String(a.montant == null ? '' : a.montant).trim() === '' ? '' : String(montant_(a.montant)), depuis,
    statut: a.statut === 'noble' ? 'noble' : 'roturier', ethnie: texte_(a.ethnie, 40), fonction: texte_(a.fonction, 60), premiere: dateValide_(a.premiere) || depuis,
    actif: a.actif === false ? '' : '1', note: texte_(a.note, 1000), modifie_par: qui.nom, modifie_le: maintenant_() });
  if (a.clan !== undefined) {
    const clan = String(a.clan || '');
    if (clan && !lire_('Clans').some(k => k.id === clan && k.actif === '1')) throw new Error('Clan introuvable.');
    o.clan = clan;
  }
  if (a.garde !== undefined) o.garde = a.garde ? '1' : '';
  if (a.cour !== undefined) o.cour = a.cour ? '1' : '';
  if (a.thanerie !== undefined) {
    const th = String(a.thanerie || '');
    if (th && !lire_('Etablissements').some(e => e.id === th && e.categorie === 'thanerie')) throw new Error('Thanerie introuvable.');
    o.thanerie = th;
  }
  if (o.actif === '1' && etaitInactif) { o.radie = ''; o.reprise = lundi_(aujourdhui_()); }   // réinscrit : les impayés se recomptent depuis cette semaine
  ecrire_('Citoyens', o);
  journal_(qui.nom, ex ? 'Citoyen modifié' : 'Citoyen inscrit', nom);
  return donnees_(qui);
}
/** Encaisse une ou plusieurs semaines de citoyenneté (les semaines choisies, passées comprises). */
function encaisserCitoyennete_(qui, a) {
  const c = lire_('Citoyens').find(x => x.id === String(a.citoyen));
  if (!c) throw new Error('Citoyen introuvable.');
  const semaines = (Array.isArray(a.semaines) ? a.semaines : []).map(semaine_).filter((s, i, t) => t.indexOf(s) === i).sort();
  if (!semaines.length) throw new Error('Choisissez au moins une semaine.');
  if (semaines.length > 52) throw new Error('52 semaines au maximum en une fois.');
  const m = montantCit_(c);
  if (!m) throw new Error(c.nom + ' ne paie pas de citoyenneté (' + (c.garde === '1' ? 'garde' : c.cour === '1' ? 'membre de la cour' : c.thanerie ? 'il paie au thane de sa thanerie' : 'montant à 0') + ').');
  semaines.forEach(s => payer_(qui, 'citoyennete', c.id, s, m, 'Citoyenneté ' + c.nom, a.note));
  journal_(qui.nom, 'Citoyenneté', c.nom + ' : ' + semaines.length + ' semaine(s), ' + (m * semaines.length) + ' septimes');
  return donnees_(qui);
}
/** Radiation automatique : un citoyen qui n'a rien payé les 4 dernières semaines écoulées perd sa carte (il passe dans « Partis »).
 *  Châtellerie : aucun paiement ; thanerie : recensé « non payé » par le thane 4 semaines de suite. Gardes et cour : jamais.
 *  Le compte part de la semaine où il commence à payer (ou de sa réinscription). Vérifié à chaque chargement, une fois par jour. */
const SEMAINES_RADIATION_ = 4;
function radierImpayes_() {
  const jour = aujourdhui_(), g = lire_('Reglages').find(x => x.id === 'radiation_jour');
  if (g && g.valeur === jour) return;
  ecrire_('Reglages', Object.assign(g || { id: 'radiation_jour' }, { valeur: jour }));
  const sc = lundi_(jour), lancement = lundi_(reglages_().lancement);
  const ws = []; for (let i = SEMAINES_RADIATION_; i >= 1; i--) { const d = new Date(sc + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 7 * i); ws.push(d.toISOString().slice(0, 10)); }
  const payes = {}; lire_('Paiements').forEach(p => { if (p.type === 'citoyennete') payes[p.cible + '|' + p.semaine] = true; });
  const recs = {}; lire_('Recensements').forEach(r => { let l = []; try { l = JSON.parse(r.payes || '[]'); } catch (e) {} recs[r.thanerie + '|' + r.semaine] = l; });
  const radies = [];
  lire_('Citoyens').forEach(c => {
    if (c.actif !== '1' || c.garde === '1' || c.cour === '1') return;
    const debut = [lancement, c.depuis ? lundi_(c.depuis) : lancement, c.reprise ? lundi_(c.reprise) : lancement].sort().pop();
    if (ws[0] < debut) return;   // pas encore 4 semaines à payer
    const impaye = c.thanerie ? ws.every(s => recs[c.thanerie + '|' + s] && recs[c.thanerie + '|' + s].indexOf(c.id) < 0)
      : montantCit_(c) > 0 && ws.every(s => !payes[c.id + '|' + s]);
    if (!impaye) return;
    c.actif = ''; c.radie = jour; c.modifie_par = 'Radiation automatique'; c.modifie_le = maintenant_();
    ecrire_('Citoyens', c); radies.push(c.nom);
  });
  if (radies.length) journal_('Radiation automatique', 'Citoyenneté : cartes radiées', radies.length + ' citoyen(s) sans paiement depuis ' + SEMAINES_RADIATION_ + ' semaines : ' + radies.join(', '));
}
/** Réinscrit un citoyen radié (ou parti) : sa carte revient ; le compte des semaines impayées repart de cette semaine. */
function reinscrireCitoyen_(qui, a) {
  const c = lire_('Citoyens').find(x => x.id === String(a.id));
  if (!c) throw new Error('Citoyen introuvable.');
  if (c.banni === '1') throw new Error(c.nom + ' est banni : levez d\'abord son bannissement.');
  if (c.actif === '1') throw new Error(c.nom + ' est déjà inscrit.');
  Object.assign(c, { actif: '1', radie: '', reprise: lundi_(aujourdhui_()), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Citoyens', c);
  journal_(qui.nom, 'Citoyen réinscrit', c.nom);
  return donnees_(qui);
}
/** Bannit un citoyen : sa carte est retirée et il ne peut plus être inscrit tant que le bannissement n'est pas levé. */
function bannirCitoyen_(qui, a) {
  const c = lire_('Citoyens').find(x => x.id === String(a.id));
  if (!c) throw new Error('Citoyen introuvable.');
  if (c.banni === '1') throw new Error(c.nom + ' est déjà banni.');
  const motif = texte_(a.motif, 300);
  if (!motif) throw new Error('Indiquez le motif du bannissement.');
  Object.assign(c, { banni: '1', actif: '', ban_motif: motif, ban_le: aujourdhui_(), ban_par: qui.nom, modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Citoyens', c);
  journal_(qui.nom, 'Citoyen banni', c.nom + ' — ' + motif);
  return donnees_(qui);
}
function leverBannissement_(qui, a) {
  const c = lire_('Citoyens').find(x => x.id === String(a.id));
  if (!c) throw new Error('Citoyen introuvable.');
  if (c.banni !== '1') throw new Error(c.nom + ' n\'est pas banni.');
  Object.assign(c, { banni: '', modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Citoyens', c);
  journal_(qui.nom, 'Bannissement levé', c.nom + ' (motif : ' + (c.ban_motif || '—') + ')');
  return donnees_(qui);
}
/** Le chef d'un clan paie la citoyenneté de ses membres en une fois : une écriture au trésor par semaine pour tout le clan,
 *  un paiement par membre et par semaine (les semaines déjà réglées sont sautées, pas facturées deux fois). */
function encaisserClan_(qui, a) {
  const k = lire_('Clans').find(x => x.id === String(a.clan) && x.actif === '1');
  if (!k) throw new Error('Clan introuvable.');
  const semaines = (Array.isArray(a.semaines) ? a.semaines : []).map(semaine_).filter((s, i, t) => t.indexOf(s) === i).sort();
  if (!semaines.length) throw new Error('Choisissez au moins une semaine.');
  if (semaines.length > 26) throw new Error('26 semaines au maximum en une fois.');
  const ids = (Array.isArray(a.citoyens) ? a.citoyens : []).map(String);
  const membres = lire_('Citoyens').filter(c => c.clan === k.id && c.actif === '1' && ids.indexOf(c.id) >= 0);
  if (!membres.length) throw new Error('Cochez au moins un membre.');
  const payes = lire_('Paiements').filter(p => p.type === 'citoyennete');
  const par = texte_(a.par, 60), note = texte_(a.note, 200);
  let total = 0, n = 0;
  semaines.forEach(s => {
    const dus = membres.map(c => ({ c, m: montantCit_(c) })).filter(x => x.m > 0 && !payes.some(p => p.cible === x.c.id && p.semaine === s));
    if (!dus.length) return;
    const somme = dus.reduce((t, x) => t + x.m, 0);
    const t = mouvement_(qui, 'entree', 'Citoyenneté', somme, 'Citoyenneté — ' + k.nom + ' (' + dus.length + ' membre' + (dus.length > 1 ? 's' : '') + ')' + (par ? ' — payée par ' + par : ''), s, '');
    dus.forEach(x => { ecrire_('Paiements', { id: uid_('p'), type: 'citoyennete', cible: x.c.id, semaine: s, montant: String(x.m), mouvement: t.id, note: note || ('Payé avec le clan ' + k.nom + (par ? ' par ' + par : '')), par: qui.nom, le: maintenant_() }); n++; });
    total += somme;
  });
  if (!n) throw new Error('Rien à encaisser : ces membres ont déjà payé ces semaines (ou ne paient pas de citoyenneté).');
  journal_(qui.nom, 'Citoyenneté du clan', k.nom + ' : ' + n + ' paiement(s) sur ' + semaines.length + ' semaine(s), ' + total + ' septimes' + (par ? ' — payé par ' + par : ''));
  return donnees_(qui);
}

// =====================================================================
//  Données de démonstration (fictives)
//  « demo » : remplit l'appli d'exemples sur les 6 dernières semaines.
//  « viderDemo » : retire tout ce qui a été créé par « demo ».
//  Les comptes de démo ne peuvent pas se connecter.
// =====================================================================
const estDemo_ = x => /^demo/.test(String(x && x.id || ''));

/** Ajoute plusieurs lignes d'un coup (beaucoup plus rapide qu'une par une). */
function ajouterLignes_(nom, objets) {
  if (!objets.length) return;
  const sh = classeur_().getSheetByName(nom), ent = TABLES[nom];
  const v = objets.map(o => ent.map(h => o[h] == null ? '' : (typeof o[h] === 'object' ? JSON.stringify(o[h]) : String(o[h]))));
  if (suivi_(nom)) v.forEach(r => noterModif_(nom, null, r));
  sh.getRange(sh.getLastRow() + 1, 1, v.length, ent.length).setNumberFormat('@').setValues(v);
  if (MEMO_.t) delete MEMO_.t[nom];
}

function demo() {
  verrou_(() => {
    MEMO_ = {};
    if (!lire_('Grades').length) throw new Error('Lance d\'abord « installer ».');
    if (lire_('Comptes').some(estDemo_)) throw new Error('Les données de démo sont déjà là. Lance « viderDemo » pour les retirer avant de recommencer.');
    let graine = 7;
    const hasard = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };
    const entre = (a, b) => Math.round(a + hasard() * (b - a));
    const PAR = 'Démo', LE = maintenant_();
    const sc = lundi_(aujourdhui_());
    const sem = k => { const d = new Date(sc + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7 * k); return d.toISOString().slice(0, 10); };
    const jour = (s, j) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + j); return d.toISOString().slice(0, 10); };
    const S = [sem(-5), sem(-4), sem(-3), sem(-2), sem(-1), sem(0)];   // 6 semaines, la dernière = en cours
    const id = p => 'demo' + p + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    const gs = grades_(), sal = g => (gs.find(x => x.id === g) || {}).salaire || 0, garde = g => !!(gs.find(x => x.id === g) || {}).garde;
    const sts = statuts_(), paye = st => !!(sts.find(x => x.id === st) || {}).paye;
    const comptes = [], missions = [], etabs = [], decls = [], maisons = [], citoyens = [], paiements = [], tresor = [];

    // Paiement + mouvement au trésor
    const payer = (type, cible, semaine, montant, libelle) => {
      const pid = id('p'), tid = id('t');
      const sens = type === 'salaire' ? 'sortie' : 'entree';
      const cat = { taxe: 'Taxes', loyer_etab: 'Loyers', loyer_maison: 'Loyers', citoyennete: 'Citoyenneté', salaire: 'Salaires', amende: 'Amendes' }[type];
      tresor.push({ id: tid, date: jour(semaine, entre(0, 4)), semaine, sens, categorie: cat, montant: String(montant), libelle, ref: pid, par: PAR, le: LE });
      paiements.push({ id: pid, type, cible, semaine, montant: String(montant), mouvement: tid, note: '', par: PAR, le: LE });
    };
    const mouv = (sens, categorie, montant, libelle, semaine) => tresor.push({ id: id('t'), date: jour(semaine, entre(0, 4)), semaine, sens, categorie, montant: String(montant), libelle, ref: '', par: PAR, le: LE });

    // ---------- Personnel ----------
    [
      ['Dame Helga', 'intendant', 'actif', 0, 'Tient les registres du trésor.'],
      ['Hrolf Main-de-Fer', 'capitaine', 'actif', 50, 'Capitaine de la garde depuis dix hivers.'],
      ['Brynja la Rousse', 'lieutenant', 'actif', 20, ''],
      ['Aldric le Percepteur', 'percepteur', 'actif', 0, 'Collecte les taxes du port.'],
      ['Torvald Œil-de-Corbeau', 'sergent', 'actif', 10, ''],
      ['Eirik', 'garde', 'actif', 0, ''],
      ['Solveig', 'garde', 'actif', 15, 'Meilleure archère de la garde.'],
      ['Gunnar le Grand', 'garde', 'blesse', 0, 'Blessé à la jambe lors de l\'escorte du convoi.'],
      ['Ingrid', 'garde', 'conge', 0, 'En congé chez sa famille, à Rorikbourg.'],
      ['Kjell', 'recrue', 'actif', 0, ''],
      ['Astrid', 'recrue', 'actif', 0, ''],
      ['Ulfric Pied-Léger', 'garde', 'suspendu', 0, 'Suspendu : ivre pendant son tour de garde.']
    ].forEach(c => comptes.push({ id: id('u'), nom: c[0], grade: c[1], statut: c[2], prime: String(c[3]), hash: '', sel: '', actif: '1', note: c[4], cree_le: LE, modifie_par: PAR, modifie_le: LE }));
    const qui = n => comptes.find(c => c.nom.indexOf(n) === 0).id;

    // Soldes versés les 5 semaines passées (pas la semaine en cours)
    S.slice(0, 5).forEach((s, i) => comptes.forEach(c => {
      if (!garde(c.grade) || !paye(c.statut)) return;
      if (c.nom === 'Gunnar le Grand' && i < 2) return;
      const m = sal(c.grade) + Number(c.prime);
      if (m > 0) payer('salaire', c.id, s, m, 'Solde de ' + c.nom);
    }));

    // ---------- Missions ----------
    [
      ['Patrouille des remparts', 'Patrouille', 'Remparts nord', 0, 0, 'en_cours', ['Torvald', 'Eirik', 'Kjell'], 'Ronde de nuit, relève toutes les quatre heures.', ''],
      ['Escorte du convoi de minerai', 'Escorte', 'Route de Roche-Noire', -2, -2, 'terminee', ['Hrolf', 'Gunnar', 'Solveig'], 'Escorter les chariots jusqu\'au port.', 'Embuscade de bandits au gué. Deux bandits arrêtés, Gunnar blessé. Le minerai est arrivé intact.'],
      ['Enquête sur les vols au port', 'Enquête', 'Comptoir du Port', -1, 1, 'en_cours', ['Brynja', 'Solveig'], 'Des caisses disparaissent la nuit. Interroger les dockers.', ''],
      ['Garde de la porte du Val', 'Garde de porte', 'Porte du Val', 1, 1, 'prevue', ['Astrid', 'Eirik'], '', ''],
      ['Entraînement des recrues', 'Entraînement', 'Cour du château', 2, 2, 'prevue', ['Torvald', 'Kjell', 'Astrid'], 'Maniement du bouclier et de la lance.', ''],
      ['Arrestation du contrebandier Vigge', 'Arrestation', 'Pêcheries', -3, -3, 'annulee', ['Hrolf', 'Brynja'], '', 'Le suspect a fui par la mer avant notre arrivée.']
    ].forEach(m => missions.push({ id: id('m'), titre: m[0], type: m[1], lieu: m[2], debut: jour(sc, 7 * m[3] + 1), fin: jour(sc, 7 * m[4] + 4), statut: m[5], membres: m[6].map(qui).join(','), description: m[7], compte_rendu: m[8], modifie_par: PAR, modifie_le: LE }));

    // ---------- Entreprises et thaneries ----------
    // [catégorie, nom, type, propriétaire, adresse, taux, loyer, actif, recettes min-max, semaines oubliées]
    const taux = Number(reglages_().taux_defaut) || 10;
    [
      ['entreprise', 'La Jument Pie', 'Auberge', 'Hulda', 'Place du Marché', '', 40, '1', [300, 520], []],
      ['entreprise', 'Forge Hardi', 'Forge', 'Adrianne', 'Rue des Enclumes', '12', 30, '1', [250, 400], [3]],
      ['entreprise', 'Herboristerie Racine-Vive', 'Herboriste', 'Arcadia', 'Ruelle des Simples', '', 15, '1', [80, 150], [1, 4]],
      ['entreprise', 'Comptoir du Port', 'Négoce', 'Avulstein', 'Quai Est', '8', 60, '1', [600, 1100], [4]],
      ['entreprise', 'Écuries du Val', 'Écurie', 'Skulvar', 'Porte du Val', '', 20, '', [0, 0], []],
      ['thanerie', 'Ferme de Bois-Clair', 'Ferme', 'Thane Ronald', 'Vallon de Bois-Clair', '5', 0, '1', [200, 300], [], ['Moulin de Bois-Clair', 'Laiterie Hautepré', 'Grange aux Blés']],
      ['thanerie', 'Mine de Roche-Noire', 'Mine', 'Thane Ogmund', 'Roche-Noire', '15', 25, '1', [500, 800], [2, 3, 4], ['Fonderie Noire', 'Taverne du Puits', 'Échoppe du Mineur', 'Charbonnerie Ogmund']],
      ['thanerie', 'Pêcheries de Faillaise', 'Pêcherie', 'Thane Orla', 'Anse des Mouettes', '', 10, '1', [150, 260], [4], ['Fumoir de l\'Anse', 'Chantier des Barques']]
    ].forEach(e => {
      const o = { id: id('e'), categorie: e[0], nom: e[1], type: e[2], proprietaire: e[3], adresse: e[4], taux: e[5], loyer: String(e[6]), depuis: S[0], actif: e[7], note: e[7] ? '' : 'Fermée depuis l\'incendie.', entreprises: '', modifie_par: PAR, modifie_le: LE };
      const ents = (e[10] || []).map(nom => ({ id: id('r'), nom, type: '', proprietaire_id: '', salaries: [], actif: '1' }));
      if (ents.length) o.entreprises = JSON.stringify(ents);
      // une thanerie déclare ce qu'elle a prélevé à chacune de ses entreprises
      const decoupe = r => { const n = ents; if (!n.length) return ''; const p = n.map(() => 1 + hasard() * 3), tp = p.reduce((a, b) => a + b, 0); let reste = r; return JSON.stringify(n.map((x, j) => { const m = j === n.length - 1 ? reste : Math.round(r * p[j] / tp); reste -= m; return { id: x.id, nom: x.nom, montant: m }; })); };
      etabs.push(o);
      if (!e[7]) return;
      const tx = Number(e[5] !== '' ? e[5] : taux);
      S.forEach((s, i) => {
        const oubli = e[9].indexOf(i) >= 0, cour = i === 5;
        if (oubli) {
          if (i === 4 && e[1] === 'Comptoir du Port') { const r = entre(e[8][0], e[8][1]); decls.push({ id: id('d'), etablissement: o.id, semaine: s, recettes: String(r), taux: String(tx), taxe: String(Math.round(r * tx) / 100), par: PAR, le: LE }); }
          return;   // semaine non déclarée / non payée → retard
        }
        if (cour && hasard() < 0.4) return;    // pas encore déclaré cette semaine
        const r = entre(e[8][0], e[8][1]), t = Math.round(r * tx) / 100;
        decls.push({ id: id('d'), etablissement: o.id, semaine: s, recettes: String(r), taux: String(tx), taxe: String(t), detail: decoupe(r), par: PAR, le: LE });
        if (!(cour && hasard() < 0.5)) payer('taxe', o.id, s, t, 'Taxe ' + o.nom + ' (' + tx + ' % de ' + r + ')');
        if (e[6] > 0 && !(cour && hasard() < 0.5)) payer('loyer_etab', o.id, s, e[6], 'Loyer ' + o.nom);
      });
    });

    // ---------- Maisons ----------
    [
      ['Maison du Pont', 'Pont de pierre', 'Sigrid', 12, [0, 1, 2, 3, 4, 5]],
      ['Maison aux Volets Bleus', 'Rue Basse', 'Famille Olafsson', 15, [0, 1, 2, 3, 4]],
      ['Chaumière du Moulin', 'Chemin du Moulin', 'Hakon le Meunier', 8, [0, 1, 2]],
      ['Maison de la Tour', 'Rue de la Tour', 'Freydis', 20, [0, 1, 2, 3, 4, 5]],
      ['Masure du Quai', 'Quai Ouest', 'Bjorn le Pêcheur', 6, [0]],
      ['Maison du Tanneur', 'Rue des Peaux', '', 10, []]
    ].forEach(h => {
      const o = { id: id('h'), nom: h[0], adresse: h[1], occupant: h[2], loyer: String(h[3]), depuis: S[0], actif: h[2] ? '1' : '', note: h[2] ? '' : 'Vide depuis le départ du tanneur.', modifie_par: PAR, modifie_le: LE };
      maisons.push(o);
      h[4].forEach(i => payer('loyer_maison', o.id, S[i], h[3], 'Loyer ' + o.nom + (h[2] ? ' (' + h[2] + ')' : '')));
    });

    // ---------- Citoyenneté ----------
    // [nom, montant ('' = défaut), semaines payées (index dans S, 6+ = à l'avance), actif, note, statut, ethnie, fonction, première citoyenneté]
    const cit = Number(reglages_().citoyennete) || 20;
    [
      ['Sigrid', '', [0, 1, 2, 3, 4, 5], '1', '', 'roturier', 'Nordique', 'Tisserande', '2019-03-11'],
      ['Hakon le Meunier', '', [0, 1, 2], '1', 'Promet de payer à la moisson.', 'roturier', 'Nordique', 'Meunier', '2015-06-02'],
      ['Freydis', '', [0, 1, 2, 3, 4, 5, 6, 7, 8], '1', 'A payé un mois d\'avance.', 'noble', 'Nordique', 'Dame de compagnie', '2012-09-20'],
      ['Bjorn le Pêcheur', '10', [0], '1', 'Montant réduit : veuf avec quatre enfants.', 'roturier', 'Nordique', 'Pêcheur', '2020-04-14'],
      ['Thorgrim', '', [0, 1, 2, 3, 4], '1', '', 'roturier', 'Nordique', 'Forgeron', '2018-01-08'],
      ['Ingvar Olafsson', '', [0, 1, 2, 3, 4, 5], '1', '', 'roturier', 'Nordique', 'Fermier', '2016-07-30'],
      ['Ragnhild', '', [], '1', 'Arrivée récemment, n\'a encore rien payé.', 'roturier', 'Bréton', 'Herboriste', ''],
      ['J\'zargo-ri', '', [0, 1, 2, 3, 4, 5], '1', 'Caravanier installé en ville.', 'roturier', 'Khajiit', 'Marchand', '2023-02-17'],
      ['Valerius Aurelius', '30', [0, 1, 2, 3, 4, 5, 6], '1', '', 'noble', 'Impérial', 'Négociant', '2021-11-03'],
      ['Vigge', '', [0, 1], '', 'Parti — recherché pour contrebande.', 'roturier', 'Nordique', 'Docker', '']
    ].forEach(c => {
      const o = { id: id('c'), nom: c[0], montant: c[1], depuis: S[0], actif: c[3], note: c[4], statut: c[5], ethnie: c[6], fonction: c[7], premiere: c[8] || S[0], modifie_par: PAR, modifie_le: LE };
      citoyens.push(o);
      const m = c[1] !== '' ? Number(c[1]) : cit;
      c[2].forEach(i => payer('citoyennete', o.id, i < 6 ? S[i] : jour(S[5], 7 * (i - 5)), m, 'Citoyenneté ' + o.nom));
    });

    // ---------- Trésor : autres mouvements ----------
    mouv('entree', 'Fonds de départ', 8000, 'Dotation du Jarl pour l\'ouverture du registre', S[0]);
    mouv('sortie', 'Équipement', 420, 'Achat de cottes de mailles (6)', S[1]);
    mouv('entree', 'Amendes', 75, 'Amende : rixe à La Jument Pie', S[2]);
    mouv('sortie', 'Entretien', 180, 'Réparation de la porte du Val', S[3]);
    mouv('sortie', 'Soins', 60, 'Guérisseur pour Gunnar', S[3]);
    mouv('entree', 'Amendes', 120, 'Contrebande saisie au port', S[4]);
    mouv('sortie', 'Vivres', 95, 'Rations de la garde', S[5]);

    // ---------- Justice ----------
    const bar = lire_('Bareme'), B = n => bar.find(b => b.nom === n) || { id: '', nom: n, amende: '0', prison: '0' };
    const affaires = [], detentions = [], avis = [], annonces = [], rapports = [], equipements = [], prets = [], planning = [];
    // [jours avant aujourd'hui, personne, [infractions], agent, lieu, statut, payée, description]
    [
      [20, 'Bjorn le Pêcheur', ['Ivresse sur la voie publique'], 'Eirik', 'Quai Ouest', 'jugee', true, 'Chantait à tue-tête sur le quai en pleine nuit.'],
      [16, 'Rorik Main-Leste', ['Vol à la tire', 'Refus d\'obtempérer'], 'Solveig', 'Place du Marché', 'jugee', false, 'Pris la main dans la bourse d\'un marchand, a tenté de fuir.'],
      [12, 'Vigge', ['Contrebande'], 'Hrolf Main-de-Fer', 'Pêcheries', 'ouverte', false, 'Caisses de vin de Cyrodiil non déclarées.'],
      [9, 'Thorgrim', ['Trouble à l\'ordre public'], 'Torvald Œil-de-Corbeau', 'La Jument Pie', 'jugee', true, 'Rixe à l\'auberge, une table brisée.'],
      [5, 'Halvar le Borgne', ['Coups et blessures', 'Arme dégainée en ville'], 'Brynja la Rousse', 'Rue des Enclumes', 'jugee', false, 'A blessé un apprenti forgeron au couteau.'],
      [2, 'Ysolda des Docks', ['Fraude aux taxes'], 'Aldric le Percepteur', 'Comptoir du Port', 'ouverte', false, 'Recettes sous-déclarées trois semaines de suite.']
    ].forEach(x => {
      const inf = x[2].map(n => { const b = B(n); return { id: b.id, nom: n, n: 1, amende: Number(b.amende) || 0, prison: Number(b.prison) || 0 }; });
      const o = { id: id('a'), date: jour(aujourdhui_(), -x[0]), personne: x[1], infractions: JSON.stringify(inf), amende: String(inf.reduce((t, i) => t + i.amende, 0)), prison: String(inf.reduce((t, i) => t + i.prison, 0)),
        agent: x[3], lieu: x[4], description: x[7], statut: x[5], modifie_par: PAR, modifie_le: LE };
      affaires.push(o);
      if (x[6]) payer('amende', o.id, lundi_(o.date), Number(o.amende), 'Amende : ' + o.personne + ' (' + x[2].join(', ') + ')');
    });
    const af = n => affaires.find(a => a.personne === n);
    [
      ['Rorik Main-Leste', af('Rorik Main-Leste').id, 'Cellule 1', -16, -13, -13, 'Vol à la tire, refus d\'obtempérer', 'libere'],
      ['Halvar le Borgne', af('Halvar le Borgne').id, 'Cellule 2', -5, -4, '', 'Coups et blessures', 'detenu'],
      ['Gerdur la Folle', '', 'Cellule 3', -3, 4, '', 'Agression d\'un garde', 'detenu']
    ].forEach(x => detentions.push({ id: id('j'), personne: x[0], affaire: x[1], cellule: x[2], entree: jour(aujourdhui_(), x[3]), sortie_prevue: jour(aujourdhui_(), x[4]), sortie: x[5] === '' ? '' : jour(aujourdhui_(), x[5]), motif: x[6], statut: x[7], note: '', modifie_par: PAR, modifie_le: LE }));
    [
      ['Vigge', 'Grand, barbe rousse, cicatrice à la joue gauche. Navigue sur un esquif noir.', 'Contrebande, fuite par la mer', 200, 'moyen', 'recherche', -12],
      ['Sven Œil-Noir', 'Chef de bande, cape grise, arc elfique.', 'Embuscade du convoi de minerai', 350, 'eleve', 'recherche', -14],
      ['Hilde la Rouge', 'Petite, cheveux roux tressés.', 'Vols répétés au marché', 80, 'faible', 'arrete', -25]
    ].forEach(x => avis.push({ id: id('r'), personne: x[0], signalement: x[1], motif: x[2], prime: String(x[3]), danger: x[4], statut: x[5], depuis: jour(aujourdhui_(), x[6]), note: '', modifie_par: PAR, modifie_le: LE }));
    // ---------- Annonces et rapports ----------
    const gardeGr = gs.filter(g => g.garde).map(g => g.id).join(',');
    [
      ['Visite du Jarl', 'Le Jarl passera en revue la garde samedi à midi, dans la cour du château. Tenue impeccable exigée.', '1', '', 6],
      ['Nouvelles rondes de nuit', 'À partir de cette semaine, les remparts nord sont gardés en deux tours de nuit. Consultez le planning.', '', gardeGr, 0],
      ['Rappel aux percepteurs', 'Les déclarations de recettes doivent être faites avant dimanche soir.', '', 'percepteur,intendant', 0]
    ].forEach(x => annonces.push({ id: id('n'), titre: x[0], texte: x[1], epingle: x[2], grades: x[3], expire: x[4] ? jour(aujourdhui_(), x[4]) : '', par: 'Hrolf Main-de-Fer', le: LE, modifie_le: LE }));
    const mi = t => missions.find(m => m.titre === t);
    rapports.push({ id: id('k'), mission: mi('Escorte du convoi de minerai').id, auteur: qui('Solveig'), texte: 'Embuscade au gué, côté est. Six bandits, dont deux arrêtés. Gunnar touché à la jambe par une flèche. Le chef (cape grise, arc elfique) a fui vers les collines.', statut: 'valide', remarque: 'Bon travail. Avis de recherche lancé pour le chef.', valide_par: 'Hrolf Main-de-Fer', le: LE, modifie_le: LE });
    rapports.push({ id: id('k'), mission: mi('Enquête sur les vols au port').id, auteur: qui('Brynja'), texte: 'Deux dockers interrogés. Les caisses disparaissent entre la relève de minuit et l\'aube. Piste : une barque sans fanal vue près de l\'Anse des Mouettes.', statut: 'soumis', remarque: '', valide_par: '', le: LE, modifie_le: LE });
    // ---------- Armurerie ----------
    [['Épée d\'acier', 'Armes', 14, 45], ['Arc de chasse', 'Armes', 8, 30], ['Bouclier de la garde', 'Protections', 16, 25], ['Cotte de mailles', 'Protections', 10, 70], ['Torche', 'Matériel', 40, 1], ['Menottes', 'Matériel', 12, 8]]
      .forEach(x => equipements.push({ id: id('q'), nom: x[0], categorie: x[1], quantite: String(x[2]), valeur: String(x[3]), note: '', modifie_par: PAR, modifie_le: LE }));
    const eq = n => equipements.find(e => e.nom.indexOf(n) === 0).id;
    [['Épée', 'Hrolf', 1, 'prete', ''], ['Épée', 'Eirik', 1, 'perdu', '30'], ['Arc', 'Solveig', 1, 'prete', ''], ['Bouclier', 'Torvald', 1, 'prete', ''], ['Bouclier', 'Kjell', 1, 'prete', ''], ['Cotte', 'Gunnar', 1, 'abime', '15'], ['Menottes', 'Brynja', 2, 'prete', ''], ['Torche', 'Eirik', 3, 'rendu', '']]
      .forEach(x => prets.push({ id: id('l'), equipement: eq(x[0]), membre: qui(x[1]), quantite: String(x[2]), sortie: S[1], retour: x[3] === 'prete' ? '' : jour(aujourdhui_(), -3), etat: x[3], retenue: x[4], retenue_paiement: '', note: x[3] === 'perdu' ? 'Tombée dans le fleuve pendant la patrouille.' : '', par: PAR, le: LE }));
    // ---------- Planning (semaine passée et semaine en cours) ----------
    [S[4], S[5]].forEach(sem => [
      [0, 'matin', 'Porte du Val', ['Eirik', 'Astrid']], [0, 'nuit', 'Remparts nord', ['Torvald', 'Kjell']], [1, 'apres_midi', 'Port', ['Solveig', 'Brynja']],
      [2, 'matin', 'Château', ['Hrolf']], [3, 'nuit', 'Remparts nord', ['Eirik', 'Kjell']], [4, 'matin', 'Porte du Val', ['Astrid', 'Solveig']],
      [5, 'apres_midi', 'Place du Marché', ['Torvald', 'Eirik']], [6, 'nuit', 'Port', ['Brynja', 'Kjell']]
    ].forEach(x => planning.push({ id: id('g'), semaine: sem, jour: String(x[0]), creneau: x[1], poste: x[2], membres: x[3].map(qui).join(','), note: '', modifie_par: PAR, modifie_le: LE })));
    const lois = [
      ['Art. 1', 'De l\'autorité du Jarl', ['Gouvernement'], 'Le Jarl de Faillaise exerce l\'autorité sur la ville et ses terres. Ses ordres, transmis par l\'intendant ou le capitaine de la garde, ont force de loi.', ['jarl', 'autorité'], [], -60],
      ['Art. 4', 'Du port des armes en ville', ['Ordre public', 'Armes'], 'Nul ne peut dégainer une arme dans l\'enceinte de la ville, hors légitime défense ou service de la garde. Les armes restent au fourreau dans les tavernes et au marché.', ['arme', 'épée', 'taverne', 'marché'], ['Arme dégainée en ville', 'Coups et blessures'], -60],
      ['Art. 7', 'De l\'ivresse et du tapage', ['Ordre public'], 'L\'ivresse sur la voie publique et le tapage nocturne sont punis d\'amende. La garde peut retenir l\'ivrogne jusqu\'à ce qu\'il ait dessoûlé.', ['ivresse', 'nuit', 'taverne'], ['Ivresse sur la voie publique', 'Trouble à l\'ordre public'], -60],
      ['Art. 12', 'Des déclarations de recettes', ['Commerce', 'Fiscalité'], 'Toute entreprise et toute thanerie déclare chaque semaine ses recettes au percepteur, avant le dimanche soir. La taxe due est un pourcentage de ces recettes, fixé par la Châtellerie.\nToute fausse déclaration est une fraude.', ['taxe', 'recettes', 'percepteur', 'déclaration'], ['Fraude aux taxes'], -45],
      ['Décret 2', 'Des marchandises importées', ['Commerce', 'Port'], 'Les marchandises qui entrent par le port sont déclarées au comptoir. Celles qui sont débarquées en cachette sont saisies au profit de la Châtellerie.', ['port', 'contrebande', 'douane'], ['Contrebande'], -45],
      ['Art. 20', 'Du vol et du recel', ['Biens'], 'Le voleur rend ce qu\'il a pris ou en paie la valeur, en plus de l\'amende. Celui qui achète sciemment un bien volé est puni comme le voleur.', ['vol', 'recel', 'restitution'], ['Vol', 'Vol à la tire', 'Vol de cheval'], -60],
      ['Décret 5', 'Du skooma', ['Substances', 'Commerce'], 'Le commerce, la détention et l\'usage du skooma sont interdits dans tout le domaine du Jarl.', ['skooma', 'drogue'], ['Trafic de skooma'], -30],
      ['Art. 9 (ancien)', 'Du couvre-feu', ['Ordre public'], 'Couvre-feu à la tombée de la nuit pour tous les habitants.', ['nuit', 'couvre-feu'], [], -90, 'abrogee']
    ].map(x => ({ id: id('w'), numero: x[0], titre: x[1], categories: x[2].join('|'), texte: x[3], mots_cles: x[4].join('|'), infractions: x[5].map(n => B(n).id).filter(Boolean).join(','), statut: x[7] || 'en_vigueur', type: /^Décret/.test(x[0]) ? 'decret' : x[0] === 'Art. 1' ? 'edit' : 'loi', date: jour(aujourdhui_(), x[6]), modifie_par: PAR, modifie_le: LE }));
    ajouterLignes_('Lois', lois);
    ajouterLignes_('Affaires', affaires); ajouterLignes_('Detentions', detentions); ajouterLignes_('Avis', avis); ajouterLignes_('Annonces', annonces); ajouterLignes_('Rapports', rapports);
    ajouterLignes_('Equipements', equipements); ajouterLignes_('Prets', prets); ajouterLignes_('Planning', planning);

    ajouterLignes_('Comptes', comptes); ajouterLignes_('Missions', missions); ajouterLignes_('Etablissements', etabs);
    ajouterLignes_('Declarations', decls); ajouterLignes_('Maisons', maisons); ajouterLignes_('Citoyens', citoyens);
    ajouterLignes_('Paiements', paiements); ajouterLignes_('Tresor', tresor);
    const r = lire_('Reglages').find(x => x.id === 'lancement');
    if (r) { r.valeur = S[0]; ecrire_('Reglages', r); } else ecrire_('Reglages', { id: 'lancement', valeur: S[0] });
    journal_('Démo', 'Données de démo ajoutées', comptes.length + ' comptes, ' + missions.length + ' missions, ' + etabs.length + ' établissements, ' + maisons.length + ' maisons, ' + citoyens.length + ' citoyens, ' + paiements.length + ' paiements');
    Logger.log('Démo prête : ' + paiements.length + ' paiements, ' + tresor.length + ' mouvements. Début du registre : ' + S[0]);
  });
}

function viderDemo() {
  verrou_(() => {
    MEMO_ = {};
    let n = 0;
    ['Comptes', 'Missions', 'Etablissements', 'Declarations', 'Maisons', 'Citoyens', 'Paiements', 'Tresor', 'Lois', 'Affaires', 'Detentions', 'Avis', 'Annonces', 'Rapports', 'Equipements', 'Prets', 'Planning'].forEach(t => {
      const l = lire_(t).filter(estDemo_).map(x => x._ligne);
      if (!l.length) return;
      n += l.length;
      // suppression par blocs de lignes contiguës (plus rapide)
      const sh = classeur_().getSheetByName(t);
      l.sort((a, b) => b - a);
      let i = 0;
      while (i < l.length) { let j = i; while (j + 1 < l.length && l[j + 1] === l[j] - 1) j++; sh.deleteRows(l[j], j - i + 1); i = j + 1; }
      delete MEMO_.t[t];
    });
    journal_('Démo', 'Données de démo retirées', n + ' lignes');
    Logger.log(n + ' lignes de démo retirées. Pense à régler « Début du registre » dans Grades et droits.');
  });
}

// =====================================================================
//  Petits outils communs aux pages ajoutées
// =====================================================================
const entier_ = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const ajoutJours_ = (s, j) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + j); return d.toISOString().slice(0, 10); };
function idsMembres_(liste) {
  const ids = {}; lire_('Comptes').forEach(c => { ids[c.id] = true; });
  return (Array.isArray(liste) ? liste : []).map(String).filter((x, i, t) => ids[x] && t.indexOf(x) === i);
}
function trouver_(table, id, quoi) {
  const o = lire_(table).find(x => x.id === String(id || ''));
  if (!o) throw new Error((quoi || 'Élément') + ' introuvable.');
  return o;
}
const json_ = (v, defaut) => { try { const x = JSON.parse(v || ''); return x == null ? defaut : x; } catch (e) { return defaut; } };

/** Ce que les pages ajoutées affichent, selon les droits du compte. */
function donneesPlus_(c, d, voit) {
  const today = aujourdhui_(), gestA = niveau_(c, 'annonces') >= 2;
  // Annonces : chacun voit celles qui s'adressent à son grade (les gestionnaires voient tout, même expiré)
  d.annonces = lire_('Annonces').map(a => Object.assign(sans_(a), { grades: a.grades ? a.grades.split(',') : [], epingle: a.epingle === '1' }))
    .filter(a => gestA || estJarl_(c) || ((!a.grades.length || a.grades.indexOf(c.grade) >= 0) && (!a.expire || a.expire >= today)));
  // Rapports de mission : ceux des missions visibles
  const mv = {}; (d.missions || []).forEach(m => { mv[m.id] = true; });
  d.rapports = lire_('Rapports').filter(r => mv[r.mission]).map(sans_);
  // Justice
  if (voit('justice')) {
    d.bareme = lire_('Bareme').map(b => ({ id: b.id, categorie: b.categorie, nom: b.nom, amende: Number(b.amende) || 0, prison: Number(b.prison) || 0, description: b.description, actif: b.actif === '1' }));
    d.affaires = lire_('Affaires').map(a => Object.assign(sans_(a), { infractions: json_(a.infractions, []), amende: Number(a.amende) || 0, prison: Number(a.prison) || 0 }));
  }
  if (voit('lois')) {
    d.lois = lire_('Lois').map(l => Object.assign(sans_(l), { categories: l.categories ? l.categories.split('|') : [], mots_cles: l.mots_cles ? l.mots_cles.split('|') : [], infractions: l.infractions ? l.infractions.split(',') : [], type: l.type || 'loi' }));
    if (!d.bareme) d.bareme = lire_('Bareme').map(b => ({ id: b.id, categorie: b.categorie, nom: b.nom, amende: Number(b.amende) || 0, prison: Number(b.prison) || 0, description: b.description, actif: b.actif === '1' }));
  }
  if (voit('prison')) d.detentions = lire_('Detentions').map(sans_);
  if (voit('recherches')) d.avis = lire_('Avis').map(a => Object.assign(sans_(a), { prime: Number(a.prime) || 0 }));
  // Armurerie : tout pour ceux qui la voient, sinon seulement mes prêts
  const eqs = lire_('Equipements');
  const prets = lire_('Prets').filter(p => voit('armurerie') || voit('salaires') || p.membre === c.id);
  d.prets = prets.map(p => Object.assign(sans_(p), { quantite: Number(p.quantite) || 0, retenue: Number(p.retenue) || 0, nomEquipement: (eqs.find(e => e.id === p.equipement) || {}).nom || '?' }));
  if (voit('compagnie')) d.compagnie = lire_('Compagnie').map(x => { let l = []; try { l = JSON.parse(x.lignes || '[]'); } catch (e) { l = []; } let dn = null; try { dn = x.derniere ? JSON.parse(x.derniere) : null; } catch (e) { dn = null; } return { id: x.id, lignes: l, montant: Number(x.montant) || 0, realise_par: x.realise_par, budget: x.budget === '' || x.budget == null ? null : Number(x.budget) || 0, reserve: x.reserve || '', plafond: Number(x.plafond) > 0 ? Number(x.plafond) : null, modifie_par: x.modifie_par, modifie_le: x.modifie_le, derniere: dn }; });
  if (voit('stocks')) d.recettes = lire_('Recettes').map(r => ({ id: r.id, nom: r.nom, note: r.note, entrees: JSON.parse(r.entrees || '[]'), sorties: JSON.parse(r.sorties || '[]') })).sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
  if (voit('armurerie') || voit('stocks') || voit('compagnie')) d.equipements = eqs.map(e => Object.assign(sans_(e), { famille: famille_(e), quantite: Number(e.quantite) || 0, valeur: Number(e.valeur) || 0, rachat: Number(e.rachat) || 0, alias: json_(e.alias, []) }));
  // Équipement de la garde
  if (voit('inventaire')) d.dotations = lire_('Dotations').map(x => Object.assign(sans_(x), { quantite: Number(x.quantite) || 0 }));
  // Planning : tout pour ceux qui le voient, sinon seulement mes gardes
  d.planning = lire_('Planning').filter(p => voit('planning') || (p.membres || '').split(',').indexOf(c.id) >= 0)
    .map(p => Object.assign(sans_(p), { jour: Number(p.jour) || 0, membres: p.membres ? p.membres.split(',') : [] }));
}

// =====================================================================
//  Justice : barème des crimes, affaires (casier), amendes
// =====================================================================
const STATUTS_AFFAIRE = ['ouverte', 'jugee', 'classee'];
function baremeDepart_() {
  const L = maintenant_();
  return [
    ['Délit mineur', 'Ivresse sur la voie publique', 15, 0, 'Trouble causé par l\'ivresse.'],
    ['Délit mineur', 'Trouble à l\'ordre public', 25, 0, 'Tapage, bagarre sans blessé, attroupement.'],
    ['Délit mineur', 'Insulte envers un garde', 20, 0, ''],
    ['Délit mineur', 'Arme dégainée en ville', 30, 0, 'Menace ou port d\'arme dégainée dans les murs.'],
    ['Délit mineur', 'Intrusion', 50, 0, 'Entrée sans droit dans une propriété ou un lieu interdit.'],
    ['Délit', 'Vol à la tire', 50, 1, 'Plus la restitution de ce qui a été pris.'],
    ['Délit', 'Vol', 100, 2, 'Plus la restitution ou la valeur de ce qui a été volé.'],
    ['Délit', 'Vol de cheval', 250, 3, ''],
    ['Délit', 'Coups et blessures', 80, 1, 'Rixe avec blessé.'],
    ['Délit', 'Dégradation de biens', 75, 0, 'Plus le coût des réparations.'],
    ['Délit', 'Refus d\'obtempérer', 60, 1, 'Fuite ou refus d\'obéir à un garde.'],
    ['Délit', 'Contrebande', 150, 2, 'Les marchandises sont saisies.'],
    ['Délit', 'Fraude aux taxes', 200, 0, 'Recettes non déclarées ou falsifiées.'],
    ['Crime', 'Agression d\'un garde', 300, 5, ''],
    ['Crime', 'Évasion', 200, 7, 'S\'ajoute à la peine en cours.'],
    ['Crime', 'Trafic de skooma', 250, 5, 'La marchandise est saisie et détruite.'],
    ['Crime', 'Meurtre', 1000, 30, ''],
    ['Crime', 'Nécromancie', 1500, 30, ''],
    ['Crime', 'Haute trahison', 2000, 60, 'Atteinte au Jarl ou à la Châtellerie.']
  ].map(b => ({ id: uid_('b'), categorie: b[0], nom: b[1], amende: String(b[2]), prison: String(b[3]), description: b[4], actif: '1', modifie_par: 'installation', modifie_le: L }));
}
/** Installe le barème de départ une seule fois (même si l'appli existait avant cette page). */
function initBareme_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('BAREME_INIT')) return;
  verrou_(() => {
    if (props.getProperty('BAREME_INIT')) return;
    if (!lire_('Bareme').length) ajouterLignes_('Bareme', baremeDepart_());
    props.setProperty('BAREME_INIT', '1');
  });
}
function enregistrerBareme_(qui, a) {
  const tous = lire_('Bareme');
  const ex = a.id ? trouver_('Bareme', a.id, 'Infraction') : null;
  const nom = texte_(a.nom, 80);
  if (!nom) throw new Error('Donnez un nom à l\'infraction.');
  if (tous.some(x => x !== ex && normal_(x.nom) === normal_(nom))) throw new Error('« ' + nom + ' » existe déjà dans le barème.');
  const o = ex || { id: uid_('b') };
  Object.assign(o, { categorie: texte_(a.categorie, 40) || 'Délit', nom, amende: String(montant_(a.amende || 0, 'Amende')), prison: String(entier_(a.prison, 0, 3650)),
    description: texte_(a.description, 500), actif: a.actif === false ? '' : '1', modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Bareme', o);
  journal_(qui.nom, ex ? 'Barème modifié' : 'Barème : infraction ajoutée', nom + ' — ' + o.amende + ' septimes, ' + o.prison + ' jour(s)');
  return donnees_(qui);
}
function supprimerBareme_(qui, a) {
  const b = trouver_('Bareme', a.id, 'Infraction');
  supprimer_('Bareme', [b._ligne]);
  journal_(qui.nom, 'Barème : infraction supprimée', b.nom);   // les affaires gardent leur copie de l'infraction
  return donnees_(qui);
}
function amendePayee_(id) { return lire_('Paiements').find(p => p.type === 'amende' && p.cible === id); }
function enregistrerAffaire_(qui, a) {
  const ex = a.id ? trouver_('Affaires', a.id, 'Affaire') : null;
  const personne = texte_(a.personne, 60);
  if (!personne) throw new Error('Indiquez la personne mise en cause.');
  const bar = lire_('Bareme');
  const vide = v => v === undefined || v === null || String(v).trim() === '';
  const inf = (Array.isArray(a.infractions) ? a.infractions : []).slice(0, 20).map(x => {
    const b = bar.find(y => y.id === String(x && x.id || ''));
    const nom = texte_((x && x.nom) || (b && b.nom), 80);
    if (!nom) return null;
    return { id: b ? b.id : '', nom, n: entier_(x.n || 1, 1, 99),
      amende: montant_(vide(x.amende) ? (b ? b.amende : 0) : x.amende, 'Amende'), prison: entier_(vide(x.prison) ? (b ? b.prison : 0) : x.prison, 0, 3650) };
  }).filter(Boolean);
  if (!inf.length) throw new Error('Choisissez au moins une infraction.');
  const amende = vide(a.amende) ? inf.reduce((t, x) => t + x.amende * x.n, 0) : montant_(a.amende, 'Amende');
  const prison = vide(a.prison) ? inf.reduce((t, x) => t + x.prison * x.n, 0) : entier_(a.prison, 0, 3650);
  if (ex && amendePayee_(ex.id) && Number(ex.amende) !== amende) throw new Error('L\'amende est déjà payée : annulez le paiement dans le Trésor avant de changer son montant.');
  if (a.incarcerer && prison > 0 && niveau_(qui, 'prison') < 2) throw new Error('Vous n\'avez pas le droit d\'incarcérer (page Prison).');
  const o = ex || { id: uid_('a') };
  Object.assign(o, { date: dateValide_(a.date) || aujourdhui_(), personne, infractions: inf, amende: String(Math.round(amende * 100) / 100), prison: String(prison),
    agent: texte_(a.agent, 60) || qui.nom, lieu: texte_(a.lieu, 80), description: texte_(a.description, 3000),
    statut: STATUTS_AFFAIRE.indexOf(a.statut) >= 0 ? a.statut : 'ouverte', modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Affaires', o);
  journal_(qui.nom, ex ? 'Affaire modifiée' : 'Affaire enregistrée', personne + ' : ' + inf.map(x => x.nom).join(', ') + ' — ' + o.amende + ' septimes, ' + prison + ' jour(s)');
  if (a.incarcerer && prison > 0 && !lire_('Detentions').some(dd => dd.affaire === o.id && dd.statut === 'detenu')) {
    const entree = aujourdhui_();
    ecrire_('Detentions', { id: uid_('j'), personne, affaire: o.id, cellule: texte_(a.cellule, 40), entree, sortie_prevue: ajoutJours_(entree, prison), sortie: '', motif: inf.map(x => x.nom).join(', ').slice(0, 200), statut: 'detenu', note: '', modifie_par: qui.nom, modifie_le: maintenant_() });
    journal_(qui.nom, 'Incarcération', personne + ' pour ' + prison + ' jour(s)');
  }
  if (a.payee && !amendePayee_(o.id) && amende > 0) encaisserAmende_(qui, { id: o.id });
  return donnees_(qui);
}
function supprimerAffaire_(qui, a) {
  const af = trouver_('Affaires', a.id, 'Affaire');
  if (amendePayee_(af.id)) throw new Error('L\'amende de cette affaire est payée : annulez d\'abord le paiement dans le Trésor.');
  supprimer_('Affaires', [af._ligne]);
  journal_(qui.nom, 'Affaire supprimée', af.personne + ' (' + af.date + ')');
  return donnees_(qui);
}
function encaisserAmende_(qui, a) {
  const af = trouver_('Affaires', a.id, 'Affaire');
  if (amendePayee_(af.id)) throw new Error('Cette amende est déjà payée.');
  const m = a.montant === undefined || a.montant === null || a.montant === '' ? Number(af.amende) : montant_(a.montant, 'Montant');
  if (!(m > 0)) throw new Error('Cette affaire n\'a pas d\'amende.');
  const inf = json_(af.infractions, []).map(x => x.nom).join(', ');
  payer_(qui, 'amende', af.id, lundi_(aujourdhui_()), m, 'Amende : ' + af.personne + (inf ? ' (' + inf + ')' : ''), a.note);
  journal_(qui.nom, 'Amende encaissée', af.personne + ' : ' + m + ' septimes');
  return donnees_(qui);
}

// ---------- Contraventions (page de la garde) ----------
// Une amende donnée par la garde à un citoyen (sa carte) ou à un étranger. Payée : le montant entre au coffre
// (Trésor, catégorie « Amendes »). Modifier le montant d'une amende payée corrige la ligne du coffre ; la supprimer la retire.
function libelleContravention_(o) { return 'Contravention : ' + o.nom + ' — ' + o.motif; }
const DELAI_SAISIE_ = 2;   // jours pour venir payer l'amende et récupérer les objets saisis
function jourPlus_(s, j) { const d = new Date(String(s) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + j); return d.toISOString().slice(0, 10); }
const objetsSaisis_ = o => json_(o.saisie, []).map(x => x.nom).join(', ');
function enregistrerContravention_(qui, a) {
  const ex = a.id ? trouver_('Contraventions', a.id, 'Contravention') : null;
  const o = ex ? Object.assign({}, ex) : { id: uid_('cv'), payee: '', mouvement: '', par: qui.nom, le: maintenant_() };
  if (a.citoyen) {
    const c = lire_('Citoyens').find(x => x.id === String(a.citoyen));
    if (!c) throw new Error('Carte citoyen introuvable.');
    o.citoyen = c.id; o.nom = c.nom;
  } else {
    o.citoyen = ''; o.nom = texte_(a.nom, 60) || 'Étranger inconnu';
  }
  o.motif = texte_(a.motif, 500);
  if (!o.motif) throw new Error('Décrivez ce qui justifie l\'amende.');
  const montant = montant_(a.montant, 'Montant');
  if (!(montant > 0)) throw new Error('Indiquez le montant de l\'amende.');
  o.montant = String(montant);
  const date = dateValide_(a.date) || aujourdhui_();
  if (date > aujourdhui_()) throw new Error('La date ne peut pas être dans le futur.');
  o.date = date;
  const gs = lire_('Gardes');
  const auteur = gs.find(g => g.id === String(a.auteur || ''));
  if (!auteur) throw new Error('Indiquez le garde qui a mis l\'amende.');
  o.auteur = auteur.id; o.auteur_nom = auteur.nom;
  const vus = {};
  o.participants = JSON.stringify((Array.isArray(a.participants) ? a.participants : []).map(String)
    .filter(id => id !== auteur.id && !vus[id] && (vus[id] = true))
    .map(id => gs.find(g => g.id === id)).filter(Boolean).slice(0, 30).map(g => ({ id: g.id, nom: g.nom })));
  // objets saisis en garantie (la personne ne peut pas payer) : 2 jours pour revenir payer et les récupérer
  const objets = (Array.isArray(a.saisie) ? a.saisie : []).map(x => ({ nom: texte_(x && x.nom, 80), valeur: x && x.valeur !== '' && x.valeur != null ? montant_(x.valeur, 'Valeur') : 0 })).filter(x => x.nom).slice(0, 5);
  if (a.payee) {
    if (o.saisie_etat === 'gardee') Object.assign(o, { saisie_etat: 'rendue', saisie_le: maintenant_(), saisie_par: qui.nom });
  } else if (objets.length) {
    if (o.saisie_etat === 'confisquee' && !a.annulerConfiscation) throw new Error('Les objets de cette amende ont été confisqués.');
    const neuf = o.saisie_etat !== 'gardee';
    Object.assign(o, { saisie: JSON.stringify(objets), saisie_etat: 'gardee', echeance: dateValide_(a.echeance) || (neuf || !o.echeance ? jourPlus_(o.date, DELAI_SAISIE_) : o.echeance) });
    if (neuf) Object.assign(o, { saisie_le: maintenant_(), saisie_par: qui.nom });
  } else if (o.saisie_etat === 'gardee') Object.assign(o, { saisie: '', echeance: '', saisie_etat: '', saisie_le: '', saisie_par: '' });
  Object.assign(o, { modifie_par: qui.nom, modifie_le: maintenant_() });
  // le coffre
  const t = o.mouvement ? lire_('Tresor').find(x => x.id === o.mouvement) : null;
  if (a.payee && !t) {
    o.mouvement = mouvement_(qui, 'entree', 'Amendes', montant, libelleContravention_(o), lundi_(o.date), 'contravention-' + o.id).id;
    o.payee = '1';
  } else if (a.payee && t) {
    Object.assign(t, { montant: String(montant), libelle: texte_(libelleContravention_(o), 200) }); ecrire_('Tresor', t);
  } else if (!a.payee && t) {
    if (ex && ex.payee === '1' && !a.retirerCoffre) throw new Error('Cette amende est déjà entrée au coffre.');
    supprimer_('Tresor', [t._ligne]); o.mouvement = ''; o.payee = '';
  } else { o.mouvement = ''; o.payee = a.payee ? '1' : ''; }
  ecrire_('Contraventions', o);
  journal_(qui.nom, ex ? 'Contravention modifiée' : 'Contravention', o.nom + (o.citoyen ? '' : ' (étranger)') + ' : ' + montant + ' septimes — ' + o.motif +
    ' · verbalisé par ' + o.auteur_nom + (json_(o.participants, []).length ? ' avec ' + json_(o.participants, []).map(x => x.nom).join(', ') : '') +
    (o.payee === '1' ? ' · payée' + (o.saisie_etat === 'rendue' ? ', objets rendus' : '') : o.saisie_etat === 'gardee' ? ' · objets saisis (' + objetsSaisis_(o) + ') à récupérer avant le ' + o.echeance.split('-').reverse().join('/') : ' · à encaisser'));
  return donnees_(qui);
}
function encaisserContravention_(qui, a) {
  const o = trouver_('Contraventions', a.id, 'Contravention');
  if (o.payee === '1') throw new Error('Cette amende est déjà payée.');
  if (o.saisie_etat === 'confisquee') throw new Error('Les objets de cette amende ont été confisqués : elle est close.');
  const rendus = o.saisie_etat === 'gardee';
  if (rendus) Object.assign(o, { saisie_etat: 'rendue', saisie_le: maintenant_(), saisie_par: qui.nom });
  o.mouvement = mouvement_(qui, 'entree', 'Amendes', Number(o.montant), libelleContravention_(o), lundi_(aujourdhui_()), 'contravention-' + o.id).id;
  Object.assign(o, { payee: '1', modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Contraventions', o);
  journal_(qui.nom, 'Contravention encaissée', o.nom + ' : ' + o.montant + ' septimes' + (rendus ? ' · objets rendus : ' + objetsSaisis_(o) : ''));
  return donnees_(qui);
}
/** Délai passé sans paiement : la Châtellerie garde les objets saisis, l'amende est close. */
function confisquerContravention_(qui, a) {
  const o = trouver_('Contraventions', a.id, 'Contravention');
  if (o.saisie_etat !== 'gardee') throw new Error('Aucun objet en garde pour cette amende.');
  if (o.payee === '1') throw new Error('Cette amende est payée : les objets doivent être rendus.');
  Object.assign(o, { saisie_etat: 'confisquee', saisie_le: maintenant_(), saisie_par: qui.nom, modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Contraventions', o);
  journal_(qui.nom, 'Objets confisqués', o.nom + ' : ' + objetsSaisis_(o) + ' (amende de ' + o.montant + ' septimes non payée)');
  return donnees_(qui);
}
function supprimerContravention_(qui, a) {
  const o = trouver_('Contraventions', a.id, 'Contravention');
  const t = o.mouvement ? lire_('Tresor').find(x => x.id === o.mouvement) : null;
  if (t) supprimer_('Tresor', [t._ligne]);
  supprimer_('Contraventions', [lire_('Contraventions').find(x => x.id === o.id)._ligne]);
  journal_(qui.nom, 'Contravention supprimée', o.nom + ' : ' + o.montant + ' septimes — ' + o.motif + (t ? ' (retirée du coffre)' : ''));
  return donnees_(qui);
}

// ---------- Prison ----------
function enregistrerDetention_(qui, a) {
  const ex = a.id ? trouver_('Detentions', a.id, 'Détention') : null;
  const personne = texte_(a.personne, 60);
  if (!personne) throw new Error('Indiquez le nom du détenu.');
  const entree = dateValide_(a.entree) || (ex ? ex.entree : aujourdhui_());
  const prevue = dateValide_(a.sortie_prevue) || ajoutJours_(entree, entier_(a.jours, 0, 3650));
  if (prevue < entree) throw new Error('La sortie prévue est avant l\'entrée.');
  const affaire = a.affaire && lire_('Affaires').some(x => x.id === String(a.affaire)) ? String(a.affaire) : (ex ? ex.affaire : '');
  const o = ex || { id: uid_('j'), statut: 'detenu', sortie: '' };
  Object.assign(o, { personne, affaire, cellule: texte_(a.cellule, 40), entree, sortie_prevue: prevue, motif: texte_(a.motif, 200), note: texte_(a.note, 1000), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Detentions', o);
  journal_(qui.nom, ex ? 'Détention modifiée' : 'Incarcération', personne + ' jusqu\'au ' + prevue);
  return donnees_(qui);
}
function libererDetenu_(qui, a) {
  const d = trouver_('Detentions', a.id, 'Détention');
  if (d.statut !== 'detenu') throw new Error('Cette personne n\'est plus en détention.');
  const evade = !!a.evade;
  Object.assign(d, { statut: evade ? 'evade' : 'libere', sortie: aujourdhui_(), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Detentions', d);
  journal_(qui.nom, evade ? 'Évasion' : 'Libération', d.personne);
  if (evade && a.avis) {
    if (niveau_(qui, 'recherches') < 2) throw new Error('Évasion enregistrée, mais vous n\'avez pas le droit de créer un avis de recherche.');
    ecrire_('Avis', { id: uid_('r'), personne: d.personne, signalement: '', motif: 'Évadé de prison' + (d.motif ? ' (' + d.motif + ')' : ''), prime: '0', danger: 'moyen', statut: 'recherche', depuis: aujourdhui_(), note: '', modifie_par: qui.nom, modifie_le: maintenant_() });
    journal_(qui.nom, 'Avis de recherche', d.personne + ' (évadé)');
  }
  return donnees_(qui);
}
function supprimerDetention_(qui, a) {
  const d = trouver_('Detentions', a.id, 'Détention');
  supprimer_('Detentions', [d._ligne]);
  journal_(qui.nom, 'Détention supprimée', d.personne);
  return donnees_(qui);
}

// ---------- Avis de recherche ----------
const STATUTS_AVIS = ['recherche', 'arrete', 'abandonne'], DANGERS = ['faible', 'moyen', 'eleve'];
function enregistrerAvis_(qui, a) {
  const ex = a.id ? trouver_('Avis', a.id, 'Avis') : null;
  const personne = texte_(a.personne, 60);
  if (!personne) throw new Error('Indiquez la personne recherchée.');
  const o = ex || { id: uid_('r'), depuis: aujourdhui_() };
  Object.assign(o, { personne, signalement: texte_(a.signalement, 1000), motif: texte_(a.motif, 300), prime: String(montant_(a.prime || 0, 'Prime')),
    danger: DANGERS.indexOf(a.danger) >= 0 ? a.danger : 'moyen', statut: STATUTS_AVIS.indexOf(a.statut) >= 0 ? a.statut : (ex ? ex.statut : 'recherche'),
    depuis: dateValide_(a.depuis) || o.depuis, note: texte_(a.note, 1000), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Avis', o);
  journal_(qui.nom, ex ? 'Avis de recherche modifié' : 'Avis de recherche', personne + (Number(o.prime) ? ' — prime ' + o.prime : ''));
  return donnees_(qui);
}
/** Arrestation : l'avis passe à « arrêté » ; la prime peut être versée (sortie du trésor). */
function arreterAvis_(qui, a) {
  const av = trouver_('Avis', a.id, 'Avis');
  if (av.statut !== 'recherche') throw new Error('Cet avis n\'est plus actif.');
  const prime = a.verserPrime ? montant_(a.prime === undefined || a.prime === '' ? av.prime : a.prime, 'Prime') : 0;
  if (prime > 0) {
    if (niveau_(qui, 'tresor') < 2) throw new Error('Il faut le droit de modifier le Trésor pour verser la prime.');
    const benef = texte_(a.beneficiaire, 60);
    mouvement_(qui, 'sortie', 'Primes de capture', prime, 'Prime pour la capture de ' + av.personne + (benef ? ', versée à ' + benef : ''), '', '');
  }
  Object.assign(av, { statut: 'arrete', note: texte_([av.note, a.note ? 'Arrestation : ' + a.note : ''].filter(Boolean).join('\n'), 1000), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Avis', av);
  journal_(qui.nom, 'Arrestation', av.personne + (prime ? ' — prime de ' + prime + ' versée' : ''));
  return donnees_(qui);
}
function supprimerAvis_(qui, a) {
  const av = trouver_('Avis', a.id, 'Avis');
  supprimer_('Avis', [av._ligne]);
  journal_(qui.nom, 'Avis de recherche supprimé', av.personne);
  return donnees_(qui);
}

// =====================================================================
//  Communication : annonces et rapports de mission
// =====================================================================
function enregistrerAnnonce_(qui, a) {
  const ex = a.id ? trouver_('Annonces', a.id, 'Annonce') : null;
  const titre = texte_(a.titre, 100);
  if (!titre) throw new Error('Donnez un titre à l\'annonce.');
  const gs = {}; grades_().forEach(g => { gs[g.id] = true; });
  const grades = (Array.isArray(a.grades) ? a.grades : []).map(String).filter((g, i, t) => gs[g] && t.indexOf(g) === i);
  const o = ex || { id: uid_('n'), par: qui.nom, le: maintenant_() };
  Object.assign(o, { titre, texte: texte_(a.texte, 3000), epingle: a.epingle ? '1' : '', grades: grades.join(','), expire: dateValide_(a.expire), modifie_le: maintenant_() });
  ecrire_('Annonces', o);
  journal_(qui.nom, ex ? 'Annonce modifiée' : 'Annonce publiée', titre);
  return donnees_(qui);
}
function supprimerAnnonce_(qui, a) {
  const n = trouver_('Annonces', a.id, 'Annonce');
  supprimer_('Annonces', [n._ligne]);
  journal_(qui.nom, 'Annonce supprimée', n.titre);
  return donnees_(qui);
}
const STATUTS_RAPPORT = ['soumis', 'valide', 'a_revoir'];
/** Un membre affecté à une mission rédige (ou corrige) son rapport. */
function ecrireRapport_(qui, a) {
  const m = trouver_('Missions', a.mission, 'Mission');
  const gere = niveau_(qui, 'missions') >= 2;
  if (!gere && (m.membres || '').split(',').indexOf(qui.id) < 0) throw new Error('Seuls les membres affectés à cette mission peuvent écrire un rapport.');
  const texte = texte_(a.texte, 5000);
  if (!texte) throw new Error('Le rapport est vide.');
  const ex = a.id ? trouver_('Rapports', a.id, 'Rapport') : null;
  if (ex && ex.auteur !== qui.id && !gere) throw new Error('Ce rapport n\'est pas le vôtre.');
  if (ex && ex.statut === 'valide' && !gere) throw new Error('Ce rapport est déjà validé.');
  const o = ex || { id: uid_('k'), mission: m.id, auteur: qui.id, le: maintenant_() };
  Object.assign(o, { texte, statut: 'soumis', remarque: ex ? ex.remarque : '', valide_par: '', modifie_le: maintenant_() });
  ecrire_('Rapports', o);
  journal_(qui.nom, ex ? 'Rapport corrigé' : 'Rapport de mission', m.titre);
  return donnees_(qui);
}
function supprimerRapport_(qui, a) {
  const r = trouver_('Rapports', a.id, 'Rapport');
  const gere = niveau_(qui, 'missions') >= 2;
  if (!gere && (r.auteur !== qui.id || r.statut === 'valide')) throw new Error('Vous ne pouvez pas supprimer ce rapport.');
  supprimer_('Rapports', [r._ligne]);
  journal_(qui.nom, 'Rapport supprimé', '');
  return donnees_(qui);
}
function validerRapport_(qui, a) {
  const r = trouver_('Rapports', a.id, 'Rapport');
  Object.assign(r, { statut: a.statut === 'a_revoir' ? 'a_revoir' : 'valide', remarque: texte_(a.remarque, 500), valide_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Rapports', r);
  const m = lire_('Missions').find(x => x.id === r.mission);
  journal_(qui.nom, r.statut === 'valide' ? 'Rapport validé' : 'Rapport à revoir', m ? m.titre : '');
  return donnees_(qui);
}

// =====================================================================
//  Effectifs de la garde : une fiche par garde (comme les citoyens, sans compte obligatoire)
// =====================================================================
/** Types de propriétaire d'une maison, en plus de « citoyen » et « entreprise » (fixes) : un nom libre, comme pour un clan. */
const TYPES_PROPRIO_DEFAUT_ = [{ id: 'clan', nom: 'Clan', icone: '⚔️' }];
function typesProprio_() {
  const r = lire_('Reglages').find(x => x.id === 'types_proprio');
  if (!r) return TYPES_PROPRIO_DEFAUT_.slice();
  try { return JSON.parse(r.valeur); } catch (e) { return TYPES_PROPRIO_DEFAUT_.slice(); }
}
function enregistrerTypesProprio_(qui, a) {
  const vus = {}, types = (Array.isArray(a.types) ? a.types : []).slice(0, 15).map(t => {
    const nom = texte_(t && t.nom, 30); if (!nom) return null;
    let id = String(t.id || '').trim() || normal_(nom).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || uid_('p');
    if (['citoyen', 'entreprise'].indexOf(id) >= 0 || ['citoyen', 'entreprise'].indexOf(normal_(nom)) >= 0) throw new Error('« ' + nom + ' » existe déjà (citoyen et entreprise sont toujours proposés).');
    if (vus[id] || Object.keys(vus).some(k => normal_(vus[k]) === normal_(nom))) throw new Error('Le type « ' + nom + ' » est en double.');
    vus[id] = nom;
    return { id, nom, icone: String(t.icone || '').trim().slice(0, 8) || '🏷️' };
  }).filter(Boolean);
  const utilises = {}; lire_('Maisons').filter(h => h.actif === '1' && h.proprio_type && ['citoyen', 'entreprise'].indexOf(h.proprio_type) < 0).forEach(h => { utilises[h.proprio_type] = (utilises[h.proprio_type] || 0) + 1; });
  typesProprio_().forEach(t => { if (utilises[t.id] && !vus[t.id]) throw new Error('Impossible de retirer « ' + t.nom + ' » : ' + utilises[t.id] + ' habitation(s) louée(s) ont ce type de propriétaire.'); });
  const r = lire_('Reglages').find(x => x.id === 'types_proprio') || { id: 'types_proprio' };
  r.valeur = JSON.stringify(types); ecrire_('Reglages', r);
  journal_(qui.nom, 'Maisons : types de propriétaire', ['Citoyen', 'Entreprise'].concat(types.map(t => t.nom)).join(', '));
  return donnees_(qui);
}
/** Organigramme de la garde : modifiable depuis la page Garde (onglet Organigramme). Le haut (Jarl, Chambellan, Maréchal) et les Thanes sont automatiques. */
// grades : du plus haut au plus bas ; chevrons sur l'écusson ; grade = compté parmi les gradés ; vacant = affiché « à pourvoir » dans les sections
const GRADES_ORGA_DEFAUT_ = [
  { nom: 'Maréchal', couleur: '#b8862b', chevrons: 4, grade: true }, { nom: 'Général', couleur: '#8e44ad', chevrons: 3, grade: true },
  { nom: 'Capitaine', couleur: '#c0392b', chevrons: 2, grade: true, vacant: true }, { nom: 'Lieutenant', couleur: '#e67e22', chevrons: 1, grade: true, vacant: true },
  { nom: 'Sergent', couleur: '#2980b9', chevrons: 1, grade: true, vacant: true }, { nom: 'Chef de la garde', couleur: '#a0522d', chevrons: 1, grade: true, annexe: true },
  { nom: 'Banneret', couleur: '#5d6d7e', chevrons: 1, grade: true, annexe: true }, { nom: 'Garde', couleur: '#27ae60', chevrons: 0 }, { nom: 'Auxiliaire', couleur: '#95a5a6', chevrons: 0, annexe: true },
  { nom: 'Garde de Thannerie', couleur: '#8d6e4a', chevrons: 0, annexe: true }, { nom: 'Recrue', couleur: '#16a085', chevrons: 0 }, { nom: 'Candidat', couleur: '#7f8c8d', chevrons: 0, annexe: true }
];
const ORGA_DEFAUT_ = { general: 'Général', branche: 'Garde de la Brèche', bataillons: ['Mur', 'Berserker', 'Éclaireur', 'Mage'], grades: GRADES_ORGA_DEFAUT_, unites: [
  { etiquette: 'Section 1', titre: 'Le Mur', source: 'bataillon', valeur: 'Mur', lignes: [] },
  { etiquette: 'Section 2', titre: 'Berserkers', source: 'bataillon', valeur: 'Berserker', lignes: [] },
  { etiquette: 'Section 3', titre: 'Éclaireurs', source: 'bataillon', valeur: 'Éclaireur', lignes: [] },
  { etiquette: 'Auxiliaire', titre: 'Maître Forestier', source: 'fonction', valeur: 'Forestier', lignes: [] },
  { etiquette: 'Auxiliaire', titre: 'Garde Pêche', source: 'fonction', valeur: 'Pêche', lignes: [] },
  { etiquette: 'Bannières alliées', titre: 'Banneret', source: 'aucune', valeur: '', lignes: [{ libelle: 'Banneret', noms: 'Julan Tong' }, { libelle: 'Clans', noms: 'Clan Ghoruk, Crocs du serment, Dragon Doré, Eau Noire' }] }
] };
function organigramme_() {
  const r = lire_('Reglages').find(x => x.id === 'organigramme');
  if (!r) return JSON.parse(JSON.stringify(ORGA_DEFAUT_));
  let o; try { o = JSON.parse(r.valeur); } catch (e) { o = JSON.parse(JSON.stringify(ORGA_DEFAUT_)); }
  if (!Array.isArray(o.grades) || !o.grades.length) o.grades = JSON.parse(JSON.stringify(GRADES_ORGA_DEFAUT_));
  // organigramme enregistré avant l'option « branche annexe » : on reprend les grades annexes par défaut
  if (!o.grades.some(g => 'annexe' in g)) { const ann = GRADES_ORGA_DEFAUT_.filter(g => g.annexe).map(g => normal_(g.nom)); o.grades.forEach(g => { g.annexe = ann.indexOf(normal_(g.nom)) >= 0; }); }
  return o;
}
const bataillons_ = () => organigramme_().bataillons || [];
/** Enregistre l'organigramme. bataillons = [{ nom, ancien }] : un bataillon renommé est renommé aussi sur les fiches des gardes. */
function enregistrerOrganigramme_(qui, a) {
  const o = a.organigramme || {};
  const bats = [], renommes = {};
  (Array.isArray(o.bataillons) ? o.bataillons : []).slice(0, 12).forEach(b => {
    const nom = texte_(b && b.nom, 30); if (!nom) return;
    if (bats.some(x => normal_(x) === normal_(nom))) throw new Error('Le bataillon « ' + nom + ' » est en double.');
    bats.push(nom);
    const ancien = texte_(b.ancien, 30); if (ancien && ancien !== nom) renommes[ancien] = nom;
  });
  if (!bats.length) throw new Error('Gardez au moins un bataillon.');
  const grades = [], gRenommes = {};
  (Array.isArray(o.grades) ? o.grades : []).slice(0, 30).forEach(g => {
    const nom = texte_(g && g.nom, 40); if (!nom) return;
    if (grades.some(x => normal_(x.nom) === normal_(nom))) throw new Error('Le grade « ' + nom + ' » est en double.');
    grades.push({ nom, couleur: /^#[0-9a-f]{6}$/i.test(g.couleur) ? g.couleur : '#7f8c8d', chevrons: Math.max(0, Math.min(4, Math.round(Number(g.chevrons) || 0))), grade: !!g.grade, vacant: !!g.vacant, annexe: !!g.annexe });
    const ancien = texte_(g.ancien, 40); if (ancien && ancien !== nom) gRenommes[ancien] = nom;
  });
  if (!grades.length) throw new Error('Gardez au moins un grade.');
  const SOURCES = ['bataillon', 'fonction', 'aucune'];
  const unites = (Array.isArray(o.unites) ? o.unites : []).slice(0, 24).map(u => {
    const titre = texte_(u && u.titre, 60); if (!titre) throw new Error('Chaque case de l\'organigramme doit avoir un titre.');
    const source = SOURCES.indexOf(u.source) >= 0 ? u.source : 'aucune';
    let valeur = texte_(u.valeur, 40);
    if (source === 'bataillon') { valeur = renommes[valeur] || valeur; if (bats.indexOf(valeur) < 0) throw new Error('« ' + titre + ' » : choisissez un bataillon de la liste.'); }
    if (source === 'fonction' && !valeur) throw new Error('« ' + titre + ' » : indiquez la fonction à rechercher sur les fiches.');
    const lignes = (Array.isArray(u.lignes) ? u.lignes : []).slice(0, 10).map(l => ({ libelle: texte_(l && l.libelle, 40), noms: texte_(l && l.noms, 300) })).filter(l => l.libelle || l.noms);
    return { etiquette: texte_(u.etiquette, 40), titre, source, valeur: source === 'aucune' ? '' : valeur, lignes };
  });
  const org = { general: gRenommes[texte_(o.general, 40)] || texte_(o.general, 40) || 'Général', branche: texte_(o.branche, 60) || 'Garde de la Brèche', bataillons: bats, grades, unites };
  const r = lire_('Reglages').find(x => x.id === 'organigramme') || { id: 'organigramme' };
  r.valeur = JSON.stringify(org); ecrire_('Reglages', r);
  let n = 0;
  if (Object.keys(renommes).length || Object.keys(gRenommes).length) lire_('Gardes').forEach(g => { const b = renommes[g.bataillon], gr = gRenommes[g.grade]; if (b || gr) { if (b) g.bataillon = b; if (gr) g.grade = gr; ecrire_('Gardes', g); n++; } });
  journal_(qui.nom, 'Garde : organigramme modifié', unites.length + ' case(s), bataillons : ' + bats.join(', ') + (n ? ' (' + n + ' fiche(s) renommée(s))' : ''));
  return donnees_(qui);
}
const STATUTS_GARDE_ = ['actif', 'absent', 'parti'];
function enregistrerFicheGarde_(qui, a) {
  const tous = lire_('Gardes');
  const ex = a.id ? tous.find(x => x.id === String(a.id)) : null;
  if (a.id && !ex) throw new Error('Garde introuvable.');
  const nom = texte_(a.nom, 60);
  if (!nom) throw new Error('Donnez un nom.');
  if (tous.some(x => x !== ex && x.statut !== 'parti' && normal_(x.nom) === normal_(nom))) throw new Error('« ' + nom + ' » est déjà dans les effectifs.');
  const grade = texte_(a.grade, 40);
  if (!grade) throw new Error('Choisissez un grade.');
  const thanerie = String(a.thanerie || '');
  if (thanerie && !lire_('Etablissements').some(e => e.id === thanerie && e.categorie === 'thanerie')) throw new Error('Thanerie introuvable.');
  const compte = String(a.compte || '');
  if (compte && !lire_('Comptes').some(x => x.id === compte)) throw new Error('Compte introuvable.');
  if (compte && tous.some(x => x !== ex && x.compte === compte)) throw new Error('Ce compte est déjà associé à une autre fiche.');
  const o = ex || { id: uid_('g') };
  const superieur = String(a.superieur || '');
  if (superieur) {
    if (!tous.some(x => x.id === superieur)) throw new Error('Supérieur introuvable.');
    // pas de boucle : le supérieur choisi ne doit pas être sous les ordres de ce garde
    for (let x = superieur, n = 0; x; n++) {
      if (x === o.id || n > 500) throw new Error('Ce supérieur est déjà sous les ordres de ' + nom + '.');
      const f = tous.find(y => y.id === x); x = f ? f.superieur : '';
    }
  }
  o.superieur = superieur;
  Object.assign(o, { nom, grade, bataillon: bataillons_().indexOf(a.bataillon) >= 0 || (ex && a.bataillon === ex.bataillon) ? String(a.bataillon || '') : '', fonction: texte_(a.fonction, 80), thanerie,
    incorporation: dateValide_(a.incorporation) || '', serment: a.serment ? '1' : '', salaire: String(a.salaire == null || String(a.salaire).trim() === '' ? 0 : montant_(a.salaire, 'Salaire')),
    compte, statut: STATUTS_GARDE_.indexOf(a.statut) >= 0 ? a.statut : 'actif', note: texte_(a.note, 1000), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Gardes', o);
  journal_(qui.nom, ex ? 'Garde : fiche modifiée' : 'Garde : nouvelle recrue inscrite', nom + ' (' + grade + ')');
  if (!ex && o.statut !== 'parti') citoyenDuGarde_(qui, o);   // une recrue reçoit sa carte citoyen (citoyenneté offerte)
  return donnees_(qui);
}
/** Place un ou plusieurs gardes sous un autre chef (glisser-déposer dans la pyramide, ou transfert de tous les hommes d'un chef). superieur vide = rattachement automatique. */
function muterGardes_(qui, a) {
  const tous = lire_('Gardes'), ids = (Array.isArray(a.ids) ? a.ids : []).map(String).slice(0, 300);
  const gs = ids.map(id => tous.find(x => x.id === id)).filter(Boolean);
  if (!gs.length) throw new Error('Aucun garde à déplacer.');
  const superieur = String(a.superieur || '');
  const chef = superieur ? tous.find(x => x.id === superieur) : null;
  if (superieur && !chef) throw new Error('Chef introuvable.');
  gs.forEach(g => { g.superieur = superieur; });   // appliqué d'abord en mémoire pour vérifier les boucles avec le nouvel état
  if (chef) for (let x = chef.id, n = 0; x; n++) {
    if (ids.indexOf(x) >= 0 || n > 500) throw new Error('Impossible : ' + chef.nom + ' est sous les ordres d\'un des gardes déplacés.');
    const f = tous.find(y => y.id === x); x = f ? f.superieur : '';
  }
  gs.forEach(g => { g.modifie_par = qui.nom; g.modifie_le = maintenant_(); ecrire_('Gardes', g); });
  journal_(qui.nom, 'Garde : changement de chef', gs.map(g => g.nom).join(', ') + ' → ' + (chef ? chef.nom : 'rattachement automatique'));
  return donnees_(qui);
}
function supprimerFicheGarde_(qui, a) {
  const g = trouver_('Gardes', a.id, 'Garde');
  lire_('Gardes').filter(x => x.superieur === g.id).forEach(x => { x.superieur = ''; ecrire_('Gardes', x); });   // ses hommes repassent en rattachement automatique
  supprimer_('Gardes', [g._ligne]);
  journal_(qui.nom, 'Garde : fiche supprimée', g.nom);
  return donnees_(qui);
}
// ---------- Notes de frais : un membre déclare une dépense, un admin la valide (remboursée par le coffre) ou la refuse ----------
function declarerFrais_(qui, a) {
  const montant = montant_(a.montant, 'Montant');
  if (!(montant > 0)) throw new Error('Indiquez le montant dépensé.');
  const motif = texte_(a.motif, 300);
  if (!motif) throw new Error('Indiquez le motif de la dépense.');
  const date = dateValide_(a.date) || aujourdhui_();
  if (date > aujourdhui_()) throw new Error('La date ne peut pas être dans le futur.');
  ecrire_('Frais', { id: uid_('f'), membre: qui.id, nom: qui.nom, date, montant: String(montant), motif, statut: 'attente', traite_par: '', traite_le: '', commentaire: '', mouvement: '', le: maintenant_() });
  journal_(qui.nom, 'Note de frais déclarée', montant + ' septimes — ' + motif);
  return donnees_(qui);
}
function retirerFrais_(qui, a) {
  const f = trouver_('Frais', a.id, 'Note de frais');
  if (f.membre !== qui.id && !peutValiderFrais_(qui)) throw new Error('Ce n\'est pas votre note de frais.');
  if (f.statut !== 'attente') throw new Error('Cette note a déjà été traitée.');
  supprimer_('Frais', [f._ligne]);
  journal_(qui.nom, 'Note de frais retirée', f.nom + ' — ' + f.montant + ' septimes');
  return donnees_(qui);
}
function traiterFrais_(qui, a) {
  if (!peutValiderFrais_(qui)) throw new Error('Seuls le Jarl, le Chambellan, l\'Intendant et l\'Argentière peuvent valider ou refuser une note de frais.');
  const f = trouver_('Frais', a.id, 'Note de frais');
  if (f.statut !== 'attente') throw new Error('Cette note a déjà été traitée.');
  const valide = !!a.valider;
  Object.assign(f, { statut: valide ? 'validee' : 'refusee', traite_par: qui.nom, traite_le: maintenant_(), commentaire: texte_(a.commentaire, 300) });
  if (valide) f.mouvement = mouvement_(qui, 'sortie', 'Notes de frais', Number(f.montant), 'Note de frais de ' + f.nom + ' : ' + f.motif + ' (dépense du ' + f.date.split('-').reverse().join('/') + ')', '', 'frais-' + f.id).id;
  ecrire_('Frais', f);
  journal_(qui.nom, valide ? 'Note de frais remboursée' : 'Note de frais refusée', f.nom + ' — ' + f.montant + ' septimes — ' + f.motif);
  return donnees_(qui);
}
/** Droits des membres (comptes non admin) : Garde, Armurerie et Salaires en modification, Notes de frais pour déclarer ; le reste invisible. Appliqué une fois. */
/** Bascule unique vers les droits par grade (réglés avec le Jarl le 16/12/2026). Les grades non cités gardent leurs droits enregistrés. */
function migrerDroitsGrades_() {
  if (lire_('Reglages').some(x => x.id === 'droits_par_grade')) return;
  const G = ['garde', 'inventaire', 'missions', 'planning', 'armurerie'];
  const F = ['entreprises', 'thaneries', 'maisons', 'citoyennete', 'salaires', 'frais', 'stocks', 'tresor', 'bilan', 'monnaie', 'compagnie'];
  const m = (mod, lec) => { const d = {}; PAGES.forEach(p => { d[p] = 0; }); (mod || []).forEach(p => { d[p] = 2; }); (lec || []).forEach(p => { d[p] = 1; }); return d; };
  const REGLES = [
    [/^chambellan$/, m(PAGES)], [/^intendant$/, m(PAGES)],
    [/^thanes?$/, m(['garde', 'citoyennete'], ['thaneries', 'maisons'])],
    [/^vice chancelier$/, m(G, ['thaneries', 'entreprises', 'maisons'])], [/^chancelier$/, m(G, ['thaneries', 'entreprises', 'maisons'])],
    [/^argentiere?$/, m(F)],
    [/^huscarl$/, m(G)], [/^capitaine$/, m(G)],
    [/^diplomate$/, m()], [/^scribe$/, m()], [/^crieur de la cour$/, m()], [/^membre de la cour$/, m([], ['citoyennete'])]
  ];
  const cle = t => normal_(t).replace(/[^a-z0-9]+/g, ' ').trim();
  lire_('Grades').forEach(g => {
    if (g.id === 'jarl') return;
    const r = REGLES.find(x => x[0].test(cle(g.nom)));   // nom exact : « Intendant adjoint » n'est pas « Intendant »
    if (r) { g.droits = JSON.stringify(r[1]); g.modifie_par = 'droits par grade'; g.modifie_le = maintenant_(); ecrire_('Grades', g); }
  });
  ecrire_('Reglages', { id: 'droits_par_grade', valeur: '1' });
  MEMO_.t = {};
}
/** Ajustements des droits par grade demandés après la bascule (une fois chacun). */
function majDroitsGrades_() {
  const faits = lire_('Reglages').find(x => x.id === 'droits_grades_maj');
  const deja = faits ? String(faits.valeur).split(',') : [];
  const MAJ = {
    'membre-cour-citoyennete': g => /^membre de la cour$/.test(normal_(g.nom).replace(/[^a-z0-9]+/g, ' ').trim()) ? { citoyennete: 1 } : null,   // 16/12 : le Membre de la cour voit la Citoyenneté
    'capitaine-marechal-comptes': g => /^(capitaine|marechal)$/.test(normal_(g.nom).replace(/[^a-z0-9]+/g, ' ').trim()) ? { comptes: 2 } : null   // 17/12 : comptes et promotions de la garde (sous leur rang)
  };
  const aFaire = Object.keys(MAJ).filter(k => deja.indexOf(k) < 0);
  if (!aFaire.length) return;
  lire_('Grades').forEach(g => {
    if (g.id === 'jarl') return;
    let d = {}; try { d = JSON.parse(g.droits || '{}'); } catch (e) { d = {}; }
    let change = false;
    aFaire.forEach(k => { const m = MAJ[k](g); if (m) Object.keys(m).forEach(p => { if ((Number(d[p]) || 0) < m[p]) { d[p] = m[p]; change = true; } }); });
    if (change) { g.droits = JSON.stringify(d); g.modifie_par = 'droits par grade'; g.modifie_le = maintenant_(); ecrire_('Grades', g); }
  });
  ecrire_('Reglages', Object.assign(faits || { id: 'droits_grades_maj' }, { valeur: deja.concat(aFaire).filter(Boolean).join(',') }));   // même ligne, mise à jour
  MEMO_.t = {};
}
/** Exceptions d'un compte à son grade : { page: 0|1|2 } (une page absente suit le grade). */
function enregistrerExceptions_(qui, a) {
  if (!estAdmin_(qui)) throw new Error('Seul un admin peut donner ou retirer des droits à une personne.');
  const c = lire_('Comptes').find(x => x.id === String(a.id));
  if (!c) throw new Error('Compte introuvable.');
  const e = {};
  PAGES.forEach(p => { const v = a.droits && a.droits[p]; if (v !== undefined && v !== null && v !== '' && Number(v) >= 0) e[p] = Math.max(0, Math.min(2, Number(v))); });
  c.droits_perso = Object.keys(e).length ? JSON.stringify(e) : '';
  c.modifie_par = qui.nom; c.modifie_le = maintenant_();
  ecrire_('Comptes', c);
  journal_(qui.nom, 'Exceptions de droits', c.nom + ' : ' + (Object.keys(e).map(p => p + (e[p] === 2 ? ' ✎' : e[p] === 1 ? ' 👁' : ' ✕')).join(', ') || 'aucune, suit son grade'));
  return donnees_(qui);
}
function migrerDroitsMembres2_() {
  if (lire_('Reglages').some(x => x.id === 'droits_membres_v2')) return;
  const d = {}; PAGES.forEach(p => { d[p] = 0; });
  Object.assign(d, { garde: 2, armurerie: 2, salaires: 2, frais: 1 });
  const o = lire_('Reglages').find(x => x.id === 'droits_membres') || { id: 'droits_membres' };
  o.valeur = JSON.stringify(d); ecrire_('Reglages', o);
  ecrire_('Reglages', { id: 'droits_membres_v2', valeur: maintenant_() });
}
/** Import unique du registre « Garde de Faillaise » (effectifs au 05/12/2026). Les fiches sont associées aux comptes du même nom. */
const GARDES_REGISTRE_ = [
  // nom, grade, date d'incorporation, bataillon, fonction / provenance, serment, salaire, statut, note
  ['Sokaaz Maulson', 'Maréchal', '24.10.2026', 'Mur', 'Huscarl', 1, 400], ['Karash', 'Capitaine', '27.09.2026', 'Mur', 'Clan Ghoruk', 0, 350], ['Zegesh', 'Capitaine', '01.10.2026', 'Mur', 'Écailles rocheuses', 1, 350],
  ['Lucien Corvin', 'Lieutenant', '16.10.2026', 'Berserker', '', 0, 300], ['Meel-Kali', 'Sergent', '2.11.2026', 'Éclaireur', 'Écailles rocheuses', 0, 280], ['Wallrick Cyug', 'Sergent', '5.11.2026', 'Mur', '', 1, 280],
  ['Gortark', 'Sergent', '23.10.2026', 'Berserker', 'Clan Ghoruk', 0, 280], ['Enorial Svinderbar', 'Garde', '18.11.2026', 'Éclaireur', 'Maître Forestier', 0, 325], ['Mayrig Del Scarafaggio', 'Garde', '8.11.2026', 'Mage', '', 0, 250],
  ['Jo\'Yuifi', 'Garde', '31.10.2026', 'Éclaireur', '', 0, 250, '', 'Pas de paie depuis la semaine du 24/11.'], ['Xenass', 'Garde', '9.11.2026', 'Berserker', 'Crieur de la Cour', 0, 250], ['Urelion Grunwald', 'Garde', '10.11.2026', 'Mur', '', 0, 250],
  ['Gilles-Gul', 'Garde', '24.11.2026', 'Mur', 'Clan Ghoruk', 0, 250], ['Rurcart Liris', 'Garde', '23.11.2026', 'Éclaireur', '', 0, 250], ['Lurahi', 'Recrue', '29.11.2026', 'Berserker', '', 0, 200],
  ['Faen', 'Candidat', '27.11.2026', 'Éclaireur', '', 0, 200, '', 'Pas vu depuis plusieurs jours.'], ['Leon (chien de Faen)', 'Candidat', '27.11.2026', 'Éclaireur', '', 0, 0], ['Loxe Xhamora', 'Candidat', '1.12.2026', 'Éclaireur', '', 0, 200],
  ['Vael Merethil', 'Candidat', '4.12.2026', 'Berserker', '', 0, 200],
  ['Lyddur Porte-Rocher', 'Garde de Thannerie', '29.10.2026', 'Mur', 'Fort Ivar', 1, 125], ['Roryck', 'Garde de Thannerie', '29.10.2026', 'Mur', 'Fort Ivar', 0, 125], ['Rok\'Thar du Haut Regard', 'Garde de Thannerie', '17.11.2026', 'Berserker', 'Fort Ivar', 0, 125],
  ['Elric Valmont', 'Garde de Thannerie', '12.11.2026', 'Mur', 'Pierre de Shor', 0, 125], ['Amaury Filin', 'Garde de Thannerie', '09.11.2026', 'Mur', 'Pierre de Shor', 1, 125], ['Anton-Haufort', 'Garde de Thannerie', '1.11.2026', 'Mur', 'Pierre de Shor', 1, 125],
  ['Ardghal Caem', 'Garde de Thannerie', '09.11.2026', 'Mur', 'Pierre de Shor', 0, 125], ['Askaal', 'Garde de Thannerie', '09.11.2026', 'Mur', 'Pierre de Shor', 0, 125], ['Caylen', 'Garde de Thannerie', '22.11.2026', 'Berserker', 'Pierre de Shor', 0, 125],
  ['Darnor', 'Garde de Thannerie', '09.11.2026', 'Berserker', 'Pierre de Shor', 0, 125], ['Sharok', 'Garde de Thannerie', '3.11.2026', 'Éclaireur', 'Pierre de Shor', 0, 125], ['Shelyn Cendres-Lune', 'Garde de Thannerie', '9.11.2026', 'Mur', 'Pierre de Shor', 1, 125],
  ['Elvara Veyne', 'Garde de Thannerie', '09.11.2026', 'Mur', 'Pierre de Shor', 0, 125], ['Elias Valmont', 'Garde de Thannerie', '09.11.2026', 'Éclaireur', 'Pierre de Shor', 1, 125], ['Edmond Lande-Blanche', 'Garde de Thannerie', '10.11.2026', 'Mur', 'Pierre de Shor', 0, 125],
  ['Ulric Coeur de Ronce', 'Garde de Thannerie', '29.10.2026', 'Mur', 'Honrich', 0, 125, 'absent'],
  ['Alvos Indoril', 'Garde de Thannerie', '5.11.2026', 'Mur', 'Col Enneigé', 0, 125], ['Kerelak', 'Garde de Thannerie', '5.11.2026', 'Mur', 'Col Enneigé', 0, 125], ['Boule de Suife', 'Garde de Thannerie', '5.11.2026', 'Berserker', 'Col Enneigé', 0, 125],
  ['Eldras', 'Garde de Thannerie', '5.11.2026', 'Éclaireur', 'Col Enneigé', 0, 125], ['Daraase Omanoye', 'Garde de Thannerie', '5.11.2026', 'Mur', 'Col Enneigé', 0, 125], ['Lilivah Othavi', 'Garde de Thannerie', '5.11.2026', 'Mur', 'Col Enneigé', 0, 125],
  ['Faelian Caemor', 'Garde de Thannerie', '5.11.2026', 'Mur', 'Col Enneigé', 0, 125], ['Ignatus', 'Garde de Thannerie', '17.11.2026', 'Berserker', 'Col Enneigé', 0, 125], ['Mizy Darn', 'Garde de Thannerie', '5.11.2026', 'Mage', 'Col Enneigé', 0, 125],
  ['Seddros Nelaii', 'Garde de Thannerie', '5.11.2026', 'Mage', 'Col Enneigé', 0, 125], ['Seran Vadulis', 'Garde de Thannerie', '5.11.2026', 'Mur', 'Col Enneigé', 0, 125], ['Sethren Varo', 'Garde de Thannerie', '5.11.2026', 'Mur', 'Col Enneigé', 0, 125],
  ['Iliras Dalarios', 'Garde de Thannerie', '5.11.2026', 'Mur', 'Col Enneigé', 0, 125], ['Peryas Varryn', 'Garde de Thannerie', '5.11.2026', 'Berserker', 'Col Enneigé', 0, 125],
  ['Jack Jean Jouen', 'Garde', '20.07.2026', 'Mage', 'Sentinelle', 1, 250, 'absent']
];
function migrerGardes_() {
  if (lire_('Reglages').some(x => x.id === 'gardes_import')) return;
  ecrire_('Reglages', { id: 'gardes_import', valeur: maintenant_() });
  if (lire_('Gardes').length) return;
  const comptes = lire_('Comptes').filter(c => c.actif === '1'), thans = lire_('Etablissements').filter(e => e.categorie === 'thanerie');
  const date = t => { const m = String(t).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
  const pris = {};
  const lignes = GARDES_REGISTRE_.map(r => {
    const than = r[1] === 'Garde de Thannerie' ? thans.find(e => normal_(e.nom).indexOf(normal_(r[4])) >= 0) : null;
    let cpt = comptes.find(c => normal_(c.nom) === normal_(r[0]));
    if (!cpt && r[4] === 'Maître Forestier') cpt = comptes.find(c => normal_(c.nom) === normal_('Maître Forestier'));   // compte au nom de la fonction
    if (cpt && pris[cpt.id]) cpt = null; if (cpt) pris[cpt.id] = 1;
    return { id: uid_('g'), nom: r[0], grade: r[1], bataillon: r[3], fonction: than ? '' : r[4], thanerie: than ? than.id : '', incorporation: date(r[2]), serment: r[5] ? '1' : '',
      salaire: String(r[6]), compte: cpt ? cpt.id : '', statut: r[7] || 'actif', note: (than || r[1] !== 'Garde de Thannerie' ? '' : 'Provenance : ' + r[4] + '. ') + (r[8] || ''), modifie_par: 'import du registre', modifie_le: maintenant_() };
  });
  ajouterLignes_('Gardes', lignes);
}

// =====================================================================
//  Logistique : armurerie (stock, prêts, retenues) et planning des gardes
// =====================================================================
const enPret_ = id => lire_('Prets').filter(p => p.equipement === id && p.etat === 'prete').reduce((t, p) => t + (Number(p.quantite) || 0), 0);
/** Catégorie d'un produit dans « Nos stocks » (les anciens équipements, sans catégorie, sont de l'armurerie). */
const famille_ = x => String(x && x.famille || '').trim() || 'Armurerie';
const estArmurerie_ = x => normal_(famille_(x)) === 'armurerie';
/** Un produit des stocks. Depuis l'armurerie (stocks = false), on ne touche qu'aux produits de la catégorie Armurerie. */
function enregistrerEquipement_(qui, a, stocks) {
  const ex = a.id ? trouver_('Equipements', a.id, 'Produit') : null;
  if (ex && !stocks && !estArmurerie_(ex)) throw new Error('Ce produit n\'est pas rangé dans l\'armurerie : modifiez-le depuis « Nos stocks ».');
  const nom = texte_(a.nom, 80);
  if (!nom) throw new Error('Donnez un nom au produit.');
  if (lire_('Equipements').some(x => x !== ex && normal_(x.nom) === normal_(nom))) throw new Error('« ' + nom + ' » existe déjà dans les stocks.');
  const famille = stocks ? (texte_(a.famille, 40) || 'Divers') : 'Armurerie';
  const q = entier_(a.quantite, 0, 100000);
  if (ex && q < enPret_(ex.id)) throw new Error('Il y en a ' + enPret_(ex.id) + ' en prêt : la quantité ne peut pas être plus petite.');
  const o = ex || { id: uid_('q') };
  Object.assign(o, { nom, famille, categorie: a.categorie !== undefined ? texte_(a.categorie, 40) : (ex ? ex.categorie : ''), quantite: String(q), valeur: String(montant_(a.valeur || 0, 'Valeur')), note: texte_(a.note, 500), modifie_par: qui.nom, modifie_le: maintenant_() });
  if (a.rachat !== undefined) o.rachat = String(montant_(a.rachat || 0, 'Prix de rachat'));
  if (a.alias !== undefined) o.alias = JSON.stringify(aliasPropres_(a.alias, nom));
  ecrire_('Equipements', o);
  journal_(qui.nom, (stocks ? 'Stocks : ' : 'Armurerie : ') + (ex ? 'produit modifié' : 'produit ajouté'), nom + ' × ' + q + ' (' + famille + ')');
  return donnees_(qui);
}
/** Échange commercial : rachat (les stocks montent, le coffre paie) ou vente (les stocks baissent, le coffre encaisse).
 *  lignes = [{ id, quantite, prix }] ou [{ nom, famille, quantite, prix }] pour un produit nouveau (rachat seulement). */
/* ---------- Transformation de produits (recettes) ---------- */
function lignesRecette_(l, eqs, quoi) {
  const vus = {}, o = (Array.isArray(l) ? l : []).slice(0, 20).map(x => {
    const e = eqs.find(y => y.id === String(x && x.produit || ''));
    if (!e) throw new Error('Choisissez un produit de nos stocks pour chaque ' + quoi + '.');
    if (vus[e.id]) throw new Error('« ' + e.nom + ' » apparaît deux fois dans les ' + quoi + 's.');
    vus[e.id] = true;
    return { produit: e.id, quantite: entier_(x.quantite, 1, 100000) };
  });
  if (!o.length) throw new Error('Il faut au moins un produit ' + (quoi === 'ingrédient' ? 'à transformer' : 'obtenu') + '.');
  return o;
}
function enregistrerRecette_(qui, a) {
  const eqs = lire_('Equipements');
  const entrees = lignesRecette_(a.entrees, eqs, 'ingrédient'), sorties = lignesRecette_(a.sorties, eqs, 'produit obtenu');
  if (sorties.some(s => entrees.some(e => e.produit === s.produit))) throw new Error('Un produit ne peut pas être à la fois transformé et obtenu.');
  const ex = a.id ? lire_('Recettes').find(x => x.id === String(a.id)) : null;
  const nom = texte_(a.nom, 80) || (eqs.find(e => e.id === sorties[0].produit) || {}).nom || 'Recette';
  const o = Object.assign(ex || { id: uid_('r') }, { nom, entrees: JSON.stringify(entrees), sorties: JSON.stringify(sorties), note: texte_(a.note, 200), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Recettes', o);
  journal_(qui.nom, ex ? 'Recette modifiée' : 'Recette ajoutée', nom);
  return donnees_(qui);
}
function supprimerRecette_(qui, a) {
  const r = lire_('Recettes').find(x => x.id === String(a.id));
  if (!r) throw new Error('Recette introuvable.');
  supprimer_('Recettes', [r._ligne]);
  journal_(qui.nom, 'Recette supprimée', r.nom);
  return donnees_(qui);
}
/** Transforme : chaque recette choisie, autant de fois que demandé ; les ingrédients sortent des stocks, les produits obtenus y entrent. */
function transformer_(qui, a) {
  const recettes = lire_('Recettes'), eqs = lire_('Equipements'), besoin = {}, gain = {}, faits = [];
  (Array.isArray(a.lignes) ? a.lignes : []).forEach(l => {
    const r = recettes.find(x => x.id === String(l && l.recette || '')), n = entier_(l && l.fois, 0, 100000);
    if (!r || !n) return;
    JSON.parse(r.entrees || '[]').forEach(x => { besoin[x.produit] = (besoin[x.produit] || 0) + x.quantite * n; });
    JSON.parse(r.sorties || '[]').forEach(x => { gain[x.produit] = (gain[x.produit] || 0) + x.quantite * n; });
    faits.push(n + ' × ' + r.nom);
  });
  if (!faits.length) throw new Error('Indiquez combien de fois transformer au moins une recette.');
  const touches = {};
  Object.keys(besoin).forEach(id => {
    const e = eqs.find(x => x.id === id);
    if (!e) throw new Error('Un ingrédient n\'existe plus dans nos stocks : modifiez la recette.');
    const dispo = (Number(e.quantite) || 0) - enPret_(id);
    if (dispo < besoin[id]) throw new Error('« ' + e.nom + ' » : il en faut ' + besoin[id] + ', il n\'y en a que ' + Math.max(0, dispo) + ' disponible(s).');
    e.quantite = String((Number(e.quantite) || 0) - besoin[id]); touches[id] = e;
  });
  Object.keys(gain).forEach(id => {
    const e = eqs.find(x => x.id === id);
    if (!e) throw new Error('Un produit obtenu n\'existe plus dans nos stocks : modifiez la recette.');
    e.quantite = String((Number(e.quantite) || 0) + gain[id]); touches[id] = e;
  });
  Object.keys(touches).forEach(id => { touches[id].modifie_par = qui.nom; touches[id].modifie_le = maintenant_(); ecrire_('Equipements', touches[id]); });
  const nom = id => (eqs.find(x => x.id === id) || {}).nom || '?';
  journal_(qui.nom, 'Transformation', faits.join(', ') + ' — utilisé : ' + Object.keys(besoin).map(id => besoin[id] + ' × ' + nom(id)).join(', ') + ' — obtenu : ' + Object.keys(gain).map(id => gain[id] + ' × ' + nom(id)).join(', '));
  return donnees_(qui);
}
/** Une seule fois : les recettes de fonte du barème de la frappe deviennent des recettes de transformation. */
function graineRecettes_() {
  if (lire_('Reglages').some(x => x.id === 'recettes_graine')) return;
  const fr = lire_('Compagnie').find(x => x.id === 'frappe'), eqs = lire_('Equipements'), deja = lire_('Recettes');
  let lignes = []; try { lignes = JSON.parse(fr && fr.lignes || '[]'); } catch (e) { lignes = []; }
  lignes.filter(l => l.minerai || l.charbon).forEach(l => {
    const e = eqs.find(x => x.id === l.produit);
    if (!e || deja.some(r => JSON.parse(r.sorties || '[]').some(s => s.produit === l.produit))) return;
    const entrees = [];
    if (l.minerai) entrees.push({ produit: l.minerai, quantite: Number(l.parMinerai) || 1 });
    if (l.charbon) entrees.push({ produit: l.charbon, quantite: Number(l.parCharbon) || 1 });
    ecrire_('Recettes', { id: uid_('r'), nom: e.nom, entrees: JSON.stringify(entrees), sorties: JSON.stringify([{ produit: l.produit, quantite: 1 }]), note: 'Fonte', modifie_par: 'installation', modifie_le: maintenant_() });
  });
  ecrire_('Reglages', { id: 'recettes_graine', valeur: maintenant_() });
  MEMO_.t = {};
}

function echangeStocks_(qui, a) {
  const vente = a.sens === 'vente', tiers = texte_(a.tiers, 80);
  const lignes = Array.isArray(a.lignes) ? a.lignes : [];
  if (!lignes.length) throw new Error('Ajoutez au moins un produit.');
  if (lignes.length > 100) throw new Error('Trop de lignes en une fois (100 au maximum).');
  const eqs = lire_('Equipements'), vus = {}, faits = [];
  let total = 0;
  lignes.forEach(l => {
    const q = entier_(l && l.quantite, 1, 100000);
    let prix = montant_(l && l.prix || 0, 'Prix');
    let e = l && l.id ? eqs.find(x => x.id === String(l.id)) : null;
    if (l && l.id && !e) throw new Error('Un produit n\'existe plus dans les stocks : rechargez la page.');
    if (!e) {
      const nom = texte_(l && l.nom, 80);
      if (!nom) throw new Error('Choisissez un produit sur chaque ligne.');
      e = eqs.find(x => normal_(x.nom) === normal_(nom));
      if (!e) {
        if (vente) throw new Error('« ' + nom + ' » n\'est pas dans nos stocks : impossible de le vendre.');
        e = { id: uid_('q'), nom, famille: texte_(l.famille, 40) || 'Divers', categorie: '', quantite: '0', valeur: '0', rachat: '0', note: '' };
        eqs.push(e);
      }
    }
    if (vus[e.id]) throw new Error('« ' + e.nom + ' » apparaît deux fois : regroupez les quantités.');
    vus[e.id] = true;
    if (a.prixStock) {   // rachat des ressources de la Compagnie : prix fixé par la fiche du produit
      prix = Number(e.rachat) || 0;
      if (!prix) throw new Error('« ' + e.nom + ' » n\'a pas de prix de rachat dans nos stocks : renseignez-le d\'abord.');
    }
    const avant = Number(e.quantite) || 0;
    if (vente && avant - enPret_(e.id) < q) throw new Error('« ' + e.nom + ' » : seulement ' + Math.max(0, avant - enPret_(e.id)) + ' disponible(s) dans les coffres.');
    e.quantite = String(vente ? avant - q : avant + q);
    if (!vente && prix && (a.majPrix || !Number(e.rachat))) e.rachat = String(prix);   // retient le prix payé comme prix de rachat
    e.modifie_par = qui.nom; e.modifie_le = maintenant_();
    faits.push({ e, q, prix });
    total += q * prix;
  });
  total = Math.round(total * 100) / 100;
  faits.forEach(f => ecrire_('Equipements', f.e));
  const detail = faits.map(f => f.q + ' × ' + f.e.nom + (f.prix ? ' à ' + f.prix : '')).join(', ');
  if (total > 0) mouvement_(qui, vente ? 'entree' : 'sortie', vente ? 'Ventes de marchandises' : 'Rachat de marchandises', total,
    (vente ? 'Vente' + (tiers ? ' à ' + tiers : '') : 'Rachat' + (tiers ? ' auprès de ' + tiers : '')) + ' : ' + detail, '', '');
  journal_(qui.nom, vente ? 'Stocks : vente' : 'Stocks : rachat', (tiers ? tiers + ' — ' : '') + detail + ' (' + total + ' septimes)');
  return donnees_(qui);
}
/** Mise à jour de plusieurs produits d'un coup (lecture d'une capture d'écran) : lignes = [{ id, quantite }] ou [{ nom, famille, quantite }] pour un nouveau produit. */
/** Autres noms d'un produit (ex. nom anglais) : sans doublon, sans le nom lui-même, 30 au plus. */
function aliasPropres_(liste, nom) {
  const vus = {}, res = [];
  (Array.isArray(liste) ? liste : String(liste || '').split(/[,;\n]/)).forEach(x => {
    const t = texte_(x, 80), k = normal_(t);
    if (t && k !== normal_(nom) && !vus[k] && res.length < 30) { vus[k] = 1; res.push(t); }
  });
  return res;
}
/** Retient les noms lus sur les captures pour les produits choisis à la main : la prochaine capture les reconnaîtra (pour tout le monde). */
function memoriserAlias_(liste) {
  if (!Array.isArray(liste) || !liste.length) return 0;
  const eqs = lire_('Equipements'), modifs = {};
  liste.slice(0, 200).forEach(x => {
    const e = x && eqs.find(q => q.id === String(x.id)), lu = texte_(x && x.lu, 80);
    if (!e || !lu) return;
    const l = json_(e.alias, []);
    if (normal_(lu) === normal_(e.nom) || l.some(y => normal_(y) === normal_(lu))) return;
    l.push(lu); e.alias = JSON.stringify(aliasPropres_(l, e.nom)); modifs[e.id] = e;
  });
  Object.keys(modifs).forEach(id => ecrire_('Equipements', modifs[id]));
  return Object.keys(modifs).length;
}
function ajusterStocks_(qui, a) {
  const lignes = Array.isArray(a.lignes) ? a.lignes : [];
  const appris = memoriserAlias_(a.alias);
  if (!lignes.length && appris) return donnees_(qui);
  if (!lignes.length) throw new Error('Aucune ligne à enregistrer.');
  if (lignes.length > 400) throw new Error('Trop de lignes en une fois (400 au maximum).');
  const eqs = lire_('Equipements'), vus = {};
  let modifies = 0, crees = 0;
  lignes.forEach(l => {
    const q = entier_(l && l.quantite, 0, 100000);
    let e = l && l.id ? eqs.find(x => x.id === String(l.id)) : null;
    if (l && l.id && !e) throw new Error('Un produit n\'existe plus dans les stocks : rechargez la page.');
    if (!e) {
      const nom = texte_(l && l.nom, 80);
      if (!nom) throw new Error('Un produit à créer n\'a pas de nom.');
      e = eqs.find(x => normal_(x.nom) === normal_(nom));
      if (!e) {
        e = { id: uid_('q'), nom, famille: texte_(l.famille, 40) || 'Divers', categorie: '', quantite: '0', valeur: '0', rachat: '0', note: '' };
        eqs.push(e); crees++; e._nouveau = true;
      }
    }
    if (vus[e.id]) throw new Error('« ' + e.nom + ' » apparaît deux fois.');
    vus[e.id] = true;
    const pr = enPret_(e.id);
    if (q < pr) throw new Error('« ' + e.nom + ' » : ' + pr + ' en prêt, le stock ne peut pas descendre à ' + q + '.');
    if (String(q) === String(e.quantite) && e._ligne) return;
    Object.assign(e, { quantite: String(q), modifie_par: qui.nom, modifie_le: maintenant_() });
    const nouveau = e._nouveau; delete e._nouveau;
    ecrire_('Equipements', e);
    if (!nouveau) modifies++;
  });
  journal_(qui.nom, 'Stocks : capture d\'écran', (a.mode === 'ajouter' ? 'ajout' : 'inventaire') + ' — ' + modifies + ' produit(s) mis à jour' + (crees ? ', ' + crees + ' créé(s)' : ''));
  return donnees_(qui);
}
/** Quantité changée directement dans la liste des stocks. */
function quantiteStock_(qui, a) {
  const e = trouver_('Equipements', a.id, 'Produit'), q = entier_(a.quantite, 0, 100000), avant = Number(e.quantite) || 0;
  if (q < enPret_(e.id)) throw new Error('« ' + e.nom + ' » : ' + enPret_(e.id) + ' en prêt, le stock ne peut pas descendre à ' + q + '.');
  if (q === avant) return donnees_(qui);
  Object.assign(e, { quantite: String(q), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Equipements', e);
  journal_(qui.nom, 'Stocks : quantité', e.nom + ' : ' + avant + ' → ' + q);
  return donnees_(qui);
}
/** Fusionne deux produits (doublon, nom anglais…) : les quantités s'additionnent dans celui qu'on garde, l'autre nom devient un « autre nom »,
 *  et tout ce qui pointait vers le produit fondu (recettes, commandes de la Compagnie, prêts) pointe vers celui qu'on garde. */
function fusionnerProduits_(qui, a) {
  const g = trouver_('Equipements', a.garder, 'Produit à garder'), f = trouver_('Equipements', a.fondre, 'Produit à fusionner');
  if (g.id === f.id) throw new Error('Choisissez deux produits différents.');
  let al = []; try { al = JSON.parse(g.alias || '[]'); } catch (e) {}
  let alf = []; try { alf = JSON.parse(f.alias || '[]'); } catch (e) {}
  Object.assign(g, { quantite: String((Number(g.quantite) || 0) + (Number(f.quantite) || 0)), alias: JSON.stringify(aliasPropres_(al.concat([f.nom], alf), g.nom)),
    valeur: Number(g.valeur) ? g.valeur : f.valeur, rachat: Number(g.rachat) ? g.rachat : f.rachat, note: g.note || f.note, modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Equipements', g);
  const vieux = '"' + f.id + '"', neuf = '"' + g.id + '"';
  lire_('Recettes').forEach(r => { if ((r.entrees + r.sorties).indexOf(vieux) >= 0) { r.entrees = String(r.entrees).split(vieux).join(neuf); r.sorties = String(r.sorties).split(vieux).join(neuf); ecrire_('Recettes', r); } });
  lire_('Compagnie').forEach(c => { if (String(c.lignes).indexOf(vieux) >= 0) { c.lignes = String(c.lignes).split(vieux).join(neuf); ecrire_('Compagnie', c); } });
  lire_('Prets').forEach(p => { if (p.equipement === f.id) { p.equipement = g.id; ecrire_('Prets', p); } });
  supprimer_('Equipements', [f._ligne]);
  journal_(qui.nom, 'Stocks : produits fusionnés', f.nom + ' (' + (Number(f.quantite) || 0) + ') → ' + g.nom + ' (maintenant ' + g.quantite + ')');
  return donnees_(qui);
}
function supprimerEquipement_(qui, a, stocks) {
  const e = trouver_('Equipements', a.id, 'Produit');
  if (!stocks && !estArmurerie_(e)) throw new Error('Ce produit n\'est pas rangé dans l\'armurerie.');
  if (enPret_(e.id)) throw new Error('Des pièces sont encore en prêt : faites-les rendre d\'abord.');
  supprimer_('Equipements', [e._ligne]);
  journal_(qui.nom, (stocks ? 'Stocks' : 'Armurerie') + ' : produit retiré', e.nom);
  return donnees_(qui);
}
function preter_(qui, a) {
  const e = trouver_('Equipements', a.equipement, 'Équipement');
  const m = lire_('Comptes').find(x => x.id === String(a.membre) && x.actif === '1');
  if (!m) throw new Error('Choisissez à qui prêter.');
  const q = entier_(a.quantite || 1, 1, 1000), dispo = (Number(e.quantite) || 0) - enPret_(e.id);
  if (q > dispo) throw new Error('Il n\'en reste que ' + dispo + ' en stock.');
  ecrire_('Prets', { id: uid_('l'), equipement: e.id, membre: m.id, quantite: String(q), sortie: dateValide_(a.sortie) || aujourdhui_(), retour: '', etat: 'prete', retenue: '', retenue_paiement: '', note: texte_(a.note, 200), par: qui.nom, le: maintenant_() });
  journal_(qui.nom, 'Armurerie : prêt', e.nom + ' × ' + q + ' à ' + m.nom);
  return donnees_(qui);
}
/** Retour d'un prêt : rendu, abîmé ou perdu (perdu = retiré du stock). Une retenue sur solde peut être fixée. */
function retourPret_(qui, a) {
  const p = trouver_('Prets', a.id, 'Prêt');
  if (p.etat !== 'prete') throw new Error('Ce prêt est déjà clos.');
  const etat = ['rendu', 'abime', 'perdu'].indexOf(a.etat) >= 0 ? a.etat : 'rendu';
  const retenue = etat === 'rendu' ? 0 : montant_(a.retenue || 0, 'Retenue');
  Object.assign(p, { etat, retour: aujourdhui_(), retenue: retenue ? String(retenue) : '', note: texte_([p.note, a.note].filter(Boolean).join(' — '), 200) });
  ecrire_('Prets', p);
  const e = lire_('Equipements').find(x => x.id === p.equipement);
  if (etat === 'perdu' && e) { e.quantite = String(Math.max(0, (Number(e.quantite) || 0) - (Number(p.quantite) || 0))); ecrire_('Equipements', e); }
  const m = lire_('Comptes').find(x => x.id === p.membre);
  journal_(qui.nom, 'Armurerie : retour', (e ? e.nom : '?') + ' — ' + ({ rendu: 'rendu', abime: 'rendu abîmé', perdu: 'perdu' }[etat]) + ' par ' + (m ? m.nom : '?') + (retenue ? ', retenue de ' + retenue + ' sur solde' : ''));
  return donnees_(qui);
}
const CRENEAUX = ['matin', 'apres_midi', 'nuit'];
function enregistrerGarde_(qui, a) {
  const ex = a.id ? trouver_('Planning', a.id, 'Garde') : null;
  const poste = texte_(a.poste, 60);
  if (!poste) throw new Error('Indiquez le poste (lieu de garde).');
  const o = ex || { id: uid_('g') };
  Object.assign(o, { semaine: semaine_(a.semaine), jour: String(entier_(a.jour, 0, 6)), creneau: CRENEAUX.indexOf(a.creneau) >= 0 ? a.creneau : 'matin', poste,
    membres: idsMembres_(a.membres).join(','), note: texte_(a.note, 300), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Planning', o);
  journal_(qui.nom, ex ? 'Planning modifié' : 'Planning : garde ajoutée', poste + ' — semaine du ' + o.semaine);
  return donnees_(qui);
}
function supprimerGarde_(qui, a) {
  const g = trouver_('Planning', a.id, 'Garde');
  supprimer_('Planning', [g._ligne]);
  journal_(qui.nom, 'Planning : garde retirée', g.poste);
  return donnees_(qui);
}
/** Recopie les gardes de la semaine précédente sur la semaine choisie (sans créer de doublon). */
function copierPlanning_(qui, a) {
  const cible = semaine_(a.semaine), source = ajoutJours_(cible, -7);
  const tous = lire_('Planning'), deja = {};
  tous.filter(p => p.semaine === cible).forEach(p => { deja[p.jour + '|' + p.creneau + '|' + normal_(p.poste)] = true; });
  const neufs = tous.filter(p => p.semaine === source && !deja[p.jour + '|' + p.creneau + '|' + normal_(p.poste)])
    .map(p => ({ id: uid_('g'), semaine: cible, jour: p.jour, creneau: p.creneau, poste: p.poste, membres: p.membres, note: p.note, modifie_par: qui.nom, modifie_le: maintenant_() }));
  if (!neufs.length) throw new Error('Rien à recopier : la semaine précédente est vide ou déjà recopiée.');
  ajouterLignes_('Planning', neufs);
  journal_(qui.nom, 'Planning recopié', neufs.length + ' garde(s) vers la semaine du ' + cible);
  return donnees_(qui);
}

// =====================================================================
//  Lois : textes, catégories, mots-clés, infractions du barème liées
// =====================================================================
const liste_ = (v, max, long) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,|\n]/)).map(x => texte_(x, long || 40).replace(/\|/g, ' ')).filter(Boolean))].slice(0, max || 20);
const TYPES_LOI = ['loi', 'decret', 'edit', 'ordonnance'];
function enregistrerLoi_(qui, a) {
  const ex = a.id ? trouver_('Lois', a.id, 'Loi') : null;
  const titre = texte_(a.titre, 150);
  if (!titre) throw new Error('Donnez un titre à la loi.');
  const numero = texte_(a.numero, 30);
  if (numero && lire_('Lois').some(x => x !== ex && x.statut !== 'abrogee' && normal_(x.numero) === normal_(numero))) throw new Error('Une loi en vigueur porte déjà le numéro « ' + numero + ' ».');
  const bar = {}; lire_('Bareme').forEach(b => { bar[b.id] = true; });
  const o = ex || { id: uid_('w') };
  Object.assign(o, { numero, titre, categories: liste_(a.categories, 12).join('|'), texte: texte_(a.texte, 20000), mots_cles: liste_(a.mots_cles, 30).join('|'),
    infractions: (Array.isArray(a.infractions) ? a.infractions : []).map(String).filter((x, i, t) => bar[x] && t.indexOf(x) === i).join(','),
    statut: a.statut === 'abrogee' ? 'abrogee' : 'en_vigueur', date: dateValide_(a.date), type: TYPES_LOI.indexOf(a.type) >= 0 ? a.type : 'loi', modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Lois', o);
  journal_(qui.nom, ex ? 'Loi modifiée' : 'Loi ajoutée', (numero ? numero + ' — ' : '') + titre + (o.statut === 'abrogee' ? ' (abrogée)' : ''));
  return donnees_(qui);
}
function supprimerLoi_(qui, a) {
  const l = trouver_('Lois', a.id, 'Loi');
  supprimer_('Lois', [l._ligne]);
  journal_(qui.nom, 'Loi supprimée', (l.numero ? l.numero + ' — ' : '') + l.titre);
  return donnees_(qui);
}

// =====================================================================
//  Équipement de la garde : inventaire propre à la garde (armures, armes…), indépendant de « Nos stocks » et du trésor
// =====================================================================
const ETATS_DOTATION_ = ['neuf', 'bon', 'use', 'reparer', 'hs'];
function enregistrerDotation_(qui, a) {
  const ex = a.id ? trouver_('Dotations', a.id, 'Équipement') : null;
  const nom = texte_(a.nom, 80);
  if (!nom) throw new Error('Donnez un nom à l\'équipement.');
  const etat = ETATS_DOTATION_.indexOf(a.etat) >= 0 ? a.etat : 'bon';
  if (lire_('Dotations').some(x => (!ex || x.id !== ex.id) && normal_(x.nom) === normal_(nom) && (x.etat || 'bon') === etat)) throw new Error('« ' + nom + ' » existe déjà dans cet état : changez plutôt sa quantité.');
  const q = entier_(a.quantite, 0, 100000);
  const o = ex || { id: uid_('dt') };
  Object.assign(o, { nom, categorie: texte_(a.categorie, 40) || 'Divers', quantite: String(q), etat, emplacement: texte_(a.emplacement, 80), note: texte_(a.note, 500), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Dotations', o);
  journal_(qui.nom, 'Équipement de la garde : ' + (ex ? 'modifié' : 'ajouté'), nom + ' × ' + q + ' (' + o.categorie + ')');
  return donnees_(qui);
}
function ajusterDotation_(qui, a) {
  const o = trouver_('Dotations', a.id, 'Équipement');
  const avant = Number(o.quantite) || 0, apres = Math.max(0, Math.min(100000, avant + Math.round(Number(a.delta) || 0)));
  if (apres === avant) return donnees_(qui);
  Object.assign(o, { quantite: String(apres), modifie_par: qui.nom, modifie_le: maintenant_() });
  ecrire_('Dotations', o);
  journal_(qui.nom, 'Équipement de la garde : quantité', o.nom + ' : ' + avant + ' → ' + apres);
  return donnees_(qui);
}
function supprimerDotation_(qui, a) {
  const o = trouver_('Dotations', a.id, 'Équipement');
  supprimer_('Dotations', [o._ligne]);
  journal_(qui.nom, 'Équipement de la garde : retiré', o.nom + ' × ' + o.quantite);
  return donnees_(qui);
}

/** Recensement hebdomadaire d'une thanerie : le thane indique quels citoyens rattachés à sa thanerie lui ont payé leur citoyenneté.
 *  Rien n'entre au trésor de la Châtellerie. Une seule fiche par thanerie et par semaine (remplacée si on recense à nouveau). */
function recenserThanerie_(qui, a) {
  const th = lire_('Etablissements').find(e => e.id === String(a.thanerie) && e.categorie === 'thanerie');
  if (!th) throw new Error('Thanerie introuvable.');
  const sem = semaine_(a.semaine);
  if (sem > lundi_(aujourdhui_())) throw new Error('On ne recense pas une semaine à venir.');
  const rattaches = lire_('Citoyens').filter(c => c.thanerie === th.id).map(c => c.id);
  const payes = (Array.isArray(a.payes) ? a.payes : []).map(String).filter((x, i, t) => t.indexOf(x) === i && rattaches.indexOf(x) >= 0);
  const ex = lire_('Recensements').find(r => r.thanerie === th.id && r.semaine === sem);
  const o = ex || { id: uid_('rc'), thanerie: th.id, semaine: sem };
  Object.assign(o, { payes: JSON.stringify(payes), par: qui.nom, le: maintenant_() });
  ecrire_('Recensements', o);
  journal_(qui.nom, 'Recensement de thanerie', th.nom + ' — semaine du ' + sem.split('-').reverse().join('/') + ' : ' + payes.length + ' citoyen(s) à jour sur ' + rattaches.length);
  return donnees_(qui);
}

/** Loyer d'une habitation « à payer aux doléances » : l'occupant vient payer une ou plusieurs semaines. */
function encaisserLoyerMaison_(qui, a) {
  const h = lire_('Maisons').find(x => x.id === String(a.maison));
  if (!h) throw new Error('Habitation introuvable.');
  if (h.actif !== '1' || h.etab) throw new Error('Cette habitation n\'a pas de loyer à encaisser ici.');
  const m = Number(h.loyer) || 0;
  if (!(m > 0)) throw new Error('Le loyer de cette habitation est à 0.');
  const semaines = (Array.isArray(a.semaines) ? a.semaines : []).map(semaine_).filter((s, i, t) => t.indexOf(s) === i).sort();
  if (!semaines.length) throw new Error('Choisissez au moins une semaine.');
  if (semaines.length > 26) throw new Error('26 semaines au maximum en une fois.');
  semaines.forEach(s => payer_(qui, 'loyer_maison', h.id, s, m, 'Loyer ' + h.nom + (h.occupant ? ' (' + h.occupant + ')' : '') + ' — payé aux doléances', a.note));
  journal_(qui.nom, 'Loyer payé aux doléances', h.nom + ' : ' + semaines.length + ' semaine(s), ' + (m * semaines.length) + ' septimes');
  return donnees_(qui);
}
