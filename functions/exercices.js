// E-learning : dépôt des exercices des participants aux formations (un fichier ZIP par envoi).
//
// - L'administration crée chaque exercice à rendre (titre, formation, consignes, date limite) et envoie
//   son lien : /e-learning#depot/<exercice>. Les exercices et les dépôts sont dans Firestore (exercices,
//   exercices/<id>/depots), sans règle d'accès pour le site : seule cette fonction les lit et les écrit.
// - Dépôt, sans compte : 1. « commencer » contrôle les informations et donne une adresse d'envoi qui ne sert
//   que pour ce fichier (envoi repris après une coupure) ; 2. le navigateur envoie le ZIP directement dans
//   Storage (exercices/attente/…) ; 3. « terminer » vérifie que c'est un vrai ZIP, lisible et sans mot de
//   passe, le range (exercices/depots/…) et enregistre le dépôt.
// - Fichiers donnés aux participants pour faire l'exercice : l'administration les envoie de la même façon
//   (exercices/attente/sujets/…), puis « enregistrer » les range (exercices/sujets/<exercice>/…). À partir de
//   deux fichiers, un ZIP qui les contient tous est préparé une fois pour toutes. Les participants les
//   téléchargent par ?sujet=<exercice>[&document=<id>], qui renvoie vers Storage (reprise après une coupure).
// - Téléchargement par l'administration : un dépôt, ou tous ceux d'un exercice en un seul ZIP avec la liste
//   des participants, par un ticket valable 5 minutes et une seule fois.
const { onRequest } = require('firebase-functions/v2/https');
const { logger } = require('firebase-functions');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
const { getAuth } = require('firebase-admin/auth');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');

const DATABASE_ID = 'ai-studio-cicexfcabinetint-be0c0f21-7527-4112-ae7f-82c61d321a9c';
const BUCKET = 'project-a93f5a0f-743d-4552-852.firebasestorage.app';
const SELF_URL = 'https://europe-west1-project-a93f5a0f-743d-4552-852.cloudfunctions.net/depotExercice';
const ADMINS = ['elearningciv@gmail.com', 'cabinetcicexf@gmail.com'];
const ALLOWED_ORIGINS = ['https://cicexf.com', 'https://www.cicexf.com', 'https://cicexf.gestionsaas.org', 'http://localhost:3000', 'http://localhost:5173'];
const COLLECTION = 'exercices';
const TICKETS = 'exercices_tickets';

const Mo = 1024 * 1024;
const TAILLE_MAX = 100 * Mo;
const MAX_DEPOTS = 2000;
const EX_ID_RE = /^[a-z0-9-]{3,80}$/;
const DEPOT_ID_RE = /^[a-z0-9]{24}$/;
/** Fichiers donnés aux participants : nombre par exercice (100 Mo au plus en tout) */
const MAX_DOCUMENTS = 20;
/** Contrôle du parcours en ligne : le fichier est vérifié puis aussitôt effacé, rien n'est enregistré */
const ESSAI = 'essai';

if (!getApps().length) initializeApp();
const db = getFirestore(DATABASE_ID);
const bucket = () => getStorage().bucket(BUCKET);

const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const auHasard = (n) => Array.from(crypto.randomBytes(n), (x) => ALPHA[x % ALPHA.length]).join('');
const slug = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const ligne = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max).trim();
const texteLong = (v, max) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim().slice(0, max);

const attente = (exId, depotId) => `exercices/attente/${exId}/${depotId}.zip`;
const range = (exId, depotId) => `exercices/depots/${exId}/${depotId}.zip`;
const sujetAttente = (docId) => `exercices/attente/sujets/${docId}`;
const sujet = (exId, docId) => `exercices/sujets/${exId}/${docId}`;

// ---------------------------------------------------------------------------------------------
// Limites par adresse IP (une salle de formation entière peut partager la même)

const passages = new Map();
function tropDEnvois(ip, taille) {
  const maintenant = Date.now();
  if (passages.size > 5000) passages.clear();
  const recents = (passages.get(ip) || []).filter((x) => maintenant - x.le < 3600 * 1000);
  recents.push({ le: maintenant, taille });
  passages.set(ip, recents);
  return recents.length > 200 || recents.reduce((n, x) => n + x.taille, 0) > 6 * 1024 * Mo;
}

// ---------------------------------------------------------------------------------------------
// Page des participants

const depasse = (x) => !!x.dateLimite && Date.parse(x.dateLimite) < Date.now();
const estOuvert = (x) => x.ouvert !== false && !depasse(x);

