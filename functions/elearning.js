// E-learning CICEXF : correction des chapitres et examens, progression et délivrance des certificats.
// Les bonnes réponses restent ici (elearning/keys/*.json, non publiées) : le navigateur n'envoie que
// les choix de l'apprenant, et seule cette fonction écrit la progression et les certificats.
const { onRequest } = require('firebase-functions/v2/https');
const { logger } = require('firebase-functions');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATABASE_ID = 'ai-studio-cicexfcabinetint-be0c0f21-7527-4112-ae7f-82c61d321a9c';
const ALLOWED_ORIGINS = ['https://cicexf.com', 'https://www.cicexf.com', 'https://cicexf.gestionsaas.org', 'http://localhost:3000', 'http://localhost:5173'];
const PASS = 80;
const ADMINS = ['elearningciv@gmail.com', 'cabinetcicexf@gmail.com'];

if (!getApps().length) initializeApp();
const db = getFirestore(DATABASE_ID);

// Clés de correction, chargées une fois par instance
const KEYS = {};
const keysDir = path.join(__dirname, 'elearning', 'keys');
if (fs.existsSync(keysDir)) {
  for (const f of fs.readdirSync(keysDir).filter((x) => x.endsWith('.json'))) {
    const k = JSON.parse(fs.readFileSync(path.join(keysDir, f), 'utf8'));
    KEYS[k.id] = k;
  }
}

// Travaux pratiques comptés dans la note du certificat : correction recalculée ici à partir des réponses
// enregistrées (copie de la correction du site, functions/practice/score.cjs, générée par
// scripts/build-practice-function.mjs). Si cette copie manque, ces parcours refusent le certificat plutôt que
// de l'accorder sans les travaux pratiques.
const PRACTICE_REQUIRED = ['management-pilotage-communautaire'];
let PRACTICE = null;
try { PRACTICE = require('./practice/score.cjs'); } catch (e) { logger.error('Correction des travaux pratiques introuvable', e); }

// Mode simulation (temporaire) : pour les comptes et parcours listés dans elearning/simulation.json
// (fichier non publié), les étapes se débloquent dès qu'elles ont été tentées, même sous 80 %,
// et le certificat délivré est un spécimen à numérotation de test, sans valeur officielle.
let SIMULATION = { emails: [], courses: [] };
const simFile = path.join(__dirname, 'elearning', 'simulation.json');
if (fs.existsSync(simFile)) SIMULATION = { emails: [], courses: [], ...JSON.parse(fs.readFileSync(simFile, 'utf8')) };
const isSimulation = (email, courseId) =>
  !!email && SIMULATION.emails.map((e) => e.toLowerCase()).includes(String(email).toLowerCase()) && SIMULATION.courses.includes(courseId);
// Comptes de contrôle (administrateurs, liste non publiée elearning/reviewers.json) : toutes les étapes
// et toutes les certifications, même fermées, sont accessibles sans la condition des 80 % ; leurs résultats
// sont marqués comme simulation et un éventuel certificat est un spécimen. Ils peuvent aussi voir les corrigés.
let REVIEWERS = [];
const reviewersFile = path.join(__dirname, 'elearning', 'reviewers.json');
if (fs.existsSync(reviewersFile)) REVIEWERS = (JSON.parse(fs.readFileSync(reviewersFile, 'utf8')).emails || []).map((e) => String(e).toLowerCase());
const isReviewer = (email) => !!email && REVIEWERS.includes(String(email).toLowerCase());
// Seuil des quiz d'un parcours : 80 %, sauf seuil propre (0 = pas de seuil, l'étape est franchie une fois envoyée)
const passOf = (course) => (typeof course.pass === 'number' ? course.pass : PASS);
// Étape franchie : envoyée avec le seuil du parcours atteint, ou simplement tentée en mode simulation
const cleared = (scores, stepId, sim, course) => scores[stepId] !== undefined && (sim || scores[stepId] >= passOf(course));

