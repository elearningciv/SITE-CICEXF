import { SITE_URL } from '../seo';
import { heureLisible, jourLisible } from './classeVirtuelle';

/**
 * E-learning › Déposer un exercice : les participants aux formations envoient leur travail en un
 * fichier ZIP, sans compte, avec le lien de l'exercice (/e-learning#depot/<exercice>).
 *
 * L'administration crée les exercices, envoie leur lien et récupère les fichiers. Tout passe par la
 * fonction depotExercice (Firestore « exercices » et Storage « exercices/… », illisibles depuis le site) :
 * elle donne une adresse d'envoi pour un seul fichier, puis vérifie le ZIP avant d'enregistrer le dépôt.
 * L'exercice peut avoir des fichiers à télécharger pour faire le travail (ZIP de tous, ou un par un).
 */
export const EXERCICE_FN_URL: string = import.meta.env.VITE_EXERCICE_FN_URL
  || 'https://europe-west1-project-a93f5a0f-743d-4552-852.cloudfunctions.net/depotExercice';

/** Fichier donné aux participants pour faire l'exercice */
export interface DocumentExercice { id: string; nom: string; taille: number }

export interface ExercicePublic {
  id: string;
  titre: string;
  formation: string;
  consignes: string;
  /** Date et heure limites (ISO), vide si pas de limite */
  dateLimite: string;
  ouvert: boolean;
  depasse: boolean;
  documents?: DocumentExercice[];
  /** Taille du téléchargement complet (ZIP s'il y a plusieurs fichiers) */
  tailleDocuments?: number;
}

export interface ExerciceAdmin {
  id: string;
  titre: string;
  formation?: string;
  consignes?: string;
  dateLimite?: string;
  ouvert?: boolean;
  /** Affiché dans la page « Déposer un exercice » (sinon, par le lien seulement) */
  affiche?: boolean;
  documents?: DocumentExercice[];
  nbDepots?: number;
  dernierDepot?: string;
  creeLe?: string;
}

export interface DepotRecu {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  fichier: string;
  taille: number;
  nombre: number | null;
  contenu: string[];
  reference: string;
  le: string;
}

export interface InfosParticipant { nom: string; prenom: string; email: string; telephone: string }
export interface Recu { reference: string; le: string; nombre: number | null; taille: number }

export const TAILLE_MAX_MO = 100;
/** Fichiers donnés aux participants, par exercice */
export const MAX_DOCUMENTS = 20;

export const lienDepot = (id: string) => `${SITE_URL}/e-learning#depot/${id}`;

/** Téléchargement des fichiers de l'exercice : tous (en ZIP s'il y en a plusieurs), ou un seul */
export const lienDocuments = (id: string, document?: string) =>
  `${EXERCICE_FN_URL}?${new URLSearchParams({ sujet: id, ...(document ? { document } : {}) })}`;

/** « lundi 5 janvier 2027 à 23 h 59 » (heure d'Abidjan) */
export const dateLisible = (iso: string) => `${jourLisible(iso)} à ${heureLisible(iso)}`;

export const tailleLisible = (octets: number) => (octets >= 1024 * 1024
  ? `${(octets / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`
  : `${Math.max(1, Math.round(octets / 1024))} Ko`);

