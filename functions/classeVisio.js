// Classe virtuelle : formations en visioconférence sur la plateforme du CICEXF (service vidéo Daily).
//
// - L'administration programme les classes (formation, séances, administrateur, modérateur,
//   participants) : elles sont gardées dans Firestore (classes_visio), sans règle d'accès pour le
//   site (seule cette fonction les lit et les écrit), jamais dans la copie publique du contenu.
// - Chaque classe a deux liens : celui des participants (?classe=<id>) et celui des animateurs
//   (?classe=<id>&animateur=<clé>). La salle vidéo Daily est privée : on n'y entre qu'avec un jeton
//   donné ici, pendant les séances pour les participants (15 minutes avant, jusqu'à 1 heure après),
//   à tout moment pour les animateurs, qui en sont propriétaires (couper les micros, retirer, etc.).
// - La clé du compte Daily est collée par le propriétaire dans l'administration et gardée dans
//   Firestore (prive_reglages/daily, illisible depuis le site).
// - Chaque entrée dans la salle est notée (présences, visibles dans l'administration).
const { onRequest } = require('firebase-functions/v2/https');
const { logger } = require('firebase-functions');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const crypto = require('crypto');

const DATABASE_ID = 'ai-studio-cicexfcabinetint-be0c0f21-7527-4112-ae7f-82c61d321a9c';
const ADMINS = ['elearningciv@gmail.com', 'cabinetcicexf@gmail.com'];
const ALLOWED_ORIGINS = ['https://cicexf.com', 'https://www.cicexf.com', 'https://cicexf.gestionsaas.org', 'http://localhost:3000', 'http://localhost:5173'];
const COLLECTION = 'classes_visio';
const REGLAGES = 'prive_reglages/daily';
const ANCIEN_DOC = 'app_settings/classes_virtuelles';

const MIN = 60 * 1000;
const H = 60 * MIN;
/** Les participants entrent 15 minutes avant chaque séance, et jusqu'à 1 heure après la fin prévue */
const OUVERTURE_AVANT = 15 * MIN;
const PROLONGATION = 60 * MIN;
/** La salle reste ouverte aux animateurs jusqu'à un jour après la dernière séance */
const GARDE_SALLE = 24 * H;

if (!getApps().length) initializeApp();
const db = getFirestore(DATABASE_ID);

