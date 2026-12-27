import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  AlertCircle, ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, Download, FileArchive, FileText, FolderUp, Loader2, Paperclip, RefreshCw, Send, WifiOff, X
} from 'lucide-react';
import {
  TAILLE_MAX_MO, chargerExercice, chargerExercices, controlerZip, dateLisible, deposerExercice, lienDocuments, tailleLisible,
  type ExercicePublic, type InfosParticipant, type Recu
} from '../../lib/exercices';

const field = 'w-full rounded-xl border-[1.5px] border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-brand-blue disabled:opacity-60';
const label = 'block text-xs font-extrabold tracking-wide uppercase text-slate-600 dark:text-slate-300 mb-1.5';
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-brand-emerald hover:bg-brand-emerald-dark disabled:opacity-60 text-white px-5 py-3 font-extrabold text-sm transition-colors cursor-pointer';
const panel = 'rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm';
const VIDE: InfosParticipant = { nom: '', prenom: '', email: '', telephone: '' };

type Etat<T> = { t: 'chargement' } | { t: 'erreur' } | { t: 'introuvable' } | { t: 'ok'; v: T };

/**
 * E-learning › Déposer un exercice (sans compte). #depot : exercices à rendre ; #depot/<exercice> : lien
 * envoyé aux participants, qui ouvre directement le formulaire de dépôt.
 */
export default function DepotExercice({ id, go, profil }: { id: string; go: (h: string) => void; profil?: InfosParticipant | null }) {
  return id ? <Formulaire key={id} id={id} go={go} profil={profil} /> : <Liste go={go} />;
}

