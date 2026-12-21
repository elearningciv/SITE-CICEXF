/**
 * Enregistrement d'un cours en visioconférence, par l'animateur, sur son ordinateur (gratuit).
 *
 * Le navigateur filme l'onglet de la classe (tout ce que voit l'animateur : vidéos, écran partagé)
 * avec le son des participants, auquel s'ajoute le micro de l'animateur. La vidéo est écrite au fur
 * et à mesure dans l'espace de stockage du navigateur (pas en mémoire), puis téléchargée à l'arrêt.
 * Chrome et Edge sur ordinateur ; pas sur téléphone.
 */

export interface Enregistrement {
  debut: number;
  /** Arrête l'enregistrement et télécharge le fichier */
  arreter: () => Promise<void>;
}

export interface FinEnregistrement {
  nomFichier: string;
  taille: number;
  sansSon: boolean;
}

export function enregistrementPossible(): boolean {
  return typeof window !== 'undefined'
    && !!navigator.mediaDevices?.getDisplayMedia
    && typeof MediaRecorder !== 'undefined'
    && !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

const TYPES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm'
];

const PREFIXE_TEMP = 'cicexf-enregistrement-';

/** Fichiers laissés par un enregistrement interrompu (onglet fermé) : effacés au démarrage suivant */
async function nettoyerAnciens(dossier: FileSystemDirectoryHandle) {
  try {
    for await (const [nom] of (dossier as any).entries() as AsyncIterable<[string, FileSystemHandle]>) {
      if (nom.startsWith(PREFIXE_TEMP)) await dossier.removeEntry(nom).catch(() => {});
    }
  } catch { /* liste indisponible */ }
}

export async function demarrerEnregistrement(
  nomBase: string,
  micro: MediaStreamTrack | null,
  surFin: (info: FinEnregistrement) => void
): Promise<Enregistrement> {
  // 1. L'onglet de la classe, avec son son (l'animateur choisit « cet onglet » et coche « partager l'audio »)
  const ecran = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: { ideal: 15, max: 24 }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    preferCurrentTab: true,
    selfBrowserSurface: 'include',
    surfaceSwitching: 'exclude',
    systemAudio: 'include'
  } as any);

  // 2. Son : participants (son de l'onglet) + micro de l'animateur
  const contexte = new AudioContext();
  const sortie = contexte.createMediaStreamDestination();
  const sonOnglet = ecran.getAudioTracks();
  for (const piste of sonOnglet) contexte.createMediaStreamSource(new MediaStream([piste])).connect(sortie);
  if (micro && micro.readyState === 'live') contexte.createMediaStreamSource(new MediaStream([micro])).connect(sortie);

  const flux = new MediaStream([...ecran.getVideoTracks(), ...sortie.stream.getAudioTracks()]);
  const type = TYPES.find(x => MediaRecorder.isTypeSupported(x)) || '';
  const extension = type.startsWith('video/mp4') ? 'mp4' : 'webm';
  const enregistreur = new MediaRecorder(flux, { mimeType: type || undefined, videoBitsPerSecond: 1_000_000, audioBitsPerSecond: 96_000 });

  // 3. Écriture au fur et à mesure dans le stockage du navigateur (sinon, en mémoire)
  const maintenant = new Date();
  const horodatage = `${maintenant.toISOString().slice(0, 10)}-${String(maintenant.getHours()).padStart(2, '0')}h${String(maintenant.getMinutes()).padStart(2, '0')}`;
  const nomFichier = `${nomBase}-${horodatage}.${extension}`;
  let dossier: FileSystemDirectoryHandle | null = null;
  let fichier: FileSystemFileHandle | null = null;
  let ecriture: FileSystemWritableFileStream | null = null;
  try {
    dossier = await navigator.storage.getDirectory();
    await nettoyerAnciens(dossier);
    fichier = await dossier.getFileHandle(`${PREFIXE_TEMP}${Date.now()}.${extension}`, { create: true });
    ecriture = await (fichier as any).createWritable();
  } catch {
    dossier = null; fichier = null; ecriture = null;
  }
  const morceaux: Blob[] = [];
  let taille = 0;
  let file: Promise<unknown> = Promise.resolve();
  enregistreur.ondataavailable = (e) => {
    if (!e.data || !e.data.size) return;
    taille += e.data.size;
    if (ecriture) {
      const w = ecriture;
      file = file.then(() => w.write(e.data)).catch(() => { morceaux.push(e.data); });
    } else {
      morceaux.push(e.data);
    }
  };

  // Fermer l'onglet pendant l'enregistrement perdrait le fichier : le navigateur le demande avant
  const avertir = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', avertir);

  let fini: Promise<void> | null = null;
  const arreter = () => {
    if (fini) return fini;
    fini = (async () => {
      const arrete = new Promise<void>(r => { enregistreur.onstop = () => r(); });
      if (enregistreur.state !== 'inactive') enregistreur.stop();
      await arrete;
      await file;
      ecran.getTracks().forEach(x => x.stop());
      contexte.close().catch(() => {});
      window.removeEventListener('beforeunload', avertir);

      let contenu: Blob;
      if (ecriture && fichier && !morceaux.length) {
        await ecriture.close();
        contenu = await fichier.getFile();
      } else {
        if (ecriture) await ecriture.abort().catch(() => {});
        contenu = new Blob(morceaux, { type: type || 'video/webm' });
      }
      const url = URL.createObjectURL(contenu);
      const a = document.createElement('a');
      a.href = url;
      a.download = nomFichier;
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Le fichier temporaire est effacé une fois le téléchargement lancé
      setTimeout(() => {
        URL.revokeObjectURL(url);
        if (dossier && fichier) dossier.removeEntry(fichier.name).catch(() => {});
      }, 10 * 60 * 1000);
      surFin({ nomFichier, taille, sansSon: !sonOnglet.length });
    })();
    return fini;
  };

  // « Arrêter le partage » dans la barre du navigateur arrête aussi l'enregistrement
  ecran.getVideoTracks()[0]?.addEventListener('ended', () => { arreter(); });
  enregistreur.start(5000);
  return { debut: Date.now(), arreter };
}