const hits = new Map();
function rateLimited(uid, max = 60) {
  const now = Date.now();
  const list = (hits.get(uid) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(uid, list);
  return list.length > max;
}

const progressRef = (uid, courseId) => db.doc(`learners/${uid}/progress/${courseId}`);
// Inscription à une certification ; « blocked » : accès bloqué par l'administrateur pour cet apprenant et cette certification
const enrollmentRef = (uid, courseId) => db.doc(`learners/${uid}/enrollments/${courseId}`);
// Participant bloqué sur toutes ses formations : les règles Firestore refusent alors toute nouvelle inscription
const blockedRef = (uid) => db.doc(`elearning_blocked/${uid}`);
async function isBlocked(tx, uid, courseId) {
  const enrollment = await tx.get(enrollmentRef(uid, courseId));
  return enrollment.exists ? enrollment.data().blocked === true : (await tx.get(blockedRef(uid))).exists;
}
const BLOCKED = [403, { error: 'Votre accès à cette formation a été bloqué par le CICEXF. Votre progression est conservée.', blocked: true }];

// Ouverture des certifications : choisie par l'administrateur (elearning_courses/{id}), sinon valeur par défaut du parcours
async function courseStatus(course) {
  const snap = await db.doc(`elearning_courses/${course.id}`).get();
  const chosen = snap.exists ? snap.data().status : null;
  return ['open', 'closed', 'deleted'].includes(chosen) ? chosen : course.defaultStatus || 'open';
}

// Numéro de certificat : CX-<code du parcours>-<AAMMJJ>-XXXX-XXXX, 8 caractères tirés au hasard
// (alphabet sans 0/O ni 1/I), donc impossible à deviner ; SP- pour les spécimens de simulation.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomBlock = () => Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
function courseCode(course) {
  if (course.code) return course.code;
  const w = course.id.toUpperCase().split('-');
  return w.length >= 3 ? w.slice(0, 3).map((x) => x[0]).join('') : w.length === 2 ? w[0][0] + w[1].slice(0, 2) : w[0].slice(0, 3);
}
function certificateNumber(course, sim) {
  const day = new Date().toISOString().slice(2, 10).replace(/-/g, ''); // AAMMJJ (heure d'Abidjan = UTC)
  return `${sim ? 'SP' : 'CX'}-${courseCode(course)}-${day}-${randomBlock()}-${randomBlock()}`;
}
const isOpen = (course, scores, index, sim) => course.steps.slice(0, index).every((s) => cleared(scores, s.id, sim, course));

// Note d'une étape : bonnes réponses par module puis pour l'ensemble
function grade(course, step, answers) {
  const modules = step.modules.map((modId) => {
    const key = course.key[modId];
    const given = (answers && answers[modId]) || [];
    let good = 0, total = 0;
    key.forEach((quiz, qi) => quiz.forEach((g, k) => {
      total++;
      if (Array.isArray(given[qi]) && given[qi][k] === g) good++;
    }));
    return { id: modId, good, total, pct: Math.round((good / total) * 100) };
  });
  const good = modules.reduce((n, m) => n + m.good, 0);
  const total = modules.reduce((n, m) => n + m.total, 0);
  return { modules, good, total, pct: Math.round((good / total) * 100) };
}

const toIso = (v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v || null);
const publicProgress = (d) => (d ? {
  scores: d.scores || {},
  attempts: d.attempts || {},
  startedAt: toIso(d.startedAt),
  finishedAt: toIso(d.finishedAt),
  certificate: d.certificate || null,
  simulation: !!d.simulation
} : { scores: {}, attempts: {}, startedAt: null, finishedAt: null, certificate: null, simulation: false });

async function handleGrade(uid, email, body) {
  const course = KEYS[body.courseId];
  const reviewer = isReviewer(email);
  const sim = reviewer || isSimulation(email, body.courseId);
  if (!course) return [404, { error: 'Parcours introuvable' }];
  const status = await courseStatus(course);
  if (status !== 'open' && !reviewer) return [403, { error: status === 'deleted' ? "Cette certification n'est plus disponible." : 'Cette certification est momentanément fermée. Votre progression est conservée.' }];
  const index = course.steps.findIndex((s) => s.id === body.stepId);
  if (index < 0) return [404, { error: 'Étape introuvable' }];
  const step = course.steps[index];

  const learner = await db.doc(`learners/${uid}`).get();
  if (!learner.exists) return [403, { error: 'Compte apprenant incomplet' }];

  return db.runTransaction(async (tx) => {
    const ref = progressRef(uid, course.id);
    const [snap, blocked] = await Promise.all([tx.get(ref), isBlocked(tx, uid, course.id)]);
    if (blocked) return BLOCKED;
    const prev = snap.exists ? snap.data() : {};
    const scores = prev.scores || {};
    if (!reviewer && !isOpen(course, scores, index, sim)) return [403, { error: 'Cette étape n’est pas encore débloquée' }];

    const result = grade(course, step, body.answers);
    const best = Math.max(result.pct, scores[step.id] || 0);
    const passed = result.pct >= passOf(course);
    const now = Timestamp.now();
    const update = {
      courseId: course.id,
      scores: { ...scores, [step.id]: best },
      attempts: { ...(prev.attempts || {}), [step.id]: ((prev.attempts || {})[step.id] || 0) + 1 },
      lastScores: { ...(prev.lastScores || {}), [step.id]: result.pct },
      startedAt: prev.startedAt || now,
      updatedAt: now,
      simulation: sim
    };
    if (step.kind === 'final' && (passed || sim) && !prev.finishedAt) update.finishedAt = now;
    tx.set(ref, update, { merge: true });
    // Bonnes réponses de l'étape, renvoyées après la correction pour les parcours qui les montrent
    const correct = course.showAnswers ? Object.fromEntries(step.modules.map((m) => [m, course.key[m]])) : undefined;
    return [200, { ...result, passed, best, progress: publicProgress({ ...prev, ...update }), ...(correct ? { correct } : {}) }];
  });
}

async function handleCertificate(uid, email, courseId) {
    const course = KEYS[courseId];
    const reviewer = isReviewer(email);
    const sim = reviewer || isSimulation(email, courseId);
    if (!course) return [404, { error: 'Parcours introuvable' }];
    const learnerSnap = await db.doc(`learners/${uid}`).get();
    if (!learnerSnap.exists) return [403, { error: 'Compte apprenant incomplet' }];
    const learner = learnerSnap.data();

    // Travaux pratiques : note recalculée à partir des réponses enregistrées par l'apprenant
    let practice = null;
    if (PRACTICE_REQUIRED.includes(course.id) || (PRACTICE && PRACTICE.PRACTICE_COURSES.includes(course.id))) {
      if (!PRACTICE) return [503, { error: 'La correction des travaux pratiques est momentanément indisponible. Réessayez plus tard.' }];
      let state = {};
      try {
        const ps = await db.doc(`learners/${uid}/practice/${course.id}`).get();
        if (ps.exists) state = JSON.parse(ps.data().state || '{}');
      } catch (e) { state = {}; }
      practice = PRACTICE.practiceFor(course.id, state);
    }

    return db.runTransaction(async (tx) => {
      const ref = progressRef(uid, course.id);
      const snap = await tx.get(ref);
      const prog = snap.exists ? snap.data() : {};
      if (prog.certificate) {
        const cert = await tx.get(db.doc(`certificates/${prog.certificate}`));
        if (cert.exists) return [200, { certificate: serializeCertificate(cert.data()) }];
      }
      // Un certificat déjà délivré reste valable ; un apprenant bloqué ne peut pas en obtenir un nouveau
      if (await isBlocked(tx, uid, course.id)) return BLOCKED;
      const scores = prog.scores || {};
      if (reviewer ? scores.FINAL === undefined : !course.steps.every((s) => cleared(scores, s.id, sim, course))) {
        return [403, { error: sim || passOf(course) === 0 ? 'Toutes les étapes doivent avoir été passées' : `Toutes les étapes doivent être validées avec ${passOf(course)} % au moins` }];
      }

      if (practice && practice.missing.length && !reviewer) {
        return [403, {
          error: `Les travaux pratiques comptent pour ${Math.round(practice.weight * 100)} % de la note du certificat : validez d'abord tous les exercices (${practice.done} sur ${practice.total}). Il reste : ${practice.missing.join(' ; ')}.`,
          practiceMissing: practice.missing
        }];
      }
      if (practice && practice.average < practice.pass && !reviewer) {
        return [403, { error: `La note des travaux pratiques doit atteindre ${practice.pass} % pour obtenir le certificat (elle est de ${practice.average} %). Reprenez les exercices les plus faibles, puis validez-les de nouveau.` }];
      }

      // Numéro aléatoire, vérifié comme inédit (les spécimens de simulation commencent par SP-)
      let number = null;
      for (let i = 0; i < 5 && !number; i++) {
        const candidate = certificateNumber(course, sim);
        if (!(await tx.get(db.doc(`certificates/${candidate}`))).exists) number = candidate;
      }
      if (!number) throw new Error('Numéro de certificat indisponible');
      // Comptes de contrôle : seules les étapes passées comptent (les autres n'ont pas de note)
      const values = course.steps.map((s) => scores[s.id]).filter((v) => v !== undefined);
      const quizAverage = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
      // Note finale : quiz et examens, pondérés avec les travaux pratiques quand ils comptent
      const average = practice ? Math.round(quizAverage * (1 - practice.weight) + practice.average * practice.weight) : quizAverage;
      const now = Timestamp.now();
      const cert = {
        number,
        uid,
        courseId: course.id,
        courseTitle: course.certTitle,
        lastName: String(learner.nom || '').trim(),
        firstName: String(learner.prenom || '').trim(),
        email: learner.email || null,
        startedAt: prog.startedAt || now,
        finishedAt: prog.finishedAt || now,
        issuedAt: now,
        average,
        ...(practice ? { quizAverage, practiceAverage: practice.average, practiceWeight: practice.weight } : {}),
        hours: course.hours,
        stats: certificateStats(course),
        simulation: sim
      };
      tx.set(db.doc(`certificates/${number}`), cert);
      tx.set(ref, { certificate: number }, { merge: true });
      return [200, { certificate: serializeCertificate(cert) }];
    });
}

// Administration : bloquer ou débloquer l'accès d'un apprenant à une certification (sa progression est conservée),
// avec un message éventuel, ou lui écrire seulement. Les messages sont gardés dans l'inscription : l'apprenant les lit
// dans la messagerie de son espace.
const MESSAGE_MAX = 2000;
const MESSAGES_KEPT = 50;
const publicAccess = (d) => ({
  blocked: d.blocked === true,
  blockedAt: d.blocked === true ? toIso(d.blockedAt) : null,
  enrollBlocked: d.enrollBlocked === true,
  messages: (d.messages || []).map((m) => ({ id: m.id, text: m.text, at: toIso(m.at) })),
  messagesReadAt: toIso(d.messagesReadAt)
});
// Une formation (courseId) ou toutes les formations du participant (all) ; bloqué sur toutes, il ne peut plus s'inscrire
// à une nouvelle (« enrollBlocked » dans ses inscriptions, pour l'affichage), jusqu'au déblocage de toutes. Un message envoyé pour toutes est le même
// (même identifiant) dans chaque inscription : le participant le voit une fois, et le supprimer l'enlève partout.
async function handleBlock({ email, email_verified: verified }, body) {
  if (!verified || !ADMINS.includes(email)) return [403, { error: 'Accès réservé aux administrateurs' }];
  const { uid, courseId, all, blocked, deleteMessage } = body;
  const text = typeof body.message === 'string' ? body.message.trim() : '';
  if (typeof uid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)
    || (all === undefined ? typeof courseId !== 'string' || !/^[a-z0-9-]{3,60}$/.test(courseId) : all !== true || courseId !== undefined)
    || !['boolean', 'undefined'].includes(typeof blocked) || !['string', 'undefined'].includes(typeof body.message)
    || (deleteMessage !== undefined && (typeof deleteMessage !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(deleteMessage)))
    || (blocked === undefined && !text && !deleteMessage)) {
    return [400, { error: 'Demande incomplète' }];
  }
  if (text.length > MESSAGE_MAX) return [400, { error: `Le message est trop long (${MESSAGE_MAX} caractères au plus).` }];
  return db.runTransaction(async (tx) => {
    const read = async (name) => (all || deleteMessage
      ? (await tx.get(db.collection(`learners/${uid}/${name}`))).docs
      : [await tx.get(db.doc(`learners/${uid}/${name}/${courseId}`))].filter((d) => d.exists));
    const [enrolled, started] = await Promise.all([read('enrollments'), read('progress')]);
    const now = Timestamp.now();
    const known = new Map(enrolled.map((d) => [d.id, { prev: d.data(), base: {} }]));
    // Parcours commencé avant la création des inscriptions
    for (const p of started) if (!known.has(p.id)) known.set(p.id, { prev: {}, base: { courseId: p.id, enrolledAt: p.data().startedAt || now } });
    if (all && !known.size) return [404, { error: "Ce participant n'est inscrit à aucune formation." }];
    if (!all && !known.has(courseId)) return [404, { error: "Ce participant n'est pas inscrit à cette formation." }];
    const message = text ? { id: crypto.randomUUID(), text, at: now } : null;
    const courses = {};
    if (all && blocked === true) tx.set(blockedRef(uid), { at: now }, { merge: true });
    if (all && blocked === false) tx.delete(blockedRef(uid));
    for (const [id, { prev, base }] of known) {
      const target = all || id === courseId;
      const kept = (prev.messages || []).filter((m) => m.id !== deleteMessage);
      const removed = kept.length !== (prev.messages || []).length;
      if (!target && !removed) continue;
      const update = {
        // Déjà dans cet état : la date du premier blocage est gardée
        ...(target && blocked !== undefined && (prev.blocked === true) !== blocked ? { blocked, blockedAt: blocked ? now : null } : {}),
        ...(all && blocked !== undefined && (prev.enrollBlocked === true) !== blocked ? { enrollBlocked: blocked } : {}),
        ...(removed || (target && message) ? { messages: [...kept, ...(target && message ? [message] : [])].slice(-MESSAGES_KEPT) } : {})
      };
      if (Object.keys(update).length) tx.set(enrollmentRef(uid, id), { ...base, ...update }, { merge: true });
      courses[id] = publicAccess({ ...prev, ...update });
    }
    return [200, { ...(all ? {} : courses[courseId]), courses }];
  });
}

