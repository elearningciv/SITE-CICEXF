import React, { useMemo, useState } from 'react';
import { CalendarDays, Copy, ExternalLink, Eye, EyeOff, MessageCircle, Pencil, Plus, Save, ShieldCheck, Trash2, UserCog, Video, X } from 'lucide-react';
import {
  classesActives, enregistrerClasses, etatClasse, heureLisible, isoDepuisSaisie, jourCourt, lienAnimateur, lienClasse, lienWhatsApp,
  MENTION_FUSEAU, messagePartage, OUVERTURE_AVANT_MIN, nouvelIdClasse, nouvelleSalle, saisieDepuisIso, seancesTriees, titreClasse, useClassesLive, useMaintenant,
  type ClasseVirtuelle as Classe, type EtatClasse
} from '../lib/classeVirtuelle';
import { corrigerTitre } from '../lib/seoText';

interface SeanceSaisie { date: string; debut: string; fin: string }
interface Saisie {
  formationId: string;
  formation: string;
  titre: string;
  administrateur: string;
  moderateur: string;
  consignes: string;
  publique: boolean;
  seances: SeanceSaisie[];
}

const AUTRE = '__autre';
const aujourdhui = () => new Date().toISOString().slice(0, 10);
const VIDE = (): Saisie => ({
  formationId: '', formation: '', titre: '', administrateur: 'CICEXF', moderateur: '', consignes: '', publique: true,
  seances: [{ date: aujourdhui(), debut: '09:00', fin: '12:00' }]
});
const jourSuivant = (date: string) => {
  const d = new Date(`${date || aujourdhui()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

const derniere = (c: Classe) => { const l = seancesTriees(c); return l[l.length - 1]?.debut || ''; };

const LIBELLES: Record<EtatClasse, [string, string]> = {
  'en-cours': ['En cours', 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'],
  ouverte: ['Salle ouverte', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'],
  'a-venir': ['À venir', 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'],
  terminee: ['Terminée', 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300']
};

/**
 * Administration : classes virtuelles (formations en visioconférence sur Jitsi Meet).
 * Une classe par formation, avec ses séances, son administrateur et son modérateur, et deux liens :
 * celui des participants et celui des animateurs.
 */
export default function AdminClasseVirtuelle({ formations }: { formations: any[] }) {
  const live = useClassesLive();
  return <GestionClasses formations={formations} {...live} enregistrer={enregistrerClasses} />;
}

/** Écran de gestion : liste des classes, formulaire, liens à partager */
export function GestionClasses({ formations, classes, pret, erreur: erreurLecture, enregistrer }: {
  formations: any[];
  classes: Classe[];
  pret: boolean;
  erreur: string;
  enregistrer: (items: Classe[]) => Promise<unknown>;
}) {
  const maintenant = useMaintenant();
  const [form, setForm] = useState<Saisie>(VIDE);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [erreur, setErreur] = useState('');
  const [info, setInfo] = useState<{ id: string; texte: string } | null>(null);
  const [voirTerminees, setVoirTerminees] = useState(false);

  const choix = useMemo(() => formations
    .filter(f => f && f.id && f.title)
    .map(f => ({ id: String(f.id), titre: corrigerTitre(String(f.title)) }))
    .sort((a, b) => a.titre.localeCompare(b.titre, 'fr')), [formations]);

  const actives = classesActives(classes, maintenant);
  const terminees = classes.filter(c => etatClasse(c, maintenant) === 'terminee')
    .sort((a, b) => derniere(b).localeCompare(derniere(a)));

  const ouvrirNouvelle = () => { setForm(VIDE()); setEditingId(null); setErreur(''); setShowForm(true); };
  const ouvrirModif = (c: Classe) => {
    const connue = !!c.formationId && choix.some(f => f.id === c.formationId);
    setForm({
      formationId: connue ? c.formationId! : AUTRE,
      formation: c.formation,
      titre: c.titre || '',
      administrateur: c.administrateur || '',
      moderateur: c.moderateur || '',
      consignes: c.consignes || '',
      publique: c.publique !== false,
      seances: seancesTriees(c).map(s => ({ date: saisieDepuisIso(s.debut).date, debut: saisieDepuisIso(s.debut).heure, fin: saisieDepuisIso(s.fin).heure }))
    });
    setEditingId(c.id); setErreur(''); setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const persist = async (next: Classe[]) => {
    setSaving(true); setErreur('');
    try {
      await enregistrer(next);
      return true;
    } catch (err) {
      console.error('Classe virtuelle :', err);
      setErreur("Enregistrement impossible. Vérifiez que vous êtes connecté avec un compte administrateur.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    const formation = form.formationId && form.formationId !== AUTRE
      ? choix.find(f => f.id === form.formationId)?.titre || form.formation
      : form.formation.trim();
    if (!formation) { setErreur('Choisissez la formation (ou écrivez son titre).'); return; }
    if (!form.moderateur.trim()) { setErreur('Indiquez le modérateur (le formateur).'); return; }
    const seances = form.seances.filter(s => s.date);
    if (!seances.length) { setErreur('Ajoutez au moins une séance avec sa date.'); return; }
    if (seances.some(s => !s.debut || !s.fin || s.fin <= s.debut)) { setErreur("Chaque séance doit finir après son heure de début."); return; }

    const ancienne = editingId ? classes.find(c => c.id === editingId) : null;
    const id = ancienne?.id || nouvelIdClasse(form.titre.trim() || formation, classes.map(c => c.id));
    const entree: Classe = {
      id,
      formationId: form.formationId && form.formationId !== AUTRE ? form.formationId : '',
      formation,
      titre: form.titre.trim(),
      administrateur: form.administrateur.trim(),
      moderateur: form.moderateur.trim(),
      consignes: form.consignes.trim(),
      publique: form.publique,
      salle: ancienne?.salle || nouvelleSalle(id),
      seances: seances
        .map(s => ({ debut: isoDepuisSaisie(s.date, s.debut), fin: isoDepuisSaisie(s.date, s.fin) }))
        .sort((a, b) => a.debut.localeCompare(b.debut)),
      creeLe: ancienne?.creeLe || new Date().toISOString(),
      majLe: new Date().toISOString()
    };
    const next = ancienne ? classes.map(c => (c.id === id ? entree : c)) : [...classes, entree];
    if (await persist(next)) {
      setShowForm(false);
      setInfo({ id, texte: ancienne ? 'Classe mise à jour.' : 'Classe créée : copiez les liens ci-dessous.' });
    }
  };

  const supprimer = async (c: Classe) => {
    if (!window.confirm(`Supprimer la classe « ${titreClasse(c)} » ? Son lien ne fonctionnera plus.`)) return;
    await persist(classes.filter(x => x.id !== c.id));
  };

  const copier = async (c: Classe, texte: string, quoi: string) => {
    try { await navigator.clipboard.writeText(texte); setInfo({ id: c.id, texte: `${quoi} copié.` }); }
    catch { setInfo({ id: c.id, texte }); }
  };

  const majSeance = (i: number, champ: keyof SeanceSaisie, valeur: string) =>
    setForm(f => ({ ...f, seances: f.seances.map((s, j) => (j === i ? { ...s, [champ]: valeur } : s)) }));
  const ajouterSeance = () => setForm(f => {
    const der = f.seances[f.seances.length - 1];
    return { ...f, seances: [...f.seances, { date: jourSuivant(der?.date), debut: der?.debut || '09:00', fin: der?.fin || '12:00' }] };
  });

  const input = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-brand-emerald';
  const bouton = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ring-1 cursor-pointer';

  const carteClasse = (c: Classe) => {
    const etat = etatClasse(c, maintenant);
    const [libelle, style] = LIBELLES[etat];
    return (
      <li key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style}`}>{libelle}</span>
              {c.publique === false && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <EyeOff className="h-3 w-3" /> Seulement par le lien
                </span>
              )}
            </div>
            <p className="mt-1.5 font-bold text-slate-900 dark:text-white">{titreClasse(c)}</p>
            {c.titre && c.titre !== c.formation && <p className="text-xs text-slate-500 dark:text-slate-400">{c.formation}</p>}
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Administrateur : {c.administrateur || '—'}</span>
              <span className="inline-flex items-center gap-1"><UserCog className="h-3.5 w-3.5" /> Modérateur : {c.moderateur || '—'}</span>
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {seancesTriees(c).map(s => (
                <li key={s.debut} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <CalendarDays className="h-3 w-3" /> {jourCourt(s.debut)} · {heureLisible(s.debut)}–{heureLisible(s.fin)}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button onClick={() => ouvrirModif(c)} title="Modifier" className="rounded-lg p-2 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800 cursor-pointer"><Pencil className="h-4 w-4" /></button>
            <button onClick={() => supprimer(c)} title="Supprimer" className="rounded-lg p-2 text-red-600 ring-1 ring-red-200 hover:bg-red-50 dark:ring-red-900 dark:hover:bg-red-950/40 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3 dark:border-slate-800 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950/60">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Lien des participants</p>
            <p className="truncate text-xs text-slate-700 dark:text-slate-300">{lienClasse(c.id)}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button onClick={() => copier(c, lienClasse(c.id), 'Lien des participants')} className={`${bouton} text-brand-blue ring-slate-300 hover:bg-white dark:text-sky-300 dark:ring-slate-700`}><Copy className="h-3.5 w-3.5" /> Copier</button>
              <a href={lienWhatsApp(messagePartage(c))} target="_blank" rel="noopener noreferrer" className={`${bouton} text-emerald-800 ring-emerald-300 hover:bg-emerald-50 dark:text-emerald-300 dark:ring-emerald-800`}><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
              <a href={lienClasse(c.id)} target="_blank" rel="noopener noreferrer" className={`${bouton} text-slate-700 ring-slate-300 hover:bg-white dark:text-slate-300 dark:ring-slate-700`}><Eye className="h-3.5 w-3.5" /> Voir</a>
            </div>
          </div>
          <div className="rounded-xl bg-amber-50 p-2.5 dark:bg-amber-950/30">
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">Lien des animateurs (administrateur et modérateur)</p>
            <p className="truncate text-xs text-slate-700 dark:text-slate-300">{lienAnimateur(c.id)}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button onClick={() => copier(c, lienAnimateur(c.id), 'Lien des animateurs')} className={`${bouton} text-amber-900 ring-amber-300 hover:bg-white dark:text-amber-200 dark:ring-amber-800`}><Copy className="h-3.5 w-3.5" /> Copier</button>
              <a href={lienWhatsApp(messagePartage(c, true))} target="_blank" rel="noopener noreferrer" className={`${bouton} text-emerald-800 ring-emerald-300 hover:bg-emerald-50 dark:text-emerald-300 dark:ring-emerald-800`}><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
              <a href={lienAnimateur(c.id)} target="_blank" rel="noopener noreferrer" className={`${bouton} text-white bg-brand-emerald ring-brand-emerald hover:bg-brand-emerald-dark`}><Video className="h-3.5 w-3.5" /> Ouvrir la salle</a>
            </div>
          </div>
        </div>
        {info?.id === c.id && <p className="mt-2 break-all text-xs font-semibold text-emerald-700 dark:text-emerald-300">{info.texte}</p>}
      </li>
    );
  };

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1 max-w-3xl">
          <p>
            Créez une classe par formation suivie en visioconférence. Elle a <strong>un seul lien pour toutes ses séances</strong>,
            à envoyer aux participants, et un lien pour les animateurs : l'administrateur et le modérateur (le formateur).
          </p>
          <p>
            La visio a lieu sur Jitsi Meet : gratuit, sans limite de durée, sans compte pour les participants. Le premier animateur
            qui ouvre la salle se connecte avec Google et devient modérateur ; il peut donner ce rôle à l'autre.
            Les participants entrent {OUVERTURE_AVANT_MIN} minutes avant chaque séance. Horaires à l'{MENTION_FUSEAU}.
          </p>
        </div>
        <button onClick={ouvrirNouvelle} className="shrink-0 bg-brand-emerald hover:bg-brand-emerald-dark text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center space-x-2 cursor-pointer">
          <Plus className="w-4 h-4" /><span>Nouvelle classe virtuelle</span>
        </button>
      </div>

      {(erreur || erreurLecture) && <p className="rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">{erreur || erreurLecture}</p>}

      {showForm && (
        <form onSubmit={valider} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <p className="sm:col-span-2 font-bold text-slate-900 dark:text-white">{editingId ? 'Modifier la classe' : 'Nouvelle classe virtuelle'}</p>
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 space-y-1">
            <span>Formation *</span>
            <select value={form.formationId} onChange={(e) => setForm({ ...form, formationId: e.target.value })} className={input}>
              <option value="">Choisir une formation…</option>
              {choix.map(f => <option key={f.id} value={f.id}>{f.titre}</option>)}
              <option value={AUTRE}>Autre (écrire le titre)</option>
            </select>
          </label>
          {form.formationId === AUTRE ? (
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 space-y-1">
              <span>Titre de la formation *</span>
              <input value={form.formation} onChange={(e) => setForm({ ...form, formation: e.target.value })} className={input} placeholder="Ex. : Atelier de suivi-évaluation" />
            </label>
          ) : <span className="hidden sm:block" />}
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 space-y-1 sm:col-span-2">
            <span>Titre de la classe (facultatif)</span>
            <input value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} className={input} placeholder="Ex. : Session de janvier 2027 (sinon, le titre de la formation)" />
          </label>
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 space-y-1">
            <span>Administrateur de la classe</span>
            <input value={form.administrateur} onChange={(e) => setForm({ ...form, administrateur: e.target.value })} className={input} placeholder="Ex. : CICEXF, direction des formations" />
          </label>
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 space-y-1">
            <span>Modérateur (formateur) *</span>
            <input value={form.moderateur} onChange={(e) => setForm({ ...form, moderateur: e.target.value })} className={input} placeholder="Ex. : Dr Koné Ibrahim" />
          </label>

          <div className="sm:col-span-2 space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Séances * <span className="font-normal text-slate-500">({MENTION_FUSEAU})</span></p>
            {form.seances.map((s, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl bg-white p-2.5 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <span className="w-full text-[11px] font-bold uppercase text-slate-500 sm:w-auto sm:self-center">Séance {i + 1}</span>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 space-y-0.5">
                  <span>Date</span>
                  <input type="date" required value={s.date} onChange={(e) => majSeance(i, 'date', e.target.value)} className={input} />
                </label>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 space-y-0.5">
                  <span>Début</span>
                  <input type="time" required value={s.debut} onChange={(e) => majSeance(i, 'debut', e.target.value)} className={input} />
                </label>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 space-y-0.5">
                  <span>Fin</span>
                  <input type="time" required value={s.fin} onChange={(e) => majSeance(i, 'fin', e.target.value)} className={input} />
                </label>
                {form.seances.length > 1 && (
                  <button type="button" onClick={() => setForm(f => ({ ...f, seances: f.seances.filter((_, j) => j !== i) }))}
                    className="mb-0.5 rounded-lg p-2 text-red-600 ring-1 ring-red-200 hover:bg-red-50 dark:ring-red-900 cursor-pointer" title="Retirer cette séance">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={ajouterSeance} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-brand-blue ring-1 ring-slate-300 hover:bg-white dark:text-sky-300 dark:ring-slate-700 cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> Ajouter une séance (jour suivant)
            </button>
          </div>

          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 space-y-1 sm:col-span-2">
            <span>Consignes aux participants (facultatif)</span>
            <textarea rows={3} value={form.consignes} onChange={(e) => setForm({ ...form, consignes: e.target.value })} className={input}
              placeholder="Ex. : Préparez le support envoyé par e-mail. Pause de 15 minutes à 10 h 30." />
          </label>
          <label className="sm:col-span-2 flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={form.publique} onChange={(e) => setForm({ ...form, publique: e.target.checked })} className="mt-1" />
            <span>Afficher cette classe sur la page « Classe virtuelle » du site (sinon, elle s'ouvre seulement avec son lien).</span>
          </label>

          <div className="sm:col-span-2 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 ring-1 ring-slate-300 dark:ring-slate-700 cursor-pointer">Annuler</button>
            <button type="submit" disabled={saving} className="bg-brand-emerald hover:bg-brand-emerald-dark disabled:opacity-60 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 cursor-pointer">
              <Save className="w-4 h-4" /><span>{saving ? 'Enregistrement…' : 'Enregistrer'}</span>
            </button>
          </div>
        </form>
      )}

      {!pret ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
      ) : actives.length === 0 && !showForm ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
          <Video className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 font-semibold">Aucune classe virtuelle à venir.</p>
          <p>Cliquez sur « Nouvelle classe virtuelle » pour en créer une.</p>
        </div>
      ) : (
        <ul className="space-y-3">{actives.map(carteClasse)}</ul>
      )}

      {terminees.length > 0 && (
        <div>
          <button onClick={() => setVoirTerminees(v => !v)} className="text-xs font-bold text-slate-600 hover:text-brand-emerald dark:text-slate-400 cursor-pointer">
            {voirTerminees ? 'Masquer' : 'Voir'} les classes terminées ({terminees.length})
          </button>
          {voirTerminees && <ul className="mt-3 space-y-3 opacity-80">{terminees.map(carteClasse)}</ul>}
        </div>
      )}
      {info && !classes.some(c => c.id === info.id) && <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{info.texte}</p>}
      {classes.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <ExternalLink className="h-3.5 w-3.5" /> Une classe créée ou modifiée apparaît sur le site environ une minute après l'enregistrement ; son lien marche tout de suite.
        </p>
      )}
    </div>
  );
}