const poids = (documents) => documents.reduce((n, d) => n + d.taille, 0);
const infoPublique = (x) => ({
  id: x.id, titre: x.titre, formation: x.formation || '', consignes: x.consignes || '', dateLimite: x.dateLimite || '',
  ouvert: estOuvert(x), depasse: depasse(x),
  documents: (x.documents || []).map(({ id, nom, taille }) => ({ id, nom, taille })),
  tailleDocuments: x.archive ? x.archive.taille : poids(x.documents || [])
});

async function lireExercice(id) {
  if (typeof id !== 'string' || !EX_ID_RE.test(id)) return null;
  const ref = db.collection(COLLECTION).doc(id);
  const snap = await ref.get();
  return snap.exists ? { ref, x: { id: snap.id, ...snap.data() } } : null;
}

let listeEnMemoire = null;
async function exercicesAffiches() {
  if (!listeEnMemoire || Date.now() - listeEnMemoire.le > 60 * 1000) {
    const snap = await db.collection(COLLECTION).where('affiche', '==', true).get();
    listeEnMemoire = { le: Date.now(), exercices: snap.docs.map((d) => ({ id: d.id, ...d.data() })) };
  }
  return listeEnMemoire.exercices.filter(estOuvert)
    .sort((a, b) => String(b.creeLe || '').localeCompare(String(a.creeLe || '')))
    .map(infoPublique);
}

async function info(req, res) {
  res.set('Cache-Control', 'no-store');
  if (req.query.exercice === undefined) return res.json({ exercices: await exercicesAffiches(), tailleMax: TAILLE_MAX });
  const trouve = await lireExercice(req.query.exercice);
  if (!trouve) return res.status(404).json({ error: "Cet exercice n'existe pas ou n'est plus proposé." });
  return res.json({ exercice: infoPublique(trouve.x), tailleMax: TAILLE_MAX });
}

/** Nom, prénom, e-mail et téléphone, contrôlés ; ou le message d'erreur */
function lireInfos(v) {
  const infos = {
    nom: ligne(v && v.nom, 80), prenom: ligne(v && v.prenom, 100),
    email: ligne(v && v.email, 150).toLowerCase(), telephone: ligne(v && v.telephone, 40)
  };
  if (infos.nom.length < 2 || infos.prenom.length < 2) return 'Indiquez votre nom et votre prénom.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(infos.email)) return 'Indiquez une adresse e-mail valide.';
  if (!/^[+\d][\d\s().-]*$/.test(infos.telephone) || infos.telephone.replace(/\D/g, '').length < 8) return 'Indiquez un numéro de téléphone valide.';
  return infos;
}

const lireFichier = (f) => ({ nom: ligne(f && f.nom, 200), taille: Number(f && f.taille) || 0 });

/** Adresse d'envoi qui ne sert que pour un fichier de cette taille ; l'envoi reprend après une coupure */
async function adresseEnvoi(req, chemin, taille, contentType) {
  const origin = req.get('origin');
  const [envoi] = await bucket().file(chemin).createResumableUpload({
    origin: origin && ALLOWED_ORIGINS.includes(origin) ? origin : undefined,
    metadata: { contentType, contentLength: taille },
    preconditionOpts: { ifGenerationMatch: 0 }
  });
  nettoyerAttente();
  return envoi;
}

async function commencer(corps, req, res, ip) {
  const essai = corps.exercice === ESSAI;
  const infos = lireInfos(corps.infos);
  if (typeof infos === 'string') return res.status(400).json({ error: infos });
  const fichier = lireFichier(corps.fichier);
  if (!/\.zip$/i.test(fichier.nom)) return res.status(400).json({ error: 'Seuls les fichiers ZIP (.zip) sont acceptés.' });
  if (fichier.taille < 1) return res.status(400).json({ error: 'Ce fichier est vide.' });
  const max = essai ? Mo : TAILLE_MAX;
  if (fichier.taille > max) return res.status(400).json({ error: `Votre fichier dépasse ${max / Mo} Mo. Réduisez-le, puis réessayez.` });
  if (tropDEnvois(ip, fichier.taille)) return res.status(429).json({ error: 'Trop d\'envois depuis cette connexion. Réessayez dans une heure.' });
  if (!essai) {
    const trouve = await lireExercice(corps.exercice);
    if (!trouve) return res.status(404).json({ error: "Cet exercice n'existe pas ou n'est plus proposé." });
    if (!estOuvert(trouve.x)) return res.status(403).json({ error: depasse(trouve.x) ? 'La date limite de dépôt est passée.' : 'Les dépôts sont fermés pour cet exercice.' });
    if ((trouve.x.nbDepots || 0) >= MAX_DEPOTS) return res.status(403).json({ error: 'Cet exercice ne reçoit plus de dépôts. Contactez le CICEXF.' });
  }
  const depot = auHasard(24);
  return res.json({ depot, envoi: await adresseEnvoi(req, attente(corps.exercice, depot), fichier.taille, 'application/zip') });
}

