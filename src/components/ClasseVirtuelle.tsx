import { Suspense, lazy, useEffect, useState } from 'react';
import {
  AlertCircle, ArrowRight, CalendarDays, CalendarPlus, CheckCircle2, Circle, Clock, Copy, DoorOpen, Hand, Headphones, Info, Loader2,
  MessageCircle, Mic, MonitorUp, RefreshCw, ShieldCheck, UserCog, Users, Video, Wifi
} from 'lucide-react';
import { TAB_PATHS } from '../seo';
import { appliquerSeo, lienInterne } from '../lib/pageSeo';
import {
  chargerClasse, delaiAvant, entrerDansLaSalle, etatClasse, etatSeance, heureLisible, jourCourt, lienAgenda, lienClasse, lienWhatsApp,
  invitation, MENTION_FUSEAU, OUVERTURE_AVANT_MIN, salleOuverte, seanceDuMoment, seanceLisible, seancesTriees, titreClasse,
  useMaintenant, type ClassePublique, type EtatClasse
} from '../lib/classeVirtuelle';
import { enregistrementPossible } from '../lib/enregistreur';
import type { RaisonSortie } from './SalleVisio';

const SalleVisio = lazy(() => import('./SalleVisio'));

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const CLE_NOM = 'cicexf_nom_visio';
const carte = 'rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800';
const SEO_CLASSE = {
  titre: 'Classe virtuelle CICEXF : formations en visioconférence',
  description: 'Classe virtuelle du CICEXF : suivez votre formation en direct, depuis un ordinateur ou un téléphone, avec le lien reçu.'
};

function lireSelection() {
  const p = new URLSearchParams(window.location.search);
  return { id: p.get('classe'), cle: p.get('animateur') };
}

/**
 * Page de la classe virtuelle : elle ne s'ouvre qu'avec le lien envoyé par le CICEXF (pas d'onglet
 * dans le menu, page hors des résultats de recherche). La visio se déroule dans le site.
 */
export default function ClasseVirtuelle({ setActiveTab }: { setActiveTab: (tab: string) => void }) {
  const [{ id, cle }] = useState(lireSelection);
  const [essai, setEssai] = useState(0);
  const [etat, setEtat] = useState<
    | { t: 'chargement' }
    | { t: 'introuvable' }
    | { t: 'erreur' }
    | { t: 'ok'; classe: ClassePublique; animateur: boolean; configure: boolean; decalage: number }
  >({ t: 'chargement' });

  useEffect(() => {
    if (!id) return;
    let actif = true;
    setEtat({ t: 'chargement' });
    chargerClasse(id, cle)
      .then(r => actif && setEtat({ t: 'ok', classe: r.classe, animateur: r.animateur, configure: r.configure, decalage: (r.maintenant || Date.now()) - Date.now() }))
      .catch(e => actif && setEtat({ t: (e as { status?: number }).status === 404 ? 'introuvable' : 'erreur' }));
    return () => { actif = false; };
  }, [id, cle, essai]);

  // Page hors des résultats de recherche (lien envoyé à un groupe)
  useEffect(() => {
    const c = etat.t === 'ok' ? etat.classe : null;
    appliquerSeo({
      chemin: TAB_PATHS.classe,
      titre: c ? `${titreClasse(c)} : classe virtuelle | CICEXF` : `${SEO_CLASSE.titre} | CICEXF`,
      description: SEO_CLASSE.description,
      robots: 'noindex, follow'
    });
  }, [etat.t === 'ok' ? etat.classe.id : '']);

  return (
    <div id="classe-virtuelle-view" className="bg-slate-50 py-10 dark:bg-slate-950 sm:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {!id ? (
          <Accueil setActiveTab={setActiveTab} />
        ) : etat.t === 'chargement' ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-8 w-2/3 animate-pulse rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800" />
            <div className="h-64 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800" />
          </div>
        ) : etat.t === 'ok' ? (
          <DetailClasse classe={etat.classe} animateur={etat.animateur} cle={cle} configure={etat.configure} decalage={etat.decalage} />
        ) : (
          <div className={`${carte} mx-auto max-w-xl p-8 text-center`}>
            <AlertCircle className="mx-auto h-10 w-10 text-amber-600" />
            <h1 className="mt-3 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {etat.t === 'introuvable' ? 'Classe introuvable' : 'La classe ne répond pas'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {etat.t === 'introuvable'
                ? "Cette classe virtuelle n'existe plus ou son lien a changé. Demandez le nouveau lien à votre formateur ou au CICEXF."
                : 'Vérifiez votre connexion internet, puis réessayez.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {etat.t === 'erreur' && (
                <button onClick={() => setEssai(n => n + 1)} className="inline-flex items-center gap-2 rounded-xl bg-brand-emerald px-5 py-3 text-sm font-bold text-white hover:bg-brand-emerald-dark cursor-pointer">
                  <RefreshCw className="h-4 w-4" /> Réessayer
                </button>
              )}
              <a href={TAB_PATHS.contact} onClick={lienInterne(() => setActiveTab('contact'))}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-white dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800">
                <MessageCircle className="h-4 w-4" /> Contacter le CICEXF
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Accueil({ setActiveTab }: { setActiveTab: (tab: string) => void }) {
  return (
    <>
      <div className={`${carte} mx-auto max-w-2xl p-8 text-center`}>
        <Video className="mx-auto h-10 w-10 text-brand-emerald" />
        <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 dark:text-white">Classe virtuelle CICEXF</h1>
        <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-400">
          Pour suivre votre formation en visioconférence, ouvrez le lien que le CICEXF vous a envoyé par WhatsApp ou par e-mail.
          La salle ouvre {OUVERTURE_AVANT_MIN} minutes avant chaque séance.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <a href={TAB_PATHS.formations} onClick={lienInterne(() => setActiveTab('formations'))}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-emerald px-5 py-3 text-sm font-bold text-white hover:bg-brand-emerald-dark">
            Voir les formations <ArrowRight className="h-4 w-4" />
          </a>
          <a href={TAB_PATHS.contact} onClick={lienInterne(() => setActiveTab('contact'))}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-white dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800">
            <MessageCircle className="h-4 w-4" /> Nous contacter
          </a>
        </div>
      </div>
      <Conseils />
    </>
  );
}

