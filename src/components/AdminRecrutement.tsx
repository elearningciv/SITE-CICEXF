import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, ArrowLeft, Briefcase, CalendarClock, Check, Copy, Download, Eye, FileSpreadsheet, FileText, FolderArchive, FolderOpen,
  Inbox, Loader2, Lock, Mail, MousePointerClick, Pencil, Phone, Plus, RefreshCw, ShieldCheck, Star, Trash2, Unlock, UploadCloud, Users, X
} from 'lucide-react';
import {
  acceptAttr, changerStatutCandidature, chargerCandidatures, chargerStatsOffres, CONTRATS, dateLongue, ecouterOffres, enregistrerOffre,
  EXT_ANNEXES, extensionOf, finDateLimite, formatTaille, lienFichier, lienOffre, MAX_ANNEXE, nouvelIdOffre,
  nePasCompterCeNavigateur, noterCandidature, offreOuverte, STATS_VIDES, STATUT_LABEL, STATUTS_CANDIDATURE, supprimerCandidature, supprimerFichier, supprimerOffre,
  telechargerDossiersZip, televerserAnnexe, verifierFichier,
  type AnnexeOffre, type Candidature, type EvaluationDossier, type StatsOffre, type OffreRecrutement, type StatutCandidature, type StatutOffre
} from '../lib/recrutement';