/** Envois jamais terminés, effacés après 2 jours (au plus un passage par heure) */
let dernierNettoyage = 0;
async function nettoyerAttente() {
  if (Date.now() - dernierNettoyage < 3600 * 1000) return;
  dernierNettoyage = Date.now();
  try {
    const [files] = await bucket().getFiles({ prefix: 'exercices/attente/', maxResults: 1000 });
    const limite = Date.now() - 48 * 3600 * 1000;
    await Promise.all(files.filter((f) => new Date(f.metadata.timeCreated).getTime() < limite).map((f) => f.delete().catch(() => {})));
  } catch (err) {
    logger.warn('Exercices : nettoyage des envois inachevés', { error: err.message });
  }
}

const SIG_FICHIER = 0x04034b50;
const SIG_CATALOGUE = 0x02014b50;
const FIN_ZIP = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
const PAS_UN_ZIP = "Ce fichier n'est pas un vrai fichier ZIP. Compressez votre dossier en ZIP (pas en RAR ni en 7z), puis renvoyez-le.";

/** Contrôle le ZIP sans le décompresser : signature, archive complète, fichiers présents, pas de mot de passe */
async function analyserZip(file, taille) {
  const lire = async (start, end) => (await file.download({ start, end }))[0];
  if (taille < 22) return { erreur: PAS_UN_ZIP };
  const signature = (await lire(0, 3)).readUInt32LE(0);
  if (signature === FIN_ZIP.readUInt32LE(0)) return { erreur: 'Votre fichier ZIP est vide. Ajoutez-y vos fichiers, puis renvoyez-le.' };
  if (signature !== SIG_FICHIER) return { erreur: PAS_UN_ZIP };
  const fin = await lire(Math.max(0, taille - 65557), taille - 1);
  const i = fin.lastIndexOf(FIN_ZIP);
  if (i < 0 || i + 22 > fin.length) return { erreur: 'Votre fichier ZIP est incomplet ou abîmé. Recréez-le, puis renvoyez-le.' };
  const nombre = fin.readUInt16LE(i + 10);
  const longueur = fin.readUInt32LE(i + 12);
  const position = fin.readUInt32LE(i + 16);
  // Très grandes archives (ZIP64) : acceptées sans la liste de leurs fichiers
  if (nombre === 0xffff || longueur === 0xffffffff || position === 0xffffffff || longueur > 8 * Mo) return { nombre: null, noms: [] };
  if (!longueur) return { erreur: 'Votre fichier ZIP est vide. Ajoutez-y vos fichiers, puis renvoyez-le.' };
  if (position + longueur > taille) return { erreur: 'Votre fichier ZIP est incomplet ou abîmé. Recréez-le, puis renvoyez-le.' };
  const catalogue = await lire(position, position + longueur - 1);
  const noms = [];
  let motDePasse = false;
  for (let p = 0; p + 46 <= catalogue.length && catalogue.readUInt32LE(p) === SIG_CATALOGUE;) {
    const options = catalogue.readUInt16LE(p + 8);
    const n = catalogue.readUInt16LE(p + 28);
    const octets = catalogue.subarray(p + 46, p + 46 + n);
    let nom = octets.toString('utf8');
    if (nom.includes('\ufffd')) nom = octets.toString('latin1');
    p += 46 + n + catalogue.readUInt16LE(p + 30) + catalogue.readUInt16LE(p + 32);
    if (/[\\/]$/.test(nom) || /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/.test(nom)) continue;
    if (options & 1) motDePasse = true;
    noms.push(nom.replace(/[\u0000-\u001f]/g, ' ').slice(0, 160));
  }
  if (motDePasse) return { erreur: 'Votre fichier ZIP est protégé par un mot de passe. Recréez-le sans mot de passe, puis renvoyez-le.' };
  if (!noms.length) return { erreur: 'Votre fichier ZIP ne contient aucun fichier. Ajoutez-y vos fichiers, puis renvoyez-le.' };
  return { nombre: noms.length, noms: noms.slice(0, 60) };
}

const DEJA_EXISTANT = 6;