const LIBELLES: Record<EtatClasse, string> = {
  'en-cours': 'En cours',
  ouverte: 'Salle ouverte',
  'a-venir': 'À venir',
  terminee: 'Terminée'
};

function BadgeEtat({ etat }: { etat: EtatClasse }) {
  const style = {
    'en-cours': 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
    ouverte: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    'a-venir': 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
    terminee: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
  }[etat];
  return (
    <span className={`inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${style}`}>
      {etat === 'en-cours' && <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />}
      {LIBELLES[etat]}
    </span>
  );
}

const SORTIES: Record<RaisonSortie, { titre: string; texte: string; revenir: boolean }> = {
  quitte: { titre: 'Vous avez quitté la classe', texte: 'Vous pouvez y revenir tant que la séance dure.', revenir: true },
  retire: { titre: 'Vous avez été retiré de la classe', texte: "Un animateur vous a retiré de la visio. En cas d'erreur, contactez le formateur.", revenir: false },
  termine: { titre: 'La classe est terminée', texte: "L'animateur a terminé la séance pour tout le monde. Merci de votre participation.", revenir: false },
  fin: { titre: 'La séance est terminée', texte: "L'heure de fin de la séance est passée. Merci de votre participation.", revenir: false },
  erreur: { titre: 'La connexion a échoué', texte: 'Réessayez. Si le problème continue, envoyez une capture de ce message au CICEXF.', revenir: true },
  navigateur: { titre: 'Navigateur non compatible', texte: 'Ouvrez le lien dans Chrome, Edge, Firefox ou Safari à jour (sur téléphone : Chrome ou Safari).', revenir: false }
};

