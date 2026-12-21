import { useEffect, useState } from 'react';
import { SITE_URL, TAB_PATHS } from '../seo';
import { slugify } from './seoText';
import { loadSiteContent, useSiteContent } from './siteContent';

/**
 * Classe virtuelle : formations en visioconférence.
 *
 * Une classe = une formation suivie en visio, avec une ou plusieurs séances (dates), un administrateur
 * et un modérateur (formateur). Un seul lien par classe, valable pour toutes ses séances.
 * La visio a lieu sur Jitsi Meet (meet.jit.si) : gratuit, sans limite de durée, sans compte pour les
 * participants. Le premier animateur qui se connecte (avec Google) devient modérateur de la salle et
 * peut donner ce rôle à l'autre animateur.
 *
 * Les classes sont gardées dans un seul document (app_settings/classes_virtuelles : lecture libre,
 * modification par l'administration) et les visiteurs les lisent dans la copie publique du contenu
 * (fonction siteContent), sans lecture de la base.
 */

export interface SeanceVisio {
  /** Début et fin, en ISO (heure d'Abidjan = GMT) */
  debut: string;
  fin: string;
}

export interface ClasseVirtuelle {
  id: string;
  /** Formation du site (identifiant) et son titre au moment de l'enregistrement */
  formationId?: string;
  formation: string;
  /** Titre propre à la classe (ex. « Session de janvier 2027 »), facultatif */
  titre?: string;
  administrateur: string;
  moderateur: string;
  consignes?: string;
  /** Affichée dans la liste de la page Classe virtuelle (sinon : seulement par son lien) */
  publique: boolean;
  /** Nom de la salle Jitsi */
  salle: string;
  seances: SeanceVisio[];
  creeLe?: string;
  majLe?: string;
}

/** Les participants peuvent entrer 15 minutes avant chaque séance, et jusqu'à 1 heure après la fin prévue */
export const OUVERTURE_AVANT_MIN = 15;
export const PROLONGATION_MIN = 60;
const MIN = 60 * 1000;

export const FUSEAU = 'Africa/Abidjan';
export const MENTION_FUSEAU = "heure d'Abidjan (GMT)";

export type EtatClasse = 'en-cours' | 'ouverte' | 'a-venir' | 'terminee';

const t = (iso: string) => new Date(iso).getTime();

export function seancesTriees(c: ClasseVirtuelle): SeanceVisio[] {
  return [...(c.seances || [])].filter(s => s && s.debut && s.fin).sort((a, b) => t(a.debut) - t(b.debut));
}

/** Séance en cours, sinon la prochaine, sinon la dernière */
export function seanceDuMoment(c: ClasseVirtuelle, maintenant = Date.now()): SeanceVisio | null {
  const liste = seancesTriees(c);
  return liste.find(s => maintenant < t(s.fin) + PROLONGATION_MIN * MIN) || liste[liste.length - 1] || null;
}

export function etatSeance(s: SeanceVisio, maintenant = Date.now()): EtatClasse {
  if (maintenant >= t(s.fin) + PROLONGATION_MIN * MIN) return 'terminee';
  if (maintenant >= t(s.debut)) return 'en-cours';
  if (maintenant >= t(s.debut) - OUVERTURE_AVANT_MIN * MIN) return 'ouverte';
  return 'a-venir';
}

export function etatClasse(c: ClasseVirtuelle, maintenant = Date.now()): EtatClasse {
  const s = seanceDuMoment(c, maintenant);
  return s ? etatSeance(s, maintenant) : 'terminee';
}

/** Les participants peuvent-ils entrer dans la salle maintenant ? */
export const salleOuverte = (c: ClasseVirtuelle, maintenant = Date.now()) =>
  ['en-cours', 'ouverte'].includes(etatClasse(c, maintenant));

export const titreClasse = (c: ClasseVirtuelle) => (c.titre || '').trim() || c.formation;

// ---------------------------------------------------------------------------------------------
// Dates (toujours à l'heure d'Abidjan)

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, ...o });
const fmtJour = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtJourCourt = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const fmtHeure = fmt({ hour: '2-digit', minute: '2-digit' });

