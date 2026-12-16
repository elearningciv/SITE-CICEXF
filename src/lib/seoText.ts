// Shared by the site and by the build (one static HTML page per formation, article, case study...):
// the address of each detailed page and small corrections of how texts are shown.
// No React, no browser API here: this file also runs in Node during the build.

/** Lower case, no accents, words joined by dashes (for page addresses) */
export function slugify(text: string): string {
  return String(text || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
    .replace(/-+$/g, '');
}

/** Spelling mistakes seen in titles entered in the administration */
export function corrigerTitre(title: string): string {
  return String(title || '')
    .replace(/\bCERIFICATION\b/g, 'CERTIFICATION')
    .replace(/\bCerification\b/g, 'Certification')
    .replace(/\bcerification\b/g, 'certification')
    .replace(/\bEVALUATION\b/g, 'ÉVALUATION')
    .replace(/\bREDEVABILITE\b/g, 'REDEVABILITÉ')
    .replace(/\bSECURITE\b/g, 'SÉCURITÉ')
    // Searched words: « cybersécurité », not « sécurité informatique »
    .replace(/\bS[EÉ]CURIT[EÉ] INFORMATIQUE\b/g, 'CYBERSÉCURITÉ')
    .replace(/\b[Ss][eé]curit[eé] informatique\b/g, (m) => (m[0] === 'S' ? 'Cybersécurité' : 'cybersécurité'))
    .trim();
}

/** « 12 Heure » → « 12 heures », « 08 Heures » → « 8 heures » */
export function dureeLisible(duration: string): string {
  const d = String(duration || '').trim();
  const m = /^0*(\d+(?:[.,]\d+)?)\s*(heures?|h|jours?|semaines?|mois)\b\.?\s*(.*)$/i.exec(d);
  if (!m) return d;
  const n = m[1].replace('.', ',');
  const unite = m[2].toLowerCase();
  const pluriel = parseFloat(m[1].replace(',', '.')) > 1;
  const mot = unite === 'h' || unite.startsWith('heure') ? (pluriel ? 'heures' : 'heure')
    : unite.startsWith('jour') ? (pluriel ? 'jours' : 'jour')
      : unite.startsWith('semaine') ? (pluriel ? 'semaines' : 'semaine')
        : 'mois';
  return `${n} ${mot}${m[3] ? ` ${m[3]}` : ''}`;
}

/** A price without any amount (« FCFA » alone) is shown as « Sur devis » */
export function prixLisible(price: string): string {
  const p = String(price || '').trim();
  return /\d/.test(p) ? p : 'Sur devis';
}

/** Amount in FCFA for structured data, or null when the price is on request */
export function montantPrix(price: string): number | null {
  const digits = String(price || '').replace(/[^\d]/g, '');
  const n = digits ? parseInt(digits, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Hours of a duration (« 18 heures » → 18), for structured data */
export function heuresDuree(duration: string): number | null {
  const m = /(\d+(?:[.,]\d+)?)\s*(heures?|h)\b/i.exec(String(duration || ''));
  return m ? parseFloat(m[1].replace(',', '.')) : null;
}

interface AvecTitre { id: string; slug?: string; title: string }

/** Address of a formation page: /formations/<slug> */
export function slugFormation(f: AvecTitre): string {
  return slugify(corrigerTitre(f.title)) || slugify(f.slug || '') || slugify(f.id);
}
export const cheminFormation = (f: AvecTitre) => `/formations/${slugFormation(f)}`;

/** Finds the formation of an address (slug, former slug or identifier) */
export function formationParAdresse<T extends AvecTitre>(formations: T[], cle: string | null | undefined): T | undefined {
  if (!cle) return undefined;
  const c = decodeURIComponent(String(cle)).toLowerCase();
  return formations.find(f => f.id === cle || f.slug === cle || slugFormation(f) === c || (f.slug && slugify(f.slug) === c));
}

/** Pages of expertise poles, case studies and articles use their identifier (stable, already unique) */
export const cheminPole = (d: { id: string }) => `/accompagnement/${encodeURIComponent(d.id)}`;
export const cheminRealisation = (p: { id: string }) => `/realisations/${encodeURIComponent(p.id)}`;
export const cheminArticle = (p: { id: string }) => `/actualites/${encodeURIComponent(p.id)}`;

/**
 * Articles generated from a formation (identifier « p-f-<formation> ») repeat its description:
 * their reference address is the formation page (no duplicate content for search engines).
 */
export function formationDeLArticle<T extends AvecTitre>(post: { id: string; title: string }, formations: T[]): T | undefined {
  const m = /^p-(?:f-)+(.+)$/.exec(post.id);
  if (m) {
    const f = formations.find(x => x.id === m[1] || x.id === `f-${m[1]}` || `f-${x.id}` === m[1]);
    if (f) return f;
  }
  return undefined;
}

/** Plain text of an HTML or Markdown-like content, for descriptions */
export function texteSimple(html: string, max = 0): string {
  const t = String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_>`]+/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!max || t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).replace(/[\s,;:.–-]+$/, '')}…`;
}

/** How a formation entered in the administration is shown (spelling, duration, price) */
export function normaliserFormation<T extends { title: string; duration?: string; price?: string }>(f: T): T {
  return { ...f, title: corrigerTitre(f.title), duration: dureeLisible(f.duration || ''), price: prixLisible(f.price || '') };
}

/** « en présentiel », « en ligne », « hybride » (after the word « Formation ») */
export const modaliteLisible = (m: string) => (/^pr[ée]sentiel$/i.test(m) ? 'en présentiel' : /^en ligne$/i.test(m) ? 'en ligne' : String(m || '').toLowerCase());

/** Page title of at most `max` characters, cut between two words, followed by « | CICEXF » */
export function titreCourt(t: string, max = 70, suffixe = ' | CICEXF'): string {
  const libre = max - suffixe.length;
  if (t.length <= libre) return `${t}${suffixe}`;
  const cut = t.slice(0, libre - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), libre - 15)).replace(/[\s,;:(–-]+$/, '')}…${suffixe}`;
}