function DetailClasse({ classe, animateur, cle, configure, decalage }: {
  classe: ClassePublique; animateur: boolean; cle: string | null; configure: boolean; decalage: number;
}) {
  const maintenant = useMaintenant() + decalage;
  const [nom, setNom] = useState(() => { try { return localStorage.getItem(CLE_NOM) || ''; } catch { return ''; } });
  const [camera, setCamera] = useState(true);
  const [erreurNom, setErreurNom] = useState(false);
  const [entree, setEntree] = useState<{ url: string; token: string; animateur: boolean } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [sortie, setSortie] = useState<RaisonSortie | null>(null);
  const [detailSortie, setDetailSortie] = useState('');
  const s = seanceDuMoment(classe, maintenant);
  const etat = etatClasse(classe, maintenant);
  const ouverte = salleOuverte(classe, maintenant);
  const peutEntrer = configure && (ouverte || animateur);
  const seances = seancesTriees(classe);

  const entrer = async () => {
    const n = nom.trim();
    if (n.length < 2) {
      setErreurNom(true);
      document.getElementById('cv-nom')?.focus();
      return;
    }
    try { localStorage.setItem(CLE_NOM, n); } catch { /* stockage indisponible */ }
    setEnvoi(true);
    setErreur('');
    try {
      const r = await entrerDansLaSalle(classe.id, n, animateur ? cle : null);
      setSortie(null);
      setEntree(r);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  };

  const message = (() => {
    if (!configure) return animateur
      ? "La visio n'est pas encore activée : collez la clé Daily dans l'administration › Classe virtuelle › Réglages de la visio."
      : "La visio n'est pas encore activée. Prévenez le CICEXF.";
    if (etat === 'terminee') return animateur ? 'Toutes les séances sont passées : vous pouvez encore ouvrir la salle pendant 1 jour.' : 'Cette classe virtuelle est terminée.';
    if (!s) return '';
    if (etat === 'en-cours') return 'La séance est en cours : vous pouvez entrer.';
    if (etat === 'ouverte') return `La salle est ouverte : la séance commence ${delaiAvant(s.debut, maintenant)}.`;
    return animateur
      ? `Prochaine séance ${delaiAvant(s.debut, maintenant)}. Vous pouvez ouvrir la salle dès maintenant ; les participants entrent ${OUVERTURE_AVANT_MIN} minutes avant.`
      : `La salle ouvrira ${OUVERTURE_AVANT_MIN} minutes avant la séance, ${delaiAvant(s.debut, maintenant)} (${jourCourt(s.debut)} à ${heureLisible(s.debut)}).`;
  })();

  const info = sortie ? SORTIES[sortie] : null;

  return (
    <div>
      {entree && (
        <Suspense fallback={<div className="fixed inset-0 z-[2147483000] flex items-center justify-center bg-[#0b1220] text-white"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
          <SalleVisio
            url={entree.url}
            token={entree.token}
            nom={nom.trim()}
            animateur={entree.animateur}
            titre={titreClasse(classe)}
            cameraAuDepart={camera}
            onQuitter={(raison, detail) => { setEntree(null); setSortie(raison); setDetailSortie(detail || ''); window.scrollTo({ top: 0 }); }}
          />
        </Suspense>
      )}

      {animateur && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          Lien animateur (administrateur et formateur) : vous dirigez la classe et pouvez l'enregistrer. Ne partagez pas ce lien avec les participants.
        </p>
      )}

      <div className="mt-5">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-emerald dark:text-orange-300">Classe virtuelle CICEXF</p>
        <div className="mt-2"><BadgeEtat etat={etat} /></div>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">{titreClasse(classe)}</h1>
        {classe.titre && classe.titre.trim() !== classe.formation && (
          <p className="mt-1 text-base font-semibold text-slate-600 dark:text-slate-400">{classe.formation}</p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-6">
          {info && (
            <section className={`${carte} p-5 sm:p-6`} role="status">
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {['erreur', 'retire', 'navigateur'].includes(sortie || '') ? <AlertCircle className="h-5 w-5 text-amber-600" /> : <CheckCircle2 className="h-5 w-5 text-brand-emerald" />} {sortie === 'termine' && animateur ? 'Vous avez terminé la classe pour tous' : info.titre}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{sortie === 'termine' && animateur ? 'Les participants ont été déconnectés. Pensez à garder la vidéo si vous avez enregistré le cours.' : info.texte}</p>
              {sortie === 'erreur' && detailSortie && <p className="mt-2 break-words text-xs text-slate-500 dark:text-slate-400">Détail : {detailSortie}</p>}
            </section>
          )}

          {/* Entrée dans la salle */}
          <section className={`${carte} p-5 sm:p-6`}>
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              <DoorOpen className="h-5 w-5 text-brand-emerald" /> {animateur ? 'Ouvrir la salle' : 'Rejoindre la visioconférence'}
            </h2>
            {message && <p className={`mt-2 text-sm font-semibold ${ouverte && configure ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-400'}`}>{message}</p>}

            {(etat !== 'terminee' || animateur) && (
              <>
                <label htmlFor="cv-nom" className="mt-4 block text-sm font-bold text-slate-700 dark:text-slate-300">Votre nom et prénom</label>
                <input
                  id="cv-nom"
                  value={nom}
                  onChange={(e) => { setNom(e.target.value); setErreurNom(false); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && peutEntrer) entrer(); }}
                  autoComplete="name"
                  maxLength={60}
                  placeholder="Ex. : Kouassi Aya"
                  className={`mt-1 w-full rounded-xl border bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-brand-emerald dark:bg-slate-950 dark:text-white ${erreurNom ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'}`}
                />
                {erreurNom && <p className="mt-1 text-sm font-semibold text-red-600">Écrivez votre nom : il s'affiche pour le formateur et les autres participants.</p>}
                <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  <input type="checkbox" checked={camera} onChange={(e) => setCamera(e.target.checked)} className="h-4 w-4 accent-brand-emerald" />
                  Entrer avec ma caméra allumée
                </label>

                {peutEntrer ? (
                  <button
                    onClick={entrer}
                    disabled={envoi}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-emerald px-6 py-3.5 text-base font-black uppercase tracking-wide text-white shadow-sm hover:bg-brand-emerald-dark disabled:opacity-70 cursor-pointer"
                  >
                    {envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Video className="h-5 w-5" />}
                    {sortie && SORTIES[sortie].revenir ? 'Revenir dans la classe' : animateur ? 'Ouvrir la salle' : 'Rejoindre la classe'}
                  </button>
                ) : (
                  <button disabled className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-200 px-6 py-3.5 text-base font-black uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <Clock className="h-5 w-5" /> {configure ? "La salle n'est pas encore ouverte" : 'Visio pas encore activée'}
                  </button>
                )}
                {erreur && <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-red-600"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {erreur}</p>}
                <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  La visio se déroule ici, sur le site du CICEXF, depuis un ordinateur ou un téléphone, sans application ni compte à créer.
                  Autorisez le micro et la caméra quand le navigateur le demande.
                </p>
              </>
            )}

            {s && etat !== 'terminee' && !animateur && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <a href={lienAgenda(classe, s)} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800">
                  <CalendarPlus className="h-4 w-4" /> Ajouter à mon agenda
                </a>
              </div>
            )}
          </section>

          {animateur && <GuideAnimateur classe={classe} />}

          {classe.consignes?.trim() && (
            <section className={`${carte} p-5 sm:p-6`}>
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
                <Info className="h-5 w-5 text-brand-emerald" /> Consignes
              </h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">{classe.consignes.trim()}</p>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          {(classe.moderateur || classe.administrateur) && (
            <section className={`${carte} p-5`}>
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">Animation</h2>
              <dl className="mt-3 space-y-3">
                {classe.moderateur && (
                  <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <UserCog className="mt-0.5 h-4 w-4 shrink-0 text-brand-emerald" />
                    <div><dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Formateur et modérateur</dt><dd className="text-sm font-bold text-slate-900 dark:text-white">{classe.moderateur}</dd></div>
                  </div>
                )}
                {classe.administrateur && (
                  <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-emerald" />
                    <div><dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Administrateur</dt><dd className="text-sm font-bold text-slate-900 dark:text-white">{classe.administrateur}</dd></div>
                  </div>
                )}
              </dl>
            </section>
          )}

          <section className={`${carte} p-5`}>
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-slate-900 dark:text-white">
              <CalendarDays className="h-4 w-4 text-brand-emerald" /> {seances.length > 1 ? `Séances (${seances.length})` : 'Séance'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Horaires à l'{MENTION_FUSEAU}</p>
            <ul className="mt-3 space-y-2">
              {seances.map((x, i) => {
                const e = etatSeance(x, maintenant);
                const prochaine = s && x.debut === s.debut;
                return (
                  <li key={x.debut} className={`rounded-xl p-3 text-sm ${prochaine && e !== 'terminee' ? 'bg-emerald-50 ring-1 ring-emerald-200 dark:bg-emerald-950/30 dark:ring-emerald-900' : 'bg-slate-50 dark:bg-slate-800/60'} ${e === 'terminee' ? 'opacity-60' : ''}`}>
                    <p className="font-bold text-slate-900 dark:text-white">{seances.length > 1 ? `Séance ${i + 1} · ${jourCourt(x.debut)}` : majuscule(jourCourt(x.debut))}</p>
                    <p className="text-slate-600 dark:text-slate-400">
                      {heureLisible(x.debut)} – {heureLisible(x.fin)}
                      {e === 'terminee' && <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold"><CheckCircle2 className="h-3.5 w-3.5" /> terminée</span>}
                      {e === 'en-cours' && <span className="ml-2 text-xs font-bold text-red-700 dark:text-red-300">en cours</span>}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>

      <Conseils />
    </div>
  );
}

function GuideAnimateur({ classe }: { classe: ClassePublique }) {
  const [copie, setCopie] = useState('');
  const copier = async () => {
    try { await navigator.clipboard.writeText(invitation(classe)); setCopie('Invitation copiée : collez-la dans WhatsApp, un e-mail ou un SMS.'); }
    catch { setCopie(lienClasse(classe.id)); }
  };
  const etapes = [
    'Ouvrez la salle quelques minutes avant la séance avec ce lien. Vous y êtes animateur dès l’entrée, sans compte à créer.',
    'Partagez votre écran avec le bouton « Écran » pour montrer vos supports.',
    'Ouvrez la liste des participants pour couper un micro (ou tous), nommer un modérateur ou retirer quelqu’un. Les mains levées s’y affichent.',
    enregistrementPossible()
      ? 'Pour enregistrer le cours, cliquez sur « Enregistrer » : choisissez cet onglet et cochez « Partager aussi l’audio de l’onglet ». À l’arrêt, la vidéo se télécharge sur cet ordinateur.'
      : 'Pour enregistrer le cours, ouvrez ce lien dans Chrome ou Edge sur un ordinateur : le bouton « Enregistrer » y apparaît.',
    'À la fin, cliquez sur « Quitter », puis « Terminer pour tous ».'
  ];
  return (
    <section className="rounded-2xl bg-amber-50/60 p-5 ring-1 ring-amber-200 dark:bg-amber-950/20 dark:ring-amber-900 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
        <ShieldCheck className="h-5 w-5 text-amber-700 dark:text-amber-300" /> Animer la classe
      </h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
        {etapes.map(e => <li key={e}>{e}</li>)}
      </ol>
      <div className="mt-4 rounded-xl bg-white p-4 ring-1 ring-amber-200 dark:bg-slate-900 dark:ring-amber-900">
        <p className="text-sm font-bold text-slate-900 dark:text-white">Lien à envoyer aux participants</p>
        <p className="mt-1 break-all text-sm text-slate-600 dark:text-slate-400">{lienClasse(classe.id)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={copier} className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark cursor-pointer">
            <Copy className="h-4 w-4" /> Copier l'invitation
          </button>
          <a href={lienWhatsApp(invitation(classe))} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-50 dark:text-emerald-300 dark:ring-emerald-800">
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
        </div>
        {copie && <p className="mt-2 break-all text-xs font-semibold text-emerald-700 dark:text-emerald-300">{copie}</p>}
      </div>
    </section>
  );
}

function Conseils() {
  const conseils = [
    { icon: Wifi, texte: 'Une connexion stable (Wi-Fi ou 4G). En cas de coupure, rouvrez simplement le lien.' },
    { icon: Headphones, texte: 'Des écouteurs ou un casque pour bien entendre et éviter l’écho.' },
    { icon: Mic, texte: 'Votre micro est coupé à l’entrée : allumez-le pour parler.' },
    { icon: Hand, texte: 'Levez la main ou écrivez dans la discussion pour poser une question.' },
    { icon: MonitorUp, texte: 'Le formateur partage son écran : ses supports s’affichent chez vous.' },
    { icon: Circle, texte: 'Quand le cours est enregistré, « Cours enregistré » s’affiche en haut de l’écran.' },
    { icon: Users, texte: 'Écrivez votre vrai nom : le formateur s’en sert pour la liste de présence.' }
  ];
  return (
    <section className="mt-10">
      <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">Pour bien suivre votre formation</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {conseils.map(({ icon: Icon, texte }) => (
          <li key={texte} className={`${carte} flex items-start gap-3 p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300`}>
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-emerald dark:text-orange-300" /> {texte}
          </li>
        ))}
      </ul>
    </section>
  );
}