export const heureLisible = (iso: string) => fmtHeure.format(new Date(iso)).replace(/^0/, '').replace(':', ' h ');
export const jourLisible = (iso: string) => fmtJour.format(new Date(iso));
export const jourCourt = (iso: string) => fmtJourCourt.format(new Date(iso));
/** « jeudi 8 janvier 2027, de 09 h 00 à 12 h 00 » */
export const seanceLisible = (s: SeanceVisio) => `${jourLisible(s.debut)}, de ${heureLisible(s.debut)} à ${heureLisible(s.fin)}`;

/** « dans 2 jours », « dans 3 h 20 », « dans 12 min » */
export function delaiAvant(iso: string, maintenant = Date.now()): string {
  const m = Math.max(0, Math.round((t(iso) - maintenant) / MIN));
  if (m < 60) return `dans ${m} min`;
  if (m < 24 * 60) {
    const h = Math.floor(m / 60);
    const r = m % 60;
    return `dans ${h} h${r ? ` ${String(r).padStart(2, '0')}` : ''}`;
  }
  const j = Math.round(m / (24 * 60));
  return `dans ${j} jour${j > 1 ? 's' : ''}`;
}

/** Date (AAAA-MM-JJ) et heure (HH:MM) saisies dans l'administration → ISO, heure d'Abidjan (GMT) */
export const isoDepuisSaisie = (date: string, heure: string) => new Date(`${date}T${heure}:00Z`).toISOString();
export const saisieDepuisIso = (iso: string) => ({ date: iso.slice(0, 10), heure: iso.slice(11, 16) });

// ---------------------------------------------------------------------------------------------
// Liens

export const lienClasse = (id: string) => `${SITE_URL}${TAB_PATHS.classe}?classe=${encodeURIComponent(id)}`;
export const lienAnimateur = (id: string) => `${lienClasse(id)}&animateur=1`;

/**
 * Salle Jitsi : nom du participant et titre de la séance déjà remplis, ouverture dans le navigateur
 * (sur téléphone aussi, sans obliger à installer l'application). `application` : lien qui propose
 * l'application Jitsi Meet sur téléphone.
 */
export function lienSalle(c: ClasseVirtuelle, nom: string, application = false): string {
  const params = [
    `userInfo.displayName=${encodeURIComponent(JSON.stringify(nom.trim()))}`,
    `config.subject=${encodeURIComponent(JSON.stringify(`CICEXF · ${titreClasse(c)}`))}`
  ];
  if (!application) params.unshift('config.disableDeepLinking=true');
  return `https://meet.jit.si/${encodeURIComponent(c.salle)}#${params.join('&')}`;
}

const auHasard = (n: number) => {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
};

/** Identifiant lisible dans le lien (« suivi-evaluation-k3f9 ») */
export function nouvelIdClasse(titre: string, existants: string[]): string {
  let base = slugify(titre);
  if (base.length > 40) base = base.slice(0, 41).replace(/-[^-]*$/, '');
  base = base || 'classe';
  let id = `${base}-${auHasard(4)}`;
  while (existants.includes(id)) id = `${base}-${auHasard(4)}`;
  return id;
}

/** Nom de salle Jitsi difficile à deviner (une salle par classe, la même pour toutes ses séances) */
export const nouvelleSalle = (id: string) => `CICEXF-${id}-${auHasard(8)}`;

/** Lien « Ajouter à mon agenda Google » pour une séance */
export function lienAgenda(c: ClasseVirtuelle, s: SeanceVisio): string {
  const g = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Classe virtuelle CICEXF : ${titreClasse(c)}`,
    dates: `${g(s.debut)}/${g(s.fin)}`,
    details: `Rejoindre la visioconférence : ${lienClasse(c.id)}`,
    location: lienClasse(c.id)
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** Message prêt à envoyer sur WhatsApp */
export function messagePartage(c: ClasseVirtuelle, animateur = false): string {
  const s = seanceDuMoment(c);
  const quand = s ? `\nProchaine séance : ${seanceLisible(s)}, ${MENTION_FUSEAU}.` : '';
  return animateur
    ? `Classe virtuelle CICEXF : ${titreClasse(c)}.${quand}\nVotre lien d'animateur : ${lienAnimateur(c.id)}`
    : `Classe virtuelle CICEXF : ${titreClasse(c)}.${quand}\nLien pour participer : ${lienClasse(c.id)}`;
}
export const lienWhatsApp = (texte: string) => `https://wa.me/?text=${encodeURIComponent(texte)}`;

