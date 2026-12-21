import { useEffect, useRef, useState, type ReactNode } from 'react';
import Daily, { type DailyCall, type DailyParticipant } from '@daily-co/daily-js';
import {
  AlertTriangle, Circle, Hand, Loader2, MessageSquare, Mic, MicOff, MonitorUp, MonitorX, PhoneOff, Send, ShieldCheck, Square,
  UserX, Users, Video, VideoOff, X
} from 'lucide-react';
import { demarrerEnregistrement, enregistrementPossible, type Enregistrement } from '../lib/enregistreur';
import { slugify } from '../lib/seoText';

/**
 * Salle de visioconférence de la classe virtuelle, dans le site du CICEXF (service vidéo Daily,
 * écran propre au CICEXF). Les animateurs (propriétaires de la salle) coupent les micros, retirent
 * un participant, nomment un modérateur, partagent leur écran, enregistrent et terminent la classe.
 */

export type RaisonSortie = 'quitte' | 'retire' | 'termine' | 'fin' | 'erreur' | 'navigateur';

interface Props {
  url: string;
  token: string;
  nom: string;
  animateur: boolean;
  titre: string;
  cameraAuDepart: boolean;
  onQuitter: (raison: RaisonSortie, detail?: string) => void;
}

interface Message { id: string; nom: string; texte: string; le: number; moi: boolean }

type Signal =
  | { t: 'chat'; texte: string; nom: string }
  | { t: 'main'; levee: boolean }
  | { t: 'enreg'; actif: boolean }
  | { t: 'fin' };