/** Onglet d'administration « Recrutement » : offres (avec annexes) et candidatures reçues */
export default function AdminRecrutement() {
  const [vue, setVue] = useState<'offres' | 'candidatures'>('offres');
  const [offres, setOffres] = useState<OffreRecrutement[] | null>(null);
  const [erreurOffres, setErreurOffres] = useState('');
  const [candidatures, setCandidatures] = useState<Candidature[] | null>(null);
  const [erreurCand, setErreurCand] = useState('');
  const [chargementCand, setChargementCand] = useState(false);
  const [filtreOffre, setFiltreOffre] = useState('');
  const [edition, setEdition] = useState<{ offre: OffreRecrutement; nouvelle: boolean } | null>(null);
  const [info, setInfo] = useState('');
  const [stats, setStats] = useState<Record<string, StatsOffre> | null>(null);

  useEffect(() => ecouterOffres(
    (o) => { setOffres(o); setErreurOffres(''); },
    (e) => { console.error('Offres de recrutement :', e); setErreurOffres('Les offres ne peuvent pas être chargées. Vérifiez votre connexion administrateur, puis rechargez la page.'); setOffres([]); }
  ), []);

  const charger = async () => {
    setChargementCand(true); setErreurCand('');
    try { setCandidatures(await chargerCandidatures()); }
    catch (e) { console.error('Candidatures :', e); setErreurCand('Les candidatures ne peuvent pas être chargées. Réessayez.'); }
    finally { setChargementCand(false); }
  };
  useEffect(() => { charger(); }, []);

  // Les visites faites depuis ce navigateur d'administration ne faussent pas les chiffres
  useEffect(() => { nePasCompterCeNavigateur(); }, []);
  // Vues et clics, rechargés à chaque retour sur la liste des offres
  useEffect(() => {
    if (vue !== 'offres' || edition) return;
    let actif = true;
    chargerStatsOffres()
      .then(s => { if (actif) setStats(s); })
      .catch(e => { console.error('Vues et clics des offres :', e); if (actif) setStats(v => v || {}); });
    return () => { actif = false; };
  }, [vue, edition]);

  useEffect(() => { if (!info) return; const t = setTimeout(() => setInfo(''), 3500); return () => clearTimeout(t); }, [info]);

  const parOffre = useMemo(() => {
    const m: Record<string, { total: number; nouvelles: number }> = {};
    for (const c of candidatures || []) {
      const x = (m[c.offreId] ||= { total: 0, nouvelles: 0 });
      x.total++; if (c.statut === 'Nouvelle') x.nouvelles++;
    }
    return m;
  }, [candidatures]);
  const nouvelles = (candidatures || []).filter(c => c.statut === 'Nouvelle').length;

  const copier = async (texte: string, message: string) => {
    try { await navigator.clipboard.writeText(texte); setInfo(message); }
    catch { window.prompt('Copiez ce lien :', texte); }
  };

  const nouvelleOffre = () => setEdition({
    nouvelle: true,
    offre: { id: '', titre: '', reference: '', lieu: 'Abidjan, Côte d\'Ivoire', contrat: '', dateLimite: '', description: '', dossier: '', noteMinimale: null, statut: 'ouverte', annexes: [], publieLe: '', majLe: '' }
  });

  if (edition) {
    return (
      <EditeurOffre
        initiale={edition.offre}
        nouvelle={edition.nouvelle}
        onFermer={(message) => { setEdition(null); if (message) setInfo(message); }}
        onCopier={copier}
      />
    );
  }

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button onClick={() => setVue('offres')} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${vue === 'offres' ? 'bg-white text-slate-900 shadow dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
            <Briefcase className="h-4 w-4" /> Offres {offres ? `(${offres.length})` : ''}
          </button>
          <button onClick={() => setVue('candidatures')} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${vue === 'candidatures' ? 'bg-white text-slate-900 shadow dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
            <Inbox className="h-4 w-4" /> Candidatures {candidatures ? `(${candidatures.length})` : ''}
            {nouvelles > 0 && <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white">{nouvelles} nouvelle{nouvelles > 1 ? 's' : ''}</span>}
          </button>
        </div>
        {vue === 'offres' ? (
          <button onClick={nouvelleOffre} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-emerald px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-emerald-dark cursor-pointer">
            <Plus className="h-4 w-4" /> Nouvelle offre
          </button>
        ) : (
          <button onClick={charger} disabled={chargementCand} className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800 cursor-pointer">
            <RefreshCw className={`h-4 w-4 ${chargementCand ? 'animate-spin' : ''}`} /> Actualiser
          </button>
        )}
      </div>

      {info && <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{info}</p>}

      {vue === 'offres' ? (
        <ListeOffres
          offres={offres}
          stats={stats}
          erreur={erreurOffres}
          parOffre={parOffre}
          onModifier={(o) => setEdition({ offre: o, nouvelle: false })}
          onCopier={copier}
          onVoirCandidatures={(id) => { setFiltreOffre(id); setVue('candidatures'); }}
          onInfo={setInfo}
        />
      ) : (
        <ListeCandidatures
          candidatures={candidatures}
          setCandidatures={setCandidatures}
          erreur={erreurCand}
          offres={offres || []}
          filtreOffre={filtreOffre}
          setFiltreOffre={setFiltreOffre}
          onInfo={setInfo}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Offres

const IconeFichier = ({ name, className }: { name: string; className?: string }) =>
  ['xls', 'xlsx', 'ods'].includes(extensionOf(name)) ? <FileSpreadsheet className={className} /> : <FileText className={className} />;

function BadgeOffre({ offre }: { offre: OffreRecrutement }) {
  const expiree = offre.statut === 'ouverte' && !offreOuverte(offre);
  const style = offre.statut === 'brouillon' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
    : offre.statut === 'cloturee' || expiree ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300';
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${style}`}>{expiree ? 'Date limite passée' : STATUT_LABEL[offre.statut]}</span>;
}

/** Vues et clics d'une offre publiée (comptés sur le site, hors navigateurs de l'administration) */
function VuesEtClics({ s }: { s: StatsOffre | null }) {
  if (!s) return <div className="mt-2 h-6 w-64 max-w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />;
  const clics = s.ouvertures + s.postuler + s.consulter + s.telecharger + s.partager;
  const nb = (n: number) => n.toLocaleString('fr-FR');
  const pluriel = (n: number, mot: string) => `${nb(n)} ${mot}${n > 1 ? 's' : ''}`;
  const detail: [string, number][] = [
    ['Ouverte depuis la liste', s.ouvertures], ['Postuler', s.postuler], ['Consulter un document', s.consulter],
    ['Télécharger un document', s.telecharger], ['Partager', s.partager]
  ];
  return (
    <div className="mt-2 space-y-1">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span title="Nombre de fois où la page de l'offre a été ouverte" className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 font-bold text-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
          <Eye className="h-3.5 w-3.5" /> {pluriel(s.vues, 'vue')}
        </span>
        <span title="Nombre d'appareils différents qui ont ouvert l'offre" className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <Users className="h-3.5 w-3.5" /> {pluriel(s.visiteurs, 'visiteur')}
        </span>
        <span title="Clics sur l'offre dans la liste et sur les boutons de sa page" className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          <MousePointerClick className="h-3.5 w-3.5" /> {pluriel(clics, 'clic')}
        </span>
      </div>
      {clics > 0 && (
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          {detail.filter(([, n]) => n > 0).map(([libelle, n]) => `${libelle} : ${nb(n)}`).join(' · ')}
        </p>
      )}
    </div>
  );
}

function ListeOffres({ offres, stats, erreur, parOffre, onModifier, onCopier, onVoirCandidatures, onInfo }: {
  offres: OffreRecrutement[] | null;
  stats: Record<string, StatsOffre> | null;
  erreur: string;
  parOffre: Record<string, { total: number; nouvelles: number }>;
  onModifier: (o: OffreRecrutement) => void;
  onCopier: (texte: string, message: string) => void;
  onVoirCandidatures: (id: string) => void;
  onInfo: (m: string) => void;
}) {
  const [occupe, setOccupe] = useState('');
  const [erreurAction, setErreurAction] = useState('');

  const basculer = async (o: OffreRecrutement) => {
    const statut: StatutOffre = o.statut === 'ouverte' ? 'cloturee' : 'ouverte';
    setOccupe(o.id); setErreurAction('');
    try { await enregistrerOffre({ ...o, statut }); onInfo(statut === 'ouverte' ? 'Offre ouverte aux candidatures.' : 'Offre clôturée : elle reste visible, sans formulaire de candidature.'); }
    catch (e) { console.error(e); setErreurAction('Modification impossible. Réessayez.'); }
    finally { setOccupe(''); }
  };

  const supprimer = async (o: OffreRecrutement) => {
    if (!window.confirm(`Supprimer l'offre « ${o.titre} » et ses documents ? Elle disparaîtra du site. Les candidatures déjà reçues restent consultables.`)) return;
    setOccupe(o.id); setErreurAction('');
    try { await supprimerOffre(o); onInfo('Offre supprimée.'); }
    catch (e) { console.error(e); setErreurAction('Suppression impossible. Réessayez.'); }
    finally { setOccupe(''); }
  };

  if (!offres) return <div className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Les offres ouvertes ou clôturées apparaissent dans l'onglet « Actualités › Recrutement » du site, environ une minute après leur enregistrement.
        Chaque offre a son lien à partager ; chaque document joint a aussi son lien de téléchargement direct.
        Sous chaque offre : ses vues et ses clics sur le site (comptés depuis le 15 décembre 2026, sans vos propres visites).
      </p>
      {erreur && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">{erreur}</p>}
      {erreurAction && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">{erreurAction}</p>}
      {offres.length === 0 && !erreur && (
        <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          Aucune offre pour le moment. Cliquez sur « Nouvelle offre » pour publier votre premier recrutement.
        </p>
      )}
      {offres.map(o => {
        const n = parOffre[o.id];
        return (
          <div key={o.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <BadgeOffre offre={o} />
                  {o.reference && <span className="text-xs font-semibold text-slate-500">Réf. {o.reference}</span>}
                </div>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">{o.titre || 'Sans titre'}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {[o.lieu, o.contrat, o.dateLimite ? `date limite : ${dateLongue(o.dateLimite)}` : 'sans date limite'].filter(Boolean).join(' · ')}
                </p>
                {o.statut !== 'brouillon' && <VuesEtClics s={stats ? stats[o.id] || STATS_VIDES : null} />}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button onClick={() => onVoirCandidatures(o.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 cursor-pointer">
                  <Users className="h-4 w-4" /> {n?.total || 0} candidature{(n?.total || 0) > 1 ? 's' : ''}
                  {n?.nouvelles ? <span className="rounded-full bg-red-600 px-1.5 text-[10px] font-black text-white">{n.nouvelles}</span> : null}
                </button>
                <button onClick={() => onCopier(lienOffre(o.id), "Lien de l'offre copié : collez-le dans vos messages et publications.")} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-brand-blue hover:bg-blue-50 dark:text-sky-300 dark:hover:bg-slate-800 cursor-pointer">
                  <Copy className="h-4 w-4" /> Lien de l'offre
                </button>
                <a href={lienOffre(o.id)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
                  <Eye className="h-4 w-4" /> Voir
                </a>
                <button onClick={() => onModifier(o)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer">
                  <Pencil className="h-4 w-4" /> Modifier
                </button>
                {o.statut !== 'brouillon' && (
                  <button onClick={() => basculer(o)} disabled={occupe === o.id} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer">
                    {o.statut === 'ouverte' ? <><Lock className="h-4 w-4" /> Clôturer</> : <><Unlock className="h-4 w-4" /> Rouvrir</>}
                  </button>
                )}
                <button onClick={() => supprimer(o)} disabled={occupe === o.id} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                  {occupe === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Supprimer
                </button>
              </div>
            </div>
            {o.annexes.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {o.annexes.map(a => (
                  <li key={a.id} className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-slate-50 py-1 pl-2.5 pr-1 text-xs dark:bg-slate-800/60">
                    <IconeFichier name={a.name} className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span className="truncate font-semibold text-slate-700 dark:text-slate-300" title={a.name}>{a.name}</span>
                    <button onClick={() => onCopier(a.url, `Lien de téléchargement de « ${a.name} » copié.`)} title="Copier le lien de téléchargement" className="rounded-md p-1 text-brand-blue hover:bg-white dark:text-sky-300 dark:hover:bg-slate-700 cursor-pointer">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function EditeurOffre({ initiale, nouvelle, onFermer, onCopier }: {
  initiale: OffreRecrutement;
  nouvelle: boolean;
  onFermer: (message?: string) => void;
  onCopier: (texte: string, message: string) => void;
}) {
  const [offre, setOffre] = useState<OffreRecrutement>(initiale);
  // Dossier des annexes, fixé dès l'ouverture ; l'identifiant (et le lien) d'une nouvelle offre est tiré de son intitulé à l'enregistrement
  const [dossier] = useState(() => initiale.id || nouvelIdOffre('offre'));
  const [envois, setEnvois] = useState<{ name: string; pct: number }[]>([]);
  const [ajoutees, setAjoutees] = useState<string[]>([]);
  const [retirees, setRetirees] = useState<AnnexeOffre[]>([]);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [enregistrement, setEnregistrement] = useState(false);

  const set = <K extends keyof OffreRecrutement>(k: K, v: OffreRecrutement[K]) => setOffre(o => ({ ...o, [k]: v }));
  const enCours = envois.length > 0;

  const ajouterFichiers = async (liste: FileList | null) => {
    if (!liste) return;
    const fichiers = Array.from(liste);
    const rejets: string[] = [];
    const bons = fichiers.filter(f => { const e = verifierFichier(f, EXT_ANNEXES, MAX_ANNEXE); if (e) rejets.push(e); return !e; });
    setErreurs(rejets);
    for (const f of bons) {
      setEnvois(v => [...v, { name: f.name, pct: 0 }]);
      try {
        const a = await televerserAnnexe(dossier, f, (pct) => setEnvois(v => v.map(x => (x.name === f.name ? { ...x, pct } : x))));
        setOffre(o => ({ ...o, annexes: [...o.annexes, a] }));
        setAjoutees(v => [...v, a.path]);
      } catch (e) {
        setErreurs(v => [...v, e instanceof Error ? e.message : `« ${f.name} » n'a pas pu être envoyé.`]);
      } finally {
        setEnvois(v => v.filter(x => x.name !== f.name));
      }
    }
  };

  const retirer = (a: AnnexeOffre) => {
    setOffre(o => ({ ...o, annexes: o.annexes.filter(x => x.id !== a.id) }));
    if (ajoutees.includes(a.path)) { supprimerFichier(a.path).catch(() => {}); setAjoutees(v => v.filter(p => p !== a.path)); }
    else setRetirees(v => [...v, a]);
  };

  const deplacer = (i: number, d: -1 | 1) => setOffre(o => {
    const a = [...o.annexes]; const j = i + d;
    if (j < 0 || j >= a.length) return o;
    [a[i], a[j]] = [a[j], a[i]];
    return { ...o, annexes: a };
  });

  const annuler = async () => {
    if (enCours) return;
    if (ajoutees.length && !window.confirm('Abandonner les modifications ? Les documents ajoutés seront supprimés.')) return;
    for (const p of ajoutees) await supprimerFichier(p).catch(() => {});
    onFermer();
  };

  const enregistrer = async () => {
    const e: string[] = [];
    if (!offre.titre.trim()) e.push("Indiquez l'intitulé du poste.");
    if (offre.dateLimite && !finDateLimite(offre.dateLimite)) e.push('La date limite est invalide.');
    setErreurs(e);
    if (e.length) return;
    setEnregistrement(true);
    const id = offre.id || nouvelIdOffre(offre.titre);
    try {
      await enregistrerOffre({ ...offre, id });
      for (const a of retirees) await supprimerFichier(a.path).catch(() => {});
      onFermer(offre.statut === 'brouillon'
        ? 'Brouillon enregistré : il n\'est pas visible sur le site.'
        : `Offre enregistrée : elle apparaît sur le site d'ici une minute. Lien : ${lienOffre(id)}`);
    } catch (err) {
      console.error('Enregistrement de l\'offre :', err);
      setErreurs(["L'offre n'a pas pu être enregistrée. Vérifiez votre connexion administrateur, puis réessayez."]);
    } finally {
      setEnregistrement(false);
    }
  };

  const dateDepassee = offre.statut === 'ouverte' && !!offre.dateLimite && !offreOuverte(offre);
  const champ = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white';
  const label = 'mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300';

  return (
    <div className="p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">{nouvelle ? 'Nouvelle offre de recrutement' : "Modifier l'offre"}</h3>
        {!nouvelle && (
          <button onClick={() => onCopier(lienOffre(offre.id), "Lien de l'offre copié.")} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-brand-blue hover:bg-blue-50 dark:text-sky-300 dark:hover:bg-slate-800 cursor-pointer">
            <Copy className="h-4 w-4" /> Copier le lien de l'offre
          </button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label className={label} htmlFor="off-titre">Intitulé du poste *</label>
          <input id="off-titre" className={champ} value={offre.titre} onChange={e => set('titre', e.target.value)} maxLength={180} placeholder="Ex. : Consultant(e) en suivi-évaluation de projets" />
        </div>
        <div>
          <label className={label} htmlFor="off-ref">Référence</label>
          <input id="off-ref" className={champ} value={offre.reference} onChange={e => set('reference', e.target.value)} maxLength={60} placeholder="Ex. : CICEXF/REC/2027-01" />
        </div>
        <div>
          <label className={label} htmlFor="off-lieu">Lieu</label>
          <input id="off-lieu" className={champ} value={offre.lieu} onChange={e => set('lieu', e.target.value)} maxLength={120} />
        </div>
        <div>
          <label className={label} htmlFor="off-contrat">Type de contrat</label>
          <input id="off-contrat" className={champ} list="off-contrats" value={offre.contrat} onChange={e => set('contrat', e.target.value)} maxLength={80} placeholder="Choisissez ou saisissez" />
          <datalist id="off-contrats">{CONTRATS.map(c => <option key={c} value={c} />)}</datalist>
        </div>
        <div>
          <label className={label} htmlFor="off-date">Date limite de candidature</label>
          <input id="off-date" type="date" className={champ} value={offre.dateLimite} onChange={e => set('dateLimite', e.target.value)} />
          <p className="mt-1 text-[11px] text-slate-500">Le formulaire de candidature se ferme automatiquement après ce jour.</p>
        </div>
        <div className="md:col-span-2">
          <label className={label} htmlFor="off-desc">Description du poste</label>
          <textarea id="off-desc" className={`${champ} min-h-[180px]`} value={offre.description} onChange={e => set('description', e.target.value)} maxLength={20000}
            placeholder={"Contexte, missions, profil recherché, conditions…\n\nLaissez une ligne vide entre deux paragraphes. Commencez une ligne par « - » pour une liste à puces."} />
        </div>
        <div className="md:col-span-2">
          <label className={label} htmlFor="off-dossier">Pièces à fournir par les candidats</label>
          <p className="mb-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Une pièce par ligne. Avant chaque envoi, ADI vérifie que toutes ces pièces sont dans le dossier du candidat : s'il en manque une, l'envoi est bloqué.
            Écrivez « (facultatif) » après une pièce qui n'est pas obligatoire.
          </p>
          <textarea id="off-dossier" className={`${champ} min-h-[100px]`} value={offre.dossier} onChange={e => set('dossier', e.target.value)} maxLength={5000}
            placeholder={"- CV actualisé\n- Lettre de motivation\n- Formulaire de candidature (annexe) dûment rempli"} />
        </div>
        <div>
          <label className={label} htmlFor="off-note">Note minimale pour être contacté (sur 100)</label>
          <p className="mb-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Après chaque envoi, ADI note le dossier avec la grille de notation des TDR et donne sa note au candidat. Laissez vide pour reprendre le minimum écrit dans les TDR.
          </p>
          <input id="off-note" type="number" min={1} max={100} step={1} inputMode="numeric" className={`${champ} max-w-[140px]`}
            value={offre.noteMinimale ?? ''} placeholder="Ex. : 70"
            onChange={e => { const n = Math.round(Number(e.target.value)); set('noteMinimale', e.target.value === '' || !(n > 0) ? null : Math.min(100, n)); }} />
        </div>
      </div>

      <div>
        <p className={label}>Documents de l'offre (fiche de poste, termes de référence, formulaires Word ou Excel…)</p>
        <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
          Le premier document PDF est présenté comme les TDR, avec les boutons « Consulter les TDR » (lecture sur le site) et « Télécharger les TDR ».
          Joignez donc vos TDR en PDF et placez-les en tête avec les flèches.
        </p>
        {offre.annexes.length > 0 && (
          <ul className="mb-3 space-y-2">
            {offre.annexes.map((a, i) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                <span className="flex min-w-0 items-center gap-2">
                  <IconeFichier name={a.name} className="h-4 w-4 shrink-0 text-red-700 dark:text-red-300" />
                  <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200" title={a.name}>{a.name}</span>
                  <span className="shrink-0 text-xs text-slate-500">{a.type} · {formatTaille(a.size)}</span>
                </span>
                <span className="flex items-center gap-1">
                  <button onClick={() => deplacer(i, -1)} disabled={i === 0} title="Monter" className="rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer">↑</button>
                  <button onClick={() => deplacer(i, 1)} disabled={i === offre.annexes.length - 1} title="Descendre" className="rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer">↓</button>
                  <button onClick={() => onCopier(a.url, `Lien de téléchargement de « ${a.name} » copié.`)} title="Copier le lien de téléchargement" className="rounded-lg p-1.5 text-brand-blue hover:bg-blue-50 dark:text-sky-300 dark:hover:bg-slate-800 cursor-pointer"><Copy className="h-4 w-4" /></button>
                  <a href={a.url} title="Télécharger" className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"><Download className="h-4 w-4" /></a>
                  <button onClick={() => retirer(a)} title="Retirer" className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"><X className="h-4 w-4" /></button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {envois.map(x => (
          <p key={x.name} className="mb-2 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            <Loader2 className="h-4 w-4 animate-spin" /> {x.name} : envoi {x.pct} %
          </p>
        ))}
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 p-5 text-center hover:border-brand-emerald dark:border-slate-700">
          <UploadCloud className="h-7 w-7 text-brand-emerald" />
          <span className="text-sm font-bold text-slate-900 dark:text-white">Ajouter des documents</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">PDF, Word, Excel, PowerPoint, OpenDocument · {formatTaille(MAX_ANNEXE)} maximum par fichier</span>
          <input type="file" multiple accept={acceptAttr(EXT_ANNEXES)} onChange={e => { ajouterFichiers(e.target.files); e.target.value = ''; }} className="hidden" />
        </label>
      </div>

      <div>
        <p className={label}>Publication</p>
        <div className="flex flex-wrap gap-2">
          {(['ouverte', 'brouillon', 'cloturee'] as StatutOffre[]).map(s => (
            <button key={s} onClick={() => set('statut', s)} className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ring-1 cursor-pointer ${offre.statut === s ? 'bg-brand-blue text-white ring-brand-blue' : 'text-slate-700 ring-slate-300 hover:bg-slate-50 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800'}`}>
              {offre.statut === s && <Check className="h-3.5 w-3.5" />}
              {s === 'ouverte' ? 'Publiée, candidatures ouvertes' : s === 'brouillon' ? 'Brouillon (non visible)' : 'Publiée, candidatures closes'}
            </button>
          ))}
        </div>
        {dateDepassee && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <CalendarClock className="h-4 w-4" /> La date limite est passée : l'offre s'affichera comme clôturée tant que vous ne la reportez pas.
          </p>
        )}
      </div>

      {erreurs.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {erreurs.map((e, i) => <li key={i} className="flex items-start gap-1.5"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {e}</li>)}
        </ul>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <button onClick={annuler} disabled={enCours || enregistrement} className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer">Annuler</button>
        <button onClick={enregistrer} disabled={enCours || enregistrement} className="inline-flex items-center gap-2 rounded-xl bg-brand-emerald px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-emerald-dark disabled:opacity-60 cursor-pointer">
          {enregistrement ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {enCours ? 'Envoi des documents…' : "Enregistrer l'offre"}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Candidatures

const STYLE_STATUT: Record<StatutCandidature, string> = {
  'Nouvelle': 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  "En cours d'examen": 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  'Présélectionnée': 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  'Retenue': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  'Non retenue': 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
};

const csv = (v: string) => `"${v.replace(/"/g, '""')}"`;

/** Résultat du contrôle des pièces par ADI au moment du dépôt */
function BadgeVerification({ c }: { c: Candidature }) {
  const v = c.verification;
  if (!v) return null;
  if (v.statut === 'complet') {
    return (
      <span title={v.pieces.map(p => `${p.piece} : ${p.document || 'présente'}`).join('\n')} className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black uppercase text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
        <ShieldCheck className="h-3 w-3" /> Pièces vérifiées par ADI
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
      <AlertCircle className="h-3 w-3" /> Pièces à contrôler (vérification automatique impossible)
    </span>
  );
}

const nombre = (n: number) => String(n).replace('.', ',');
const texteMinimum = (e: EvaluationDossier) =>
  e.seuil === null ? 'minimum non indiqué' : e.atteint ? `minimum de ${nombre(e.seuil)} atteint` : `minimum de ${nombre(e.seuil)} non atteint`;

/** Note du dossier par ADI, avec la grille de l'offre */
function BadgeNote({ c }: { c: Candidature }) {
  const e = c.evaluation;
  if (!e) {
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-400">Pas encore notée</span>;
  }
  const style = e.atteint === true
    ? 'bg-emerald-600 text-white'
    : e.atteint === false ? 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300' : 'bg-brand-blue/10 text-brand-blue dark:bg-sky-400/15 dark:text-sky-300';
  return (
    <span title={texteMinimum(e)} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black ${style}`}>
      <Star className="h-3 w-3" /> {nombre(e.note)}/{e.sur}{e.seuil !== null ? (e.atteint ? ' · minimum atteint' : ' · minimum non atteint') : ''}
    </span>
  );
}

/** Détail de la note : critères éliminatoires, grille, synthèse */
function DetailNote({ e }: { e: EvaluationDossier }) {
  const parRubrique = new Map<string, EvaluationDossier['criteres']>();
  for (const x of e.criteres) parRubrique.set(x.rubrique || 'Critères', [...(parRubrique.get(x.rubrique || 'Critères') || []), x]);
  return (
    <div className="mt-1.5 space-y-2 pl-1 text-slate-700 dark:text-slate-300">
      <p>
        <strong>{nombre(e.note)}/{e.sur}</strong> ({texteMinimum(e)}) ·{' '}
        {e.grille === 'offre' ? 'grille de notation des TDR' : 'pas de grille dans les TDR : grille établie par ADI à partir du profil recherché'}
      </p>
      {e.eliminatoires.length > 0 && (
        <div>
          <p className="font-bold">Critères éliminatoires</p>
          <ul className="mt-0.5 space-y-0.5">
            {e.eliminatoires.map((x, i) => (
              <li key={i}>
                <span className={`font-bold ${x.rempli === 'oui' ? 'text-emerald-700 dark:text-emerald-300' : x.rempli === 'non' ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300'}`}>
                  {x.rempli === 'oui' ? '✓ rempli' : x.rempli === 'non' ? '✗ non rempli' : '? à vérifier'}
                </span>{' '}
                {x.critere}{x.justification ? ` – ${x.justification}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      {Array.from(parRubrique.entries()).map(([rubrique, lignes]) => (
        <div key={rubrique}>
          <p className="font-bold">{rubrique} : {nombre(lignes.reduce((t, x) => t + x.points, 0))}/{nombre(lignes.reduce((t, x) => t + x.max, 0))}</p>
          <ul className="mt-0.5 space-y-0.5">
            {lignes.map((x, i) => (
              <li key={i}><span className="font-semibold">{nombre(x.points)}/{nombre(x.max)}</span> · {x.critere}{x.justification ? ` – ${x.justification}` : ''}</li>
            ))}
          </ul>
        </div>
      ))}
      {e.synthese && <p><span className="font-bold">Synthèse d'ADI : </span>{e.synthese}</p>}
      <p className="text-[11px] text-slate-500">Note établie par ADI à partir du dossier : à confirmer par le comité de sélection.</p>
    </div>
  );
}

interface DossierOffre {
  id: string;
  titre: string;
  reference: string;
  total: number;
  nouvelles: number;
  /** Candidats dont la note atteint le minimum */
  retenus: number;
  derniere: Date | null;
  supprimee: boolean;
}

function ListeCandidatures({ candidatures, setCandidatures, erreur, offres, filtreOffre, setFiltreOffre, onInfo }: {
  candidatures: Candidature[] | null;
  setCandidatures: React.Dispatch<React.SetStateAction<Candidature[] | null>>;
  erreur: string;
  offres: OffreRecrutement[];
  filtreOffre: string;
  setFiltreOffre: (id: string) => void;
  onInfo: (m: string) => void;
}) {
  const [filtreStatut, setFiltreStatut] = useState('');
  const [recherche, setRecherche] = useState('');
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [occupe, setOccupe] = useState('');
  const [zip, setZip] = useState('');
  const [erreurAction, setErreurAction] = useState('');
  const [tri, setTri] = useState<'date' | 'note'>('note');
  const [notation, setNotation] = useState('');

  // Un dossier par offre : les offres publiées, et celles supprimées depuis qui ont reçu des candidatures
  const dossiers = useMemo(() => {
    const m = new Map<string, DossierOffre>(offres.map(o => [o.id, { id: o.id, titre: o.titre, reference: o.reference, total: 0, nouvelles: 0, retenus: 0, derniere: null, supprimee: false }]));
    for (const c of candidatures || []) {
      let d = m.get(c.offreId);
      if (!d) { d = { id: c.offreId, titre: c.offreTitre, reference: '', total: 0, nouvelles: 0, retenus: 0, derniere: null, supprimee: true }; m.set(c.offreId, d); }
      d.total++;
      if (c.evaluation?.atteint) d.retenus++;
      if (c.statut === 'Nouvelle') d.nouvelles++;
      if (c.createdAt && (!d.derniere || c.createdAt > d.derniere)) d.derniere = c.createdAt;
    }
    return Array.from(m.values()).sort((a, b) =>
      Number(b.total > 0) - Number(a.total > 0) || (b.derniere?.getTime() || 0) - (a.derniere?.getTime() || 0) || a.titre.localeCompare(b.titre));
  }, [offres, candidatures]);
  const dossier = dossiers.find(d => d.id === filtreOffre) || null;

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return (candidatures || []).filter(c =>
      (!filtreOffre || c.offreId === filtreOffre)
      && (!filtreStatut || c.statut === filtreStatut)
      && (!q || `${c.nom} ${c.prenoms} ${c.email} ${c.telephone} ${c.ville}`.toLowerCase().includes(q)))
      .sort((a, b) => (tri === 'note' ? (b.evaluation?.note ?? -1) - (a.evaluation?.note ?? -1) : 0)
        || (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }, [candidatures, filtreOffre, filtreStatut, recherche, tri]);

  const noter = async (c: Candidature) => {
    setNotation(c.id); setErreurAction('');
    try {
      const evaluation = await noterCandidature(c.id);
      setCandidatures(v => (v || []).map(x => (x.id === c.id ? { ...x, evaluation } : x)));
      onInfo(`Dossier de ${c.prenoms} ${c.nom} noté : ${nombre(evaluation.note)}/${evaluation.sur}.`);
    } catch (e) {
      console.error('Notation :', e);
      setErreurAction(e instanceof Error ? e.message : "ADI n'a pas pu noter ce dossier. Réessayez.");
    } finally { setNotation(''); }
  };

  const changerStatut = async (c: Candidature, statut: StatutCandidature) => {
    setOccupe(c.id); setErreurAction('');
    try {
      await changerStatutCandidature(c.id, statut);
      setCandidatures(v => (v || []).map(x => (x.id === c.id ? { ...x, statut } : x)));
    } catch (e) { console.error(e); setErreurAction('Le statut n\'a pas pu être modifié. Réessayez.'); }
    finally { setOccupe(''); }
  };

  const supprimer = async (c: Candidature) => {
    if (!window.confirm(`Supprimer définitivement la candidature de ${c.prenoms} ${c.nom} et ses ${c.fichiers.length} document(s) ? Cette action est irréversible.`)) return;
    setOccupe(c.id); setErreurAction('');
    try { await supprimerCandidature(c); setCandidatures(v => (v || []).filter(x => x.id !== c.id)); onInfo('Candidature supprimée.'); }
    catch (e) { console.error(e); setErreurAction('Suppression impossible. Réessayez.'); }
    finally { setOccupe(''); }
  };

  const telecharger = async (path: string) => {
    setErreurAction('');
    try {
      const url = await lienFichier(path);
      const a = document.createElement('a');
      a.href = url; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) {
      console.error('Téléchargement :', e);
      setErreurAction('Ce document ne peut pas être téléchargé. Vérifiez votre connexion administrateur, puis réessayez.');
    }
  };

  /** Tous les dossiers d'une offre (ou celui d'un candidat) en un fichier ZIP, un dossier par candidat */
  const telechargerZip = async (offreId: string, candId?: string) => {
    const cle = candId || offreId;
    setZip(cle); setErreurAction('');
    try {
      await telechargerDossiersZip(offreId, candId);
      onInfo('Préparation du fichier ZIP : le téléchargement démarre dans quelques secondes.');
    } catch (e) {
      console.error('ZIP :', e);
      setErreurAction(e instanceof Error ? e.message : 'Le téléchargement n\'a pas pu démarrer. Réessayez.');
    } finally {
      setTimeout(() => setZip(z => (z === cle ? '' : z)), 4000);
    }
  };

  const exporter = () => {
    const lignes = [
      ['Date', 'Offre', 'Nom', 'Prénoms', 'E-mail', 'Téléphone', 'Ville / pays', 'Statut', 'Note ADI (sur 100)', 'Minimum', 'Pièces vérifiées par ADI', 'Documents', 'Message'],
      ...liste.map(c => [
        c.createdAt ? c.createdAt.toLocaleString('fr-FR') : '', c.offreTitre, c.nom, c.prenoms, c.email, c.telephone, c.ville, c.statut,
        c.evaluation ? nombre(c.evaluation.note) : '', c.evaluation ? texteMinimum(c.evaluation) : '',
        !c.verification ? '' : c.verification.statut === 'complet' ? 'Complet' : 'À contrôler',
        c.fichiers.map(f => f.name).join(' ; '), c.message
      ])
    ];
    const blob = new Blob(['﻿' + lignes.map(l => l.map(v => csv(String(v))).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `candidatures-cicexf-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };

  if (!candidatures) {
    return erreur
      ? <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">{erreur}</p>
      : <div className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />;
  }

  const select = 'rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
  const boutonZip = (offreId: string, total: number, libelle: string, candId?: string) => (
    <button
      onClick={() => telechargerZip(offreId, candId)}
      disabled={!total || zip === (candId || offreId)}
      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-3 py-2 text-xs font-bold text-white hover:bg-brand-blue-dark disabled:opacity-50 cursor-pointer"
    >
      {zip === (candId || offreId) ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderArchive className="h-4 w-4" />} {libelle}
    </button>
  );
  const messages = (
    <>
      {erreur && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">{erreur}</p>}
      {erreurAction && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">{erreurAction}</p>}
    </>
  );

  // Les dossiers, un par offre
  if (!filtreOffre) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Les candidatures sont rangées par offre. Ouvrez un dossier pour les consulter, ou téléchargez-les toutes en un fichier ZIP (un dossier par candidat, avec la liste des candidats).
          </p>
          <button onClick={exporter} disabled={!liste.length} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-40 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800 cursor-pointer">
            <Download className="h-4 w-4" /> Exporter toute la liste (Excel)
          </button>
        </div>
        {messages}
        {dossiers.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Aucune offre et aucune candidature pour le moment.
          </p>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          {dossiers.map(d => (
            <div key={d.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex items-start gap-3">
                <FolderOpen className={`h-9 w-9 shrink-0 ${d.total ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'}`} />
                <div className="min-w-0">
                  <p className="font-bold leading-snug text-slate-900 dark:text-white">{d.titre}{d.supprimee ? ' (offre supprimée)' : ''}</p>
                  {d.reference && <p className="text-xs text-slate-500">{d.reference}</p>}
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {d.total ? `${d.total} candidature${d.total > 1 ? 's' : ''}` : 'Aucune candidature'}
                    {d.nouvelles > 0 && <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white">{d.nouvelles} nouvelle{d.nouvelles > 1 ? 's' : ''}</span>}
                    {d.retenus > 0 && <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-black text-white">{d.retenus} au-dessus du minimum</span>}
                    {d.derniere && <span className="font-normal text-slate-500">dernière le {d.derniere.toLocaleDateString('fr-FR')}</span>}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setFiltreOffre(d.id)} disabled={!d.total} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200 cursor-pointer">
                  <FolderOpen className="h-4 w-4" /> Ouvrir le dossier
                </button>
                {boutonZip(d.id, d.total, 'Tout télécharger (ZIP)')}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Les candidatures d'une offre
  return (
    <div className="space-y-3">
      <button onClick={() => { setFiltreOffre(''); setFiltreStatut(''); setRecherche(''); }} className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue hover:underline dark:text-sky-300 cursor-pointer">
        <ArrowLeft className="h-4 w-4" /> Tous les dossiers
      </button>
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-amber-50/70 p-4 dark:bg-amber-950/20">
        <div className="flex min-w-0 items-start gap-3">
          <FolderOpen className="h-9 w-9 shrink-0 text-amber-500" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Dossier de l'offre</p>
            <p className="font-bold leading-snug text-slate-900 dark:text-white">{dossier?.titre || filtreOffre}{dossier?.supprimee ? ' (offre supprimée)' : ''}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">{dossier ? `${dossier.total} candidature${dossier.total > 1 ? 's' : ''}` : ''}</p>
          </div>
        </div>
        {boutonZip(filtreOffre, dossier?.total || 0, 'Tout télécharger (ZIP)')}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select value={filtreStatut} onChange={e => setFiltreStatut(e.target.value)} className={select}>
          <option value="">Tous les statuts</option>
          {STATUTS_CANDIDATURE.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={tri} onChange={e => setTri(e.target.value as 'date' | 'note')} className={select} aria-label="Ordre des candidatures">
          <option value="note">Meilleure note d'abord</option>
          <option value="date">Plus récentes d'abord</option>
        </select>
        <input value={recherche} onChange={e => setRecherche(e.target.value)} placeholder="Rechercher un nom, un e-mail…" className={`${select} min-w-[200px] flex-1`} />
        <button onClick={exporter} disabled={!liste.length} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-40 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800 cursor-pointer">
          <Download className="h-4 w-4" /> Exporter la liste (Excel)
        </button>
      </div>

      {messages}

      {liste.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          Aucune candidature ne correspond à ces filtres.
        </p>
      )}

      {liste.map(c => (
        <div key={c.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${STYLE_STATUT[c.statut]}`}>{c.statut}</span>
                <BadgeNote c={c} />
                <BadgeVerification c={c} />
                <span className="text-xs text-slate-500">{c.createdAt ? c.createdAt.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</span>
              </div>
              <p className="mt-1 font-bold text-slate-900 dark:text-white">{c.prenoms} {c.nom}</p>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 font-semibold text-brand-blue hover:underline dark:text-sky-300"><Mail className="h-3.5 w-3.5" /> {c.email}</a>
                {c.telephone && <a href={`tel:${c.telephone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1 font-semibold text-brand-blue hover:underline dark:text-sky-300"><Phone className="h-3.5 w-3.5" /> {c.telephone}</a>}
                {c.ville && <span className="text-slate-500">{c.ville}</span>}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {boutonZip(c.offreId, c.fichiers.length, 'Son dossier (ZIP)', c.id)}
              <select value={c.statut} disabled={occupe === c.id} onChange={e => changerStatut(c, e.target.value as StatutCandidature)} className={select} aria-label="Statut de la candidature">
                {STATUTS_CANDIDATURE.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <button onClick={() => supprimer(c)} disabled={occupe === c.id} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                {occupe === c.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Supprimer
              </button>
            </div>
          </div>

          <ul className="mt-3 flex flex-wrap gap-2">
            {c.fichiers.map(f => (
              <li key={f.path}>
                <button onClick={() => telecharger(f.path)} title={`Télécharger ${f.name}`} className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer">
                  <IconeFichier name={f.name} className="h-3.5 w-3.5 shrink-0 text-red-700 dark:text-red-300" />
                  <span className="max-w-[240px] truncate">{f.name}</span>
                  <span className="shrink-0 text-slate-500">{formatTaille(f.size)}</span>
                  <Download className="h-3.5 w-3.5 shrink-0 text-brand-blue dark:text-sky-300" />
                </button>
              </li>
            ))}
          </ul>

          {c.evaluation ? (
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer font-bold text-slate-600 dark:text-slate-400">Note d'ADI : détail par critère</summary>
              <DetailNote e={c.evaluation} />
              <button onClick={() => noter(c)} disabled={notation === c.id} className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-blue ring-1 ring-brand-blue/30 hover:bg-brand-blue/5 disabled:opacity-50 dark:text-sky-300 cursor-pointer">
                {notation === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} {notation === c.id ? 'ADI note le dossier…' : 'Faire noter de nouveau'}
              </button>
            </details>
          ) : (
            <div>
              <button onClick={() => noter(c)} disabled={notation === c.id} className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-blue ring-1 ring-brand-blue/30 hover:bg-brand-blue/5 disabled:opacity-50 dark:text-sky-300 cursor-pointer">
                {notation === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Star className="h-3.5 w-3.5" />} {notation === c.id ? 'ADI note le dossier…' : 'Faire noter par ADI'}
              </button>
            </div>
          )}

          {c.verification && c.verification.pieces.length > 0 && (
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer font-bold text-slate-600 dark:text-slate-400">Pièces contrôlées par ADI</summary>
              <ul className="mt-1.5 space-y-1 pl-1">
                {c.verification.pieces.map((p, i) => (
                  <li key={i} className="text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">{p.piece}</span> : {p.statut === 'presente' ? 'présente' : p.statut === 'absente' ? 'absente' : 'incomplète'}{p.document ? ` (${p.document})` : ''}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {c.message && (
            <div className="mt-3">
              <button onClick={() => setOuverte(o => (o === c.id ? null : c.id))} className="text-xs font-bold text-brand-blue hover:underline dark:text-sky-300 cursor-pointer">
                {ouverte === c.id ? 'Masquer le message' : 'Lire le message du candidat'}
              </button>
              {ouverte === c.id && <p className="mt-2 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">{c.message}</p>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
