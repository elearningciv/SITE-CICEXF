# Site CICEXF (www.cicexf.com)

## Publication : toujours publier directement

Le propriétaire veut que chaque travail sur le site soit publié directement, sans lui demander de confirmation ni d'étape manuelle.

- Publier = pousser sur la branche `main` de GitHub (elearningciv/SITE-CICEXF). Hostinger reconstruit et met le site en ligne tout seul, en une minute environ.
- Avant de pousser : `npx tsc --noEmit` et `npm run build` doivent passer.
- Après avoir poussé : vérifier que www.cicexf.com sert la nouvelle version, par exemple en comparant le nom `assets/index-*.js` de `dist/index.html` avec celui de la page en ligne.
- Ne jamais demander au propriétaire de lancer un build, de déposer des fichiers sur Hostinger ou de confirmer une fusion dans `main`.
- Fonctions Firebase (`functions/` : ADILINE, contenu du site, e-learning…) : elles ne sont pas sur Hostinger. Le workflow GitHub `.github/workflows/deploy-functions.yml` les déploie tout seul à chaque push sur `main` qui touche `functions/` (ou à la demande : Actions › Déployer les fonctions › Run workflow), dès que le secret du dépôt `GCP_SA_KEY` existe. Sans ce secret, il saute le déploiement.
- Déploiement à la main, depuis un poste où Firebase est connecté : `cd functions && npm install`, puis `firebase deploy --only functions:cicexf:<nom> --project project-a93f5a0f-743d-4552-852` (ADILINE : `adilineChat` et `metaWebhook`, qui utilise aussi `adiline.js`).
- Une session dans le cloud n'a ni accès Firebase ni accès aux secrets GitHub.

## À faire une seule fois (session sur le PC du propriétaire)

1. Créer la clé du déploiement automatique : un compte de service `github-deploy` dans le projet Google `project-a93f5a0f-743d-4552-852`, avec les rôles Administrateur Cloud Functions, Utilisateur du compte de service, Administrateur Firebase, Lecteur Secret Manager et Administrateur Artifact Registry ; une clé JSON de ce compte, enregistrée comme secret `GCP_SA_KEY` du dépôt elearningciv/SITE-CICEXF (`gh secret set GCP_SA_KEY < cle.json`), puis supprimer le fichier de la clé.
2. Lancer le workflow « Déployer les fonctions » et vérifier qu'il réussit (s'il manque une autorisation, le journal la nomme : l'ajouter au compte de service).
3. Cela met en ligne la mise à jour en attente : ADILINE présente les offres de recrutement en cours avec le texte de leurs PDF (nouvelle dépendance `unpdf`).
4. Retirer cette section une fois fait.

## Communication

Le propriétaire écrit en français, souvent depuis son téléphone. Répondre en français, en phrases courtes et simples, sans longues explications.
