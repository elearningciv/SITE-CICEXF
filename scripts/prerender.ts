/**
 * Pages readable without JavaScript (search engines, link previews, slow phones).
 *
 * After the build, every page of the site gets its own HTML file with its title, description,
 * canonical address, structured data (schema.org) and its real text inside <div id="root">:
 * menu, heading, paragraphs, lists and links. The application replaces this text when it starts.
 *
 * Content managed in the administration (formations, articles, offers...) is read from the copy
 * kept by the `siteContent` function (no database read); without it, the built-in content is used.
 *
 * Files written in the build folder:
 * - index.html, formations.html, contact.html... (one per page of src/seo.ts)
 * - _pages/formations/<slug>.html, _pages/accompagnement/<pôle>.html, _pages/realisations/<id>.html,
 *   _pages/actualites/<id>.html, _pages/recrutement/<offre>.html (served by public/.htaccess)
 * - 404.html, sitemap.xml, robots.txt
 * - _pages/plan-du-site.json: fingerprint and date of each page of sitemap.xml, read back by the next build
 */
import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import { SEO_PAGES, SITE_URL, TAB_PATHS } from '../src/seo';
import { BLOG_POSTS, CABINET_INFO, DOMAINS_INTERVENTION, FORMATIONS, PROJECTS } from '../src/knowledgeBase';
import { enrichDomains } from '../src/data/domainContent';
import { ABOUT_SHEETS } from '../src/data/aboutSheets';
import {
  cheminArticle, cheminFormation, cheminPole, cheminRealisation, corrigerTitre, formationDeLArticle,
  heuresDuree, modaliteLisible, montantPrix, normaliserFormation, texteSimple, titreCourt
} from '../src/lib/seoText';
import type { BlogPost, DomainIntervention, Formation, Project } from '../src/types';

const CONTENT_URL = 'https://europe-west1-project-a93f5a0f-743d-4552-852.cloudfunctions.net/siteContent?content';
const ORG_ID = `${SITE_URL}/#organisation`;

// ---------------------------------------------------------------------------------------------
// Content of the site (same rules as the application: administration first, then built-in content)
// ---------------------------------------------------------------------------------------------

interface Offre {
  id: string; titre: string; reference?: string; lieu?: string; contrat?: string; dateLimite?: string;
  description?: string; dossier?: string; statut?: string; publieLe?: string; majLe?: string;
}

interface ClasseVisio {
  id: string; formation: string; titre?: string; moderateur?: string; publique?: boolean;
  seances: { debut: string; fin: string }[];
}

interface Contenu {
  formations: Formation[];
  poles: DomainIntervention[];
  realisations: Project[];
  articles: BlogPost[];
  offres: Offre[];
  /** Classes virtuelles shown on the site (formations en visioconférence) */
  classes: ClasseVisio[];
  /** Date of the last change of the content managed in the administration */
  majContenu: string;
  enLigne: boolean;
}