function Liste({ go }: { go: (h: string) => void }) {
  const [etat, setEtat] = useState<Etat<ExercicePublic[]>>({ t: 'chargement' });
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let actif = true;
    setEtat({ t: 'chargement' });
    chargerExercices().then(v => actif && setEtat({ t: 'ok', v })).catch(() => actif && setEtat({ t: 'erreur' }));
    return () => { actif = false; };
  }, [essai]);

  return (
    <section>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Déposer un exercice</h1>
      <p className="mt-2 max-w-3xl text-slate-600 dark:text-slate-400">
        Vous suivez une formation du CICEXF ? Choisissez votre exercice, puis envoyez votre travail en un seul fichier ZIP. Aucun compte n'est nécessaire.
      </p>
      <div className="mt-6">
        {etat.t === 'chargement' && <div className={`${panel} h-28 animate-pulse`} aria-busy="true" />}
        {etat.t === 'erreur' && <Panne onReessayer={() => setEssai(n => n + 1)} />}
        {etat.t === 'ok' && !etat.v.length && (
          <div className={`${panel} p-7 text-center text-slate-600 dark:text-slate-400`}>
            <FileArchive className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-3 font-bold text-slate-900 dark:text-white">Aucun exercice à rendre ici pour le moment</p>
            <p className="mt-1 text-sm">Si votre formateur vous a envoyé un lien de dépôt, ouvrez directement ce lien.</p>
          </div>
        )}
        {etat.t === 'ok' && etat.v.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2">
            {etat.v.map(x => (
              <li key={x.id} className={`${panel} flex flex-col p-5`}>
                {x.formation && <p className="text-xs font-bold text-brand-emerald dark:text-orange-300">{x.formation}</p>}
                <h2 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">{x.titre}</h2>
                {x.dateLimite && <Limite x={x} />}
                {!!x.documents?.length && (
                  <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-400">
                    <Paperclip className="h-4 w-4 shrink-0" /> {x.documents.length > 1 ? `${x.documents.length} fichiers à télécharger` : '1 fichier à télécharger'}
                  </p>
                )}
                <button onClick={() => go(`depot/${x.id}`)} className={`${primary} mt-4 self-start`}>{x.documents?.length ? "Ouvrir l'exercice" : 'Déposer mon exercice'} <ArrowRight className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

const Limite = ({ x }: { x: ExercicePublic }) => (
  <p className="mt-2 flex items-start gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-400">
    <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
    <span>{x.depasse ? 'Date limite passée : ' : 'À rendre avant le '}{dateLisible(x.dateLimite)} (heure d'Abidjan)</span>
  </p>
);

/** Fichiers donnés par le formateur pour faire l'exercice : tous en un clic (ZIP), ou un par un */
function Fichiers({ x, nouvelOnglet }: { x: ExercicePublic; nouvelOnglet: boolean }) {
  const documents = x.documents || [];
  if (!documents.length) return null;
  const plusieurs = documents.length > 1;
  // Pendant un envoi, le téléchargement s'ouvre à part : l'envoi n'est pas interrompu
  const cible = nouvelOnglet ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  return (
    <div className="mt-4 rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-200 dark:bg-sky-950/30 dark:ring-sky-900">
      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">{plusieurs ? "Fichiers pour faire l'exercice" : "Fichier pour faire l'exercice"}</h2>
      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{plusieurs ? 'Téléchargez ces fichiers avant de commencer votre travail.' : 'Téléchargez ce fichier avant de commencer votre travail.'}</p>
      <ul className="mt-3 divide-y divide-sky-200/70 dark:divide-sky-900/70">
        {documents.map(d => (
          <li key={d.id} className="flex items-center gap-2.5 py-1.5 text-sm">
            {/\.(zip|rar|7z)$/i.test(d.nom) ? <FileArchive className="h-5 w-5 shrink-0 text-brand-blue dark:text-sky-300" /> : <FileText className="h-5 w-5 shrink-0 text-brand-blue dark:text-sky-300" />}
            <span className="min-w-0 flex-1 break-words font-semibold text-slate-900 dark:text-white">{d.nom} <span className="whitespace-nowrap font-normal text-slate-600 dark:text-slate-400">({tailleLisible(d.taille)})</span></span>
            {plusieurs && (
              <a href={lienDocuments(x.id, d.id)} {...cible} aria-label={`Télécharger ${d.nom}`} title="Télécharger ce fichier"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-brand-blue hover:bg-white dark:text-sky-300 dark:hover:bg-slate-800"><Download className="h-5 w-5" /></a>
            )}
          </li>
        ))}
      </ul>
      <a href={lienDocuments(x.id)} {...cible} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-blue px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-brand-blue-dark sm:w-auto">
        <Download className="h-4 w-4 shrink-0" /> {plusieurs ? `Tout télécharger en ZIP (${tailleLisible(x.tailleDocuments || 0)})` : `Télécharger le fichier (${tailleLisible(documents[0].taille)})`}
      </a>
    </div>
  );
}

const Panne = ({ onReessayer }: { onReessayer: () => void }) => (
  <div className={`${panel} p-7 text-center`} role="alert">
    <AlertCircle className="mx-auto h-9 w-9 text-amber-600" />
    <p className="mt-3 font-bold text-slate-900 dark:text-white">La page n'a pas pu se charger</p>
    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Vérifiez votre connexion internet, puis réessayez.</p>
    <button onClick={onReessayer} className={`${primary} mt-4`}><RefreshCw className="h-4 w-4" /> Réessayer</button>
  </div>
);

function Formulaire({ id, go, profil }: { id: string; go: (h: string) => void; profil?: InfosParticipant | null; key?: string }) {
  const [etat, setEtat] = useState<Etat<ExercicePublic>>({ t: 'chargement' });
  const [essai, setEssai] = useState(0);
  const [infos, setInfos] = useState<InfosParticipant>(VIDE);
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreurFichier, setErreurFichier] = useState('');
  const [survol, setSurvol] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState<{ part: number; coupure: boolean } | null>(null);
  const [recu, setRecu] = useState<{ recu: Recu; fichier: string } | null>(null);
  const choix = useRef<HTMLInputElement>(null);
  const haut = useRef<HTMLElement>(null);

  useEffect(() => {
    let actif = true;
    setEtat({ t: 'chargement' });
    chargerExercice(id)
      .then(v => actif && setEtat({ t: 'ok', v }))
      .catch(e => actif && setEtat({ t: (e as { status?: number }).status === 404 ? 'introuvable' : 'erreur' }));
    return () => { actif = false; };
  }, [id, essai]);

  // Apprenant connecté à l'e-learning : ses coordonnées sont déjà remplies
  useEffect(() => {
    if (profil) setInfos(i => (i.nom || i.prenom || i.email || i.telephone ? i : { nom: profil.nom, prenom: profil.prenom, email: profil.email, telephone: profil.telephone }));
  }, [profil]);

  const enCours = !!envoi;
  useEffect(() => {
    if (!enCours) return;
    const prevenir = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', prevenir);
    return () => window.removeEventListener('beforeunload', prevenir);
  }, [enCours]);

  const choisir = async (f: File | undefined | null) => {
    if (!f || enCours) return;
    setErreur('');
    const probleme = await controlerZip(f);
    setErreurFichier(probleme);
    setFichier(probleme ? null : f);
  };
  const deposer = (e: DragEvent) => {
    e.preventDefault();
    setSurvol(false);
    if (e.dataTransfer.files.length > 1) { setFichier(null); setErreurFichier('Envoyez un seul fichier ZIP qui contient tous vos fichiers.'); return; }
    choisir(e.dataTransfer.files[0]);
  };

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (enCours) return;
    const i: InfosParticipant = { nom: infos.nom.trim(), prenom: infos.prenom.trim(), email: infos.email.trim(), telephone: infos.telephone.trim() };
    if (i.nom.length < 2 || i.prenom.length < 2) return setErreur('Écrivez votre nom et votre prénom.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.email)) return setErreur("L'adresse e-mail n'est pas valide.");
    if (!/^[+\d][\d\s().-]*$/.test(i.telephone) || i.telephone.replace(/\D/g, '').length < 8) return setErreur("Le numéro de téléphone n'est pas valide.");
    if (!fichier) return setErreur('Choisissez votre fichier ZIP.');
    setErreur('');
    setEnvoi({ part: 0, coupure: false });
    try {
      const r = await deposerExercice(id, i, fichier, {
        progres: part => setEnvoi(v => v && { ...v, part }),
        coupure: coupure => setEnvoi(v => (v && v.coupure !== coupure ? { ...v, coupure } : v))
      });
      setRecu({ recu: r, fichier: fichier.name });
      setFichier(null);
      setTimeout(() => haut.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    } catch (err) {
      setErreur((err as Error).message);
      // Exercice fermé pendant que la page était ouverte
      if ((err as { status?: number }).status === 403) setEssai(n => n + 1);
    } finally {
      setEnvoi(null);
    }
  };

  const retour = (
    <button onClick={() => go('depot')} disabled={enCours} className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-blue hover:underline disabled:opacity-50 dark:text-sky-300 cursor-pointer">
      <ArrowLeft className="h-4 w-4" /> Tous les exercices à rendre
    </button>
  );
  if (etat.t === 'chargement') return <div className={`${panel} mx-auto h-72 max-w-3xl animate-pulse`} aria-busy="true" />;
  if (etat.t === 'erreur') return <div className="mx-auto max-w-3xl"><Panne onReessayer={() => setEssai(n => n + 1)} /></div>;
  if (etat.t === 'introuvable') return (
    <div className="mx-auto max-w-3xl">
      {retour}
      <div className={`${panel} p-7 text-center`} role="alert">
        <AlertCircle className="mx-auto h-9 w-9 text-amber-600" />
        <h1 className="mt-3 text-xl font-extrabold text-slate-900 dark:text-white">Exercice introuvable</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Cet exercice n'est plus proposé, ou le lien est incomplet. Demandez le lien à votre formateur.</p>
      </div>
    </div>
  );

  const x = etat.v;
  const nomConseille = infos.nom.trim() && infos.prenom.trim()
    ? `${infos.nom.trim().toLocaleUpperCase('fr-FR')}-${infos.prenom.trim()}`.replace(/\s+/g, '-') : 'NOM-Prenom';
  const champ = (cle: keyof InfosParticipant, titre: string, type: string, autoComplete: string, placeholder: string) => (
    <div>
      <label htmlFor={`depot-${cle}`} className={label}>{titre} *</label>
      <input id={`depot-${cle}`} type={type} autoComplete={autoComplete} placeholder={placeholder} value={infos[cle]} disabled={enCours} maxLength={150}
        onChange={e => { setInfos({ ...infos, [cle]: e.target.value }); setErreur(''); }} className={field} />
    </div>
  );
  const pourcent = Math.floor((envoi?.part || 0) * 100);

  return (
    <div className="mx-auto max-w-3xl">
      {retour}
      <section ref={haut} className={`${panel} p-6 sm:p-8`}>
        <p className="text-xs font-extrabold uppercase tracking-[.16em] text-brand-emerald dark:text-orange-300">Exercice à rendre</p>
        <h1 className="mt-1.5 text-2xl font-extrabold text-brand-blue dark:text-sky-300">{x.titre}</h1>
        {x.formation && <p className="mt-1 font-semibold text-slate-600 dark:text-slate-400">{x.formation}</p>}
        {x.dateLimite && <Limite x={x} />}
        {x.consignes && (
          <div className="mt-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Consignes</h2>
            <p className="mt-1 whitespace-pre-line break-words text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">{x.consignes}</p>
          </div>
        )}
        <Fichiers x={x} nouvelOnglet={enCours} />

        {recu ? (
          <div className="mt-6 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200 dark:bg-emerald-950/30 dark:ring-emerald-900" role="status">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-emerald-900 dark:text-emerald-200"><CheckCircle2 className="h-6 w-6" /> Votre exercice est bien reçu</h2>
            <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm text-slate-800 dark:text-slate-200 sm:grid-cols-[auto_1fr]">
              <dt className="text-slate-600 dark:text-slate-400">Fichier</dt>
              <dd className="break-all font-bold">{recu.fichier} ({tailleLisible(recu.recu.taille)}{recu.recu.nombre ? `, ${recu.recu.nombre} fichier${recu.recu.nombre > 1 ? 's' : ''} dans le ZIP` : ''})</dd>
              <dt className="text-slate-600 dark:text-slate-400">Reçu le</dt>
              <dd className="font-bold">{dateLisible(recu.recu.le)} (heure d'Abidjan)</dd>
              <dt className="text-slate-600 dark:text-slate-400">Référence</dt>
              <dd className="font-bold">{recu.recu.reference}</dd>
            </dl>
            <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">Gardez cette référence ou faites une capture d'écran : c'est votre preuve de dépôt.</p>
            {x.ouvert && <button onClick={() => { setRecu(null); setErreur(''); }} className="mt-3 text-sm font-bold text-brand-blue underline dark:text-sky-300 cursor-pointer">Envoyer une version corrigée</button>}
          </div>
        ) : !x.ouvert ? (
          <p className="mt-6 flex items-start gap-2 rounded-2xl bg-amber-50 p-4 font-bold text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900" role="status">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            {x.depasse ? 'La date limite est passée : cet exercice ne reçoit plus de dépôts.' : 'Les dépôts sont fermés pour cet exercice.'} Contactez votre formateur si besoin.
          </p>
        ) : (
          <form onSubmit={envoyer} className="mt-6" noValidate>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Préparez votre fichier ZIP</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-[15px] text-slate-700 dark:text-slate-300">
              <li>Mettez tous vos fichiers dans un seul dossier.</li>
              <li>Donnez votre nom à ce dossier, par exemple <strong className="break-all">{nomConseille}</strong>.</li>
              <li>Compressez le dossier en ZIP. Sous Windows : clic droit sur le dossier, puis « Compresser » ou « Envoyer vers › Dossier compressé ». Sur Mac : clic droit, puis « Compresser ».</li>
            </ol>

            <h2 className="mt-6 text-lg font-extrabold text-slate-900 dark:text-white">Vos coordonnées</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {champ('nom', 'Nom', 'text', 'family-name', 'Ex. : Kouassi')}
              {champ('prenom', 'Prénom', 'text', 'given-name', 'Ex. : Aya')}
              {champ('email', 'Adresse e-mail', 'email', 'email', 'Ex. : aya@exemple.com')}
              {champ('telephone', 'Numéro de téléphone', 'tel', 'tel', 'Ex. : +225 07 00 00 00 00')}
            </div>

            <h2 className="mt-6 text-lg font-extrabold text-slate-900 dark:text-white">Votre fichier</h2>
            <input ref={choix} id="depot-fichier" type="file" accept=".zip,application/zip,application/x-zip-compressed" className="sr-only" tabIndex={-1} aria-label="Fichier ZIP"
              onChange={e => { choisir(e.target.files?.[0]); e.target.value = ''; }} />
            {fichier ? (
              <div className="mt-3 flex items-center gap-3 rounded-2xl border-[1.5px] border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
                <FileArchive className="h-8 w-8 shrink-0 text-emerald-700 dark:text-emerald-300" />
                <div className="min-w-0 flex-1">
                  <p className="break-all font-bold text-slate-900 dark:text-white">{fichier.name}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{tailleLisible(fichier.size)}</p>
                </div>
                {!enCours && <button type="button" onClick={() => setFichier(null)} className="rounded-lg p-2 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer" aria-label="Retirer ce fichier"><X className="h-5 w-5" /></button>}
              </div>
            ) : (
              <button type="button" onClick={() => choix.current?.click()}
                onDragOver={e => { e.preventDefault(); setSurvol(true); }} onDragLeave={() => setSurvol(false)} onDrop={deposer}
                className={`mt-3 flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed p-7 text-center cursor-pointer ${survol ? 'border-brand-blue bg-sky-50 dark:bg-sky-950/30' : 'border-slate-300 bg-slate-50 hover:border-brand-blue dark:border-slate-700 dark:bg-slate-950'}`}>
                <FolderUp className="h-9 w-9 text-brand-blue dark:text-sky-300" />
                <span className="font-extrabold text-slate-900 dark:text-white">Choisir mon fichier ZIP</span>
                <span className="text-sm text-slate-600 dark:text-slate-400">Un seul fichier .zip, {TAILLE_MAX_MO} Mo au maximum</span>
              </button>
            )}
            {erreurFichier && <p className="mt-2 flex items-start gap-1.5 text-sm font-bold text-red-700 dark:text-red-400" role="alert"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {erreurFichier}</p>}

            {envoi && (
              <div className="mt-5" role="status">
                <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="progressbar" aria-valuenow={pourcent} aria-valuemin={0} aria-valuemax={100} aria-label="Envoi du fichier">
                  <div className="h-full rounded-full bg-brand-blue transition-[width] duration-300 dark:bg-sky-400" style={{ width: `${Math.max(2, pourcent)}%` }} />
                </div>
                <p className="mt-2 flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
                  {envoi.coupure
                    ? <><WifiOff className="h-4 w-4 text-amber-600" /> Connexion coupée : l'envoi reprendra tout seul.</>
                    : envoi.part >= 1 ? 'Vérification de votre fichier…' : `Envoi en cours : ${pourcent} %. Gardez cette page ouverte.`}
                </p>
              </div>
            )}
            {erreur && <p className="mt-5 flex items-start gap-1.5 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700 dark:bg-red-950/40 dark:text-red-300" role="alert"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {erreur}</p>}

            <button type="submit" disabled={enCours} className={`${primary} mt-5 w-full sm:w-auto`}>
              {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {enCours ? 'Envoi en cours…' : 'Envoyer mon exercice'}
            </button>
            <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Vos coordonnées et votre fichier servent seulement à suivre et corriger votre exercice. Ils sont lus par le CICEXF et votre formateur.
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
