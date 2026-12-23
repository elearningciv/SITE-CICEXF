# Site CICEXF (www.cicexf.com)

## Publication : toujours publier directement

Le propriétaire veut que chaque travail sur le site soit publié directement, sans lui demander de confirmation ni d'étape manuelle.

- Publier = pousser sur la branche `main` de GitHub (elearningciv/SITE-CICEXF). Hostinger reconstruit et met le site en ligne tout seul, en une minute environ.
- Avant de pousser : `npx tsc --noEmit` et `npm run build` doivent passer.
- Après avoir poussé : vérifier que www.cicexf.com sert la nouvelle version, par exemple en comparant le nom `assets/index-*.js` de `dist/index.html` avec celui de la page en ligne.
- Ne jamais demander au propriétaire de lancer un build, de déposer des fichiers sur Hostinger ou de confirmer une fusion dans `main`.
- Fonctions Firebase (`functions/` : ADILINE, contenu du site, e-learning…) : elles ne sont pas sur Hostinger. Le workflow GitHub `.github/workflows/deploy-functions.yml` déploie tout seul ADILINE (`adilineChat`), les candidatures (`recrutementCandidature` : vérification des pièces et note du dossier par ADI, ZIP de l'admin, vues et clics des offres (Firestore `recrutement_stats`) ; `recrutementOffreLue` : à chaque ajout ou modification d'une offre, ADI lit son texte et tous ses documents, même scannés, et prépare sa fiche de lecture — pièces, critères éliminatoires, grille de notation, note minimale — gardée dans Storage sous `recrutement/lecture/`) la classe virtuelle (`classeVisio`), le dépôt des exercices (`depotExercice`) et les fonctions du contenu du site (`siteContent`, `site*Changed`) à chaque push sur `main` qui touche `functions/` (ou à la demande : Actions › Déployer les fonctions › Run workflow), Actif depuis le 14/12/2026 : connexion à Google sans clé (compte de service `github-deploy`, pool d'identités `github`, fournisseur `site-cicexf` limité au dépôt elearningciv/SITE-CICEXF ; variables du dépôt `GCP_WIF_PROVIDER` et `GCP_SA_EMAIL`). Après un push qui touche `functions/`, vérifier que l'exécution « Déployer les fonctions » réussit (`gh run list --workflow deploy-functions.yml`) ; s'il manque une autorisation, le journal la nomme.
- Le workflow ne déploie jamais `elearning` : ses corrigés (`functions/elearning/keys/`), `simulation.json` et `reviewers.json` ne sont volontairement pas sur GitHub. `elearning`, `notifyNewProspect` et `certificateMail` se déploient à la main, depuis le PC du propriétaire.
- Déploiement à la main, depuis un poste où Firebase est connecté : `cd functions && npm install`, puis `npx firebase deploy --only functions:cicexf:<nom> --project project-a93f5a0f-743d-4552-852 --non-interactive` (ADILINE : `adilineChat`). En cas d'erreur « Failed to make request » (coupure réseau), relancer.
- `metaWebhook` (Facebook, Instagram) est désactivé dans `functions/index.js` (ligne en commentaire) tant que ses codes META_* ne sont pas enregistrés : sans eux, tout déploiement de fonctions échoue.
- Une session dans le cloud n'a ni accès Firebase ni accès aux secrets GitHub.

## Référencement (Google)

- Le build écrit une page HTML lisible sans JavaScript pour chaque page, formation, pôle, réalisation, article et offre (`scripts/prerender.ts`, contenu lu depuis `siteContent?content`, sans lecture Firestore), plus `404.html`, `sitemap.xml` et `robots.txt`. `public/.htaccess` les sert (`/formations/<slug>` → `_pages/formations/<slug>.html`, `/recrutement?offre=<id>` → `_pages/recrutement/<id>.html`) et répond 404 aux adresses inconnues.
- Ce qui est ajouté dans l'administration n'a sa page pour Google qu'au push suivant sur `main` (Hostinger reconstruit). D'ici là, l'adresse ouvre la page de la rubrique, puis l'application affiche l'élément.
- Titres et descriptions des pages : `src/seo.ts`. Adresse, titre et description des fiches : `usePageDetail` (`src/lib/pageSeo.ts`).

## Classe virtuelle (visioconférence)

- Pas d'onglet dans le menu (demande du propriétaire, 21/12/2026) : la page `/classe-virtuelle` (`src/components/ClasseVirtuelle.tsx`) ne s'ouvre qu'avec le lien envoyé, hors plan du site et hors Google (noindex). L'administrateur programme les classes dans l'administration › Classe virtuelle (`AdminClasseVirtuelle.tsx`) et envoie le lien par WhatsApp, e-mail, SMS ou « Autres… ».
- Une classe par formation : un lien participants pour toutes ses séances (`?classe=<id>`) et un lien animateurs (`&animateur=<clé>`) pour l'administrateur et le formateur. Les participants entrent 15 minutes avant chaque séance et jusqu'à 1 heure après la fin (heure d'Abidjan, GMT) ; les animateurs à tout moment.
- Visio sur Jitsi Meet public (meet.jit.si), gratuit et sans limite : choix final du propriétaire le 21/12/2026. Daily a été essayé puis abandonné : il exige une carte bancaire même pour ses minutes gratuites, et 3 classes de 35 personnes coûteraient environ 270 $ par mois. Ne pas reproposer de service payant sans que le propriétaire le demande.
- La visio s'ouvre dans un nouvel onglet : intégrée au site, meet.jit.si la coupe au bout de 5 minutes. Le lien (`lienJitsi`, `src/lib/classeVirtuelle.ts`) épure l'écran avec les seuls réglages que meet.jit.si accepte dans l'adresse : nom rempli et non modifiable, sujet « CICEXF · titre », pas d'écran d'avant-réunion, boutons réduits (participants : sans partage d'écran), sans invitation, réactions, GIF, tableau blanc ni sondages. Le logo Jitsi ne peut pas être retiré : le logo du CICEXF passe par un fond d'écran (`fondEcranCicexf`, bouton « Télécharger le fond CICEXF » du guide animateur), que le formateur met comme arrière-plan virtuel.
- Sur meet.jit.si, le premier animateur clique « Je suis l'hôte » et se connecte avec Google pour ouvrir la salle ; il donne ensuite les droits de modérateur à l'administrateur. Enregistrement : enregistrement local de Jitsi (Chrome ou Edge sur ordinateur).
- Fonction `classeVisio` (`functions/classeVisio.js`, déployée par le workflow) : garde les classes dans Firestore `classes_visio` (présences dans `classes_visio/<id>/presences`) et ne donne le nom de la salle (`cicexf-` + 14 caractères au hasard) qu'au moment d'entrer, pendant les séances (ou à tout moment pour les animateurs). Rien de la classe n'est dans `siteContent`.

## E-learning : dépôt des exercices (ZIP)

- Demande du propriétaire (23/12/2026) : il crée chaque exercice dans l'administration › E-learning › « Exercices à déposer » (`src/components/AdminExercices.tsx`), copie son lien (`/e-learning#depot/<exercice>`) et l'envoie aux participants de ses formations. Ils écrivent nom, prénom, e-mail, téléphone et envoient un seul fichier ZIP (100 Mo au plus), sans compte (`src/components/elearning/DepotExercice.tsx`, `src/lib/exercices.ts`). Il télécharge les fichiers un par un ou tous ensemble (ZIP avec la liste des participants).
- Fonction `depotExercice` (`functions/exercices.js`, déployée par le workflow, séparée de `elearning`) : exercices et dépôts dans Firestore `exercices` et `exercices/<id>/depots`, fichiers dans Storage `exercices/depots/<id>/` (`exercices/attente/` : envois inachevés, effacés après 2 jours). Le site n'y accède jamais directement : aucune règle à ajouter. Le fichier va du navigateur à Storage par une adresse d'envoi à usage unique, qui permet de reprendre après une coupure.
- Contrôle en ligne sans donnée réelle : exercice `essai` (ZIP de 1 Mo au plus, vérifié puis effacé, rien n'est enregistré).

## E-learning : bloquer un participant sur une formation

- Demande du propriétaire (23/12/2026) : administration › E-learning › Apprenants, bouton « Bloquer » / « Débloquer » sous chaque formation d'un participant (`AdminAcces.tsx`, `setLearnerAccess` dans `src/lib/elearningCourses.ts`).
- Le blocage est écrit par la fonction `elearning` (action `block`, administrateurs seulement) dans l'inscription `learners/<uid>/enrollments/<formation>` (`blocked`, `blockedAt`) ; aucune règle Firestore à changer. La fonction refuse alors les quiz et tout nouveau certificat ; la progression et un certificat déjà délivré sont conservés, les autres formations restent ouvertes. Le site suit les inscriptions en direct (`watchEnrollments`, même lecture Firestore que `getEnrollments`) : le participant sort de la formation aussitôt et un nouveau message s'affiche sans recharger la page.
- Message au participant (demande du même jour) : la fenêtre « Bloquer » a un message facultatif, et « Écrire un message » reste disponible ensuite ; chaque message envoyé a un bouton « Supprimer » avec confirmation (il disparaît aussi chez le participant). Même action `block` (champ `message`, 2 000 caractères au plus ; champ `deleteMessage` : identifiant du message à supprimer) ; messages gardés dans l'inscription (`messages`, 50 au plus), lus dans « Messagerie » de l'espace e-learning (`#messages`). L'ouverture de la messagerie appelle l'action `messagesRead` : l'administrateur voit « lu ». Rien n'est envoyé par e-mail.

## Communication

Le propriétaire écrit en français, souvent depuis son téléphone. Répondre en français, en phrases courtes et simples, sans longues explications.
