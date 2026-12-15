import { useEffect, useState } from 'react';
import { loadSiteContent, SITE_CONTENT_URL, useSiteContent } from './siteContent';
import { SITE_URL } from '../seo';

/**
 * Recrutement : offres publiées par l'administration et candidatures déposées par les visiteurs.
 *
 * - Les offres sont des documents Firestore « recrutement_offres » (lecture et écriture réservées
 *   à l'administration). Les visiteurs les lisent dans la copie publique du contenu (fonction
 *   siteContent) : une visite ne coûte aucune lecture de la base.
 * - Les fichiers (annexes des offres, pièces des candidats) sont dans Firebase Storage :
 *   recrutement/annexes/<offre>/…  téléchargeables par tous (liens publics) ;
 *   recrutement/candidatures/<offre>/<candidature>/…  déposés par les candidats, lus par l'administration.
 * - Chaque candidature a une fiche Firestore « candidatures/<id> ». Le site ne la crée pas lui-même :
 *   il envoie les documents dans recrutement/depots/…, puis la fonction recrutementCandidature
 *   fait vérifier par ADI que toutes les pièces demandées par l'offre y sont. S'il en manque une,
 *   la candidature est refusée ; sinon, la fonction range les documents et crée la fiche.
 */

/** Fonction du serveur : dépôt des candidatures et téléchargement des dossiers (ZIP) */
export const RECRUTEMENT_FN_URL = 'https://europe-west1-project-a93f5a0f-743d-4552-852.cloudfunctions.net/recrutementCandidature';

export type StatutOffre = 'brouillon' | 'ouverte' | 'cloturee';

export interface AnnexeOffre {
  id: string;
  name: string;
  size: number;
  type: string;
  path: string;
  url: string;
}

export interface OffreRecrutement {
  id: string;
  titre: string;
  reference: string;
  lieu: string;
  contrat: string;
  /** AAAA-MM-JJ, vide si pas de date limite */
  dateLimite: string;
  description: string;
  /** Pièces attendues des candidats */
  dossier: string;
  /** Note minimale (sur 100) pour être contacté ; null : celle des TDR */
  noteMinimale: number | null;
  statut: StatutOffre;
  annexes: AnnexeOffre[];
  publieLe: string;
  majLe: string;
}

export interface FichierCandidature {
  name: string;
  path: string;
  size: number;
  type: string;
}

export type StatutPiece = 'presente' | 'absente' | 'incomplete';

export interface PieceVerifiee {
  piece: string;
  statut: StatutPiece;
  document: string;
  remarque: string;
}

/** Note donnée au candidat juste après son dépôt */
export interface NoteCandidat {
  note: number;
  sur: number;
  /** Minimum pour être contacté ; null s'il n'est indiqué nulle part */
  seuil: number | null;
  atteint: boolean | null;
  /** Critères éliminatoires que le dossier ne remplit pas */
  nonRemplis: string[];
  /** Ce qui a coûté des points, critère par critère (points perdus sur 100) */
  pertes: { raison: string; points: number }[];
}
export interface CritereNote { rubrique: string; critere: string; points: number; max: number; justification: string; manque?: string }
export interface CritereEliminatoire { critere: string; rempli: 'oui' | 'non' | 'incertain'; justification: string }
/** Notation complète d'un dossier par ADI (administration) */
export interface EvaluationDossier {
  note: number;
  sur: number;
  seuil: number | null;
  atteint: boolean | null;
  elimine: boolean;
  /** « offre » : grille des TDR ; « criteres » : grille établie à partir du profil recherché */
  grille: 'offre' | 'criteres';
  criteres: CritereNote[];
  eliminatoires: CritereEliminatoire[];
  synthese: string;
}

/** Contrôle des pièces par ADI : complet, incomplet, ou non vérifié (panne de l'IA au moment du dépôt) */
export interface VerificationDossier {
  statut: 'complet' | 'incomplet' | 'non-verifie';
  pieces: PieceVerifiee[];
  illisibles: { nom: string; raison: string }[];
}

export const STATUTS_CANDIDATURE = ['Nouvelle', "En cours d'examen", 'Présélectionnée', 'Retenue', 'Non retenue'] as const;
export type StatutCandidature = typeof STATUTS_CANDIDATURE[number];