// Messagerie de l'apprenant : ses messages sont marqués comme lus (l'administrateur voit « lu »)
async function handleMessagesRead(uid, body) {
  const ids = Array.isArray(body.courseIds) ? [...new Set(body.courseIds)].filter((x) => typeof x === 'string' && /^[a-z0-9-]{3,60}$/.test(x)).slice(0, 40) : [];
  if (!ids.length) return [400, { error: 'Demande incomplète' }];
  return db.runTransaction(async (tx) => {
    const refs = ids.map((id) => enrollmentRef(uid, id));
    const snaps = await Promise.all(refs.map((r) => tx.get(r)));
    const now = Timestamp.now();
    snaps.forEach((s, i) => { if (s.exists && (s.data().messages || []).length) tx.set(refs[i], { messagesReadAt: now }, { merge: true }); });
    return [200, { readAt: toIso(now) }];
  });
}

// Corrigé d'un parcours, réservé aux comptes de contrôle (index des bonnes réponses dans l'ordre du fichier public)
function handleReview(email, courseId) {
  if (!isReviewer(email)) return [403, { error: 'Accès réservé aux administrateurs' }];
  const course = KEYS[courseId];
  if (!course) return [404, { error: 'Parcours introuvable' }];
  return [200, { key: course.key }];
}

