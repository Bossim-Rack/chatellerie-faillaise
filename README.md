# Châtellerie de Faillaise

Registre de la Châtellerie :

- **La garde** : personnel (grades, statuts, soldes, primes), missions et **rapports de mission**, **planning des gardes** (qui, où, quel créneau), **armurerie** (stock, prêts, retours, retenues sur solde), versement des soldes.
- **Justice** : **lois** (textes, catégories, recherche par mots-clés), **barème des peines** modifiable, **affaires** et **casier** par personne, **amendes** encaissées au trésor, **prison** (cellules, date de sortie, évasions), **avis de recherche** avec prime.
- **Finances** : taxes des entreprises et des thaneries (% des recettes déclarées), loyers, citoyenneté hebdomadaire, trésor et **bilan** (graphiques, prévision de la semaine suivante, classement des retards, export CSV).
- **Administration** : **annonces** sur l'accueil (pour tous ou certains grades), comptes, journal, grades et droits.

- **La page** (dossier `docs/`) est hébergée sur **GitHub Pages**.
- **Le serveur** (dossier `serveur/`) est un script **Google Apps Script** qui range les données dans un **Google Sheets** créé tout seul (« Châtellerie de Faillaise — Données »).
- Monnaie : **septimes**. Les semaines commencent le **lundi**. Un paiement peut être rangé sur une semaine passée.

```
docs/            la page (index.html, style.css, app.js, config.js)
serveur/         le serveur Apps Script (Code.gs, appsscript.json)
outils/          aperçu local et scripts de publication
```

---

## ☁️ Nouvelle architecture : Cloudflare (API Workers + base D1)

Le site reste sur **GitHub Pages** (dossier `docs/`). Le serveur passe de Google Apps Script à une **API Cloudflare Workers**
avec une **base D1** (dossier `api/`). Les deux sont gratuits pour une appli de cette taille.

- La **logique** de l'appli est toujours dans `serveur/Code.gs` : c'est là qu'on modifie le serveur.
- `api/src/couche-d1.js` remplace ce qui venait de Google (Sheets → tables D1, sessions, réglages).
- `npm run api:construire` assemble les deux dans `api/dist/worker.js` (fait automatiquement par les commandes ci-dessous).
- La base se crée et se complète toute seule (nouvelles colonnes ajoutées dans `TABLES` comprises).
- Les **loyers du lundi** sont inscrits chaque lundi à 5 h UTC (réglage `crons` dans `api/wrangler.toml`).

| Je veux… | Commande |
|---|---|
| essayer en local (base de test) | `npm run apercu` → http://localhost:8080 |
| mettre l'API en ligne (après une modif de `serveur/Code.gs`) | `npm run api:publier` |
| recopier les données du Google Sheets | Sheets : *Fichier → Télécharger → Microsoft Excel (.xlsx)*, mets le fichier dans ce dossier sous le nom `export.xlsx`, puis `npm run api:importer -- export.xlsx --remote` (sans `--remote` : dans la base de test locale) |
| essayer le site local sur la vraie API | `npm run apercu -- en-ligne` |
| brancher le site public sur Cloudflare | `npm run basculer` |
| revenir à l'ancien serveur Google en cas de souci | `npm run basculer -- google` |
| modifier le site (`docs/`) | `npm run site:publier -- "ce qui a changé"` (inchangé) |

⚠ `export.xlsx` contient les empreintes des mots de passe : il est exclu de git, ne le publie jamais.

---

## 1. Essayer sur ton ordinateur (aperçu local)

```bash
npm install
npm run apercu
```

Ouvre <http://localhost:8080>, choisis **Jarl** et choisis un mot de passe : c'est l'aperçu, les données restent dans `.apercu/` (supprime ce dossier pour repartir de zéro). Rien ne touche la vraie base.

---

## 2. Mettre en ligne (une seule fois)

### a. Le dépôt GitHub et la page

```bash
git init -b main
git add -A
git commit -m "Première version"
gh repo create chatellerie-faillaise --public --source . --push
```

Puis active GitHub Pages : **Settings → Pages → Source : Deploy from a branch → Branch : `main`, dossier `/docs` → Save**
(ou en une commande : `gh api -X POST repos/Bossim-Rack/chatellerie-faillaise/pages -f "source[branch]=main" -f "source[path]=/docs"`).

L'adresse du site sera : **https://bossim-rack.github.io/chatellerie-faillaise/**

### b. Le serveur Apps Script

```bash
npm run serveur:creer      # crée le projet Apps Script (une seule fois)
npm run serveur:envoyer    # envoie le code
```

Ouvre le projet (`npx clasp open`), choisis la fonction **`installer`** dans la liste en haut, clique **Exécuter** et **accepte les autorisations**. Cela crée la base, les grades, les statuts et le compte **Jarl**.

Puis publie le serveur :

```bash
npm run serveur:publier
```

La première fois, cela crée l'application Web et écrit son adresse dans `docs/config.js`. Envoie ensuite ce changement sur GitHub :

```bash
npm run site:publier
```

### c. Première connexion

Ouvre le site, choisis **Jarl** et **choisis ton mot de passe** (deux fois). Va dans **Grades et droits → Réglages** pour régler la taxe par défaut, la citoyenneté par semaine et le début du registre, puis crée les comptes dans **Comptes** : chacun choisira son mot de passe à sa première connexion.

---

## 3. Au quotidien

| Je modifie… | Commande |
|---|---|
| la page (`docs/`) | `npm run site:publier` (en ligne en 1 à 2 minutes) |
| le serveur (`serveur/Code.gs`) | `npm run serveur:publier` (l'adresse ne change pas) |

Tu peux ajouter un message : `npm run site:publier -- "Nouvelle page"`.

---

## Bon à savoir

- **Nouvelles pages et droits** : les grades existants reçoivent des droits proposés sur les pages ajoutées (Planning, Armurerie, Justice, Prison, Avis de recherche, Bilan, Annonces). Le Jarl les ajuste dans « Grades et droits ».
- **Barème** : un barème de départ (19 infractions, du délit mineur au crime) est installé à la première ouverture ; il se modifie dans Justice → Barème des peines.
- **Retenues sur solde** : un équipement perdu ou abîmé peut entraîner une retenue, prélevée automatiquement au prochain versement du solde (annuler ce versement remet la retenue à prélever).

- **Mot de passe oublié** : un compte qui a le droit de modifier « Comptes » coche « Réinitialiser le mot de passe » ; la personne en choisira un nouveau à sa prochaine connexion.
- **Retards** : comptés à partir du « Début du registre » (ou de la date « depuis » de chaque fiche, si elle est plus récente). La semaine en cours est « à payer », pas « en retard ».
- **Annuler un paiement** : dans « Trésor », bouton « Annuler » sur le mouvement ; la semaine redevient due.
- **Les données** sont dans le Google Sheets du compte qui a publié le serveur ; tu peux le consulter, mais modifie-les plutôt depuis l'appli.
- Seul un **Jarl** peut nommer ou modifier un Jarl, et il en reste toujours au moins un actif.

## Loyers automatiques (déclencheur du lundi)

Les loyers des maisons louées et des établissements actifs sont inscrits au trésor chaque semaine, sans validation.
Ils sont ajoutés à chaque ouverture de l'appli et, une fois le déclencheur installé, chaque lundi vers 6 h.

Installation (une seule fois, après `npm run serveur:publier`) : `npx clasp open`, choisis la fonction
**`installerDeclencheurLoyers`**, clique **Exécuter** et accepte la nouvelle autorisation
(« exécuter quand vous n'êtes pas là »). Le relancer ne crée pas de doublon.
