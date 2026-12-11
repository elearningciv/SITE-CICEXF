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
  objectives: string[];
  /** What the offer includes */
  services: string[];
  deliverables: string[];
  audiences: string[];
  /** Indicative lead time, or the kind of contract */
  duration: string;
  tools: string[];
}

export interface AxisOfferCatalog {
  title: string;
  intro: string;
  categories: string[];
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
      tools: ['GitHub', 'Cloudflare', 'Uptime Kuma', 'Sentry']
    }
  ]
};

/** Keys: axis titles on the site ("Développement logiciel et solutions applicatives") and in the local fallback data */
export const AXIS_OFFERS: Record<string, AxisOfferCatalog> = {
  'developpement logiciel et solutions applicatives': SOFTWARE_OFFERS,
  'developpement de systemes et applications': SOFTWARE_OFFERS
};

export const getAxisOffers = (axisTitle: string): AxisOfferCatalog | undefined => AXIS_OFFERS[axisKey(axisTitle)];
