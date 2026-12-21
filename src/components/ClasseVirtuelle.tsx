import React, { useEffect, useState } from 'react';
import {
  AlertCircle, ArrowLeft, ArrowRight, CalendarDays, CalendarPlus, CheckCircle2, Clock, DoorOpen, Hand, Headphones, Info,
  MessageCircle, Mic, MonitorUp, Share2, ShieldCheck, Smartphone, UserCog, Users, Video, Wifi
} from 'lucide-react';
import { SEO_PAGES, TAB_PATHS } from '../seo';
import { appliquerSeo, lienInterne } from '../lib/pageSeo';
import {
  classesActives, delaiAvant, etatClasse, etatSeance, heureLisible, jourCourt, lienAgenda, lienClasse, lienSalle, lienWhatsApp,
  messagePartage, MENTION_FUSEAU, OUVERTURE_AVANT_MIN, salleOuverte, seanceDuMoment, seanceLisible, seancesTriees, titreClasse,
  useClassesPubliques, useMaintenant, type ClasseVirtuelle as Classe, type EtatClasse
} from '../lib/classeVirtuelle';

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const CLE_NOM = 'cicexf_nom_visio';
const carte = 'rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800';

function lireSelection() {
  const p = new URLSearchParams(window.location.search);
  return { id: p.get('classe'), animateur: p.has('animateur') };
}

