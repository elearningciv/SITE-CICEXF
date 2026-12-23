import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock, ChevronDown, ChevronUp, Copy, Download, ExternalLink, FileArchive, FolderUp, Loader2, Lock, LockOpen, Mail, MessageCircle,
  MessageSquareText, Pencil, Plus, RefreshCw, Save, Trash2
} from 'lucide-react';
import { heureLisible, isoDepuisSaisie, jourCourt, lienEmail, lienWhatsApp, saisieDepuisIso } from '../lib/classeVirtuelle';
import {
  appelAdminExercices, dateLisible, lienDepot, messageDepot, tailleLisible, TAILLE_MAX_MO, type DepotRecu, type ExerciceAdmin
} from '../lib/exercices';
import { corrigerTitre } from '../lib/seoText';

type Api = (action: string, donnees?: Record<string, unknown>) => Promise<any>;
interface Saisie { titre: string; formation: string; consignes: string; date: string; heure: string; affiche: boolean }

const VIDE: Saisie = { titre: '', formation: '', consignes: '', date: '', heure: '23:59', affiche: true };
const depasse = (x: ExerciceAdmin) => !!x.dateLimite && Date.parse(x.dateLimite) < Date.now();
const input = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-brand-emerald';
const bouton = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ring-1 cursor-pointer disabled:opacity-60';
const neutre = 'text-slate-700 ring-slate-300 hover:bg-white dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800';

/**
 * Administration › E-learning › Exercices à déposer : l'administrateur crée l'exercice, copie son lien de
 * dépôt pour les participants, puis récupère leurs fichiers ZIP (un par un ou tous ensemble).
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

  const ouvrirNouveau = () => { setForm(VIDE); setModifie(null); setErreur(''); };
  const ouvrirModif = (x: ExerciceAdmin) => {
    const limite = x.dateLimite ? saisieDepuisIso(x.dateLimite) : { date: '', heure: '23:59' };
    setForm({ titre: x.titre, formation: x.formation || '', consignes: x.consignes || '', ...limite, affiche: x.affiche !== false });
    setModifie(x); setErreur('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (form.titre.trim().length < 3) { setErreur("Écrivez le titre de l'exercice."); return; }
    setEnregistre(true); setErreur('');
    try {
      const { exercice } = await api('enregistrer', {
        exercice: {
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
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => { setForm(null); setErreur(''); }} className="rounded-xl px-4 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-300 dark:text-slate-300 dark:ring-slate-700 cursor-pointer">Annuler</button>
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
