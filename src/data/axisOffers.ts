import { axisKey } from './domainContent';

/**
 * Offers detailed under an accompaniment axis (Accompagnement tab): each one has its own photo,
 * context, objectives, services, deliverables and audiences. Keys: see axisKey in domainContent.ts.
 */

export interface AxisOffer {
  id: string;
  category: string;
  title: string;
  /** One-line promise shown on the card */
  tagline: string;
  imageUrl: string;
  /** lucide-react icon name, see AxisOffers.tsx */
  iconName: string;
  /** Paragraphs */
  context: string[];
  /** What changes for the client, shown right after the context */
  benefits?: string[];
  objectives: string[];
  /** What the offer includes */
  services: string[];
  deliverables: string[];
  audiences: string[];
  /** Indicative lead time, or the kind of contract */
  duration: string;
  /** Label of duration, "Délai indicatif" by default */
  durationLabel?: string;
  tools: string[];
}

export interface AxisOfferCatalog {
  title: string;
  intro: string;
  categories: string[];
  /** Heading of the tools list, "Exemples d'outils et de technologies…" by default */
  toolsLabel?: string;
  offers: AxisOffer[];
}

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&h=750&q=80`;

const SOFTWARE_OFFERS: AxisOfferCatalog = {
  title: 'Nos offres en développement logiciel et solutions applicatives',
  intro: "Du site vitrine à l'application métier, le CICEXF conçoit, développe et met en ligne les outils numériques dont votre organisation a besoin. Chaque offre part de vos objectifs, se construit avec vos équipes et se termine par une solution livrée, documentée et prise en main.",
  categories: ['Sites web', 'Applications', 'Données et IA', 'Infrastructure et support'],
  offers: [
    {
      id: 'sites-internet-professionnels',
      category: 'Sites web',
      title: 'Création de sites internet professionnels',
      tagline: 'Un site complet, à votre image, que vos équipes mettent à jour en toute autonomie.',
      imageUrl: photo('1559028012-481c04fa702d'),
      iconName: 'Globe',
      context: [
        "Votre site internet est souvent le premier contact entre votre organisation et ses clients, ses partenaires ou ses bailleurs. Un site daté, lent ou impossible à mettre à jour donne une image peu fiable et fait perdre des opportunités.",
        "Le CICEXF conçoit des sites institutionnels et d'entreprise de plusieurs pages, adaptés aux téléphones, rapides et faciles à administrer : présentation de l'organisation, services, actualités, documents à télécharger, formulaires de contact et, si besoin, plusieurs langues."
      ],
      objectives: [
        "Donner une image professionnelle et crédible de votre organisation.",
        "Présenter clairement vos activités, vos services et vos réalisations.",
        "Être bien référencé sur Google et attirer de nouveaux contacts.",
        "Permettre à vos équipes de publier elles-mêmes actualités et documents."
      ],
      services: [
        "Atelier de cadrage : objectifs, publics, arborescence et contenus.",
        "Maquettes graphiques fidèles à votre charte et à votre logo.",
        "Développement adapté à tous les écrans : ordinateur, tablette et téléphone.",
        "Espace d'administration pour gérer les pages, les actualités et les documents.",
        "Référencement naturel (SEO) de base et statistiques de visites.",
        "Nom de domaine, hébergement, certificat de sécurité (HTTPS) et adresses e-mail."
      ],
      deliverables: [
        "Un site en ligne sur votre nom de domaine.",
        "Les accès administrateur et un guide de mise à jour.",
        "La formation de vos responsables du contenu.",
        "Une assistance au démarrage après la mise en ligne."
      ],
      audiences: [
        "Entreprises, PME et cabinets.",
        "Institutions publiques, collectivités et projets.",
        "ONG, associations, écoles et centres de formation."
      ],
      duration: '4 à 8 semaines',
      tools: ['WordPress', 'React', 'Figma', 'Google Search Console']
    },
    {
      id: 'sites-vitrines',
      category: 'Sites web',
      title: 'Sites vitrines et pages de présentation',
      tagline: 'Une présence en ligne simple, rapide et efficace pour être trouvé et contacté.',
      imageUrl: photo('1547658719-da2b51169166'),
      iconName: 'LayoutTemplate',
      context: [
        "Beaucoup d'entrepreneurs, de PME et de professionnels indépendants n'ont pas besoin d'un grand site, mais d'une vitrine claire qui inspire confiance : qui vous êtes, ce que vous proposez et comment vous joindre.",
        "Nous réalisons des sites vitrines de quelques pages et des pages uniques (landing pages) pour un produit, un événement, une campagne ou un recrutement, avec un bouton WhatsApp, un formulaire de contact et un plan d'accès."
      ],
      objectives: [
        "Être visible sur Internet rapidement et à coût maîtrisé.",
        "Transformer les visiteurs en prises de contact ou en demandes de devis.",
        "Mettre en valeur une offre, un événement ou un lancement de produit.",
        "Disposer d'un lien professionnel à partager sur les réseaux sociaux."
      ],
      services: [
        "Rédaction ou mise en forme de vos textes de présentation.",
        "Design moderne, pensé d'abord pour le téléphone.",
        "Boutons d'appel et WhatsApp, formulaire de contact.",
        "Intégration de Google Maps, de vos réseaux sociaux et de votre fiche Google.",
        "Mise en ligne sur votre nom de domaine, avec HTTPS."
      ],
      deliverables: [
        "Un site vitrine ou une page de présentation en ligne.",
        "Le nom de domaine et l'hébergement configurés.",
        "Votre fiche d'établissement Google optimisée.",
        "Une courte prise en main pour les mises à jour."
      ],
      audiences: [
        "Entrepreneurs, commerçants et professions libérales.",
        "PME et jeunes entreprises qui se lancent.",
        "Organisateurs d'événements, de campagnes ou de recrutements."
      ],
      duration: '1 à 3 semaines',
      tools: ['WordPress', 'React', 'Google Business Profile', 'WhatsApp Business']
    },
    {
      id: 'boutiques-en-ligne',
      category: 'Sites web',
      title: 'Boutiques en ligne et paiement mobile',
      tagline: 'Vendez sur Internet et encaissez par Mobile Money ou par carte bancaire.',
      imageUrl: photo('1563013544-824ae1b704d3'),
      iconName: 'ShoppingCart',
      context: [
        "Vos clients achètent de plus en plus depuis leur téléphone. Une boutique en ligne bien conçue vous permet de vendre en continu, au-delà de votre zone géographique, sans multiplier les points de vente.",
        "Le CICEXF met en place des boutiques en ligne complètes : catalogue, panier, paiement par Mobile Money (Orange Money, MTN MoMo, Moov Money, Wave) ou par carte bancaire grâce à un agrégateur de paiement, gestion des commandes, des stocks et des livraisons."
      ],
      objectives: [
        "Ouvrir un nouveau canal de vente accessible jour et nuit.",
        "Encaisser les paiements en ligne de façon simple et sécurisée.",
        "Suivre les commandes, les stocks et les livraisons en un seul endroit.",
        "Fidéliser vos clients grâce aux comptes clients, aux promotions et aux notifications."
      ],
      services: [
        "Catalogue de produits avec photos, variantes et prix.",
        "Panier, commande et compte client.",
        "Intégration du paiement mobile et par carte bancaire.",
        "Tableau de bord des ventes, des stocks et des livraisons.",
        "Notifications par e-mail, SMS ou WhatsApp.",
        "Conseils sur les conditions générales de vente et la protection des données."
      ],
      deliverables: [
        "Une boutique en ligne opérationnelle, testée avec de vrais paiements.",
        "Un espace de gestion des produits et des commandes.",
        "Un guide d'utilisation pour votre équipe.",
        "La formation à la gestion quotidienne de la boutique."
      ],
      audiences: [
        "Commerçants, artisans et marques locales.",
        "PME de distribution et de services.",
        "Coopératives et groupements de producteurs."
      ],
      duration: '6 à 10 semaines',
      tools: ['WooCommerce', 'Shopify', 'CinetPay', 'PayDunya']
    },
    {
      id: 'applications-mobiles',
      category: 'Applications',
      title: 'Applications mobiles Android et iOS',
      tagline: 'Une application dans le téléphone de vos clients, de vos agents ou de vos membres.',
      imageUrl: photo('1551650975-87deedd944c3'),
      iconName: 'Smartphone',
      context: [
        "Le téléphone portable est devenu le premier outil d'accès au numérique. Une application mobile permet d'offrir un service directement dans la poche de vos clients, ou d'équiper vos agents de terrain d'un outil fiable.",
        "Nous concevons des applications Android et iOS : services aux clients, commandes, réservations, fidélité, collecte de données sur le terrain, suivi des agents. Elles peuvent fonctionner sans connexion et se synchroniser dès que le réseau revient."
      ],
      objectives: [
        "Offrir un service accessible à tout moment depuis un téléphone.",
        "Équiper vos équipes de terrain d'un outil simple et fiable, même hors connexion.",
        "Collecter des données exactes, géolocalisées et horodatées.",
        "Renforcer le lien avec vos clients grâce aux notifications."
      ],
      services: [
        "Ateliers de conception et maquettes interactives des écrans.",
        "Développement pour Android et iOS à partir d'un même code.",
        "Mode hors connexion et synchronisation automatique.",
        "Notifications, géolocalisation, appareil photo et paiement mobile.",
        "Espace d'administration web pour piloter l'application.",
        "Publication sur Google Play et sur l'App Store."
      ],
      deliverables: [
        "Une application publiée sur les boutiques d'applications.",
        "Une interface d'administration en ligne.",
        "La documentation technique.",
        "La formation des administrateurs et des premiers utilisateurs."
      ],
      audiences: [
        "Entreprises de services, de distribution et de transport.",
        "Projets, ONG et administrations qui ont des agents sur le terrain.",
        "Associations, mutuelles et réseaux de membres."
      ],
      duration: '8 à 16 semaines',
      tools: ['Flutter', 'React Native', 'Firebase', 'Google Play Console']
    },
    {
      id: 'logiciels-metiers',
      category: 'Applications',
      title: 'Applications web et logiciels de gestion sur mesure',
      tagline: 'Un outil conçu autour de vos processus, et non l\'inverse.',
      imageUrl: photo('1460925895917-afdab827c52f'),
      iconName: 'AppWindow',
      context: [
        "Fichiers Excel multiples, informations dispersées, tâches refaites à la main : de nombreuses organisations perdent un temps précieux faute d'outil adapté. Les logiciels standards, eux, imposent souvent leur fonctionnement et des licences coûteuses.",
        "Le CICEXF développe des applications web sur mesure, accessibles depuis un simple navigateur : gestion commerciale et facturation, stocks, ressources humaines, courrier et archives, suivi de projets, gestion des membres ou des bénéficiaires. Chaque utilisateur dispose des droits adaptés à son rôle."
      ],
      objectives: [
        "Centraliser vos informations dans un outil unique et sécurisé.",
        "Automatiser les tâches répétitives et réduire les erreurs.",
        "Suivre votre activité en temps réel grâce à des tableaux de bord.",
        "Contrôler qui consulte et qui modifie chaque information."
      ],
      services: [
        "Analyse de vos processus et rédaction du cahier des charges.",
        "Conception des écrans avec les futurs utilisateurs.",
        "Développement par étapes, avec des démonstrations régulières.",
        "Gestion des utilisateurs, des rôles et des droits d'accès.",
        "Reprise de vos données existantes (fichiers Excel, ancien logiciel).",
        "Exports PDF et Excel, tableaux de bord et alertes."
      ],
      deliverables: [
        "Une application déployée sur votre serveur ou dans le cloud.",
        "Le cahier des charges et la documentation technique.",
        "Un guide utilisateur et la formation des équipes.",
        "Une assistance pendant le démarrage."
      ],
      audiences: [
        "PME, groupes et entreprises multisites.",
        "Administrations, collectivités et établissements publics.",
        "ONG, projets et organisations de la société civile."
      ],
      duration: '8 à 20 semaines',
      tools: ['React', 'Node.js', 'PostgreSQL', 'Docker']
    },
    {
      id: 'plateformes-elearning',
      category: 'Applications',
      title: 'Plateformes e-learning et portails collaboratifs',
      tagline: 'Formez, informez et faites travailler vos équipes ensemble, où qu\'elles soient.',
      imageUrl: photo('1501504905252-473c47e087f8'),
      iconName: 'GraduationCap',
      context: [
        "Former à distance, partager des documents, suivre des inscriptions ou animer un réseau de partenaires demande une plateforme fiable, simple à utiliser et adaptée aux connexions parfois limitées.",
        "Fort de sa propre plateforme d'e-learning et de certification, le CICEXF met en place pour vous des plateformes de formation en ligne (cours, quiz, suivi des apprenants, attestations) et des portails collaboratifs ou intranets (espace documentaire, annonces, demandes internes, espaces partenaires)."
      ],
      objectives: [
        "Former plus de personnes, à moindre coût et à leur rythme.",
        "Suivre la progression et les résultats de chaque apprenant.",
        "Partager l'information et les documents de façon organisée.",
        "Délivrer des attestations et des certificats vérifiables."
      ],
      services: [
        "Mise en place de la plateforme et personnalisation à vos couleurs.",
        "Création des parcours, des quiz et des évaluations.",
        "Inscriptions, suivi des apprenants et rapports.",
        "Attestations et certificats automatiques, vérifiables par QR code.",
        "Espaces documentaires, annonces et espaces réservés aux partenaires.",
        "Optimisation pour les téléphones et les connexions lentes."
      ],
      deliverables: [
        "Une plateforme en ligne prête à accueillir vos utilisateurs.",
        "Vos premiers parcours ou espaces configurés.",
        "Un guide de l'administrateur.",
        "La formation de vos formateurs et de vos gestionnaires."
      ],
      audiences: [
        "Centres de formation, écoles et universités.",
        "Directions des ressources humaines.",
        "Ministères, projets et réseaux d'ONG."
      ],
      duration: '6 à 12 semaines',
      tools: ['Moodle', 'React', 'Firebase', 'Microsoft 365']
    },
    {
      id: 'donnees-tableaux-de-bord',
      category: 'Données et IA',
      title: 'Bases de données, API et tableaux de bord',
      tagline: 'Des données fiables, reliées entre elles et lisibles en un coup d\'œil.',
      imageUrl: photo('1551288049-bebda4e38f71'),
      iconName: 'Database',
      context: [
        "Vos données sont souvent réparties entre plusieurs logiciels, fichiers et services qui ne communiquent pas. Résultat : des chiffres contradictoires, des rapports longs à produire et des décisions prises sans vision d'ensemble.",
        "Nous structurons vos bases de données, relions vos outils entre eux grâce à des API et construisons des tableaux de bord qui se mettent à jour automatiquement, pour la direction, les équipes et les partenaires."
      ],
      objectives: [
        "Disposer d'une source de données unique et fiable.",
        "Faire communiquer vos logiciels sans ressaisie.",
        "Produire vos rapports et vos indicateurs automatiquement.",
        "Piloter votre activité à partir d'indicateurs clairs."
      ],
      services: [
        "Audit et modélisation de vos données.",
        "Conception ou refonte de bases de données.",
        "Développement et documentation d'API sécurisées.",
        "Connexion de vos outils existants : comptabilité, gestion clients, formulaires, sites.",
        "Tableaux de bord interactifs et rapports automatiques.",
        "Règles de sauvegarde, de qualité et de protection des données."
      ],
      deliverables: [
        "Une base de données documentée.",
        "Des API et des connecteurs opérationnels.",
        "Des tableaux de bord en ligne.",
        "La formation des utilisateurs à la lecture des indicateurs."
      ],
      audiences: [
        "Directions générales et directions financières.",
        "Unités de gestion de projets et services de suivi-évaluation.",
        "Entreprises qui utilisent plusieurs logiciels."
      ],
      duration: '3 à 8 semaines',
      tools: ['PostgreSQL', 'Power BI', 'Looker Studio', 'Python']
    },
    {
      id: 'intelligence-artificielle',
      category: 'Données et IA',
      title: 'Intelligence artificielle, chatbots et automatisation',
      tagline: 'Des assistants intelligents qui répondent, trient et produisent à votre place.',
      imageUrl: photo('1677442136019-21780ecad995'),
      iconName: 'Bot',
      context: [
        "L'intelligence artificielle est désormais accessible aux organisations de toutes tailles. Bien utilisée, elle répond aux questions fréquentes, traite des documents, rédige des premières versions et libère vos équipes des tâches à faible valeur.",
        "Le CICEXF, qui a développé sa propre assistante virtuelle ADILINE, conçoit des assistants conversationnels pour votre site ou WhatsApp, des outils d'analyse de documents et des automatisations de vos flux de travail, dans le respect de la confidentialité de vos données."
      ],
      objectives: [
        "Répondre à vos clients et à vos usagers 24 h/24.",
        "Réduire le temps consacré aux tâches répétitives.",
        "Exploiter vos documents et vos données pour mieux décider.",
        "Encadrer l'usage de l'intelligence artificielle dans votre organisation."
      ],
      services: [
        "Identification des usages les plus utiles pour votre activité.",
        "Assistant conversationnel nourri de vos propres contenus.",
        "Intégration sur votre site, sur WhatsApp ou dans vos outils internes.",
        "Automatisation des flux : formulaires, e-mails, rapports et relances.",
        "Extraction et synthèse automatiques de documents.",
        "Charte d'utilisation responsable de l'IA et formation des équipes."
      ],
      deliverables: [
        "Un assistant ou une automatisation en service.",
        "Un suivi des conversations et des usages.",
        "La documentation et la procédure de mise à jour des contenus.",
        "Une session de sensibilisation de vos équipes à l'IA."
      ],
      audiences: [
        "Entreprises de services, banques, assurances et télécoms.",
        "Administrations et services en contact avec le public.",
        "ONG, projets et centres de formation."
      ],
      duration: '4 à 10 semaines',
      tools: ['Google Gemini', 'WhatsApp Business API', 'Make', 'n8n']
    },
    {
      id: 'infrastructures-reseau',
      category: 'Infrastructure et support',
      title: 'Infrastructures réseau, hébergement et messagerie',
      tagline: 'Un réseau fiable et des services en ligne qui restent disponibles.',
      imageUrl: photo('1544197150-b99a580bb7a8'),
      iconName: 'Network',
      context: [
        "Une application, aussi bonne soit-elle, ne sert à rien si le réseau est lent, si le serveur tombe en panne ou si les e-mails n'arrivent pas. L'infrastructure est le socle de tous vos outils numériques.",
        "Le CICEXF conçoit et installe vos réseaux locaux (câblage, Wi-Fi, interconnexion de vos sites), met en place vos serveurs et votre hébergement, configure votre messagerie professionnelle et organise vos sauvegardes."
      ],
      objectives: [
        "Disposer d'un réseau rapide, stable et sécurisé dans tous vos locaux.",
        "Héberger vos sites et vos applications de façon fiable.",
        "Utiliser une messagerie professionnelle à votre nom de domaine.",
        "Protéger vos données grâce à des sauvegardes automatiques."
      ],
      services: [
        "Étude des besoins et plan du réseau : câblage, baies, Wi-Fi.",
        "Installation et configuration des équipements : routeurs, commutateurs, pare-feu et bornes Wi-Fi.",
        "Interconnexion sécurisée de plusieurs sites (VPN).",
        "Mise en place de serveurs, d'hébergement web et de solutions cloud.",
        "Messagerie professionnelle (Google Workspace, Microsoft 365).",
        "Sauvegardes, supervision et plan de reprise en cas d'incident."
      ],
      deliverables: [
        "Un réseau installé, testé et étiqueté.",
        "Le schéma du réseau et l'inventaire des équipements.",
        "Les comptes de messagerie et l'hébergement configurés.",
        "Les procédures d'exploitation et de sauvegarde."
      ],
      audiences: [
        "Entreprises, agences et bureaux répartis sur plusieurs sites.",
        "Écoles, centres de santé et administrations.",
        "Projets et ONG qui s'installent dans de nouveaux locaux."
      ],
      duration: '1 à 6 semaines',
      tools: ['Cisco', 'MikroTik', 'pfSense', 'Microsoft 365']
    },
    {
      id: 'maintenance-evolution',
      category: 'Infrastructure et support',
      title: 'Maintenance, sécurité et évolution des applications',
      tagline: 'Vos sites et applications restent à jour, sécurisés et disponibles.',
      imageUrl: photo('1517694712202-14dd9538aa97'),
      iconName: 'Wrench',
      context: [
        "Un site ou une application se met en ligne une fois, mais il doit ensuite vivre : mises à jour de sécurité, corrections, nouvelles fonctionnalités, sauvegardes. Sans maintenance, les failles s'accumulent et le moindre incident peut tout arrêter.",
        "Nous prenons en charge la maintenance de vos sites et de vos applications, qu'ils aient été réalisés par le CICEXF ou par un autre prestataire, dans le cadre d'un contrat clair avec des délais d'intervention définis."
      ],
      objectives: [
        "Garantir la disponibilité de vos services en ligne.",
        "Corriger rapidement les anomalies.",
        "Protéger vos outils contre les failles et les attaques.",
        "Faire évoluer vos applications au rythme de vos besoins."
      ],
      services: [
        "Audit de l'existant et reprise d'applications réalisées par d'autres prestataires.",
        "Mises à jour de sécurité et sauvegardes régulières.",
        "Surveillance de la disponibilité et alertes.",
        "Assistance aux utilisateurs et correction des anomalies.",
        "Développement de nouvelles fonctionnalités.",
        "Rapport d'intervention périodique."
      ],
      deliverables: [
        "Un contrat de maintenance avec des délais d'intervention définis.",
        "Des rapports périodiques : mises à jour, incidents et évolutions.",
        "Des sauvegardes vérifiées.",
        "Un interlocuteur technique dédié."
      ],
      audiences: [
        "Toute organisation qui dispose d'un site ou d'une application.",
        "Structures sans équipe informatique interne.",
        "Organisations qui changent de prestataire."
      ],
      duration: 'Contrat mensuel ou annuel',
      durationLabel: 'Formule',
      tools: ['GitHub', 'Cloudflare', 'Uptime Kuma', 'Sentry']
    }
  ]
};

const RURAL_OFFERS: AxisOfferCatalog = {
  title: 'Nos offres en développement rural et filières agricoles',
  intro: "Des petites organisations paysannes aux unités de transformation, le CICEXF accompagne celles et ceux qui font vivre l'agriculture : producteurs, groupements de femmes et de jeunes, coopératives, entrepreneurs, collectivités et projets. Chaque accompagnement part de vos réalités de terrain et vise des résultats concrets : des organisations plus solides, des productions mieux valorisées et des revenus en hausse.",
  categories: ['Organisations et coopératives', 'Production et transformation', 'Financement et marchés', 'Filières et développement durable'],
  toolsLabel: "Exemples de filières, d'activités et d'outils concernés :",
  offers: [
    {
      id: 'petites-organisations',
      category: 'Organisations et coopératives',
      title: 'Accompagnement des petites organisations paysannes et communautaires',
      tagline: 'Associations, groupements de femmes ou de jeunes : passez de la bonne volonté à une organisation solide et reconnue.',
      imageUrl: photo('1605000797499-95a51c5269ae'),
      iconName: 'Users',
      context: [
        "Dans les villages et les quartiers, des milliers de groupements, d'associations de producteurs, de groupes de femmes ou de jeunes font vivre l'agriculture au quotidien. Leur énergie est immense, mais beaucoup fonctionnent sans règles écrites, sans comptabilité et sans plan d'action. Les tensions internes, la méfiance des partenaires et la difficulté à obtenir des appuis freinent alors leur développement.",
        "Une petite organisation bien structurée change de dimension : ses membres savent qui décide et comment l'argent est géré, elle peut ouvrir un compte bancaire, répondre à un appel à projets, négocier de meilleurs prix et attirer de nouveaux partenaires. La confiance devient son premier capital.",
        "Le CICEXF accompagne ces organisations pas à pas, sur le terrain et au rythme de chacune : diagnostic de la situation, clarification des règles de fonctionnement, mise en place d'outils simples de gestion, plan d'action réaliste et préparation des premiers dossiers de financement."
      ],
      benefits: [
        "Des règles claires, connues et acceptées de tous les membres.",
        "Une gestion transparente des cotisations et des ressources.",
        "Une organisation crédible auprès des banques, des projets et des acheteurs.",
        "Des activités planifiées et suivies, et non plus improvisées."
      ],
      objectives: [
        "Établir un diagnostic partagé des forces et des difficultés de l'organisation.",
        "Clarifier la gouvernance : rôles, prise de décision et règlement intérieur.",
        "Installer des outils simples de gestion financière et de suivi des activités.",
        "Élaborer un plan d'action et préparer l'accès aux appuis et aux financements."
      ],
      services: [
        "Diagnostic organisationnel participatif avec les membres et les responsables.",
        "Appui à la rédaction ou à la révision des statuts et du règlement intérieur.",
        "Formalisation administrative : déclaration, reconnaissance officielle, compte bancaire.",
        "Mise en place d'un cahier de caisse, d'un registre des membres et des cotisations.",
        "Ateliers de planification et élaboration d'un plan d'action.",
        "Préparation d'un premier dossier de demande d'appui ou de financement."
      ],
      deliverables: [
        "Un rapport de diagnostic et des recommandations.",
        "Des statuts et un règlement intérieur adoptés.",
        "Des outils de gestion prêts à l'emploi et des responsables formés à leur usage.",
        "Un plan d'action chiffré sur douze mois."
      ],
      audiences: [
        "Groupements de producteurs, associations villageoises et GIE.",
        "Groupements de femmes et associations de jeunes.",
        "Projets, ONG et collectivités qui appuient des organisations à la base."
      ],
      duration: '2 à 4 mois',
      tools: ['Diagnostic participatif', 'Statuts et règlement intérieur', 'Cahier de caisse', "Plan d'action"]
    },
    {
      id: 'creation-cooperatives',
      category: 'Organisations et coopératives',
      title: 'Création de coopératives locales et communautaires',
      tagline: "De l'idée commune à une coopérative légale, bien gouvernée et prête à servir ses membres.",
      imageUrl: photo('1531206715517-5c0ba140b2b8'),
      iconName: 'Handshake',
      context: [
        "Seul, un petit producteur vend ses récoltes au prix qu'on lui impose, achète ses intrants au détail et accède difficilement au crédit. Ensemble, les producteurs peuvent acheter en gros, stocker, transformer, vendre en volume et parler d'une seule voix. C'est toute la force de la coopérative.",
        "Encore faut-il bien la créer. Beaucoup de coopératives naissent à la hâte, autour d'une opportunité ponctuelle, puis s'essoufflent faute d'adhésion réelle des membres, de règles claires ou de projet économique viable. Une coopérative solide se construit sur un besoin partagé, des statuts conformes à l'Acte uniforme OHADA relatif au droit des sociétés coopératives et des dirigeants préparés à leur rôle.",
        "Le CICEXF accompagne les producteurs, les communautés et les projets à chaque étape : sensibilisation et mobilisation des futurs membres, étude du projet économique, choix de la forme juridique (société coopérative simplifiée ou avec conseil d'administration), rédaction des statuts, assemblée générale constitutive, immatriculation et installation des organes."
      ],
      benefits: [
        "Un pouvoir de négociation renforcé face aux acheteurs et aux fournisseurs.",
        "Des achats groupés d'intrants à meilleur prix.",
        "Une existence légale qui ouvre l'accès au crédit, aux marchés et aux programmes d'appui.",
        "Des services communs : stockage, transport, transformation, conseil technique."
      ],
      objectives: [
        "Vérifier que le projet coopératif répond à un besoin réel et partagé.",
        "Construire un projet économique viable pour la future coopérative.",
        "Créer la coopérative dans le respect du droit OHADA.",
        "Installer des organes de direction et de contrôle compétents et transparents."
      ],
      services: [
        "Réunions d'information et de sensibilisation des futurs membres.",
        "Étude de faisabilité et plan d'affaires de la coopérative.",
        "Choix de la forme juridique et rédaction des statuts.",
        "Organisation de l'assemblée générale constitutive et rédaction des procès-verbaux.",
        "Accompagnement aux formalités d'immatriculation au registre des sociétés coopératives.",
        "Installation des organes de direction et de contrôle, et des outils de gestion de base."
      ],
      deliverables: [
        "Une étude de faisabilité et un plan d'affaires de la coopérative.",
        "Des statuts conformes et les procès-verbaux de l'assemblée constitutive.",
        "Un dossier d'immatriculation complet.",
        "Des dirigeants formés à leurs responsabilités."
      ],
      audiences: [
        "Producteurs agricoles, éleveurs, pêcheurs et transformatrices.",
        "Communautés villageoises et organisations de femmes ou de jeunes.",
        "Projets, ONG, collectivités et entreprises qui veulent organiser leurs fournisseurs."
      ],
      duration: '3 à 6 mois',
      tools: ['Acte uniforme OHADA', 'SCOOPS et COOP-CA', "Plan d'affaires", 'Assemblée constitutive']
    },
    {
      id: 'formation-cooperatives',
      category: 'Organisations et coopératives',
      title: 'Formation des dirigeants et des membres de coopératives',
      tagline: 'Des dirigeants qui savent gérer, des membres qui comprennent et participent.',
      imageUrl: photo('1544531586-fde5298cdd40'),
      iconName: 'GraduationCap',
      context: [
        "Une coopérative vaut ce que valent les femmes et les hommes qui la dirigent et la font vivre. Or de nombreux dirigeants sont élus sans avoir été préparés à gérer une trésorerie, à tenir une assemblée générale ou à négocier un contrat, et beaucoup de membres ignorent leurs droits comme leurs devoirs.",
        "Former, c'est prévenir les conflits, les détournements et les mauvaises décisions. C'est aussi donner à la coopérative les moyens d'obtenir une certification, de convaincre une banque ou de décrocher un marché auprès d'un exportateur ou d'un industriel.",
        "Le CICEXF conçoit des parcours de formation pratiques, adaptés au niveau des participants et organisés au plus près du terrain : gouvernance coopérative, gestion et comptabilité simplifiée, commercialisation, leadership, gestion des conflits, préparation aux certifications. Chaque session s'appuie sur des cas réels et sur des outils que les participants réutilisent dès le lendemain."
      ],
      benefits: [
        "Des dirigeants capables de gérer et de rendre compte.",
        "Des membres informés, plus fidèles et plus engagés.",
        "Moins de conflits et plus de confiance au sein de la coopérative.",
        "Une coopérative prête pour la certification, le crédit et les contrats."
      ],
      objectives: [
        "Renforcer les compétences de gestion et de leadership des dirigeants.",
        "Faire connaître aux membres leurs droits, leurs devoirs et le fonctionnement de la coopérative.",
        "Fiabiliser la tenue des comptes, des stocks et des documents.",
        "Préparer la coopérative aux exigences des acheteurs et des certifications."
      ],
      services: [
        "Évaluation des besoins de formation des dirigeants, des employés et des membres.",
        "Modules de gestion : gouvernance, assemblée générale, gestion financière, comptabilité simplifiée.",
        "Modules métiers : commercialisation, négociation, contrats, gestion des stocks.",
        "Leadership, communication et prévention des conflits.",
        "Préparation aux certifications : commerce équitable, agriculture durable, agriculture biologique.",
        "Suivi sur le terrain après la formation et formation de formateurs relais."
      ],
      deliverables: [
        "Un plan de formation adapté à la coopérative.",
        "Des supports simples, illustrés et réutilisables.",
        "Des attestations de participation délivrées par le CICEXF.",
        "Un rapport de formation avec les progrès mesurés et les prochaines étapes."
      ],
      audiences: [
        "Présidents et membres des organes de direction et de contrôle.",
        "Gérants, comptables et magasiniers de coopératives.",
        "Unions, faîtières, exportateurs et programmes de certification."
      ],
      duration: '2 à 5 jours par session',
      durationLabel: 'Format',
      tools: ['Gouvernance coopérative', 'Comptabilité simplifiée', 'Commerce équitable', 'ARS 1000 (cacao durable)']
    },
    {
      id: 'unites-production',
      category: 'Production et transformation',
      title: 'Installation de petites unités de production agricole',
      tagline: 'Maraîchage, aviculture, pisciculture, élevage : lancez une unité de production rentable, bien pensée dès le départ.',
      imageUrl: photo('1628352081506-83c43123ed6d'),
      iconName: 'Sprout',
      context: [
        "La demande alimentaire augmente vite dans les villes, et les marchés manquent de légumes, d'œufs, de poulets, de poissons et de produits vivriers de qualité. Pour un jeune, une famille, un groupement ou une entreprise, une petite unité de production bien gérée peut devenir une source de revenus durable.",
        "Mais trop de projets échouent dès la première campagne : site mal choisi, accès à l'eau insuffisant, équipements inadaptés, coûts sous-estimés, absence de débouchés. La différence se joue avant le premier investissement, dans une préparation rigoureuse, puis dans un accompagnement technique pendant le démarrage.",
        "Le CICEXF vous accompagne de l'idée à la première récolte : étude de faisabilité et choix du site, dimensionnement de l'unité, plan d'aménagement (irrigation, bâtiments, enclos, bassins), choix des équipements et des intrants, itinéraires techniques, organisation du travail, plan d'affaires et suivi rapproché du premier cycle de production."
      ],
      benefits: [
        "Un projet dimensionné selon vos moyens et votre marché.",
        "Des investissements mieux ciblés et moins de pertes au démarrage.",
        "Des pratiques techniques maîtrisées dès le premier cycle.",
        "Une unité gérée comme une véritable entreprise."
      ],
      objectives: [
        "Vérifier la faisabilité technique, économique et commerciale du projet.",
        "Concevoir une unité adaptée au site, à l'eau disponible et au budget.",
        "Réussir l'installation et le premier cycle de production.",
        "Rendre le promoteur et son équipe autonomes dans la conduite de l'unité."
      ],
      services: [
        "Étude de faisabilité : site, sol, eau, marché et réglementation.",
        "Dimensionnement de l'unité et plan d'aménagement.",
        "Conseil sur les équipements : irrigation goutte-à-goutte, serres, poulaillers, bassins, matériel.",
        "Choix des semences, des races, des alevins et des intrants auprès de fournisseurs fiables.",
        "Itinéraires techniques, calendrier de production et plan sanitaire.",
        "Formation de l'équipe et suivi technique du premier cycle."
      ],
      deliverables: [
        "Une étude de faisabilité et un plan d'affaires.",
        "Un plan d'aménagement et une liste chiffrée des équipements.",
        "Un guide technique et un calendrier de production.",
        "Des rapports de suivi du démarrage."
      ],
      audiences: [
        "Jeunes agripreneurs, porteurs de projets et investisseurs privés.",
        "Groupements, coopératives et organisations de femmes.",
        "Écoles, communautés, entreprises et projets d'insertion."
      ],
      duration: '2 à 6 mois',
      tools: ['Maraîchage', 'Aviculture', 'Pisciculture', 'Petit élevage']
    },
    {
      id: 'unites-transformation',
      category: 'Production et transformation',
      title: 'Installation de petites unités de transformation agroalimentaire',
      tagline: 'Transformez vos récoltes en produits de qualité qui se vendent mieux et se conservent plus longtemps.',
      imageUrl: photo('1565608087341-404b25492fee'),
      iconName: 'Factory',
      context: [
        "Chaque année, une part importante des récoltes est perdue faute de conservation, ou vendue brute à bas prix au moment où tout le monde vend. Transformer sur place le manioc en attiéké ou en gari, les fruits en jus ou en fruits séchés, le karité en beurre, l'arachide en pâte ou le maïs en farine permet de créer de la valeur, des emplois et des revenus toute l'année.",
        "Une unité de transformation ne s'improvise pas : il faut choisir les bons équipements, aménager des locaux conformes aux règles d'hygiène, maîtriser les procédés, calculer ses coûts, emballer et étiqueter correctement, puis trouver ses clients. Ce sont souvent les femmes et les coopératives qui portent ces activités, avec un fort impact sur les familles.",
        "Le CICEXF accompagne la création et la modernisation de petites unités, de l'étude de marché au démarrage : choix des produits et des procédés, dimensionnement, plan des locaux et circuit de production, sélection des équipements, bonnes pratiques d'hygiène, démarches administratives, organisation de la production et formation des opératrices et des opérateurs."
      ],
      benefits: [
        "Moins de pertes après récolte et des produits disponibles toute l'année.",
        "Plus de valeur ajoutée sur chaque kilo produit.",
        "Des produits sûrs, réguliers et présentables sur tous les marchés.",
        "Des emplois créés localement, notamment pour les femmes et les jeunes."
      ],
      objectives: [
        "Choisir des produits transformés qui répondent à une demande réelle.",
        "Concevoir une unité adaptée aux volumes, au budget et à l'énergie disponible.",
        "Garantir la qualité et la sécurité sanitaire des produits.",
        "Démarrer la production dans de bonnes conditions et la rendre rentable."
      ],
      services: [
        "Étude de marché et choix des produits à fabriquer.",
        "Choix des procédés et dimensionnement de l'unité.",
        "Plan des locaux respectant la marche en avant et les règles d'hygiène.",
        "Sélection des équipements et mise en relation avec des fournisseurs.",
        "Formation aux bonnes pratiques d'hygiène et de fabrication.",
        "Calcul des coûts de revient, fixation des prix et accompagnement au démarrage."
      ],
      deliverables: [
        "Une étude de faisabilité et un plan d'affaires de l'unité.",
        "Un plan des locaux et une liste chiffrée des équipements.",
        "Des fiches de fabrication et un plan d'hygiène.",
        "Une équipe formée et une unité en fonctionnement."
      ],
      audiences: [
        "Groupements de femmes transformatrices et coopératives.",
        "Petites et moyennes entreprises agroalimentaires.",
        "Projets, ONG et collectivités qui soutiennent l'emploi local."
      ],
      duration: '3 à 8 mois',
      tools: ['Manioc (attiéké, gari)', 'Fruits (jus, séchage)', 'Karité et arachide', 'Céréales et farines']
    },
    {
      id: 'qualite-emballage',
      category: 'Production et transformation',
      title: 'Qualité, emballage et mise en marché des produits',
      tagline: 'Des produits bien présentés, conformes et prêts à entrer dans les supermarchés et à l\'export.',
      imageUrl: photo('1622597467836-f3285f2131b8'),
      iconName: 'PackageCheck',
      context: [
        "Un bon produit mal présenté reste sur les étagères. Les supermarchés, les hôtels, les restaurants et les acheteurs à l'export exigent des produits réguliers, bien emballés, correctement étiquetés et accompagnés des autorisations nécessaires.",
        "Pour les petites unités et les coopératives, ces exigences paraissent souvent hors de portée. Pourtant, avec une démarche progressive, il est possible d'améliorer la qualité, de choisir un emballage adapté et économique, de créer une marque et d'obtenir les documents qui ouvrent les portes des grands circuits de distribution.",
        "Le CICEXF vous aide à franchir ces étapes : diagnostic qualité, plan d'amélioration, choix des emballages, conception de l'étiquette et de l'identité de la marque, constitution des dossiers d'autorisation et de certification, préparation des premiers référencements auprès des distributeurs."
      ],
      benefits: [
        "Des produits qui inspirent confiance au premier regard.",
        "Un accès aux supermarchés, aux hôtels et aux acheteurs institutionnels.",
        "Un prix de vente qui reflète la qualité de votre travail.",
        "Une marque qui fidélise vos clients."
      ],
      objectives: [
        "Garantir une qualité constante et maîtrisée.",
        "Adopter un emballage qui protège, conserve et valorise le produit.",
        "Mettre l'étiquetage et les documents en conformité avec la réglementation.",
        "Préparer l'entrée dans de nouveaux circuits de vente."
      ],
      services: [
        "Diagnostic des pratiques de production et des points critiques.",
        "Plan qualité inspiré des principes HACCP, adapté à la taille de l'unité.",
        "Choix des emballages et mise en relation avec des fournisseurs.",
        "Conception de l'étiquette : mentions obligatoires, date limite, traçabilité.",
        "Création ou amélioration de la marque et des supports de vente.",
        "Appui aux démarches d'autorisation, d'analyse et de certification."
      ],
      deliverables: [
        "Un rapport de diagnostic et un plan qualité.",
        "Une étiquette et une charte de marque.",
        "Un dossier de conformité prêt à être déposé.",
        "Une fiche produit pour les acheteurs et les distributeurs."
      ],
      audiences: [
        "Petites unités de transformation et transformatrices individuelles.",
        "Coopératives qui veulent vendre des produits finis.",
        "PME agroalimentaires qui visent la grande distribution ou l'export."
      ],
      duration: '1 à 4 mois',
      tools: ["Bonnes pratiques d'hygiène", 'HACCP', 'Étiquetage et traçabilité', 'Marque et emballage']
    },
    {
      id: 'financement-projets-agricoles',
      category: 'Financement et marchés',
      title: "Plan d'affaires et accès au financement des projets agricoles",
      tagline: 'Un dossier solide pour convaincre une banque, une microfinance, un investisseur ou un bailleur.',
      imageUrl: photo('1579621970563-ebec7560ff3e'),
      iconName: 'HandCoins',
      context: [
        "Le manque de financement est l'obstacle le plus souvent cité par les producteurs, les coopératives et les jeunes agripreneurs. Pourtant, des banques, des institutions de microfinance, des fonds publics, des programmes de développement et des investisseurs cherchent des projets agricoles à financer. Ce qui manque le plus souvent, c'est un dossier clair, chiffré et crédible.",
        "Un financeur veut comprendre votre projet en quelques minutes : le marché, la rentabilité, les risques et votre capacité à rembourser. Un plan d'affaires bien construit répond à ces questions et augmente vos chances d'obtenir un prêt, une subvention ou une prise de participation.",
        "Le CICEXF construit ce dossier avec vous : étude de marché, plan de production, comptes prévisionnels, plan de financement, analyse des risques et des garanties possibles. Nous identifions les financements adaptés à votre profil (crédit de campagne, crédit d'équipement, warrantage, subventions, appels à projets) et nous vous préparons aux échanges avec les financeurs."
      ],
      benefits: [
        "Un projet clarifié, chiffré et défendable.",
        "Les financements adaptés à votre situation, identifiés et comparés.",
        "Un dossier prêt à être déposé, sans pièce manquante.",
        "De l'assurance face aux banquiers et aux comités de sélection."
      ],
      objectives: [
        "Évaluer la rentabilité et les besoins réels de financement du projet.",
        "Construire un plan d'affaires et un plan de financement crédibles.",
        "Identifier les sources de financement adaptées.",
        "Préparer le porteur de projet à la présentation devant les financeurs."
      ],
      services: [
        "Étude de marché et analyse de la concurrence.",
        "Plan de production, compte d'exploitation et trésorerie prévisionnels.",
        "Plan de financement : apport, crédit, subvention, warrantage.",
        "Analyse des risques et des garanties possibles.",
        "Rédaction du dossier et des réponses aux appels à projets.",
        "Simulation d'entretien et accompagnement aux rendez-vous avec les financeurs."
      ],
      deliverables: [
        "Un plan d'affaires complet et un résumé pour les financeurs.",
        "Un modèle financier modifiable sous Excel.",
        "Une liste ciblée de financeurs et de programmes à solliciter.",
        "Un dossier de demande prêt à être déposé."
      ],
      audiences: [
        "Jeunes agripreneurs, exploitants et promoteurs de projets.",
        "Coopératives, groupements et petites unités de transformation.",
        "Projets et ONG qui accompagnent des bénéficiaires vers le financement."
      ],
      duration: '3 à 8 semaines',
      tools: ['Crédit de campagne', "Crédit d'équipement", 'Warrantage', 'Appels à projets']
    },
    {
      id: 'acces-marches',
      category: 'Financement et marchés',
      title: 'Accès aux marchés, commercialisation et contrats',
      tagline: 'Vendre au bon prix, à des acheteurs fiables, avec des engagements écrits.',
      imageUrl: photo('1464226184884-fa280b87c399'),
      iconName: 'ShoppingBasket',
      context: [
        "Produire n'est que la moitié du chemin. Beaucoup de producteurs vendent dans l'urgence, au premier acheteur venu, sans connaître les prix du marché ni disposer de contrat. Les pertes, les retards de paiement et les intermédiaires trop nombreux réduisent fortement leurs revenus.",
        "Organiser la commercialisation change tout : regrouper les volumes, respecter un calendrier, connaître ses coûts, négocier avec des acheteurs réguliers, signer des contrats clairs et diversifier ses débouchés vers les marchés urbains, les cantines scolaires, les hôtels, les supermarchés, les industriels ou l'export.",
        "Le CICEXF analyse vos débouchés, construit votre stratégie commerciale, organise les ventes groupées et vous met en relation avec des acheteurs. Nous vous aidons à négocier et à rédiger des contrats équilibrés, à mettre en place un suivi des ventes et, si besoin, à utiliser le stockage et le warrantage pour vendre au meilleur moment."
      ],
      benefits: [
        "De meilleurs prix grâce aux volumes regroupés et à la négociation.",
        "Des acheteurs réguliers et des paiements plus sûrs.",
        "Des débouchés diversifiés et moins de dépendance aux intermédiaires.",
        "Une vision claire de vos ventes et de vos marges."
      ],
      objectives: [
        "Identifier les marchés les plus porteurs pour vos produits.",
        "Organiser la collecte, le regroupement et la vente des productions.",
        "Sécuriser les relations commerciales par des contrats.",
        "Améliorer durablement les revenus des producteurs."
      ],
      services: [
        "Étude des débouchés et des prix sur les marchés ciblés.",
        "Stratégie commerciale et calendrier de vente.",
        "Organisation des ventes groupées et de la logistique de collecte.",
        "Mise en relation avec des acheteurs : grossistes, industriels, distributeurs, institutions.",
        "Appui à la négociation et à la rédaction des contrats.",
        "Outils de suivi des ventes, des stocks et des paiements."
      ],
      deliverables: [
        "Une étude de marché et une stratégie commerciale.",
        "Un répertoire d'acheteurs qualifiés.",
        "Des modèles de contrats adaptés.",
        "Un tableau de suivi des ventes et des marges."
      ],
      audiences: [
        "Coopératives, unions et groupements de producteurs.",
        "Petites unités de transformation et producteurs individuels.",
        "Agro-industriels et exportateurs qui veulent sécuriser leurs approvisionnements."
      ],
      duration: '1 à 4 mois',
      tools: ['Ventes groupées', "Contrats d'achat", 'Stockage et warrantage', 'Paiement mobile']
    },
    {
      id: 'chaines-de-valeur',
      category: 'Filières et développement durable',
      title: 'Analyse et développement des chaînes de valeur agricoles',
      tagline: 'Comprendre chaque maillon de la filière pour savoir où agir et où investir.',
      imageUrl: photo('1625246333195-78d9c38ad449'),
      iconName: 'Workflow',
      context: [
        "Du producteur au consommateur, chaque produit agricole passe par une chaîne d'acteurs : fournisseurs d'intrants, producteurs, collecteurs, transformateurs, transporteurs, commerçants. Quand un maillon est faible, c'est toute la filière qui perd en qualité, en volume et en revenus.",
        "Pour un ministère, une collectivité, un bailleur ou une entreprise, investir sans comprendre ces mécanismes, c'est risquer de financer des solutions qui ne règlent pas les vrais blocages. Une analyse sérieuse de la chaîne de valeur révèle où se crée la valeur, où elle se perd et quelles actions auront le plus d'effet.",
        "Le CICEXF réalise des études de filières complètes : enquêtes auprès des acteurs, cartographie de la chaîne, analyse des coûts et des marges, identification des contraintes et des opportunités, puis plan d'action et projets d'investissement prioritaires (pistes rurales, magasins de stockage, unités de transformation, agropoles)."
      ],
      benefits: [
        "Une vision claire et chiffrée de la filière.",
        "Des investissements orientés vers les vrais blocages.",
        "Des acteurs mieux coordonnés autour d'objectifs communs.",
        "Des projets prêts à être présentés aux financeurs."
      ],
      objectives: [
        "Cartographier les acteurs, les flux et les relations de la filière.",
        "Analyser les coûts, les prix et la répartition de la valeur.",
        "Identifier les contraintes et les opportunités de développement.",
        "Proposer un plan d'action et des investissements prioritaires."
      ],
      services: [
        "Revue documentaire et enquêtes de terrain auprès des acteurs.",
        "Cartographie de la chaîne de valeur et des circuits de commercialisation.",
        "Analyse des coûts de production, des marges et de la compétitivité.",
        "Ateliers de concertation avec les acteurs de la filière.",
        "Identification et pré-étude des projets d'investissement.",
        "Plan d'action et dispositif de suivi."
      ],
      deliverables: [
        "Un rapport d'étude de la chaîne de valeur.",
        "Des cartes et des tableaux d'analyse des marges.",
        "Un plan d'action concerté.",
        "Des fiches de projets d'investissement."
      ],
      audiences: [
        "Ministères, agences et collectivités territoriales.",
        "Bailleurs, programmes de développement et ONG.",
        "Interprofessions, faîtières et agro-industriels."
      ],
      duration: '2 à 5 mois',
      tools: ['Cacao et café', 'Anacarde', 'Vivriers et maraîchage', 'Élevage et pêche']
    },
    {
      id: 'agriculture-durable',
      category: 'Filières et développement durable',
      title: 'Agriculture durable et adaptation au changement climatique',
      tagline: "Produire plus et mieux, en protégeant les sols, l'eau et l'avenir des exploitations.",
      imageUrl: photo('1590682680695-43b964a3ae17'),
      iconName: 'Leaf',
      context: [
        "Pluies irrégulières, sécheresses, sols épuisés, ravageurs : le changement climatique touche déjà les exploitations et menace les récoltes. Dans le même temps, les acheteurs et les marchés internationaux exigent de plus en plus des produits issus de pratiques responsables, sans déforestation et traçables.",
        "Des solutions existent et ont fait leurs preuves : agroforesterie, compostage, couverture des sols, irrigation économe, semences adaptées, lutte intégrée contre les ravageurs. Bien choisies et bien appliquées, elles améliorent les rendements, réduisent les coûts et rendent les exploitations plus résistantes.",
        "Le CICEXF accompagne les producteurs, les coopératives et les projets dans cette transition : diagnostic de vulnérabilité, choix des pratiques adaptées, parcelles de démonstration, formation des producteurs, plans d'adaptation et préparation aux exigences de durabilité et de traçabilité des marchés."
      ],
      benefits: [
        "Des récoltes plus régulières, même les années difficiles.",
        "Des sols plus fertiles et moins de dépenses en intrants.",
        "Un accès facilité aux marchés exigeants et aux primes de durabilité.",
        "Des exploitations prêtes pour les financements liés au climat."
      ],
      objectives: [
        "Évaluer la vulnérabilité des exploitations face au climat.",
        "Diffuser des pratiques agroécologiques adaptées au contexte local.",
        "Améliorer la gestion de l'eau et la fertilité des sols.",
        "Répondre aux exigences de durabilité et de traçabilité des acheteurs."
      ],
      services: [
        "Diagnostic climatique et environnemental des exploitations.",
        "Choix des pratiques : agroforesterie, compost, couverture des sols, irrigation économe.",
        "Mise en place de parcelles de démonstration et de champs-écoles.",
        "Formation des producteurs et des conseillers relais.",
        "Cartographie des parcelles et appui à la traçabilité.",
        "Plans d'adaptation et montage de projets pour les financements climat."
      ],
      deliverables: [
        "Un rapport de diagnostic et un plan d'adaptation.",
        "Des parcelles de démonstration installées.",
        "Des producteurs et des relais formés.",
        "Des fiches techniques simples et illustrées."
      ],
      audiences: [
        "Coopératives et organisations de producteurs.",
        "Projets agricoles, environnementaux et climatiques.",
        "Entreprises engagées dans un approvisionnement durable."
      ],
      duration: '3 à 12 mois',
      tools: ['Agroforesterie', 'Compostage', 'Irrigation goutte-à-goutte', 'Cartographie des parcelles']
    },
    {
      id: 'agripreneuriat-jeunes-femmes',
      category: 'Filières et développement durable',
      title: 'Agripreneuriat des jeunes et des femmes',
      tagline: "Faire de l'agriculture un vrai métier, attractif et rentable, pour une nouvelle génération.",
      imageUrl: photo('1466692476868-aef1dfb1e735'),
      iconName: 'Rocket',
      context: [
        "L'agriculture fait vivre une grande partie de la population, mais attire encore trop peu de jeunes, qui la jugent pénible et peu rémunératrice. Les femmes, très présentes dans la production et la transformation, accèdent plus difficilement à la terre, au crédit et à la formation.",
        "Pourtant, l'agriculture moderne offre de vraies opportunités : production sous irrigation, élevage, transformation, distribution, services agricoles, solutions numériques. Avec une formation pratique, un accompagnement de proximité et un accès au financement, de nombreux jeunes et de nombreuses femmes peuvent créer des entreprises agricoles prospères et des emplois.",
        "Le CICEXF conçoit et met en œuvre, pour les projets, les collectivités, les entreprises et les ONG, des programmes d'agripreneuriat complets : sélection des candidats, formation technique et entrepreneuriale, incubation, coaching individuel, mise en relation avec les financeurs et les acheteurs, suivi des entreprises créées."
      ],
      benefits: [
        "Des jeunes et des femmes formés, installés et suivis.",
        "Des entreprises agricoles viables et des emplois créés localement.",
        "Un programme mesurable, avec des résultats suivis dans la durée.",
        "Une agriculture qui redevient attractive pour la nouvelle génération."
      ],
      objectives: [
        "Identifier et sélectionner des porteurs de projets motivés.",
        "Développer leurs compétences techniques, entrepreneuriales et de gestion.",
        "Accompagner la création et le démarrage de leurs entreprises.",
        "Faciliter leur accès à la terre, au financement et aux marchés."
      ],
      services: [
        "Conception du programme et des critères de sélection.",
        "Appel à candidatures, sélection et orientation des candidats.",
        "Formation technique et entrepreneuriale, avec des stages pratiques.",
        "Incubation, coaching individuel et élaboration des plans d'affaires.",
        "Mise en relation avec les financeurs, les fournisseurs et les acheteurs.",
        "Suivi-évaluation des entreprises et mesure des résultats du programme."
      ],
      deliverables: [
        "Un document de programme et un dispositif de sélection.",
        "Des promotions formées et des plans d'affaires validés.",
        "Des entreprises créées et accompagnées au démarrage.",
        "Des rapports de suivi et d'impact."
      ],
      audiences: [
        "Projets de développement, bailleurs et ONG.",
        "Ministères, collectivités et agences pour l'emploi des jeunes.",
        "Entreprises et fondations engagées pour l'emploi et l'inclusion."
      ],
      duration: '6 à 18 mois',
      tools: ['Incubation', 'Coaching', "Plans d'affaires", 'Suivi-évaluation']
    }
  ]
};

/** Keys: axis titles on the site ("Développement logiciel et solutions applicatives", "Développement rural et filières agricoles") and in the local fallback data */
export const AXIS_OFFERS: Record<string, AxisOfferCatalog> = {
  'developpement logiciel et solutions applicatives': SOFTWARE_OFFERS,
  'developpement de systemes et applications': SOFTWARE_OFFERS,
  'developpement rural et filieres agricoles': RURAL_OFFERS
};

export const getAxisOffers = (axisTitle: string): AxisOfferCatalog | undefined => AXIS_OFFERS[axisKey(axisTitle)];