async function terminer(corps, res) {
  const essai = corps.exercice === ESSAI;
  const depotId = String(corps.depot || '');
  if (!DEPOT_ID_RE.test(depotId)) return res.status(400).json({ error: 'Requête invalide.' });
  const infos = lireInfos(corps.infos);
  if (typeof infos === 'string') return res.status(400).json({ error: infos });
  // L'exercice a été contrôlé au début de l'envoi : un envoi commencé avant la date limite est accepté
  const trouve = essai ? null : await lireExercice(corps.exercice);
  if (!essai && !trouve) return res.status(404).json({ error: "Cet exercice n'existe pas ou n'est plus proposé." });
  const ref = essai ? null : trouve.ref.collection('depots').doc(depotId);
  const recu = (d) => ({ ok: true, reference: d.reference, le: d.le, nombre: d.nombre, taille: d.taille });
  if (ref) {
    // Réponse perdue (coupure réseau) : le dépôt est déjà enregistré
    const deja = await ref.get();
    if (deja.exists) return res.json(recu(deja.data()));
  }

  const file = bucket().file(attente(corps.exercice, depotId));
  const [existe] = await file.exists();
  if (!existe) {
    const entretemps = ref ? await ref.get() : null;
    if (entretemps && entretemps.exists) return res.json(recu(entretemps.data()));
    return res.status(409).json({ error: "Votre fichier n'est pas arrivé en entier. Réessayez." });
  }
  const [meta] = await file.getMetadata();
  const taille = Number(meta.size) || 0;
  const zip = taille > (essai ? Mo : TAILLE_MAX) ? { erreur: `Votre fichier dépasse ${TAILLE_MAX / Mo} Mo. Réduisez-le, puis réessayez.` } : await analyserZip(file, taille);
  if (zip.erreur) {
    await file.delete().catch(() => {});
    return res.status(400).json({ error: zip.erreur });
  }
  const donnees = {
    ...infos, fichier: lireFichier(corps.fichier).nom || 'exercice.zip', taille, nombre: zip.nombre, contenu: zip.noms,
    reference: `EX-${auHasard(6).toUpperCase()}`, le: new Date().toISOString()
  };
  if (essai) {
    await file.delete().catch(() => {});
    return res.json({ ...recu(donnees), essai: true, contenu: zip.noms });
  }
  await file.copy(bucket().file(range(corps.exercice, depotId)));
  try {
    const lot = db.batch();
    lot.create(ref, donnees);
    lot.update(trouve.ref, { nbDepots: FieldValue.increment(1), dernierDepot: donnees.le });
    await lot.commit();
  } catch (err) {
    // Deux demandes en même temps pour le même envoi : la première a enregistré le dépôt
    if (err.code !== DEJA_EXISTANT) {
      await bucket().file(range(corps.exercice, depotId)).delete().catch(() => {});
      throw err;
    }
    const deja = await ref.get();
    return res.json(recu(deja.data()));
  }
  await file.delete().catch(() => {});
  return res.json(recu(donnees));
}

// ---------------------------------------------------------------------------------------------
// Fichiers donnés aux participants pour faire l'exercice

const TYPES = {
  zip: 'application/zip', pdf: 'application/pdf', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  csv: 'text/csv', txt: 'text/plain', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', mp4: 'video/mp4'
};
const DEJA_COMPRESSE = /\.(zip|rar|7z|gz|docx|xlsx|xlsm|pptx|odt|ods|odp|pdf|jpe?g|png|gif|webp|heic|mp[34]|m4a|mov|avi|webm)$/i;
const extension = (nom) => (/\.[A-Za-z0-9]{1,8}$/.exec(nom) || [''])[0];

function nomDocument(s) {
  const propre = nomFichier(String(s || '').normalize('NFC'), 400);
  const ext = extension(propre);
  return `${propre.slice(0, propre.length - ext.length).slice(0, 110).trim() || 'fichier'}${ext}`;
}
/** « rapport.docx » déjà pris : « rapport (2).docx » */
function nomLibre(nom, documents) {
  const pris = new Set(documents.map((d) => d.nom.toLowerCase()));
  const ext = extension(nom);
  let libre = nom;
  for (let n = 2; pris.has(libre.toLowerCase()); n += 1) libre = `${nom.slice(0, nom.length - ext.length)} (${n})${ext}`;
  return libre;
}