const estAdmin = (p?: DailyParticipant) => {
  if (!p) return false;
  if (p.owner) return true;
  const a = p.permissions?.canAdmin;
  return a === true || (a instanceof Set && a.has('participants'));
};
const jouable = (s?: { state: string; persistentTrack?: MediaStreamTrack }) => (s && s.state === 'playable' ? s.persistentTrack || null : null);
const initiales = (nom: string) => nom.split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0]?.toUpperCase()).join('') || '?';
const duree = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(r).padStart(2, '0')}`;
};

export default function SalleVisio({ url, token, nom, animateur, titre, cameraAuDepart, onQuitter }: Props) {
  const appel = useRef<DailyCall | null>(null);
  /** Fin annoncée (classe terminée par un animateur) et sortie déjà signalée */
  const prevue = useRef<RaisonSortie | null>(null);
  const fini = useRef(false);
  const [connecte, setConnecte] = useState(false);
  const [participants, setParticipants] = useState<Record<string, DailyParticipant>>({});
  const [orateur, setOrateur] = useState<string | null>(null);
  const [mains, setMains] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<Message[]>([]);
  const [nonLus, setNonLus] = useState(0);
  const [panneau, setPanneau] = useState<null | 'discussion' | 'participants'>(null);
  const [avis, setAvis] = useState('');
  const [enreg, setEnreg] = useState<Enregistrement | null>(null);
  const [enregDistant, setEnregDistant] = useState(false);
  const [preparerEnreg, setPreparerEnreg] = useState(false);
  const [confirmerSortie, setConfirmerSortie] = useState(false);
  const [maintenant, setMaintenant] = useState(Date.now());
  const [debut] = useState(Date.now());
  const panneauRef = useRef(panneau);
  panneauRef.current = panneau;
  const enregRef = useRef(enreg);
  enregRef.current = enreg;

  const terminer = (raison: RaisonSortie, detail?: string) => {
    if (fini.current) return;
    fini.current = true;
    enregRef.current?.arreter().catch(() => {});
    onQuitter(raison, detail);
  };

  // Connexion à la salle. Si elle échoue pour une autre raison que la salle ou le jeton (caméra,
  // micro, réseau), un second essai se fait sans caméra ni micro : on les allume ensuite.
  useEffect(() => {
    let annule = false;
    const connecter = async (sansAppareils: boolean): Promise<void> => {
      const ancien = Daily.getCallInstance();
      if (ancien) await ancien.destroy().catch(() => {});
      if (annule) return;
      const call = Daily.createCallObject({ subscribeToTracksAutomatically: true });
      appel.current = call;
      let rejoint = false;
      let erreur = '';
      const maj = () => setParticipants({ ...call.participants() });
      call
        .on('joined-meeting', () => {
          rejoint = true;
          setConnecte(true);
          maj();
          if (sansAppareils) setAvis('Vous êtes entré sans caméra ni micro. Allumez-les avec les boutons en bas.');
        })
        .on('participant-joined', (e) => {
          maj();
          // Le nouveau venu apprend que le cours est enregistré
          if (enregRef.current && e?.participant) call.sendAppMessage({ t: 'enreg', actif: true } as Signal, e.participant.session_id);
        })
        .on('participant-updated', maj)
        .on('participant-left', (e) => {
          maj();
          const id = e?.participant?.session_id;
          if (id) setMains(m => { const n = { ...m }; delete n[id]; return n; });
        })
        .on('track-started', maj)
        .on('track-stopped', maj)
        .on('active-speaker-change', (e) => setOrateur(e?.activeSpeaker?.peerId || null))
        .on('app-message', (e) => {
          const d = e?.data as Signal;
          const de = e?.fromId || '';
          if (!d || typeof d !== 'object') return;
          if (d.t === 'chat' && typeof d.texte === 'string') {
            setMessages(l => [...l.slice(-199), { id: `${de}-${Date.now()}`, nom: String(d.nom || 'Participant').slice(0, 60), texte: d.texte.slice(0, 1000), le: Date.now(), moi: false }]);
            if (panneauRef.current !== 'discussion') setNonLus(n => n + 1);
          } else if (d.t === 'main') {
            setMains(m => ({ ...m, [de]: !!d.levee }));
          } else if (d.t === 'enreg') {
            setEnregDistant(!!d.actif);
          } else if (d.t === 'fin') {
            prevue.current = 'termine';
          }
        })
        .on('camera-error', () => setAvis("Caméra ou micro bloqué : autorisez-les dans le navigateur (cadenas à gauche de l'adresse), puis rechargez la page."))
        .on('error', (e) => {
          const type = e?.error?.type;
          erreur = [type, e?.errorMsg].filter(Boolean).join(' : ');
          if (!rejoint) return; // échec de l'entrée : traité après join()
          const raison: RaisonSortie = prevue.current === 'termine' ? 'termine'
            : type === 'ejected' ? 'retire'
            : type === 'exp-token' || type === 'exp-room' ? 'fin'
            : 'erreur';
          terminer(raison, e?.errorMsg);
        })
        .on('left-meeting', () => { if (rejoint) terminer(prevue.current || 'quitte'); });
      try {
        await call.join(sansAppareils
          ? { url, token, userName: nom, startVideoOff: true, startAudioOff: true }
          : { url, token, userName: nom, startVideoOff: !cameraAuDepart, startAudioOff: !animateur });
      } catch (err) {
        if (annule) return;
        const detail = erreur || (err as { errorMsg?: string; message?: string })?.errorMsg || (err as Error)?.message || '';
        console.error('Classe virtuelle : entrée impossible', detail, err);
        if (/^(exp-token|exp-room)/.test(detail)) return terminer('fin', detail);
        if (!sansAppareils && !/^(no-room|nbf-|not-allowed|meeting-full|ejected|end-of-life)/.test(detail)) return connecter(true);
        terminer('erreur', detail);
      }
    };
    if (!Daily.supportedBrowser().supported) terminer('navigateur');
    else connecter(false);
    return () => {
      annule = true;
      const c = appel.current;
      appel.current = null;
      enregRef.current?.arreter().catch(() => {});
      if (c) c.destroy().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pendant la visio, la page ne défile pas et l'horloge tourne
  useEffect(() => {
    const avant = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const id = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => { document.body.style.overflow = avant; clearInterval(id); };
  }, []);

  useEffect(() => { if (!avis) return; const id = setTimeout(() => setAvis(''), 9000); return () => clearTimeout(id); }, [avis]);

  const liste: DailyParticipant[] = Object.values(participants);
  const local = participants.local;
  const jeSuisAdmin = animateur || estAdmin(local);
  const partage = liste.find(p => jouable(p.tracks?.screenVideo));
  const ordre = [...liste].sort((a, b) => (Number(estAdmin(b)) - Number(estAdmin(a))) || (Number(b.local) - Number(a.local))
    || (new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime()));
  const MAX = partage ? 8 : 16;
  const visibles = ordre.slice(0, ordre.length > MAX ? MAX - 1 : MAX);
  const caches = ordre.length - visibles.length;

  // Peu de débit : vidéos en petite qualité quand il y a du monde, pleine qualité pour l'orateur
  useEffect(() => {
    const call = appel.current;
    if (!call || !connecte) return;
    const nb = liste.length;
    const reglages: Record<string, any> = { base: { video: { layer: nb > 4 ? 0 : 2 } } };
    if (nb > 4) {
      reglages['*'] = { video: { layer: 0 } };
      if (orateur && participants[orateur]) reglages[orateur] = { video: { layer: 2 } };
    }
    call.updateReceiveSettings(reglages).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connecte, liste.length, orateur]);

  const envoyer = (s: Signal, a: string = '*') => { try { appel.current?.sendAppMessage(s, a); } catch { /* hors ligne */ } };

  const micro = () => appel.current?.setLocalAudio(!appel.current.localAudio());
  const camera = () => appel.current?.setLocalVideo(!appel.current.localVideo());
  const ecranPartage = !!jouable(local?.tracks?.screenVideo);
  const partager = () => {
    const call = appel.current;
    if (!call) return;
    if (ecranPartage) call.stopScreenShare();
    else if (partage && !partage.local) setAvis(`${partage.user_name || 'Un animateur'} partage déjà son écran.`);
    else call.startScreenShare();
  };
  const maMain = !!(local && mains[local.session_id]);
  const leverMain = () => {
    if (!local) return;
    const levee = !maMain;
    setMains(m => ({ ...m, [local.session_id]: levee }));
    envoyer({ t: 'main', levee });
  };

  const demarrer = async () => {
    setPreparerEnreg(false);
    try {
      const mic = appel.current?.participants().local?.tracks?.audio?.persistentTrack || null;
      const e = await demarrerEnregistrement(`CICEXF-${slugify(titre).slice(0, 40) || 'classe'}`, mic, (info) => {
        setEnreg(null);
        envoyer({ t: 'enreg', actif: false });
        const mo = Math.max(1, Math.round(info.taille / 1e6));
        setAvis(`Enregistrement terminé : « ${info.nomFichier} » (${mo} Mo) est téléchargé sur cet ordinateur.${info.sansSon ? " Le son des participants manque : la prochaine fois, cochez « Partager aussi l'audio de l'onglet »." : ''}`);
      });
      setEnreg(e);
      envoyer({ t: 'enreg', actif: true });
      setAvis('Enregistrement en cours. Les participants voient que le cours est enregistré.');
    } catch (err) {
      const n = (err as Error)?.name;
      setAvis(n === 'NotAllowedError' || n === 'AbortError' ? 'Enregistrement annulé.' : "Enregistrement impossible sur ce navigateur. Utilisez Chrome ou Edge sur ordinateur.");
    }
  };

  const quitter = async (pourTous: boolean) => {
    setConfirmerSortie(false);
    const call = appel.current;
    if (!call) return terminer('quitte');
    if (enregRef.current) await enregRef.current.arreter().catch(() => {});
    prevue.current = pourTous ? 'termine' : 'quitte';
    if (pourTous) {
      envoyer({ t: 'fin' });
      try { call.updateParticipants({ '*': { eject: true } }); } catch { /* déjà vide */ }
      await new Promise(r => setTimeout(r, 800));
    }
    await call.leave().catch(() => {});
    terminer(prevue.current || 'quitte');
  };

  const envoyerMessage = (texte: string) => {
    const t = texte.trim().slice(0, 1000);
    if (!t) return;
    envoyer({ t: 'chat', texte: t, nom });
    setMessages(l => [...l.slice(-199), { id: `moi-${Date.now()}`, nom, texte: t, le: Date.now(), moi: true }]);
  };

  const gerer = (p: DailyParticipant, action: 'micro' | 'retirer' | 'moderateur') => {
    const call = appel.current;
    if (!call) return;
    try {
      if (action === 'micro') call.updateParticipant(p.session_id, { setAudio: false });
      if (action === 'retirer' && window.confirm(`Retirer ${p.user_name || 'ce participant'} de la classe ?`)) call.updateParticipant(p.session_id, { eject: true });
      if (action === 'moderateur') {
        call.updateParticipant(p.session_id, { updatePermissions: { canAdmin: ['participants'] } });
        setAvis(`${p.user_name || 'Ce participant'} est maintenant modérateur.`);
      }
    } catch {
      setAvis("Action impossible pour le moment.");
    }
  };

  const ouvrir = (p: 'discussion' | 'participants') => {
    setPanneau(x => (x === p ? null : p));
    if (p === 'discussion') setNonLus(0);
  };

  const sons = liste.filter(p => !p.local).flatMap(p => [
    { id: `${p.session_id}-a`, piste: jouable(p.tracks?.audio) },
    { id: `${p.session_id}-s`, piste: jouable(p.tracks?.screenAudio) }
  ]).filter(x => x.piste);

  const bouton = (actif: boolean, rouge = false) =>
    `relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-2 text-[10px] font-bold sm:min-w-[4.5rem] sm:px-3 sm:text-[11px] cursor-pointer transition ${
      rouge ? 'bg-red-600 text-white hover:bg-red-700' : actif ? 'bg-white text-slate-900' : 'bg-white/10 text-white hover:bg-white/20'
    }`;

  return (
    <div className="fixed inset-0 z-[2147483000] flex flex-col bg-[#0b1220] text-white" role="dialog" aria-label={`Classe virtuelle : ${titre}`}>
      {/* Bandeau du haut */}
      <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2 sm:px-5">
        <span className="shrink-0 rounded-lg bg-white px-2 py-1"><img src="/logo-cicexf-header.png" alt="CICEXF" className="h-7 w-auto sm:h-8" /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold sm:text-base">{titre}</p>
          <p className="text-[11px] text-white/60">Classe virtuelle CICEXF · {duree(maintenant - debut)} · {liste.length} participant{liste.length > 1 ? 's' : ''}</p>
        </div>
        {(enreg || enregDistant) && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            {enreg ? `Enregistrement ${duree(maintenant - enreg.debut)}` : 'Cours enregistré'}
          </span>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1">
        {/* Vidéos */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2 sm:p-3">
          {!connecte ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-white/80">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="text-sm font-semibold">Connexion à la classe…</p>
              <p className="max-w-sm text-center text-xs text-white/60">Autorisez le micro et la caméra si le navigateur le demande.</p>
            </div>
          ) : partage ? (
            <>
              <div className="min-h-0 flex-1">
                <Tuile p={partage} ecran parle={false} main={false} />
              </div>
              <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
                {visibles.map(p => (
                  <div key={p.session_id} className="w-36 shrink-0 sm:w-44">
                    <Tuile p={p} parle={orateur === p.session_id} main={!!mains[p.session_id]} />
                  </div>
                ))}
                {caches > 0 && <Autres n={caches} onClick={() => ouvrir('participants')} />}
              </div>
            </>
          ) : (
            <div className={`grid min-h-0 flex-1 auto-rows-fr gap-2 ${grille(visibles.length + (caches > 0 ? 1 : 0))}`}>
              {visibles.map(p => <Tuile key={p.session_id} p={p} parle={orateur === p.session_id && liste.length > 1} main={!!mains[p.session_id]} />)}
              {caches > 0 && <Autres n={caches} onClick={() => ouvrir('participants')} />}
            </div>
          )}
        </main>

        {/* Discussion ou participants */}
        {panneau && (
          <aside className="absolute inset-0 z-10 flex flex-col bg-[#111a2e] sm:static sm:w-80 sm:border-l sm:border-white/10">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <p className="font-bold">{panneau === 'discussion' ? 'Discussion' : `Participants (${liste.length})`}</p>
              <button onClick={() => setPanneau(null)} className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer" aria-label="Fermer"><X className="h-5 w-5" /></button>
            </div>
            {panneau === 'discussion'
              ? <Discussion messages={messages} onEnvoyer={envoyerMessage} />
              : (
                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                  {jeSuisAdmin && liste.length > 1 && (
                    <button onClick={() => { try { appel.current?.updateParticipants({ '*': { setAudio: false } }); setAvis('Tous les micros sont coupés.'); } catch { /* */ } }}
                      className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/20 cursor-pointer">
                      <MicOff className="h-4 w-4" /> Couper tous les micros
                    </button>
                  )}
                  <ul className="space-y-1.5">
                    {ordre.map(p => (
                      <li key={p.session_id} className="rounded-xl bg-white/5 p-2.5">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8A2E1C] text-xs font-bold">{initiales(p.user_name || '')}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{p.user_name || 'Participant'}{p.local ? ' (vous)' : ''}</span>
                            {estAdmin(p) && <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-amber-300"><ShieldCheck className="h-3 w-3" /> Animateur</span>}
                          </span>
                          {mains[p.session_id] && <Hand className="h-4 w-4 text-amber-300" />}
                          {jouable(p.tracks?.audio) ? <Mic className="h-4 w-4 text-emerald-300" /> : <MicOff className="h-4 w-4 text-white/40" />}
                        </div>
                        {jeSuisAdmin && !p.local && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {jouable(p.tracks?.audio) && <button onClick={() => gerer(p, 'micro')} className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold hover:bg-white/20 cursor-pointer">Couper le micro</button>}
                            {!estAdmin(p) && <button onClick={() => gerer(p, 'moderateur')} className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold hover:bg-white/20 cursor-pointer">Nommer modérateur</button>}
                            {!p.owner && <button onClick={() => gerer(p, 'retirer')} className="inline-flex items-center gap-1 rounded-lg bg-red-600/80 px-2 py-1 text-[11px] font-bold hover:bg-red-600 cursor-pointer"><UserX className="h-3 w-3" /> Retirer</button>}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </aside>
        )}

        {avis && (
          <p className="pointer-events-none absolute left-1/2 top-3 z-20 w-[min(92%,34rem)] -translate-x-1/2 rounded-xl bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-900 shadow-lg">{avis}</p>
        )}
      </div>

      {/* Commandes */}
      <footer className="flex flex-wrap items-center justify-center gap-1.5 border-t border-white/10 px-2 py-2 sm:gap-2 sm:py-3">
        <button onClick={micro} className={bouton(false, !appel.current?.localAudio?.() && connecte)} disabled={!connecte}>
          {appel.current?.localAudio?.() ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />} Micro
        </button>
        <button onClick={camera} className={bouton(false, !appel.current?.localVideo?.() && connecte)} disabled={!connecte}>
          {appel.current?.localVideo?.() ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />} Caméra
        </button>
        {jeSuisAdmin && !!navigator.mediaDevices?.getDisplayMedia && (
          <button onClick={partager} className={bouton(ecranPartage)} disabled={!connecte}>
            {ecranPartage ? <MonitorX className="h-5 w-5" /> : <MonitorUp className="h-5 w-5" />} {ecranPartage ? 'Arrêter' : 'Écran'}
          </button>
        )}
        <button onClick={leverMain} className={bouton(maMain)} disabled={!connecte}><Hand className="h-5 w-5" /> Main</button>
        <button onClick={() => ouvrir('discussion')} className={bouton(panneau === 'discussion')}>
          <MessageSquare className="h-5 w-5" /> Discussion
          {nonLus > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-[10px] text-white">{nonLus}</span>}
        </button>
        <button onClick={() => ouvrir('participants')} className={bouton(panneau === 'participants')}>
          <Users className="h-5 w-5" /> {liste.length || ''}
          {Object.values(mains).some(Boolean) && <span className="absolute -right-1 -top-1 rounded-full bg-amber-400 p-0.5 text-slate-900"><Hand className="h-3 w-3" /></span>}
        </button>
        {animateur && enregistrementPossible() && (
          enreg
            ? <button onClick={() => enreg.arreter()} className={bouton(true)}><Square className="h-5 w-5 text-red-600" /> Arrêter l'enr.</button>
            : <button onClick={() => setPreparerEnreg(true)} className={bouton(false)} disabled={!connecte}><Circle className="h-5 w-5 text-red-400" /> Enregistrer</button>
        )}
        <button onClick={() => (jeSuisAdmin ? setConfirmerSortie(true) : quitter(false))} className={bouton(false, true)}>
          <PhoneOff className="h-5 w-5" /> Quitter
        </button>
      </footer>

      {sons.map(s => <Son key={s.id} piste={s.piste!} />)}

      {preparerEnreg && (
        <Fenetre onFermer={() => setPreparerEnreg(false)} titre="Enregistrer le cours">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
            <li>Le navigateur vous demande quoi partager : choisissez <strong>cet onglet</strong>.</li>
            <li>Cochez <strong>« Partager aussi l'audio de l'onglet »</strong> pour enregistrer la voix des participants.</li>
            <li>Gardez cet onglet ouvert. À la fin, cliquez sur « Arrêter l'enr. » : la vidéo se télécharge sur cet ordinateur.</li>
          </ol>
          <p className="mt-2 text-xs text-slate-500">Les participants voient « Cours enregistré » en haut de leur écran.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setPreparerEnreg(false)} className="rounded-xl px-4 py-2 text-sm font-bold text-slate-700 ring-1 ring-slate-300 cursor-pointer">Annuler</button>
            <button onClick={demarrer} className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 cursor-pointer"><Circle className="h-4 w-4" /> Commencer</button>
          </div>
        </Fenetre>
      )}

      {confirmerSortie && (
        <Fenetre onFermer={() => setConfirmerSortie(false)} titre="Quitter la classe">
          <p className="text-sm text-slate-700">Vous pouvez quitter seul (la classe continue), ou terminer la classe pour tout le monde.</p>
          {enreg && <p className="mt-2 flex items-start gap-2 text-sm font-semibold text-amber-800"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> L'enregistrement s'arrête et se télécharge.</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button onClick={() => quitter(false)} className="rounded-xl px-4 py-2 text-sm font-bold text-slate-700 ring-1 ring-slate-300 cursor-pointer">Quitter seul</button>
            <button onClick={() => quitter(true)} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 cursor-pointer">Terminer pour tous</button>
          </div>
        </Fenetre>
      )}
    </div>
  );
}

const grille = (n: number) =>
  n <= 1 ? 'grid-cols-1'
    : n <= 2 ? 'grid-cols-1 sm:grid-cols-2'
    : n <= 4 ? 'grid-cols-2'
    : n <= 9 ? 'grid-cols-2 md:grid-cols-3'
    : 'grid-cols-3 md:grid-cols-4';

function Tuile({ p, ecran = false, parle, main }: { p: DailyParticipant; ecran?: boolean; parle: boolean; main: boolean; key?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const piste = jouable(ecran ? p.tracks?.screenVideo : p.tracks?.video);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (!piste) { v.srcObject = null; return; }
    const actuel = v.srcObject as MediaStream | null;
    if (!actuel || actuel.getVideoTracks()[0] !== piste) v.srcObject = new MediaStream([piste]);
  }, [piste]);
  const nom = p.user_name || 'Participant';
  return (
    <div className={`relative flex h-full min-h-[5.5rem] items-center justify-center overflow-hidden rounded-xl bg-[#1b2540] ${parle ? 'ring-2 ring-emerald-400' : ''}`}>
      {piste
        ? <video ref={ref} autoPlay muted playsInline className={`h-full w-full ${ecran ? 'object-contain bg-black' : 'object-cover'} ${p.local && !ecran ? '-scale-x-100' : ''}`} />
        : <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#8A2E1C] text-lg font-bold sm:h-20 sm:w-20 sm:text-2xl">{initiales(nom)}</span>}
      <span className="absolute bottom-1.5 left-1.5 inline-flex max-w-[calc(100%-0.75rem)] items-center gap-1 rounded-lg bg-black/60 px-2 py-0.5 text-[11px] font-semibold">
        {!ecran && !jouable(p.tracks?.audio) && <MicOff className="h-3 w-3 shrink-0 text-red-300" />}
        {estAdmin(p) && !ecran && <ShieldCheck className="h-3 w-3 shrink-0 text-amber-300" />}
        <span className="truncate">{ecran ? `Écran de ${nom}` : `${nom}${p.local ? ' (vous)' : ''}`}</span>
      </span>
      {main && <span className="absolute right-1.5 top-1.5 rounded-full bg-amber-400 p-1 text-slate-900"><Hand className="h-4 w-4" /></span>}
    </div>
  );
}

