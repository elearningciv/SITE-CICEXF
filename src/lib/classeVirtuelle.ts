import { useEffect, useState } from 'react';
import { SITE_URL, TAB_PATHS } from '../seo';

/**
 * Classe virtuelle : formations en visioconférence sur la plateforme du CICEXF.
 *
 * L'administration programme une classe par formation (séances, administrateur, modérateur,
 * participants) et envoie le lien aux participants (WhatsApp, e-mail, SMS…). Il n'y a pas d'onglet
 * dans le menu : la page ne s'ouvre qu'avec ce lien.
 *
 * La visio a lieu sur Jitsi Meet public (meet.jit.si), gratuit, choisi par le propriétaire le
 * 21/12/2026 : elle s'ouvre dans un nouvel onglet (intégrée au site, elle serait coupée au bout de
 * 5 minutes), avec un écran épuré par les réglages du lien. Le logo de Jitsi ne peut pas être
 * remplacé ; le formateur affiche celui du CICEXF avec un fond d'écran (fondEcranCicexf).
 *
 * Les classes sont gardées par la fonction classeVisio (Firestore classes_visio, illisible depuis le
 * site) : le site lui demande les informations d'une classe et le nom de la salle au moment d'entrer.
 */

export const CLASSE_FN_URL = import.meta.env.VITE_CLASSE_FN_URL
  || 'https://europe-west1-project-a93f5a0f-743d-4552-852.cloudfunctions.net/classeVisio';

export interface SeanceVisio {
  /** Début et fin, en ISO (heure d'Abidjan = GMT) */
  debut: string;
  fin: string;
}

export interface ParticipantInvite {
  nom: string;
  telephone: string;
  email: string;
}

/** Ce que voient les participants */
export interface ClassePublique {
  id: string;
  formation: string;
  titre: string;
  administrateur: string;
  moderateur: string;
  consignes: string;
  seances: SeanceVisio[];
}

/** Ce que voit l'administration */
export interface ClasseAdmin extends ClassePublique {
  formationId?: string;
  participants: ParticipantInvite[];
  cleAnimateur: string;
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

export function seancesTriees(c: { seances?: SeanceVisio[] }): SeanceVisio[] {
  return [...(c.seances || [])].filter(s => s && s.debut && s.fin).sort((a, b) => t(a.debut) - t(b.debut));
}

/** Séance en cours, sinon la prochaine, sinon la dernière */
export function seanceDuMoment(c: { seances?: SeanceVisio[] }, maintenant = Date.now()): SeanceVisio | null {
  const liste = seancesTriees(c);
  return liste.find(s => maintenant < t(s.fin) + PROLONGATION_MIN * MIN) || liste[liste.length - 1] || null;
}

export function etatSeance(s: SeanceVisio, maintenant = Date.now()): EtatClasse {
  if (maintenant >= t(s.fin) + PROLONGATION_MIN * MIN) return 'terminee';
  if (maintenant >= t(s.debut)) return 'en-cours';
  if (maintenant >= t(s.debut) - OUVERTURE_AVANT_MIN * MIN) return 'ouverte';
  return 'a-venir';
}

export function etatClasse(c: { seances?: SeanceVisio[] }, maintenant = Date.now()): EtatClasse {
  const s = seanceDuMoment(c, maintenant);
  return s ? etatSeance(s, maintenant) : 'terminee';
}

export const salleOuverte = (c: { seances?: SeanceVisio[] }, maintenant = Date.now()) =>
  ['en-cours', 'ouverte'].includes(etatClasse(c, maintenant));

export const titreClasse = (c: { titre?: string; formation: string }) => (c.titre || '').trim() || c.formation;

// ---------------------------------------------------------------------------------------------
// Dates (toujours à l'heure d'Abidjan)

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, ...o });
const fmtJour = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtJourCourt = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const fmtHeure = fmt({ hour: '2-digit', minute: '2-digit' });