const nettoyerTitre = (t: string) => corrigerTitre(String(t || '')
  .replace(/Nouvelle\s+Formation\s+d['’]Excellence\s*[:\-–—]?\s*/gi, '')
  .trim());

const dateDe = (v: any): number => {
  if (!v) return 0;
  if (typeof v === 'object' && v.seconds) return v.seconds * 1000;
  if (typeof v === 'object' && v._seconds) return v._seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : 0;
};

/** Fingerprint and last change of each page, as written by the build now online */
type EtatPlan = Record<string, { empreinte: string; lastmod: string }>;
const ETAT_PLAN = '_pages/plan-du-site.json';

async function lireEtatPlan(): Promise<EtatPlan> {
  if (typeof fetch !== 'function') return {};
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(`${SITE_URL}/${ETAT_PLAN}`, { signal: ctrl.signal, headers: { 'Cache-Control': 'no-cache' } });
    if (!res.ok) return {};
    const etat = await res.json();
    return etat && typeof etat === 'object' && !Array.isArray(etat) ? etat : {};
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

async function lireContenuEnLigne(): Promise<any | null> {
  if (typeof fetch !== 'function') return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(CONTENT_URL, { signal: ctrl.signal });
    if (!res.ok) return null;
    const c = await res.json();
    return c && Array.isArray(c.formations) && c.deleted ? c : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function chargerContenu(): Promise<Contenu> {
  const c = await lireContenuEnLigne();
  const supprimes = (cle: string): string[] => (c?.deleted?.[cle] as string[]) || [];
  const fusion = <T extends { id: string }>(base: T[], integres: T[], cle: string, tri = false): T[] => {
    const db = tri ? [...base].sort((a: any, b: any) => dateDe(b.createdAt) - dateDe(a.createdAt)) : base;
    return [...db, ...integres.filter(x => !db.some(d => d.id === x.id))].filter(x => !supprimes(cle).includes(x.id));
  };
  const formations = fusion<Formation>(c?.formations || [], FORMATIONS, 'formations', true)
    .map(f => normaliserFormation({ ...f, title: nettoyerTitre(f.title) }));
  const poles = enrichDomains(fusion<DomainIntervention>(c?.accompagnements || [], DOMAINS_INTERVENTION, 'accompagnements'), 'accompagnement');
  const real = fusion<Project>(c?.realisations || [], PROJECTS, 'realisations');
  const articles = fusion<BlogPost>(c?.blog_posts || [], BLOG_POSTS, 'blog_posts', true)
    .map(p => ({ ...p, title: nettoyerTitre(p.title) }));
  return {
    formations,
    poles,
    realisations: real,
    articles,
    offres: ((c?.recrutement as Offre[]) || []).filter(o => o && o.id && o.titre),
    classes: ((c?.classes as ClasseVisio[]) || []).filter(x => x && x.id && x.formation && Array.isArray(x.seances) && x.publique !== false),
    majContenu: c?.builtAt || new Date().toISOString(),
    enLigne: !!c
  };
}

// ---------------------------------------------------------------------------------------------
// HTML helpers
// ---------------------------------------------------------------------------------------------

const esc = (s: unknown) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Plain paragraphs of a text typed in the administration (blank lines separate paragraphs) */
const paragraphes = (texte: string | undefined) => String(texte || '')
  .split(/\n\s*\n|\n(?=[A-ZÀ-Ý])/)
  .map(p => texteSimple(p))
  .filter(Boolean)
  .map(p => `<p>${esc(p)}</p>`)
  .join('');

const liste = (items: (string | undefined)[] | undefined) => {
  const ok = (items || []).map(i => texteSimple(i || '')).filter(Boolean);
  return ok.length ? `<ul>${ok.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
};

const section = (titre: string, contenu: string) => (contenu ? `<section><h2>${esc(titre)}</h2>${contenu}</section>` : '');

/** Small Markdown reader for articles (headings, bold, lists, paragraphs) */
function markdown(md: string): string {
  const enLigne = (t: string) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const out: string[] = [];
  let listeOuverte: 'ul' | 'ol' | null = null;
  const fermer = () => { if (listeOuverte) { out.push(`</${listeOuverte}>`); listeOuverte = null; } };
  let para: string[] = [];
  const finPara = () => { if (para.length) { out.push(`<p>${enLigne(para.join(' '))}</p>`); para = []; } };
  for (const brut of String(md || '').replace(/<[^>]+>/g, ' ').split(/\r?\n/)) {
    const ligne = brut.trim();
    if (!ligne) { finPara(); fermer(); continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(ligne);
    if (h) {
      finPara(); fermer();
      // The page title is the only <h1>: article headings start at <h2>
      const niveau = Math.min(Math.max(h[1].length, 2), 4);
      out.push(`<h${niveau}>${enLigne(h[2].replace(/\*\*/g, ''))}</h${niveau}>`);
      continue;
    }
    const ul = /^[-*•]\s+(.*)$/.exec(ligne);
    const ol = /^\d+[.)]\s+(.*)$/.exec(ligne);
    if (ul || ol) {
      finPara();
      const type = ul ? 'ul' : 'ol';
      if (listeOuverte !== type) { fermer(); out.push(`<${type}>`); listeOuverte = type; }
      out.push(`<li>${enLigne((ul || ol)![1])}</li>`);
      continue;
    }
    fermer();
    para.push(ligne);
  }
  finPara(); fermer();
  return out.join('');
}

const lien = (href: string, texte: string) => `<a href="${esc(href)}">${esc(texte)}</a>`;

// ---------------------------------------------------------------------------------------------
// Page frame: menu, breadcrumb, footer
// ---------------------------------------------------------------------------------------------

const MENU: [string, string][] = [
  ['home', 'Accueil'], ['about', 'Qui sommes-nous'], ['accompagnements', 'Accompagnement'],
  ['formations', 'Formations'], ['elearning', 'E-learning'], ['classe', 'Classe virtuelle'], ['catalogue', 'Catalogue'],
  ['realisations', 'Réalisations'], ['news', 'Actualités'], ['recrutement', 'Recrutement'], ['contact', 'Contact']
];

const ADRESSE = 'Rue de la Clinique, Cocody Palmeraie, Immeuble Prestige, 3e étage, Abidjan, Côte d’Ivoire';
const TEL_ADMISSIONS = CABINET_INFO.telephones.whatsappAdmissions;
const TEL_SECRETARIAT = CABINET_INFO.telephones.secretariatTechnique;
const EMAIL = CABINET_INFO.emails.direction;
const HORAIRES = [CABINET_INFO.horairesOuverture.semaine, CABINET_INFO.horairesOuverture.samedi];
const telHref = (t: string) => `tel:${t.replace(/[^\d+]/g, '')}`;

const STYLE = `<style>
#pr{font-family:Montserrat,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#0f172a;background:#fff;line-height:1.6}
#pr a{color:#003B6F}
#pr .pr-top{background:#003B6F;color:#fff;padding:12px 16px}
#pr .pr-top a{color:#fff;text-decoration:none;margin-right:14px;font-size:14px;display:inline-block;padding:4px 0}
#pr .pr-logo{font-weight:800;font-size:20px!important;letter-spacing:.04em}
#pr main{max-width:960px;margin:0 auto;padding:24px 16px 40px}
#pr .pr-bc{font-size:13px;color:#475569;margin-bottom:8px}
#pr h1{font-size:28px;line-height:1.25;margin:8px 0 12px;color:#002447}
#pr h2{font-size:20px;margin:28px 0 8px;color:#002447}
#pr h3{font-size:17px;margin:18px 0 6px}
#pr ul,#pr ol{padding-left:22px}
#pr .pr-cartes{list-style:none;padding:0;display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
#pr .pr-cartes li{border:1px solid #e2e8f0;border-radius:12px;padding:14px}
#pr .pr-cartes a{font-weight:700}
#pr .pr-info{color:#475569;font-size:14px}
#pr dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 14px}
#pr dt{font-weight:700}
#pr dd{margin:0}
#pr footer{background:#002447;color:#e2e8f0;padding:24px 16px;font-size:14px}
#pr footer a{color:#fff}
</style>`;

function cadre(corps: string, fil: [string, string][]): string {
  const menu = MENU.map(([tab, label]) => lien(TAB_PATHS[tab], label)).join('');
  const ariane = fil.length
    ? `<nav class="pr-bc" aria-label="Fil d'Ariane">${[['/', 'Accueil'] as [string, string], ...fil]
      .map(([href, label], i, all) => (i === all.length - 1 ? `<span>${esc(label)}</span>` : lien(href, label)))
      .join(' › ')}</nav>`
    : '';
  return `${STYLE}<div id="pr">
<header class="pr-top"><a class="pr-logo" href="/">CICEXF</a><nav aria-label="Menu principal">${menu}</nav></header>
<main>${ariane}${corps}</main>
<footer>
<p><strong>CICEXF</strong> – Cabinet International de Consultance, d'Expertise et de Formation</p>
<p>${esc(ADRESSE)}</p>
<p>Admissions et WhatsApp : <a href="${telHref(TEL_ADMISSIONS)}">${esc(TEL_ADMISSIONS)}</a> · Secrétariat : <a href="${telHref(TEL_SECRETARIAT)}">${esc(TEL_SECRETARIAT)}</a> · <a href="mailto:${esc(EMAIL)}">${esc(EMAIL)}</a></p>
<p>${HORAIRES.map(esc).join(' · ')}</p>
<p>${lien(TAB_PATHS.partners, 'Partenaires')} · ${lien(TAB_PATHS.confidentialite, 'Politique de confidentialité')} · <a href="https://www.facebook.com/CabinetCICEXF" rel="noopener">Facebook</a></p>
</footer></div>`;
}

// ---------------------------------------------------------------------------------------------
// Structured data (schema.org)
// ---------------------------------------------------------------------------------------------

const fil = (elements: [string, string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [['/', 'Accueil'] as [string, string], ...elements].map(([href, nom], i) => ({
    '@type': 'ListItem', position: i + 1, name: nom, item: SITE_URL + href
  }))
});

const modeCours = (m: string) => (m === 'En ligne' ? 'Online' : m === 'Hybride' ? 'Blended' : 'Onsite');

function coursJsonLd(f: Formation) {
  const url = SITE_URL + cheminFormation(f);
  const heures = heuresDuree(f.duration);
  const prix = montantPrix(f.price);
  const instance: Record<string, unknown> = { '@type': 'CourseInstance', courseMode: modeCours(f.modality), inLanguage: 'fr' };
  if (heures) instance.courseWorkload = `PT${heures}H`;
  if (f.modality !== 'En ligne') {
    instance.location = { '@type': 'Place', name: 'CICEXF', address: { '@type': 'PostalAddress', streetAddress: 'Rue de la Clinique, Cocody Palmeraie', addressLocality: 'Abidjan', addressCountry: 'CI' } };
  }
  const cours: Record<string, unknown> = {
    '@type': 'Course',
    '@id': `${url}#formation`,
    name: f.title,
    description: texteSimple(f.shortDescription || f.context || f.title, 500),
    url,
    inLanguage: 'fr',
    provider: { '@id': ORG_ID },
    hasCourseInstance: [instance]
  };
  if (/^https:\/\//.test(f.featuredImage || '')) cours.image = f.featuredImage;
  if (f.level && f.level !== 'Tous niveaux') cours.educationalLevel = f.level;
  if (prix) cours.offers = [{ '@type': 'Offer', category: 'Paid', price: prix, priceCurrency: 'XOF', url }];
  return cours;
}

// ---------------------------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------------------------

interface Page {
  /** Address of the page (/formations/...) */
  chemin: string;
  /** File written in the build folder */
  fichier: string;
  titre: string;
  description: string;
  canonique?: string;
  robots?: string;
  image?: string;
  corps: string;
  jsonLd?: object[];
  /** In sitemap.xml, with the date of its last change */
  plan?: { lastmod: string; priority: number; changefreq: string };
}

const sansPlaceholder = (t?: string) => (t && !/lorem ipsum|à compléter|description de la formation/i.test(t) ? t : '');

function pagesSections(c: Contenu, jour: string): Page[] {
  const pages: Page[] = [];
  const seo = (cle: string) => SEO_PAGES[cle];
  const ajout = (cle: string, h1: string, corps: string, filLabel: string, jsonLd: object[] = [], lastmod = jour) => {
    const p = seo(cle);
    pages.push({
      chemin: p.path,
      fichier: p.path === '/' ? 'index.html' : `${p.path.slice(1)}.html`,
      titre: p.title,
      description: p.description,
      corps: cadre(`<h1>${esc(h1)}</h1>${corps}`, p.path === '/' ? [] : [[p.path, filLabel]]),
      jsonLd: p.path === '/' ? jsonLd : [fil([[p.path, filLabel]]), ...jsonLd],
      plan: { lastmod, priority: p.priority, changefreq: p.changefreq }
    });
  };
  const majContenu = c.majContenu.slice(0, 10);

  const cartesFormations = c.formations.length
    ? `<ul class="pr-cartes">${c.formations.map(f => `<li>${lien(cheminFormation(f), f.title)}<div class="pr-info">${esc([f.modality, f.duration, f.price].filter(Boolean).join(' · '))}</div>${sansPlaceholder(f.shortDescription) ? `<p>${esc(texteSimple(f.shortDescription, 180))}</p>` : ''}</li>`).join('')}</ul>`
    : '<p>Les prochaines formations sont publiées ici dès leur ouverture.</p>';
  const cartesPoles = `<ul class="pr-cartes">${c.poles.map(d => `<li>${lien(cheminPole(d), d.title)}<p>${esc(texteSimple(d.shortDescription, 180))}</p></li>`).join('')}</ul>`;

  // Home
  ajout('home', 'Formations certifiantes et conseil à Abidjan', `
<p>Le CICEXF (Cabinet International de Consultance, d'Expertise et de Formation) forme les professionnels et accompagne les entreprises, les administrations et les projets de développement depuis Abidjan, avec des antennes au Bénin, au Togo, au Mali et au Burkina Faso.</p>
<p>${lien(TAB_PATHS.formations, 'Voir les formations')} · ${lien(TAB_PATHS.contact, 'Demander un devis')} · ${lien(TAB_PATHS.catalogue, 'Télécharger le catalogue')}</p>
${section('Nos formations certifiantes', cartesFormations)}
${section("Nos pôles d'expertise", cartesPoles)}
${section('Apprendre en ligne', `<p>Des cours en ligne gratuits avec quiz, examen et certificat vérifiable : ${lien(TAB_PATHS.elearning, 'découvrir l’e-learning du CICEXF')}.</p>`)}
${section('Nous contacter', `<p>${esc(ADRESSE)}. Téléphone et WhatsApp : <a href="${telHref(TEL_ADMISSIONS)}">${esc(TEL_ADMISSIONS)}</a>.</p>`)}`, 'Accueil', [], majContenu);

  // About
  const apropos = ABOUT_SHEETS.map(s => section(s.title, `${s.subtitle ? `<p><strong>${esc(s.subtitle)}</strong></p>` : ''}${(s.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}${s.valuesList ? `<ul>${s.valuesList.map(v => `<li><strong>${esc(v.name)}</strong> : ${esc(v.description)}</li>`).join('')}</ul>` : ''}`)).join('');
  ajout('about', "Qui sommes-nous : un cabinet d'experts à Abidjan", `
<p>Le CICEXF est un cabinet de conseil, d'expertise et de formation basé à Abidjan (Cocody Palmeraie), présent en Côte d'Ivoire, au Bénin, au Togo, au Mali et au Burkina Faso.</p>${apropos}`, 'Qui sommes-nous');

  // Expertise
  ajout('accompagnements', "Conseil et expertise pour les organisations", `
<p>Le CICEXF accompagne les entreprises, les administrations, les collectivités et les projets de développement : diagnostic, conseil, assistance technique et formation des équipes.</p>
${cartesPoles}
<p>${lien(TAB_PATHS.contact, 'Demander un accompagnement sur mesure')}</p>`, 'Accompagnement', [], majContenu);

  // Formations
  ajout('formations', 'Formations certifiantes à Abidjan et en ligne', `
<p>Formations certifiantes en présentiel à Abidjan, en ligne ou hybrides, pour les professionnels, les entreprises et les projets. Chaque formation donne lieu à une attestation ou un certificat du CICEXF.</p>
${cartesFormations}
<p>${lien(TAB_PATHS.catalogue, 'Catalogue complet en PDF')} · ${lien(TAB_PATHS.contact, 'Formation intra-entreprise sur devis')}</p>`, 'Formations', c.formations.length ? [{
    '@type': 'ItemList',
    itemListElement: c.formations.map((f, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE_URL + cheminFormation(f), name: f.title }))
  }] : [], majContenu);

  // E-learning
  ajout('elearning', 'Formations en ligne gratuites avec certificat', `
<p>L'e-learning du CICEXF propose des cours en ligne gratuits : leçons, quiz, examen final et certificat PDF vérifiable en ligne.</p>
<p>Première certification : cartographie et géomatique avec QGIS. D'autres parcours ouvrent au fil de l'année.</p>
<p>${lien(TAB_PATHS.formations, 'Voir aussi les formations certifiantes en présentiel')}</p>`, 'E-learning');

  // Classe virtuelle: classes with a session still to come (the application shows the up-to-date list)
  const fuseau = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Abidjan', ...o });
  const jourCv = fuseau({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const heureCv = fuseau({ hour: '2-digit', minute: '2-digit' });
  const hCv = (iso: string) => heureCv.format(new Date(iso)).replace(/^0/, '').replace(':', ' h ');
  const prochaines = c.classes
    .map(x => ({ x, s: [...x.seances].filter(s => s && s.debut && s.fin && new Date(s.fin).getTime() > Date.now()).sort((a, b) => a.debut.localeCompare(b.debut))[0] }))
    .filter(({ s }) => !!s)
    .sort((a, b) => a.s.debut.localeCompare(b.s.debut));
  ajout('classe', 'Classe virtuelle : nos formations en visioconférence', `
<p>Suivez les formations du CICEXF en direct avec le formateur, depuis un ordinateur ou un téléphone. Chaque formation a son propre lien, valable pour toutes ses séances. C'est gratuit et sans compte à créer.</p>
${section('Comment participer', '<ol><li>Ouvrez le lien de votre formation, reçu par WhatsApp ou par e-mail.</li><li>Écrivez votre nom et cliquez sur « Rejoindre ». La salle ouvre 15 minutes avant chaque séance.</li><li>Autorisez le micro et la caméra : le formateur vous accueille.</li></ol>')}
${section('Prochaines classes', prochaines.length
    ? `<ul class="pr-cartes">${prochaines.map(({ x, s }) => `<li>${lien(`${TAB_PATHS.classe}?classe=${encodeURIComponent(x.id)}`, (x.titre || '').trim() || x.formation)}<div class="pr-info">${esc(`Prochaine séance : ${jourCv.format(new Date(s.debut))}, de ${hCv(s.debut)} à ${hCv(s.fin)} (heure d'Abidjan)`)}</div>${x.moderateur ? `<p>Formateur : ${esc(x.moderateur)}</p>` : ''}</li>`).join('')}</ul>`
    : `<p>Aucune classe virtuelle n'est prévue pour le moment. ${lien(TAB_PATHS.formations, 'Voir les formations')} · ${lien(TAB_PATHS.contact, 'Nous contacter')}</p>`)}`, 'Classe virtuelle', [], majContenu);

  // Catalogue
  ajout('catalogue', 'Catalogue des formations du CICEXF', `
<p>Le catalogue présente les programmes, les durées, les modalités et le calendrier des sessions. Il se consulte en ligne et se télécharge en PDF.</p>
${section('Formations du moment', cartesFormations)}`, 'Catalogue', [], majContenu);

  // Case studies
  ajout('realisations', 'Nos réalisations', `
<p>Missions de conseil, d'expertise et de formation menées pour des administrations, des entreprises, des projets de développement et des bailleurs internationaux.</p>
${c.realisations.length ? '' : `<p>Nos études de cas seront bientôt publiées ici. Pour recevoir nos références, ${lien(TAB_PATHS.contact, 'contactez-nous')}.</p>`}<ul class="pr-cartes">${c.realisations.map(p => `<li>${lien(cheminRealisation(p), p.title)}<div class="pr-info">${esc([p.client, p.location, p.year].filter(Boolean).join(' · '))}</div><p>${esc(texteSimple(p.description, 180))}</p></li>`).join('')}</ul>`, 'Réalisations', [], majContenu);

  // News
  ajout('news', 'Actualités, sessions et articles', `
<p>Sessions à venir, nouvelles formations et articles pratiques des experts du CICEXF.</p>
<ul class="pr-cartes">${c.articles.map(p => `<li>${lien(cheminArticle(p), p.title)}<div class="pr-info">${esc([p.date, p.category].filter(Boolean).join(' · '))}</div><p>${esc(texteSimple(p.excerpt, 180))}</p></li>`).join('')}</ul>`, 'Actualités', [], majContenu);

  // Recruitment
  const ouvertes = c.offres.filter(o => o.statut === 'ouverte');
  ajout('recrutement', 'Rejoignez les équipes du CICEXF', `
<p>Le CICEXF recrute des consultants, des formateurs et des experts pour ses missions en Côte d'Ivoire et en Afrique de l'Ouest. Les candidatures se déposent en ligne.</p>
${section('Offres ouvertes', ouvertes.length ? `<ul class="pr-cartes">${ouvertes.map(o => `<li>${lien(`/recrutement?offre=${encodeURIComponent(o.id)}`, o.titre)}<div class="pr-info">${esc([o.contrat, o.lieu, o.dateLimite ? `jusqu'au ${o.dateLimite.split('-').reverse().join('/')}` : ''].filter(Boolean).join(' · '))}</div></li>`).join('')}</ul>` : '<p>Aucune offre ouverte pour le moment.</p>')}`, 'Recrutement', [], majContenu);

  // Partners
  ajout('partners', 'Nos partenaires et experts associés', `
<p>Le CICEXF travaille avec des partenaires institutionnels et techniques, et avec un réseau de formateurs et d'experts associés en Côte d'Ivoire et en Afrique de l'Ouest.</p>
<p>Vous êtes expert ou formateur ? Proposez votre profil depuis cette page.</p>`, 'Partenaires');

  // Contact
  ajout('contact', 'Contact et devis', `
<p>Pour une inscription, un devis ou une formation intra-entreprise, contactez le CICEXF.</p>
<dl>
<dt>Adresse</dt><dd>${esc(ADRESSE)}</dd>
<dt>Admissions et WhatsApp</dt><dd><a href="${telHref(TEL_ADMISSIONS)}">${esc(TEL_ADMISSIONS)}</a></dd>
<dt>Secrétariat</dt><dd><a href="${telHref(TEL_SECRETARIAT)}">${esc(TEL_SECRETARIAT)}</a></dd>
<dt>E-mail</dt><dd><a href="mailto:${esc(EMAIL)}">${esc(EMAIL)}</a></dd>
<dt>Horaires</dt><dd>${HORAIRES.map(esc).join('<br>')}</dd>
</dl>`, 'Contact', [{ '@type': 'ContactPage', url: `${SITE_URL}/contact`, about: { '@id': ORG_ID } }]);

  // Privacy
  ajout('confidentialite', 'Politique de confidentialité', `
<p>Le CICEXF collecte uniquement les informations nécessaires à vos demandes (inscription, devis, candidature, certificat) et ne les vend à personne. Le détail des données collectées, de leur usage et de vos droits figure sur cette page.</p>`, 'Confidentialité');

  return pages;
}

function pageFormation(f: Formation, jour: string): Page {
  const chemin = cheminFormation(f);
  const faits: [string, string | undefined][] = [
    ['Durée', f.duration], ['Modalité', f.modality], ['Niveau', f.level], ['Tarif', f.price], ['Domaine', f.domain]
  ];
  const sessions = (f.sessions || []).filter(s => s && s.date);
  const corps = `<h1>${esc(f.title)}</h1>
<dl>${faits.filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${paragraphes(sansPlaceholder(f.shortDescription))}
${section('Contexte', paragraphes(sansPlaceholder(f.context)))}
${section('Objectifs', liste(f.objectives))}
${section('Résultats attendus', liste(f.resultsExpected))}
${section('Public concerné', liste(f.targetPublic))}
${section('Prérequis', liste(f.prerequisites))}
${section('Programme', (f.program || []).map(m => `<h3>${esc(m.module)}</h3>${liste(m.details)}`).join(''))}
${section('Prochaines sessions', sessions.length ? `<ul>${sessions.map(s => `<li>${esc([s.date, s.location, s.status].filter(Boolean).join(' · '))}</li>`).join('')}</ul>` : '')}
${section('Questions fréquentes', (f.faq || []).map(q => `<h3>${esc(q.question)}</h3><p>${esc(texteSimple(q.answer))}</p>`).join(''))}
${section('Inscription', `<p>Inscription et renseignements : <a href="${telHref(TEL_ADMISSIONS)}">${esc(TEL_ADMISSIONS)}</a> (téléphone et WhatsApp) ou ${lien(TAB_PATHS.contact, 'formulaire de contact')}.</p>`)}`;
  const description = texteSimple(`Formation ${modaliteLisible(f.modality)} de ${f.duration} à Abidjan : ${sansPlaceholder(f.shortDescription) || f.context || f.title}`, 158);
  return {
    chemin,
    fichier: `_pages${chemin}.html`,
    titre: titreCourt(f.title, 70),
    description,
    image: f.featuredImage,
    corps: cadre(corps, [[TAB_PATHS.formations, 'Formations'], [chemin, f.title]]),
    jsonLd: [fil([[TAB_PATHS.formations, 'Formations'], [chemin, f.title]]), coursJsonLd(f)],
    plan: { lastmod: jour, priority: 0.8, changefreq: 'weekly' }
  };
}

function pagePole(d: DomainIntervention, jour: string): Page {
  const chemin = cheminPole(d);
  const axes = (d.subDomains || []).map(s => `<h3>${esc(s.title)}</h3>${paragraphes(s.presentationService || s.description)}${liste(s.objectives)}`).join('');
  const corps = `<h1>${esc(d.title)}</h1>
${paragraphes(d.shortDescription)}
${paragraphes(d.presentationService || d.description)}
${section('Objectifs', liste(d.objectives))}
${section("Nos axes d'intervention", axes)}
${section('Démarche', liste(d.demarcheAccompagnement))}
${section('Résultats attendus', liste(d.resultatsAttendus))}
${section('Exemples de missions', liste(d.examples))}
${section('Demander un accompagnement', `<p>${lien(TAB_PATHS.contact, 'Demander un devis')} ou appeler le <a href="${telHref(TEL_SECRETARIAT)}">${esc(TEL_SECRETARIAT)}</a>.</p>`)}`;
  return {
    chemin,
    fichier: `_pages${chemin}.html`,
    titre: titreCourt(d.title, 70),
    description: texteSimple(`${d.shortDescription || d.description || ''} Conseil, expertise et formation par le CICEXF à Abidjan.`, 158),
    corps: cadre(corps, [[TAB_PATHS.accompagnements, 'Accompagnement'], [chemin, d.title]]),
    jsonLd: [fil([[TAB_PATHS.accompagnements, 'Accompagnement'], [chemin, d.title]]), {
      '@type': 'Service', name: d.title, description: texteSimple(d.shortDescription || d.description, 300),
      provider: { '@id': ORG_ID }, areaServed: ["Côte d'Ivoire", 'Bénin', 'Togo', 'Mali', 'Burkina Faso'], url: SITE_URL + chemin
    }],
    plan: { lastmod: jour, priority: 0.7, changefreq: 'monthly' }
  };
}

function pageRealisation(p: Project, jour: string): Page {
  const chemin = cheminRealisation(p);
  const corps = `<h1>${esc(p.title)}</h1>
<dl>${([['Client', p.client], ['Lieu', p.location], ['Année', p.year ? String(p.year) : ''], ['Domaine', p.category]] as [string, string][]).filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${paragraphes(p.description)}
${section('Enjeux', liste(p.challenges))}
${section('Notre réponse', liste(p.solutions))}
${section('Résultats', p.stats?.length ? `<ul>${p.stats.map(s => `<li><strong>${esc(s.value)}</strong> ${esc(s.label)}</li>`).join('')}</ul>` : '')}`;
  return {
    chemin,
    fichier: `_pages${chemin}.html`,
    titre: titreCourt(p.title, 70),
    description: texteSimple(`Étude de cas du CICEXF${p.client ? ` pour ${p.client}` : ''} : ${p.description || ''}`, 158),
    image: p.imageUrl,
    corps: cadre(corps, [[TAB_PATHS.realisations, 'Réalisations'], [chemin, p.title]]),
    jsonLd: [fil([[TAB_PATHS.realisations, 'Réalisations'], [chemin, p.title]])],
    plan: { lastmod: jour, priority: 0.5, changefreq: 'monthly' }
  };
}

function pageArticle(p: BlogPost, formations: Formation[], jour: string): Page {
  const chemin = cheminArticle(p);
  const formation = formationDeLArticle(p, formations);
  const publie = dateDe((p as any).createdAt);
  const corps = `<h1>${esc(p.title)}</h1>
<p class="pr-info">${esc([p.date, p.readTime, p.author?.name].filter(Boolean).join(' · '))}</p>
${markdown(p.content || p.excerpt)}
${formation ? `<p>${lien(cheminFormation(formation), `Voir la formation : ${formation.title}`)}</p>` : ''}`;
  const article: Record<string, unknown> = {
    '@type': 'BlogPosting', headline: p.title.slice(0, 110), description: texteSimple(p.excerpt || p.content, 300),
    url: SITE_URL + chemin, inLanguage: 'fr', author: { '@id': ORG_ID }, publisher: { '@id': ORG_ID }
  };
  if (publie) article.datePublished = new Date(publie).toISOString();
  if (/^https:\/\//.test(p.imageUrl || '')) article.image = p.imageUrl;
  return {
    chemin,
    fichier: `_pages${chemin}.html`,
    titre: titreCourt(p.title, 70),
    description: texteSimple(p.excerpt || p.content, 158),
    // An article that announces a formation repeats its text: the formation page is the reference
    canonique: formation ? cheminFormation(formation) : undefined,
    image: p.imageUrl,
    corps: cadre(corps, [[TAB_PATHS.news, 'Actualités'], [chemin, p.title]]),
    jsonLd: [fil([[TAB_PATHS.news, 'Actualités'], [chemin, p.title]]), ...(formation ? [] : [article])],
    plan: formation ? undefined : { lastmod: publie ? new Date(publie).toISOString().slice(0, 10) : jour, priority: 0.6, changefreq: 'monthly' }
  };
}

function pageOffre(o: Offre, jour: string): Page {
  const chemin = `/recrutement?offre=${encodeURIComponent(o.id)}`;
  const limite = o.dateLimite && /^\d{4}-\d{2}-\d{2}$/.test(o.dateLimite) ? o.dateLimite : '';
  const ouverte = o.statut === 'ouverte' && (!limite || limite >= jour);
  const corps = `<h1>${esc(o.titre)}</h1>
<dl>${([['Référence', o.reference], ['Contrat', o.contrat], ['Lieu', o.lieu], ['Date limite', limite ? limite.split('-').reverse().join('/') : ''], ['Statut', ouverte ? 'Offre ouverte' : 'Offre clôturée']] as [string, string | undefined][]).filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${paragraphes(o.description)}
${section('Pièces à fournir', paragraphes(o.dossier))}
<p>${ouverte ? 'Les candidatures se déposent en ligne sur cette page.' : 'Cette offre est clôturée.'} ${lien(TAB_PATHS.recrutement, 'Toutes les offres')}</p>`;
  const jsonLd: object[] = [fil([[TAB_PATHS.recrutement, 'Recrutement'], [chemin, o.titre]])];
  if (ouverte && o.description) {
    const poste: Record<string, unknown> = {
      '@type': 'JobPosting',
      title: o.titre.slice(0, 120),
      description: paragraphes(o.description),
      identifier: o.reference ? { '@type': 'PropertyValue', name: 'CICEXF', value: o.reference } : undefined,
      datePosted: (o.publieLe || new Date().toISOString()).slice(0, 10),
      employmentType: /consult|prestat|mission/i.test(o.contrat || '') ? 'CONTRACTOR' : /stage/i.test(o.contrat || '') ? 'INTERN' : 'FULL_TIME',
      hiringOrganization: { '@type': 'Organization', name: 'CICEXF', sameAs: SITE_URL, logo: `${SITE_URL}/elearning/logo-cicexf.png` },
      jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: (o.lieu || 'Abidjan').split(',')[0].trim(), addressCountry: 'CI' } },
      directApply: true
    };
    if (limite) poste.validThrough = `${limite}T23:59:59+00:00`;
    jsonLd.push(poste);
  }
  return {
    chemin,
    fichier: `_pages/recrutement/${o.id}.html`,
    titre: titreCourt(o.titre, 70),
    description: texteSimple(`${o.contrat ? `${o.contrat} · ` : ''}${o.lieu ? `${o.lieu} · ` : ''}${o.description || ''}`, 158),
    corps: cadre(corps, [[TAB_PATHS.recrutement, 'Recrutement'], [chemin, o.titre]]),
    jsonLd,
    plan: ouverte ? { lastmod: (o.majLe || o.publieLe || jour).slice(0, 10), priority: 0.7, changefreq: 'weekly' } : undefined
  };
}

function page404(): Page {
  const liens = [['home', 'Accueil'], ['formations', 'Formations certifiantes'], ['accompagnements', 'Conseil et accompagnement'], ['elearning', 'E-learning gratuit'], ['catalogue', 'Catalogue des formations'], ['contact', 'Contact et devis']];
  return {
    chemin: '/404',
    fichier: '404.html',
    titre: 'Page introuvable | CICEXF',
    description: "Cette page n'existe pas ou a été déplacée. Retrouvez les formations, l'accompagnement et les contacts du CICEXF.",
    robots: 'noindex, follow',
    corps: cadre(`<h1>Cette page n'existe pas</h1><p>L'adresse est peut-être mal saisie, ou la page a été déplacée. Voici les pages principales du CICEXF :</p><ul>${liens.map(([t, l]) => `<li>${lien(TAB_PATHS[t], l)}</li>`).join('')}</ul>`, [])
  };
}

// ---------------------------------------------------------------------------------------------
// Writing the files
// ---------------------------------------------------------------------------------------------

/** A path segment that the server can map to a file name as is */
const segmentSur = (chemin: string) => /^\/[a-z-]+\/[A-Za-z0-9_-]+$/.test(chemin);

function html(template: string, p: Page): string {
  const titre = esc(p.titre);
  const description = esc(p.description);
  const url = SITE_URL + (p.canonique || p.chemin);
  const image = p.image && /^https:\/\//.test(p.image) ? p.image : '';
  const jsonLd = (p.jsonLd || []).length
    ? `    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': p.jsonLd }).replace(/</g, '\\u003c')}</script>\n`
    : '';
  let out = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${titre}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${description}" />`)
    .replace(/<meta name="robots" content="[^"]*"\s*\/?>/, `<meta name="robots" content="${esc(p.robots || 'index, follow, max-image-preview:large')}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${titre}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${description}" />`);
  if (image) out = out.replace(/<meta property="og:image" content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${esc(image)}" />`);
  const tete = p.robots?.startsWith('noindex') ? '' : `    <link rel="canonical" href="${esc(url)}" />\n    <meta property="og:url" content="${esc(url)}" />\n`;
  out = out.replace('</head>', `${tete}${jsonLd}  </head>`);
  return out.replace('<div id="root"></div>', () => `<div id="root">${p.corps.replace(/\n+/g, '\n')}</div>`);
}

export async function prerender(outDir: string): Promise<void> {
  const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  if (!template.includes('<div id="root"></div>')) throw new Error('prerender: <div id="root"></div> introuvable dans index.html');
  const jour = new Date().toISOString().slice(0, 10);
  const c = await chargerContenu();
  console.log(`[prerender] contenu ${c.enLigne ? 'en ligne' : 'intégré (copie en ligne injoignable)'} : ${c.formations.length} formations, ${c.poles.length} pôles, ${c.realisations.length} réalisations, ${c.articles.length} articles, ${c.offres.length} offres`);

  const pages: Page[] = [
    ...pagesSections(c, jour),
    ...c.formations.map(f => pageFormation(f, c.majContenu.slice(0, 10))),
    ...c.poles.map(d => pagePole(d, jour)),
    ...c.realisations.map(p => pageRealisation(p, jour)),
    ...c.articles.map(p => pageArticle(p, c.formations, jour)),
    ...c.offres.filter(o => /^[A-Za-z0-9_-]+$/.test(o.id)).map(o => pageOffre(o, jour)),
    page404()
  ];

  const vus = new Set<string>();
  const ecrites: Page[] = [];
  for (const p of pages) {
    if (p.fichier.startsWith('_pages/') && !p.fichier.startsWith('_pages/recrutement/') && !segmentSur(p.chemin)) continue;
    if (vus.has(p.fichier)) continue;
    vus.add(p.fichier);
    const fichier = path.join(outDir, p.fichier);
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.writeFileSync(fichier, html(template, p));
    ecrites.push(p);
  }

  // Date of last change: kept from the previous build while the page's text, title and data stay
  // the same (search engines trust a date that only moves when the page really changes)
  const avant = await lireEtatPlan();
  const etat: EtatPlan = {};
  const plan = ecrites.filter(p => p.plan && !p.robots && !p.canonique);
  for (const p of plan) {
    const empreinte = createHash('sha1').update([p.titre, p.description, p.corps, JSON.stringify(p.jsonLd || [])].join('\u0000')).digest('hex');
    const precedent = avant[p.chemin];
    const lastmod = precedent && precedent.empreinte === empreinte && /^\d{4}-\d{2}-\d{2}$/.test(precedent.lastmod)
      ? precedent.lastmod
      : (Object.keys(avant).length ? jour : p.plan!.lastmod);
    etat[p.chemin] = { empreinte, lastmod };
  }
  fs.writeFileSync(path.join(outDir, ETAT_PLAN), JSON.stringify(etat));

  const urls = plan
    .sort((a, b) => b.plan!.priority - a.plan!.priority)
    .map(p => `  <url>\n    <loc>${esc(SITE_URL + (p.chemin === '/' ? '/' : p.chemin))}</loc>\n    <lastmod>${etat[p.chemin].lastmod}</lastmod>\n    <changefreq>${p.plan!.changefreq}</changefreq>\n    <priority>${p.plan!.priority.toFixed(1)}</priority>\n  </url>`)
    .join('\n');
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  fs.writeFileSync(path.join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /_pages/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  console.log(`[prerender] ${ecrites.length} pages écrites, ${plan.length} adresses dans sitemap.xml (${plan.filter(p => avant[p.chemin]?.lastmod === etat[p.chemin].lastmod).length} inchangées depuis la version en ligne)`);
}