/** Nom et type donnés au navigateur au téléchargement, et jeton du lien Storage (le fichier effacé, le lien ne marche plus) */
const telechargeable = (nom, jeton) => ({
  contentType: TYPES[extension(nom).slice(1).toLowerCase()] || 'application/octet-stream',
  contentDisposition: `attachment; filename="${ascii(nom.slice(0, nom.length - extension(nom).length))}${extension(nom)}"; filename*=UTF-8''${encodeURIComponent(nom).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
  metadata: { firebaseStorageDownloadTokens: jeton }
});
const nomArchive = (titre) => `${nomFichier(titre, 110)}.zip`;
const effacerChemins = (chemins) => Promise.all(chemins.map((c) => bucket().file(c).delete({ ignoreNotFound: true }).catch((err) => logger.warn('Exercices : fichier non effacé', { error: err.message }))));

/** Un seul ZIP avec tous les fichiers de l'exercice, gardé dans Storage */
async function creerArchive(exId, titre, documents) {
  const { ZipArchive } = require('archiver');
  const id = auHasard(24);
  const jeton = crypto.randomUUID();
  const archive = new ZipArchive({ zlib: { level: 6 } });
  const ecrit = pipeline(archive, bucket().file(sujet(exId, id)).createWriteStream({ resumable: false, metadata: telechargeable(nomArchive(titre), jeton) }));
  ecrit.catch(() => {});
  for (const d of documents) {
    const fait = new Promise((ok) => archive.once('entry', ok));
    const flux = bucket().file(sujet(exId, d.id)).createReadStream();
    flux.on('error', (err) => archive.destroy(err));
    archive.append(flux, { name: d.nom, store: DEJA_COMPRESSE.test(d.nom) });
    await Promise.race([fait, ecrit]);
  }
  await Promise.race([archive.finalize(), ecrit]);
  await ecrit;
  return { id, jeton, taille: archive.pointer() };
}

/**
 * Fichiers à ajouter ({ id, nom } déjà envoyés) et à retirer (identifiants) : les range et prépare le ZIP, sans
 * toucher à ce que les participants voient. null : rien ne change ; { erreur } : demande refusée.
 */
async function preparerDocuments(exId, titre, actuel, x) {
  const avant = actuel.documents || [];
  const retirer = new Set((Array.isArray(x.retirer) ? x.retirer : []).map(String));
  const documents = avant.filter((d) => !retirer.has(d.id));
  // Réponse perdue puis nouvel essai : un fichier déjà rangé n'est pas ajouté deux fois
  const arrivees = (Array.isArray(x.ajouter) ? x.ajouter : []).filter((d) => d && DEPOT_ID_RE.test(String(d.id)) && !avant.some((y) => y.id === d.id));
  if (!arrivees.length && documents.length === avant.length) return null;
  if (documents.length + arrivees.length > MAX_DOCUMENTS) return { erreur: `${MAX_DOCUMENTS} fichiers au maximum. Mettez-les dans un ZIP, puis ajoutez ce ZIP.` };
  const nouveaux = [];
  for (const { id, nom } of arrivees) {
    const file = bucket().file(sujetAttente(id));
    if (!(await file.exists())[0]) return { erreur: `Le fichier « ${nomDocument(nom)} » n'est pas arrivé en entier. Retirez-le, puis ajoutez-le de nouveau.` };
    const [meta] = await file.getMetadata();
    const d = { id, nom: nomLibre(nomDocument(nom), documents), taille: Number(meta.size) || 0, jeton: crypto.randomUUID() };
    nouveaux.push(d);
    documents.push(d);
  }
  if (poids(documents) > TAILLE_MAX) return { erreur: `Vos fichiers dépassent ${TAILLE_MAX / Mo} Mo en tout. Retirez-en ou réduisez-les.` };

  const crees = nouveaux.map((d) => sujet(exId, d.id));
  try {
    await Promise.all(nouveaux.map((d) => bucket().file(sujetAttente(d.id)).copy(bucket().file(sujet(exId, d.id)), telechargeable(d.nom, d.jeton))));
    const archive = documents.length > 1 ? await creerArchive(exId, titre, documents) : null;
    if (archive) crees.push(sujet(exId, archive.id));
    return {
      documents, archive, crees,
      // À effacer une fois l'exercice enregistré
      perimes: [
        ...avant.filter((d) => retirer.has(d.id)).map((d) => sujet(exId, d.id)),
        ...(actuel.archive ? [sujet(exId, actuel.archive.id)] : []),
        ...nouveaux.map((d) => sujetAttente(d.id))
      ]
    };
  } catch (err) {
    await effacerChemins(crees);
    throw err;
  }
}