// ---------------------------------------------------------------------------------------------
// Données

const valide = (c: any): c is ClasseVirtuelle =>
  !!c && typeof c.id === 'string' && typeof c.salle === 'string' && Array.isArray(c.seances);

/**
 * Pages publiques : classes de la copie publique du contenu (aucune lecture de la base).
 * `recherche` : classe demandée par le lien. Si elle n'est pas encore dans la copie (créée il y a
 * moins de deux minutes), elle est lue une seule fois dans la base.
 */
export function useClassesPubliques(recherche?: string | null): { classes: ClasseVirtuelle[]; chargement: boolean; pret: boolean } {
  const content = useSiteContent();
  const [frais, setFrais] = useState(false);
  const [direct, setDirect] = useState<ClasseVirtuelle[] | null>(null);
  useEffect(() => { loadSiteContent().finally(() => setFrais(true)); }, []);
  const copie = ((content?.classes as any[]) || []).filter(valide);
  const absente = !!recherche && frais && !copie.some(c => c.id === recherche);
  useEffect(() => {
    if (!absente || direct) return;
    let fini = false;
    loadDoc()
      .then(({ ref, getDoc }) => getDoc(ref))
      .then(snap => { if (!fini) setDirect(((snap.data()?.items as any[]) || []).filter(valide)); })
      .catch(() => { if (!fini) setDirect([]); });
    return () => { fini = true; };
  }, [absente, direct]);
  const classes = direct ? [...copie, ...direct.filter(d => !copie.some(c => c.id === d.id))] : copie;
  return { classes, chargement: !content && !frais, pret: frais && (!absente || !!direct) };
}

/** Rafraîchit l'affichage chaque minute (salle qui ouvre, séance qui commence) */
export function useMaintenant(intervalle = 30000): number {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setMaintenant(Date.now()), intervalle); return () => clearInterval(id); }, [intervalle]);
  return maintenant;
}

/** Classes à afficher : celles qui ont encore une séance à venir ou en cours, de la plus proche à la plus lointaine */
export function classesActives(classes: ClasseVirtuelle[], maintenant = Date.now()): ClasseVirtuelle[] {
  return classes
    .filter(c => etatClasse(c, maintenant) !== 'terminee')
    .sort((a, b) => t(seanceDuMoment(a, maintenant)?.debut || '') - t(seanceDuMoment(b, maintenant)?.debut || ''));
}

const loadDoc = () => Promise.all([import('../firebase'), import('firebase/firestore')])
  .then(([{ db }, firestore]) => ({ ref: firestore.doc(db, 'app_settings', 'classes_virtuelles'), ...firestore }));

/** Administration : vue en direct du document */
export function useClassesLive(): { classes: ClasseVirtuelle[]; pret: boolean; erreur: string } {
  const [classes, setClasses] = useState<ClasseVirtuelle[]>([]);
  const [pret, setPret] = useState(false);
  const [erreur, setErreur] = useState('');
  useEffect(() => {
    let unsubscribe = () => {};
    let cancelled = false;
    loadDoc().then(({ ref, onSnapshot }) => {
      if (cancelled) return;
      unsubscribe = onSnapshot(
        ref,
        (snap) => { setClasses(((snap.data()?.items as any[]) || []).filter(valide)); setPret(true); setErreur(''); },
        (err) => { console.error('Classes virtuelles :', err); setPret(true); setErreur('Lecture des classes impossible pour le moment.'); }
      );
    }).catch((err) => { console.error('Classes virtuelles :', err); setPret(true); setErreur('Lecture des classes impossible pour le moment.'); });
    return () => { cancelled = true; unsubscribe(); };
  }, []);
  return { classes, pret, erreur };
}

export async function enregistrerClasses(items: ClasseVirtuelle[]) {
  const { ref, setDoc } = await loadDoc();
  return setDoc(ref, { items, updatedAt: new Date().toISOString() });
}