export interface Candidature {
  id: string;
  offreId: string;
  offreTitre: string;
  nom: string;
  prenoms: string;
  email: string;
  telephone: string;
  ville: string;
  message: string;
  fichiers: FichierCandidature[];
  statut: StatutCandidature;
  createdAt: Date | null;
  /** Absente pour les candidatures déposées avant la vérification des pièces */
  verification: VerificationDossier | null;
  /** Note d'ADI ; absente si le dossier n'a pas encore été noté */
  evaluation: EvaluationDossier | null;
}

export const STATUT_LABEL: Record<StatutOffre, string> = { brouillon: 'Brouillon (non visible)', ouverte: 'Ouverte', cloturee: 'Clôturée' };
export const CONTRATS = ['CDI', 'CDD', 'Consultance', 'Prestation de services', 'Stage', 'Volontariat', 'Temps partiel'];

// ---------------------------------------------------------------------------------------------
// Fichiers acceptés

const TYPES: Record<string, { mime: string; label: string }> = {
  pdf: { mime: 'application/pdf', label: 'PDF' },
  doc: { mime: 'application/msword', label: 'Word' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Word' },
  xls: { mime: 'application/vnd.ms-excel', label: 'Excel' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Excel' },
  ppt: { mime: 'application/vnd.ms-powerpoint', label: 'PowerPoint' },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', label: 'PowerPoint' },
  odt: { mime: 'application/vnd.oasis.opendocument.text', label: 'Texte' },
  ods: { mime: 'application/vnd.oasis.opendocument.spreadsheet', label: 'Tableur' },
  jpg: { mime: 'image/jpeg', label: 'Image' },
  jpeg: { mime: 'image/jpeg', label: 'Image' },
  png: { mime: 'image/png', label: 'Image' },
  zip: { mime: 'application/zip', label: 'ZIP' }
};

/** Annexes d'une offre (fiche de poste, termes de référence, formulaires) */
export const EXT_ANNEXES = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods'];
/** Pièces d'une candidature : formats qu'ADI sait lire (pas les anciens .doc, .xls, .ppt) */
export const EXT_CANDIDATURE = ['pdf', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'jpg', 'jpeg', 'png', 'zip'];
const ANCIENS_FORMATS = ['doc', 'xls', 'ppt'];

export const MAX_ANNEXE = 20 * 1024 * 1024;
export const MAX_PIECE = 10 * 1024 * 1024;
export const MAX_DOSSIER = 25 * 1024 * 1024;
export const MAX_PIECES = 8;

export const extensionOf = (name: string) => (name.split('.').pop() || '').toLowerCase();
export const typeLabel = (name: string) => TYPES[extensionOf(name)]?.label || 'Fichier';
export const acceptAttr = (exts: string[]) => exts.map(e => `.${e}`).join(',');

export const formatTaille = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '').replace('.', ',')} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;

/** Nom de fichier sans accents ni caractères spéciaux (chemin de stockage) */
export const nomSur = (name: string) => {
  const ext = extensionOf(name);
  const base = name.slice(0, name.length - ext.length - 1)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '')
    .slice(0, 70) || 'fichier';
  return `${base}.${ext}`;
};

/** Le fichier est téléchargé (et non affiché) avec son nom d'origine */
const disposition = (name: string) =>
  `attachment; filename="${nomSur(name)}"; filename*=UTF-8''${encodeURIComponent(name)}`;

/** Message d'erreur si le fichier ne peut pas être envoyé, sinon '' */
export function verifierFichier(file: File, exts: string[], max: number): string {
  const ext = extensionOf(file.name);
  if (!exts.includes(ext) && ANCIENS_FORMATS.includes(ext)) {
    return `« ${file.name} » : ancien format Office que notre assistante ne sait pas lire. Ouvrez-le, enregistrez-le en PDF (Fichier › Enregistrer sous › PDF), puis ajoutez le PDF.`;
  }
  if (!exts.includes(ext)) return `« ${file.name} » : format non accepté.`;
  if (file.size === 0) return `« ${file.name} » est vide.`;
  if (file.size > max) return `« ${file.name} » dépasse ${formatTaille(max)}.`;
  return '';
}

const idAleatoire = (n: number) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(bytes, b => chars[b % chars.length]).join('');
};