/** Téléchargement par les participants : tous les fichiers (en ZIP s'il y en a plusieurs), ou un seul */
async function telechargerSujet(req, res) {
  res.set('Cache-Control', 'no-store');
  const trouve = await lireExercice(req.query.sujet);
  if (!trouve) return pageTexte(res, 404, "Cet exercice n'existe pas ou n'est plus proposé.");
  const documents = trouve.x.documents || [];
  const cible = req.query.document === undefined ? trouve.x.archive || documents[0] : documents.find((d) => d.id === req.query.document);
  if (!cible) return pageTexte(res, 404, `Ce fichier a été remplacé ou retiré. <a href="https://www.cicexf.com/e-learning#depot/${trouve.x.id}">Rouvrir la page de l'exercice</a>`);
  return res.redirect(302, `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(sujet(trouve.x.id, cible.id))}?alt=media&token=${cible.jeton}`);
}

// ---------------------------------------------------------------------------------------------
// Administration

async function adminConnecte(req) {
  const m = /^Bearer\s+(.+)$/.exec(req.get('authorization') || '');
  if (!m) return null;
  try {
    const t = await getAuth().verifyIdToken(m[1]);
    return t.email_verified && ADMINS.includes(t.email) ? t.email : null;
  } catch {
    return null;
  }
}

async function effacerFichiers(prefix) {
  const [files] = await bucket().getFiles({ prefix });
  await Promise.all(files.map((f) => f.delete({ ignoreNotFound: true })));
}

