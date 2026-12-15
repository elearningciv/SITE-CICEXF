/**
 * Voix d'ADI : les réponses sont lues par une voix naturelle de Gemini (Vertex AI, comme ADI),
 * au lieu de la voix de synthèse du navigateur, souvent robotique.
 * Le son est compressé en MP3 (léger sur téléphone) et gardé dans Storage : une même phrase
 * (le message d'accueil, par exemple) n'est générée qu'une seule fois.
 */
const { logger } = require('firebase-functions');
const { getStorage } = require('firebase-admin/storage');
const { GoogleGenAI } = require('@google/genai');
const crypto = require('crypto');

const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || 'project-a93f5a0f-743d-4552-852';
const BUCKET = 'project-a93f5a0f-743d-4552-852.firebasestorage.app';
// Voix féminine chaleureuse (voix préenregistrées de Gemini) ; modifiable sans changer le code
const VOIX = process.env.ADILINE_VOIX || 'Sulafat';
const MODELES = (process.env.ADILINE_MODELES_VOIX || 'gemini-2.5-flash-tts,gemini-2.5-flash-preview-tts,gemini-2.5-pro-tts,gemini-2.5-pro-preview-tts')
  .split(',').map((m) => m.trim()).filter(Boolean);
const LIEUX = ['global', 'us-central1', 'europe-west1'];
const MAX_TEXTE = 800;
// À changer si la consigne de lecture change : les sons gardés en cache sont alors refaits
const VERSION = 'v1';
const CONSIGNE = "Lis le texte suivant en français, d'une voix féminine chaleureuse, claire et professionnelle, "
  + "avec un débit posé et naturel et une diction soignée, comme une conseillère d'accueil souriante. "
  + 'Ne lis que le texte, sans rien ajouter :';

const clients = new Map();
const client = (lieu) => {
  if (!clients.has(lieu)) clients.set(lieu, new GoogleGenAI({ vertexai: true, project: PROJECT_ID, location: lieu }));
  return clients.get(lieu);
};
let retenu = null; // modèle et région qui ont répondu en dernier

/** Texte prêt à être lu : sans mise en forme, sans lien, avec quelques sigles prononçables */
function texteALire(brut) {
  return String(brut || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*#_`>|~]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\bFCFA\b/g, 'francs CFA')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXTE);
}

async function genererSon(texte) {
  const combinaisons = [];
  if (retenu) combinaisons.push(retenu);
  for (const lieu of LIEUX) for (const modele of MODELES) {
    if (!retenu || retenu.lieu !== lieu || retenu.modele !== modele) combinaisons.push({ lieu, modele });
  }
  let derniere;
  for (const c of combinaisons) {
    try {
      const r = await client(c.lieu).models.generateContent({
        model: c.modele,
        contents: [{ role: 'user', parts: [{ text: `${CONSIGNE}\n\n${texte}` }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOIX } } },
          abortSignal: AbortSignal.timeout(60 * 1000)
        }
      });
      const part = (r.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData && p.inlineData.data);
      if (!part) throw new Error('aucun son dans la réponse');
      if (!retenu || retenu.modele !== c.modele || retenu.lieu !== c.lieu) logger.info('Voix d\'ADI : modèle retenu', c);
      retenu = c;
      const rate = Number((/rate=(\d+)/.exec(part.inlineData.mimeType || '') || [])[1]) || 24000;
      return { pcm: Buffer.from(part.inlineData.data, 'base64'), rate };
    } catch (err) {
      derniere = err;
      if (retenu === c) retenu = null;
      logger.warn('Voix d\'ADI : modèle indisponible', { ...c, error: String(err.message).slice(0, 200) });
    }
  }
  throw derniere || new Error('aucun modèle de voix');
}

/** PCM 16 bits mono vers MP3 64 kbit/s */
async function enMp3(pcm, rate) {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const copie = new Uint8Array(pcm.length - (pcm.length % 2));
  copie.set(pcm.subarray(0, copie.length));
  const echantillons = new Int16Array(copie.buffer);
  const enc = new Mp3Encoder(1, rate, 64);
  const morceaux = [];
  for (let i = 0; i < echantillons.length; i += 1152) {
    const b = enc.encodeBuffer(echantillons.subarray(i, i + 1152));
    if (b.length) morceaux.push(Buffer.from(b));
  }
  const fin = enc.flush();
  if (fin.length) morceaux.push(Buffer.from(fin));
  return Buffer.concat(morceaux);
}

/**
 * Requête { voix: "texte" } : renvoie le MP3 de ce texte.
 * trop() : limite de requêtes de l'appelant (seules les phrases pas encore en cache comptent).
 */
async function syntheseVocale(req, res, trop) {
  const texte = texteALire(req.body && req.body.voix);
  if (!texte) return res.status(400).json({ error: 'Texte vide' });
  const cle = crypto.createHash('sha256').update(`${VERSION}|${VOIX}|${texte}`).digest('hex');
  const fichier = getStorage().bucket(BUCKET).file(`adiline/voix/${cle}.mp3`);
  const envoyer = (mp3) => res.set('Content-Type', 'audio/mpeg').set('Cache-Control', 'public, max-age=604800').send(mp3);

  try {
    const [deja] = await fichier.download();
    return envoyer(deja);
  } catch { /* pas encore en cache */ }

  if (trop()) return res.status(429).json({ error: 'Trop de demandes' });
  try {
    const { pcm, rate } = await genererSon(texte);
    const mp3 = await enMp3(pcm, rate);
    await fichier.save(mp3, { contentType: 'audio/mpeg', resumable: false }).catch((err) => logger.warn('Voix d\'ADI : cache impossible', { error: err.message }));
    return envoyer(mp3);
  } catch (err) {
    logger.error('Voix d\'ADI : lecture impossible', { error: String(err.message).slice(0, 300) });
    return res.status(503).json({ error: 'Voix indisponible' });
  }
}

module.exports = { syntheseVocale };