export const heureLisible = (iso: string) => fmtHeure.format(new Date(iso)).replace(/^0/, '').replace(':', ' h ');
export const jourLisible = (iso: string) => fmtJour.format(new Date(iso));
export const jourCourt = (iso: string) => fmtJourCourt.format(new Date(iso));
/** « jeudi 8 janvier 2027, de 9 h 00 à 12 h 00 » */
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

/** Rafraîchit l'affichage (salle qui ouvre, séance qui commence) */
export function useMaintenant(intervalle = 30000): number {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setMaintenant(Date.now()), intervalle); return () => clearInterval(id); }, [intervalle]);
  return maintenant;
}

// ---------------------------------------------------------------------------------------------
// Liens et invitations

export const lienClasse = (id: string) => `${SITE_URL}${TAB_PATHS.classe}?classe=${encodeURIComponent(id)}`;
export const lienAnimateur = (c: { id: string; cleAnimateur: string }) =>
  `${lienClasse(c.id)}&animateur=${encodeURIComponent(c.cleAnimateur)}`;

/** Boutons gardés dans Jitsi (le reste est masqué : invitations, réactions, GIF, tableau blanc, vidéo YouTube…) */
const BOUTONS = ['microphone', 'camera', 'chat', 'raisehand', 'participants-pane', 'tileview', 'select-background',
  'toggle-camera', 'fullscreen', 'settings', 'hangup'];
const BOUTONS_ANIMATEUR = ['microphone', 'camera', 'desktop', 'chat', 'raisehand', 'participants-pane', 'tileview', 'select-background',
  'recording', 'security', 'mute-everyone', 'mute-video-everyone', 'toggle-camera', 'fullscreen', 'settings', 'hangup'];

/**
 * Lien de la salle sur meet.jit.si, avec le nom du participant et le titre de la classe déjà remplis
 * et un écran épuré (réglages acceptés par meet.jit.si dans l'adresse).
 */
export function lienJitsi(salle: string, nom: string, titre: string, animateur: boolean, camera = true): string {
  const sujet = `CICEXF · ${titre}`.slice(0, 120);
  const reglages: Record<string, unknown> = {
    'config.subject': sujet,
    'config.localSubject': sujet,
    'config.toolbarButtons': animateur ? BOUTONS_ANIMATEUR : BOUTONS,
    // Pas d'écran d'avant-réunion : le nom est déjà saisi sur le site
    'config.prejoinConfig.enabled': false,
    'config.disableInviteFunctions': true,
    'config.disableDeepLinking': true,
    'config.deeplinking.disabled': true,
    'config.readOnlyName': true,
    'config.disableProfile': true,
    'config.disableReactions': true,
    'config.disablePolls': true,
    'config.giphy.enabled': false,
    'config.whiteboard.enabled': false,
    'config.disableShortcuts': true,
    'config.gravatar.disabled': true,
    'config.startWithAudioMuted': !animateur,
    'config.startWithVideoMuted': !camera,
    'interfaceConfig.SHOW_CHROME_EXTENSION_BANNER': false,
    'interfaceConfig.DISABLE_JOIN_LEAVE_NOTIFICATIONS': true,
    'interfaceConfig.DEFAULT_BACKGROUND': '#002447',
    'interfaceConfig.PROVIDER_NAME': 'CICEXF',
    'userInfo.displayName': nom
  };
  const hash = Object.entries(reglages).map(([k, v]) => `${k}=${encodeURIComponent(JSON.stringify(v))}`).join('&');
  return `https://meet.jit.si/${encodeURIComponent(salle)}#${hash}`;
}

/**
 * Fond d'écran CICEXF (1920 × 1080) pour le formateur : logo et titre de la formation. Mis comme
 * arrière-plan dans Jitsi, il montre le logo du CICEXF à tous les participants et dans l'enregistrement.
 */