/** Message à envoyer aux participants, avec le lien de dépôt */
export function messageDepot(x: ExerciceAdmin): string {
  const fichiers = !!x.documents?.length;
  return [
    'Bonjour,',
    '',
    fichiers ? `Voici votre exercice : ${x.titre}.` : `Vous pouvez déposer votre exercice : ${x.titre}.`,
    x.formation ? `Formation : ${x.formation}.` : '',
    x.dateLimite ? `Date limite : ${dateLisible(x.dateLimite)} (heure d'Abidjan).` : '',
    '',
    ...(fichiers ? [
      "1. Ouvrez ce lien et téléchargez les fichiers de l'exercice :",
      lienDepot(x.id),
      '2. Faites le travail, puis mettez tous vos fichiers dans un dossier à votre nom.',
      '3. Compressez ce dossier en ZIP.',
      '4. Ouvrez de nouveau le lien, écrivez vos coordonnées et envoyez le fichier ZIP.'
    ] : [
      '1. Mettez tous vos fichiers dans un dossier à votre nom.',
      '2. Compressez ce dossier en ZIP.',
      '3. Ouvrez ce lien, écrivez vos coordonnées et envoyez le fichier ZIP :',
      lienDepot(x.id)
    ]),
    '',
    'CICEXF'
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

// ---------------------------------------------------------------------------------------------
// Fonction depotExercice

const erreurHttp = (message: string, status = 0) => Object.assign(new Error(message), { status });

async function lireReponse(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw erreurHttp(data.error || 'Le service ne répond pas pour le moment. Réessayez dans un instant.', res.status);
  return data;
}

const appeler = async (corps: unknown, jeton?: string, delai = 90_000) => {
  let res: Response;
  try {
    res = await fetch(EXERCICE_FN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
      body: JSON.stringify(corps),
      signal: AbortSignal.timeout(delai)
    });
  } catch {
    throw erreurHttp('Connexion internet coupée. Vérifiez votre réseau, puis réessayez.');
  }
  return lireReponse(res);
};

export async function chargerExercice(id: string): Promise<ExercicePublic> {
  const res = await fetch(`${EXERCICE_FN_URL}?${new URLSearchParams({ exercice: id })}`, { signal: AbortSignal.timeout(20_000) });
  return (await lireReponse(res)).exercice;
}

export async function chargerExercices(): Promise<ExercicePublic[]> {
  return (await lireReponse(await fetch(EXERCICE_FN_URL, { signal: AbortSignal.timeout(20_000) }))).exercices;
}

/** Administration : appel authentifié (compte administrateur connecté) */
export async function appelAdminExercices(action: string, donnees: Record<string, unknown> = {}): Promise<any> {
  const { auth } = await import('../firebaseAuth');
  const jeton = await auth.currentUser?.getIdToken();
  if (!jeton) throw new Error('Connexion administrateur requise. Reconnectez-vous, puis réessayez.');
  // « enregistrer » prépare aussi le ZIP des fichiers de l'exercice
  return appeler({ action, ...donnees }, jeton, action === 'enregistrer' ? 300_000 : undefined);
}

// ---------------------------------------------------------------------------------------------
// Envoi du fichier

/** Premier contrôle dans le navigateur : ZIP seulement (extension et début du fichier), taille */
export async function controlerZip(f: File): Promise<string> {
  if (!/\.zip$/i.test(f.name)) return "Seuls les fichiers ZIP (.zip) sont acceptés. Compressez votre dossier en ZIP, puis choisissez-le.";
  if (!f.size) return 'Ce fichier est vide.';
  if (f.size > TAILLE_MAX_MO * 1024 * 1024) return `Votre fichier fait ${tailleLisible(f.size)} : la limite est de ${TAILLE_MAX_MO} Mo.`;
  try {
    const b = new Uint8Array(await f.slice(0, 4).arrayBuffer());
    if (b[0] !== 0x50 || b[1] !== 0x4b) return "Ce fichier n'est pas un vrai fichier ZIP. Compressez votre dossier en ZIP (pas en RAR ni en 7z).";
  } catch {
    return "Ce fichier n'a pas pu être lu. Choisissez-le à nouveau.";
  }
  return '';
}

const attendre = (ms: number) => new Promise<void>(ok => {
  const fini = () => { clearTimeout(t); window.removeEventListener('online', fini); ok(); };
  const t = setTimeout(fini, ms);
  window.addEventListener('online', fini);
});

/** Un envoi vers Storage à partir de l'octet « debut » (null : demande seulement où l'envoi s'est arrêté) */
function envoyerDepuis(url: string, f: File, debut: number | null, progres: (octets: number) => void): Promise<{ status: number; recus: number }> {
  return new Promise(ok => {
    const x = new XMLHttpRequest();
    let garde = 0;
    // Sans nouvelle du réseau pendant 1 minute, l'envoi est repris
    const surveiller = () => { clearTimeout(garde); garde = window.setTimeout(() => x.abort(), 60_000); };
    const fin = (status: number) => {
      clearTimeout(garde);
      const plage = status === 308 ? /-(\d+)$/.exec(x.getResponseHeader('Range') || '') : null;
      ok({ status, recus: plage ? Number(plage[1]) + 1 : 0 });
    };
    x.open('PUT', url);
    x.setRequestHeader('Content-Range', debut === null ? `bytes */${f.size}` : `bytes ${debut}-${f.size - 1}/${f.size}`);
    if (debut !== null) x.upload.onprogress = e => { surveiller(); progres(debut + e.loaded); };
    x.onload = () => fin(x.status);
    x.onerror = x.onabort = () => fin(0);
    surveiller();
    x.send(debut === null ? null : f.slice(debut));
  });
}

/** Envoie tout le fichier ; après une coupure, l'envoi reprend là où il s'était arrêté */
async function envoyerFichier(
  url: string, f: File, progres: (octets: number) => void, coupure: (oui: boolean) => void,
  interrompu = "L'envoi a été interrompu. Cliquez de nouveau sur « Envoyer mon exercice »."
) {
  let debut = 0;
  let echecs = 0;
  let plusLoin = 0;
  for (;;) {
    let r = await envoyerDepuis(url, f, debut, n => { coupure(false); progres(Math.min(n, f.size)); });
    while (r.status !== 200 && r.status !== 201) {
      if (r.status === 308) break;
      if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) throw erreurHttp(interrompu, r.status);
      echecs += 1;
      if (echecs > 12) throw erreurHttp('La connexion internet est trop faible pour finir l\'envoi. Réessayez avec un meilleur réseau.');
      coupure(true);
      await attendre(Math.min(15_000, 1500 * echecs));
      r = await envoyerDepuis(url, f, null, () => {});
    }
    if (r.status !== 308) { coupure(false); progres(f.size); return; }
    debut = r.recus;
    if (debut > plusLoin) { plusLoin = debut; echecs = 0; }
    progres(debut);
  }
}