function certificateStats(course) {
  const chapters = course.steps.filter((s) => s.kind === 'chapitre');
  const parts = course.parts ?? course.steps.filter((s) => s.kind === 'examen').length;
  const modules = chapters.reduce((n, s) => n + s.modules.length, 0);
  const quizzes = chapters.reduce((n, s) => n + s.modules.reduce((a, m) => a + course.key[m].length, 0), 0);
  return { parts, chapters: chapters.length, modules, quizzes };
}

function serializeCertificate(c) {
  return {
    number: c.number,
    courseId: c.courseId,
    courseTitle: c.courseTitle,
    lastName: c.lastName,
    firstName: c.firstName,
    startedAt: toIso(c.startedAt),
    finishedAt: toIso(c.finishedAt),
    issuedAt: toIso(c.issuedAt),
    average: c.average,
    ...(c.practiceAverage !== undefined ? { quizAverage: c.quizAverage, practiceAverage: c.practiceAverage, practiceWeight: c.practiceWeight } : {}),
    hours: c.hours,
    stats: c.stats,
    simulation: !!c.simulation
  };
}

exports.elearning = onRequest(
  { region: 'europe-west1', invoker: 'public', timeoutSeconds: 30, memory: '256MiB', maxInstances: 5, concurrency: 40 },
  async (req, res) => {
    const origin = req.get('origin');
    if (origin && ALLOWED_ORIGINS.includes(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Vary', 'Origin');
    }
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });
    if (origin && !ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: 'Origine non autorisée' });

    // Apprenant connecté : jeton Firebase Auth obligatoire
    const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
    let uid, email, account;
    try {
      account = await getAuth().verifyIdToken(token);
      ({ uid, email } = account);
    } catch {
      return res.status(401).json({ error: 'Session expirée. Reconnectez-vous.' });
    }
    const body = req.body || {};
    // L'administrateur peut traiter tout un groupe à la suite
    if (rateLimited(uid, body.action === 'block' ? 300 : 60)) return res.status(429).json({ error: 'Trop de requêtes. Patientez quelques minutes.' });

    try {
      let out;
      if (body.action === 'grade') out = await handleGrade(uid, email, body);
      else if (body.action === 'certificate') out = await handleCertificate(uid, email, body.courseId);
      else if (body.action === 'review') out = handleReview(email, body.courseId);
      else if (body.action === 'block') out = await handleBlock(account, body);
      else if (body.action === 'messagesRead') out = await handleMessagesRead(uid, body);
      else out = [400, { error: 'Action inconnue' }];
      return res.status(out[0]).json(out[1]);
    } catch (err) {
      logger.error('E-learning', { action: body.action, error: err.message });
      return res.status(500).json({ error: 'Opération impossible pour le moment. Réessayez.' });
    }
  }
);

exports.grade = grade;