export async function fondEcranCicexf(titre: string): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = 1920; c.height = 1080;
  const g = c.getContext('2d')!;
  const fond = g.createLinearGradient(0, 0, 1920, 1080);
  fond.addColorStop(0, '#f8fafc'); fond.addColorStop(1, '#e2e8f0');
  g.fillStyle = fond; g.fillRect(0, 0, 1920, 1080);
  const logo = new Image();
  logo.src = '/logo-cicexf.png';
  await logo.decode();
  // Logo et titre dans la partie centrale, visible aussi quand l'image est recadrée en 4:3
  const l = 400; const h = Math.round(logo.naturalHeight * l / logo.naturalWidth);
  g.fillStyle = '#ffffff';
  g.beginPath(); (g as any).roundRect ? (g as any).roundRect(270, 50, l + 60, h + 50, 28) : g.rect(270, 50, l + 60, h + 50); g.fill();
  g.drawImage(logo, 300, 75, l, h);
  g.fillStyle = '#002447'; g.fillRect(0, 960, 1920, 120);
  g.fillStyle = '#8A2E1C'; g.fillRect(0, 952, 1920, 8);
  g.fillStyle = '#ffffff'; g.font = 'bold 44px Montserrat, Arial, sans-serif'; g.textBaseline = 'middle';
  let t = titre.trim();
  while (t.length > 4 && g.measureText(t).width > 1380) t = t.slice(0, -2).trim() + '…';
  g.fillText(t, 290, 1020);
  return new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('Image impossible'))), 'image/jpeg', 0.92));
}