const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const auHasard = (n) => Array.from(crypto.randomBytes(n), (x) => ALPHA[x % ALPHA.length]).join('');
const slug = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const texte = (v, max) => String(v == null ? '' : v).replace(/\s+$/g, '').slice(0, max).trim();
const egal = (a, b) => {
  const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

// ---------------------------------------------------------------------------------------------
// Daily

let reglagesMemoire = { at: 0, valeur: null };
async function reglages() {
  if (reglagesMemoire.valeur && Date.now() - reglagesMemoire.at < 5 * MIN) return reglagesMemoire.valeur;
  const snap = await db.doc(REGLAGES).get();
  const v = snap.exists ? snap.data() : null;
  reglagesMemoire = { at: Date.now(), valeur: v && v.cle && v.domaine ? v : null };
  return reglagesMemoire.valeur;
}

async function daily(cle, chemin, { method = 'GET', body } = {}) {
  const r = await fetch(`https://api.daily.co/v1${chemin}`, {
    method,
    headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.info || data.error || `Daily ${r.status}`), { status: r.status });
  return data;
}

const seancesTriees = (c) => (Array.isArray(c.seances) ? c.seances : [])
  .filter((s) => s && Date.parse(s.debut) && Date.parse(s.fin))
  .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
const finDerniere = (c) => { const l = seancesTriees(c); return l.length ? Date.parse(l[l.length - 1].fin) : 0; };

/** La salle Daily de la classe existe, privée, ouverte jusqu'à un jour après la dernière séance */
async function preparerSalle(ref, c, cfg) {
  const exp = Math.floor((finDerniere(c) + GARDE_SALLE) / 1000);
  if (c.salleExp === exp) return;
  const proprietes = { exp, eject_at_room_exp: true, enable_screenshare: true, lang: 'fr' };
  try {
    await daily(cfg.cle, `/rooms/${c.salle}`, { method: 'POST', body: { properties: proprietes } });
  } catch (e) {
    if (e.status !== 404) throw e;
    await daily(cfg.cle, '/rooms', { method: 'POST', body: { name: c.salle, privacy: 'private', properties: proprietes } });
  }
  await ref.update({ salleExp: exp });
}

// ---------------------------------------------------------------------------------------------
// Pages des participants et des animateurs

/** Ce que voient les participants (jamais la salle ni les clés) */
const infoPublique = (c) => ({
  id: c.id, formation: c.formation, titre: c.titre || '', administrateur: c.administrateur || '', moderateur: c.moderateur || '',
  consignes: c.consignes || '', seances: seancesTriees(c)
});

async function lireClasse(id) {
  if (typeof id !== 'string' || !/^[a-z0-9-]{3,80}$/.test(id)) return null;
  const ref = db.collection(COLLECTION).doc(id);
  const snap = await ref.get();
  return snap.exists ? { ref, c: { id: snap.id, ...snap.data() } } : null;
}

async function info(req, res) {
  const trouve = await lireClasse(req.query.classe);
  if (!trouve) return res.status(404).json({ error: "Cette classe virtuelle n'existe pas ou son lien a changé." });
  const animateur = egal(req.query.animateur, trouve.c.cleAnimateur);
  const cfg = await reglages();
  res.set('Cache-Control', 'no-store');
  return res.json({ classe: infoPublique(trouve.c), animateur, configure: !!cfg, maintenant: Date.now() });
}

async function entrer(corps, res, ip) {
  const nom = texte(corps.nom, 60);
  if (nom.length < 2) return res.status(400).json({ error: 'Écrivez votre nom et prénom.' });
  const trouve = await lireClasse(corps.classe);
  if (!trouve) return res.status(404).json({ error: "Cette classe virtuelle n'existe pas ou son lien a changé." });
  const { ref, c } = trouve;
  const animateur = egal(corps.animateur, c.cleAnimateur);
  const maintenant = Date.now();
  const seances = seancesTriees(c);
  let finAcces;
  if (animateur) {
    finAcces = finDerniere(c) + GARDE_SALLE;
    if (maintenant >= finAcces) return res.status(403).json({ error: 'Cette classe est terminée. Programmez une nouvelle séance dans l\'administration.' });
  } else {
    const s = seances.find((x) => maintenant >= Date.parse(x.debut) - OUVERTURE_AVANT && maintenant < Date.parse(x.fin) + PROLONGATION);
    if (!s) {
      const prochaine = seances.find((x) => Date.parse(x.debut) - OUVERTURE_AVANT > maintenant);
      return res.status(403).json({
        error: prochaine ? 'La salle n\'est pas encore ouverte : elle ouvre 15 minutes avant la séance.' : 'Cette classe virtuelle est terminée.',
        prochaine: prochaine || null
      });
    }
    finAcces = Date.parse(s.fin) + PROLONGATION;
  }
  const cfg = await reglages();
  if (!cfg) return res.status(503).json({ error: "La visio n'est pas encore activée. Prévenez le CICEXF." });

  await preparerSalle(ref, c, cfg);
  const exp = Math.floor(Math.min(finAcces, maintenant + 10 * H) / 1000);
  const userId = auHasard(20);
  const { token } = await daily(cfg.cle, '/meeting-tokens', {
    method: 'POST',
    body: {
      properties: {
        room_name: c.salle,
        user_name: nom,
        user_id: userId,
        is_owner: animateur,
        exp,
        eject_at_token_exp: !animateur,
        start_audio_off: !animateur,
        enable_screenshare: animateur
      }
    }
  });
  // Présence (une ligne par entrée dans la salle)
  await ref.collection('presences').add({ nom, role: animateur ? 'animateur' : 'participant', le: new Date().toISOString(), ip: ip.slice(0, 60) })
    .catch((e) => logger.warn('Présence non notée', { error: e.message }));
  return res.json({ url: `https://${cfg.domaine}.daily.co/${c.salle}`, token, animateur, finAcces });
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

const nettoyerSeances = (liste) => (Array.isArray(liste) ? liste : [])
  .map((s) => ({ debut: new Date(Date.parse(s && s.debut)).toISOString(), fin: new Date(Date.parse(s && s.fin)).toISOString() }))
  .filter((s) => Date.parse(s.fin) > Date.parse(s.debut))
  .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut))
  .slice(0, 60);