/** Identifiant lisible d'une nouvelle offre, utilisé dans son lien */
export function nouvelIdOffre(titre: string): string {
  const base = titre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50).replace(/-$/, '');
  return `${base || 'offre'}-${idAleatoire(5).toLowerCase()}`;
}

// ---------------------------------------------------------------------------------------------
// Dates et état d'une offre

/** Fin du jour limite (heure d'Abidjan = UTC) */
export function finDateLimite(dateLimite: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateLimite || '');
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 23, 59, 59)) : null;
}

export const dateLongue = (iso: string) => {
  const d = finDateLimite(iso) || new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

/** Les candidatures sont-elles acceptées ? */
export function offreOuverte(o: OffreRecrutement, now = new Date()): boolean {
  if (o.statut !== 'ouverte') return false;
  const fin = finDateLimite(o.dateLimite);
  return !fin || now.getTime() <= fin.getTime();
}

export const estPdf = (name: string) => extensionOf(name) === 'pdf';

/** Document d'une offre publiée, servi pour être affiché dans le navigateur */
export const lienLecture = (a: AnnexeOffre) => `${SITE_CONTENT_URL}?annexe=${encodeURIComponent(a.path)}`;

/** Le navigateur sait-il afficher un PDF dans la page ? (pas la plupart des téléphones Android) */
export const lecteurPdfDisponible = () => (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled !== false;

const documents = new Map<string, Promise<Blob>>();

/** Télécharge le PDF une seule fois par visite (ouvrir deux fois le même document ne coûte qu'un envoi) */
export function chargerDocument(a: AnnexeOffre): Promise<Blob> {
  let p = documents.get(a.path);
  if (!p) {
    p = (async () => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      try {
        const res = await fetch(lienLecture(a), { signal: ctrl.signal });
        if (!res.ok) throw new Error(`Document indisponible (${res.status})`);
        if (!(res.headers.get('Content-Type') || '').startsWith('application/pdf')) throw new Error('Réponse inattendue du serveur');
        return new Blob([await res.arrayBuffer()], { type: 'application/pdf' });
      } finally {
        clearTimeout(timer);
      }
    })();
    documents.set(a.path, p);
    p.catch(() => documents.delete(a.path));
  }
  return p;
}

export const lienOffre = (id: string) => `${SITE_URL}/recrutement?offre=${encodeURIComponent(id)}`;
/** Lien qui mène directement au formulaire de candidature de l'offre */
export const lienPostuler = (id: string) => `${lienOffre(id)}#postuler`;

/** Normalise une offre lue dans la copie publique ou dans la base */
export function lireOffre(id: string, d: any): OffreRecrutement {
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const iso = (v: any) => (typeof v === 'string' ? v : v && typeof v.toDate === 'function' ? v.toDate().toISOString() : '');
  return {
    id,
    titre: str(d?.titre),
    reference: str(d?.reference),
    lieu: str(d?.lieu),
    contrat: str(d?.contrat),
    dateLimite: str(d?.dateLimite),
    description: str(d?.description),
    dossier: str(d?.dossier),
    noteMinimale: typeof d?.noteMinimale === 'number' && d.noteMinimale > 0 ? d.noteMinimale : null,
    statut: d?.statut === 'ouverte' || d?.statut === 'cloturee' ? d.statut : 'brouillon',
    annexes: Array.isArray(d?.annexes) ? d.annexes.filter((a: any) => a && typeof a.url === 'string') : [],
    publieLe: iso(d?.publieLe),
    majLe: iso(d?.majLe)
  };
}

const parDate = (a: OffreRecrutement, b: OffreRecrutement) =>
  Number(offreOuverte(b)) - Number(offreOuverte(a)) || b.publieLe.localeCompare(a.publieLe);

const piecesLues = new Map<string, Promise<string>>();

/**
 * Pièces à fournir relevées par ADI dans les documents de l'offre, quand l'administration
 * n'a pas rempli « Pièces à fournir » ; chaîne vide sinon.
 */
export function usePiecesLues(offre: OffreRecrutement): string {
  const saisi = offre.dossier.trim();
  const [texte, setTexte] = useState('');
  useEffect(() => {
    if (saisi || offre.statut !== 'ouverte') { setTexte(''); return; }
    const cle = `${offre.id}|${offre.majLe}`;
    if (!piecesLues.has(cle)) {
      piecesLues.set(cle, fetch(RECRUTEMENT_FN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'pieces', offreId: offre.id }),
        signal: AbortSignal.timeout(5 * 60 * 1000)
      })
        .then(r => (r.ok ? r.json() : null))
        .then((d: { pieces?: string[]; format?: string } | null) => {
          const pieces = Array.isArray(d?.pieces) ? d!.pieces.filter(p => typeof p === 'string' && p.trim()) : [];
          if (!pieces.length) return '';
          const format = typeof d?.format === 'string' && d.format.trim() ? `\n\n${d.format.trim()}` : '';
          return `${pieces.map(p => `- ${p}`).join('\n')}${format}`;
        })
        .catch(() => { piecesLues.delete(cle); return ''; }));
    }
    let actif = true;
    piecesLues.get(cle)!.then(t => { if (actif) setTexte(t); });
    return () => { actif = false; };
  }, [offre.id, offre.majLe, offre.statut, saisi]);
  return saisi || texte;
}

