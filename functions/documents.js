// Lecture des documents envoyés par les visiteurs (dossiers de candidature, pièces jointes à ADI) :
//  - PDF et photos passent tels quels à Gemini, qui lit aussi les documents scannés ;
//  - Word (.docx), Excel (.xlsx), PowerPoint (.pptx) et OpenDocument sont convertis en texte ;
//  - une archive ZIP est ouverte et chacun de ses documents est lu de la même façon.
// Le type d'un fichier est reconnu à son contenu, pas seulement à son nom.
const JSZip = require('jszip');
const { logger } = require('firebase-functions');

const MAX_TEXTE = 60000;
const MAX_ENTREES_ZIP = 40;
const MAX_DECOMPRESSE = 60 * 1024 * 1024;

const propre = (t) => String(t || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

/** Type réel d'un fichier d'après ses premiers octets */
function signature(buf) {
  if (!buf || buf.length < 4) return null;
  if (buf[0] === 0x89 && buf.subarray(1, 4).toString('latin1') === 'PNG') return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 3 || buf[2] === 5)) return 'zip';
  if (buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0) return 'ole';
  // Some PDF files start with a few bytes before their header
  if (buf.subarray(0, 1024).toString('latin1').includes('%PDF-')) return 'pdf';
  return null;
}

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** Texte d'un fichier XML Office ou OpenDocument, sans balises */
const texteXml = (xml) => String(xml)
  .replace(/<\/(w:p|a:p|text:p|text:h|si|row|table:table-row)>/g, '\n')
  .replace(/<(w:tab|text:tab)\s*\/>/g, ' ')
  .replace(/<\/(c|table:table-cell)>/g, ' | ')
  .replace(/<[^>]+>/g, '')
  .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#'
    ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
    : ENTITES[e] || m));

async function texteEntrees(zip, motif) {
  const noms = Object.keys(zip.files).filter((n) => motif.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const textes = [];
  for (const n of noms) textes.push(texteXml(await zip.file(n).async('string')));
  return propre(textes.join('\n\n')).slice(0, MAX_TEXTE);
}

/** Document Office ou OpenDocument (archive ZIP de fichiers XML), ou null si c'est une archive ordinaire */
async function texteBureautique(zip, buf) {
  if (zip.file('word/document.xml')) {
    const { value } = await require('mammoth').extractRawText({ buffer: buf });
    return { type: 'Word', texte: propre(value).slice(0, MAX_TEXTE) };
  }
  if (zip.file('xl/workbook.xml')) return { type: 'Excel', texte: await texteEntrees(zip, /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/) };
  if (zip.file('ppt/presentation.xml')) return { type: 'PowerPoint', texte: await texteEntrees(zip, /^ppt\/slides\/slide\d+\.xml$/) };
  if (zip.file('content.xml') && zip.file('mimetype')) return { type: 'OpenDocument', texte: await texteEntrees(zip, /^content\.xml$/) };
  return null;
}

// Fichiers ajoutés par les systèmes (macOS, Windows), sans intérêt
const PARASITE = /(^|\/)(__MACOSX\/|\._|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i;

/**
 * Lit un fichier et renvoie ses documents, chacun sous l'une de ces formes :
 *   { nom, mime, donnees }  PDF ou image, à transmettre tel quel
 *   { nom, texte }          contenu converti en texte
 *   { nom, illisible }      raison pour laquelle le document n'a pas pu être lu
 */
async function lireFichier(buf, nom, profondeur = 0) {
  const sig = signature(buf);
  if (sig === 'pdf') return [{ nom, mime: 'application/pdf', donnees: buf }];
  if (sig === 'png' || sig === 'jpeg' || sig === 'webp') return [{ nom, mime: `image/${sig}`, donnees: buf }];
  if (sig === 'ole') return [{ nom, illisible: 'ancien format Word, Excel ou PowerPoint (.doc, .xls, .ppt) : il faut l\'enregistrer en PDF ou en .docx' }];
  if (sig === 'zip') {
    let zip;
    try {
      zip = await JSZip.loadAsync(buf);
    } catch (err) {
      return [{ nom, illisible: 'fichier compressé endommagé' }];
    }
    try {
      const doc = await texteBureautique(zip, buf);
      if (doc) return [doc.texte ? { nom, texte: doc.texte } : { nom, illisible: `document ${doc.type} sans texte lisible` }];
    } catch (err) {
      logger.warn('Document bureautique illisible', { nom, error: err.message });
      return [{ nom, illisible: 'document endommagé : il faut l\'enregistrer en PDF' }];
    }
    if (profondeur >= 2) return [{ nom, illisible: 'archive ZIP placée dans une autre archive ZIP' }];
    const entrees = Object.values(zip.files).filter((f) => !f.dir && !PARASITE.test(f.name));
    if (!entrees.length) return [{ nom, illisible: 'archive ZIP vide' }];
    // Taille annoncée par l'archive : une archive qui se décompresse en un volume énorme n'est pas ouverte
    const decompresse = entrees.reduce((s, f) => s + (Number(f._data && f._data.uncompressedSize) || 0), 0);
    if (decompresse > MAX_DECOMPRESSE) return [{ nom, illisible: 'archive trop volumineuse une fois décompressée' }];
    const docs = [];
    for (const f of entrees.slice(0, MAX_ENTREES_ZIP)) {
      const contenu = await f.async('nodebuffer');
      docs.push(...await lireFichier(contenu, `${nom} › ${f.name}`, profondeur + 1));
    }
    if (entrees.length > MAX_ENTREES_ZIP) docs.push({ nom, illisible: `seuls les ${MAX_ENTREES_ZIP} premiers documents de l'archive ont été lus` });
    return docs;
  }
  if (/\.(txt|csv)$/i.test(nom)) return [{ nom, texte: propre(buf.toString('utf8')).slice(0, MAX_TEXTE) }];
  return [{ nom, illisible: 'format non reconnu (formats lus : PDF, Word .docx, Excel .xlsx, PowerPoint .pptx, photo JPG ou PNG, ZIP)' }];
}

/** Parties Gemini d'une liste de documents, chacun précédé de son nom */
function partiesDocuments(docs) {
  const parts = [];
  docs.forEach((d, i) => {
    parts.push({ text: `--- Document ${i + 1} : « ${d.nom} » ---` });
    if (d.illisible) parts.push({ text: `(Document illisible : ${d.illisible}.)` });
    else if (d.texte !== undefined) parts.push({ text: d.texte || '(Aucun texte.)' });
    else parts.push({ inlineData: { mimeType: d.mime, data: d.donnees.toString('base64') } });
  });
  return parts;
}

module.exports = { lireFichier, partiesDocuments, signature };