/** Onglet « Classe virtuelle » : formations en visioconférence (Jitsi Meet), un lien par formation */
export default function ClasseVirtuelle({ setActiveTab }: { setActiveTab: (tab: string) => void }) {
  const [selection, setSelection] = useState(lireSelection);
  const { classes, chargement, pret } = useClassesPubliques(selection.id);
  const maintenant = useMaintenant();
  const classe = classes.find(c => c.id === selection.id) || null;
  const introuvable = !!selection.id && pret && !classe;
  const attente = !!selection.id && !classe && !pret;
  const liste = classesActives(classes.filter(c => c.publique !== false), maintenant);

  // Retour et avance du navigateur
  useEffect(() => {
    const suivre = () => setSelection(lireSelection());
    window.addEventListener('popstate', suivre);
    return () => window.removeEventListener('popstate', suivre);
  }, []);

  // Titre de l'onglet : la page d'une classe reste hors des résultats de recherche (lien d'un groupe)
  useEffect(() => {
    if (classe) {
      appliquerSeo({
        chemin: TAB_PATHS.classe,
        titre: `${titreClasse(classe)} : classe virtuelle | CICEXF`,
        description: `Classe virtuelle CICEXF : ${titreClasse(classe)}. Rejoignez la visioconférence depuis un ordinateur ou un téléphone.`,
        robots: 'noindex, follow'
      });
    } else if (!selection.id) {
      const s = SEO_PAGES.classe;
      appliquerSeo({ chemin: s.path, titre: s.title, description: s.description });
    }
  }, [classe?.id, selection.id]);

  const ouvrir = (id: string | null) => {
    const adresse = id ? `${TAB_PATHS.classe}?classe=${encodeURIComponent(id)}` : TAB_PATHS.classe;
    window.history.pushState(window.history.state, '', adresse);
    setSelection({ id, animateur: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div id="classe-virtuelle-view" className="bg-slate-50 py-10 dark:bg-slate-950 sm:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {classe ? (
          <DetailClasse classe={classe} animateur={selection.animateur} maintenant={maintenant} onRetour={() => ouvrir(null)} />
        ) : attente ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-8 w-2/3 animate-pulse rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800" />
            <div className="h-64 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800" />
          </div>
        ) : (
          <>
            <nav aria-label="Fil d'Ariane" className="mb-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <a href="/" onClick={lienInterne(() => setActiveTab('home'))} className="hover:text-brand-emerald">Accueil</a>
              <span className="mx-1.5">›</span>
              <span className="text-slate-700 dark:text-slate-200">Classe virtuelle</span>
            </nav>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-emerald dark:text-orange-300">Classe virtuelle</p>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Nos formations en visioconférence</h1>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Suivez votre formation en direct avec le formateur, depuis un ordinateur ou un téléphone.
              Chaque formation a son propre lien, valable pour toutes ses séances. C'est gratuit et sans compte à créer.
            </p>

            {introuvable && (
              <p className="mt-6 flex items-start gap-2 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                Cette classe virtuelle n'existe plus ou son lien a changé. Demandez le nouveau lien à votre formateur ou au CICEXF.
              </p>
            )}

            <ol className="mt-8 grid gap-4 sm:grid-cols-3">
              {[
                { icon: Video, titre: 'Ouvrez le lien', texte: 'Le lien de votre formation vous est envoyé par WhatsApp ou par e-mail. Il figure aussi ci-dessous.' },
                { icon: Users, titre: 'Écrivez votre nom', texte: `Cliquez sur « Rejoindre ». La salle ouvre ${OUVERTURE_AVANT_MIN} minutes avant chaque séance.` },
                { icon: Mic, titre: 'Autorisez micro et caméra', texte: 'Votre navigateur vous le demande à l’entrée. Le formateur vous accueille.' }
              ].map(({ icon: Icon, titre, texte }, i) => (
                <li key={titre} className={`${carte} flex gap-3 p-5`}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-emerald/10 text-brand-emerald dark:text-orange-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{i + 1}. {titre}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{texte}</p>
                  </div>
                </li>
              ))}
            </ol>

            <h2 className="mt-10 font-display text-xl font-extrabold text-slate-900 dark:text-white">Prochaines classes</h2>
            <div className="mt-4">
              {chargement ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {[0, 1].map(i => <div key={i} className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800" />)}
                </div>
              ) : liste.length ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {liste.map(c => <CarteClasse key={c.id} classe={c} maintenant={maintenant} onOuvrir={() => ouvrir(c.id)} />)}
                </div>
              ) : (
                <div className={`${carte} p-8 text-center`}>
                  <Video className="mx-auto h-10 w-10 text-slate-400" />
                  <p className="mt-3 font-bold text-slate-900 dark:text-white">Aucune classe virtuelle n'est prévue pour le moment.</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Inscrivez-vous à une formation en ligne : vous recevrez le lien de votre classe avant la première séance.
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
              )}
            </div>

            <Conseils />
          </>
        )}
      </div>
    </div>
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

function CarteClasse({ classe, maintenant, onOuvrir }: { classe: Classe; maintenant: number; onOuvrir: () => void; key?: string }) {
  const s = seanceDuMoment(classe, maintenant);
  const etat = etatClasse(classe, maintenant);
  const nb = seancesTriees(classe).length;
  return (
    <a
      href={lienClasse(classe.id)}
      onClick={lienInterne(onOuvrir)}
      className={`${carte} group flex h-full flex-col p-5 text-left transition hover:shadow-md hover:ring-brand-emerald sm:p-6`}
    >
      <BadgeEtat etat={etat} />
      <h3 className="mt-3 font-display text-lg font-extrabold leading-snug text-slate-900 dark:text-white">{titreClasse(classe)}</h3>
      {classe.titre && classe.titre.trim() !== classe.formation && (
        <p className="mt-0.5 text-sm font-semibold text-slate-600 dark:text-slate-400">{classe.formation}</p>
      )}
      <div className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
        {s && (
          <p className="flex items-start gap-1.5">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand-emerald" />
            <span>
              {etat === 'en-cours' ? 'Séance en cours' : 'Prochaine séance'} : <strong className="text-slate-800 dark:text-slate-200">{seanceLisible(s)}</strong>
            </span>
          </p>
        )}
        {nb > 1 && <p className="flex items-center gap-1.5"><Clock className="h-4 w-4 shrink-0 text-brand-emerald" /> {nb} séances</p>}
        {classe.moderateur && <p className="flex items-center gap-1.5"><UserCog className="h-4 w-4 shrink-0 text-brand-emerald" /> Formateur : {classe.moderateur}</p>}
      </div>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-bold text-brand-blue group-hover:text-brand-emerald dark:text-sky-300">
        {salleOuverte(classe, maintenant) ? 'Rejoindre la classe' : 'Voir la classe'} <ArrowRight className="h-4 w-4" />
      </span>
    </a>
  );
}

function DetailClasse({ classe, animateur, maintenant, onRetour }: { classe: Classe; animateur: boolean; maintenant: number; onRetour: () => void }) {
  const [nom, setNom] = useState(() => { try { return localStorage.getItem(CLE_NOM) || ''; } catch { return ''; } });
  const [erreurNom, setErreurNom] = useState(false);
  const [partage, setPartage] = useState('');
  const s = seanceDuMoment(classe, maintenant);
  const etat = etatClasse(classe, maintenant);
  const ouverte = salleOuverte(classe, maintenant);
  const peutEntrer = ouverte || animateur;
  const seances = seancesTriees(classe);

  const entrer = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!nom.trim()) {
      e.preventDefault();
      setErreurNom(true);
      document.getElementById('cv-nom')?.focus();
      return;
    }
    try { localStorage.setItem(CLE_NOM, nom.trim()); } catch { /* stockage indisponible */ }
  };

  const partager = async () => {
    const url = lienClasse(classe.id);
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `Classe virtuelle : ${titreClasse(classe)}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setPartage('Lien copié');
    } catch {
      setPartage(url);
    }
  };

  const message = (() => {
    if (etat === 'terminee') return 'Cette classe virtuelle est terminée.';
    if (!s) return '';
    if (etat === 'en-cours') return 'La séance est en cours : vous pouvez entrer.';
    if (etat === 'ouverte') return `La salle est ouverte : la séance commence ${delaiAvant(s.debut, maintenant)}.`;
    return `La salle ouvrira ${OUVERTURE_AVANT_MIN} minutes avant la séance, ${delaiAvant(s.debut, maintenant)} (${jourCourt(s.debut)} à ${heureLisible(s.debut)}).`;
  })();

  return (
    <div>
      <button onClick={onRetour} className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-brand-emerald dark:text-slate-300 cursor-pointer">
        <ArrowLeft className="h-4 w-4" /> Toutes les classes virtuelles
      </button>

      {animateur && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          Espace animateur (administrateur et modérateur) : vous pouvez ouvrir la salle à tout moment. Ne partagez pas ce lien avec les participants.
        </p>
      )}

      <div className="mt-5">
        <BadgeEtat etat={etat} />
        <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">{titreClasse(classe)}</h1>
        {classe.titre && classe.titre.trim() !== classe.formation && (
          <p className="mt-1 text-base font-semibold text-slate-600 dark:text-slate-400">{classe.formation}</p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-6">
          {/* Entrée dans la salle */}
          <section className={`${carte} p-5 sm:p-6`}>
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              <DoorOpen className="h-5 w-5 text-brand-emerald" /> {animateur ? 'Ouvrir la salle' : 'Rejoindre la visioconférence'}
            </h2>
            {message && <p className={`mt-2 text-sm font-semibold ${ouverte ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-400'}`}>{message}</p>}

            {etat !== 'terminee' || animateur ? (
              <>
                <label htmlFor="cv-nom" className="mt-4 block text-sm font-bold text-slate-700 dark:text-slate-300">Votre nom et prénom</label>
                <input
                  id="cv-nom"
                  value={nom}
                  onChange={(e) => { setNom(e.target.value); setErreurNom(false); }}
                  autoComplete="name"
                  maxLength={60}
                  placeholder="Ex. : Kouassi Aya"
                  className={`mt-1 w-full rounded-xl border bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-brand-emerald dark:bg-slate-950 dark:text-white ${erreurNom ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'}`}
                />
                {erreurNom && <p className="mt-1 text-sm font-semibold text-red-600">Écrivez votre nom : il s'affiche pour le formateur et les autres participants.</p>}

                {peutEntrer ? (
                  <a
                    href={lienSalle(classe, nom || 'Participant')}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={entrer}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-emerald px-6 py-3.5 text-base font-black uppercase tracking-wide text-white shadow-sm hover:bg-brand-emerald-dark"
                  >
                    <Video className="h-5 w-5" /> {animateur ? 'Ouvrir la salle' : 'Rejoindre la visio'}
                  </a>
                ) : (
                  <button disabled className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-200 px-6 py-3.5 text-base font-black uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <Clock className="h-5 w-5" /> La salle n'est pas encore ouverte
                  </button>
                )}
                <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    La visio s'ouvre dans un nouvel onglet (Jitsi Meet), sans compte à créer. Sur téléphone, elle marche dans le navigateur ;
                    vous pouvez aussi{' '}
                    {peutEntrer
                      ? <a href={lienSalle(classe, nom || 'Participant', true)} target="_blank" rel="noopener noreferrer" onClick={entrer} className="font-bold text-brand-blue underline dark:text-sky-300">l'ouvrir dans l'application Jitsi Meet</a>
                      : "l'ouvrir dans l'application Jitsi Meet"}.
                  </span>
                </p>
              </>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              {s && etat !== 'terminee' && (
                <a href={lienAgenda(classe, s)} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800">
                  <CalendarPlus className="h-4 w-4" /> Ajouter à mon agenda
                </a>
              )}
              <button onClick={partager}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800 cursor-pointer">
                <Share2 className="h-4 w-4" /> Partager le lien
              </button>
              <a href={lienWhatsApp(messagePartage(classe))} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-50 dark:text-emerald-300 dark:ring-emerald-800 dark:hover:bg-emerald-950/40">
                <MessageCircle className="h-4 w-4" /> Envoyer sur WhatsApp
              </a>
            </div>
            {partage && <p className="mt-2 break-all text-xs font-semibold text-emerald-700 dark:text-emerald-300">{partage}</p>}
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

          <section className={`${carte} p-5`}>
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              {seances.length > 1 ? `Séances (${seances.length})` : 'Séance'}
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

function GuideAnimateur({ classe }: { classe: Classe }) {
  const [copie, setCopie] = useState('');
  const copier = async () => {
    try { await navigator.clipboard.writeText(lienClasse(classe.id)); setCopie('Lien des participants copié'); }
    catch { setCopie(lienClasse(classe.id)); }
  };
  const etapes = [
    `Ouvrez la salle 15 à 30 minutes avant la séance, avant les participants.`,
    `Dans Jitsi, cliquez sur « Rejoindre la réunion ». Jitsi demande l'organisateur de la réunion : choisissez de vous connecter et utilisez votre compte Google. Vous devenez modérateur. Les participants qui arrivent avant vous attendent votre arrivée.`,
    `Donnez le rôle de modérateur à l'autre animateur (administrateur ou formateur) : ouvrez la liste des participants, cliquez sur « ⋯ » à côté de son nom, puis sur l'option du modérateur.`,
    `Pour choisir qui entre, activez la salle d'attente (bouton bouclier, « Options de sécurité ») : vous admettez chaque participant. Vous pouvez aussi y mettre un mot de passe.`,
    `Pendant la séance : coupez le micro de tous, partagez votre écran, répondez aux mains levées et à la discussion, retirez un participant si besoin.`,
    `À la fin, quittez en choisissant « Mettre fin à la réunion pour tous ».`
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
            <Share2 className="h-4 w-4" /> Copier le lien
          </button>
          <a href={lienWhatsApp(messagePartage(classe))} target="_blank" rel="noopener noreferrer"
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
    { icon: Mic, texte: 'Coupez votre micro quand vous n’intervenez pas.' },
    { icon: Hand, texte: 'Levez la main ou écrivez dans la discussion pour poser une question.' },
    { icon: MonitorUp, texte: 'Le formateur partage son écran : ses supports s’affichent chez vous.' }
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
