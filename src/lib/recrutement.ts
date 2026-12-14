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
 * - Chaque candidature a une fiche Firestore « candidatures/<id> » (création publique contrôlée).
 */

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
/** Pièces d'une candidature */
export const EXT_CANDIDATURE = [...EXT_ANNEXES, 'jpg', 'jpeg', 'png', 'zip'];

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
  if (!exts.includes(extensionOf(file.name))) return `« ${file.name} » : format non accepté.`;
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
    statut: d?.statut === 'ouverte' || d?.statut === 'cloturee' ? d.statut : 'brouillon',
    annexes: Array.isArray(d?.annexes) ? d.annexes.filter((a: any) => a && typeof a.url === 'string') : [],
    publieLe: iso(d?.publieLe),
    majLe: iso(d?.majLe)
  };
}

const parDate = (a: OffreRecrutement, b: OffreRecrutement) =>
  Number(offreOuverte(b)) - Number(offreOuverte(a)) || b.publieLe.localeCompare(a.publieLe);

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

export async function envoyerCandidature(
  offre: OffreRecrutement,
  infos: InfosCandidat,
  fichiers: File[],
  onProgress: (pourcent: number) => void
): Promise<void> {
  const total = fichiers.reduce((s, f) => s + f.size, 0);
  const id = idAleatoire(20);
  const pieces: FichierCandidature[] = [];
  let envoye = 0;
  try {
    for (let i = 0; i < fichiers.length; i++) {
      const f = fichiers[i];
      const path = `recrutement/candidatures/${offre.id}/${id}/${i + 1}-${nomSur(f.name)}`;
      await envoyerFichier(path, f, (n) => onProgress(Math.min(99, Math.round(((envoye + n) / total) * 100))));
      envoye += f.size;
      pieces.push({ name: f.name.slice(0, 150), path, size: f.size, type: typeLabel(f.name) });
    }
  } catch (e) {
    console.error('Envoi des pièces :', e);
    if (codeErreur(e) === 'storage/unauthorized') throw new Error("Un document n'a pas été accepté (format ou taille). Vérifiez vos fichiers, puis réessayez.");
    if (codeErreur(e) === 'storage/retry-limit-exceeded') throw new Error("L'envoi des documents a été interrompu. Vérifiez votre connexion, puis réessayez.");
    throw new Error("L'envoi des documents n'a pas abouti. Réessayez dans un instant.");
  }
  try {
    const [{ db }, fs] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
    await fs.setDoc(fs.doc(db, 'candidatures', id), {
      offreId: offre.id,
      offreTitre: offre.titre.slice(0, 200),
      nom: infos.nom.trim().slice(0, 120),
      prenoms: infos.prenoms.trim().slice(0, 160),
      email: infos.email.trim().toLowerCase().slice(0, 200),
      telephone: infos.telephone.trim().slice(0, 40),
      ville: infos.ville.trim().slice(0, 120),
      message: infos.message.trim().slice(0, 4000),
      fichiers: pieces,
      statut: 'Nouvelle',
      createdAt: fs.serverTimestamp()
    });
  } catch (e) {
    console.error('Enregistrement de la candidature :', e);
    if (codeErreur(e) === 'permission-denied') throw new Error("Cette offre n'accepte plus de candidatures (date limite dépassée ou offre clôturée).");
    throw new Error("Votre candidature n'a pas pu être enregistrée. Réessayez dans un instant.");
  }
  onProgress(100);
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
      createdAt: x.createdAt && typeof x.createdAt.toDate === 'function' ? x.createdAt.toDate() : null
    };
  });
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
