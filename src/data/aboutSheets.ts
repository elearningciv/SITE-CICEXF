import type { SheetItem } from '../components/FlippingSheet';

// Structure À propos de nous : Notre Histoire, Notre Vision, Notre Mission, Nos Valeurs (page unique)
// Rédigé en paragraphes clairs sans icônes ni cases à cocher
export const ABOUT_SHEETS: SheetItem[] = [
  {
    id: 'notre-histoire',
    number: 1,
    tag: 'Origine & Fondation',
    title: 'Notre Histoire',
    subtitle: 'Genèse, Ancrage & Trajectoire d’Excellence',
    quote: '« Bâtir un pont solide entre les meilleures compétences internationales et les défis concrets des organisations. »',
    paragraphs: [
      "Le Cabinet International de Conseil, d'Expertise et de Formation (CICEXF) est né de la volonté partagée d'experts chevronnés, d'universitaires et de praticiens de haut niveau désireux d'offrir une ingénierie de conseil indépendante et résolument tournée vers les résultats.",
      "Dès sa fondation, le cabinet s'est donné pour mandat de répondre aux exigences croissantes des administrations publiques, des grands projets de développement et des entreprises privées confrontées aux impératifs de modernisation, de digitalisation et de bonne gouvernance.",
      "Au fil des interventions et des chantiers stratégiques menés avec succès, le CICEXF s'est imposé comme un partenaire institutionnel de confiance incontournable, alliant rigueur méthodologique, diagnostics sur-mesure et transfert pérenne de compétences.",
      "Aujourd'hui fort d'un écosystème pluridisciplinaire d'experts de premier rang, notre cabinet poursuit son expansion en restant fidèle à sa vocation première : transformer le potentiel humain et institutionnel en levier pérenne de croissance et de souveraineté opérationnelle."
    ],
    footerNote: 'Fondation institutionnelle et trajectoire d’impact certifiées',
    stamp: 'HISTOIRE OFFICIELLE',
    colorScheme: 'brown'
  },
  {
    id: 'notre-vision',
    number: 2,
    tag: 'Orientation Stratégique',
    title: 'Notre Vision',
    subtitle: 'Standard International & Horizon 2030',
    quote: '« Devenir une référence internationale incontournable en expertise et ingénierie de solutions innovantes. »',
    paragraphs: [
      "Notre vision est d'ériger le CICEXF en une référence internationale incontournable en matière d'ingénierie intégrée et de renforcement des capacités managériales et institutionnelles de premier plan.",
      "Nous anticipons les mutations économiques, écologiques et technologiques pour proposer des modèles d'intervention avant-gardistes, alignés sur les standards de gouvernance les plus exigeants à l'échelle panafricaine et mondiale.",
      "À travers un réseau dense de partenaires techniques et d'experts de haut niveau, nous assurons un transfert permanent de méthodologies éprouvées au profit des administrations publiques, des grands projets de développement et des entreprises privées.",
      "Cet engagement prospectif guide chacune de nos initiatives, en plaçant la modernité, l'intégrité déontologique et la création de valeur durable au cœur de notre trajectoire stratégique à l'horizon 2030."
    ],
    footerNote: 'Cap prospectif délibéré et validé par les organes de gouvernance',
    stamp: 'VISION OFFICIELLE',
    colorScheme: 'blue'
  },
  {
    id: 'notre-mission',
    number: 3,
    tag: 'Impact Opérationnel',
    title: 'Notre Mission',
    subtitle: 'Rigueur Technique & Succès Mesurable',
    quote: '« Accompagner les organisations et les professionnels dans l’optimisation durable de leurs performances. »',
    paragraphs: [
      "Notre mission fondamentale consiste à accompagner les organisations, les décideurs et les équipes opérationnelles dans l'optimisation durable de leurs performances et la sécurisation de leurs investissements stratégiques.",
      "Nous combinons diagnostics méthodologiques de haute précision, élaboration de feuilles de route stratégiques sur-mesure et déploiement d'outils de pilotage décisionnel immédiatement exploitables sur le terrain.",
      "Chaque intervention est articulée autour d'un impératif de rigueur technique et de création de valeur tangible, garantissant un retour sur investissement mesurable pour l'ensemble des parties prenantes.",
      "Nous assurons un devoir d'accompagnement continu, en veillant à l'appropriation des meilleures pratiques par les équipes locales pour pérenniser les résultats obtenus bien au-delà de la mission."
    ],
    footerNote: 'Engagement contractuel d’accompagnement et de création de valeur',
    stamp: 'MISSION ENGAGÉE',
    colorScheme: 'emerald'
  },
  {
    id: 'nos-valeurs',
    number: 4,
    tag: 'Éthique & Déontologie',
    title: 'Nos Valeurs',
    subtitle: 'Les 5 Valeurs Cardinales du Cabinet',
    quote: '« L’éthique, la rigueur et l’excellence au cœur de chaque action et de chaque décision. »',
    valuesList: [
      {
        name: 'Excellence',
        description: 'Le refus systématique de l’approximation et l’exigence d’une qualité technique supérieure. Chaque livrable, audit et formation fait l’objet d’une double revue par des pairs experts afin de dépasser constamment les attentes de nos mandants.'
      },
      {
        name: 'Rigueur',
        description: 'Une armature méthodologique et scientifique stricte, fondée exclusivement sur des données factuelles vérifiées et des standards internationaux, garantissant une impartialité totale et le respect scrupuleux des délais.'
      },
      {
        name: 'Transparence',
        description: 'Une clarté contractuelle totale et une communication honnête sur les enjeux réels. Nos honoraires et nos méthodes sont limpides, sans coûts dissimulés, bâtissant une relation de confiance mutuelle durable.'
      },
      {
        name: 'Redevabilité',
        description: 'La responsabilité morale et opérationnelle de nos préconisations. Le cabinet s’engage activement sur la mesure de l’impact concret et la pérennité des résultats sur le terrain après la clôture de la mission.'
      },
      {
        name: 'Innovation',
        description: 'L’adoption continue des technologies de pointe, des outils d’analyse prédictive et des solutions novatrices adaptées aux réalités économiques et régionales pour anticiper et relever les défis de demain.'
      }
    ],
    footerNote: 'Charte éthique et déontologique signée par l’ensemble des consultants du cabinet',
    stamp: 'VALEURS OFFICIELLES',
    colorScheme: 'emerald'
  }
];
