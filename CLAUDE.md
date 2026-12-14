# Site CICEXF (www.cicexf.com)

## Publication : toujours publier directement

Le propriétaire veut que chaque travail sur le site soit publié directement, sans lui demander de confirmation ni d'étape manuelle.

- Publier = pousser sur la branche `main` de GitHub (elearningciv/SITE-CICEXF). Hostinger reconstruit et met le site en ligne tout seul, en une minute environ.
- Avant de pousser : `npx tsc --noEmit` et `npm run build` doivent passer.
- Après avoir poussé : vérifier que www.cicexf.com sert la nouvelle version, par exemple en comparant le nom `assets/index-*.js` de `dist/index.html` avec celui de la page en ligne.
- Ne jamais demander au propriétaire de lancer un build, de déposer des fichiers sur Hostinger ou de confirmer une fusion dans `main`.
- Fonctions Firebase (`functions/` : ADILINE, contenu du site, e-learning…) : elles ne sont pas sur Hostinger. Le workflow GitHub `.github/workflows/deploy-functions.yml` déploie tout seul ADILINE (`adilineChat`) et les fonctions du contenu du site (`siteContent`, `site*Changed`) à chaque push sur `main` qui touche `functions/` (ou à la demande : Actions › Déployer les fonctions › Run workflow), dès que l'accès à Google est configuré (variables du dépôt `GCP_WIF_PROVIDER` et `GCP_SA_EMAIL`, ou secret `GCP_SA_KEY`). Sans cet accès, il saute le déploiement.
- Le workflow ne déploie jamais `elearning` : ses corrigés (`functions/elearning/keys/`), `simulation.json` et `reviewers.json` ne sont volontairement pas sur GitHub. `elearning`, `notifyNewProspect` et `certificateMail` se déploient à la main, depuis le PC du propriétaire.
- Déploiement à la main, depuis un poste où Firebase est connecté : `cd functions && npm install`, puis `npx firebase deploy --only functions:cicexf:<nom> --project project-a93f5a0f-743d-4552-852 --non-interactive` (ADILINE : `adilineChat`). En cas d'erreur « Failed to make request » (coupure réseau), relancer.
- `metaWebhook` (Facebook, Instagram) est désactivé dans `functions/index.js` (ligne en commentaire) tant que ses codes META_* ne sont pas enregistrés : sans eux, tout déploiement de fonctions échoue.
- Une session dans le cloud n'a ni accès Firebase ni accès aux secrets GitHub.

## À faire une seule fois (session sur le PC du propriétaire, avec son accord)

ADILINE et ses offres de recrutement sont déjà en ligne (déployés à la main le 14/12/2026). Reste à donner à GitHub l'accès à Google, de préférence sans clé :
1. Avec l'accord du propriétaire (c'est un changement d'accès au projet Google) : dans le projet `project-a93f5a0f-743d-4552-852`, créer le compte de service `github-deploy` avec les rôles Administrateur Cloud Functions, Utilisateur du compte de service, Administrateur Firebase, Lecteur Secret Manager et Administrateur Artifact Registry ; créer un pool d'identités de charge de travail avec un fournisseur OIDC GitHub (`https://token.actions.githubusercontent.com`) limité au dépôt (`assertion.repository == 'elearningciv/SITE-CICEXF'`) ; donner à ce dépôt le rôle Utilisateur Workload Identity sur le compte de service.
2. Enregistrer les variables du dépôt (ce ne sont pas des secrets) : `gh variable set GCP_WIF_PROVIDER` (projects/<numéro>/locations/global/workloadIdentityPools/<pool>/providers/<fournisseur>) et `gh variable set GCP_SA_EMAIL`.
3. Lancer le workflow « Déployer les fonctions » et vérifier qu'il réussit (s'il manque une autorisation, le journal la nomme : l'ajouter au compte de service).
4. Retirer cette section une fois fait.

## Communication

Le propriétaire écrit en français, souvent depuis son téléphone. Répondre en français, en phrases courtes et simples, sans longues explications.