// ---------------------------------------------------------------------------------------------
// Vues et clics des offres, comptés pour l'administration

/** vue : page de l'offre ouverte ; carte : clic sur l'offre dans la liste ; puis les boutons de la page */
export type TypeStat = 'vue' | 'carte' | 'postuler' | 'consulter' | 'telecharger' | 'partager';
export type StatsOffre = {
  vues: number; visiteurs: number; ouvertures: number; postuler: number; consulter: number; telecharger: number; partager: number;
};
export const STATS_VIDES: StatsOffre = { vues: 0, visiteurs: 0, ouvertures: 0, postuler: 0, consulter: 0, telecharger: 0, partager: 0 };
const SANS_STATS = 'cicexf_sans_stats';
const ROBOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;

/** Les navigateurs utilisés pour l'administration ne sont pas comptés dans les vues et les clics */
export function nePasCompterCeNavigateur(): void {
  try { localStorage.setItem(SANS_STATS, '1'); } catch { /* stockage indisponible */ }
}

/** Compte une vue ou un clic sur une offre (envoi discret : rien n'est affiché, une erreur est ignorée) */
export function compterOffre(offreId: string, type: TypeStat): void {
  if (!offreId) return;
  try {
    if (localStorage.getItem(SANS_STATS) === '1') return;
    if (navigator.webdriver || ROBOT.test(navigator.userAgent)) return;
    let nouveau = false;
    if (type === 'vue') {
      // Une vue par offre et par onglet : recharger la page ne la compte pas une seconde fois
      const cle = `cicexf_vue_${offreId}`;
      if (sessionStorage.getItem(cle)) return;
      sessionStorage.setItem(cle, '1');
      // Visiteur : première vue de cette offre sur cet appareil
      const deja = `cicexf_vu_${offreId}`;
      nouveau = !localStorage.getItem(deja);
      if (nouveau) localStorage.setItem(deja, '1');
    }
    // En local, rien n'est envoyé (les chiffres du site restent justes)
    if (import.meta.env.DEV) { console.info('[Recrutement] compté :', type, offreId, nouveau ? '(nouveau visiteur)' : ''); return; }
    // Texte brut : le navigateur envoie directement, sans requête préalable ; keepalive : l'envoi aboutit même si la page change
    fetch(RECRUTEMENT_FN_URL, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'stat', offreId, type, nouveau })
    }).catch(() => { /* sans conséquence pour le visiteur */ });
  } catch { /* stockage indisponible : rien n'est compté */ }
}

