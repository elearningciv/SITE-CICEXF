import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock, ChevronDown, ChevronUp, Copy, Download, ExternalLink, FileArchive, FileText, FolderUp, Loader2, Lock, LockOpen, Mail, MessageCircle,
  MessageSquareText, Paperclip, Pencil, Plus, RefreshCw, Save, Trash2, Undo2, X
} from 'lucide-react';
import { heureLisible, isoDepuisSaisie, jourCourt, lienEmail, lienWhatsApp, saisieDepuisIso } from '../lib/classeVirtuelle';
import {
  appelAdminExercices, dateLisible, lienDepot, lienDocuments, MAX_DOCUMENTS, messageDepot, tailleLisible, TAILLE_MAX_MO, televerserDocument,
  type DepotRecu, type DocumentExercice, type ExerciceAdmin
} from '../lib/exercices';
import { corrigerTitre } from '../lib/seoText';

type Api = (action: string, donnees?: Record<string, unknown>) => Promise<any>;
interface Saisie { titre: string; formation: string; consignes: string; date: string; heure: string; affiche: boolean }

/** Fichier choisi pour les participants ; « id » une fois envoyé (il n'est pas renvoyé si l'enregistrement échoue) */
interface Ajout { cle: number; file: File; id?: string }
interface Avancement { part: number; coupure: boolean }
let prochaineCle = 1;
const cleExercice = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

const VIDE: Saisie = { titre: '', formation: '', consignes: '', date: '', heure: '23:59', affiche: true };
const depasse = (x: ExerciceAdmin) => !!x.dateLimite && Date.parse(x.dateLimite) < Date.now();
const input = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-brand-emerald';
const bouton = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ring-1 cursor-pointer disabled:opacity-60';
const neutre = 'text-slate-700 ring-slate-300 hover:bg-white dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800';

/**
 * Administration › E-learning › Exercices à déposer : l'administrateur crée l'exercice, copie son lien de
 * dépôt pour les participants, puis récupère leurs fichiers ZIP (un par un ou tous ensemble). Il peut y
 * joindre des fichiers, que les participants téléchargent sur la même page pour faire le travail.
 */
export default function AdminExercices({ formations }: { formations: any[] }) {
  return <GestionExercices formations={formations} api={appelAdminExercices} />;
}