async function admin(corps, req, res) {
  const email = await adminConnecte(req);
  if (!email) return res.status(401).json({ error: 'Connexion administrateur requise. Reconnectez-vous, puis réessayez.' });
  res.set('Cache-Control', 'no-store');
  const action = corps.action;

  if (action === 'liste') {
    const snap = await db.collection(COLLECTION).get();
    return res.json({ exercices: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  }

  if (action === 'enregistrer') {
    const x = corps.exercice || {};
    const titre = ligne(x.titre, 200);
    if (titre.length < 3) return res.status(400).json({ error: "Écrivez le titre de l'exercice." });
    const limite = x.dateLimite ? Date.parse(x.dateLimite) : NaN;
    if (x.dateLimite && Number.isNaN(limite)) return res.status(400).json({ error: "La date limite n'est pas valide." });
    const donnees = {
      titre, formation: ligne(x.formation, 200), consignes: texteLong(x.consignes, 5000),
      dateLimite: x.dateLimite ? new Date(limite).toISOString() : '', ouvert: x.ouvert !== false, affiche: x.affiche !== false,
      majLe: new Date().toISOString(), majPar: email
    };
    let { id } = x;
    if (!id) {
      const complet = slug(titre);
      // Coupé à 40 caractères, entre deux mots
      const base = (complet.length > 40 ? complet.slice(0, 41).replace(/-[^-]*$/, '') : complet).slice(0, 60).replace(/-+$/, '') || 'exercice';
      // « cle » : la même pour un nouvel essai après une coupure, qui retrouve alors l'exercice déjà créé
      id = `${base}-${/^[a-z0-9]{6}$/.test(String(x.cle || '')) ? x.cle : auHasard(6)}`;
    }
    const trouve = await lireExercice(id);
    if (x.id && !trouve) return res.status(404).json({ error: 'Exercice introuvable.' });
    const ref = trouve ? trouve.ref : db.collection(COLLECTION).doc(id);
    const fichiers = await preparerDocuments(id, titre, trouve ? trouve.x : {}, x);
    if (fichiers && fichiers.erreur) return res.status(400).json({ error: fichiers.erreur });
    if (fichiers) Object.assign(donnees, { documents: fichiers.documents, archive: fichiers.archive });
    try {
      if (trouve) await ref.update(donnees);
      else await ref.set({ ...donnees, nbDepots: 0, creeLe: new Date().toISOString(), creePar: email });
    } catch (err) {
      if (fichiers) await effacerChemins(fichiers.crees);
      throw err;
    }
    if (fichiers) await effacerChemins(fichiers.perimes);
    else if (trouve && trouve.x.archive && trouve.x.titre !== titre) {
      // Le ZIP des fichiers porte le titre de l'exercice
      await bucket().file(sujet(id, trouve.x.archive.id)).setMetadata({ contentDisposition: telechargeable(nomArchive(titre), '').contentDisposition })
        .catch((err) => logger.warn('Exercices : nom du ZIP', { error: err.message }));
    }
    listeEnMemoire = null;
    const snap = await ref.get();
    return res.json({ exercice: { id: snap.id, ...snap.data() } });
  }

  // Envoi d'un fichier destiné aux participants : il est rangé avec l'exercice par « enregistrer »
  if (action === 'documentCommencer') {
    const taille = Number(corps.taille) || 0;
    if (taille < 1) return res.status(400).json({ error: 'Ce fichier est vide.' });
    if (taille > TAILLE_MAX) return res.status(400).json({ error: `Ce fichier dépasse ${TAILLE_MAX / Mo} Mo.` });
    const document = auHasard(24);
    return res.json({ document, envoi: await adresseEnvoi(req, sujetAttente(document), taille, 'application/octet-stream') });
  }

  if (action === 'supprimer') {
    const trouve = await lireExercice(corps.id);
    if (!trouve) return res.json({ ok: true });
    await effacerFichiers(`exercices/depots/${trouve.x.id}/`);
    await effacerFichiers(`exercices/sujets/${trouve.x.id}/`);
    await effacerFichiers(`exercices/attente/${trouve.x.id}/`);
    const depots = await trouve.ref.collection('depots').listDocuments();
    await Promise.all(depots.map((d) => d.delete()));
    await trouve.ref.delete();
    listeEnMemoire = null;
    return res.json({ ok: true });
  }

  if (action === 'depots') {
    const trouve = await lireExercice(corps.id);
    if (!trouve) return res.status(404).json({ error: 'Exercice introuvable.' });
    const snap = await trouve.ref.collection('depots').orderBy('le').get();
    return res.json({ depots: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  }

  if (action === 'supprimerDepot') {
    const trouve = await lireExercice(corps.id);
    if (!trouve || !DEPOT_ID_RE.test(String(corps.depot || ''))) return res.status(404).json({ error: 'Dépôt introuvable.' });
    const ref = trouve.ref.collection('depots').doc(corps.depot);
    if (!(await ref.get()).exists) return res.json({ ok: true });
    await bucket().file(range(trouve.x.id, corps.depot)).delete({ ignoreNotFound: true });
    const lot = db.batch();
    lot.delete(ref);
    lot.update(trouve.ref, { nbDepots: FieldValue.increment(-1) });
    await lot.commit();
    return res.json({ ok: true });
  }

  if (action === 'ticket') {
    const trouve = await lireExercice(corps.id);
    const depot = corps.depot ? String(corps.depot) : '';
    if (!trouve || (depot && !DEPOT_ID_RE.test(depot))) return res.status(404).json({ error: 'Exercice introuvable.' });
    const id = crypto.randomBytes(24).toString('hex');
    await db.collection(TICKETS).doc(id).set({ exercice: trouve.x.id, depot, par: email, expire: Date.now() + 5 * 60 * 1000 });
    return res.json({ url: `${SELF_URL}?fichier=${id}` });
  }

  return res.status(400).json({ error: 'Action inconnue' });
}

// ---------------------------------------------------------------------------------------------
// Téléchargement

/** Nom de fichier sans caractères interdits par Windows */
const nomFichier = (s, max = 120) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).replace(/[. ]+$/, '') || 'exercice';
const ascii = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'exercices';
/** Une valeur qui commence par = + - @ serait prise pour une formule par Excel : elle est gardée en texte */
const csv = (v) => `"${String(v ?? '').replace(/^(?=[=+\-@])/, '\u00a0').replace(/"/g, '""')}"`;
const personne = (d) => `${String(d.nom || '').toLocaleUpperCase('fr-FR')} ${d.prenom || ''}`.trim();
const tailleLisible = (n) => (n >= Mo ? `${(n / Mo).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

const pageTexte = (res, code, texte) => res.status(code).set('Content-Type', 'text/html; charset=utf-8')
  .send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CICEXF</title><p style="font:16px sans-serif;margin:40px">${texte}</p>`);

async function telecharger(req, res) {
  const id = String(req.query.fichier || '');
  const page = (code, texte) => pageTexte(res, code, texte);
  if (!/^[a-f0-9]{48}$/.test(id)) return page(400, 'Lien invalide.');
  const refTicket = db.collection(TICKETS).doc(id);
  const ticket = await refTicket.get();
  if (!ticket.exists) return page(404, "Ce lien de téléchargement a déjà servi ou a expiré : relancez le téléchargement depuis l'administration.");
  await refTicket.delete();
  const { exercice, depot, expire } = ticket.data();
  if (expire < Date.now()) return page(410, "Ce lien de téléchargement a expiré : relancez le téléchargement depuis l'administration.");
  const trouve = await lireExercice(exercice);
  if (!trouve) return page(404, 'Exercice introuvable.');

  const entete = (nom) => {
    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="${ascii(nom)}.zip"; filename*=UTF-8''${encodeURIComponent(nomFichier(nom, 150))}.zip`);
    res.set('Cache-Control', 'no-store');
  };

  if (depot) {
    const snap = await trouve.ref.collection('depots').doc(depot).get();
    const file = bucket().file(range(exercice, depot));
    if (!snap.exists || !(await file.exists())[0]) return page(404, 'Ce fichier a été supprimé.');
    entete(`${personne(snap.data())} - ${trouve.x.titre}`);
    return new Promise((ok) => {
      const flux = file.createReadStream();
      flux.on('error', (err) => { logger.error('Exercice : téléchargement', { error: err.message }); res.destroy(err); ok(); });
      res.on('close', () => { flux.destroy(); ok(); });
      flux.pipe(res);
    });
  }

  const snap = await trouve.ref.collection('depots').orderBy('le').get();
  if (snap.empty) return page(404, 'Aucun exercice à télécharger.');
  entete(`Exercices - ${trouve.x.titre} - ${new Date().toISOString().slice(0, 10)}`);
  const { ZipArchive } = require('archiver');
  // Les ZIP des participants sont déjà compressés
  const archive = new ZipArchive({ store: true });
  let interrompu = false;
  const arret = new Promise((_, ko) => {
    archive.on('error', ko);
    res.on('close', () => { if (!res.writableFinished) { interrompu = true; ko(new Error('Téléchargement interrompu')); } });
  });
  arret.catch(() => {});
  archive.pipe(res);
  // Un fichier à la fois : le suivant n'est lu dans Storage qu'une fois le précédent envoyé
  const ajouter = (contenu, name) => {
    const fait = new Promise((ok) => archive.once('entry', ok));
    archive.append(contenu, { name });
    return Promise.race([fait, arret]);
  };
  try {
    const lignes = [['N°', 'Reçu le', 'Nom', 'Prénom', 'E-mail', 'Téléphone', 'Envoi', 'Fichier envoyé', 'Taille', 'Nombre de fichiers', 'Référence', 'Fichier dans ce ZIP']];
    const envois = new Map();
    let n = 0;
    for (const doc of snap.docs) {
      const d = doc.data();
      n += 1;
      const rang = (envois.get(d.email) || 0) + 1;
      envois.set(d.email, rang);
      const name = `${String(n).padStart(3, '0')} - ${nomFichier(personne(d), 90)}${rang > 1 ? ` (envoi ${rang})` : ''}.zip`;
      const file = bucket().file(range(exercice, doc.id));
      const [existe] = await file.exists();
      lignes.push([n, new Date(d.le).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan' }), d.nom, d.prenom, d.email, d.telephone, rang,
        d.fichier, tailleLisible(d.taille), d.nombre ?? '', d.reference, existe ? name : 'fichier supprimé']);
      if (!existe) continue;
      const flux = file.createReadStream();
      flux.on('error', (err) => archive.emit('error', err));
      await ajouter(flux, name);
    }
    await ajouter('\ufeff' + lignes.map((l) => l.map(csv).join(';')).join('\r\n'), 'Liste des participants.csv');
    await Promise.race([archive.finalize(), arret]);
  } catch (err) {
    if (!interrompu) logger.error('Exercices : ZIP', { error: err.message });
    archive.abort();
    res.destroy();
  }
}

// ---------------------------------------------------------------------------------------------

exports.depotExercice = onRequest(
  { region: 'europe-west1', invoker: 'public', timeoutSeconds: 3600, memory: '512MiB', maxInstances: 5, concurrency: 20 },
  async (req, res) => {
    try {
      if (req.method === 'GET' && req.query.fichier) return await telecharger(req, res);
      if (req.method === 'GET' && req.query.sujet) return await telechargerSujet(req, res);

      const origin = req.get('origin');
      if (origin && ALLOWED_ORIGINS.includes(origin)) {
        res.set('Access-Control-Allow-Origin', origin);
        res.set('Vary', 'Origin');
      }
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      if (req.method === 'OPTIONS') return res.status(204).send('');
      if (origin && !ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: 'Origine non autorisée' });
      if (req.method === 'GET') return await info(req, res);
      if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });

      const corps = req.body && typeof req.body === 'object' ? req.body : {};
      const ip = (req.get('x-forwarded-for') || req.ip || '').split(',')[0].trim();
      if (corps.action === 'commencer') return await commencer(corps, req, res, ip);
      if (corps.action === 'terminer') return await terminer(corps, res);
      return await admin(corps, req, res);
    } catch (err) {
      logger.error('Exercices : erreur', { error: err.message, stack: String(err.stack).slice(0, 800) });
      if (!res.headersSent) res.status(500).json({ error: 'Une erreur est survenue. Réessayez dans un instant.' });
      else res.end();
    }
  }
);