/** Administration : envoie un fichier destiné aux participants ; « enregistrer » le range ensuite avec l'exercice */
export async function televerserDocument(
  api: (action: string, donnees?: Record<string, unknown>) => Promise<any>, f: File,
  suivi: { progres: (octets: number) => void; coupure: (oui: boolean) => void }
): Promise<string> {
  const { document, envoi } = await api('documentCommencer', { nom: f.name, taille: f.size });
  await envoyerFichier(envoi, f, suivi.progres, suivi.coupure, `L'envoi de « ${f.name} » a été interrompu. Cliquez de nouveau sur « Enregistrer ».`);
  return document;
}

/** Dépose l'exercice : contrôle des informations, envoi du ZIP, vérification et reçu */
export async function deposerExercice(
  exercice: string, infos: InfosParticipant, f: File,
  suivi: { progres: (part: number) => void; coupure: (oui: boolean) => void }
): Promise<Recu> {
  const fichier = { nom: f.name, taille: f.size };
  const { depot, envoi } = await appeler({ action: 'commencer', exercice, infos, fichier });
  await envoyerFichier(envoi, f, n => suivi.progres(n / f.size), suivi.coupure);
  for (let essai = 1; ; essai++) {
    try {
      return await appeler({ action: 'terminer', exercice, depot, infos, fichier });
    } catch (e) {
      // Réponse perdue : la demande peut être répétée sans créer un deuxième dépôt
      const { status } = e as { status?: number };
      if ((status && status < 500) || essai >= 4) throw e;
      suivi.coupure(true);
      await attendre(3000 * essai);
      suivi.coupure(false);
    }
  }
}