/** Administration : vues et clics de chaque offre */
export async function chargerStatsOffres(): Promise<Record<string, StatsOffre>> {
  const { auth } = await import('../firebaseAuth');
  const jeton = await auth.currentUser?.getIdToken();
  if (!jeton) throw new Error('Connexion administrateur requise.');
  const res = await fetch(RECRUTEMENT_FN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
    body: JSON.stringify({ action: 'stats' }),
    signal: AbortSignal.timeout(30 * 1000)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Statistiques indisponibles.');
  const stats: Record<string, StatsOffre> = {};
  for (const [id, x] of Object.entries((data.stats || {}) as Record<string, Partial<StatsOffre>>)) {
    stats[id] = { ...STATS_VIDES };
    for (const k of Object.keys(STATS_VIDES) as (keyof StatsOffre)[]) {
      const v = x?.[k];
      stats[id][k] = typeof v === 'number' && v > 0 ? v : 0;
    }
  }
  return stats;
}

/** Offres visibles par le public (copie du contenu du site) */
export function useOffresPubliques(): { offres: OffreRecrutement[]; chargement: boolean; indisponible: boolean } {
  const content = useSiteContent();
  const [fini, setFini] = useState(false);
  useEffect(() => { let actif = true; loadSiteContent().finally(() => { if (actif) setFini(true); }); return () => { actif = false; }; }, []);
  const liste = (content as any)?.recrutement;
  const offres = Array.isArray(liste)
    ? liste.map((o: any) => lireOffre(String(o.id), o)).filter(o => o.statut !== 'brouillon').sort(parDate)
    : [];
  return { offres, chargement: !content && !fini, indisponible: fini && !content };
}

// ---------------------------------------------------------------------------------------------
// Stockage des fichiers

async function stockage() {
  const [{ app }, st] = await Promise.all([import('../firebase'), import('firebase/storage')]);
  return { st, storage: st.getStorage(app) };
}

async function envoyerFichier(path: string, file: File, onBytes: (n: number) => void) {
  const { st, storage } = await stockage();
  const task = st.uploadBytesResumable(st.ref(storage, path), file, {
    contentType: TYPES[extensionOf(file.name)]?.mime || 'application/octet-stream',
    contentDisposition: disposition(file.name)
  });
  await new Promise<void>((resolve, reject) => {
    task.on('state_changed', (s) => onBytes(s.bytesTransferred), reject, () => resolve());
  });
  return { st, storage, ref: task.snapshot.ref };
}

export async function supprimerFichier(path: string): Promise<void> {
  const { st, storage } = await stockage();
  await st.deleteObject(st.ref(storage, path)).catch((e) => { if (e?.code !== 'storage/object-not-found') throw e; });
}

/** Lien de téléchargement d'un fichier déposé (administration) */
export async function lienFichier(path: string): Promise<string> {
  const { st, storage } = await stockage();
  return st.getDownloadURL(st.ref(storage, path));
}

const codeErreur = (e: any) => String(e?.code || '');

// ---------------------------------------------------------------------------------------------
// Candidature (visiteurs)

export interface InfosCandidat {
  nom: string;
  prenoms: string;
  email: string;
  telephone: string;
  ville: string;
  message: string;
}

/** Identifiant d'une nouvelle candidature (gardé pendant les essais successifs d'un même candidat) */
export const nouvelIdCandidature = () => idAleatoire(20);

/** Envoie un document du candidat dans la zone d'attente de vérification ; renvoie son chemin */
export async function envoyerPiece(offreId: string, candId: string, file: File, onBytes: (n: number) => void): Promise<string> {
  const path = `recrutement/depots/${offreId}/${candId}/${idAleatoire(6)}-${nomSur(file.name)}`;
  try {
    await envoyerFichier(path, file, onBytes);
    return path;
  } catch (e) {
    console.error('Envoi des pièces :', e);
    if (codeErreur(e) === 'storage/unauthorized') throw new Error(`« ${file.name} » n'a pas été accepté (format ou taille). Vérifiez ce fichier, puis réessayez.`);
    if (codeErreur(e) === 'storage/retry-limit-exceeded') throw new Error("L'envoi des documents a été interrompu. Vérifiez votre connexion, puis réessayez.");
    throw new Error("L'envoi des documents n'a pas abouti. Réessayez dans un instant.");
  }
}

export interface ResultatDepot {
  resultat: 'depose' | 'incomplet';
  verification: VerificationDossier | null;
}

/** Fait vérifier le dossier par ADI ; la candidature n'est enregistrée que s'il est complet */
export async function deposerCandidature(
  offre: OffreRecrutement,
  candId: string,
  infos: InfosCandidat,
  pieces: { path: string; name: string }[]
): Promise<ResultatDepot> {
  let res: Response;
  try {
    res = await fetch(RECRUTEMENT_FN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'deposer', offreId: offre.id, candId, infos, fichiers: pieces, accord: true }),
      signal: AbortSignal.timeout(5 * 60 * 1000)
    });
  } catch (e) {
    console.error('Dépôt de la candidature :', e);
    throw new Error("La vérification de votre dossier n'a pas abouti (connexion interrompue). Réessayez : vos documents déjà envoyés sont gardés.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Votre candidature n'a pas pu être enregistrée. Réessayez dans un instant.");
  return data as ResultatDepot;
}