const nettoyerParticipants = (liste) => (Array.isArray(liste) ? liste : [])
  .map((p) => ({ nom: texte(p && p.nom, 80), telephone: texte(p && p.telephone, 30), email: texte(p && p.email, 120).toLowerCase() }))
  .filter((p) => p.nom || p.telephone || p.email)
  .slice(0, 500);

/** Classes saisies avant la visio dans le site (document public) : reprises une fois, puis effacées */
async function reprendreAnciennes() {
  const ancien = await db.doc(ANCIEN_DOC).get();
  const items = ancien.exists ? (ancien.data().items || []) : [];
  if (!ancien.exists) return;
  for (const x of items) {
    if (!x || !x.id || !/^[a-z0-9-]{3,80}$/.test(x.id)) continue;
    const ref = db.collection(COLLECTION).doc(x.id);
    if ((await ref.get()).exists) continue;
    await ref.set({
      formationId: texte(x.formationId, 80), formation: texte(x.formation, 200), titre: texte(x.titre, 200),
      administrateur: texte(x.administrateur, 120), moderateur: texte(x.moderateur, 120), consignes: texte(x.consignes, 3000),
      seances: nettoyerSeances(x.seances), participants: [], salle: `cicexf-${auHasard(14)}`, cleAnimateur: auHasard(24),
      creeLe: x.creeLe || new Date().toISOString(), majLe: new Date().toISOString(), creePar: 'reprise'
    });
  }
  await db.doc(ANCIEN_DOC).delete();
  logger.info('Classes virtuelles reprises du document public', { nombre: items.length });
}

