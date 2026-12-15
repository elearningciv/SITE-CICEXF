import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, AlertTriangle, ArrowLeft, ArrowRight, Briefcase, CalendarClock, CheckCircle2, Download, Eye, FileSpreadsheet,
  FileText, Hash, Loader2, Lock, MapPin, MessageCircle, Paperclip, Send, Share2, UploadCloud, X, XCircle
} from 'lucide-react';
import {
  acceptAttr, chargerDocument, compterOffre, dateLongue, deposerCandidature, envoyerPiece, estPdf, EXT_CANDIDATURE, extensionOf, formatTaille,
  lecteurPdfDisponible, lienLecture, lienOffre, MAX_DOSSIER, MAX_PIECE, MAX_PIECES, noteDuDossier, nouvelIdCandidature, offreOuverte, typeLabel,
  useOffresPubliques, verifierFichier,
  type AnnexeOffre, type InfosCandidat, type NoteCandidat, type OffreRecrutement, type VerificationDossier, usePiecesLues } from '../lib/recrutement';

/** Onglet « Recrutement » (sous Actualités) : offres du CICEXF, documents à télécharger et candidature en ligne */
export default function Recrutement({ setActiveTab }: { setActiveTab: (tab: string) => void }) {
  const { offres, chargement, indisponible } = useOffresPubliques();
  const [selection, setSelection] = useState<string | null>(() => new URLSearchParams(window.location.search).get('offre'));
  const offre = offres.find(o => o.id === selection) || null;
  const introuvable = !!selection && !chargement && !offre;

  const ouvrir = (id: string | null) => {
    setSelection(id);
    window.history.replaceState(window.history.state, '', id ? `/recrutement?offre=${encodeURIComponent(id)}` : '/recrutement');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div id="recrutement-view" className="bg-slate-50 py-10 dark:bg-slate-950 sm:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {offre ? (
          <DetailOffre offre={offre} onRetour={() => ouvrir(null)} />
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-emerald dark:text-orange-300">Recrutement</p>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Rejoignez les équipes du CICEXF</h1>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Consultez nos offres de recrutement, téléchargez les documents de chaque poste (fiche de poste, termes de référence,
              formulaires) et déposez votre candidature en ligne avec vos pièces.
            </p>

            {introuvable && (
              <p className="mt-6 flex items-start gap-2 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                Cette offre n'est plus en ligne. Retrouvez ci-dessous les offres disponibles.
              </p>
            )}

            <div className="mt-8">
              {chargement ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {[0, 1].map(i => <div key={i} className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800" />)}
                </div>
              ) : offres.length ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {offres.map(o => <CarteOffre key={o.id} offre={o} onOuvrir={() => { compterOffre(o.id, 'carte'); ouvrir(o.id); }} />)}
                </div>
              ) : (
                <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                  <Briefcase className="mx-auto h-10 w-10 text-slate-400" />
                  <p className="mt-3 font-bold text-slate-900 dark:text-white">
                    {indisponible ? 'Les offres ne peuvent pas être affichées pour le moment.' : "Aucune offre de recrutement n'est ouverte pour le moment."}
                  </p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {indisponible ? 'Réessayez dans quelques instants.' : 'Revenez bientôt : nos nouvelles offres sont publiées sur cette page.'}
                  </p>
                  <button
                    onClick={() => setActiveTab('contact')}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-emerald px-5 py-3 text-sm font-bold text-white hover:bg-brand-emerald-dark cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4" /> Nous contacter
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function BadgeStatut({ offre }: { offre: OffreRecrutement }) {
  const ouverte = offreOuverte(offre);
  return (
    <span className={`inline-flex items-center self-start rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
      ouverte ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
    }`}>
      {ouverte ? 'Candidatures ouvertes' : 'Clôturée'}
    </span>
  );
}

function CarteOffre({ offre, onOuvrir }: { offre: OffreRecrutement; onOuvrir: () => void; key?: string }) {
  const resume = offre.description.replace(/\s+/g, ' ').trim();
  return (
    <button
      onClick={onOuvrir}
      className="group flex h-full flex-col rounded-2xl bg-white p-5 text-left shadow-sm ring-1 ring-slate-200 transition hover:shadow-md hover:ring-brand-emerald dark:bg-slate-900 dark:ring-slate-800 cursor-pointer sm:p-6"
    >
      <BadgeStatut offre={offre} />
      <h2 className="mt-3 font-display text-lg font-extrabold leading-snug text-slate-900 dark:text-white">{offre.titre}</h2>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
        {offre.lieu && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {offre.lieu}</span>}
        {offre.contrat && <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {offre.contrat}</span>}
        {offre.dateLimite && <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" /> Jusqu'au {dateLongue(offre.dateLimite)}</span>}
      </div>
      {resume && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{resume}</p>}
      <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-blue group-hover:text-brand-emerald dark:text-sky-300">
        {offreOuverte(offre) ? "Voir l'offre et postuler" : "Voir l'offre"} <ArrowRight className="h-4 w-4" />
        {offre.annexes.length > 0 && (
          <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Paperclip className="h-3.5 w-3.5" /> {offre.annexes.length} document{offre.annexes.length > 1 ? 's' : ''}
          </span>
        )}
      </span>
    </button>
  );
}

/** Texte libre : paragraphes séparés par une ligne vide, lignes commençant par « - » ou « • » en liste */
function TexteOffre({ texte }: { texte: string }) {
  const blocs = texte.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
      {blocs.map((b, i) => {
        const lignes = b.split('\n').map(l => l.trim()).filter(Boolean);
        if (lignes.every(l => /^[-•*]\s+/.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lignes.map((l, j) => <li key={j}>{l.replace(/^[-•*]\s+/, '')}</li>)}
            </ul>
          );
        }
        return <p key={i} className="whitespace-pre-line">{b}</p>;
      })}
    </div>
  );
}

const IconeFichier = ({ name, className }: { name: string; className?: string }) =>
  ['xls', 'xlsx', 'ods'].includes(extensionOf(name)) ? <FileSpreadsheet className={className} /> : <FileText className={className} />;

function DetailOffre({ offre, onRetour }: { offre: OffreRecrutement; onRetour: () => void }) {
  // Pièces saisies dans l'administration, sinon celles qu'ADI a relevées dans les documents de l'offre
  const dossier = usePiecesLues(offre);
  const [partage, setPartage] = useState('');
  const [lecture, setLecture] = useState<AnnexeOffre | null>(null);
  const fermerLecture = useCallback(() => setLecture(null), []);
  const ouverte = offreOuverte(offre);
  // Page « Postuler » : bouton « Postuler », ou adresse « …#postuler » (lien donné par ADI)
  const [postuler, setPostuler] = useState(() => window.location.hash === '#postuler');
  const empile = useRef(false);

  // Vue de l'offre, pour l'administration (une seule fois par onglet)
  useEffect(() => { compterOffre(offre.id, 'vue'); }, [offre.id]);
  const compterTelechargement = useCallback(() => compterOffre(offre.id, 'telecharger'), [offre.id]);

  useEffect(() => {
    const suivre = () => setPostuler(window.location.hash === '#postuler');
    window.addEventListener('popstate', suivre);
    return () => window.removeEventListener('popstate', suivre);
  }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [postuler]);

  const adresse = () => `${window.location.pathname}${window.location.search}`;
  const allerPostuler = () => {
    compterOffre(offre.id, 'postuler');
    window.history.pushState(window.history.state, '', `${adresse()}#postuler`);
    empile.current = true;
    setPostuler(true);
  };
  const retourOffre = () => {
    if (empile.current) { empile.current = false; window.history.back(); return; }
    window.history.replaceState(window.history.state, '', adresse());
    setPostuler(false);
  };

  const consulter = (a: AnnexeOffre) => {
    compterOffre(offre.id, 'consulter');
    // Sans lecteur PDF intégré (téléphones), le document s'ouvre dans un nouvel onglet ou l'application PDF
    if (!lecteurPdfDisponible()) { window.open(lienLecture(a), '_blank', 'noopener'); return; }
    setLecture(a);
  };

  const partager = async () => {
    compterOffre(offre.id, 'partager');
    const url = lienOffre(offre.id);
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: offre.titre, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setPartage('Lien copié');
    } catch {
      setPartage(url);
    }
  };

  const infos = [
    { icon: Hash, label: 'Référence', value: offre.reference },
    { icon: MapPin, label: 'Lieu', value: offre.lieu },
    { icon: Briefcase, label: 'Type de contrat', value: offre.contrat },
    { icon: CalendarClock, label: 'Date limite de candidature', value: offre.dateLimite ? dateLongue(offre.dateLimite) : '' }
  ].filter(i => i.value);

  const carte = 'rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800';
  const listeInfos = (deuxColonnes: boolean) => infos.length > 0 && (
    <dl className={`grid gap-3 ${deuxColonnes ? 'sm:grid-cols-2' : ''}`}>
      {infos.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-emerald" />
          <div className="min-w-0">
            <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="text-sm font-bold text-slate-900 dark:text-white">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
  const boutonPostuler = (grand: boolean) => ouverte && (
    <button
      onClick={allerPostuler}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-brand-emerald font-black uppercase tracking-wide text-white shadow-sm hover:bg-brand-emerald-dark cursor-pointer ${grand ? 'w-full px-6 py-3.5 text-base' : 'px-5 py-2.5 text-sm'}`}
    >
      <Send className="h-4 w-4" /> Postuler
    </button>
  );
  const boutonPartager = (
    <button
      onClick={partager}
      className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800 cursor-pointer"
    >
      <Share2 className="h-4 w-4" /> Partager l'offre
    </button>
  );
  const messagePartage = partage && <p className="mt-2 break-all text-xs font-semibold text-emerald-700 dark:text-emerald-300">{partage}</p>;

  // Page pour postuler : la présentation de l'offre est fermée
  if (postuler && ouverte) {
    return (
      <div>
        <button onClick={retourOffre} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-blue hover:text-brand-emerald dark:text-sky-300 cursor-pointer">
          <ArrowLeft className="h-4 w-4" /> Retour à l'offre
        </button>
        <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <aside className={`${carte} p-6 lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto`}>
            <p className="text-xs font-black uppercase tracking-wide text-brand-emerald dark:text-orange-300">Postuler à l'offre</p>
            <h1 className="mt-2 font-display text-xl font-extrabold leading-snug text-slate-900 dark:text-white">{offre.titre}</h1>
            <div className="mt-4 text-sm">
              {offre.reference && <p className="text-slate-600 dark:text-slate-400">Référence : <strong className="text-slate-900 dark:text-white">{offre.reference}</strong></p>}
              {offre.dateLimite && <p className="mt-1 text-slate-600 dark:text-slate-400">Date limite : <strong className="text-slate-900 dark:text-white">{dateLongue(offre.dateLimite)}</strong></p>}
            </div>
            {dossier && (
              <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
                <p className="mb-2 font-display font-extrabold text-slate-900 dark:text-white">Pièces à fournir</p>
                <TexteOffre texte={dossier} />
              </div>
            )}
          </aside>
          <div className={`${carte} min-w-0 p-6 sm:p-8 lg:p-10`}>
            <FormulaireCandidature offre={offre} />
          </div>
        </div>
      </div>
    );
  }

  // Présentation de l'offre
  return (
    <div>
      <button onClick={onRetour} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-blue hover:text-brand-emerald dark:text-sky-300 cursor-pointer">
        <ArrowLeft className="h-4 w-4" /> Toutes les offres
      </button>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className={`${carte} min-w-0 p-6 sm:p-8 lg:p-10`}>
          <BadgeStatut offre={offre} />
          <h1 className="mt-3 font-display text-2xl font-extrabold leading-tight text-slate-900 dark:text-white sm:text-3xl">{offre.titre}</h1>

          {/* Écrans étroits : les informations et les boutons sous le titre (sur grand écran, ils sont dans la colonne de droite) */}
          <div className="mt-6 lg:hidden">
            {listeInfos(true)}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              {boutonPostuler(false)}
              {boutonPartager}
            </div>
            {messagePartage}
          </div>

          {offre.description && (
            <section className="mt-8">
              <h2 className="mb-3 font-display text-lg font-extrabold text-slate-900 dark:text-white">Description du poste</h2>
              <TexteOffre texte={offre.description} />
            </section>
          )}

          {offre.annexes.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 font-display text-lg font-extrabold text-slate-900 dark:text-white">Documents à télécharger</h2>
              <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl ring-1 ring-slate-200 dark:divide-slate-800 dark:ring-slate-800">
                {offre.annexes.map(a => (
                  <li key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300">
                        <IconeFichier name={a.name} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white" title={a.name}>{a.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{a.type} · {formatTaille(a.size)}</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row">
                      {estPdf(a.name) && (
                        <button
                          onClick={() => consulter(a)}
                          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-brand-blue ring-1 ring-brand-blue/30 hover:bg-sky-50 dark:text-sky-300 dark:ring-sky-800 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="h-4 w-4" /> Consulter
                        </button>
                      )}
                      <a
                        href={a.url}
                        rel="noopener"
                        onClick={compterTelechargement}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-dark"
                      >
                        <Download className="h-4 w-4" /> Télécharger
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {dossier && (
            <section className="mt-8">
              <h2 className="mb-3 font-display text-lg font-extrabold text-slate-900 dark:text-white">Dossier de candidature</h2>
              <TexteOffre texte={dossier} />
            </section>
          )}

          <div className="mt-10 border-t border-slate-200 pt-6 dark:border-slate-800">
            {ouverte ? (
              <div className="mx-auto max-w-md text-center">
                {boutonPostuler(true)}
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Les candidatures se déposent uniquement sur la plateforme du CICEXF.</p>
              </div>
            ) : (
              <div className="text-center">
                <CalendarClock className="mx-auto h-9 w-9 text-slate-400" />
                <p className="mt-3 font-bold text-slate-900 dark:text-white">Les candidatures pour cette offre sont closes.</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Consultez nos autres offres ou revenez bientôt.</p>
              </div>
            )}
          </div>
        </div>

        {/* Grand écran : colonne de droite qui reste visible */}
        <aside className={`${carte} hidden space-y-4 p-6 lg:sticky lg:top-28 lg:block`}>
          {listeInfos(false)}
          {boutonPostuler(true)}
          <div className="flex flex-col">{boutonPartager}{messagePartage}</div>
        </aside>
      </div>

      {lecture && <LecteurDocument annexe={lecture} onFermer={fermerLecture} onTelecharger={compterTelechargement} />}
    </div>
  );
}

function LecteurDocument({ annexe, onFermer, onTelecharger }: { annexe: AnnexeOffre; onFermer: () => void; onTelecharger: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let actif = true;
    let objet: string | null = null;
    chargerDocument(annexe)
      .then((blob) => { if (!actif) return; objet = URL.createObjectURL(blob); setUrl(objet); })
      .catch((e) => { console.error('Lecture du document :', e); if (actif) setErreur(true); });
    return () => { actif = false; if (objet) URL.revokeObjectURL(objet); };
  }, [annexe]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer(); };
    window.addEventListener('keydown', touche);
    const avant = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', touche); document.body.style.overflow = avant; };
  }, [onFermer]);

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 p-2 sm:p-6" role="dialog" aria-modal="true" aria-label={annexe.name} onClick={onFermer}>
      <div className="flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <p className="min-w-0 truncate text-sm font-bold text-slate-900 dark:text-white" title={annexe.name}>{annexe.name}</p>
          <div className="flex shrink-0 items-center gap-2">
            <a href={annexe.url} rel="noopener" onClick={onTelecharger} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-3 py-2 text-xs font-bold text-white hover:bg-brand-blue-dark">
              <Download className="h-4 w-4" /> <span className="hidden sm:inline">Télécharger</span>
            </a>
            <button onClick={onFermer} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800 cursor-pointer">
              <X className="h-4 w-4" /> Fermer
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 bg-slate-100 dark:bg-slate-950">
          {url ? (
            <iframe src={url} title={annexe.name} className="h-full w-full" />
          ) : erreur ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <AlertCircle className="h-8 w-8 text-amber-600" />
              <p className="font-bold text-slate-900 dark:text-white">Le document ne peut pas être affiché ici pour le moment.</p>
              <a href={annexe.url} rel="noopener" onClick={onTelecharger} className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-dark">
                <Download className="h-4 w-4" /> Télécharger le document
              </a>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin" /> Ouverture du document…
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const VIDE: InfosCandidat = { nom: '', prenoms: '', email: '', telephone: '', ville: '', message: '' };

const ICONE_PIECE = {
  presente: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />,
  absente: <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />,
  incomplete: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
};
const LIBELLE_PIECE = { presente: 'Présente', absente: 'Manquante', incomplete: 'Incomplète' };

/** Résultat du contrôle des pièces par ADI : ce qui est présent, ce qui manque */
function ControlePieces({ verification, aRevoir }: { verification: VerificationDossier; aRevoir: boolean }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 dark:border-red-900 dark:bg-red-950/30 sm:p-5" role="alert">
      <p className="flex items-center gap-2 font-display text-base font-extrabold text-red-800 dark:text-red-200">
        <Lock className="h-5 w-5 shrink-0" /> ADI a vérifié votre dossier : il manque des pièces
      </p>
      <p className="mt-1 text-sm text-red-900/80 dark:text-red-200/80">
        Vous ne pouvez pas encore postuler. Ajoutez les pièces manquantes (dans un nouveau fichier, ou en remplaçant votre PDF ou votre ZIP par une version complète), puis envoyez de nouveau votre candidature.
      </p>
      <ul className="mt-3 space-y-2">
        {verification.pieces.map((p, i) => (
          <li key={i} className="flex items-start gap-2 rounded-xl bg-white/80 px-3 py-2 text-sm dark:bg-slate-900/60">
            {ICONE_PIECE[p.statut]}
            <span className="min-w-0">
              <span className="font-bold text-slate-900 dark:text-white">{p.piece}</span>
              <span className={`ml-2 text-xs font-bold ${p.statut === 'presente' ? 'text-emerald-700 dark:text-emerald-300' : p.statut === 'absente' ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300'}`}>
                {LIBELLE_PIECE[p.statut]}
              </span>
              {(p.remarque || p.document) && (
                <span className="block text-xs text-slate-600 dark:text-slate-400">{p.remarque || p.document}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {verification.illisibles.length > 0 && (
        <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-bold">Documents que l'assistante n'a pas pu lire :</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {verification.illisibles.map((d, i) => <li key={i}>{d.nom} : {d.raison}</li>)}
          </ul>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
        Astuce : donnez à chaque fichier le nom de la pièce qu'il contient (par exemple « Lettre de motivation.pdf »).
      </p>
      {aRevoir && (
        <p className="mt-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          Votre dossier a changé : envoyez votre candidature pour qu'ADI le vérifie de nouveau.
        </p>
      )}
    </div>
  );
}

const nombre = (n: number) => String(n).replace('.', ',');

/** Après l'envoi : message d'attente, puis la note du dossier */
function ResultatNote({ note, email }: { note: NoteCandidat | null | 'attente'; email: string }) {
  const cadre = 'mx-auto mt-5 max-w-2xl rounded-2xl p-5 text-left text-sm leading-relaxed ring-1 sm:p-6';
  if (note === 'attente') {
    return (
      <div className={`${cadre} bg-brand-blue/5 text-slate-700 ring-brand-blue/15 dark:bg-sky-400/10 dark:text-slate-200 dark:ring-sky-400/20`} role="status" aria-live="polite">
        <p className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-brand-blue dark:text-sky-300" /> Veuillez patienter : votre candidature est en cours de validation.
        </p>
        <p className="mt-2">
          ADI lit votre dossier et l'évalue selon les critères demandés par le CICEXF. Cela prend en général moins d'une minute : ne fermez pas cette page.
        </p>
      </div>
    );
  }
  if (!note) {
    return (
      <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        Le cabinet étudiera votre dossier et vous contactera à l'adresse {email} ou par téléphone si votre profil est retenu.
      </p>
    );
  }
  const atteint = note.atteint === true;
  return (
    <div className={`${cadre} ${atteint ? 'bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-100 dark:ring-emerald-900' : 'bg-slate-50 text-slate-800 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700'}`} role="status" aria-live="polite">
      <p className="text-base">
        Après analyse de votre dossier, vous obtenez <strong className="text-lg">{nombre(note.note)}/{note.sur}</strong>.
      </p>
      {note.nonRemplis.length > 0 && (
        <div className="mt-2">
          <p>D'après votre dossier, {note.nonRemplis.length > 1 ? 'ces critères éliminatoires ne sont pas remplis' : "ce critère éliminatoire n'est pas rempli"} :</p>
          <ul className="mt-1 list-disc pl-5">{note.nonRemplis.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      )}
      {note.pertes.length > 0 && (
        <div className="mt-3">
          <p className="font-bold">Ce qui vous a fait perdre des points :</p>
          <ul className="mt-1 space-y-0.5">
            {note.pertes.map((x, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden="true">–</span>
                <span>{x.raison} <span className="whitespace-nowrap font-semibold">(−{nombre(x.points)} point{x.points > 1 ? 's' : ''})</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {note.seuil !== null ? (
        <p className="mt-2">
          Le minimum demandé pour cette offre est de <strong>{nombre(note.seuil)}/{note.sur}</strong>.{' '}
          {atteint
            ? 'Votre dossier atteint ce minimum : vous serez contacté pour la suite de la sélection.'
            : note.nonRemplis.length > 0
              ? 'Seuls les candidats qui remplissent tous les critères éliminatoires et atteignent ce minimum seront contactés.'
              : "Votre note n'atteint pas ce minimum. Seuls les candidats qui l'atteignent seront contactés."}
        </p>
      ) : (
        <p className="mt-2">Le cabinet contactera les candidats retenus pour la suite de la sélection.</p>
      )}
      <p className="mt-3 text-xs opacity-80">
        Cette note est établie à partir d'une évaluation entre les termes de référence et les informations que vous avez fournies.
      </p>
    </div>
  );
}

function FormulaireCandidature({ offre }: { offre: OffreRecrutement }) {
  const dossier = usePiecesLues(offre);
  const [infos, setInfos] = useState<InfosCandidat>(VIDE);
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [accord, setAccord] = useState(false);
  const [piege, setPiege] = useState('');
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [refus, setRefus] = useState<string[]>([]);
  const [etape, setEtape] = useState<'envoi' | 'verification' | null>(null);
  const [progression, setProgression] = useState(0);
  const [erreurEnvoi, setErreurEnvoi] = useState('');
  const [envoye, setEnvoye] = useState<VerificationDossier | null | false>(false);
  // Note d'ADI, calculée juste après l'envoi : « attente » pendant la notation, null si elle n'a pas pu se faire
  const [note, setNote] = useState<NoteCandidat | null | 'attente'>('attente');
  // Contrôle des pièces refusé : l'envoi reste bloqué tant que le dossier n'a pas changé
  const [controle, setControle] = useState<VerificationDossier | null>(null);
  const [verrou, setVerrou] = useState(false);
  const [survol, setSurvol] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const haut = useRef<HTMLDivElement>(null);
  const zoneControle = useRef<HTMLDivElement>(null);
  // Une même candidature pendant les essais successifs : les documents déjà envoyés ne repartent pas
  const [candId] = useState(nouvelIdCandidature);
  const envoyes = useRef(new Map<File, string>());

  const total = useMemo(() => fichiers.reduce((s, f) => s + f.size, 0), [fichiers]);
  const occupe = etape !== null;
  const set = (k: keyof InfosCandidat) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setInfos(v => ({ ...v, [k]: e.target.value }));
    if (erreurs[k]) setErreurs(v => ({ ...v, [k]: '' }));
  };

  const ajouter = (liste: FileList | null) => {
    if (!liste) return;
    const nouveaux: File[] = [];
    const rejets: string[] = [];
    for (const f of Array.from(liste)) {
      const err = verifierFichier(f, EXT_CANDIDATURE, MAX_PIECE);
      if (err) rejets.push(err);
      else if (fichiers.some(x => x.name === f.name && x.size === f.size)) continue;
      else nouveaux.push(f);
    }
    const place = MAX_PIECES - fichiers.length;
    if (nouveaux.length > place) rejets.push(`${MAX_PIECES} documents au maximum : réunissez certaines pièces dans un même PDF ou dans un fichier ZIP.`);
    const ajoutes = nouveaux.slice(0, Math.max(0, place));
    const nouveauTotal = total + ajoutes.reduce((s, f) => s + f.size, 0);
    if (nouveauTotal > MAX_DOSSIER) {
      rejets.push(`Le dossier ne doit pas dépasser ${formatTaille(MAX_DOSSIER)} au total : compressez les fichiers les plus lourds.`);
    } else if (ajoutes.length) {
      setFichiers(v => [...v, ...ajoutes]);
      setErreurs(v => ({ ...v, fichiers: '' }));
      setVerrou(false);
    }
    setRefus(rejets);
  };

  const retirer = (i: number) => {
    setFichiers(v => v.filter((_, j) => j !== i));
    setVerrou(false);
  };

  const valider = () => {
    const e: Record<string, string> = {};
    if (!infos.nom.trim()) e.nom = 'Indiquez votre nom.';
    if (!infos.prenoms.trim()) e.prenoms = 'Indiquez vos prénoms.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(infos.email.trim())) e.email = 'Indiquez une adresse e-mail valide.';
    if (infos.telephone.replace(/\D/g, '').length < 8) e.telephone = 'Indiquez un numéro de téléphone joignable.';
    if (!fichiers.length) e.fichiers = 'Ajoutez vos documents (CV, lettre de motivation, annexes…).';
    if (!accord) e.accord = 'Votre accord est nécessaire pour étudier votre candidature.';
    setErreurs(e);
    return Object.keys(e).length === 0;
  };

  const envoyer = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (occupe || verrou) return;
    setErreurEnvoi('');
    if (!valider()) return;
    if (piege) { setEnvoye(null); setNote(null); return; } // robot : on ne garde rien
    try {
      // 1. Envoi des documents qui ne sont pas encore partis
      setEtape('envoi');
      const aEnvoyer = fichiers.filter(f => !envoyes.current.has(f));
      const volume = aEnvoyer.reduce((s, f) => s + f.size, 0) || 1;
      let fait = 0;
      setProgression(0);
      for (const f of aEnvoyer) {
        const path = await envoyerPiece(offre.id, candId, f, (n) => setProgression(Math.min(99, Math.round(((fait + n) / volume) * 100))));
        envoyes.current.set(f, path);
        fait += f.size;
      }
      // 2. Vérification des pièces par ADI, puis enregistrement si le dossier est complet
      setEtape('verification');
      const r = await deposerCandidature(offre, candId, infos, fichiers.map(f => ({ path: envoyes.current.get(f)!, name: f.name })));
      if (r.resultat === 'incomplet' && r.verification) {
        setControle(r.verification);
        setVerrou(true);
        setTimeout(() => zoneControle.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
        return;
      }
      setEnvoye(r.verification);
      setTimeout(() => haut.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      // 3. Pendant que le candidat patiente, ADI note son dossier avec la grille de l'offre
      setNote('attente');
      noteDuDossier(candId).then(setNote);
    } catch (e) {
      setErreurEnvoi(e instanceof Error ? e.message : "Votre candidature n'a pas pu être envoyée. Réessayez.");
    } finally {
      setEtape(null);
    }
  };

  if (envoye !== false) {
    return (
      <div ref={haut} className="text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="mt-3 font-display text-xl font-extrabold text-slate-900 dark:text-white">Votre candidature a bien été envoyée</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Merci, {infos.prenoms.trim() || infos.nom.trim()}. Votre dossier pour le poste « {offre.titre} » ({fichiers.length} document{fichiers.length > 1 ? 's' : ''}) est enregistré.
        </p>
        <ResultatNote note={note} email={infos.email.trim()} />
        {envoye?.statut === 'complet' && envoye.pieces.length > 0 && (
          <p className="mx-auto mt-3 inline-block rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            ADI a vérifié votre dossier : toutes les pièces demandées sont présentes.
          </p>
        )}
      </div>
    );
  }

  const champ = (k: keyof InfosCandidat, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`cand-${k}`} className="mb-1.5 block">{label}</label>
      <input id={`cand-${k}`} value={infos[k]} onChange={set(k)} className={erreurs[k] ? 'border-red-500' : ''} {...props} />
      {erreurs[k] && <p className="mt-1 text-xs font-semibold text-red-600">{erreurs[k]}</p>}
    </div>
  );

  return (
    <div ref={haut}>
      <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">Votre candidature</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Renseignez vos coordonnées et joignez toutes les pièces demandées{dossier ? ' (voir « Pièces à fournir »)' : ''}.
        Les candidatures se déposent uniquement ici, sur la plateforme du CICEXF.
      </p>

      <form onSubmit={envoyer} noValidate className="pro-form mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {champ('nom', 'Nom *', { autoComplete: 'family-name', maxLength: 120 })}
          {champ('prenoms', 'Prénoms *', { autoComplete: 'given-name', maxLength: 160 })}
          {champ('email', 'Adresse e-mail *', { type: 'email', autoComplete: 'email', maxLength: 200 })}
          {champ('telephone', 'Téléphone (WhatsApp) *', { type: 'tel', autoComplete: 'tel', maxLength: 40, placeholder: '+225 07 00 00 00 00' })}
        </div>
        {champ('ville', 'Ville et pays de résidence', { maxLength: 120, placeholder: 'Ex. : Abidjan, Côte d\'Ivoire' })}
        <div>
          <label htmlFor="cand-message" className="mb-1.5 block">Message au recruteur (facultatif)</label>
          <textarea id="cand-message" value={infos.message} onChange={set('message')} maxLength={4000} placeholder="Présentez-vous en quelques lignes : votre parcours, vos motivations, votre disponibilité." />
        </div>

        {/* Champ invisible : seuls les robots le remplissent */}
        <input type="text" name="site_web" value={piege} onChange={e => setPiege(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

        <div>
          <p className="mb-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">Vos documents *</p>
          <p className="mb-2 rounded-xl bg-brand-blue/5 p-3 text-xs text-slate-700 ring-1 ring-brand-blue/15 dark:bg-sky-400/10 dark:text-slate-300 dark:ring-sky-400/20">
            Déposez vos pièces en plusieurs fichiers, ou en un seul (un PDF qui regroupe tout, ou un fichier ZIP).
            Au moment de l'envoi, <strong>ADI vérifie que toutes les pièces demandées sont dans votre dossier</strong> : s'il en manque une, l'envoi est bloqué et vous voyez ce qui manque.
          </p>
          <div
            onDragOver={e => { e.preventDefault(); setSurvol(true); }}
            onDragLeave={() => setSurvol(false)}
            onDrop={e => { e.preventDefault(); setSurvol(false); if (!occupe) ajouter(e.dataTransfer.files); }}
            onClick={() => { if (!occupe) input.current?.click(); }}
            role="button"
            tabIndex={0}
            onKeyDown={e => { if (!occupe && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); input.current?.click(); } }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              survol ? 'border-brand-emerald bg-emerald-50/60 dark:bg-emerald-950/20'
                : erreurs.fichiers ? 'border-red-400' : 'border-slate-300 hover:border-brand-emerald dark:border-slate-700'
            }`}
          >
            <UploadCloud className="h-8 w-8 text-brand-emerald" />
            <span className="text-sm font-bold text-slate-900 dark:text-white">Glissez vos fichiers ici ou cliquez pour les choisir</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              PDF, Word, Excel, PowerPoint, photos ou ZIP · {formatTaille(MAX_PIECE)} par fichier · {MAX_PIECES} fichiers et {formatTaille(MAX_DOSSIER)} au total
            </span>
            <input
              ref={input}
              type="file"
              multiple
              accept={acceptAttr(EXT_CANDIDATURE)}
              onChange={e => { ajouter(e.target.files); e.target.value = ''; }}
              className="hidden"
            />
          </div>
          {erreurs.fichiers && <p className="mt-1 text-xs font-semibold text-red-600">{erreurs.fichiers}</p>}
          {refus.length > 0 && (
            <ul className="mt-2 space-y-1 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              {refus.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          )}
          {fichiers.length > 0 && (
            <ul className="mt-3 space-y-2">
              {fichiers.map((f, i) => (
                <li key={`${f.name}-${f.size}`} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                  <span className="flex min-w-0 items-center gap-2">
                    <IconeFichier name={f.name} className="h-4 w-4 shrink-0 text-slate-500" />
                    <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200" title={f.name}>{f.name}</span>
                    <span className="shrink-0 text-xs text-slate-500">{typeLabel(f.name)} · {formatTaille(f.size)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => retirer(i)}
                    disabled={occupe}
                    aria-label={`Retirer ${f.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-red-600 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {controle && (
          <div ref={zoneControle}>
            <ControlePieces verification={controle} aRevoir={!verrou} />
          </div>
        )}

        <div>
          <label className="flex items-start gap-3 !font-normal">
            <input type="checkbox" checked={accord} onChange={e => { setAccord(e.target.checked); setErreurs(v => ({ ...v, accord: '' })); }} className="mt-1 h-4 w-4 shrink-0 accent-[#003b6f]" />
            <span className="text-sm text-slate-700 dark:text-slate-300">
              J'accepte que le CICEXF conserve ces informations et documents pour étudier ma candidature et me recontacter
              (voir notre <a href="/confidentialite" target="_blank" rel="noopener" className="font-semibold text-brand-blue underline dark:text-sky-300">politique de confidentialité</a>).
              Je certifie que les informations de mon dossier sont exactes : elles pourront être vérifiées.
            </span>
          </label>
          {erreurs.accord && <p className="mt-1 text-xs font-semibold text-red-600">{erreurs.accord}</p>}
        </div>

        {erreurEnvoi && (
          <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {erreurEnvoi}
          </p>
        )}

        <button
          type="submit"
          disabled={occupe || verrou}
          className={`inline-flex w-full items-center justify-center gap-2 px-6 py-3 text-white disabled:cursor-not-allowed sm:w-auto ${
            verrou ? 'bg-slate-400 dark:bg-slate-700' : 'bg-brand-emerald hover:bg-brand-emerald-dark disabled:opacity-80 cursor-pointer'
          }`}
        >
          {etape === 'envoi'
            ? <><Loader2 className="h-4 w-4 animate-spin" /> Envoi de vos documents… {progression} %</>
            : etape === 'verification'
              ? <><Loader2 className="h-4 w-4 animate-spin" /> ADI vérifie votre dossier…</>
              : verrou
                ? <><Lock className="h-4 w-4" /> Envoi bloqué : pièce manquante</>
                : <><Send className="h-4 w-4" /> Envoyer ma candidature</>}
        </button>
        {etape === 'verification' && (
          <p className="text-xs text-slate-500 dark:text-slate-400">La vérification prend en général moins d'une minute. Ne fermez pas cette page.</p>
        )}
      </form>
    </div>
  );
}