/** Note du dossier, juste après le dépôt ; null si ADI n'a pas pu le noter */
export async function noteDuDossier(candId: string): Promise<NoteCandidat | null> {
  try {
    const res = await fetch(RECRUTEMENT_FN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'evaluer', candId }),
      signal: AbortSignal.timeout(5 * 60 * 1000)
    });
    const data = await res.json().catch(() => ({}));
    const e = data?.evaluation;
    if (!res.ok || !e || typeof e.note !== 'number') return null;
    return {
      note: e.note,
      sur: typeof e.sur === 'number' ? e.sur : 100,
      seuil: typeof e.seuil === 'number' ? e.seuil : null,
      atteint: typeof e.atteint === 'boolean' ? e.atteint : null,
      nonRemplis: Array.isArray(e.nonRemplis) ? e.nonRemplis.map(String) : [],
      pertes: Array.isArray(e.pertes)
        ? e.pertes.filter((x: any) => x && x.raison && Number(x.points) > 0).map((x: any) => ({ raison: String(x.raison), points: Number(x.points) }))
        : []
    };
  } catch (e) {
    console.error('Note du dossier :', e);
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Administration

export function ecouterOffres(cb: (offres: OffreRecrutement[]) => void, onError: (e: unknown) => void): () => void {
  let stop = () => {};
  let annule = false;
  Promise.all([import('../firebase'), import('firebase/firestore')]).then(([{ db }, fs]) => {
    if (annule) return;
    stop = fs.onSnapshot(
      fs.collection(db, 'recrutement_offres'),
      (snap) => cb(snap.docs.map(d => lireOffre(d.id, d.data())).sort(parDate)),
      onError
    );
  }).catch(onError);
  return () => { annule = true; stop(); };
}

export async function enregistrerOffre(o: OffreRecrutement): Promise<void> {
  const [{ db }, fs] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
  const fin = finDateLimite(o.dateLimite);
  const now = new Date().toISOString();
  await fs.setDoc(fs.doc(db, 'recrutement_offres', o.id), {
    titre: o.titre.trim(),
    reference: o.reference.trim(),
    lieu: o.lieu.trim(),
    contrat: o.contrat.trim(),
    dateLimite: fin ? o.dateLimite : '',
    description: o.description.trim(),
    dossier: o.dossier.trim(),
    noteMinimale: o.noteMinimale && o.noteMinimale > 0 && o.noteMinimale <= 100 ? o.noteMinimale : null,
    statut: o.statut,
    annexes: o.annexes,
    publieLe: o.publieLe || now,
    majLe: now,
    // Contrôlée par les règles de la base : plus aucune candidature après cette date
    clotureLe: fin ? fs.Timestamp.fromDate(fin) : null
  });
}

export async function supprimerOffre(o: OffreRecrutement): Promise<void> {
  for (const a of o.annexes) await supprimerFichier(a.path);
  const [{ db }, fs] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
  await fs.deleteDoc(fs.doc(db, 'recrutement_offres', o.id));
}

export async function televerserAnnexe(offreId: string, file: File, onProgress: (pourcent: number) => void): Promise<AnnexeOffre> {
  const fileId = idAleatoire(6).toLowerCase();
  const path = `recrutement/annexes/${offreId}/${fileId}-${nomSur(file.name)}`;
  try {
    const { st, ref } = await envoyerFichier(path, file, (n) => onProgress(Math.round((n / file.size) * 100)));
    const url = await st.getDownloadURL(ref);
    return { id: fileId, name: file.name.slice(0, 150), size: file.size, type: typeLabel(file.name), path, url };
  } catch (e) {
    console.error('Envoi de l\'annexe :', e);
    if (codeErreur(e) === 'storage/unauthorized') throw new Error(`« ${file.name} » refusé : vérifiez votre connexion administrateur, le format et la taille (${formatTaille(MAX_ANNEXE)} maximum).`);
    throw new Error(`« ${file.name} » n'a pas pu être envoyé. Réessayez.`);
  }
}

export async function chargerCandidatures(): Promise<Candidature[]> {
  const [{ db }, fs] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
  const snap = await fs.getDocs(fs.query(fs.collection(db, 'candidatures'), fs.orderBy('createdAt', 'desc'), fs.limit(500)));
  return snap.docs.map((d) => {
    const x = d.data() as any;
    return {
      id: d.id,
      offreId: x.offreId || '',
      offreTitre: x.offreTitre || '',
      nom: x.nom || '',
      prenoms: x.prenoms || '',
      email: x.email || '',
      telephone: x.telephone || '',
      ville: x.ville || '',
      message: x.message || '',
      fichiers: Array.isArray(x.fichiers) ? x.fichiers : [],
      statut: (STATUTS_CANDIDATURE as readonly string[]).includes(x.statut) ? x.statut : 'Nouvelle',
      createdAt: x.createdAt && typeof x.createdAt.toDate === 'function' ? x.createdAt.toDate() : null,
      verification: x.verification && typeof x.verification === 'object'
        ? { statut: x.verification.statut, pieces: Array.isArray(x.verification.pieces) ? x.verification.pieces : [], illisibles: Array.isArray(x.verification.illisibles) ? x.verification.illisibles : [] }
        : null,
      evaluation: lireEvaluation(x.evaluation)
    };
  });
}

export function lireEvaluation(e: any): EvaluationDossier | null {
  if (!e || typeof e !== 'object' || typeof e.note !== 'number') return null;
  return {
    note: e.note,
    sur: typeof e.sur === 'number' ? e.sur : 100,
    seuil: typeof e.seuil === 'number' ? e.seuil : null,
    atteint: typeof e.atteint === 'boolean' ? e.atteint : null,
    elimine: e.elimine === true,
    grille: e.grille === 'offre' ? 'offre' : 'criteres',
    criteres: Array.isArray(e.criteres) ? e.criteres : [],
    eliminatoires: Array.isArray(e.eliminatoires) ? e.eliminatoires : [],
    synthese: typeof e.synthese === 'string' ? e.synthese : ''
  };
}

/** Administration : fait noter (ou noter de nouveau) un dossier par ADI */
export async function noterCandidature(candId: string): Promise<EvaluationDossier> {
  const { auth } = await import('../firebaseAuth');
  const jeton = await auth.currentUser?.getIdToken();
  if (!jeton) throw new Error('Connexion administrateur requise. Reconnectez-vous, puis réessayez.');
  const res = await fetch(RECRUTEMENT_FN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
    body: JSON.stringify({ action: 'evaluerAdmin', candId }),
    signal: AbortSignal.timeout(5 * 60 * 1000)
  });
  const data = await res.json().catch(() => ({}));
  const evaluation = lireEvaluation(data.evaluation);
  if (!res.ok || !evaluation) throw new Error(data.error || "ADI n'a pas pu noter ce dossier. Réessayez dans un instant.");
  return evaluation;
}

export async function changerStatutCandidature(id: string, statut: StatutCandidature): Promise<void> {
  const [{ db }, fs] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
  await fs.updateDoc(fs.doc(db, 'candidatures', id), { statut });
}

export async function supprimerCandidature(c: Candidature): Promise<void> {
  for (const f of c.fichiers) await supprimerFichier(f.path);
  const [{ db }, fs] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
  await fs.deleteDoc(fs.doc(db, 'candidatures', c.id));
}

/**
 * Télécharge en un fichier ZIP tous les dossiers d'une offre (ou celui d'un candidat), rangés par candidat.
 * Le serveur vérifie la connexion de l'administrateur et donne un lien valable 5 minutes, une seule fois.
 */
export async function telechargerDossiersZip(offreId: string, candId?: string): Promise<void> {
  const { auth } = await import('../firebaseAuth');
  const jeton = await auth.currentUser?.getIdToken();
  if (!jeton) throw new Error('Connexion administrateur requise. Reconnectez-vous, puis réessayez.');
  const res = await fetch(RECRUTEMENT_FN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
    body: JSON.stringify({ action: 'ticketZip', offreId, candId })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || 'Le téléchargement n\'a pas pu démarrer. Réessayez.');
  window.location.assign(data.url);
}