/** Message d'invitation (WhatsApp, e-mail, SMS…) */
export function invitation(c: ClassePublique, nom = ''): string {
  const seances = seancesTriees(c).filter(s => etatSeance(s) !== 'terminee');
  const liste = (seances.length ? seances : seancesTriees(c)).map(s => `- ${seanceLisible(s)}`).join('\n');
  return [
    `Bonjour${nom ? ` ${nom}` : ''},`,
    '',
    `Vous êtes invité(e) à la classe virtuelle du CICEXF : ${titreClasse(c)}.`,
    c.titre && c.titre.trim() !== c.formation ? `Formation : ${c.formation}.` : '',
    c.moderateur ? `Formateur : ${c.moderateur}.` : '',
    '',
    `Séances, à l'${MENTION_FUSEAU} :`,
    liste,
    '',
    'Pour participer, ouvrez ce lien depuis un ordinateur ou un téléphone :',
    lienClasse(c.id),
    '',
    `La salle ouvre ${OUVERTURE_AVANT_MIN} minutes avant chaque séance. Aucun compte à créer.`,
    '',
    'CICEXF'
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

export function invitationAnimateur(c: ClasseAdmin, role: string): string {
  const s = seanceDuMoment(c);
  return [
    `Bonjour, vous êtes ${role} de la classe virtuelle CICEXF : ${titreClasse(c)}.`,
    s ? `Prochaine séance : ${seanceLisible(s)}, ${MENTION_FUSEAU}.` : '',
    '',
    'Votre lien d\'animateur (ne le partagez pas avec les participants) :',
    lienAnimateur(c)
  ].filter(Boolean).join('\n');
}

export const sujetInvitation = (c: ClassePublique) => `Invitation : classe virtuelle CICEXF – ${titreClasse(c)}`;

/** Numéro pour WhatsApp : chiffres seulement, indicatif de la Côte d'Ivoire ajouté aux numéros à 10 chiffres commençant par 0 */
export function numeroWhatsApp(telephone: string): string {
  let n = telephone.replace(/[^\d+]/g, '');
  if (n.startsWith('+')) return n.slice(1).replace(/\D/g, '');
  if (n.startsWith('00')) return n.slice(2);
  if (/^0\d{9}$/.test(n)) return `225${n}`;
  return n.replace(/\D/g, '');
}

export const lienWhatsApp = (texte: string, telephone = '') =>
  `https://wa.me/${telephone ? numeroWhatsApp(telephone) : ''}?text=${encodeURIComponent(texte)}`;

export const lienEmail = (destinataires: string[], sujet: string, corps: string, copieCachee = true) => {
  const q = [`subject=${encodeURIComponent(sujet)}`, `body=${encodeURIComponent(corps)}`];
  if (copieCachee && destinataires.length) q.unshift(`bcc=${destinataires.map(encodeURIComponent).join(',')}`);
  return `mailto:${copieCachee ? '' : destinataires.map(encodeURIComponent).join(',')}?${q.join('&')}`;
};

export const lienSms = (texte: string, telephones: string[] = []) => {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const numeros = telephones.map(t => t.replace(/[^\d+]/g, '')).filter(Boolean);
  return `sms:${numeros.join(',')}${ios ? '&' : '?'}body=${encodeURIComponent(texte)}`;
};

/** Lien « Ajouter à mon agenda Google » pour une séance */
export function lienAgenda(c: ClassePublique, s: SeanceVisio): string {
  const g = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Classe virtuelle CICEXF : ${titreClasse(c)}`,
    dates: `${g(s.debut)}/${g(s.fin)}`,
    details: `Rejoindre la classe : ${lienClasse(c.id)}`,
    location: lienClasse(c.id)
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/**
 * Liste de participants collée dans l'administration : une personne par ligne
 * (« Nom ; téléphone ; e-mail », dans n'importe quel ordre, séparés par ; , ou tabulation).
 */
export function lireParticipants(texte: string): ParticipantInvite[] {
  return texte.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(ligne => {
    const morceaux = ligne.split(/[;\t,|]+/).map(x => x.trim()).filter(Boolean);
    let nom = ''; let telephone = ''; let email = '';
    for (const m of morceaux) {
      if (!email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) email = m.toLowerCase();
      else if (!telephone && /^[+()\d][\d\s().-]{6,}$/.test(m)) telephone = m;
      else nom = nom ? `${nom} ${m}` : m;
    }
    return { nom, telephone, email };
  });
}

export const ecrireParticipants = (liste: ParticipantInvite[]) =>
  liste.map(p => [p.nom, p.telephone, p.email].filter(Boolean).join(' ; ')).join('\n');

// ---------------------------------------------------------------------------------------------
// Fonction classeVisio

async function lireReponse(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'La classe virtuelle ne répond pas pour le moment.'), { status: res.status, data });
  return data;
}

/** Informations d'une classe pour sa page (et vérification du lien animateur) */
export async function chargerClasse(id: string, cleAnimateur?: string | null):
  Promise<{ classe: ClassePublique; animateur: boolean; maintenant: number }> {
  const q = new URLSearchParams({ classe: id });
  if (cleAnimateur) q.set('animateur', cleAnimateur);
  return lireReponse(await fetch(`${CLASSE_FN_URL}?${q}`, { signal: AbortSignal.timeout(20000) }));
}

/** Nom de la salle Jitsi (donné pendant les séances, ou à tout moment aux animateurs) ; l'entrée est notée */
export async function entrerDansLaSalle(id: string, nom: string, cleAnimateur?: string | null):
  Promise<{ salle: string; animateur: boolean; finAcces: number }> {
  return lireReponse(await fetch(CLASSE_FN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'entrer', classe: id, nom, animateur: cleAnimateur || undefined }),
    signal: AbortSignal.timeout(30000)
  }));
}

/** Administration : appel authentifié (compte administrateur connecté) */
export async function appelAdmin<T = any>(action: string, donnees: Record<string, unknown> = {}): Promise<T> {
  const { auth } = await import('../firebaseAuth');
  const jeton = await auth.currentUser?.getIdToken();
  if (!jeton) throw new Error('Connexion administrateur requise. Reconnectez-vous, puis réessayez.');
  return lireReponse(await fetch(CLASSE_FN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
    body: JSON.stringify({ action, ...donnees }),
    signal: AbortSignal.timeout(30000)
  }));
}