export function GestionExercices({ formations, api }: { formations: any[]; api: Api }) {
  const [exercices, setExercices] = useState<ExerciceAdmin[]>([]);
  const [pret, setPret] = useState(false);
  const [erreurLecture, setErreurLecture] = useState('');
  const [erreur, setErreur] = useState('');
  const [form, setForm] = useState<Saisie | null>(null);
  const [modifie, setModifie] = useState<ExerciceAdmin | null>(null);
  const [enregistre, setEnregistre] = useState(false);
  const [info, setInfo] = useState<{ id: string; texte: string } | null>(null);
  const [ajouts, setAjouts] = useState<Ajout[]>([]);
  const [retires, setRetires] = useState<string[]>([]);
  const [avancement, setAvancement] = useState<Avancement | null>(null);
  const cle = useRef('');

  const envoiEnCours = !!avancement;
  useEffect(() => {
    if (!envoiEnCours) return;
    const prevenir = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', prevenir);
    return () => window.removeEventListener('beforeunload', prevenir);
  }, [envoiEnCours]);

  const charger = async () => {
    setErreurLecture('');
    try {
      setExercices((await api('liste')).exercices || []);
    } catch (e) {
      setErreurLecture((e as Error).message);
    } finally {
      setPret(true);
    }
  };
  useEffect(() => { charger(); }, []);

  const titres = useMemo(() => [...new Set(formations.filter(f => f && f.title).map(f => corrigerTitre(String(f.title))))]
    .sort((a, b) => a.localeCompare(b, 'fr')), [formations]);
  const tries = [...exercices].sort((a, b) => (b.creeLe || '').localeCompare(a.creeLe || ''));
  const remplacer = (x: ExerciceAdmin) => setExercices(l => (l.some(y => y.id === x.id) ? l.map(y => (y.id === x.id ? x : y)) : [...l, x]));

  const ouvrir = (saisie: Saisie, x: ExerciceAdmin | null) => {
    setForm(saisie); setModifie(x); setErreur(''); setAjouts([]); setRetires([]);
    cle.current = cleExercice();
  };
  const ouvrirNouveau = () => { if (!enregistre) ouvrir(VIDE, null); };
  const ouvrirModif = (x: ExerciceAdmin) => {
    if (enregistre) return;
    const limite = x.dateLimite ? saisieDepuisIso(x.dateLimite) : { date: '', heure: '23:59' };
    ouvrir({ titre: x.titre, formation: x.formation || '', consignes: x.consignes || '', ...limite, affiche: x.affiche !== false }, x);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (form.titre.trim().length < 3) { setErreur("Écrivez le titre de l'exercice."); return; }
    setEnregistre(true); setErreur('');
    try {
      // Les fichiers d'abord : les participants voient l'exercice seulement quand tout est arrivé
      const aEnvoyer = ajouts.filter(a => !a.id);
      const total = aEnvoyer.reduce((n, a) => n + a.file.size, 0);
      const recus = new Map(ajouts.filter(a => a.id).map(a => [a.cle, a.id as string]));
      let faits = 0;
      for (const a of aEnvoyer) {
        const id = await televerserDocument(api, a.file, {
          progres: n => setAvancement(v => ({ coupure: false, ...v, part: (faits + n) / total })),
          coupure: coupure => setAvancement(v => (v && v.coupure === coupure ? v : { part: faits / total, ...v, coupure }))
        });
        faits += a.file.size;
        recus.set(a.cle, id);
        setAjouts(l => l.map(y => (y.cle === a.cle ? { ...y, id } : y)));
      }
      const { exercice } = await api('enregistrer', {
        exercice: {
          ajouter: ajouts.map(a => ({ id: recus.get(a.cle), nom: a.file.name })), retirer: retires, cle: cle.current,
          id: modifie?.id, titre: form.titre.trim(), formation: form.formation.trim(), consignes: form.consignes.trim(), affiche: form.affiche,
          ouvert: modifie ? modifie.ouvert !== false : true, dateLimite: form.date ? isoDepuisSaisie(form.date, form.heure || '23:59') : ''
        }
      });
      remplacer(exercice);
      setForm(null);
      setInfo({ id: exercice.id, texte: modifie ? 'Exercice mis à jour.' : 'Exercice créé : copiez son lien et envoyez-le aux participants.' });
      setTimeout(() => document.getElementById(`exercice-${exercice.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnregistre(false);
      setAvancement(null);
    }
  };

  const basculer = async (x: ExerciceAdmin) => {
    try {
      const { exercice } = await api('enregistrer', { exercice: { ...x, ouvert: x.ouvert === false } });
      remplacer(exercice);
      setInfo({ id: x.id, texte: exercice.ouvert ? 'Dépôts rouverts.' : 'Dépôts fermés : le lien ne reçoit plus de fichiers.' });
    } catch (err) {
      setInfo({ id: x.id, texte: (err as Error).message });
    }
  };

  const supprimer = async (x: ExerciceAdmin) => {
    const n = x.nbDepots || 0;
    if (!window.confirm(`Supprimer l'exercice « ${x.titre} »${n ? ` et les ${n} fichier(s) reçu(s)` : ''} ? C'est définitif${n ? ' : téléchargez d\'abord les fichiers si vous en avez besoin' : ''}.`)) return;
    try {
      await api('supprimer', { id: x.id });
      setExercices(l => l.filter(y => y.id !== x.id));
    } catch (err) {
      setInfo({ id: x.id, texte: (err as Error).message });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          Créez ici chaque exercice à rendre, puis copiez son lien et envoyez-le aux participants. Ils écrivent leur nom, prénom, e-mail et
          téléphone, puis envoient un seul fichier ZIP ({TAILLE_MAX_MO} Mo au maximum), sans créer de compte. Vous récupérez les fichiers ici.
          Vous pouvez aussi joindre à l'exercice les fichiers dont ils ont besoin pour faire le travail.
        </p>
        <button onClick={ouvrirNouveau} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-emerald px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-emerald-dark cursor-pointer">
          <Plus className="h-4 w-4" /> Créer un exercice
        </button>
      </div>

      {(erreur || erreurLecture) && (
        <p className="flex flex-wrap items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300" role="alert">
          {erreur || erreurLecture}
          {erreurLecture && <button onClick={charger} className="inline-flex items-center gap-1 font-bold underline cursor-pointer"><RefreshCw className="h-3.5 w-3.5" /> Réessayer</button>}
        </p>
      )}

      {form && (
        <form onSubmit={valider} className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50 sm:grid-cols-2">
          <p className="font-bold text-slate-900 dark:text-white sm:col-span-2">{modifie ? "Modifier l'exercice" : 'Créer un exercice à rendre'}</p>
          <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>Titre de l'exercice *</span>
            <input value={form.titre} onChange={e => setForm({ ...form, titre: e.target.value })} maxLength={200} className={input} placeholder="Ex. : Exercice final – tableau de bord avec Claude" />
          </label>
          <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>Formation (choisissez ou écrivez)</span>
            <input value={form.formation} onChange={e => setForm({ ...form, formation: e.target.value })} maxLength={200} list="exercice-formations" className={input} placeholder="Ex. : IA et suivi-évaluation avec Claude" />
            <datalist id="exercice-formations">{titres.map(t => <option key={t} value={t} />)}</datalist>
          </label>
          <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300 sm:col-span-2">
            <span>Consignes aux participants (facultatif)</span>
            <textarea rows={4} value={form.consignes} onChange={e => setForm({ ...form, consignes: e.target.value })} maxLength={5000} className={input} placeholder="Ex. : Mettez dans le ZIP votre rapport Word, votre fichier Excel et vos captures d'écran." />
          </label>
          <ChoixFichiers actuels={modifie?.documents || []} ajouts={ajouts} setAjouts={setAjouts} retires={retires} setRetires={setRetires} occupe={enregistre} />
          <div className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>Date limite (facultatif, heure d'Abidjan)</span>
            <div className="flex gap-2">
              <input type="date" aria-label="Date limite" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className={input} />
              <input type="time" aria-label="Heure limite" value={form.heure} onChange={e => setForm({ ...form, heure: e.target.value })} disabled={!form.date} className={`${input} max-w-32 disabled:opacity-50`} />
            </div>
          </div>
          <label className="flex items-start gap-2 self-end pb-2 text-sm font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={form.affiche} onChange={e => setForm({ ...form, affiche: e.target.checked })} className="mt-0.5 h-4 w-4 accent-brand-emerald" />
            <span>Afficher aussi dans E-learning › Déposer un exercice (sinon, par le lien seulement)</span>
          </label>
          {avancement && (
            <div className="sm:col-span-2" role="status">
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="progressbar" aria-valuenow={Math.floor(avancement.part * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Envoi des fichiers">
                <div className="h-full rounded-full bg-brand-blue transition-[width] duration-300 dark:bg-sky-400" style={{ width: `${Math.max(2, avancement.part * 100)}%` }} />
              </div>
              <p className="mt-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {avancement.coupure ? "Connexion coupée : l'envoi reprendra tout seul."
                  : avancement.part >= 1 ? 'Fichiers envoyés. Préparation du téléchargement…' : `Envoi des fichiers : ${Math.floor(avancement.part * 100)} %. Gardez cette page ouverte.`}
              </p>
            </div>
          )}
          {/* Répétée ici : sur téléphone, le message du haut n'est pas visible depuis le bouton */}
          {erreur && <p className="text-xs font-bold text-red-700 dark:text-red-300 sm:col-span-2">{erreur}</p>}
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
            <button type="button" disabled={enregistre} onClick={() => { setForm(null); setErreur(''); }} className="rounded-xl px-4 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-300 disabled:opacity-60 dark:text-slate-300 dark:ring-slate-700 cursor-pointer">Annuler</button>
            <button type="submit" disabled={enregistre} className="inline-flex items-center gap-2 rounded-xl bg-brand-emerald px-4 py-2 text-xs font-bold text-white hover:bg-brand-emerald-dark disabled:opacity-60 cursor-pointer">
              {enregistre ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {enregistre ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {!pret ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
      ) : !tries.length ? (!form && !erreurLecture && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400">
          <FolderUp className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 font-semibold">Aucun exercice à rendre pour le moment.</p>
          <p>Cliquez sur « Créer un exercice » pour obtenir un lien de dépôt.</p>
        </div>
      )) : (
        <ul className="space-y-3">
          {tries.map(x => (
            <CarteExercice key={x.id} x={x} api={api} info={info?.id === x.id ? info.texte : ''} setInfo={texte => setInfo({ id: x.id, texte })}
              onModifier={() => ouvrirModif(x)} onBasculer={() => basculer(x)} onSupprimer={() => supprimer(x)}
              onNombre={n => setExercices(l => l.map(y => (y.id === x.id ? { ...y, nbDepots: n } : y)))} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Fichiers à donner aux participants : ajoutés ou retirés pour de bon à l'enregistrement de l'exercice */
function ChoixFichiers({ actuels, ajouts, setAjouts, retires, setRetires, occupe }: {
  actuels: DocumentExercice[]; ajouts: Ajout[]; setAjouts: React.Dispatch<React.SetStateAction<Ajout[]>>;
  retires: string[]; setRetires: React.Dispatch<React.SetStateAction<string[]>>; occupe: boolean;
}) {
  const [erreur, setErreur] = useState('');
  const [survol, setSurvol] = useState(false);
  const choix = useRef<HTMLInputElement>(null);
  const gardes = actuels.filter(d => !retires.includes(d.id));
  const nombre = gardes.length + ajouts.length;
  const total = gardes.reduce((n, d) => n + d.taille, 0) + ajouts.reduce((n, a) => n + a.file.size, 0);

  const ajouter = async (fichiers: File[]) => {
    if (!fichiers.length || occupe) return;
    setErreur('');
    // Un dossier, ou un fichier devenu illisible, ne se lit pas
    const lisibles = await Promise.all(fichiers.map(f => (f.size ? f.slice(0, 1).arrayBuffer().then(() => true, () => false) : false)));
    const refuse = fichiers.find((_, i) => !lisibles[i]);
    if (refuse) { setErreur(`« ${refuse.name} » est vide ou illisible. Pour un dossier, compressez-le d'abord en ZIP.`); return; }
    if (nombre + fichiers.length > MAX_DOCUMENTS) { setErreur(`${MAX_DOCUMENTS} fichiers au maximum. Mettez-les dans un ZIP, puis ajoutez ce ZIP.`); return; }
    const taille = total + fichiers.reduce((n, f) => n + f.size, 0);
    if (taille > TAILLE_MAX_MO * 1024 * 1024) { setErreur(`Vos fichiers feraient ${tailleLisible(taille)} en tout : la limite est de ${TAILLE_MAX_MO} Mo.`); return; }
    setAjouts(l => [...l, ...fichiers.map(file => ({ cle: prochaineCle++, file }))]);
  };

  const ligne = 'flex items-center gap-2.5 px-3 py-2 text-sm';
  const petit = 'grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer';
  return (
    <div className="space-y-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 sm:col-span-2">
      <p id="exercice-fichiers">Fichiers à télécharger par les participants pour faire le travail (facultatif)</p>
      {(actuels.length > 0 || ajouts.length > 0) && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white font-normal dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900" aria-labelledby="exercice-fichiers">
          {actuels.map(d => {
            const retire = retires.includes(d.id);
            return (
              <li key={d.id} className={ligne}>
                <FileText className="h-4 w-4 shrink-0 text-slate-500" />
                <span className={`min-w-0 flex-1 break-words ${retire ? 'text-slate-500 line-through' : 'font-semibold text-slate-900 dark:text-white'}`}>{d.nom} <span className="whitespace-nowrap font-normal text-slate-500">({tailleLisible(d.taille)})</span></span>
                <button type="button" disabled={occupe} className={petit} title={retire ? 'Garder ce fichier' : 'Retirer ce fichier'} aria-label={`${retire ? 'Garder' : 'Retirer'} ${d.nom}`}
                  onClick={() => { setErreur(''); setRetires(l => (retire ? l.filter(id => id !== d.id) : [...l, d.id])); }}>{retire ? <Undo2 className="h-4 w-4" /> : <X className="h-4 w-4" />}</button>
              </li>
            );
          })}
          {ajouts.map(a => (
            <li key={a.cle} className={ligne}>
              <FileText className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
              <span className="min-w-0 flex-1 break-words font-semibold text-slate-900 dark:text-white">{a.file.name} <span className="whitespace-nowrap font-normal text-slate-500">({tailleLisible(a.file.size)}) · {a.id ? 'envoyé' : 'à envoyer'}</span></span>
              <button type="button" disabled={occupe} className={petit} title="Retirer ce fichier" aria-label={`Retirer ${a.file.name}`} onClick={() => { setErreur(''); setAjouts(l => l.filter(y => y.cle !== a.cle)); }}><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      <input ref={choix} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Fichiers pour les participants"
        onChange={e => { ajouter([...(e.target.files || [])]); e.target.value = ''; }} />
      <button type="button" disabled={occupe} onClick={() => choix.current?.click()}
        onDragOver={e => { e.preventDefault(); setSurvol(true); }} onDragLeave={() => setSurvol(false)}
        onDrop={e => { e.preventDefault(); setSurvol(false); ajouter([...e.dataTransfer.files]); }}
        className={`flex w-full flex-col items-center gap-0.5 rounded-xl border-2 border-dashed p-4 text-center disabled:opacity-60 cursor-pointer ${survol ? 'border-brand-blue bg-sky-50 dark:bg-sky-950/30' : 'border-slate-300 bg-white hover:border-brand-blue dark:border-slate-700 dark:bg-slate-950'}`}>
        <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white"><FolderUp className="h-5 w-5 text-brand-blue dark:text-sky-300" /> {nombre ? "Ajouter d'autres fichiers" : 'Choisir des fichiers'}</span>
        <span className="font-normal text-slate-600 dark:text-slate-400">Un ZIP, ou plusieurs fichiers (Word, Excel, PDF…) : les participants les téléchargent tous en un ZIP. {TAILLE_MAX_MO} Mo au maximum en tout.</span>
      </button>
      {erreur && <p className="text-red-700 dark:text-red-300" role="alert">{erreur}</p>}
    </div>
  );
}

function CarteExercice({ x, api, info, setInfo, onModifier, onBasculer, onSupprimer, onNombre }: {
  x: ExerciceAdmin; api: Api; info: string; setInfo: (t: string) => void;
  onModifier: () => void; onBasculer: () => void; onSupprimer: () => void; onNombre: (n: number) => void; key?: string;
}) {
  const [depots, setDepots] = useState<DepotRecu[] | null>(null);
  const [charge, setCharge] = useState(false);
  const [telecharge, setTelecharge] = useState('');
  const lien = lienDepot(x.id);
  const n = x.nbDepots || 0;
  const [etat, style] = x.ouvert === false
    ? ['Dépôts fermés', 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300']
    : depasse(x)
      ? ['Date limite passée', 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300']
      : ['Dépôts ouverts', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'];

  const copier = async (texte: string, quoi: string) => {
    try { await navigator.clipboard.writeText(texte); setInfo(`${quoi} copié.`); }
    catch { window.prompt('Copiez ce texte :', texte); }
  };
  const lire = async () => {
    setCharge(true);
    try {
      const r = (await api('depots', { id: x.id })).depots as DepotRecu[];
      setDepots(r);
      onNombre(r.length);
    } catch (e) {
      setInfo((e as Error).message);
    } finally {
      setCharge(false);
    }
  };
  const telecharger = async (depot = '') => {
    setTelecharge(depot || 'tous');
    try {
      const { url } = await api('ticket', { id: x.id, depot });
      window.location.assign(url);
      setInfo('Le téléchargement commence.');
    } catch (e) {
      setInfo((e as Error).message);
    } finally {
      setTelecharge('');
    }
  };
  const effacer = async (d: DepotRecu) => {
    if (!window.confirm(`Supprimer le fichier de ${d.prenom} ${d.nom} ? C'est définitif.`)) return;
    try {
      await api('supprimerDepot', { id: x.id, depot: d.id });
      const reste = (depots || []).filter(y => y.id !== d.id);
      setDepots(reste);
      onNombre(reste.length);
    } catch (e) {
      setInfo((e as Error).message);
    }
  };
  // Plusieurs envois avec la même adresse : numérotés dans l'ordre d'arrivée
  const rangs = useMemo(() => {
    const vus = new Map<string, number>();
    return new Map((depots || []).map(d => { const r = (vus.get(d.email) || 0) + 1; vus.set(d.email, r); return [d.id, r] as [string, number]; }));
  }, [depots]);

  return (
    <li id={`exercice-${x.id}`} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className={`rounded-full px-2.5 py-1 ${style}`}>{etat}</span>
            {x.affiche === false && <span className="rounded-full bg-sky-100 px-2.5 py-1 text-sky-900 dark:bg-sky-950/60 dark:text-sky-300">Par le lien seulement</span>}
          </div>
          <h3 className="mt-2 font-extrabold text-slate-900 dark:text-white">{x.titre}</h3>
          {x.formation && <p className="text-sm text-slate-600 dark:text-slate-400">{x.formation}</p>}
          {x.dateLimite && <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400"><CalendarClock className="h-3.5 w-3.5" /> Date limite : {dateLisible(x.dateLimite)}</p>}
          {!!x.documents?.length && (
            <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <Paperclip className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 break-words">{pluriel(x.documents.length, 'fichier')} pour les participants : {x.documents.map(d => d.nom).join(', ')} · <a href={lienDocuments(x.id)} className="font-bold text-brand-blue underline dark:text-sky-300">Télécharger</a></span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={onModifier} className={`${bouton} ${neutre}`}><Pencil className="h-3.5 w-3.5" /> Modifier</button>
          <button onClick={onBasculer} className={`${bouton} ${neutre}`}>{x.ouvert === false ? <><LockOpen className="h-3.5 w-3.5" /> Rouvrir</> : <><Lock className="h-3.5 w-3.5" /> Fermer</>}</button>
          <button onClick={onSupprimer} className={`${bouton} text-red-700 ring-red-200 hover:bg-red-50 dark:text-red-400 dark:ring-red-900 dark:hover:bg-red-950/40`}><Trash2 className="h-3.5 w-3.5" /> Supprimer</button>
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Lien de dépôt à envoyer aux participants</p>
        <p className="mt-0.5 break-all text-xs text-slate-600 dark:text-slate-400">{lien}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button onClick={() => copier(lien, 'Lien')} className={`${bouton} bg-brand-blue text-white ring-brand-blue hover:bg-brand-blue-dark`}><Copy className="h-3.5 w-3.5" /> Copier le lien</button>
          <button onClick={() => copier(messageDepot(x), 'Message')} className={`${bouton} ${neutre}`}><MessageSquareText className="h-3.5 w-3.5" /> Copier le message</button>
          <a href={lienWhatsApp(messageDepot(x))} target="_blank" rel="noopener noreferrer" className={`${bouton} ${neutre}`}><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
          <a href={lienEmail([], `Exercice à rendre : ${x.titre}`, messageDepot(x), false)} className={`${bouton} ${neutre}`}><Mail className="h-3.5 w-3.5" /> E-mail</a>
          <a href={lien} target="_blank" rel="noopener noreferrer" className={`${bouton} ${neutre}`}><ExternalLink className="h-3.5 w-3.5" /> Voir la page</a>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button onClick={() => (depots ? setDepots(null) : lire())} disabled={charge} className={`${bouton} ${neutre}`} aria-expanded={!!depots}>
          {charge ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : depots ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {depots ? 'Masquer les fichiers reçus' : `Fichiers reçus (${n})`}
        </button>
        {depots && <button onClick={lire} disabled={charge} className={`${bouton} ${neutre}`}><RefreshCw className="h-3.5 w-3.5" /> Actualiser</button>}
        {n > 0 && (
          <button onClick={() => telecharger()} disabled={!!telecharge} className={`${bouton} bg-brand-emerald text-white ring-brand-emerald hover:bg-brand-emerald-dark`}>
            {telecharge === 'tous' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Tout télécharger (ZIP)
          </button>
        )}
      </div>
      {info && <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300" role="status">{info}</p>}

      {depots && (depots.length ? (
        <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {[...depots].reverse().map(d => (
            <li key={d.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 p-3 text-sm">
              <div className="min-w-0 flex-1 basis-52">
                <p className="font-bold text-slate-900 dark:text-white">
                  {d.nom.toLocaleUpperCase('fr-FR')} {d.prenom}
                  {(rangs.get(d.id) || 1) > 1 && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">Envoi n° {rangs.get(d.id)}</span>}
                </p>
                <p className="break-all text-xs"><a href={`mailto:${d.email}`} className="text-brand-blue hover:underline dark:text-sky-300">{d.email}</a> <span className="text-slate-500">· {d.telephone}</span></p>
              </div>
              <div className="min-w-0 flex-1 basis-52 text-xs text-slate-600 dark:text-slate-400">
                <p className="flex items-start gap-1.5 break-all font-semibold text-slate-800 dark:text-slate-200"><FileArchive className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {d.fichier}</p>
                <p>{tailleLisible(d.taille)}{d.nombre ? ` · ${d.nombre} fichier${d.nombre > 1 ? 's' : ''}` : ''} · {jourCourt(d.le)} à {heureLisible(d.le)} · {d.reference}</p>
                {!!d.contenu?.length && (
                  <details className="mt-1">
                    <summary className="font-bold text-brand-blue dark:text-sky-300 cursor-pointer">Voir le contenu</summary>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">{d.contenu.map((c, i) => <li key={i} className="break-all">{c}</li>)}</ul>
                    {!!d.nombre && d.nombre > d.contenu.length && <p className="mt-0.5">et {d.nombre - d.contenu.length} autres…</p>}
                  </details>
                )}
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => telecharger(d.id)} disabled={!!telecharge} className={`${bouton} ${neutre}`}>{telecharge === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Télécharger</button>
                <button onClick={() => effacer(d)} aria-label={`Supprimer le fichier de ${d.prenom} ${d.nom}`} className={`${bouton} text-red-700 ring-red-200 hover:bg-red-50 dark:text-red-400 dark:ring-red-900 dark:hover:bg-red-950/40`}><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-slate-500">Aucun fichier reçu pour le moment.</p>)}
    </li>
  );
}
