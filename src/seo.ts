// Search engine information for each page: used by the app (title, description, canonical
// while browsing) and at build time (one static HTML per page, sitemap.xml, robots.txt).
// Keep titles under ~60 characters and descriptions under ~160.

export const SITE_URL = 'https://www.cicexf.com';

// Each tab gets its own URL so pages can be shared, bookmarked and indexed
export const TAB_PATHS: Record<string, string> = {
  home: '/',
  about: '/qui-sommes-nous',
  accompagnements: '/accompagnement',
  formations: '/formations',
  elearning: '/e-learning',
  classe: '/classe-virtuelle',
  realisations: '/realisations',
  news: '/actualites',
  recrutement: '/recrutement',
  catalogue: '/catalogue',
  partners: '/partenaires',
  contact: '/contact',
  confidentialite: '/confidentialite',
  admin: '/admin'
};

// Detailed pages have their own address: /formations/<slug>, /accompagnement/<pôle>,
// /realisations/<étude de cas>, /actualites/<article>
const DETAIL_SECTIONS: Record<string, string> = {
  formations: 'formations',
  accompagnement: 'accompagnements',
  realisations: 'realisations',
  actualites: 'news'
};

/** Tab and detailed page of an address; « notfound » for an address that does not exist */
export function lireAdresse(pathname: string): { tab: string; detail: string | null } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/index.html') return { tab: 'home', detail: null };
  const tab = Object.keys(TAB_PATHS).find(t => TAB_PATHS[t] === clean);
  if (tab) return { tab, detail: null };
  const m = /^\/([a-z-]+)\/([^/]+)$/.exec(clean);
  if (m && DETAIL_SECTIONS[m[1]]) {
    let detail = m[2];
    try { detail = decodeURIComponent(detail); } catch { /* address kept as is */ }
    return { tab: DETAIL_SECTIONS[m[1]], detail };
  }
  return { tab: 'notfound', detail: null };
}

export interface SeoPage {
  path: string;
  title: string;
  description: string;
  priority: number;
  changefreq: 'daily' | 'weekly' | 'monthly';
}

export const SEO_PAGES: Record<string, SeoPage> = {
  home: {
    path: '/',
    title: "Formations certifiantes et conseil à Abidjan | CICEXF",
    description: "Cabinet agréé à Abidjan : formations certifiantes en suivi-évaluation, QHSE, SIG, data et cybersécurité, conseil et expertise pour vos projets.",
    priority: 1.0,
    changefreq: 'weekly'
  },
  formations: {
    path: '/formations',
    title: "Formations certifiantes à Abidjan et en ligne | CICEXF",
    description: "Formations certifiantes à Abidjan, en ligne ou hybrides : suivi-évaluation, sauvegarde environnementale, cybersécurité, SIG. Dates, prix, inscription.",
    priority: 0.9,
    changefreq: 'weekly'
  },
  accompagnements: {
    path: '/accompagnement',
    title: "Cabinet de conseil et d'expertise à Abidjan | CICEXF",
    description: "Conseil stratégique, ingénierie financière, QHSE, SIG et suivi-évaluation : le CICEXF accompagne entreprises, administrations et projets.",
    priority: 0.9,
    changefreq: 'monthly'
  },
  elearning: {
    path: '/e-learning',
    title: "Formations en ligne gratuites avec certificat | CICEXF",
    description: "Cours en ligne gratuits avec quiz, examen et certificat PDF vérifiable. Première certification : cartographie et géomatique avec QGIS.",
    priority: 0.8,
    changefreq: 'monthly'
  },
  classe: {
    path: '/classe-virtuelle',
    title: "Classe virtuelle : formations en visioconférence | CICEXF",
    description: "Suivez les formations du CICEXF en visioconférence, en direct avec le formateur : un lien par formation, depuis un ordinateur ou un téléphone.",
    priority: 0.7,
    changefreq: 'weekly'
  },
  catalogue: {
    path: '/catalogue',
    title: "Catalogue des formations : programmes et tarifs | CICEXF",
    description: "Catalogue des formations du CICEXF : programmes, durées, tarifs et calendrier des sessions à Abidjan et en ligne. Téléchargement en PDF.",
    priority: 0.8,
    changefreq: 'monthly'
  },
  news: {
    path: '/actualites',
    title: "Actualités, sessions et articles | CICEXF Abidjan",
    description: "Sessions à venir, nouvelles formations et articles pratiques sur le suivi-évaluation, la QHSE, les SIG et la data, par les experts du CICEXF.",
    priority: 0.7,
    changefreq: 'weekly'
  },
  recrutement: {
    path: '/recrutement',
    title: "Recrutement : offres d'emploi à Abidjan | CICEXF",
    description: "Offres d'emploi et de mission au CICEXF à Abidjan : consultants, formateurs et experts. Consultez les postes ouverts et postulez en ligne.",
    priority: 0.6,
    changefreq: 'weekly'
  },
  realisations: {
    path: '/realisations',
    title: "Nos réalisations : missions et formations | CICEXF",
    description: "Études de cas du CICEXF : missions de conseil, de SIG et de formation pour des administrations, des bailleurs et des projets en Afrique de l'Ouest.",
    priority: 0.7,
    changefreq: 'monthly'
  },
  about: {
    path: '/qui-sommes-nous',
    title: "Qui sommes-nous : cabinet d'experts à Abidjan | CICEXF",
    description: "Cabinet d'experts basé à Abidjan, avec des antennes au Bénin, au Togo, au Mali et au Burkina Faso : mission, équipe, agrément et valeurs.",
    priority: 0.6,
    changefreq: 'monthly'
  },
  contact: {
    path: '/contact',
    title: "Contact et devis, Cocody Palmeraie, Abidjan | CICEXF",
    description: "Contactez le CICEXF, Rue de la Clinique, Cocody Palmeraie, Abidjan : inscriptions, devis et formations intra-entreprise. Téléphone et WhatsApp.",
    priority: 0.8,
    changefreq: 'monthly'
  },
  confidentialite: {
    path: '/confidentialite',
    title: "Politique de confidentialité et données | CICEXF",
    description: "Les informations collectées par le CICEXF, leur utilisation pour vos candidatures et demandes, et la sécurité de vos données personnelles.",
    priority: 0.3,
    changefreq: 'monthly'
  },
  partners: {
    path: '/partenaires',
    title: "Nos partenaires et experts associés | CICEXF",
    description: "Partenaires institutionnels et techniques du CICEXF, et appel aux formateurs et experts associés en Côte d'Ivoire et en Afrique de l'Ouest.",
    priority: 0.4,
    changefreq: 'monthly'
  }
};