async function admin(corps, req, res) {
  const email = await adminConnecte(req);
  if (!email) return res.status(401).json({ error: 'Connexion administrateur requise. Reconnectez-vous, puis réessayez.' });
  const action = corps.action;

  if (action === 'liste') {
    await reprendreAnciennes().catch((e) => logger.warn('Reprise des anciennes classes', { error: e.message }));
    const snap = await db.collection(COLLECTION).get();
    const cfg = await reglages();
    return res.json({
      classes: snap.docs.map((d) => ({ id: d.id, ...d.data() })),
      daily: cfg ? { domaine: cfg.domaine, majLe: cfg.majLe || '' } : null
    });
  }

  if (action === 'enregistrer') {
    const x = corps.classe || {};
    const formation = texte(x.formation, 200);
    const seances = nettoyerSeances(x.seances);
    if (!formation) return res.status(400).json({ error: 'Choisissez la formation.' });
    if (!seances.length) return res.status(400).json({ error: 'Ajoutez au moins une séance.' });
    const donnees = {
      formationId: texte(x.formationId, 80), formation, titre: texte(x.titre, 200),
      administrateur: texte(x.administrateur, 120), moderateur: texte(x.moderateur, 120), consignes: texte(x.consignes, 3000),
      seances, participants: nettoyerParticipants(x.participants), majLe: new Date().toISOString(), majPar: email
    };
    let ref;
    if (x.id) {
      const trouve = await lireClasse(x.id);
      if (!trouve) return res.status(404).json({ error: 'Classe introuvable.' });
      ref = trouve.ref;
      // Dates changées : la durée de la salle sera mise à jour à la prochaine entrée
      if (JSON.stringify(seancesTriees(trouve.c)) !== JSON.stringify(seances)) donnees.salleExp = 0;
      await ref.update(donnees);
    } else {
      const complet = slug(donnees.titre || formation);
      // Coupé à 40 caractères, entre deux mots
      const base = (complet.length > 40 ? complet.slice(0, 41).replace(/-[^-]*$/, '') : complet).replace(/-+$/, '') || 'classe';
      const id = `${base}-${auHasard(6)}`;
      ref = db.collection(COLLECTION).doc(id);
      await ref.set({ ...donnees, salle: `cicexf-${auHasard(14)}`, cleAnimateur: auHasard(24), creeLe: new Date().toISOString(), creePar: email });
    }
    const snap = await ref.get();
    return res.json({ classe: { id: snap.id, ...snap.data() } });
  }

  if (action === 'supprimer') {
    const trouve = await lireClasse(corps.id);
    if (!trouve) return res.json({ ok: true });
    const cfg = await reglages();
    if (cfg) await daily(cfg.cle, `/rooms/${trouve.c.salle}`, { method: 'DELETE' }).catch(() => {});
    const presences = await trouve.ref.collection('presences').listDocuments();
    await Promise.all(presences.map((d) => d.delete()));
    await trouve.ref.delete();
    return res.json({ ok: true });
  }

  if (action === 'nouvelleCle') {
    const trouve = await lireClasse(corps.id);
    if (!trouve) return res.status(404).json({ error: 'Classe introuvable.' });
    const cleAnimateur = auHasard(24);
    await trouve.ref.update({ cleAnimateur });
    return res.json({ cleAnimateur });
  }

  if (action === 'presences') {
    const trouve = await lireClasse(corps.id);
    if (!trouve) return res.status(404).json({ error: 'Classe introuvable.' });
    const snap = await trouve.ref.collection('presences').orderBy('le').limit(2000).get();
    return res.json({ presences: snap.docs.map((d) => { const { nom, role, le } = d.data(); return { nom, role, le }; }) });
  }

  if (action === 'reglages') {
    const cle = texte(corps.cle, 200);
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(cle)) return res.status(400).json({ error: 'Cette clé ne ressemble pas à une clé API Daily. Copiez-la de nouveau.' });
    let domaine;
    try {
      domaine = (await daily(cle, '/')).domain_name;
    } catch (e) {
      return res.status(400).json({ error: e.status === 401 || e.status === 403 ? 'Daily refuse cette clé. Vérifiez que vous avez copié la clé API en entier.' : 'Daily ne répond pas pour le moment. Réessayez dans un instant.' });
    }
    if (!domaine) return res.status(400).json({ error: 'Daily ne donne pas le nom de votre compte. Réessayez.' });
    await db.doc(REGLAGES).set({ cle, domaine, majLe: new Date().toISOString(), majPar: email });
    reglagesMemoire = { at: 0, valeur: null };
    return res.json({ daily: { domaine } });
  }

  return res.status(400).json({ error: 'Action inconnue' });
}

// ---------------------------------------------------------------------------------------------

exports.classeVisio = onRequest(
  { region: 'europe-west1', invoker: 'public', timeoutSeconds: 60, memory: '256MiB', maxInstances: 10, concurrency: 40 },
  async (req, res) => {
    const origin = req.get('origin');
    if (origin && ALLOWED_ORIGINS.includes(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Vary', 'Origin');
    }
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (origin && !ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: 'Origine non autorisée' });
    try {
      if (req.method === 'GET') return await info(req, res);
      if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });
      const corps = typeof req.body === 'object' && req.body ? req.body : JSON.parse(String(req.body || '{}'));
      const ip = (req.get('x-forwarded-for') || req.ip || '').split(',')[0].trim();
      if (corps.action === 'entrer') return await entrer(corps, res, ip);
      return await admin(corps, req, res);
    } catch (e) {
      logger.error('classeVisio', { error: e.message });
      return res.status(500).json({ error: 'La classe virtuelle ne répond pas pour le moment. Réessayez dans un instant.' });
    }
  }
);
