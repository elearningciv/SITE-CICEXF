# Site CICEXF (www.cicexf.com)

## Publication : toujours publier directement

Le propriétaire veut que chaque travail sur le site soit publié directement, sans lui demander de confirmation ni d'étape manuelle.

- Publier = pousser sur la branche `main` de GitHub (elearningciv/SITE-CICEXF). Hostinger reconstruit et met le site en ligne tout seul, en une minute environ.
- Avant de pousser : `npx tsc --noEmit` et `npm run build` doivent passer.
- Après avoir poussé : vérifier que www.cicexf.com sert la nouvelle version, par exemple en comparant le nom `assets/index-*.js` de `dist/index.html` avec celui de la page en ligne.
- Ne jamais demander au propriétaire de lancer un build, de déposer des fichiers sur Hostinger ou de confirmer une fusion dans `main`.
- Exception : l'assistant ADILINE et les autres fonctions (`functions/`) ne partent pas avec `main`. Il faut `cd functions && npm install`, puis `firebase deploy --only functions:cicexf:<nom> --project project-a93f5a0f-743d-4552-852` pour chaque fonction modifiée (ADILINE : `adilineChat` et `metaWebhook`, qui utilise aussi `adiline.js`).
- Une session dans le cloud n'a pas d'accès Firebase : elle pousse le code sur `main`, note le déploiement ci-dessous et le signale en une phrase. Une session ouverte sur le PC du propriétaire, où Firebase est connecté, fait le déploiement puis retire la ligne.

## Déploiements de fonctions en attente

- `adilineChat` et `metaWebhook` : ADILINE présente les offres de recrutement en cours, avec le texte de leurs documents PDF (nouvelle dépendance `unpdf`).

## Communication

Le propriétaire écrit en français, souvent depuis son téléphone. Répondre en français, en phrases courtes et simples, sans longues explications.
