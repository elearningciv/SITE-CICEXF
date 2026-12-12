# Site CICEXF (www.cicexf.com)

## Publication : toujours publier directement

Le propriétaire veut que chaque travail sur le site soit publié directement, sans lui demander de confirmation ni d'étape manuelle.

- Publier = pousser sur la branche `main` de GitHub (elearningciv/SITE-CICEXF). Hostinger reconstruit et met le site en ligne tout seul, en une minute environ.
- Avant de pousser : `npx tsc --noEmit` et `npm run build` doivent passer.
- Après avoir poussé : vérifier que www.cicexf.com sert la nouvelle version, par exemple en comparant le nom `assets/index-*.js` de `dist/index.html` avec celui de la page en ligne.
- Ne jamais demander au propriétaire de lancer un build, de déposer des fichiers sur Hostinger ou de confirmer une fusion dans `main`.
- Exception : l'assistant ADILINE (`functions/`) a besoin de `firebase deploy --only functions`, qui ne part pas avec `main`.

## Communication

Le propriétaire écrit en français, souvent depuis son téléphone. Répondre en français, en phrases courtes et simples, sans longues explications.
