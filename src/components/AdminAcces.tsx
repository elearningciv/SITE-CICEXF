import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Ban, Loader2, LockOpen, MailCheck, MessageSquareText, Send, X } from 'lucide-react';
import { MESSAGE_MAX, setLearnerAccess, type LearnerAccess } from '../lib/elearningCourses';

const small = 'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold disabled:opacity-50 cursor-pointer';
const day = (d: Date) => `${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;

/**
 * Administration › E-learning › Apprenants, under each certification of a learner: block or restore the access,
 * with a message shown in the learner's inbox (« Messagerie » of the e-learning).
 */
export default function AdminAcces({ uid, name, courseId, title, access, onChange }: {
  uid: string; name: string; courseId: string; title: string; access?: LearnerAccess; onChange: (a: LearnerAccess) => void;
}) {
  const [dialog, setDialog] = useState<'block' | 'message' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const blocked = !!access?.blocked;
  const messages = access?.messages || [];
  const last = messages[messages.length - 1];

  const run = async (change: { blocked?: boolean; message?: string }, done: string) => {
    setBusy(true); setError(''); setInfo('');
    try {
      onChange(await setLearnerAccess(uid, courseId, change));
      setInfo(done);
      setDialog(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-1.5 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        {blocked && <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-800 dark:bg-red-950/60 dark:text-red-300"><Ban className="w-3.5 h-3.5" />Accès bloqué{access?.blockedAt ? ` le ${access.blockedAt.toLocaleDateString('fr-FR')}` : ''}</span>}
        {blocked
          ? <button onClick={() => run({ blocked: false }, 'Accès rétabli.')} disabled={busy} aria-label={`Débloquer ${name} sur la formation ${title}`}
              className={`${small} border-emerald-300 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/40`}>
              {busy && !dialog ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LockOpen className="w-3.5 h-3.5" />}Débloquer
            </button>
          : <button onClick={() => { setError(''); setInfo(''); setDialog('block'); }} disabled={busy} aria-label={`Bloquer ${name} sur la formation ${title}`}
              className={`${small} border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40`}>
              <Ban className="w-3.5 h-3.5" />Bloquer
            </button>}
        {(blocked || last) && (
          <button onClick={() => { setError(''); setInfo(''); setDialog('message'); }} disabled={busy} aria-label={`Écrire un message à ${name} sur la formation ${title}`}
            className={`${small} border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}>
            <MessageSquareText className="w-3.5 h-3.5" />Écrire un message
          </button>
        )}
      </div>
      {last && (
        <details className="text-xs text-slate-600 dark:text-slate-300">
          <summary className="cursor-pointer font-semibold">
            {messages.length > 1 ? `${messages.length} messages envoyés, dernier le ` : 'Message envoyé le '}{day(last.at)} · {access?.readAt && access.readAt >= last.at ? <span className="font-bold text-emerald-700 dark:text-emerald-400"><MailCheck className="inline w-3.5 h-3.5" /> lu</span> : 'pas encore lu'}
          </summary>
          <ul className="mt-1 space-y-1">
            {[...messages].reverse().map((m) => <li key={m.id} className="whitespace-pre-line break-words rounded-lg bg-slate-50 p-2 dark:bg-slate-800"><span className="block text-[11px] text-slate-500 dark:text-slate-400">{day(m.at)}</span>{m.text}</li>)}
          </ul>
        </details>
      )}
      {info && <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400" role="status">{info}</p>}
      {error && !dialog && <p className="text-xs font-bold text-red-700 dark:text-red-400" role="alert">{error}</p>}
      {dialog && (
        <Dialog block={dialog === 'block'} name={name} title={title} busy={busy} error={error} onClose={() => { setDialog(null); setError(''); }}
          onSend={(message) => (dialog === 'block'
            ? run({ blocked: true, ...(message ? { message } : {}) }, message ? 'Accès bloqué et message envoyé.' : 'Accès bloqué.')
            : run({ message }, 'Message envoyé.'))} />
      )}
    </div>
  );
}

function Dialog({ block, name, title, busy, error, onClose, onSend }: {
  block: boolean; name: string; title: string; busy: boolean; error: string; onClose: () => void; onSend: (message: string) => void;
}) {
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const message = text.trim();
  useEffect(() => {
    field.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const submit = (e: FormEvent) => { e.preventDefault(); if (!busy && (block || message)) onSend(message); };

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy && !message) onClose(); }}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={block ? `Bloquer ${name}` : `Message à ${name}`} className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{block ? `Bloquer ${name} ?` : `Écrire à ${name}`}</h3>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Fermer" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <p className="mt-1 text-sm font-bold text-slate-700 dark:text-slate-300">{title}</p>
        {block && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Cette personne ne pourra plus suivre cette formation ni en obtenir le certificat. Sa progression est conservée et ses autres formations restent ouvertes. Vous pourrez la débloquer à tout moment.</p>}
        <label htmlFor="acces-message" className="mt-4 block text-sm font-bold text-slate-800 dark:text-slate-200">{block ? 'Message au participant (facultatif)' : 'Message'}</label>
        <textarea id="acces-message" ref={field} rows={5} value={text} onChange={(e) => setText(e.target.value)} maxLength={MESSAGE_MAX} disabled={busy}
          placeholder={block ? 'Ex. : Bonjour, votre accès est bloqué car vos travaux pratiques ne sont pas terminés. Contactez votre formateur.' : 'Écrivez votre message.'}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-blue dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Le message s'affichera dans la messagerie de son espace e-learning.</p>
        {error && <p className="mt-2 text-sm font-bold text-red-700 dark:text-red-400" role="alert">{error}</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 ring-1 ring-slate-300 dark:text-slate-200 dark:ring-slate-700 cursor-pointer">Annuler</button>
          <button type="submit" disabled={busy || (!block && !message)} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 cursor-pointer ${block ? 'bg-red-700 hover:bg-red-800' : 'bg-brand-blue hover:bg-brand-blue-dark'}`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : block ? <Ban className="w-4 h-4" /> : <Send className="w-4 h-4" />}{block ? (message ? 'Bloquer et envoyer le message' : 'Bloquer sans message') : 'Envoyer'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
