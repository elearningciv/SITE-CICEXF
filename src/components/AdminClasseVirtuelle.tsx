import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, CheckCircle2, ClipboardList, Copy, Eye, KeyRound, Loader2, Mail, MessageCircle, MessageSquareText, Pencil, Plus, RefreshCw, Save,
  Send, Share2, ShieldCheck, Trash2, UserCog, Users, Video, X
} from 'lucide-react';
import {
  appelAdmin, ecrireParticipants, etatClasse, heureLisible, invitation, invitationAnimateur, isoDepuisSaisie, jourCourt, lienAnimateur,
  lienClasse, lienEmail, lienSms, lienWhatsApp, lireParticipants, MENTION_FUSEAU, OUVERTURE_AVANT_MIN, saisieDepuisIso, seancesTriees,
  sujetInvitation, titreClasse, useMaintenant, type ClasseAdmin, type EtatClasse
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
  participants: string;
  seances: SeanceSaisie[];
}
interface Presence { nom: string; role: string; le: string }

type Api = (action: string, donnees?: Record<string, unknown>) => Promise<any>;

const AUTRE = '__autre';
const aujourdhui = () => new Date().toISOString().slice(0, 10);
const VIDE = (): Saisie => ({
  formationId: '', formation: '', titre: '', administrateur: 'CICEXF', moderateur: '', consignes: '', participants: '',
  seances: [{ date: aujourdhui(), debut: '09:00', fin: '12:00' }]
});
const jourSuivant = (date: string) => {
  const d = new Date(`${date || aujourdhui()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const derniere = (c: ClasseAdmin) => { const l = seancesTriees(c); return l[l.length - 1]?.debut || ''; };

const LIBELLES: Record<EtatClasse, [string, string]> = {
  'en-cours': ['En cours', 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'],
  ouverte: ['Salle ouverte', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'],
  'a-venir': ['À venir', 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'],
  terminee: ['Terminée', 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300']
};

/**
 * Administration › Classe virtuelle : l'administrateur programme les classes (formations en
 * visioconférence dans le site), puis envoie le lien aux participants (WhatsApp, e-mail, SMS…).
 */
export default function AdminClasseVirtuelle({ formations }: { formations: any[] }) {
  return <GestionClasses formations={formations} api={appelAdmin} />;
}

export function GestionClasses({ formations, api }: { formations: any[]; api: Api }) {
  const maintenant = useMaintenant();
  const [classes, setClasses] = useState<ClasseAdmin[]>([]);
  const [daily, setDaily] = useState<{ domaine: string } | null>(null);
  const [pret, setPret] = useState(false);
  const [erreurLecture, setErreurLecture] = useState('');
  const [form, setForm] = useState<Saisie>(VIDE);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [erreur, setErreur] = useState('');
  const [info, setInfo] = useState<{ id: string; texte: string } | null>(null);
  const [voirTerminees, setVoirTerminees] = useState(false);

  const charger = async () => {
    setErreurLecture('');
    try {
      const r = await api('liste');
      setClasses(r.classes || []);
      setDaily(r.daily || null);
    } catch (e) {
      setErreurLecture((e as Error).message);
    } finally {
      setPret(true);
    }
  };
  useEffect(() => { charger(); }, []);

  const choix = useMemo(() => formations
    .filter(f => f && f.id && f.title)
    .map(f => ({ id: String(f.id), titre: corrigerTitre(String(f.title)) }))
    .sort((a, b) => a.titre.localeCompare(b.titre, 'fr')), [formations]);

  const actives = classes.filter(c => etatClasse(c, maintenant) !== 'terminee')
    .sort((a, b) => (seancesTriees(a)[0]?.debut || '').localeCompare(seancesTriees(b)[0]?.debut || ''));
  const terminees = classes.filter(c => etatClasse(c, maintenant) === 'terminee')
    .sort((a, b) => derniere(b).localeCompare(derniere(a)));

  const ouvrirNouvelle = () => { setForm(VIDE()); setEditingId(null); setErreur(''); setShowForm(true); };
  const ouvrirModif = (c: ClasseAdmin) => {
    const connue = !!c.formationId && choix.some(f => f.id === c.formationId);
    setForm({
      formationId: connue ? c.formationId! : AUTRE,
      formation: c.formation,
      titre: c.titre || '',
      administrateur: c.administrateur || '',
      moderateur: c.moderateur || '',
      consignes: c.consignes || '',
      participants: ecrireParticipants(c.participants || []),
      seances: seancesTriees(c).map(s => ({ date: saisieDepuisIso(s.debut).date, debut: saisieDepuisIso(s.debut).heure, fin: saisieDepuisIso(s.fin).heure }))
    });
    setEditingId(c.id); setErreur(''); setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    if (seances.some(s => !s.debut || !s.fin || s.fin <= s.debut)) { setErreur('Chaque séance doit finir après son heure de début.'); return; }

    setSaving(true); setErreur('');
    try {
      const r = await api('enregistrer', {
        classe: {
          id: editingId || undefined,
          formationId: form.formationId && form.formationId !== AUTRE ? form.formationId : '',
          formation,
          titre: form.titre.trim(),
          administrateur: form.administrateur.trim(),
          moderateur: form.moderateur.trim(),
          consignes: form.consignes.trim(),
          participants: lireParticipants(form.participants),
          seances: seances.map(s => ({ debut: isoDepuisSaisie(s.date, s.debut), fin: isoDepuisSaisie(s.date, s.fin) }))
        }
      });
      const c: ClasseAdmin = r.classe;
      setClasses(l => (l.some(x => x.id === c.id) ? l.map(x => (x.id === c.id ? c : x)) : [...l, c]));
      setShowForm(false);
      setInfo({ id: c.id, texte: editingId ? 'Classe mise à jour.' : 'Classe programmée : envoyez maintenant le lien aux participants.' });
      setTimeout(() => document.getElementById(`classe-${c.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const supprimer = async (c: ClasseAdmin) => {
    if (!window.confirm(`Supprimer la classe « ${titreClasse(c)} » ? Ses liens ne fonctionneront plus.`)) return;
    try {
      await api('supprimer', { id: c.id });
      setClasses(l => l.filter(x => x.id !== c.id));
    } catch (err) {
      setErreur((err as Error).message);
    }
  };

  const nouvelleCle = async (c: ClasseAdmin) => {
    if (!window.confirm("Changer le lien des animateurs ? L'ancien lien ne permettra plus d'animer la classe : envoyez le nouveau au formateur.")) return;
    try {
      const r = await api('nouvelleCle', { id: c.id });
      setClasses(l => l.map(x => (x.id === c.id ? { ...x, cleAnimateur: r.cleAnimateur } : x)));
      setInfo({ id: c.id, texte: 'Nouveau lien des animateurs créé.' });
    } catch (err) {
      setErreur((err as Error).message);
    }
  };

  const majSeance = (i: number, champ: keyof SeanceSaisie, valeur: string) =>
    setForm(f => ({ ...f, seances: f.seances.map((s, j) => (j === i ? { ...s, [champ]: valeur } : s)) }));
  const ajouterSeance = () => setForm(f => {
    const der = f.seances[f.seances.length - 1];
    return { ...f, seances: [...f.seances, { date: jourSuivant(der?.date), debut: der?.debut || '09:00', fin: der?.fin || '12:00' }] };
  });
  const lus = lireParticipants(form.participants);
  const carte = (c: ClasseAdmin) => (
    <CarteClasse key={c.id} c={c} maintenant={maintenant} info={info?.id === c.id ? info.texte : ''} setInfo={(t) => setInfo({ id: c.id, texte: t })}
      onModifier={() => ouvrirModif(c)} onSupprimer={() => supprimer(c)} onNouvelleCle={() => nouvelleCle(c)} api={api} />
  );

  const input = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-brand-emerald';

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1 max-w-3xl">
          <p>
            Programmez ici les formations en visioconférence. Chaque classe a <strong>un seul lien pour toutes ses séances</strong> :
            envoyez-le aux participants par WhatsApp, e-mail ou SMS. La classe n'apparaît pas dans le menu du site : elle s'ouvre seulement avec ce lien.
          </p>
          <p>
            La visio se déroule sur le site du CICEXF. L'administrateur et le formateur l'animent avec le lien des animateurs et peuvent enregistrer le cours.
            Les participants entrent {OUVERTURE_AVANT_MIN} minutes avant chaque séance. Horaires à l'{MENTION_FUSEAU}.
          </p>
        </div>
        <button onClick={ouvrirNouvelle} className="shrink-0 bg-brand-emerald hover:bg-brand-emerald-dark text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center space-x-2 cursor-pointer">
          <Plus className="w-4 h-4" /><span>Programmer une classe</span>
        </button>
      </div>

      {pret && !erreurLecture && <ReglagesVisio daily={daily} api={api} onActive={setDaily} />}

      {(erreur || erreurLecture) && (
        <p className="flex flex-wrap items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
          {erreur || erreurLecture}
          {erreurLecture && <button onClick={charger} className="inline-flex items-center gap-1 font-bold underline cursor-pointer"><RefreshCw className="h-3.5 w-3.5" /> Réessayer</button>}
        </p>
      )}

      {showForm && (
        <form onSubmit={valider} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <p className="sm:col-span-2 font-bold text-slate-900 dark:text-white">{editingId ? 'Modifier la classe' : 'Programmer une classe virtuelle'}</p>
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
            <span>Participants (facultatif) : une personne par ligne, « Nom ; téléphone ; e-mail »</span>
            <textarea rows={4} value={form.participants} onChange={(e) => setForm({ ...form, participants: e.target.value })} className={`${input} font-mono text-xs`}
              placeholder={'Kouassi Aya ; 07 07 00 00 00 ; aya@exemple.com\nTraoré Moussa ; 05 05 00 00 00'} />
            <span className="block font-normal text-slate-500">
              {lus.length
                ? `${lus.length} participant${lus.length > 1 ? 's' : ''} : ${lus.filter(p => p.telephone).length} avec téléphone (WhatsApp), ${lus.filter(p => p.email).length} avec e-mail.`
                : 'Vous pouvez coller une liste copiée depuis Excel. Elle sert à envoyer l’invitation à chacun.'}
            </span>
          </label>

          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 space-y-1 sm:col-span-2">
            <span>Consignes aux participants (facultatif)</span>
            <textarea rows={3} value={form.consignes} onChange={(e) => setForm({ ...form, consignes: e.target.value })} className={input}
              placeholder="Ex. : Préparez le support envoyé par e-mail. Pause de 15 minutes à 10 h 30." />
          </label>

          <div className="sm:col-span-2 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 ring-1 ring-slate-300 dark:ring-slate-700 cursor-pointer">Annuler</button>
            <button type="submit" disabled={saving} className="bg-brand-emerald hover:bg-brand-emerald-dark disabled:opacity-60 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 cursor-pointer">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}<span>{saving ? 'Enregistrement…' : 'Enregistrer'}</span>
            </button>
          </div>
        </form>
      )}

      {!pret ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
      ) : actives.length === 0 && !showForm ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
          <Video className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 font-semibold">Aucune classe virtuelle programmée.</p>
          <p>Cliquez sur « Programmer une classe » pour en créer une.</p>
        </div>
      ) : (
        <ul className="space-y-3">{actives.map(carte)}</ul>
      )}

      {terminees.length > 0 && (
        <div>
          <button onClick={() => setVoirTerminees(v => !v)} className="text-xs font-bold text-slate-600 hover:text-brand-emerald dark:text-slate-400 cursor-pointer">
            {voirTerminees ? 'Masquer' : 'Voir'} les classes terminées ({terminees.length})
          </button>
          {voirTerminees && <ul className="mt-3 space-y-3 opacity-90">{terminees.map(carte)}</ul>}
        </div>
      )}
    </div>
  );
}