function Autres({ n, onClick }: { n: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-full min-h-[5.5rem] w-36 shrink-0 items-center justify-center rounded-xl bg-[#1b2540] text-sm font-bold hover:bg-[#24304f] sm:w-auto cursor-pointer">
      + {n} autre{n > 1 ? 's' : ''}
    </button>
  );
}

function Son({ piste }: { piste: MediaStreamTrack; key?: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    a.srcObject = new MediaStream([piste]);
    a.play().catch(() => {});
  }, [piste]);
  return <audio ref={ref} autoPlay playsInline />;
}

function Discussion({ messages, onEnvoyer }: { messages: Message[]; onEnvoyer: (t: string) => void }) {
  const [texte, setTexte] = useState('');
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);
  return (
    <>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {messages.length === 0 && <p className="text-center text-sm text-white/50">Les messages de la classe s'affichent ici.</p>}
        {messages.map(m => (
          <div key={m.id} className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${m.moi ? 'ml-auto bg-[#8A2E1C]' : 'bg-white/10'}`}>
            {!m.moi && <p className="text-[11px] font-bold text-amber-200">{m.nom}</p>}
            <p className="whitespace-pre-wrap break-words">{m.texte}</p>
          </div>
        ))}
        <div ref={fin} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); onEnvoyer(texte); setTexte(''); }} className="flex gap-2 border-t border-white/10 p-3">
        <input value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={1000} placeholder="Écrire un message…"
          className="min-w-0 flex-1 rounded-xl bg-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/40 focus:bg-white/15" />
        <button type="submit" className="rounded-xl bg-white px-3 text-slate-900 cursor-pointer" aria-label="Envoyer"><Send className="h-4 w-4" /></button>
      </form>
    </>
  );
}

function Fenetre({ titre, onFermer, children }: { titre: string; onFermer: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[2147483001] flex items-center justify-center bg-black/60 p-4" onClick={onFermer}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 text-slate-900 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-lg font-extrabold">{titre}</p>
          <button onClick={onFermer} className="rounded-lg p-1 hover:bg-slate-100 cursor-pointer" aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
