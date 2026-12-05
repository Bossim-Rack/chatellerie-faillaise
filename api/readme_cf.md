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