/** Clé du compte Daily (service vidéo) : collée une fois par le propriétaire */
function ReglagesVisio({ daily, api, onActive }: { daily: { domaine: string } | null; api: Api; onActive: (d: { domaine: string }) => void }) {
  const [ouvert, setOuvert] = useState(!daily);
  const [cle, setCle] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [ok, setOk] = useState(false);

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnvoi(true); setErreur('');
    try {
      const r = await api('reglages', { cle: cle.trim() });
      onActive(r.daily);
      setCle(''); setOuvert(false); setOk(true);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnvoi(false);
    }
  };

  if (daily && !ouvert) {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:ring-emerald-900">
        <CheckCircle2 className="h-4 w-4" /> {ok ? 'Clé enregistrée : la visio est activée.' : 'Visio activée.'}
        <span className="font-normal text-emerald-700 dark:text-emerald-400">Compte vidéo : {daily.domaine}</span>
        <button onClick={() => setOuvert(true)} className="ml-auto text-xs font-bold underline cursor-pointer">Changer la clé</button>
      </p>
    );
  }
  return (
    <form onSubmit={valider} className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 dark:bg-amber-950/30 dark:ring-amber-900">
      <p className="flex items-center gap-2 font-bold text-slate-900 dark:text-white"><KeyRound className="h-4 w-4 text-amber-700" /> Activer la visio (une seule fois)</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
        <li>Ouvrez <a href="https://dashboard.daily.co/signup" target="_blank" rel="noopener noreferrer" className="font-bold text-brand-blue underline dark:text-sky-300">dashboard.daily.co</a> et créez un compte gratuit (sans carte bancaire).</li>
        <li>Dans le menu de gauche, ouvrez <strong>Developers</strong>, puis copiez la clé <strong>API key</strong>.</li>
        <li>Collez-la ci-dessous et cliquez sur « Activer ».</li>
      </ol>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
        Gratuit jusqu'à 10 000 minutes par mois (par exemple 2 classes de 3 heures avec 25 personnes). Au-delà, Daily demande d'ajouter une carte.
        La clé est gardée sur le serveur du CICEXF et n'apparaît jamais sur le site.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input type="password" autoComplete="off" spellCheck={false} value={cle} onChange={(e) => setCle(e.target.value)} placeholder="Clé API Daily"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-emerald dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        <button type="submit" disabled={envoi || cle.trim().length < 20} className="inline-flex items-center gap-2 rounded-xl bg-brand-emerald px-4 py-2 text-xs font-bold text-white hover:bg-brand-emerald-dark disabled:opacity-60 cursor-pointer">
          {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Activer
        </button>
        {daily && <button type="button" onClick={() => setOuvert(false)} className="rounded-xl px-3 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-300 dark:text-slate-300 cursor-pointer">Annuler</button>}
      </div>
      {erreur && <p className="mt-2 text-sm font-semibold text-red-600">{erreur}</p>}
    </form>
  );
}

function CarteClasse({ c, maintenant, info, setInfo, onModifier, onSupprimer, onNouvelleCle, api }: {
  c: ClasseAdmin; maintenant: number; info: string; setInfo: (t: string) => void;
  onModifier: () => void; onSupprimer: () => void; onNouvelleCle: () => void; api: Api; key?: string;
}) {
  const [chacun, setChacun] = useState(false);
  const [envoyes, setEnvoyes] = useState<Record<number, boolean>>({});
  const [presences, setPresences] = useState<Presence[] | null>(null);
  const [chargePresences, setChargePresences] = useState(false);
  const etat = etatClasse(c, maintenant);
  const [libelle, style] = LIBELLES[etat];
  const participants = c.participants || [];
  const emails = participants.map(p => p.email).filter(Boolean);
  const telephones = participants.map(p => p.telephone).filter(Boolean);
  const texte = invitation(c);
  const bouton = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ring-1 cursor-pointer';
  const neutre = `${bouton} text-slate-700 ring-slate-300 hover:bg-white dark:text-slate-300 dark:ring-slate-700`;

  const copier = async (t: string, quoi: string) => {
    try { await navigator.clipboard.writeText(t); setInfo(`${quoi} copié.`); }
    catch { setInfo(t); }
  };
  const partager = async () => {
    try {
      await navigator.share({ title: sujetInvitation(c), text: texte });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') copier(texte, 'Message d’invitation');
    }
  };
  const voirPresences = async () => {
    if (presences) { setPresences(null); return; }
    setChargePresences(true);
    try {
      const r = await api('presences', { id: c.id });
      setPresences(r.presences || []);
    } catch (e) {
      setInfo((e as Error).message);
    } finally {
      setChargePresences(false);
    }
  };

  // Présences : une ligne par personne, avec sa première arrivée
  const liste = (() => {
    const vus = new Map<string, Presence & { fois: number }>();
    for (const p of presences || []) {
      const k = `${p.role}|${p.nom.trim().toLowerCase()}`;
      const x = vus.get(k);
      if (x) x.fois += 1; else vus.set(k, { ...p, fois: 1 });
    }
    return [...vus.values()];
  })();

  return (
    <li id={`classe-${c.id}`} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style}`}>{libelle}</span>
          <p className="mt-1.5 font-bold text-slate-900 dark:text-white">{titreClasse(c)}</p>
          {c.titre && c.titre !== c.formation && <p className="text-xs text-slate-500 dark:text-slate-400">{c.formation}</p>}
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Administrateur : {c.administrateur || '—'}</span>
            <span className="inline-flex items-center gap-1"><UserCog className="h-3.5 w-3.5" /> Modérateur : {c.moderateur || '—'}</span>
            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {participants.length} participant{participants.length > 1 ? 's' : ''} invité{participants.length > 1 ? 's' : ''}</span>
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
          <button onClick={onModifier} title="Modifier" className="rounded-lg p-2 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800 cursor-pointer"><Pencil className="h-4 w-4" /></button>
          <button onClick={onSupprimer} title="Supprimer" className="rounded-lg p-2 text-red-600 ring-1 ring-red-200 hover:bg-red-50 dark:ring-red-900 dark:hover:bg-red-950/40 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3 dark:border-slate-800 lg:grid-cols-2">
        {/* Participants */}
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Envoyer le lien aux participants</p>
          <p className="truncate text-xs text-slate-700 dark:text-slate-300">{lienClasse(c.id)}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <a href={lienWhatsApp(texte)} target="_blank" rel="noopener noreferrer" className={`${bouton} bg-[#25D366] text-white ring-[#25D366] hover:opacity-90`}><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
            <a href={lienEmail(emails, sujetInvitation(c), texte)} className={`${bouton} text-brand-blue ring-slate-300 hover:bg-white dark:text-sky-300 dark:ring-slate-700`}>
              <Mail className="h-3.5 w-3.5" /> E-mail{emails.length ? ` (${emails.length})` : ''}
            </a>
            <a href={lienSms(texte, telephones)} className={neutre}><MessageSquareText className="h-3.5 w-3.5" /> SMS</a>
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button onClick={partager} className={neutre}><Share2 className="h-3.5 w-3.5" /> Autres…</button>
            )}
            <button onClick={() => copier(texte, 'Message d’invitation')} className={neutre}><Copy className="h-3.5 w-3.5" /> Copier le message</button>
            <button onClick={() => copier(lienClasse(c.id), 'Lien')} className={neutre}><Copy className="h-3.5 w-3.5" /> Copier le lien</button>
            <a href={lienClasse(c.id)} target="_blank" rel="noopener noreferrer" className={neutre}><Eye className="h-3.5 w-3.5" /> Voir</a>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">WhatsApp : choisissez le groupe de la formation ou un contact. E-mail : les adresses des participants sont en copie cachée.</p>
          {participants.length > 0 && (
            <div className="mt-2">
              <button onClick={() => setChacun(v => !v)} className="inline-flex items-center gap-1 text-xs font-bold text-brand-blue hover:underline dark:text-sky-300 cursor-pointer">
                <Send className="h-3.5 w-3.5" /> {chacun ? 'Masquer' : 'Envoyer à chacun'} ({participants.length})
              </button>
              {chacun && (
                <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
                  {participants.map((p, i) => {
                    const perso = invitation(c, p.nom);
                    const marquer = () => setEnvoyes(x => ({ ...x, [i]: true }));
                    return (
                      <li key={i} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-white px-2 py-1.5 text-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                        {envoyes[i] && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                        <span className="min-w-0 flex-1 truncate font-semibold text-slate-800 dark:text-slate-200">{p.nom || p.telephone || p.email}</span>
                        {p.telephone && <a href={lienWhatsApp(perso, p.telephone)} onClick={marquer} target="_blank" rel="noopener noreferrer" className="rounded-md bg-[#25D366] px-2 py-1 font-bold text-white">WhatsApp</a>}
                        {p.email && <a href={lienEmail([p.email], sujetInvitation(c), perso, false)} onClick={marquer} className="rounded-md px-2 py-1 font-bold text-brand-blue ring-1 ring-slate-300 dark:text-sky-300 dark:ring-slate-700">E-mail</a>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Animateurs */}
        <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/30">
          <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">Lien des animateurs (administrateur et formateur)</p>
          <p className="truncate text-xs text-slate-700 dark:text-slate-300">{lienAnimateur(c)}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <a href={lienAnimateur(c)} target="_blank" rel="noopener noreferrer" className={`${bouton} text-white bg-brand-emerald ring-brand-emerald hover:bg-brand-emerald-dark`}><Video className="h-3.5 w-3.5" /> Ouvrir la salle</a>
            <a href={lienWhatsApp(invitationAnimateur(c, 'formateur et modérateur'))} target="_blank" rel="noopener noreferrer" className={`${bouton} text-emerald-800 ring-emerald-300 hover:bg-emerald-50 dark:text-emerald-300 dark:ring-emerald-800`}><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
            <a href={lienEmail([], `Animation : classe virtuelle CICEXF – ${titreClasse(c)}`, invitationAnimateur(c, 'formateur et modérateur'), false)} className={`${bouton} text-amber-900 ring-amber-300 hover:bg-white dark:text-amber-200 dark:ring-amber-800`}><Mail className="h-3.5 w-3.5" /> E-mail</a>
            <button onClick={() => copier(lienAnimateur(c), 'Lien des animateurs')} className={`${bouton} text-amber-900 ring-amber-300 hover:bg-white dark:text-amber-200 dark:ring-amber-800`}><Copy className="h-3.5 w-3.5" /> Copier</button>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            Ce lien permet de diriger la classe : couper les micros, retirer quelqu'un, enregistrer le cours. Envoyez-le seulement au formateur.{' '}
            <button onClick={onNouvelleCle} className="font-bold underline cursor-pointer">Changer ce lien</button>
          </p>
          <button onClick={voirPresences} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-900 hover:underline dark:text-amber-200 cursor-pointer">
            {chargePresences ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ClipboardList className="h-3.5 w-3.5" />} {presences ? 'Masquer les présences' : 'Voir les présences'}
          </button>
          {presences && (
            liste.length ? (
              <ul className="mt-2 max-h-60 space-y-0.5 overflow-y-auto text-xs text-slate-700 dark:text-slate-300">
                {liste.map((p, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-28 shrink-0 text-slate-500">{jourCourt(p.le)} {heureLisible(p.le)}</span>
                    <span className="font-semibold">{p.nom}</span>
                    {p.role === 'animateur' && <span className="text-amber-700">(animateur)</span>}
                    {p.fois > 1 && <span className="text-slate-500">· {p.fois} entrées</span>}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-xs text-slate-500">Personne n'est encore entré dans la salle.</p>
          )}
        </div>
      </div>
      {info && <p className="mt-2 break-all text-xs font-semibold text-emerald-700 dark:text-emerald-300">{info}</p>}
    </li>
  );
}
